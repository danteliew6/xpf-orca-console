-- Flash weeks available, most recent first.
SELECT DISTINCT flash_week_id, flash_week_label, flash_cluster
FROM dante_classic_stable_catalog.xpf_gold.v_arks_vs_typical
ORDER BY flash_week_id DESC
