import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
  Alert,
  AlertDescription,
  AlertTitle,
  Badge,
  Button,
  DataTable,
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
import { Lock, ShieldCheck } from 'lucide-react';
import { Page, ChartCard } from '../components/Page';
import { QueryState } from '../components/QueryState';
import { asRows, fmt, num, relativeTime, str } from '../lib/format';
import { useOrca } from '../lib/orca';

export function GovernancePage() {
  const { personaObj } = useOrca();
  const level = personaObj.canGovernance; // 'full' | 'read-only' | 'freshness' | 'none'
  const full = level === 'full' || level === 'read-only';

  return (
    <Page
      title="Governance & Freshness"
      subtitle="How the numbers are defined, where they come from, how fresh they are, and who can see what — the trust layer behind every panel."
    >
      <AdminNote />

      <Tabs defaultValue="freshness">
        <TabsList className="flex-wrap">
          <TabsTrigger value="freshness">Freshness & Pipeline</TabsTrigger>
          {full && <TabsTrigger value="formulas">Formulas & Glossary</TabsTrigger>}
          {full && <TabsTrigger value="access">Access Lab</TabsTrigger>}
        </TabsList>

        <TabsContent value="freshness" className="space-y-6 pt-4">
          <Freshness />
          <PipelineRuns />
          <ChangeLog />
        </TabsContent>

        {full && (
          <TabsContent value="formulas" className="space-y-6 pt-4">
            <Formulas />
            <Glossary />
          </TabsContent>
        )}

        {full && (
          <TabsContent value="access" className="space-y-6 pt-4">
            <MyAccess />
            <PersonaMatrix />
          </TabsContent>
        )}
      </Tabs>
    </Page>
  );
}

function AdminNote() {
  const { config } = useOrca();
  if (config?.adminActionsEnabled) return null;
  return (
    <Alert>
      <Lock className="h-4 w-4" />
      <AlertTitle>Read-only console</AlertTitle>
      <AlertDescription>
        This deployment has read-only SQL access, so write-backs (editing the on-time tolerance or glossary, logging
        chat feedback) and admin triggers (refresh pipeline, re-run parity checks) are disabled. The buttons below are
        shown for context only.
      </AlertDescription>
    </Alert>
  );
}

