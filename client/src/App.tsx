import { createBrowserRouter, RouterProvider, NavLink, Outlet, useLocation, Link } from 'react-router';
import { useState } from 'react';
import {
  Avatar,
  AvatarFallback,
  Badge,
  Button,
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
  Sheet,
  Skeleton,
  SheetContent,
  SheetHeader,
  SheetTitle,
  TooltipProvider,
  useIsMobile,
} from '@databricks/appkit-ui/react';
import { FileQuestionMark, Menu } from 'lucide-react';
import { OrcaProvider, useOrca } from './lib/orca';
import { LogoMark, Wordmark } from './components/Brand';
import { FreshnessChip, PersonaSwitcher, RegionBadge, ServiceSelect } from './components/Header';
import { OverviewPage } from './pages/Overview';
import { UtilizationPage } from './pages/Utilization';
import { SchedulePage } from './pages/Schedule';
import { FlashWeekPage } from './pages/FlashWeek';
import { AssistantPage } from './pages/Assistant';
import { GovernancePage } from './pages/Governance';

interface NavItem {
  to: string;
  label: string;
  show: (caps: ReturnType<typeof useOrca>['personaObj']) => boolean;
}

const NAV: NavItem[] = [
  { to: '/', label: 'Overview', show: (c) => c.dashboards },
  { to: '/utilization', label: 'Utilization', show: (c) => c.dashboards },
  { to: '/schedule', label: 'Schedule Reliability', show: (c) => c.dashboards },
  { to: '/flash-week', label: 'Flash Week', show: (c) => c.dashboards },
  { to: '/assistant', label: 'Feeder Assistant', show: (c) => c.canAssistant },
  { to: '/governance', label: 'Governance & Freshness', show: (c) => c.canGovernance !== 'none' },
];

const linkClass = ({ isActive }: { isActive: boolean }) =>
  `px-3 py-1.5 rounded-md text-sm font-medium transition-colors whitespace-nowrap ${
    isActive ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-muted hover:text-foreground'
  }`;

const mobileLinkClass = ({ isActive }: { isActive: boolean }) =>
  `block px-3 py-2 rounded-md text-sm font-medium transition-colors ${
    isActive ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-muted hover:text-foreground'
  }`;

function Layout() {
  const isMobile = useIsMobile();
  const { user, personaObj, ready, epoch } = useOrca();
  const [navOpen, setNavOpen] = useState(false);
  const items = NAV.filter((n) => n.show(personaObj));
  const initials = (user ?? 'Me').replace(/@.*/, '').slice(0, 2).toUpperCase();

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <header className="border-b bg-card">
        <div className="flex items-center gap-3 px-4 md:px-6 py-2.5">
          <div className="flex items-center gap-2.5 text-foreground">
            <LogoMark className="h-7 w-7 shrink-0 text-primary" />
            <Wordmark className="text-base" />
            <span className="hidden border-l border-border pl-2.5 text-sm text-muted-foreground lg:inline">
              Feeder Operations Console
            </span>
          </div>
          <nav className="ml-2 hidden items-center gap-1 lg:flex">
            {items.map((n) => (
              <NavLink key={n.to} to={n.to} end={n.to === '/'} className={linkClass}>
                {n.label}
              </NavLink>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-3">
            <FreshnessChip />
            <PersonaSwitcher />
            <Avatar className="h-8 w-8">
              <AvatarFallback className="text-xs">{initials}</AvatarFallback>
            </Avatar>
            <div className="lg:hidden">
              <Sheet open={navOpen && isMobile} onOpenChange={setNavOpen}>
                <Button variant="ghost" size="icon" onClick={() => setNavOpen(true)} aria-label="Open navigation">
                  <Menu className="h-5 w-5" />
                </Button>
                <SheetContent side="left">
                  <SheetHeader>
                    <SheetTitle className="flex items-center gap-2">
                      <LogoMark className="h-6 w-6 text-primary" />
                      <Wordmark className="text-sm" />
                    </SheetTitle>
                  </SheetHeader>
                  <nav className="mt-4 flex flex-col gap-1">
                    {items.map((n) => (
                      <NavLink
                        key={n.to}
                        to={n.to}
                        end={n.to === '/'}
                        className={mobileLinkClass}
                        onClick={() => setNavOpen(false)}
                      >
                        {n.label}
                      </NavLink>
                    ))}
                  </nav>
                </SheetContent>
              </Sheet>
            </div>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 border-t px-4 md:px-6 py-2 text-sm">
          <RegionBadge />
          <ServiceSelect />
          <Badge variant="outline" className="text-muted-foreground">
            Period: trailing 12 months
          </Badge>
          {user && <span className="ml-auto text-xs text-muted-foreground">{user}</span>}
        </div>
      </header>

      <main className="flex-1 p-4 md:p-6">
        {/* Nothing renders until the platform has confirmed which identity is in force, and the whole page remounts on every
            persona change so every query (and the assistant's Genie conversation) starts fresh under the new identity. */}
        {ready ? (
          <Outlet key={epoch} />
        ) : (
          <div className="mx-auto max-w-[1400px] space-y-3" role="status" aria-live="polite">
            <Skeleton className="h-8 w-64" />
            <Skeleton className="h-40 w-full" />
            <p className="text-sm text-muted-foreground">Applying access policies for this view…</p>
          </div>
        )}
      </main>
    </div>
  );
}

const router = createBrowserRouter([
  {
    element: (
      <OrcaProvider>
        <TooltipProvider>
          <Layout />
        </TooltipProvider>
      </OrcaProvider>
    ),
    children: [
      { path: '/', element: <OverviewPage /> },
      { path: '/utilization', element: <UtilizationPage /> },
      { path: '/schedule', element: <SchedulePage /> },
      { path: '/flash-week', element: <FlashWeekPage /> },
      { path: '/assistant', element: <AssistantPage /> },
      { path: '/governance', element: <GovernancePage /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
]);

export default function App() {
  return <RouterProvider router={router} />;
}

function NotFoundPage() {
  const { pathname } = useLocation();
  return (
    <Empty>
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <FileQuestionMark />
        </EmptyMedia>
        <EmptyTitle>Page not found</EmptyTitle>
        <EmptyDescription>
          There is no page at <code className="break-all">{pathname}</code>
        </EmptyDescription>
      </EmptyHeader>
      <Button asChild>
        <Link to="/">Back to Overview</Link>
      </Button>
    </Empty>
  );
}
