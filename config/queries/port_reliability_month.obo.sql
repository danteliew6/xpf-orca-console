-- @param pt STRING = NLRTM-DDE
-- @param yr INT = 2026
-- Monthly reliability for a port terminal with two-proportion z-test flags.
SELECT
  date_format(call_month, 'yyyy-MM') AS month,
  CAST(calls AS DOUBLE) AS calls,
  CAST(reliability_pct AS DOUBLE) AS reliability_pct,
  CAST(yearly_reliability_pct AS DOUBLE) AS yearly_reliability_pct,
  CAST(z AS DOUBLE) AS z,
  significant
FROM dante_classic_stable_catalog.xpf_gold.fn_port_reliability_by_month(:pt, :yr)
ORDER BY month