function Freshness() {
  const { data, loading, error } = useAnalyticsQuery('freshness', {});
  const rows = asRows(data);
  return (
    <ChartCard title="Source freshness" description="Source → silver → gold update times and lag per tracked table">
      <QueryState loading={loading} error={error} isEmpty={rows.length === 0}>
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Source table</TableHead>
                <TableHead>Source updated</TableHead>
                <TableHead>Silver updated</TableHead>
                <TableHead>Gold updated</TableHead>
                <TableHead className="text-right">Silver lag</TableHead>
                <TableHead className="text-right">Gold lag</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((r, i) => {
                const lag = num(r.lag_silver_min) ?? 0;
                const tone = lag <= 3 ? 'text-[var(--success)]' : lag <= 5 ? 'text-[var(--warning)]' : 'text-[var(--destructive)]';
                return (
                  <TableRow key={i}>
                    <TableCell className="font-mono text-xs">{str(r.source_table)}</TableCell>
                    <TableCell className="text-xs text-muted-foreground">{relativeTime(str(r.source_last_updated))}</TableCell>
                    <TableCell className="text-xs text-muted-foreground">{relativeTime(str(r.silver_last_updated))}</TableCell>
                    <TableCell className="text-xs text-muted-foreground">{relativeTime(str(r.gold_last_updated))}</TableCell>
                    <TableCell className={`text-right tabular-nums ${tone}`}>{fmt.int(num(r.lag_silver_min))} min</TableCell>
                    <TableCell className="text-right tabular-nums">{fmt.int(num(r.lag_gold_min))} min</TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      </QueryState>
    </ChartCard>
  );
}

function PipelineRuns() {
  const { config } = useOrca();
  return (
    <ChartCard
      title="Refresh pipeline runs"
      description={
        <div className="flex items-center justify-between gap-2">
          <span>Last 10 updates to the operational tables</span>
          <Tooltip>
            <TooltipTrigger asChild>
              <span>
                <Button size="sm" variant="outline" disabled={!config?.adminActionsEnabled}>
                  Trigger refresh
                </Button>
              </span>
            </TooltipTrigger>
            <TooltipContent>Disabled — this console has no job-trigger permission.</TooltipContent>
          </Tooltip>
        </div>
      }
    >
      <DataTable queryKey="pipeline_runs" parameters={{}} pageSize={10} ariaLabel="Pipeline runs" />
    </ChartCard>
  );
}

function ChangeLog() {
  return (
    <ChartCard title="Change log" description="Most recent simulated source changes that drove a refresh">
      <DataTable
        queryKey="change_log"
        parameters={{}}
        pageSize={10}
        filterColumn="source_table"
        filterPlaceholder="Filter by table…"
        ariaLabel="Change log"
      />
    </ChartCard>
  );
}

function Formulas() {
  const { config } = useOrca();
  const { data, loading, error } = useAnalyticsQuery('formulas', {});
  const rows = asRows(data);
  return (
    <ChartCard
      title="Governed formulas"
      description="The single definition Power BI, the assistant and this console all use — with the latest parity check"
    >
      <QueryState loading={loading} error={error} isEmpty={rows.length === 0}>
        <Accordion type="single" collapsible className="w-full">
          {rows.map((r, i) => {
            const pass = str(r.parity_result).toUpperCase() === 'PASS';
            return (
              <AccordionItem key={i} value={str(r.formula_id) || String(i)}>
                <AccordionTrigger>
                  <div className="flex flex-1 items-center gap-2 pr-3 text-left">
                    <span className="font-mono text-xs text-muted-foreground">{str(r.formula_id)}</span>
                    <span className="font-medium">{str(r.formula_name)}</span>
                    <Badge
                      variant={pass ? 'default' : 'destructive'}
                      className={pass ? 'ml-auto bg-[var(--success)] text-[var(--success-foreground)]' : 'ml-auto'}
                    >
                      {str(r.parity_result) || 'n/a'} {num(r.match_pct) != null ? `· ${fmt.pct1(num(r.match_pct))}` : ''}
                    </Badge>
                  </div>
                </AccordionTrigger>
                <AccordionContent className="space-y-3">
                  <p className="text-sm text-foreground">{str(r.description)}</p>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <div className="text-xs font-medium uppercase text-muted-foreground">Input tables</div>
                      <p className="font-mono text-xs">{str(r.input_tables)}</p>
                    </div>
                    <div>
                      <div className="text-xs font-medium uppercase text-muted-foreground">Dashboard</div>
                      <p className="text-sm">{str(r.dashboard)}</p>
                    </div>
                  </div>
                  <div>
                    <div className="text-xs font-medium uppercase text-muted-foreground">Transformation steps</div>
                    <p className="whitespace-pre-wrap text-sm">{str(r.transformation_steps)}</p>
                  </div>
                  {str(r.python_source) && (
                    <pre className="overflow-x-auto rounded-md bg-muted p-3 text-xs">
                      <code>{str(r.python_source)}</code>
                    </pre>
                  )}
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <span>
                        <Button size="sm" variant="outline" disabled={!config?.adminActionsEnabled}>
                          Re-run parity check
                        </Button>
                      </span>
                    </TooltipTrigger>
                    <TooltipContent>Disabled — read-only console.</TooltipContent>
                  </Tooltip>
                </AccordionContent>
              </AccordionItem>
            );
          })}
        </Accordion>
      </QueryState>
    </ChartCard>
  );
}

function Glossary() {
  const { config } = useOrca();
  return (
    <ChartCard
      title="Business glossary"
      description={
        <div className="flex items-center justify-between gap-2">
          <span>Shared definitions used across BI and the assistant</span>
          <Tooltip>
            <TooltipTrigger asChild>
              <span>
                <Button size="sm" variant="outline" disabled={!config?.adminActionsEnabled}>
                  Propose edit
                </Button>
              </span>
            </TooltipTrigger>
            <TooltipContent>Disabled — glossary edits require write access.</TooltipContent>
          </Tooltip>
        </div>
      }
    >
      <DataTable
        queryKey="glossary"
        parameters={{}}
        pageSize={10}
        filterColumn="term"
        filterPlaceholder="Filter by term…"
        ariaLabel="Business glossary"
      />
    </ChartCard>
  );
}

function MyAccess() {
  const { user } = useOrca();
  const { data, loading, error } = useAnalyticsQuery('my_access', {});
  const rows = asRows(data);
  const regions = rows.map((r) => str(r.region)).filter(Boolean);
  return (
    <ChartCard title="My access" description={`Region entitlements for ${user ?? 'the signed-in user'}`}>
      <QueryState loading={loading} error={error} isEmpty={rows.length === 0} emptyHint="No explicit region grants (you may have full access).">
        <div className="flex flex-wrap items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-[var(--success)]" />
          {regions.map((r) => (
            <Badge key={r} variant="secondary">
              {r}
            </Badge>
          ))}
        </div>
      </QueryState>
    </ChartCard>
  );
}

function PersonaMatrix() {
  return (
    <ChartCard
      title="Access Lab — persona matrix"
      description="Effective access per persona and region (from xpf_security.v_persona_effective_access). Use the View as switcher in the header: it makes Unity Catalog evaluate every query (and the assistant) as that persona."
    >
      <DataTable queryKey="persona_matrix" parameters={{}} pageSize={12} filterColumn="persona" filterPlaceholder="Filter by persona…" ariaLabel="Persona access matrix" />
    </ChartCard>
  );
}
