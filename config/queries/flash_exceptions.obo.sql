-- Count of flash-week exceptions in the latest completed flash week (<= 202647).
SELECT CAST(count(*) AS DOUBLE) AS exceptions,
       max(flash_week_label) AS flash_week_label
FROM dante_classic_stable_catalog.xpf_gold.v_arks_vs_typical
WHERE differs_from_typical
  AND flash_week_id = (
    SELECT max(flash_week_id)
    FROM dante_classic_stable_catalog.xpf_gold.v_arks_vs_typical
    WHERE flash_week_id <= 202647
  )
