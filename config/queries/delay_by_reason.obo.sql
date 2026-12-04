-- Total delay hours by reason, trailing 12 months.
SELECT
  `Delay Reason` AS delay_reason,
  CAST(MEASURE(`Total Delay Hours`) AS DOUBLE) AS delay_h
FROM dante_classic_stable_catalog.xpf_gold.mv_schedule_reliability
WHERE `Call Month` >= add_months(trunc(current_date(), 'MM'), -12)
GROUP BY ALL
HAVING delay_h > 0
ORDER BY delay_h DESC
