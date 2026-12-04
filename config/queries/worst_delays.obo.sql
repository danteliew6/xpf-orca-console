-- Worst 40 late port calls, trailing 12 months.
SELECT
  date_format(call_month, 'yyyy-MM') AS month,
  service,
  vessel,
  CAST(voyage_no AS STRING) AS voyage_no,
  port_terminal,
  delay_reason,
  CAST(delay_hours AS DOUBLE) AS delay_h
FROM dante_classic_stable_catalog.xpf_gold.v_port_call_reliability
WHERE NOT on_time
  AND call_month >= add_months(trunc(current_date(), 'MM'), -12)
ORDER BY delay_hours DESC
LIMIT 40
