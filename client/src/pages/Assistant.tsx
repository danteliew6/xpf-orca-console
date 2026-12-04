import { useEffect, useRef, useState } from 'react';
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
  Card,
  CardContent,
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
  Input,
  ScrollArea,
  Spinner,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Tooltip,
  TooltipContent,
  TooltipTrigger,
  useGenieChat,
  type GenieMessageItem,
} from '@databricks/appkit-ui/react';
import { Bot, Database, Info, SendHorizonal, Sparkles, ThumbsDown, ThumbsUp, User } from 'lucide-react';
import { PageTitle } from '../components/Page';
import { PersonaBanner } from '../components/PersonaBanner';
import { ASSISTANT_SCOPES, useOrca } from '../lib/orca';

const SEEDS: Record<string, string[]> = {
  combined: [
    'NJX utilization in Flash Week 35 vs trailing 8 flash weeks by port pair',
    'Which factors correlate most with the NJX utilization decline?',
    'Will XPCAR recover the schedule next month?',
  ],
  capacity: [
    'TEU utilization trend for NJX ex SGSIN over its last 12 sailings; which deviate >20% from the mean?',
    'Month-over-month INNSA reefer loading on NJX over the past year',
  ],
  schedule: [
    "How does XPCAR's latest completed round voyage compare with its 6-month average?",
    'NLRTM-DDE reliability in 2026 by month; which months are significant?',
  ],
  arks: ['Which services in AHE Flash Week 47 differ from a typical flash week?'],
  formula: ['How is XPALT 26008 utilization calculated?', 'Where does Cap TEU come from and what steps does it pass through?'],
};

interface Attachment {
  attachmentId?: string;
  query?: { query?: string; statementId?: string; title?: string };
  text?: { content?: string };
}

interface StatementResponse {
  manifest: { schema: { columns: Array<{ name: string }> } };
  result: { dataArray?: (string | null)[][]; data_array?: (string | null)[][] };
}

function allowedScopes(assistantScopes: string): string[] {
  if (assistantScopes === 'combined') return ['combined'];
  if (assistantScopes === 'combined-plus-own')
    return ['combined', 'capacity', 'schedule', 'arks', 'formula'];
  return ASSISTANT_SCOPES.map((s) => s.key);
}

function detectSources(sql: string): string[] {
  const found = new Set<string>();
  const re = /xpf_(?:gold|ai|ops|knowledge|security)\.([a-z0-9_]+)/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(sql))) found.add(m[1]);
  return Array.from(found).slice(0, 8);
}

