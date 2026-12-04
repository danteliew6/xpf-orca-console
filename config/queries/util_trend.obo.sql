-- @param service STRING = NJX
-- Monthly utilization trend (departed), trailing 12 months.
SELECT
  date_format(`Sailing Month`, 'yyyy-MM') AS month,
  CAST(MEASURE(`Utilization %`) AS DOUBLE) AS util_pct,
  CAST(MEASURE(`Booked TEU`) AS DOUBLE) AS booked_teu,
  CAST(MEASURE(`Sailings`) AS DOUBLE) AS sailings
FROM dante_classic_stable_catalog.xpf_gold.mv_utilization
WHERE `Sailing Status` = 'DEPARTED'
  AND `Sailing Month` >= add_months(trunc(current_date(), 'MM'), -12)
  AND `Sailing Month` < trunc(current_date(), 'MM')
  AND (:service = '' OR Service = :service)
GROUP BY ALL
ORDER BY month
