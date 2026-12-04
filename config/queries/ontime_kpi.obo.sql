-- On-time % and avg delay, current trailing 12 months vs prior 12 months.
SELECT
  CAST(MEASURE(`On-Time %`) AS DOUBLE) AS on_time_pct,
  CAST(MEASURE(`Avg Delay Hours`) AS DOUBLE) AS avg_delay_h,
  CAST(MEASURE(`Port Calls`) AS DOUBLE) AS calls,
  CASE
    WHEN `Call Month` >= add_months(trunc(current_date(), 'MM'), -12) THEN 'current'
    ELSE 'prior'
  END AS period
FROM dante_classic_stable_catalog.xpf_gold.mv_schedule_reliability
WHERE `Call Month` >= add_months(trunc(current_date(), 'MM'), -24)
GROUP BY ALL
