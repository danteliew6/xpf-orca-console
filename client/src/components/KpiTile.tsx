import { Card, CardContent, Tooltip, TooltipContent, TooltipTrigger } from '@databricks/appkit-ui/react';
import { Info, TrendingDown, TrendingUp } from 'lucide-react';
import type { ReactNode } from 'react';

export interface KpiDelta {
  text: string;
  dir: 'up' | 'down' | 'flat';
  good: boolean | null; // null = neutral
}

export function KpiTile({
  label,
  value,
  delta,
  footnote,
  tooltip,
  loading,
}: {
  label: string;
  value: ReactNode;
  delta?: KpiDelta;
  footnote?: string;
  tooltip?: string;
  loading?: boolean;
}) {
  const deltaColor =
    delta?.good == null ? 'text-muted-foreground' : delta.good ? 'text-[var(--success)]' : 'text-[var(--destructive)]';
  const DeltaIcon = delta?.dir === 'down' ? TrendingDown : TrendingUp;

  return (
    <Card className="min-w-0">
      <CardContent className="p-4 space-y-2">
        <div className="flex items-center gap-1.5">
          <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</span>
          {tooltip && (
            <Tooltip>
              <TooltipTrigger aria-label={`About ${label}`} className="text-muted-foreground hover:text-foreground">
                <Info className="h-3.5 w-3.5" />
              </TooltipTrigger>
              <TooltipContent className="max-w-xs">{tooltip}</TooltipContent>
            </Tooltip>
          )}
        </div>
        <div className="text-3xl font-semibold tabular-nums text-foreground">
          {loading ? <span className="text-muted-foreground">…</span> : value}
        </div>
        {delta && !loading && (
          <div className={`flex items-center gap-1 text-sm ${deltaColor}`}>
            {delta.dir !== 'flat' && <DeltaIcon className="h-4 w-4" />}
            <span className="tabular-nums">{delta.text}</span>
          </div>
        )}
        {footnote && <div className="text-xs text-muted-foreground">{footnote}</div>}
      </CardContent>
    </Card>
  );
}
