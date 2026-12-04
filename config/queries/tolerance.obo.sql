-- Governed on-time tolerance (hours).
SELECT CAST(value AS DOUBLE) AS tolerance_h, updated_by, CAST(updated_at AS STRING) AS updated_at
FROM dante_classic_stable_catalog.xpf_gold.config_parameters
WHERE param = 'berth_on_time_tolerance_h'
