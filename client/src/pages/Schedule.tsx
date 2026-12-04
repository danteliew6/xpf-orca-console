import { useMemo, useState } from 'react';
import {
  Badge,
  BarChart,
  DataTable,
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
  Tooltip,
  TooltipContent,
  TooltipTrigger,
  useAnalyticsQuery,
} from '@databricks/appkit-ui/react';
import { sql } from '@databricks/appkit-ui/js';
import { Page, ChartCard } from '../components/Page';
import { QueryState } from '../components/QueryState';
import { pivot } from '../lib/chart';
import { asRows, bool, fmt, num, str } from '../lib/format';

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
      description="Months flagged where a two-proportion z-test vs the yearly rate gives |z| > 2"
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
              <TableHead className="text-right">z</TableHead>
              <TableHead>Flag</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((r, i) => {
              const sig = bool(r.significant);
              const rel = num(r.reliability_pct);
              return (
                <TableRow key={i}>
                  <TableCell className="font-medium">{str(r.month)}</TableCell>
                  <TableCell className="text-right tabular-nums">{fmt.int(num(r.calls))}</TableCell>
                  <TableCell
                    className={`text-right tabular-nums ${sig ? 'text-[var(--destructive)] font-semibold' : ''}`}
                  >
                    {fmt.pct1(rel)}
                  </TableCell>
                  <TableCell className="text-right tabular-nums text-muted-foreground">
                    {fmt.pct1(num(r.yearly_reliability_pct))}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">{fmt.num2(num(r.z))}</TableCell>
                  <TableCell>
                    {sig && (
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <Badge className="bg-[var(--destructive)] text-[var(--destructive-foreground)]">significant</Badge>
                        </TooltipTrigger>
                        <TooltipContent>Two-proportion z-test vs yearly rate, |z| &gt; 2.</TooltipContent>
                      </Tooltip>
                    )}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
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

      <ChartCard title="Worst 40 late port calls" description="Highest delay hours · trailing 12 months">
        <DataTable
          queryKey="worst_delays"
          parameters={{}}
          pageSize={10}
          filterColumn="vessel"
          filterPlaceholder="Filter by vessel…"
          ariaLabel="Worst late port calls"
        />
      </ChartCard>
    </>
  );
}

function VesselPattern() {
  const [vsl, setVsl] = useState('XPCAR');
  const params = useMemo(() => ({ vsl: sql.string(vsl) }), [vsl]);
  const { data, loading, error } = useAnalyticsQuery('vessel_pattern', params);
  const rows = asRows(data);
  const vessels = asRows(useAnalyticsQuery('vessels_list', {}).data).map((r) => str(r.vessel));

  return (
    <ChartCard title="Vessel pattern" description="Latest completed round voyage vs 6-month average">
      <div className="mb-3">
        <Select value={vsl} onValueChange={setVsl}>
          <SelectTrigger className="h-8 w-[160px]" aria-label="Vessel">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {(vessels.length ? vessels : [vsl]).map((v) => (
              <SelectItem key={v} value={v}>
                {v}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <QueryState loading={loading} error={error} isEmpty={rows.length === 0} emptyHint="No pattern for this vessel.">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Scope</TableHead>
              <TableHead>Rotation</TableHead>
              <TableHead className="text-right">Pilot h</TableHead>
              <TableHead className="text-right">Berth h</TableHead>
              <TableHead className="text-right">RV days</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((r, i) => (
              <TableRow key={i}>
                <TableCell>
                  <Badge variant={str(r.scope) === 'current' ? 'default' : 'secondary'}>
                    {str(r.scope) === 'current' ? 'Current' : '6-mo avg'}
                  </Badge>
                </TableCell>
                <TableCell className="text-xs">{str(r.port_rotation)}</TableCell>
                <TableCell className="text-right tabular-nums">{fmt.num2(num(r.avg_pilot_h))}</TableCell>
                <TableCell className="text-right tabular-nums">{fmt.num2(num(r.avg_berth_h))}</TableCell>
                <TableCell className="text-right tabular-nums">{fmt.num1(num(r.rv_days))}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </QueryState>
    </ChartCard>
  );
}
