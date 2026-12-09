---
name: data-science
description: Use when designing analytics schemas, evolving Iceberg tables, building a private data lake, or validating access-log imports and traffic statistics with Cloudflare Analytics, R2, Basin Catalog, Basin SQL, and PyIceberg.
---

# Data science

Start from the question the data must answer. Write down the population, source, time window, timezone, and grain before choosing a table or query. For HTTP traffic, distinguish requests seen at the edge from requests that reached the application.

## Schema design

Read the [analytics schema guide](references/analytics-schema.md) when defining a dataset, adding a grain, or changing a published table. It covers table boundaries, measurement semantics, and compatibility checks for historical data.

## Data and ingestion

- Keep captured source files in private object storage, queryable rows in typed tables, and dataset context in Git. For each table, record the grain, key, units, source filters, sample semantics, and a working query. Carry the source object's key in the table so results can be traced back to the export.
- Prefer the smallest useful projection. For traffic volume and response status, collect time, method, status, and aggregate measures. Bring in request-level fields only when the question needs them and the approved source provides them.
- Use half-open time windows with an explicit timezone. Save each validated export at a stable object key before writing the table. On retry, reuse the stored export and insert only missing logical keys. Use a single writer or an explicit coordination mechanism for concurrent imports.
- Check the actual row grain and a reference total after loading. Sum the request measure for a table of aggregate groups. `COUNT(*)` counts groups. Rerun the same input and verify that the row count and total stay stable.

## Cloudflare

Read [the R2 and Basin guide](references/cloudflare-basin.md) to collect hostname traffic, choose between Basin Pipelines and a batch Iceberg writer, or verify an owner-only analytics endpoint. The guide includes a verified fallback for a Basin Catalog Sink that rejects a bucket-scoped key.

## Reporting

State the period, source, and coverage beside the result. Mark sampled estimates, missing windows, and in-progress days. Verify access behavior with an authenticated and an unauthenticated request. Use those checks to describe current behavior and retain uncertainty about what caused past status codes.
