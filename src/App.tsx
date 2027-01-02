import { lazy, Suspense } from "react";
import type { ReactNode } from "react";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate, useParams } from "react-router-dom";
import { AuthProvider, useAuth } from "./components/AuthProvider";
import { ModeProvider } from "./components/ModeProvider";
import { ThemeProvider } from "./components/theme-provider";
import ThemeColorSync from "./components/ThemeColorSync";
import { Loader2 } from "lucide-react";
import { BrandMark } from "./components/layout/BrandMark";
import ScrollToTop from "./components/shared/ScrollToTop";
import AnalyticsTracker from "./components/shared/AnalyticsTracker";
import ConfirmHost from "./components/shared/ConfirmHost";
import ErrorBoundary from "./components/shared/ErrorBoundary";

// Layouts (kept eager — needed on every authenticated route)
import MainLayout from "./layouts/MainLayout";
import AuthLayout from "./layouts/AuthLayout";
import { useSessionPreferences } from "./lib/session-preferences";

// --- Public & Auth Pages ---
const LoginPage = lazy(() => import("./pages/auth/LoginPage"));
const OnboardingPage = lazy(() => import("./pages/public/OnboardingPage"));
const OnboardingLookupPage = lazy(() => import("./pages/public/OnboardingLookupPage"));
const LandingPage = lazy(() => import("./pages/public/LandingPage"));
const KinesiologyGuidePage = lazy(() => import("./pages/public/KinesiologyGuidePage"));
const PrivacyPage = lazy(() => import("./pages/public/PrivacyPage"));
const BookingConfirmedPage = lazy(() => import("./pages/public/BookingConfirmedPage"));
const PortalLoginPage = lazy(() => import("./pages/public/PortalLoginPage"));
const ClientPortalPage = lazy(() => import("./pages/public/ClientPortalPage"));
const NotFound = lazy(() => import("./pages/NotFound"));

// --- Clinic Pages ---
const DashboardPage = lazy(() => import("./pages/app/DashboardPage"));
const ClientsPage = lazy(() => import("./pages/ClientsPage"));
const ClientDetailPage = lazy(() => import("./pages/ClientDetailPage"));
const ClientLogPage = lazy(() => import("./pages/ClientLogPage"));
const ClientHubPage = lazy(() => import("./pages/ClientHubPage"));
const AssistantPage = lazy(() => import("./pages/AssistantPage"));
const SchedulePage = lazy(() => import("./pages/SchedulePage"));
const TimetablePage = lazy(() => import("./pages/timetable/TimetablePage"));
const AppointmentV2Page = lazy(() => import("./pages/AppointmentV2Page"));
const AppointmentV3Page = lazy(() => import("./pages/AppointmentV3Page"));
const ClinicalProtocolsPage = lazy(() => import("./pages/ClinicalProtocolsPage"));
const AllAppointmentsPage = lazy(() => import("./pages/AllAppointmentsPage"));

// --- Practitioner Pages ---
const IdentityWorkspacePage = lazy(() => import("./pages/IdentityWorkspacePage"));
const JournalPage = lazy(() => import("./pages/JournalPage"));
const PracticeHubPage = lazy(() => import("./pages/PracticeHubPage"));
const MorningProgramPage = lazy(() => import("./pages/MorningProgramPage"));
const SelfWorkPage = lazy(() => import("./pages/SelfWorkPage"));

// --- Worksheets (consolidated into Library panes) ---

// --- Reference Pages ---
const LibraryPage = lazy(() => import("./pages/LibraryPage"));
const WorksheetsPage = lazy(() => import("./pages/WorksheetsPage"));
const ClinicalHubPage = lazy(() => import("./pages/ClinicalHubPage"));
const SandboxV2Page = lazy(() => import("./pages/SandboxV2Page"));
const PracticeNotes = lazy(() => import("./pages/PracticeNotes"));

// --- Print & Reference Sheets ---
const CranialNervePrintPage = lazy(() => import("./pages/CranialNervePrintPage"));
const CranialNerveWorksheetPage = lazy(() => import("./pages/CranialNerveWorksheetPage"));
const PrimitiveReflexWorksheetPage = lazy(() => import("./pages/PrimitiveReflexWorksheetPage"));
const CTMWorksheetPage = lazy(() => import("./pages/CTMWorksheetPage"));
const BeliefShiftingWorksheetPage = lazy(() => import("./pages/BeliefShiftingWorksheetPage"));
const LovettBrotherWorksheetPage = lazy(() => import("./pages/LovettBrotherWorksheetPage"));
const BeliefShiftingPage = lazy(() => import("./pages/BeliefShiftingPage"));
const HeartWallPrintPage = lazy(() => import("./pages/HeartWallPrintPage"));
const BrainZonePrintPage = lazy(() => import("./pages/BrainZonePrintPage"));
const JointActionPrintPage = lazy(() => import("./pages/JointActionPrintPage"));
const PathwayReflexStimPage = lazy(() => import("./pages/PathwayReflexStimPage"));
const EmotionsProcessPrintPage = lazy(() => import("./pages/EmotionsProcessPrintPage"));
const GridSheetPage = lazy(() => import("./pages/GridSheetPage"));

