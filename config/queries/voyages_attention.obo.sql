-- Voyages needing attention: low utilization or late calls in the last 30 days.
SELECT service, vessel, CAST(voyage_no AS STRING) AS voyage_no,
       CAST(sailing_date AS STRING) AS event_date,
       CAST(utilization_pct AS DOUBLE) AS metric, 'Low utilization' AS reason
FROM dante_classic_stable_catalog.xpf_gold.v_voyage_utilization
WHERE sailing_status = 'DEPARTED'
  AND sailing_date >= date_sub(current_date(), 30)
  AND utilization_pct < 50
UNION ALL
SELECT service, vessel, CAST(voyage_no AS STRING) AS voyage_no,
       CAST(CAST(proforma_etb AS DATE) AS STRING) AS event_date,
       CAST(delay_hours AS DOUBLE) AS metric, concat('Late call ', port_terminal) AS reason
FROM dante_classic_stable_catalog.xpf_gold.v_port_call_reliability
WHERE NOT on_time
  AND proforma_etb >= date_sub(current_date(), 30)
ORDER BY event_date DESC
LIMIT 50
