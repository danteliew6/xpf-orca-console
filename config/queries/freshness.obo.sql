-- Source freshness: source vs silver vs gold timestamps and lag.
SELECT
  source_table,
  CAST(source_last_updated AS STRING) AS source_last_updated,
  CAST(silver_last_updated AS STRING) AS silver_last_updated,
  CAST(gold_last_updated AS STRING) AS gold_last_updated,
  CAST(lag_silver_min AS DOUBLE) AS lag_silver_min,
  CAST(lag_gold_min AS DOUBLE) AS lag_gold_min
FROM dante_classic_stable_catalog.xpf_ops.v_freshness
ORDER BY source_table
