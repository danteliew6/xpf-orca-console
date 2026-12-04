-- Count of flagged voyages per flash week, last 12 flash weeks.
SELECT flash_week_label, flash_week_id,
       CAST(SUM(CASE WHEN differs_from_typical THEN 1 ELSE 0 END) AS DOUBLE) AS flagged,
       CAST(COUNT(*) AS DOUBLE) AS voyages
FROM dante_classic_stable_catalog.xpf_gold.v_arks_vs_typical
WHERE flash_week_id IN (
  SELECT flash_week_id FROM (
    SELECT DISTINCT flash_week_id
    FROM dante_classic_stable_catalog.xpf_gold.v_arks_vs_typical
    ORDER BY flash_week_id DESC
    LIMIT 12
  )
)
GROUP BY flash_week_label, flash_week_id
ORDER BY flash_week_id
