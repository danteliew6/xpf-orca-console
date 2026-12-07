import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useSearchParams } from 'react-router';

export type PersonaKey =
  | 'me'
  | 'global-manager'
  | 'south-asia-ops'
  | 'europe-ops'
  | 'sea-ops'
  | 'bi-reader'
  | 'genie-agent';

export interface Persona {
  key: PersonaKey;
  name: string;
  applicationId: string | null;
  story: string;
  // UI capability profile (§11.3). Data restrictions are enforced by Unity
  // Catalog; these flags only drive what the UI offers.
  canAssistant: boolean;
  assistantScopes: 'all' | 'combined-plus-own' | 'combined' | 'none';
  canGovernance: 'full' | 'read-only' | 'freshness' | 'none';
  admin: boolean;
  dashboards: boolean;
  csv: boolean;
}

export const PERSONAS: Persona[] = [
  {
    key: 'me',
    name: 'Me (signed-in user)',
    applicationId: null,
    story: 'Presenter / admin — the only persona with admin tools.',
    canAssistant: true,
    assistantScopes: 'all',
    canGovernance: 'full',
    admin: true,
    dashboards: true,
    csv: true,
  },
  {
    key: 'global-manager',
    name: 'HQ Liner Manager',
    applicationId: 'ce1e8df1-e016-4b41-b2ad-4b4a1273e050',
    story: 'Full network view including commercial terms.',
    canAssistant: true,
    assistantScopes: 'all',
    canGovernance: 'read-only',
    admin: false,
    dashboards: true,
    csv: true,
  },
  {
    key: 'south-asia-ops',
    name: 'South Asia Operations',
    applicationId: '1f971c47-6a68-41b4-bfde-68dedfa4e644',
    story: 'Regional ops — own region only, customer identity masked.',
    canAssistant: true,
    assistantScopes: 'combined-plus-own',
    canGovernance: 'freshness',
    admin: false,
    dashboards: true,
    csv: true,
  },
  {
    key: 'europe-ops',
    name: 'Europe Operations',
    applicationId: '7d7b7114-02d5-4413-8f2a-42bb113f64ad',
    story: 'Regional account owner — names visible, commercial terms hidden.',
    canAssistant: true,
    assistantScopes: 'combined-plus-own',
    canGovernance: 'freshness',
    admin: false,
    dashboards: true,
    csv: true,
  },
  {
    key: 'sea-ops',
    name: 'Southeast Asia Operations',
    applicationId: '9dd76d6b-9934-4142-b453-12319d8f32a9',
    story: 'Regional ops — own region only, customer identity masked.',
    canAssistant: true,
    assistantScopes: 'combined-plus-own',
    canGovernance: 'freshness',
    admin: false,
    dashboards: true,
    csv: true,
  },
  {
    key: 'bi-reader',
    name: 'Power BI Service Identity',
    applicationId: '0f18039e-f53d-4fcb-ae33-90629d5e115e',
    story: 'Aggregates for BI — no assistant access.',
    canAssistant: false,
    assistantScopes: 'none',
    canGovernance: 'none',
    admin: false,
    dashboards: true,
    csv: false,
  },
  {
    key: 'genie-agent',
    name: 'Feeder Assistant Identity',
    applicationId: '224118f6-a953-4195-af37-26a24f40fdc5',
    story: 'What the assistant itself can see — assistant only.',
    canAssistant: true,
    assistantScopes: 'combined',
    canGovernance: 'none',
    admin: false,
    dashboards: false,
    csv: false,
  },
];

export function getPersona(key: PersonaKey): Persona {
  return PERSONAS.find((p) => p.key === key) ?? PERSONAS[0];
}

export interface AssistantScope {
  key: string;
  label: string;
  hint: string;
}

export const ASSISTANT_SCOPES: AssistantScope[] = [
  { key: 'combined', label: 'Combined', hint: 'Cross-source questions over capacity, schedule, ARKs and formulas.' },
  { key: 'capacity', label: 'Capacity', hint: 'Bridge Capacity — utilization, TEU, reefer loading.' },
  { key: 'schedule', label: 'Schedule', hint: 'Bridge Schedule — berth reliability, delays, rotations.' },
  { key: 'arks', label: 'ARKs', hint: 'Flash Week plans vs typical weeks.' },
  { key: 'formula', label: 'Formulas', hint: 'How governed numbers are defined and where they come from.' },
];