export function AssistantPage() {
  const { personaObj } = useOrca();
  const scopes = allowedScopes(personaObj.assistantScopes);
  const [scope, setScope] = useState(scopes[0] ?? 'combined');
  useEffect(() => {
    if (!scopes.includes(scope)) setScope(scopes[0] ?? 'combined');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [personaObj.key]);

  return (
    <div className="mx-auto max-w-[1400px] space-y-4">
      <PersonaBanner />
      <PageTitle
        title="ORCA Assistant"
        subtitle="Ask in natural language. Every answer shows its supporting data and the SQL Genie ran — as the signed-in user, under Unity Catalog governance."
      />
      <div className="flex flex-wrap items-center gap-2">
        {ASSISTANT_SCOPES.filter((s) => scopes.includes(s.key)).map((s) => (
          <Tooltip key={s.key}>
            <TooltipTrigger asChild>
              <Button
                variant={scope === s.key ? 'default' : 'outline'}
                size="sm"
                onClick={() => setScope(s.key)}
              >
                {s.label}
              </Button>
            </TooltipTrigger>
            <TooltipContent>{s.hint}</TooltipContent>
          </Tooltip>
        ))}
        <Badge variant="outline" className="ml-auto gap-1 text-muted-foreground">
          <Info className="h-3 w-3" /> Period: trailing 12 months (default)
        </Badge>
      </div>
      {/* Remount chat + evidence when scope or persona changes → fresh conversation. */}
      <ChatWorkspace key={`${personaObj.key}:${scope}`} scope={scope} />
    </div>
  );
}

function ChatWorkspace({ scope }: { scope: string }) {
  const { messages, status, sendMessage, reset } = useGenieChat({ alias: scope });
  const [input, setInput] = useState('');
  const [elapsed, setElapsed] = useState(0);
  const startRef = useRef<number | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const streaming = status === 'streaming' || status === 'loading-history';

  useEffect(() => {
    if (streaming) {
      if (startRef.current == null) startRef.current = Date.now();
      const t = setInterval(() => setElapsed((Date.now() - (startRef.current ?? Date.now())) / 1000), 250);
      return () => clearInterval(t);
    }
    startRef.current = null;
    setElapsed(0);
    return undefined;
  }, [streaming]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages, streaming]);

  const submit = (q: string) => {
    const text = q.trim();
    if (!text || streaming) return;
    sendMessage(text);
    setInput('');
  };

  const lastAssistant = [...messages].reverse().find((m) => m.role === 'assistant');

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-5">
      {/* Chat column */}
      <Card className="flex h-[70vh] flex-col lg:col-span-3">
        <div className="flex items-center justify-between border-b px-4 py-2">
          <span className="text-sm font-medium capitalize">{scope} assistant</span>
          <Button variant="ghost" size="sm" onClick={reset} disabled={messages.length === 0}>
            New chat
          </Button>
        </div>
        <ScrollArea className="flex-1">
          <div ref={scrollRef} className="space-y-4 p-4">
            {messages.length === 0 && !streaming && (
              <div className="space-y-3">
                <Empty className="py-6">
                  <EmptyHeader>
                    <EmptyTitle>Ask a question</EmptyTitle>
                    <EmptyDescription>Try one of these for the {scope} scope.</EmptyDescription>
                  </EmptyHeader>
                </Empty>
                <div className="flex flex-col gap-2">
                  {(SEEDS[scope] ?? []).map((q) => (
                    <button
                      key={q}
                      onClick={() => submit(q)}
                      className="rounded-md border bg-muted/40 px-3 py-2 text-left text-sm text-foreground hover:bg-muted"
                    >
                      <Sparkles className="mr-1.5 inline h-3.5 w-3.5 text-primary" />
                      {q}
                    </button>
                  ))}
                </div>
              </div>
            )}
            {messages.map((m, idx) => (
              <MessageBubble
                key={m.id}
                message={m}
                question={m.role === 'assistant' ? messages[idx - 1]?.content : undefined}
              />
            ))}
            {streaming && (
              <div className="flex items-center gap-2 text-sm text-muted-foreground" aria-live="polite">
                <Spinner className="h-4 w-4" /> Asking the {scope} assistant… {elapsed.toFixed(0)}s
              </div>
            )}
          </div>
        </ScrollArea>
        <form
          className="flex items-center gap-2 border-t p-3"
          onSubmit={(e) => {
            e.preventDefault();
            submit(input);
          }}
        >
          <Input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={`Ask the ${scope} assistant…`}
            aria-label="Ask a question"
            disabled={streaming}
          />
          <Button type="submit" size="icon" disabled={streaming || !input.trim()} aria-label="Send">
            <SendHorizonal className="h-4 w-4" />
          </Button>
        </form>
      </Card>

      {/* Evidence column */}
      <div className="lg:col-span-2">
        <EvidencePanel message={lastAssistant} />
      </div>
    </div>
  );
}

