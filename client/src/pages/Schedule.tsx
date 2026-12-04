import { useMemo, useState } from 'react';
import {
  BarChart,
  LineChart,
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
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  useAnalyticsQuery,
} from '@databricks/appkit-ui/react';
import { sql } from '@databricks/appkit-ui/js';
import { Page, ChartCard } from '../components/Page';
import { QueryState } from '../components/QueryState';
import { GovernedFnNote } from '../components/GovernedFnNote';
import { pivot } from '../lib/chart';
import { asRows, fmt, num, str } from '../lib/format';

export function SchedulePage() {
  const tolerance = asRows(useAnalyticsQuery('tolerance', {}).data)[0];
  const tol = num(tolerance?.tolerance_h);

  return (
    <Page
      title="Schedule Reliability"
      subtitle={`Berth on-time performance · trailing 12 months · on-time = within ±${tol ?? '…'} h of proforma (governed in config_parameters)`}
    >
      <Tabs defaultValue="overview">
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="delays">Delay Breakdown</TabsTrigger>
        </TabsList>
        <TabsContent value="overview" className="space-y-6 pt-4">
          <OverviewTab />
        </TabsContent>
        <TabsContent value="delays" className="space-y-6 pt-4">
          <DelayTab />
        </TabsContent>
      </Tabs>
    </Page>
  );
}

function OverviewTab() {
  const byRegion = useAnalyticsQuery('ontime_by_month_region', {});
  const { rows: regionWide, series } = pivot(byRegion.data, 'month', 'region', 'on_time_pct');

  return (
    <>
      <ChartCard title="On-Time % by month and region" description="Berth reliability · monthly">
        <QueryState
          loading={byRegion.loading}
          error={byRegion.error}
          isEmpty={regionWide.length === 0}
          skeletonHeight="h-[320px]"
        >
          <LineChart
            data={regionWide}
            xKey="month"
            yKey={series}
            height={320}
            smooth={false}
            showLegend
            colorPalette="categorical"
            valueFormatter={(v) => fmt.pct1(v as number)}
            ariaLabel="On-time percent by month and region"
          />
        </QueryState>
      </ChartCard>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <ChartCard title="On-Time % by service" description="Trailing 12 months">
          <BarChart
            queryKey="ontime_by_service"
            parameters={{}}
            xKey="service"
            yKey="on_time_pct"
            orientation="horizontal"
            height={300}
            colorPalette="categorical"
            valueFormatter={(v) => fmt.pct1(v as number)}
            ariaLabel="On-time percent by service"
          />
        </ChartCard>
        <ChartCard title="Least reliable port terminals" description="On-Time % · ≥ 5 calls · trailing 12 months">
          <BarChart
            queryKey="ontime_by_port"
            parameters={{}}
            xKey="port_terminal"
            yKey="on_time_pct"
            orientation="horizontal"
            height={300}
            colorPalette="categorical"
            valueFormatter={(v) => fmt.pct1(v as number)}
            ariaLabel="On-time percent by port terminal"
          />
        </ChartCard>
      </div>

      <ReliabilityHeat />
    </>
  );
}

