import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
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
  personaSecretsConfigured: boolean;
  writeEnabled: boolean;
  adminActionsEnabled: boolean;
}

interface OrcaState {
  config: OrcaConfig | null;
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

  const service = searchParams.get('service') ?? '';
  const persona = (searchParams.get('as') as PersonaKey) ?? 'me';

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

  const setPersona = (p: PersonaKey) =>
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (p && p !== 'me') next.set('as', p);
        else next.delete('as');
        // Switching persona starts a fresh assistant conversation.
        next.delete('conversationId');
        return next;
      },
      { replace: true },
    );

  const value = useMemo<OrcaState>(
    () => ({
      config,
      configLoading,
      user,
      service,
      setService,
      persona,
      setPersona,
      personaObj: getPersona(persona),
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [config, configLoading, user, service, persona],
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
