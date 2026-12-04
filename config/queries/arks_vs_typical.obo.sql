-- @param fw INT = 202647
-- @param cluster STRING = AHE
-- ARKs flash-week voyages vs a typical flash week.
-- Reads the governed view directly (the fn_arks_vs_typical table function needs
-- EXECUTE, which the app's restricted-query OBO token does not carry).
SELECT
  service,
  vessel,
  CAST(voyage_no AS STRING) AS voyage_no,
  flash_status,
  CAST(planned_capacity_teu AS DOUBLE) AS planned_capacity_teu,
  CAST(typical_capacity_teu AS DOUBLE) AS typical_capacity_teu,
  CAST(z_capacity AS DOUBLE) AS z_capacity,
  CAST(z_booked AS DOUBLE) AS z_booked,
  CAST(z_eta_shift AS DOUBLE) AS z_eta_shift,
  differs_from_typical,
  remark
FROM dante_classic_stable_catalog.xpf_gold.v_arks_vs_typical
WHERE flash_week_id = :fw
  AND flash_cluster = :cluster
ORDER BY service
