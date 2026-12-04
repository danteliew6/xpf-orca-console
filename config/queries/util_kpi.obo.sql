-- @param service STRING = NJX
-- Utilization % current trailing 12 months vs the prior 12 months (departed).
SELECT
  CAST(MEASURE(`Utilization %`) AS DOUBLE) AS util_pct,
  CAST(MEASURE(`Booked TEU`) AS DOUBLE) AS booked_teu,
  CAST(MEASURE(`Cap TEU`) AS DOUBLE) AS cap_teu,
  CAST(MEASURE(`Sailings`) AS DOUBLE) AS sailings,
  CASE
    WHEN `Sailing Month` >= add_months(trunc(current_date(), 'MM'), -12) THEN 'current'
    ELSE 'prior'
  END AS period
FROM dante_classic_stable_catalog.xpf_gold.mv_utilization
WHERE `Sailing Status` = 'DEPARTED'
  AND `Sailing Month` >= add_months(trunc(current_date(), 'MM'), -24)
  AND (:service = '' OR Service = :service)
GROUP BY ALL
