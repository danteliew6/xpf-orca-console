-- @param service STRING = NJX
-- Port-pair (leg) utilization, trailing 12 months.
SELECT
  service,
  port_pair,
  load_port,
  disch_port,
  CAST(sum(capacity_teu) AS DOUBLE) AS capacity_teu,
  CAST(sum(load_teu) AS DOUBLE) AS load_teu,
  CAST(avg(utilization_calc_pct) AS DOUBLE) AS util_pct,
  CAST(count(*) AS DOUBLE) AS legs
FROM dante_classic_stable_catalog.xpf_gold.v_leg_utilization
WHERE sailing_date >= add_months(current_date(), -12)
  AND (:service = '' OR service = :service)
GROUP BY service, port_pair, load_port, disch_port
ORDER BY util_pct ASC
LIMIT 100
