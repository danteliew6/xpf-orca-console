import { useAnalyticsQuery } from '@databricks/appkit-ui/react';
import {
  Badge,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@databricks/appkit-ui/react';
import { Globe, Lock, RefreshCw } from 'lucide-react';
import { asRows, num, relativeTime, str } from '../lib/format';
import { PERSONAS, useOrca, type PersonaKey } from '../lib/orca';

export function RegionBadge() {
  const { personaObj } = useOrca();
  const { data } = useAnalyticsQuery('services_list', {});
  const rows = asRows(data);
  const regions = Array.from(new Set(rows.map((r) => str(r.region)).filter(Boolean)));

  // Derived from the data the signed-in identity can actually see (row-level security), not from the persona label.
  const regional = regions.length === 1 && personaObj.key !== 'me';
  if (regional) {
    return (
      <Badge variant="outline" className="gap-1 border-[var(--destructive)] text-[var(--destructive)]">
        <Lock className="h-3 w-3" /> Viewing: {regions.join(', ')} only
      </Badge>
    );
  }
  return (
    <Badge variant="outline" className="gap-1">
      <Globe className="h-3 w-3" /> {regions.length <= 1 && regions[0] ? `Viewing: ${regions[0]}` : 'All regions'}
    </Badge>
  );
}

export function FreshnessChip() {
  const { data } = useAnalyticsQuery('freshness', {});
  const rows = asRows(data);
  const latest = rows
    .map((r) => str(r.silver_last_updated))
    .filter(Boolean)
    .sort()
    .at(-1);
  const maxLag = Math.max(0, ...rows.map((r) => num(r.lag_silver_min) ?? 0));
  const tone = maxLag <= 3 ? 'text-[var(--success)]' : maxLag <= 5 ? 'text-[var(--warning)]' : 'text-[var(--destructive)]';
  return (
    <Tooltip>
      <TooltipTrigger className={`flex items-center gap-1.5 text-xs ${tone}`}>
        <RefreshCw className="h-3.5 w-3.5" />
        {latest ? `Updated ${relativeTime(latest)}` : 'Freshness —'}
      </TooltipTrigger>
      <TooltipContent>Source → silver lag up to {maxLag.toFixed(0)} min across tracked tables.</TooltipContent>
    </Tooltip>
  );
}

export function ServiceSelect() {
  const { service, setService } = useOrca();
  const { data } = useAnalyticsQuery('services_list', {});
  const services = asRows(data)
    .map((r) => str(r.service))
    .filter(Boolean);
  return (
    <Select value={service || 'all'} onValueChange={(v) => setService(v === 'all' ? '' : v)}>
      <SelectTrigger className="h-8 w-[150px]" aria-label="Service filter">
        <SelectValue placeholder="All services" />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="all">All services</SelectItem>
        {services.map((s) => (
          <SelectItem key={s} value={s}>
            {s}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

export function PersonaSwitcher() {
  const { persona, setPersona, viewAs, applying } = useOrca();
  // Server-verified: only allow-listed administrators ever see the switcher.
  if (!viewAs?.isAdmin) return null;
  return (
    <div className="flex items-center gap-2">
      <span className="hidden text-xs text-muted-foreground sm:inline">View as</span>
      <Select value={persona} onValueChange={(v) => setPersona(v as PersonaKey)} disabled={applying}>
        <SelectTrigger className="h-8 w-[210px]" aria-label="View as persona">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {PERSONAS.map((p) => (
            <SelectItem key={p.key} value={p.key}>
              {p.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {applying && <RefreshCw className="h-3.5 w-3.5 animate-spin text-muted-foreground" aria-label="Applying persona" />}
    </div>
  );
}
