-- On-time % by service, trailing 12 months.
SELECT
  Service AS service,
  CAST(MEASURE(`On-Time %`) AS DOUBLE) AS on_time_pct
FROM dante_classic_stable_catalog.xpf_gold.mv_schedule_reliability
WHERE `Call Month` >= add_months(trunc(current_date(), 'MM'), -12)
GROUP BY ALL
ORDER BY on_time_pct DESC
