import { Alert, AlertDescription, AlertTitle, Badge, Button } from '@databricks/appkit-ui/react';
import { Copy, ShieldAlert } from 'lucide-react';
import { useOrca, type PersonaKey } from '../lib/orca';

// Effective-access summary per persona (mirrors xpf_security.v_persona_effective_access).
const ACCESS: Record<PersonaKey, { rows: string; names: string; commercial: string }> = {
  me: { rows: 'All regions', names: 'clear', commercial: 'visible' },
  'global-manager': { rows: 'All regions', names: 'clear', commercial: 'visible' },
  'south-asia-ops': { rows: 'South Asia only', names: 'pseudonymised', commercial: 'restricted' },
  'europe-ops': { rows: 'Europe only', names: 'clear', commercial: 'restricted' },
  'sea-ops': { rows: 'Southeast Asia only', names: 'pseudonymised', commercial: 'restricted' },
  'bi-reader': { rows: 'All regions', names: 'pseudonymised', commercial: 'restricted' },
  'genie-agent': { rows: 'All regions', names: 'pseudonymised', commercial: 'restricted' },
};

export function PersonaBanner() {
  const { persona, personaObj, config } = useOrca();
  if (persona === 'me') return null;
  const access = ACCESS[persona];
  const previewOnly = !config?.personaSecretsConfigured;

  return (
    <Alert
      className={`mb-4 ${previewOnly ? 'border-[var(--warning)] text-foreground [&>svg]:text-[var(--warning)]' : ''}`}
    >
      <ShieldAlert className="h-4 w-4" />
      <AlertTitle className="flex flex-wrap items-center gap-2">
        Viewing as {personaObj.name}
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
          <Badge variant="secondary">Rows: {access.rows}</Badge>
          <Badge variant="secondary">Customer names: {access.names}</Badge>
          <Badge variant="secondary">Commercial terms: {access.commercial}</Badge>
        </div>
        {previewOnly ? (
          <p className="text-sm">
            <strong>Preview only</strong> — persona credentials are not configured in this deployment, so the data is
            <strong> not</strong> re-filtered as this persona. The panels below still run as you. This panel and the
            Access Lab show the governed access this persona <em>would</em> have.
          </p>
        ) : (
          <p className="text-sm">Data below is enforced by Unity Catalog ABAC as this service principal.</p>
        )}
      </AlertDescription>
    </Alert>
  );
}
