-- @param service STRING = NJX
-- Top customers by TEU, trailing 12 months. customer_name and
-- contract_teu_per_sailing are governed by ABAC column masks — they may come
-- back pseudonymised or NULL for roles without entitlement.
SELECT
  customer_name,
  segment,
  CAST(SUM(teu) AS DOUBLE) AS teu,
  CAST(ROUND(AVG(contract_teu_per_sailing), 0) AS DOUBLE) AS contract_teu_per_sailing,
  CAST(ROUND(SUM(teu) / COUNT(DISTINCT leg_id), 1) AS DOUBLE) AS avg_teu_per_leg
FROM dante_classic_stable_catalog.xpf_gold.fact_customer_load
WHERE sailing_date >= add_months(current_date(), -12)
  AND (:service = '' OR service = :service)
GROUP BY customer_name, segment
ORDER BY teu DESC
LIMIT 10
