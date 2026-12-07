import { useAnalyticsQuery, Alert, AlertDescription, AlertTitle, Badge, Button } from '@databricks/appkit-ui/react';
import { Copy, ShieldAlert, ShieldCheck } from 'lucide-react';
import { asRows, str } from '../lib/format';
import { useOrca } from '../lib/orca';

const truthy = (v: unknown) => String(v).toLowerCase() === 'true';

// "2026-12-07 05:50:12.1" (server time, naive) -> ms
const ms = (t: string | null) => (t ? Date.parse(t.replace(' ', 'T') + (t.endsWith('Z') ? '' : 'Z')) : NaN);

export function PersonaBanner() {
  const { persona, personaObj, viewAs, viewAsError, applying, reapply, setPersona } = useOrca();
  const { data } = useAnalyticsQuery('persona_matrix', {});
  const serverPersona = viewAs?.viewingAs ? viewAs.persona : null;

  // Server still impersonating a persona while the UI says "me" (e.g. left over from an earlier session).
  if (persona === 'me') {
    if (!serverPersona) return viewAs?.isAdmin && viewAsError ? <ErrorAlert message={viewAsError} /> : null;
    return (
      <Alert className="mb-4 border-[var(--warning)] [&>svg]:text-[var(--warning)]">
        <ShieldAlert className="h-4 w-4" />
        <AlertTitle>View as {serverPersona} is still active on the server</AlertTitle>
        <AlertDescription className="space-y-2 text-sm">
          <p>Your data below is filtered as that persona, not as you.</p>
          <Button size="sm" variant="outline" disabled={applying} onClick={() => setPersona('me')}>
            Exit View as
          </Button>
        </AlertDescription>
      </Alert>
    );
  }

  const inForce = !!viewAs?.viewingAs && viewAs.persona === persona;
  const rows = asRows(data).filter((r) => str(r.persona) === `xpf-persona-${persona}`);
  const visible = rows.filter((r) => truthy(r.rows_visible)).map((r) => str(r.region));
  const rowsChip = rows.length === 0 ? '—' : visible.length === rows.length ? 'All regions' : `${visible.join(', ')} only`;
  const names = rows[0] ? str(rows[0].customer_name) : '—';
  const commercial = rows[0] ? str(rows[0].commercial_terms) : '—';
  const left = viewAs?.expiresAt && viewAs.serverTime ? Math.max(0, Math.round((ms(viewAs.expiresAt) - ms(viewAs.serverTime)) / 60000)) : null;

  return (
    <Alert className={`mb-4 ${inForce ? '' : 'border-[var(--destructive)] [&>svg]:text-[var(--destructive)]'}`}>
      {inForce ? <ShieldCheck className="h-4 w-4" /> : <ShieldAlert className="h-4 w-4" />}
      <AlertTitle className="flex flex-wrap items-center gap-2">
        {inForce ? 'Viewing as' : 'NOT FILTERED — View as is not active for'} {personaObj.name}
        {personaObj.applicationId && (
          <span className="inline-flex items-center gap-1 font-mono text-xs font-normal text-muted-foreground">
            {personaObj.applicationId}
            <Button
              variant="ghost"
              size="icon"
              className="h-5 w-5"
              aria-label="Copy service principal id"
              onClick={() => navigator.clipboard?.writeText(personaObj.applicationId ?? '')}
            >
              <Copy className="h-3 w-3" />
            </Button>
          </span>
        )}
      </AlertTitle>
      <AlertDescription className="space-y-2">
        <div className="flex flex-wrap gap-2">
          <Badge variant="secondary">Rows: {rowsChip}</Badge>
          <Badge variant="secondary">Customer names: {names}</Badge>
          <Badge variant="secondary">Commercial terms: {commercial}</Badge>
        </div>
        {inForce ? (
          <p className="text-sm">
            Enforced by Unity Catalog ABAC. Identity in force on the platform:{' '}
            <code className="font-mono text-xs">{viewAs?.effectivePrincipal}</code>
            {left !== null && <> · expires in ~{left} min</>}
          </p>
        ) : (
          <div className="space-y-2 text-sm">
            <p>
              <strong>The data below is NOT filtered as this persona</strong> — the platform is evaluating access as{' '}
              <code className="font-mono text-xs">{viewAs?.effectivePrincipal ?? 'unknown'}</code>. The View as session may have
              expired.
            </p>
            <Button size="sm" variant="outline" disabled={applying} onClick={reapply}>
              Re-apply View as
            </Button>
          </div>
        )}
        {viewAsError && <p className="text-sm text-[var(--destructive)]">{viewAsError}</p>}
      </AlertDescription>
    </Alert>
  );
}

function ErrorAlert({ message }: { message: string }) {
  return (
    <Alert className="mb-4 border-[var(--destructive)] [&>svg]:text-[var(--destructive)]">
      <ShieldAlert className="h-4 w-4" />
      <AlertTitle>View as unavailable</AlertTitle>
      <AlertDescription className="text-sm">{message}</AlertDescription>
    </Alert>
  );
}
