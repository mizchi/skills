# Designing analytics schemas

## Choose the grain and the keys

Write down what a row represents in terms of the activity being measured. Derive the stable key, descriptive attributes, and measures from that grain. An individual event, a periodic snapshot, and a session summary each answer different questions. Keep them in distinct tables when consumers need to query them separately. [Kimball dimensional modeling techniques](https://www.kimballgroup.com/data-warehouse-business-intelligence-resources/kimball-techniques/dimensional-modeling-techniques/)

For a small private lake, keep immutable, versioned source files in object storage and publish the smallest typed table that answers the current question. Keep stable IDs and source references on the rows. Add a normalization step when source formats or versions need a common representation. Add shared dimensions when multiple tables need consistent descriptors or history. Physical layers and a star schema are design choices that depend on the consumers and sources. [dbt project structure](https://docs.getdbt.com/best-practices/how-we-structure/1-guide-overview)

For a game trial, start with one row per session keyed by `run_id`. A seed identifies the starting world and can repeat across trials. For analysis of repeated failures, add one row per decision attempt keyed by `(run_id, attempt_id)`. Give retries separate attempt IDs and keep the checkpoint or request ID for grouping them. Multiple attempts can observe the same turn. Before joining a child table to compute session metrics, aggregate to one row per session or check that the join preserves the session count and measures.

## Make measures comparable

- Define the population, units, inclusion filters, and denominator. Keep a rate's numerator and denominator and recompute their ratio at the requested grain. Describe which axes a measure can be summed across. For example, report maximum depth with `MAX` and aggregate request volume with `SUM`. [Kimball fact table techniques](https://www.kimballgroup.com/data-warehouse-business-intelligence-resources/kimball-techniques/dimensional-modeling-techniques/)
- Distinguish zero from missing or unobserved values. Keep censored, timed-out, and errored trials identifiable. A game starting from a checkpoint measures progress from that checkpoint. A fresh game measures survival and depth from turn zero. Keep start conditions, policy and model versions, and the terminal status available for cohort filters.
- Keep occurrence time and ingestion time separate when measuring coverage or ordering late data. Record which timestamp a query uses, the timezone, and which windows are complete. Version metric definitions when a change would alter historical comparisons.

## Evolve the schema

Keep the source format version with the raw payload when producers can change independently. Preserve the original export and map each supported version to the analytical contract in the loader. For changed definitions, backfill from source only when old records contain the necessary evidence.

| Change | Default for a published table |
| --- | --- |
| Add a measure or attribution field | Add a nullable column without a historical default. Record it for new rows and leave earlier rows `NULL` where the source has no evidence. |
| Widen a type or rename a field | Use the table format's schema migration and verify the writer, reader, and existing queries. Iceberg tracks fields by ID. Queries that reference the old name still need coordination. |
| Change a field's meaning, unit, or representation | Add a new column with a distinct definition. Backfill where the source supports it. |
| Change what one row represents | Create a new table with its own grain and key. |

Iceberg supports compatible schema changes through table metadata. Verify behavior with the format version, catalog, writer, and query engine in use. An optional field with no historical default reads as null for data written before the field was added. [Iceberg schema evolution](https://iceberg.apache.org/docs/latest/evolution/#schema-evolution) · [Iceberg table specification](https://iceberg.apache.org/spec/#default-values)

## Validate against source and query

Record a representative query with the contract. Check key uniqueness and required fields, status domains, and child-to-parent references where those assumptions matter. Reconcile a count or measure against a known source slice. Use an old record and a new record to verify an evolved table through the production query engine. Replay the same input and verify that the keys and aggregate totals stay stable. [dbt data tests](https://docs.getdbt.com/docs/build/data-tests)
