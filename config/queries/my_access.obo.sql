-- The signed-in user's region entitlements.
SELECT principal, region
FROM dante_classic_stable_catalog.xpf_security.region_access
WHERE principal = current_user()
ORDER BY region
