-- Last 20 simulator change-log events.
SELECT
  tag,
  source_table,
  op,
  business_key,
  detail,
  CAST(applied_at AS STRING) AS applied_at
FROM dante_classic_stable_catalog.xpf_ops.change_log
ORDER BY applied_at DESC
LIMIT 20
