import { useMemo } from 'react';
import {
  BarChart,
  LineChart,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  useAnalyticsQuery,
} from '@databricks/appkit-ui/react';
import { sql } from '@databricks/appkit-ui/js';
import { Link } from 'react-router';
import { Page, ChartCard } from '../components/Page';
import { KpiTile, type KpiDelta } from '../components/KpiTile';
import { QueryState } from '../components/QueryState';
import { pivot, serviceColors } from '../lib/chart';
import { asRows, fmt, num, str } from '../lib/format';
import { useOrca } from '../lib/orca';

function pickPeriod(data: unknown, field: string) {
  const rows = asRows(data);
  const cur = num(rows.find((r) => str(r.period) === 'current')?.[field]);
  const prior = num(rows.find((r) => str(r.period) === 'prior')?.[field]);
  return { cur, prior };
}

function ppDelta(cur: number | null, prior: number | null, goodWhenUp = true): KpiDelta | undefined {
  if (cur == null || prior == null) return undefined;
  const d = cur - prior;
  const dir = d > 0.05 ? 'up' : d < -0.05 ? 'down' : 'flat';
  const good = dir === 'flat' ? null : goodWhenUp ? d > 0 : d < 0;
  return { text: `${fmt.points(d)} vs prior 12 mo`, dir, good };
}

export function OverviewPage() {
  const { service } = useOrca();
  const params = useMemo(() => ({ service: sql.string(service) }), [service]);

  const utilKpi = useAnalyticsQuery('util_kpi', params);
  const ontimeKpi = useAnalyticsQuery('ontime_kpi', {});
  const flashEx = useAnalyticsQuery('flash_exceptions', {});
  const utilMonth = useAnalyticsQuery('util_by_month_service', {});
  const attention = useAnalyticsQuery('voyages_attention', {});
  const attentionRows = asRows(attention.data);

  const util = pickPeriod(utilKpi.data, 'util_pct');
  const ontime = pickPeriod(ontimeKpi.data, 'on_time_pct');
  const delay = pickPeriod(ontimeKpi.data, 'avg_delay_h');
  const flashRow = asRows(flashEx.data)[0];

  const { rows: utilWide, series } = pivot(utilMonth.data, 'month', 'service', 'util_pct');

  return (
    <Page
      title="Operations Overview"
      subtitle={`Governed KPIs for ${service || 'all services'} · trailing 12 months · same numbers as Power BI and the Feeder Assistant`}
    >
      {/* KPI row */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <KpiTile
          label="Utilization %"
          loading={utilKpi.loading}
          value={fmt.pct2(util.cur)}
          delta={ppDelta(util.cur, util.prior, true)}
          footnote="Departed sailings, at the UMP"
          tooltip="Formula F01: (ROB + loaded TEU) / Cap TEU. Shown to 2 dp to match Power BI."
        />
        <KpiTile
          label="Berth On-Time %"
          loading={ontimeKpi.loading}
          value={fmt.pct1(ontime.cur)}
          delta={ppDelta(ontime.cur, ontime.prior, true)}
          footnote="Completed port calls within tolerance"
          tooltip="Formula F03: share of port calls with |ATB − proforma ETB| within the governed tolerance."
        />
        <KpiTile
          label="Avg Delay (h)"
          loading={ontimeKpi.loading}
          value={fmt.hours(delay.cur)}
          delta={ppDelta(delay.cur, delay.prior, false)}
          footnote="Across late port calls"
        />
        <KpiTile
          label="Flash-Week Exceptions"
          loading={flashEx.loading}
          value={fmt.int(num(flashRow?.exceptions))}
          footnote={flashRow?.flash_week_label ? `Latest: ${str(flashRow.flash_week_label)}` : 'Latest completed week'}
          tooltip="Voyages differing from a typical flash week (status ≠ normal, or |z| > 2)."
        />
      </div>

      {/* Primary trend */}
      <ChartCard
        title="Utilization % by month"
        description="Departed sailings per service · trailing 12 months (Okabe-Ito colour-blind-safe palette)"
      >
        <QueryState
          loading={utilMonth.loading}
          error={utilMonth.error}
          isEmpty={utilWide.length === 0}
          skeletonHeight="h-[340px]"
          emptyHint="No sailings match the current filters."
        >
          <LineChart
            data={utilWide}
            xKey="month"
            yKey={series}
            colors={serviceColors(series)}
            height={340}
            smooth={false}
            showLegend
            valueFormatter={(v) => fmt.pct1(v as number)}
            ariaLabel="Utilization percent by month for each service"
          />
        </QueryState>
      </ChartCard>

      {/* Breakdowns */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <ChartCard title="On-Time % by service" description="Berth reliability · trailing 12 months">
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
        <ChartCard title="Utilization % by service" description="Departed · trailing 12 months">
          <BarChart
            queryKey="util_by_service"
            parameters={{}}
            xKey="service"
            yKey="util_pct"
            orientation="horizontal"
            height={300}
            colorPalette="categorical"
            valueFormatter={(v) => fmt.pct1(v as number)}
            ariaLabel="Utilization percent by service"
          />
        </ChartCard>
      </div>

      {/* Attention table */}
      <ChartCard
        title="Voyages needing attention"
        description={
          <span>
            Low utilization or late port calls in the last 30 days.{' '}
            <Link to="/flash-week" className="text-primary underline underline-offset-2">
              See flash-week exceptions →
            </Link>
          </span>
        }
      >
        <QueryState
          loading={attention.loading}
          error={attention.error}
          isEmpty={attentionRows.length === 0}
          emptyTitle="Nothing needs attention"
          emptyHint="No low-utilization sailings or late calls in the last 30 days."
        >
          <div className="max-h-[420px] overflow-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Service</TableHead>
                  <TableHead>Vessel</TableHead>
                  <TableHead>Voyage</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead>Reason</TableHead>
                  <TableHead className="text-right">Metric</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {attentionRows.map((r, i) => {
                  const lowUtil = /low utilization/i.test(str(r.reason));
                  const metric = num(r.metric);
                  return (
                    <TableRow key={i}>
                      <TableCell className="font-medium">{str(r.service)}</TableCell>
                      <TableCell>{str(r.vessel)}</TableCell>
                      <TableCell className="tabular-nums">{str(r.voyage_no)}</TableCell>
                      <TableCell className="text-muted-foreground">{str(r.event_date)}</TableCell>
                      <TableCell>{str(r.reason)}</TableCell>
                      <TableCell
                        className={`text-right tabular-nums ${lowUtil ? 'text-[var(--warning)]' : 'text-[var(--destructive)]'}`}
                      >
                        {lowUtil ? fmt.pct1(metric) : fmt.hours(metric)}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        </QueryState>
      </ChartCard>
    </Page>
  );
}
