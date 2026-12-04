-- @param pt STRING = NLRTM-DDE
-- @param yr INT = 2026
-- Monthly berth reliability for a port terminal vs its full-year rate.
-- Plain aggregation of the governed v_port_call_reliability view. The governed
-- significance test (fn_port_reliability_by_month) is a table function that the
-- app's restricted-query OBO token cannot EXECUTE, so the z-test flag is omitted
-- here rather than recomputed with a possibly-different definition.
WITH calls AS (
  SELECT call_month, on_time
  FROM dante_classic_stable_catalog.xpf_gold.v_port_call_reliability
  WHERE port_terminal = :pt AND year(call_month) = :yr
)
SELECT
  date_format(call_month, 'yyyy-MM') AS month,
  CAST(count(*) AS DOUBLE) AS calls,
  CAST(round(100.0 * avg(CASE WHEN on_time THEN 1 ELSE 0 END), 1) AS DOUBLE) AS reliability_pct,
  CAST(round(100.0 * (SELECT avg(CASE WHEN on_time THEN 1 ELSE 0 END) FROM calls), 1) AS DOUBLE) AS yearly_reliability_pct
FROM calls
GROUP BY call_month
ORDER BY month
