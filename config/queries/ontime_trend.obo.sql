-- Monthly berth on-time trend, trailing 12 months.
SELECT
  date_format(`Call Month`, 'yyyy-MM') AS month,
  CAST(MEASURE(`On-Time %`) AS DOUBLE) AS on_time_pct,
  CAST(MEASURE(`Port Calls`) AS DOUBLE) AS calls,
  CAST(MEASURE(`Avg Delay Hours`) AS DOUBLE) AS avg_delay_h
FROM dante_classic_stable_catalog.xpf_gold.mv_schedule_reliability
WHERE `Call Month` >= add_months(trunc(current_date(), 'MM'), -12)
  AND `Call Month` < trunc(current_date(), 'MM')
GROUP BY ALL
ORDER BY month
