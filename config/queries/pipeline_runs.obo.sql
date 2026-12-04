-- Last 10 refresh-pipeline updates.
SELECT
  update_id,
  CAST(started_at AS STRING) AS started_at,
  CAST(ended_at AS STRING) AS ended_at,
  final_state,
  CAST(duration_s AS DOUBLE) AS duration_s,
  CAST(change_rows_ingested AS DOUBLE) AS change_rows_ingested,
  CAST(gold_rows_recomputed AS DOUBLE) AS gold_rows_recomputed
FROM dante_classic_stable_catalog.xpf_ops.v_pipeline_runs
ORDER BY started_at DESC
LIMIT 10