// --- Voice Studio ---
const VoiceNewClientPage = lazy(() => import("./pages/VoiceNewClientPage"));
// VoiceBookLessonPage / VoiceCalendarPage retired — consolidated into /calendar.
const VoiceOnboardingPage = lazy(() => import("./pages/public/VoiceOnboardingPage"));
const VoicePaidPage = lazy(() => import("./pages/public/VoicePaidPage"));
const OnboardingSuccessPage = lazy(() => import("./pages/public/OnboardingSuccessPage"));
const UnifiedCalendarPage = lazy(() => import("./pages/UnifiedCalendarPage"));

// --- Business & System ---
const BusinessPage = lazy(() => import("./pages/BusinessPage"));
const MoneyPage = lazy(() => import("./pages/MoneyPage"));
const FollowUpPage = lazy(() => import("./pages/FollowUpPage"));

// Old /business?tool=<id> links → the Business zone's own destinations.
const BusinessRedirect = () => {
  const tool = new URLSearchParams(window.location.search).get("tool");
  const to = tool === "client-audit" ? "/audit" : tool === "marketing" ? "/marketing" : tool === "salary" || tool === "planning" ? "/money?tool=planning" : "/money";
  return <Navigate to={to} replace />;
};
const ResourcesRedirect = () => {
  const tab = new URLSearchParams(window.location.search).get("tab");
  return <Navigate to={tab ? `/library?tab=${encodeURIComponent(tab)}` : "/library"} replace />;
};
const SettingsPage = lazy(() => import("./pages/SettingsPage"));
const ImportPage = lazy(() => import("./pages/ImportPage"));
const DebugAppointmentPage = lazy(() => import("./pages/DebugAppointmentPage"));
const DemoSessionPage = lazy(() => import("./pages/DemoSessionPage"));
const SiteAuditPage = lazy(() => import("./pages/SiteAuditPage"));
const WorkflowDebuggerPage = lazy(() => import("./pages/WorkflowDebuggerPage"));

const queryClient = new QueryClient();

// The original step-by-step session page is archived, not retired: old /v2 and
// /archive links land on /classic, which always renders it.
const AppointmentClassicRedirect = () => {
  const { id } = useParams();
  return <Navigate to={`/appointments/${id}/classic`} replace />;
};

// /appointments/:id opens whichever session layout is chosen in
// Settings → Appearance (one-pager by default). Both layouts stay one click
// apart inside a session.
const SessionPageGate = () => {
  const { version } = useSessionPreferences();
  return version === "classic" ? <AppointmentV2Page /> : <AppointmentV3Page />;
};

const FullScreenLoader = ({ label }: { label: string }) => (
  <div className="flex min-h-[100dvh] flex-col items-center justify-center gap-5 bg-background">
    <BrandMark className="h-11 w-11 animate-pulse-soft" />
    <div className="flex items-center gap-2 text-[13px] text-muted-foreground">
      <Loader2 className="animate-spin" size={14} /> {label}
    </div>
  </div>
);