export interface OrcaConfig {
  catalog: string;
  warehouseId: string | null;
  genieScopes: string[];
  viewAsMode?: string;
  writeEnabled: boolean;
  adminActionsEnabled: boolean;
}

// Server-confirmed View-as state (what Unity Catalog ABAC is *really* evaluating for this signed-in user).
export interface ViewAsStatus {
  viewer: string;
  effectivePrincipal: string;
  viewingAs: boolean;
  isAdmin: boolean;
  persona: string | null;
  expiresAt: string | null;
  serverTime: string;
}

interface OrcaState {
  config: OrcaConfig | null;
  viewAs: ViewAsStatus | null;
  viewAsError: string | null;
  applying: boolean;
  // False until the server has confirmed which persona is in force; pages are not rendered before that so no
  // unfiltered data ever flashes while a persona is being applied.
  ready: boolean;
  // Bumped on every successful persona change: remounts pages (new queries) and the assistant (new Genie chat).
  epoch: number;
  reapply: () => void;
  configLoading: boolean;
  user: string | null;
  service: string; // '' = all services
  setService: (s: string) => void;
  persona: PersonaKey;
  setPersona: (p: PersonaKey) => void;
  personaObj: Persona;
}

const OrcaContext = createContext<OrcaState | null>(null);

export function OrcaProvider({ children }: { children: ReactNode }) {
  const [searchParams, setSearchParams] = useSearchParams();
  const [config, setConfig] = useState<OrcaConfig | null>(null);
  const [configLoading, setConfigLoading] = useState(true);
  const [user, setUser] = useState<string | null>(null);

  const [viewAs, setViewAs] = useState<ViewAsStatus | null>(null);
  const [viewAsError, setViewAsError] = useState<string | null>(null);
  const [viewAsLoaded, setViewAsLoaded] = useState(false);
  const [applying, setApplying] = useState(false);
  const [epoch, setEpoch] = useState(0);
  const aligned = useRef(false);

  const service = searchParams.get('service') ?? '';
  const urlPersona = (searchParams.get('as') as PersonaKey | null) ?? 'me';
  // Only an allow-listed admin can view as a persona; everyone else is always 'me', whatever the URL says.
  const persona: PersonaKey = viewAs?.isAdmin && PERSONAS.some((p) => p.key === urlPersona) ? urlPersona : 'me';

  useEffect(() => {
    let active = true;
    fetch('/api/config')
      .then((r) => r.json())
      .then((c: OrcaConfig) => {
        if (active) setConfig(c);
      })
      .catch(() => undefined)
      .finally(() => active && setConfigLoading(false));
    fetch('/api/whoami')
      .then((r) => r.json())
      .then((w: { user: string | null }) => active && setUser(w.user))
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  const fetchStatus = useCallback(async (): Promise<ViewAsStatus | null> => {
    try {
      const r = await fetch('/api/view-as', { cache: 'no-store' });
      if (!r.ok) throw new Error(((await r.json().catch(() => ({}))) as { error?: string }).error ?? `HTTP ${r.status}`);
      return (await r.json()) as ViewAsStatus;
    } catch (e) {
      setViewAsError(e instanceof Error ? e.message : 'Could not read View-as status');
      return null;
    }
  }, []);

  const postPersona = useCallback(async (key: PersonaKey): Promise<ViewAsStatus> => {
    const r = await fetch('/api/view-as', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ persona: key }),
    });
    const body = (await r.json().catch(() => ({}))) as ViewAsStatus & { error?: string };
    if (!r.ok) throw new Error(body.error ?? `HTTP ${r.status}`);
    return body;
  }, []);

  // Initial sync: the SERVER is the source of truth. A deep link (?as=…) is applied once, for admins only.
  useEffect(() => {
    let active = true;
    (async () => {
      const st = await fetchStatus();
      if (!active) return;
      setViewAs(st);
      if (st?.isAdmin && !aligned.current) {
        aligned.current = true;
        const wanted = ((searchParams.get('as') as PersonaKey | null) ?? 'me') as PersonaKey;
        const inForce: PersonaKey = st.viewingAs && st.persona ? (st.persona as PersonaKey) : 'me';
        if (wanted !== inForce) {
          setApplying(true);
          try {
            const next = await postPersona(wanted);
            if (active) {
              setViewAs(next);
              setViewAsError(null);
              setEpoch((e) => e + 1);
            }
          } catch (e) {
            if (active) {
              setViewAsError(e instanceof Error ? e.message : 'Could not apply persona');
              setSearchParams((prev) => {
                const n = new URLSearchParams(prev);
                if (inForce === 'me') n.delete('as');
                else n.set('as', inForce);
                return n;
              }, { replace: true });
            }
          } finally {
            if (active) setApplying(false);
          }
        } else if (inForce !== 'me') {
          // Server already viewing as a persona (e.g. from an earlier session): reflect it in the URL.
          setSearchParams((prev) => {
            const n = new URLSearchParams(prev);
            n.set('as', inForce);
            return n;
          }, { replace: true });
        }
      } else if (st && !st.isAdmin && searchParams.get('as')) {
        setSearchParams((prev) => {
          const n = new URLSearchParams(prev);
          n.delete('as');
          return n;
        }, { replace: true });
      }
      if (active) setViewAsLoaded(true);
    })();
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Keep the displayed status honest (expiry, changes from another tab).
  useEffect(() => {
    if (!viewAs?.isAdmin) return;
    const t = setInterval(() => {
      fetchStatus().then((st) => st && setViewAs(st));
    }, 60_000);
    return () => clearInterval(t);
  }, [viewAs?.isAdmin, fetchStatus]);

  const setService = (s: string) =>
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (s) next.set('service', s);
        else next.delete('service');
        return next;
      },
      { replace: true },
    );

  // Apply a persona on the platform FIRST (server-confirmed); only then change the UI.
  const setPersona = (p: PersonaKey) => {
    if (!viewAs?.isAdmin || applying) return;
    setApplying(true);
    setViewAsError(null);
    postPersona(p)
      .then((st) => {
        setViewAs(st);
        setSearchParams(
          (prev) => {
            const next = new URLSearchParams(prev);
            if (p !== 'me') next.set('as', p);
            else next.delete('as');
            next.delete('conversationId'); // fresh assistant conversation
            return next;
          },
          { replace: true },
        );
        setEpoch((e) => e + 1);
      })
      .catch((e) => setViewAsError(e instanceof Error ? e.message : 'Could not apply persona'))
      .finally(() => setApplying(false));
  };

  const reapply = () => setPersona(persona);

  const value = useMemo<OrcaState>(
    () => ({
      config,
      viewAs,
      viewAsError,
      applying,
      ready: viewAsLoaded && !applying,
      epoch,
      reapply,
      configLoading,
      user,
      service,
      setService,
      persona,
      setPersona,
      personaObj: getPersona(persona),
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [config, configLoading, user, service, persona, viewAs, viewAsError, applying, viewAsLoaded, epoch],
  );

  return <OrcaContext.Provider value={value}>{children}</OrcaContext.Provider>;
}

export function useOrca(): OrcaState {
  const ctx = useContext(OrcaContext);
  if (!ctx) throw new Error('useOrca must be used within OrcaProvider');
  return ctx;
}

// Stable Okabe-Ito colour per service so a service keeps its colour across
// charts. Hex, not var(): ECharts draws on a canvas and renders var()/oklch()
// as grey, so the chart `colors` prop needs literal hex values.
const SERVICE_ORDER = ['NJX', 'IMX', 'BDX', 'SPX3', 'SPX5', 'UBB', 'EUX'];
// Matches the --chart-cat-* categorical tokens so a service keeps one colour
// across every chart. Leads with the X-Press brand orange.
export const OKABE_ITO = [
  '#EF7A1E', // brand orange
  '#2B6CB0', // blue
  '#1F9D6B', // green
  '#9B5DE5', // purple
  '#00A6A6', // teal
  '#E0B000', // gold
  '#D7263D', // red
  '#64748B', // slate
];

export function serviceColor(service: string): string {
  const i = SERVICE_ORDER.indexOf(service);
  return OKABE_ITO[(i >= 0 ? i : SERVICE_ORDER.length) % OKABE_ITO.length];
}
