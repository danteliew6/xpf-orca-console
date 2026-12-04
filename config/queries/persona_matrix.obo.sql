-- Persona effective-access matrix (persona x region).
SELECT
  persona,
  region,
  rows_visible,
  customer_name,
  commercial_terms,
  description
FROM dante_classic_stable_catalog.xpf_security.v_persona_effective_access
ORDER BY persona, region
