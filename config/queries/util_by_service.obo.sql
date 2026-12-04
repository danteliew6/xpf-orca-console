-- Utilization % by service, trailing 12 months (departed).
SELECT
  Service AS service,
  Region AS region,
  CAST(MEASURE(`Utilization %`) AS DOUBLE) AS util_pct
FROM dante_classic_stable_catalog.xpf_gold.mv_utilization
WHERE `Sailing Status` = 'DEPARTED'
  AND `Sailing Date` >= add_months(current_date(), -12)
GROUP BY ALL
ORDER BY util_pct DESC
