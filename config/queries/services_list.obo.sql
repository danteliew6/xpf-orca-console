-- Services visible to the signed-in user (respects row-level security), with region.
SELECT DISTINCT service, region
FROM dante_classic_stable_catalog.xpf_gold.v_voyage_utilization
ORDER BY service
