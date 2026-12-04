-- Rows per region visible to the signed-in user (row-level security demo).
SELECT region, CAST(count(*) AS DOUBLE) AS rows_visible
FROM dante_classic_stable_catalog.xpf_gold.fact_capacity_leg
GROUP BY region
ORDER BY region
