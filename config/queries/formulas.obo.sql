-- Governed BI formulas with their parity-check result.
SELECT
  f.formula_id,
  f.formula_name,
  f.dashboard,
  f.description,
  f.input_tables,
  f.transformation_steps,
  f.python_source,
  p.result AS parity_result,
  CAST(p.match_pct AS DOUBLE) AS match_pct,
  CAST(p.rows_compared AS DOUBLE) AS rows_compared
FROM dante_classic_stable_catalog.xpf_gold.bi_formula f
LEFT JOIN dante_classic_stable_catalog.xpf_gold.bi_parity_check p
  ON f.formula_id = p.formula_id
ORDER BY f.formula_id