function MessageBubble({ message, question }: { message: GenieMessageItem; question?: string }) {
  const [rating, setRating] = useState<'up' | 'down' | null>(null);
  if (message.role === 'user') {
    return (
      <div className="flex justify-end">
        <div className="flex max-w-[85%] items-start gap-2">
          <div className="rounded-lg bg-primary px-3 py-2 text-sm text-primary-foreground">{message.content}</div>
          <User className="mt-1 h-5 w-5 shrink-0 text-muted-foreground" />
        </div>
      </div>
    );
  }

  const raw = message.content?.trim();
  // Genie often returns the query title as the message content, which just
  // echoes the question. Treat that as "no narrative" and lean on the evidence.
  const echo = !!raw && !!question && raw.toLowerCase() === question.trim().toLowerCase();
  const text = echo ? '' : raw;
  const outOfScope = /out of scope|can't answer|cannot answer|not in (the )?data/i.test(text ?? '');

  return (
    <div className="flex items-start gap-2">
      <Bot className="mt-1 h-5 w-5 shrink-0 text-primary" />
      <div className="max-w-[90%] space-y-2">
        {outOfScope ? (
          <Alert>
            <Info className="h-4 w-4" />
            <AlertTitle>Outside this scope</AlertTitle>
            <AlertDescription className="space-y-2">
              <p>{text}</p>
              <p className="text-xs text-muted-foreground">Switch the scope above to Combined to ask across all sources.</p>
            </AlertDescription>
          </Alert>
        ) : (
          <Card>
            <CardContent className="space-y-2 p-3 text-sm">
              {text ? (
                <p className="whitespace-pre-wrap text-foreground">{text}</p>
              ) : (
                <p className="text-muted-foreground">
                  This answer is backed by the data table in the Evidence panel. No narrative was returned, so only
                  figures present in that table are shown.
                </p>
              )}
              {message.error && <p className="text-[var(--destructive)]">{message.error}</p>}
              <div className="flex items-center gap-1 pt-1">
                <Button
                  variant="ghost"
                  size="icon"
                  className={`h-7 w-7 ${rating === 'up' ? 'text-[var(--success)]' : ''}`}
                  aria-label="Helpful"
                  onClick={() => setRating('up')}
                >
                  <ThumbsUp className="h-3.5 w-3.5" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  className={`h-7 w-7 ${rating === 'down' ? 'text-[var(--destructive)]' : ''}`}
                  aria-label="Not helpful"
                  onClick={() => setRating('down')}
                >
                  <ThumbsDown className="h-3.5 w-3.5" />
                </Button>
                {rating && <span className="text-xs text-muted-foreground" aria-live="polite">Thanks for the feedback.</span>}
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}

function EvidencePanel({ message }: { message?: GenieMessageItem }) {
  const attachments = (message?.attachments ?? []) as Attachment[];
  const queryAtt = attachments.find((a) => a.query?.query);
  const sql = queryAtt?.query?.query ?? '';
  const results = message?.queryResults as Map<string, StatementResponse> | undefined;
  const stmt = queryAtt?.attachmentId ? results?.get(queryAtt.attachmentId) : undefined;
  const sources = sql ? detectSources(sql) : [];

  return (
    <Card className="h-[70vh]">
      <div className="border-b px-4 py-2 text-sm font-medium">Evidence</div>
      <ScrollArea className="h-[calc(70vh-41px)]">
        <div className="space-y-4 p-4">
          {!message ? (
            <Empty className="py-10">
              <EmptyHeader>
                <EmptyMedia>
                  <Database className="h-6 w-6 text-muted-foreground" />
                </EmptyMedia>
                <EmptyTitle>No answer yet</EmptyTitle>
                <EmptyDescription>Supporting data, SQL and sources appear here.</EmptyDescription>
              </EmptyHeader>
            </Empty>
          ) : (
            <>
              <div>
                <div className="mb-1 text-xs font-medium uppercase tracking-wide text-muted-foreground">Supporting data</div>
                {stmt ? <StatementTable stmt={stmt} /> : <p className="text-sm text-muted-foreground">No tabular result for this answer.</p>}
              </div>
              {sources.length > 0 && (
                <div>
                  <div className="mb-1 text-xs font-medium uppercase tracking-wide text-muted-foreground">Sources</div>
                  <div className="flex flex-wrap gap-1.5">
                    {sources.map((s) => (
                      <Badge key={s} variant="secondary" className="font-mono text-xs">
                        {s}
                      </Badge>
                    ))}
                  </div>
                </div>
              )}
              {sql && (
                <Accordion type="single" collapsible>
                  <AccordionItem value="sql">
                    <AccordionTrigger className="text-sm">Show SQL</AccordionTrigger>
                    <AccordionContent>
                      <pre className="overflow-x-auto rounded-md bg-muted p-3 text-xs">
                        <code>{sql}</code>
                      </pre>
                    </AccordionContent>
                  </AccordionItem>
                </Accordion>
              )}
              <p className="text-xs text-muted-foreground">AI-generated — verify against the data above before acting.</p>
            </>
          )}
        </div>
      </ScrollArea>
    </Card>
  );
}

function StatementTable({ stmt }: { stmt: StatementResponse }) {
  const cols = stmt.manifest?.schema?.columns ?? [];
  const data = stmt.result?.dataArray ?? stmt.result?.data_array ?? [];
  const rows = data.slice(0, 100);
  if (cols.length === 0) return <p className="text-sm text-muted-foreground">Empty result.</p>;

  const toCsv = () => {
    const header = cols.map((c) => c.name).join(',');
    const body = data.map((r) => r.map((v) => `"${(v ?? '').replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([`${header}\n${body}`], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'orca-evidence.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-2">
      <div className="max-h-[320px] overflow-auto rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              {cols.map((c) => (
                <TableHead key={c.name} className="whitespace-nowrap">
                  {c.name}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((r, i) => (
              <TableRow key={i}>
                {r.map((v, j) => (
                  <TableCell key={j} className="whitespace-nowrap tabular-nums">
                    {v ?? '—'}
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <div className="flex items-center justify-between">
        <span className="text-xs text-muted-foreground">
          {data.length} row{data.length === 1 ? '' : 's'}
          {data.length > 100 ? ' (showing 100)' : ''}
        </span>
        <Button variant="outline" size="sm" onClick={toCsv}>
          Download CSV
        </Button>
      </div>
    </div>
  );
}
