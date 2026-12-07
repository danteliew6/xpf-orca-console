// Platform "View as" for the XPF console.
//
// ABAC policies in Unity Catalog decide what a query returns from the identity running it.
// `xpf_security.fn_effective_principal()` returns the *View-as persona* of an allow-listed admin (row in
// `xpf_security.view_as`), otherwise the real caller. So switching persona = writing/clearing that row; every
// subsequent query by that admin (SQL panels AND Genie) is then evaluated as the persona by Unity Catalog.
//
//   * Reads  (what identity is really in force)  -> viewer's own OBO token, through the view v_view_as_status
//                                                   (the app's OBO scope can read views, not call routines).
//   * Writes (set / clear the persona row)       -> app service principal, ONLY after the server verified from the
//                                                   viewer's own token that the viewer is an allow-listed admin.

const CATALOG = (process.env.ORCA_CATALOG ?? 'dante_classic_stable_catalog').replace(/[^A-Za-z0-9_]/g, '');
const SEC = `${CATALOG}.xpf_security`;
const EXPIRY_MINUTES = 30;

export interface ViewAsStatus {
  viewer: string;
  effectivePrincipal: string;
  viewingAs: boolean;
  isAdmin: boolean;
  persona: string | null; // e.g. "europe-ops" (without the xpf-persona- prefix)
  expiresAt: string | null;
  serverTime: string;
}

function hostUrl(): string {
  const h = process.env.DATABRICKS_HOST ?? '';
  if (!h) throw new Error('DATABRICKS_HOST is not set');
  return h.startsWith('http') ? h.replace(/\/$/, '') : `https://${h.replace(/\/$/, '')}`;
}

interface StatementParam {
  name: string;
  value: string;
}

async function runStatement(token: string, statement: string, parameters: StatementParam[] = []): Promise<Record<string, string | null>[]> {
  const warehouseId = process.env.DATABRICKS_WAREHOUSE_ID;
  if (!warehouseId) throw new Error('DATABRICKS_WAREHOUSE_ID is not set');
  const res = await fetch(`${hostUrl()}/api/2.0/sql/statements`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      warehouse_id: warehouseId,
      statement,
      parameters: parameters.map((p) => ({ name: p.name, value: p.value, type: 'STRING' })),
      wait_timeout: '30s',
      on_wait_timeout: 'CANCEL',
    }),
  });
  const body = (await res.json()) as {
    status?: { state?: string; error?: { message?: string } };
    manifest?: { schema?: { columns?: { name: string }[] } };
    result?: { data_array?: (string | null)[][] };
    message?: string;
  };
  if (!res.ok) throw new Error(`SQL request failed (${res.status}): ${body.message ?? 'unknown error'}`);
  if (body.status?.state !== 'SUCCEEDED') throw new Error(body.status?.error?.message ?? `SQL statement ${body.status?.state ?? 'failed'}`);
  const cols = (body.manifest?.schema?.columns ?? []).map((c) => c.name);
  return (body.result?.data_array ?? []).map((row) => Object.fromEntries(cols.map((c, i) => [c, row[i] ?? null])));
}

// ---- app service principal token (client credentials), cached until shortly before expiry -------------------
let spToken: { value: string; expiresAt: number } | null = null;
async function appToken(): Promise<string> {
  if (spToken && spToken.expiresAt > Date.now() + 60_000) return spToken.value;
  const id = process.env.DATABRICKS_CLIENT_ID;
  const secret = process.env.DATABRICKS_CLIENT_SECRET;
  if (!id || !secret) throw new Error('App service principal credentials are not available in this environment');
  const res = await fetch(`${hostUrl()}/oidc/v1/token`, {
    method: 'POST',
    headers: { Authorization: `Basic ${Buffer.from(`${id}:${secret}`).toString('base64')}`, 'Content-Type': 'application/x-www-form-urlencoded' },
    body: 'grant_type=client_credentials&scope=all-apis',
  });
  const body = (await res.json()) as { access_token?: string; expires_in?: number };
  if (!res.ok || !body.access_token) throw new Error(`Could not obtain app token (${res.status})`);
  spToken = { value: body.access_token, expiresAt: Date.now() + (body.expires_in ?? 3600) * 1000 };
  return spToken.value;
}