function ReliabilityHeat() {
  const [pt, setPt] = useState('NLRTM-DDE');
  const [yr, setYr] = useState('2026');
  const params = useMemo(() => ({ pt: sql.string(pt), yr: sql.int(yr) }), [pt, yr]);
  const { data, loading, error } = useAnalyticsQuery('port_reliability_month', params);
  const rows = asRows(data);
  const ports = asRows(useAnalyticsQuery('ports_list', {}).data).map((r) => str(r.port_terminal));

  return (
    <ChartCard
      title="Port-terminal reliability by month"
      description="Monthly berth reliability vs the terminal's full-year rate"
    >
      <div className="mb-3 flex flex-wrap gap-2">
        <Select value={pt} onValueChange={setPt}>
          <SelectTrigger className="h-8 w-[180px]" aria-label="Port terminal">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {(ports.length ? ports : [pt]).map((p) => (
              <SelectItem key={p} value={p}>
                {p}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={yr} onValueChange={setYr}>
          <SelectTrigger className="h-8 w-[110px]" aria-label="Year">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {['2025', '2026'].map((y) => (
              <SelectItem key={y} value={y}>
                {y}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <QueryState loading={loading} error={error} isEmpty={rows.length === 0} emptyHint="No calls for this port and year.">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Month</TableHead>
              <TableHead className="text-right">Calls</TableHead>
              <TableHead className="text-right">Reliability %</TableHead>
              <TableHead className="text-right">Yearly %</TableHead>
              <TableHead className="text-right">vs year</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((r, i) => {
              const rel = num(r.reliability_pct);
              const yr = num(r.yearly_reliability_pct);
              const diff = rel != null && yr != null ? rel - yr : null;
              const below = diff != null && diff < 0;
              return (
                <TableRow key={i}>
                  <TableCell className="font-medium">{str(r.month)}</TableCell>
                  <TableCell className="text-right tabular-nums">{fmt.int(num(r.calls))}</TableCell>
                  <TableCell
                    className={`text-right tabular-nums ${below && Math.abs(diff ?? 0) > 10 ? 'text-[var(--destructive)] font-semibold' : ''}`}
                  >
                    {fmt.pct1(rel)}
                  </TableCell>
                  <TableCell className="text-right tabular-nums text-muted-foreground">{fmt.pct1(yr)}</TableCell>
                  <TableCell
                    className={`text-right tabular-nums ${diff == null ? '' : diff >= 0 ? 'text-[var(--success)]' : 'text-[var(--destructive)]'}`}
                  >
                    {fmt.points(diff)}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
        <p className="mt-2 text-xs text-muted-foreground">
          The governed significance test (fn_port_reliability_by_month) is a table function; enabling it here needs the
          broader <code>sql</code> request scope. Months more than 10 pp below the yearly rate are highlighted instead.
        </p>
      </QueryState>
    </ChartCard>
  );
}

function DelayTab() {
  return (
    <>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <ChartCard title="Total delay hours by reason" description="Trailing 12 months">
          <BarChart
            queryKey="delay_by_reason"
            parameters={{}}
            xKey="delay_reason"
            yKey="delay_h"
            orientation="horizontal"
            height={320}
            colorPalette="categorical"
            valueFormatter={(v) => fmt.count(v as number)}
            ariaLabel="Total delay hours by reason"
          />
        </ChartCard>
        <VesselPattern />
      </div>

      <WorstDelays />
    </>
  );
}

function WorstDelays() {
  const { data, loading, error } = useAnalyticsQuery('worst_delays', {});
  const rows = asRows(data);
  return (
    <ChartCard title="Worst 40 late port calls" description="Highest delay hours · trailing 12 months">
      <QueryState loading={loading} error={error} isEmpty={rows.length === 0}>
        <div className="max-h-[460px] overflow-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Month</TableHead>
                <TableHead>Service</TableHead>
                <TableHead>Vessel</TableHead>
                <TableHead>Voyage</TableHead>
                <TableHead>Port terminal</TableHead>
                <TableHead>Reason</TableHead>
                <TableHead className="text-right">Delay (h)</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((r, i) => (
                <TableRow key={i}>
                  <TableCell className="text-muted-foreground">{str(r.month)}</TableCell>
                  <TableCell className="font-medium">{str(r.service)}</TableCell>
                  <TableCell>{str(r.vessel)}</TableCell>
                  <TableCell className="tabular-nums">{str(r.voyage_no)}</TableCell>
                  <TableCell>{str(r.port_terminal)}</TableCell>
                  <TableCell>{str(r.delay_reason)}</TableCell>
                  <TableCell className="text-right tabular-nums font-medium text-[var(--destructive)]">
                    {fmt.hours(num(r.delay_h))}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </QueryState>
    </ChartCard>
  );
}

function VesselPattern() {
  return (
    <ChartCard title="Vessel pattern" description="Latest completed round voyage vs 6-month average">
      <GovernedFnNote fn="fn_voyage_pattern_compare" what="round-voyage pattern comparison" />
    </ChartCard>
  );
}
