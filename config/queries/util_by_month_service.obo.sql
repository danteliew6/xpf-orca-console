-- Utilization % by month and service (one column per service), trailing 12 months.
SELECT
  date_format(`Sailing Month`, 'yyyy-MM') AS month,
  Service AS service,
  CAST(MEASURE(`Utilization %`) AS DOUBLE) AS util_pct
FROM dante_classic_stable_catalog.xpf_gold.mv_utilization
WHERE `Sailing Status` = 'DEPARTED'
  AND `Sailing Month` >= add_months(trunc(current_date(), 'MM'), -12)
  AND `Sailing Month` < trunc(current_date(), 'MM')
GROUP BY ALL
ORDER BY month
