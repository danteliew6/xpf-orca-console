-- @param vsl STRING = XPCAR
-- Vessel's latest completed round voyage vs 6-month average.
SELECT
  scope,
  CAST(voyage_no AS STRING) AS voyage_no,
  port_rotation,
  CAST(avg_pilot_h AS DOUBLE) AS avg_pilot_h,
  CAST(avg_berth_h AS DOUBLE) AS avg_berth_h,
  CAST(rv_days AS DOUBLE) AS rv_days
FROM dante_classic_stable_catalog.xpf_gold.fn_voyage_pattern_compare(:vsl)
