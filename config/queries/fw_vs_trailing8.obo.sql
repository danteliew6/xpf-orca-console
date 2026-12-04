-- @param svc STRING = NJX
-- @param fw INT = 202635
-- Flash-week utilization vs trailing 8 flash weeks by port pair.
SELECT
  port_pair,
  CAST(fw_util_pct AS DOUBLE) AS fw_util_pct,
  CAST(trailing8_avg_pct AS DOUBLE) AS trailing8_avg_pct,
  CAST(diff_pp AS DOUBLE) AS diff_pp
FROM dante_classic_stable_catalog.xpf_gold.fn_fw_vs_trailing8(:svc, :fw)
ORDER BY diff_pp DESC
