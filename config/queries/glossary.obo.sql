-- Business glossary terms (same definitions the chatbot and Power BI use).
SELECT
  term,
  definition,
  business_owner,
  source_system,
  related_objects,
  formula_id,
  last_updated_by,
  CAST(last_updated_at AS STRING) AS last_updated_at
FROM dante_classic_stable_catalog.xpf_knowledge.business_glossary
ORDER BY term
