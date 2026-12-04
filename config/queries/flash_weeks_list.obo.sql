-- Flash weeks available, most recent first (one row per week; cluster is a
-- separate control).
SELECT flash_week_id, max(flash_week_label) AS flash_week_label
FROM dante_classic_stable_catalog.xpf_gold.v_arks_vs_typical
GROUP BY flash_week_id
ORDER BY flash_week_id DESC
