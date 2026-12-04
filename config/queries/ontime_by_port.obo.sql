-- On-time % by port terminal, trailing 12 months (worst first).
SELECT
  `Port Terminal` AS port_terminal,
  CAST(MEASURE(`On-Time %`) AS DOUBLE) AS on_time_pct,
  CAST(MEASURE(`Port Calls`) AS DOUBLE) AS calls
FROM dante_classic_stable_catalog.xpf_gold.mv_schedule_reliability
WHERE `Call Month` >= add_months(trunc(current_date(), 'MM'), -12)
GROUP BY ALL
HAVING calls >= 5
ORDER BY on_time_pct ASC
LIMIT 15
