import { useMemo, useState } from 'react';
import {
  BarChart,
  Badge,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Tooltip,
  TooltipContent,
  TooltipTrigger,
  useAnalyticsQuery,
} from '@databricks/appkit-ui/react';
import { sql } from '@databricks/appkit-ui/js';
import { Page, ChartCard } from '../components/Page';
import { QueryState } from '../components/QueryState';
import { asRows, fmt, num, str } from '../lib/format';

const STATUS_TONE: Record<string, string> = {
  CAPACITY_CUT: 'bg-[var(--destructive)] text-[var(--destructive-foreground)]',
  PORT_OMISSION: 'bg-[var(--destructive)] text-[var(--destructive-foreground)]',
  BOOKING_SHORTFALL: 'bg-[var(--warning)] text-[var(--warning-foreground)]',
  SCHEDULE_CHANGE: 'bg-[var(--warning)] text-[var(--warning-foreground)]',
};

function flagReason(r: Record<string, unknown>): string {
  const reasons: string[] = [];
  const status = str(r.flash_status);
  if (status && status !== 'NORMAL') reasons.push(`Status: ${status}`);
  for (const [label, key] of [
    ['capacity', 'z_capacity'],
    ['booked', 'z_booked'],
    ['ETA shift', 'z_eta_shift'],
  ] as const) {
    const z = num(r[key]);
    if (z != null && Math.abs(z) > 2) reasons.push(`|z| on ${label} = ${z.toFixed(1)}`);
  }
  return reasons.length ? reasons.join(' · ') : 'Within typical range';
}

export function FlashWeekPage() {
  const weeks = asRows(useAnalyticsQuery('flash_weeks_list', {}).data);
  const latest = weeks[0];
  const [fw, setFw] = useState<string>('');
  const [cluster, setCluster] = useState('AHE');
  const activeFw = fw || (latest ? str(latest.flash_week_id) : '202647');

  const params = useMemo(() => ({ fw: sql.int(activeFw), cluster: sql.string(cluster) }), [activeFw, cluster]);
  const arks = useAnalyticsQuery('arks_vs_typical', params);
  const rows = asRows(arks.data);

  const plan = rows.map((r) => ({
    voyage: `${str(r.service)} ${str(r.voyage_no)}`,
    planned: num(r.planned_capacity_teu),
    typical: num(r.typical_capacity_teu),
  }));

  return (
    <Page title="Flash Week (ARKs)" subtitle="Planned flash-week voyages compared with a typical flash week">
      <div className="flex flex-wrap items-center gap-2">
        <Select value={activeFw} onValueChange={setFw}>
          <SelectTrigger className="h-8 w-[170px]" aria-label="Flash week">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {(weeks.length ? weeks : [{ flash_week_id: activeFw, flash_week_label: activeFw }]).map((w, i) => (
              <SelectItem key={i} value={str(w.flash_week_id)}>
                {str(w.flash_week_label) || str(w.flash_week_id)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={cluster} onValueChange={setCluster}>
          <SelectTrigger className="h-8 w-[120px]" aria-label="Cluster">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="AHE">AHE</SelectItem>
            <SelectItem value="SEA">SEA</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <ChartCard title="Planned vs typical capacity (TEU)" description="By voyage in the selected flash week and cluster">
        <QueryState
          loading={arks.loading}
          error={arks.error}
          isEmpty={plan.length === 0}
          skeletonHeight="h-[300px]"
          emptyHint="No voyages for this flash week and cluster."
        >
          <BarChart
            data={plan}
            xKey="voyage"
            yKey={['planned', 'typical']}
            height={300}
            showLegend
            colorPalette="categorical"
            valueFormatter={(v) => fmt.int(v as number)}
            ariaLabel="Planned versus typical capacity by voyage"
          />
        </QueryState>
      </ChartCard>

      <ChartCard title="Flash-week exceptions" description="Status, z-scores and remark per voyage">
        <QueryState loading={arks.loading} error={arks.error} isEmpty={rows.length === 0} emptyHint="No voyages.">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Service</TableHead>
                  <TableHead>Vessel</TableHead>
                  <TableHead>Voyage</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">z cap</TableHead>
                  <TableHead className="text-right">z booked</TableHead>
                  <TableHead className="text-right">z ETA</TableHead>
                  <TableHead>Remark</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((r, i) => {
                  const status = str(r.flash_status);
                  return (
                    <TableRow key={i}>
                      <TableCell className="font-medium">{str(r.service)}</TableCell>
                      <TableCell>{str(r.vessel)}</TableCell>
                      <TableCell className="tabular-nums">{str(r.voyage_no)}</TableCell>
                      <TableCell>
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <Badge className={STATUS_TONE[status] ?? ''} variant={STATUS_TONE[status] ? 'default' : 'secondary'}>
                              {status || 'NORMAL'}
                            </Badge>
                          </TooltipTrigger>
                          <TooltipContent>Why flagged? {flagReason(r)}</TooltipContent>
                        </Tooltip>
                      </TableCell>
                      <TableCell className="text-right tabular-nums">{fmt.num1(num(r.z_capacity))}</TableCell>
                      <TableCell className="text-right tabular-nums">{fmt.num1(num(r.z_booked))}</TableCell>
                      <TableCell className="text-right tabular-nums">{fmt.num1(num(r.z_eta_shift))}</TableCell>
                      <TableCell className="text-muted-foreground">{str(r.remark)}</TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        </QueryState>
      </ChartCard>

      <ChartCard title="Flagged voyages per flash week" description="Last 12 flash weeks">
        <BarChart
          queryKey="flash_flagged_trend"
          parameters={{}}
          xKey="flash_week_label"
          yKey="flagged"
          height={260}
          colorPalette="categorical"
          valueFormatter={(v) => fmt.int(v as number)}
          ariaLabel="Flagged voyages per flash week"
        />
      </ChartCard>
    </Page>
  );
}
