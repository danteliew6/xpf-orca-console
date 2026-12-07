import { createApp, server, analytics, genie } from '@databricks/appkit';
import { applyPersona, HttpError, readStatus } from './viewAs';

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
  // The analytics cache is keyed per signed-in user, not per View-as persona. With caching on, switching persona would
  // keep returning the previous persona's cached rows, so the governed (ABAC) result would look unchanged.
  cache: { enabled: false },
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


      // ---- View as (governed impersonation) -------------------------------------------------------------
      const userToken = (req: { headers: Record<string, string | string[] | undefined> }): string | null => {
        const t = req.headers['x-forwarded-access-token'];
        return typeof t === 'string' && t.length > 0 ? t : null;
      };
      const fail = (res: { status: (c: number) => { json: (b: unknown) => void } }, err: unknown) => {
        if (err instanceof HttpError) return res.status(err.status).json({ error: err.message });
        console.error('view-as error', err);
        return res.status(502).json({ error: err instanceof Error ? err.message : 'View-as request failed' });
      };

      // Who am I really, and which identity do the ABAC policies evaluate right now?
      app.get('/api/view-as', async (req, res) => {
        const t = userToken(req);
        if (!t) return res.status(401).json({ error: 'No user token (user authorization is not enabled for this app).' });
        try {
          res.set('Cache-Control', 'no-store');
          return res.json(await readStatus(t));
        } catch (err) {
          return fail(res, err);
        }
      });

      // Switch persona ('me' clears). Admin-only; verified server-side from the viewer's own token.
      app.post('/api/view-as', async (req, res) => {
        const t = userToken(req);
        if (!t) return res.status(401).json({ error: 'No user token (user authorization is not enabled for this app).' });
        const persona = typeof req.body?.persona === 'string' ? req.body.persona : '';
        if (!persona) return res.status(400).json({ error: 'persona is required' });
        try {
          res.set('Cache-Control', 'no-store');
          return res.json(await applyPersona(t, persona));
        } catch (err) {
          return fail(res, err);
        }
      });

      // Static runtime configuration the client needs to render correctly.
      app.get('/api/config', (_req, res) => {
        res.json({
          catalog,
          warehouseId: process.env.DATABRICKS_WAREHOUSE_ID ?? null,
          genieScopes: Object.keys(genieSpaces),
          // Persona switching is platform-side: the server writes xpf_security.view_as for a verified admin and Unity
          // Catalog ABAC policies then evaluate every query as that persona (no persona credentials required).
          viewAsMode: 'platform',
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
