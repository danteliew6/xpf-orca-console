import { createApp, server, analytics, genie } from '@databricks/appkit';

const catalog = process.env.ORCA_CATALOG ?? 'dante_classic_stable_catalog';

const genieSpaces: Record<string, string> = {};
const spaceEnv: Record<string, string | undefined> = {
  capacity: process.env.ORCA_GENIE_CAPACITY,
  schedule: process.env.ORCA_GENIE_SCHEDULE,
  arks: process.env.ORCA_GENIE_ARKS,
  formula: process.env.ORCA_GENIE_FORMULA,
  combined: process.env.ORCA_GENIE_COMBINED,
};
for (const [alias, id] of Object.entries(spaceEnv)) {
  if (id) genieSpaces[alias] = id;
}

await createApp({
  plugins: [
    server(),
    analytics({}),
    ...(Object.keys(genieSpaces).length > 0 ? [genie({ spaces: genieSpaces })] : []),
  ],
  async onPluginsReady(appkit) {
    appkit.server.extend((app) => {
      // Signed-in user identity (from the Apps proxy headers).
      app.get('/api/whoami', (req, res) => {
        const user =
          (req.headers['x-forwarded-email'] as string | undefined) ??
          (req.headers['x-forwarded-user'] as string | undefined) ??
          null;
        res.json({ user });
      });

      // Static runtime configuration the client needs to render correctly.
      app.get('/api/config', (_req, res) => {
        res.json({
          catalog,
          warehouseId: process.env.DATABRICKS_WAREHOUSE_ID ?? null,
          genieScopes: Object.keys(genieSpaces),
          // Persona M2M secrets are not attached in this deployment, so the
          // "View as" switcher runs in preview-only mode: it reflects the
          // governed access matrix but does not re-filter data.
          personaSecretsConfigured: false,
          // Write-backs (glossary edits, governed-logic edits, feedback inserts)
          // and admin job/pipeline triggers require privileges this app does not
          // hold, so those actions are disabled and surfaced as read-only.
          writeEnabled: false,
          adminActionsEnabled: false,
        });
      });
    });
  },
}).catch((err) => {
  console.error(err);
  process.exit(1);
});
