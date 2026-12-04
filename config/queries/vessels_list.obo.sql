-- Vessels visible to the signed-in user.
SELECT DISTINCT vessel, service
FROM dante_classic_stable_catalog.xpf_gold.v_voyage_utilization
WHERE vessel IS NOT NULL
ORDER BY vessel