const AppRoutes = () => {
  const { session, isPractitioner } = useAuth();

  // The demo session is public (it runs on a fixture and saves nothing), so it
  // must render even while auth is still resolving — otherwise a slow or
  // unavailable Supabase auth call leaves visitors on "Opening your practice…".
  const isDemoRoute = window.location.pathname.startsWith("/appointments/demo");

  if (session === undefined && !isDemoRoute) {
    return <FullScreenLoader label="Opening your practice…" />;
  }

  // A session alone is not enough: clients sign into the portal with the same
  // Supabase Auth pool, and their session must never open the CRM. Until the
  // database has told us who this is, show a loader — never the admin shell.
  if (session && isPractitioner === undefined && !isDemoRoute) {
    return <FullScreenLoader label="Checking access…" />;
  }

  /**
   * The only way a CRM route may render:
   *   practitioner → the page
   *   client session → their own portal (they are definitely not the practice)
   *   no session → the practitioner login
   */
  const practitionerOnly = (element: ReactNode) =>
    isPractitioner ? element : session ? <Navigate to="/portal" replace /> : <Navigate to="/login" replace />;

  return (
    <Suspense fallback={<FullScreenLoader label="Loading…" />}>
      <Routes>
        {/* Public Routes */}
        <Route element={<AuthLayout />}>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/onboarding/welcome" element={<OnboardingLookupPage />} />
          <Route path="/onboarding/:id" element={<OnboardingPage />} />
        </Route>

        {/* Public marketing landing page for logged-out visitors at "/" — only
            present in the route tree while logged out, so it never competes
            with the real (MainLayout-wrapped, sidebar-having) Dashboard route
            further below.
            studio.danielebuatti.com is a second domain on this same
            deployment, given out specifically to voice/piano students as a
            friendlier portal link — its "/" should never show the FNH/
            kinesiology sales pitch a voice student has no reason to see.
            Skips straight to the portal login instead. */}
        {!session && (
          window.location.hostname === "studio.danielebuatti.com"
            ? <Route path="/" element={<Navigate to="/portal/login" replace />} />
            : <Route path="/" element={<LandingPage />} />
        )}

        {/* Client portal — a client's own Supabase Auth session (email OTP),
            entirely separate from the practitioner's /login. Not wrapped in
            MainLayout (no sidebar) and not gated by the practitioner
            session guard below — each page checks its own session state. */}
        <Route path="/portal/login" element={<PortalLoginPage />} />
        <Route path="/portal" element={<ClientPortalPage />} />

        {/* Digital brochure — unlisted, noindex. Renders entirely from
            src/content/kinesiology-guide.ts. No auth, no app chrome. */}
        <Route path="/guide" element={<KinesiologyGuidePage />} />
        <Route path="/privacy" element={<PrivacyPage />} />
        <Route path="/booking-confirmed" element={<BookingConfirmedPage />} />

        {/* Public Voice Onboarding (no auth required) */}
        <Route path="/voice-onboarding/:email" element={<VoiceOnboardingPage />} />

        {/* Public Stripe payment success pages (no auth required) */}
        <Route path="/voice/paid" element={<VoicePaidPage />} />
        <Route path="/onboarding/success" element={<OnboardingSuccessPage />} />

        <Route path="/session-workspace" element={<Navigate to="/appointments/demo" replace />} />
        {/* Public in-session demo: the real appointment page on a fixture, so
            the session layout can be reviewed without logging in or touching
            a client record. Saves stay in memory. */}
        <Route element={<MainLayout />}>
          <Route path="/appointments/demo" element={<SessionPageGate />} />
          <Route path="/appointments/demo/v3" element={<AppointmentV3Page />} />
          <Route path="/appointments/demo/classic" element={<AppointmentV2Page />} />
        </Route>

        {/* Protected App Routes */}
        <Route path="/notes-doc" element={practitionerOnly(<PracticeNotes />)} />
        <Route path="/resources/cranial-nerves/print" element={practitionerOnly(<CranialNervePrintPage />)} />
        <Route path="/resources/cranial-nerves/worksheet" element={practitionerOnly(<CranialNerveWorksheetPage />)} />
        <Route path="/resources/primitive-reflexes/worksheet" element={practitionerOnly(<PrimitiveReflexWorksheetPage />)} />
        <Route path="/resources/ctm/worksheet" element={practitionerOnly(<CTMWorksheetPage />)} />
        <Route path="/resources/belief-shifting/worksheet" element={practitionerOnly(<BeliefShiftingWorksheetPage />)} />
        <Route path="/resources/lovett-brother/worksheet" element={practitionerOnly(<LovettBrotherWorksheetPage />)} />
        <Route path="/resources/pathway-reflex-stim/print" element={practitionerOnly(<PathwayReflexStimPage />)} />
        <Route path="/appointments/:id/grid-sheet" element={practitionerOnly(<GridSheetPage />)} />
        <Route path="/resources/heart-wall/print" element={practitionerOnly(<HeartWallPrintPage />)} />
        <Route path="/resources/brain-zones/print" element={practitionerOnly(<BrainZonePrintPage />)} />
        <Route path="/resources/joint-actions/print" element={practitionerOnly(<JointActionPrintPage />)} />
        <Route path="/resources/emotions-process/print" element={practitionerOnly(<EmotionsProcessPrintPage />)} />
        {/* Reference pages now live in the Library (Phase 4). */}
        <Route path="/resources/print" element={<Navigate to="/library?tab=print" replace />} />
        <Route path="/practice/corrections-manual" element={<Navigate to="/library?tab=corrections-manual" replace />} />
        <Route path="/practice/clinical-hub" element={<Navigate to="/sessions" replace />} />
        <Route path="/practice/trial/peace" element={practitionerOnly(<SandboxV2Page />)} />
        <Route path="/practice/trial/doc" element={practitionerOnly(<SandboxV2Page />)} />

        <Route
          element={practitionerOnly(<MainLayout />)}
        >
          <Route path="/" element={<DashboardPage />} />

          {/* Clinic */}
          <Route path="/clients" element={<ClientsPage />} />
          <Route path="/assistant" element={<AssistantPage />} />
          <Route path="/inbox" element={<AssistantPage initialTab="inbox" />} />
          <Route path="/follow-up" element={<FollowUpPage />} />
          <Route path="/clients/:id" element={<ClientDetailPage />} />
          <Route path="/clients/:id/log" element={<ClientLogPage />} />
          <Route path="/clients/:id/hub" element={<ClientHubPage />} />
          <Route path="/availability" element={<SchedulePage />} />
          <Route path="/timetable" element={<TimetablePage />} />
          {/* Consolidated: sessions now live in the unified Calendar */}
          <Route path="/schedule" element={<Navigate to="/calendar" replace />} />
          <Route path="/appointments/:id" element={<SessionPageGate />} />
          <Route path="/appointments/:id/v3" element={<AppointmentV3Page />} />
          <Route path="/appointments/:id/classic" element={<AppointmentV2Page />} />
          <Route path="/appointments/:id/archive" element={<AppointmentClassicRedirect />} />
          <Route path="/appointments/:id/v2" element={<AppointmentClassicRedirect />} />
          <Route path="/appointments/:id/protocols" element={<ClinicalProtocolsPage />} />
          {/* Clinical Oversight — consolidated into Clients hub */}
          <Route path="/oversight" element={<Navigate to="/clients?tool=oversight" replace />} />
          <Route path="/oversight/follow-up" element={<Navigate to="/assistant" replace />} />
          <Route path="/calendar" element={<UnifiedCalendarPage />} />
          {/* Sessions — consolidated Clinical Hub */}
          <Route path="/sessions" element={<ClinicalHubPage />} />

          {/* Practise */}
          <Route path="/morning-program" element={<MorningProgramPage />} />
          <Route path="/journal" element={<JournalPage />} />
          <Route path="/practice/journal" element={<Navigate to="/journal" replace />} />
          <Route path="/practice" element={<PracticeHubPage />} />
          <Route path="/practice/self" element={<Navigate to="/practice?tool=self-practice" replace />} />

          {/* Identity Work — consolidated hub */}
          <Route path="/identity" element={<IdentityWorkspacePage />} />
          <Route path="/belief-shifting" element={<BeliefShiftingPage />} />
          <Route path="/identity-map" element={<Navigate to="/identity?tool=map" replace />} />
          <Route path="/identity-shifting" element={<Navigate to="/identity?tool=shifting" replace />} />
          <Route path="/identity-alignment" element={<Navigate to="/identity?tool=alignment" replace />} />
          <Route path="/limiting-beliefs" element={<Navigate to="/identity?tool=limiting" replace />} />
          <Route path="/fractals" element={<Navigate to="/identity?tool=fractals" replace />} />

          {/* Library — consolidated reference hub */}
          <Route path="/library" element={<LibraryPage />} />
          <Route path="/resources" element={<ResourcesRedirect />} />
          <Route path="/resources/cogs" element={<Navigate to="/library?tab=cogs" replace />} />
          <Route path="/peace-framework" element={<Navigate to="/library?tab=peace" replace />} />
          {/* Practice tools — consolidated into Practice Hub */}
          <Route path="/practice/procedures" element={<Navigate to="/practice?tool=procedures" replace />} />
          <Route path="/practice/quiz" element={<Navigate to="/practice?tool=quiz" replace />} />
          <Route path="/practice/calibrate" element={<Navigate to="/practice?tool=calibrate" replace />} />
          <Route path="/practice/cranial-challenge" element={<Navigate to="/practice?tool=cranial-challenge" replace />} />
          <Route path="/practice/corrections" element={<Navigate to="/library?tab=corrections-reference" replace />} />

          {/* Worksheets — consolidated into Library panes */}
          {/* Worksheets — dedicated hub */}
          <Route path="/worksheets" element={<WorksheetsPage />} />
          <Route path="/resources/worksheets/north-star" element={<Navigate to="/worksheets?w=north-star" replace />} />
          <Route path="/resources/worksheets/week-3" element={<Navigate to="/worksheets?w=week-3" replace />} />
          <Route path="/resources/worksheets/fear-creativity" element={<Navigate to="/worksheets?w=fear-creativity" replace />} />
          <Route path="/resources/worksheets/inner-awareness" element={<Navigate to="/worksheets?w=inner-awareness" replace />} />
          <Route path="/resources/worksheets/anger-flow" element={<Navigate to="/worksheets?w=anger-flow" replace />} />
          <Route path="/resources/worksheets/business-model" element={<Navigate to="/worksheets?w=business-model" replace />} />
          <Route path="/resources/worksheets/where-your-value-begins" element={<Navigate to="/worksheets?w=where-your-value-begins" replace />} />
          <Route path="/resources/worksheets/money-security-freedom" element={<Navigate to="/worksheets?w=money-security-freedom" replace />} />
          <Route path="/resources/worksheets/business-strategy-diagnostic" element={<Navigate to="/worksheets?w=business-strategy-diagnostic" replace />} />

          {/* Voice Studio */}
          {/* The Lessons page folded into Today (the day) and Calendar (the list, filtered to lessons). */}
          <Route path="/voice" element={<Navigate to="/calendar?show=lessons" replace />} />
          <Route path="/voice/clients" element={<Navigate to="/clients?practice=voice" replace />} />
          <Route path="/voice/clients/new" element={<VoiceNewClientPage />} />
          {/* Consolidated into the unified Calendar (book + view voice there) */}
          <Route path="/voice/book" element={<Navigate to="/calendar" replace />} />
          <Route path="/voice/calendar" element={<Navigate to="/calendar?show=lessons" replace />} />

          {/* Business — consolidated hub */}
          {/* Business zone. /business and its old ?tool= deep links redirect to the split destinations. */}
          <Route path="/money" element={<MoneyPage />} />
          <Route path="/audit" element={<BusinessPage tools={["client-audit"]} />} />
          <Route path="/marketing" element={<BusinessPage tools={["marketing"]} />} />
          <Route path="/business" element={<BusinessRedirect />} />
          <Route path="/business/dashboard" element={<Navigate to="/money" replace />} />
          <Route path="/business/overview" element={<Navigate to="/money" replace />} />
          <Route path="/business/marketing-engine" element={<Navigate to="/marketing" replace />} />
          <Route path="/business/client-audit" element={<Navigate to="/audit" replace />} />
          <Route path="/business/follow-up" element={<Navigate to="/follow-up" replace />} />

          {/* System */}
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="/settings/import" element={<ImportPage />} />
          <Route path="/settings/debug" element={<DebugAppointmentPage />} />
          <Route path="/settings/demo" element={<DemoSessionPage />} />
          <Route path="/settings/audit" element={<SiteAuditPage />} />
          <Route path="/settings/workflows" element={<WorkflowDebuggerPage />} />

          <Route path="/appointments" element={<AllAppointmentsPage />} />

          {/* Legacy Redirects */}

          <Route path="/resources/worksheets" element={<Navigate to="/worksheets" replace />} />
          <Route path="/lab" element={<Navigate to="/identity" replace />} />
          <Route path="/lab/identity-shifting" element={<Navigate to="/identity?tool=shifting" replace />} />
          <Route path="/lab/identity-alignment" element={<Navigate to="/identity?tool=alignment" replace />} />
          <Route path="/lab/limiting-beliefs" element={<Navigate to="/identity?tool=limiting" replace />} />
          <Route path="/lab/fractals" element={<Navigate to="/identity?tool=fractals" replace />} />
        </Route>

        {/* Self Work - standalone, no MainLayout chrome */}
        <Route path="/self-work" element={practitionerOnly(<SelfWorkPage />)} />

        <Route path="*" element={<NotFound />} />
      </Routes>
    </Suspense>
  );
};

const App = () => (
  <QueryClientProvider client={queryClient}>
    <ThemeProvider attribute="class" defaultTheme="system" enableSystem>
      <TooltipProvider>
        <AuthProvider>
          <ModeProvider>
            <ThemeColorSync />
            <ConfirmHost />
            <Toaster />
            <Sonner position="top-center" mobileOffset={{ top: "calc(env(safe-area-inset-top, 0px) + 12px)" }} />

            <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
              <ScrollToTop />
              <AnalyticsTracker />
              <ErrorBoundary>
                <AppRoutes />
              </ErrorBoundary>
            </BrowserRouter>
          </ModeProvider>
        </AuthProvider>
      </TooltipProvider>
    </ThemeProvider>
  </QueryClientProvider>
);

export default App;
