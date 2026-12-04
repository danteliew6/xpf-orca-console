-- Port terminals visible to the signed-in user.
SELECT DISTINCT port_terminal
FROM dante_classic_stable_catalog.xpf_gold.v_port_call_reliability
WHERE port_terminal IS NOT NULL
ORDER BY port_terminal