// ---- public API ----------------------------------------------------------------------------------------------
export async function readStatus(userToken: string): Promise<ViewAsStatus> {
  const rows = await runStatement(
    userToken,
    `SELECT viewer, effective_principal, CAST(viewing_as AS STRING) AS viewing_as, CAST(is_admin AS STRING) AS is_admin, persona, CAST(expires_at AS STRING) AS expires_at, CAST(current_timestamp() AS STRING) AS server_time FROM ${SEC}.v_view_as_status`,
  );
  const r = rows[0];
  if (!r) throw new Error('Status view returned no row');
  return {
    viewer: r.viewer ?? '',
    effectivePrincipal: r.effective_principal ?? '',
    viewingAs: r.viewing_as === 'true',
    isAdmin: r.is_admin === 'true',
    persona: r.persona ? r.persona.replace(/^xpf-persona-/, '') : null,
    expiresAt: r.expires_at,
    serverTime: r.server_time ?? '',
  };
}

const PERSONA_KEY = /^[a-z][a-z-]{1,30}$/;

// Sets (persona = key) or clears (persona = 'me') the View-as row for the verified admin. Returns the fresh status.
export async function applyPersona(userToken: string, persona: string): Promise<ViewAsStatus> {
  const before = await readStatus(userToken); // identity comes from the viewer's own token, never from the request body
  if (!before.isAdmin) throw new HttpError(403, 'View as is limited to allow-listed administrators.');
  const sp = await appToken();

  if (persona === 'me') {
    await runStatement(sp, `DELETE FROM ${SEC}.view_as WHERE viewer = :viewer`, [{ name: 'viewer', value: before.viewer }]);
    await runStatement(sp, `INSERT INTO ${SEC}.view_as_log VALUES (:viewer, 'me', 'clear', current_timestamp())`, [{ name: 'viewer', value: before.viewer }]);
    return readStatus(userToken);
  }
  if (!PERSONA_KEY.test(persona)) throw new HttpError(400, 'Unknown persona.');
  const personaName = `xpf-persona-${persona}`;
  const found = await runStatement(sp, `SELECT application_id FROM ${SEC}.personas WHERE persona = :persona`, [{ name: 'persona', value: personaName }]);
  const applicationId = found[0]?.application_id;
  if (!applicationId) throw new HttpError(404, `Persona '${persona}' is not defined in xpf_security.personas.`);

  await runStatement(
    sp,
    `MERGE INTO ${SEC}.view_as t USING (SELECT :viewer AS viewer, :persona AS persona, :principal AS persona_principal, current_timestamp() AS set_at, current_timestamp() + INTERVAL ${EXPIRY_MINUTES} MINUTES AS expires_at) s ON t.viewer = s.viewer WHEN MATCHED THEN UPDATE SET * WHEN NOT MATCHED THEN INSERT *`,
    [
      { name: 'viewer', value: before.viewer },
      { name: 'persona', value: personaName },
      { name: 'principal', value: applicationId },
    ],
  );
  await runStatement(sp, `INSERT INTO ${SEC}.view_as_log VALUES (:viewer, :persona, 'set', current_timestamp())`, [
    { name: 'viewer', value: before.viewer },
    { name: 'persona', value: personaName },
  ]);
  const after = await readStatus(userToken);
  // Never report success unless the platform confirms the persona is really the identity in force.
  if (!after.viewingAs || after.persona !== persona) throw new HttpError(500, 'View-as was written but is not in force; refusing to report success.');
  return after;
}

export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
