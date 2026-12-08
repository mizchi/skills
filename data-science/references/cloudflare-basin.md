# Cloudflare access analytics on R2 and Basin

The setup below was tested on 2026-12-08 with private R2 buckets, a Cloudflare Worker behind Access, PyIceberg 0.12.0, PyArrow 26.0.1, and Python 3.13. Recheck provider permissions and API responses against the linked docs before provisioning.

## Choose the data source

- Use an existing, authorized request-level dataset when the question needs exact events or individual fields. Check which Log Explorer datasets or Logpush jobs are active, what period they cover, and whether they represent the edge or the application. Enabling a new log export only helps with traffic collected after setup. [Cloudflare log datasets](https://developers.cloudflare.com/observability/logs/datasets/)
- For host-level traffic and status mix, query the zone's `httpRequestsAdaptiveGroups` with `clientRequestHTTPHost`, `requestSource: "eyeball"`, `datetime_geq`, and `datetime_lt`. Request `datetimeHour`, `clientRequestHTTPMethodName`, `edgeResponseStatus`, `count`, `sum.edgeResponseBytes`, and `avg.sampleInterval`. Use short slices and split a slice that reaches the row cap. Check for GraphQL errors in the response even when HTTP is 200. [Hostname queries](https://developers.cloudflare.com/analytics/graphql-api/tutorials/end-customer-analytics/) · [GraphQL limits](https://developers.cloudflare.com/analytics/graphql-api/limits/)
- Keep `count` as the provider's request measure and `sampleInterval` as sampling metadata. Independently sampled queries can produce different totals. Preserve the archived result for comparisons and label it as an estimate where sampling applies. An edge `302` can be consistent with an Access login redirect. Verify the current destination and keep historical attribution separate. [Cloudflare sampling variation](https://developers.cloudflare.com/analytics/faq/graphql-api-inconsistent-results/) · [HTTP request measures](https://developers.cloudflare.com/analytics/graphql-api/migration-guides/graphql-api-analytics/)

## Archive and publish hourly groups

For a one-host dataset, use one row per UTC hour, HTTP method, and edge status. Include the hostname in the key when the table covers multiple hosts.

| Column | Meaning |
| --- | --- |
| `hour_utc` | UTC timestamp at the start of the hour, stored as an Iceberg timestamp with timezone |
| `method` and `status_code` | HTTP method and edge response status |
| `request_count` and `response_bytes` | Provider-reported request and byte totals for the group |
| `sample_interval` | The provider's average sampling interval for the group |
| `source_key` | Key of the immutable R2 archive |

1. Archive source name, schema version, host, inclusive start, exclusive end, and groups in JSON. Verify the expected window, valid measures, and uniqueness within the slice before storing it. Record successful empty slices so their coverage is visible.
2. Write to a stable key derived from the dataset and bounds. Use R2's conditional create with `If-None-Match: *`. If a prior import already created the key, read and validate that archive. This makes a retry after an interrupted table write use the same source.
3. For batch writes, connect PyIceberg's `RestCatalog` using the catalog URI and warehouse returned by Cloudflare. Use the dedicated Catalog Write and R2 Bucket Item Write token for that bucket. The REST catalog supplies storage credentials for the table. For this workflow, PyIceberg 0.12.0 supported `table.upsert(batch, join_cols=["hour_utc", "method", "status_code"], when_matched_update_all=False)`. Run under a single writer or lock the local import through the commit. A local lock coordinates only processes on that machine. Reserve corrections to existing groups for an explicit backfill. [Cloudflare PyIceberg example](https://developers.cloudflare.com/basin-catalog/config-examples/pyiceberg/) · [Catalog token scopes](https://developers.cloudflare.com/basin-catalog/manage-catalogs/#authenticate-your-iceberg-engine) · [PyIceberg write API](https://py.iceberg.apache.org/api/)
4. Query the loaded table through Basin SQL and reconcile both row count and the request total with the archive. An empty catalog can successfully answer `SHOW NAMESPACES`, so verify an actual table after the first load. `SHOW TABLES IN namespace_name` lists tables in an existing namespace. Use a table for a `SELECT` smoke query. [Basin SQL syntax](https://developers.cloudflare.com/basin-sql/sql-reference/)

```sql
SELECT status_code, SUM(request_count) AS requests
FROM traffic.http_requests_hourly
GROUP BY status_code
ORDER BY requests DESC
```

## Handle a blocked Basin Sink

Basin Pipelines is appropriate when the workload needs continuous event ingestion. Use the Worker binding for a private source and disable the stream's direct HTTP ingress if the stream should accept events only through your Worker. Check a written row through SQL after the flush. A successful intake response confirms receipt.

In the tested deployment, the bucket-scoped Catalog Write and R2 Bucket Item Write token authenticated to the Iceberg REST catalog and wrote tables via PyIceberg. Basin Catalog Sink creation rejected that same token with HTTP 422 and code `1012`. Adding account-wide `Workers R2 Storage Metadata Read` allowed the bucket details request and Sink creation still returned `1012`. The provider's Sink guide specifies `R2 Admin Read & Write`, which also grants broad R2 object and bucket access. The metadata-only group and the dashboard's `Workers R2 Storage Read` are different permissions. [Basin Catalog Sink authentication](https://developers.cloudflare.com/basin-pipelines/sinks/available-sinks/r2-data-catalog/#authentication) · [R2 token permissions](https://developers.cloudflare.com/r2/api/tokens/#permissions)

When continuous ingestion can wait, release the private R2 and SQL endpoints with no stream binding, display ingestion as paused, and return a clear `503` from the ingestion route. Keep the same authorization and storage checks on this release path. Use the bucket-scoped batch writer for the tables that are needed now. Reserve the intended Sink table name if you plan to enable the native Sink later. A Basin Catalog Sink creates its target table. [Basin Catalog Sink setup](https://developers.cloudflare.com/basin-pipelines/sinks/available-sinks/r2-data-catalog/)

## Keep access and credentials private

- Scope the Access application to the entire hostname. Allow the owner and the specific personal CLI service identity when CLI access is needed. Verify the signed Access assertion at the Worker, including issuer, audience, and the expected user or service identity. Disable Worker preview and `workers.dev` URLs, and check that neither bucket has a public development URL or custom domain. [Verify Access JWTs](https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/authorization-cookie/validating-json/)
- Use separate credentials for collection, table writes, SQL queries, and the CLI. Give the Worker a query-only secret with Basin SQL Read and only the required Catalog and R2 read scope. Keep the table writer on the ingestion machine. Protect local credentials with the project's encrypted secret storage. On a Home Manager setup, keep secrets outside generated shell files and the Nix store. Record the agreed rotation date and verify the replacement by making an authenticated request. [Basin SQL authentication](https://developers.cloudflare.com/basin-sql/query-data/#authentication) · [Rotate an Access service token](https://developers.cloudflare.com/cloudflare-one/access-controls/service-credentials/service-tokens/#rotate-service-token-secrets)
- Before release, inspect Access policies and storage visibility. After release, check an unauthenticated request, an authenticated R2 write/list/read round trip, and a live SQL response. Preserve useful SQL errors for the owner such as a missing namespace, and keep upstream authentication details out of client responses. Test the paused intake behavior when releasing without a Sink.
