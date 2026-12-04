import { useMemo } from 'react';
import { Link } from 'react-router';
import {
  BarChart,
  Badge,
  LineChart,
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
import { Lock } from 'lucide-react';
import { Page, ChartCard } from '../components/Page';
import { QueryState } from '../components/QueryState';
import { GovernedFnNote } from '../components/GovernedFnNote';
import { asRows, fmt, isPseudonym, num, str } from '../lib/format';
import { useOrca } from '../lib/orca';

function utilTone(v: number | null): string {
  if (v == null) return '';
  if (v < 40) return 'text-[var(--destructive)]';
  if (v < 60) return 'text-[var(--warning)]';
  return 'text-foreground';
}

export function UtilizationPage() {
  const { service } = useOrca();
  const svcParam = useMemo(() => ({ service: sql.string(service) }), [service]);

  const trend = useAnalyticsQuery('util_trend', svcParam);
  const legs = useAnalyticsQuery('leg_utilization', svcParam);
  const customers = useAnalyticsQuery('customer_mix', svcParam);

  const trendRows = asRows(trend.data).map((r) => ({ month: str(r.month), util_pct: num(r.util_pct) }));
  const legRows = asRows(legs.data);
  const customerRows = asRows(customers.data);

  return (
    <Page
      title="Utilization"
      subtitle={`${service || 'All services'} · at the Utilization Monitoring Port · trailing 12 months`}
    >
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <ChartCard
          className="lg:col-span-8"
          title="Utilization % trend"
          description={`Departed sailings · ${service || 'all services'} · monthly`}
        >
          <QueryState
            loading={trend.loading}
            error={trend.error}
            isEmpty={trendRows.length === 0}
            skeletonHeight="h-[300px]"
            emptyHint="No sailings match the current filters."
          >
            <LineChart
              data={trendRows}
              xKey="month"
              yKey="util_pct"
              height={300}
              smooth={false}
              colorPalette="categorical"
              valueFormatter={(v) => fmt.pct1(v as number)}
              ariaLabel="Utilization percent trend"
            />
          </QueryState>
        </ChartCard>
        <ChartCard className="lg:col-span-4" title="Utilization % by service" description="Departed · trailing 12 months">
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

      <FlashCompare />

      {/* Port-pair legs */}
      <ChartCard
        title="Port-pair utilization"
        description="Per sailing leg · amber below 60%, coral below 40%"
      >
        <QueryState
          loading={legs.loading}
          error={legs.error}
          isEmpty={legRows.length === 0}
          emptyHint="No legs for the current filters."
        >
          <div className="max-h-[420px] overflow-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Service</TableHead>
                  <TableHead>Port pair</TableHead>
                  <TableHead className="text-right">Capacity TEU</TableHead>
                  <TableHead className="text-right">Load TEU</TableHead>
                  <TableHead className="text-right">Legs</TableHead>
                  <TableHead className="text-right">Utilization %</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {legRows.map((r, i) => {
                  const u = num(r.util_pct);
                  return (
                    <TableRow key={i}>
                      <TableCell>{str(r.service)}</TableCell>
                      <TableCell className="font-medium">{str(r.port_pair)}</TableCell>
                      <TableCell className="text-right tabular-nums">{fmt.int(num(r.capacity_teu))}</TableCell>
                      <TableCell className="text-right tabular-nums">{fmt.int(num(r.load_teu))}</TableCell>
                      <TableCell className="text-right tabular-nums">{fmt.int(num(r.legs))}</TableCell>
                      <TableCell className={`text-right tabular-nums font-medium ${utilTone(u)}`}>
                        {fmt.pct1(u)}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        </QueryState>
      </ChartCard>

      {/* Customer mix with ABAC mask rendering */}
      <ChartCard
        title="Customer mix"
        description="Top customers by TEU · trailing 12 months · customer identity and commercial terms follow Unity Catalog ABAC"
      >
        <QueryState
          loading={customers.loading}
          error={customers.error}
          isEmpty={customerRows.length === 0}
          emptyHint="No customer loading for the current filters."
        >
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Customer</TableHead>
                  <TableHead>Segment</TableHead>
                  <TableHead className="text-right">TEU</TableHead>
                  <TableHead className="text-right">Contract TEU / sailing</TableHead>
                  <TableHead className="text-right">Avg TEU / leg</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {customerRows.map((r, i) => {
                  const name = str(r.customer_name);
                  const contract = num(r.contract_teu_per_sailing);
                  return (
                    <TableRow key={i}>
                      <TableCell>
                        {isPseudonym(name) ? (
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <Badge variant="secondary" className="font-mono">
                                {name}
                              </Badge>
                            </TooltipTrigger>
                            <TooltipContent>Customer identity is masked for your role (policy xpf_abac_mask_customer).</TooltipContent>
                          </Tooltip>
                        ) : (
                          <span className="font-medium">{name || '—'}</span>
                        )}
                      </TableCell>
                      <TableCell>{str(r.segment)}</TableCell>
                      <TableCell className="text-right tabular-nums">{fmt.int(num(r.teu))}</TableCell>
                      <TableCell className="text-right tabular-nums">
                        {contract == null ? (
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <span className="inline-flex items-center gap-1 text-muted-foreground">
                                <Lock className="h-3 w-3" /> restricted
                              </span>
                            </TooltipTrigger>
                            <TooltipContent>Hidden by policy xpf_abac_mask_commercial.</TooltipContent>
                          </Tooltip>
                        ) : (
                          fmt.int(contract)
                        )}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">{fmt.num1(num(r.avg_teu_per_leg))}</TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        </QueryState>
      </ChartCard>

      <p className="text-xs text-muted-foreground">POR/DEL Cargo Distribution is out of POC scope.</p>
    </Page>
  );
}

function FlashCompare() {
  return (
    <ChartCard
      title="Flash-week comparison"
      description="Port-pair utilization in a flash week vs the trailing 8 flash weeks"
    >
      <GovernedFnNote fn="fn_fw_vs_trailing8" what="port-pair flash-week vs trailing-8 comparison" />
      <p className="mt-2 text-sm text-muted-foreground">
        Voyage-level flash-week exceptions are available now on the{' '}
        <Link to="/flash-week" className="text-primary underline underline-offset-2">
          Flash Week
        </Link>{' '}
        page.
      </p>
    </ChartCard>
  );
}
