import { useCallback, useEffect, useState } from "react";
import { supabase } from "./lib/supabase";
import { Auth } from "./components/Auth";
import { PasswordRecovery } from "./components/PasswordRecovery";
import { isRecoveryCallback } from "./lib/authAccounts";
import { addDaysKey } from "./lib/date";
import { nextPersonalRoutineGoal } from "./lib/content";
import { backfillRoutineGoalLabels, translateRoutineLabels } from "./lib/routineLabels";
import { DataProvider, newEntry, useData } from "./lib/storage";
import type { AppLanguage, JournalEntry, Project, ProjectCreateMeta, RoutineUnit, View } from "./lib/types";
import { Sidebar, MobileNav, type NavState } from "./components/Sidebar";
import { Topbar } from "./components/Topbar";
import { JournalEditor } from "./components/JournalEditor";
import { ShareModal } from "./components/ShareModal";
import { NewProjectWizard } from "./components/NewProjectWizard";
import { Dashboard } from "./pages/Dashboard";
import { Projects } from "./pages/Projects";
import { ProjectDetail } from "./pages/ProjectDetail";
import { Journal } from "./pages/Journal";
import { Analytics } from "./pages/Analytics";
import { Settings } from "./pages/Settings";
import { Profile } from "./pages/Profile";
import { I18nProvider, useI18n } from "./lib/i18n/I18nContext";
import { cn } from "./utils/cn";
import { CylleneTechLogo } from "./components/CylleneTechLogo";
import { BrandSignature } from "./components/AppSplash";
import { InstallAppHint } from "./components/InstallAppHint";
import { debugLog } from "./lib/debugLog";
import { dismissBootSplash } from "./lib/bootSplash";

function Shell() {
  const { settings, updateSettings, addProject, updateProject, getProject, getEntryByDate, upsertEntry, deleteEntry } = useData();
  const { t, language, setLanguage } = useI18n();

  useEffect(() => {
    if (settings.language && settings.language !== language) {
      setLanguage(settings.language);
    }
  }, [settings.language, language, setLanguage]);

  const [nav, setNav] = useState<NavState>(() => {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      const view = (params.get("view") as View) || "dashboard";
      const projectId = params.get("projectId") || undefined;
      const date = params.get("date") || undefined;
      
      // Update initial history state if empty
      window.history.replaceState({ nav: { view, projectId, date } }, "", window.location.href);
      return { view, projectId, date };
    }
    return { view: "dashboard" };
  });

  const [editor, setEditor] = useState<{ open: boolean; entry: JournalEntry | null }>({ open: false, entry: null });
  const [share, setShare] = useState<{ open: boolean; project: Project | null }>({ open: false, project: null });
  const [wizardOpen, setWizardOpen] = useState(false);

  // Sync back/forward buttons
  useEffect(() => {
    const handlePopState = (e: PopStateEvent) => {
      if (e.state && e.state.nav) {
        setNav(e.state.nav);
      } else {
        const params = new URLSearchParams(window.location.search);
        setNav({
          view: (params.get("view") as View) || "dashboard",
          projectId: params.get("projectId") || undefined,
          date: params.get("date") || undefined,
        });
      }
    };
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  const navigate = useCallback((view: View, opts?: { projectId?: string; date?: string }) => {
    const newNav = { view, projectId: opts?.projectId, date: opts?.date };
    setNav(newNav);
    window.scrollTo({ top: 0 });

    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      url.searchParams.set("view", view);
      if (opts?.projectId) url.searchParams.set("projectId", opts.projectId);
      else url.searchParams.delete("projectId");
      if (opts?.date) url.searchParams.set("date", opts.date);
      else url.searchParams.delete("date");

      window.history.pushState({ nav: newNav }, "", url.toString());
    }
  }, []);

  const openEntry = useCallback((date: string) => {
    const existing = getEntryByDate(date);
    const previous = getEntryByDate(addDaysKey(date, -1));
    setEditor({ open: true, entry: existing ?? newEntry(date, previous) });
  }, [getEntryByDate]);

  const startProject = useCallback(() => {
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    // #region agent log
    debugLog({
      location: "App.tsx",
      message: "startProject",
      hypothesisId: "H6",
      data: { innerWidth: window.innerWidth },
    });
    // #endregion
    setWizardOpen(true);
  }, []);

  const createProject = useCallback(async (
    partial: Partial<Project>,
    meta?: ProjectCreateMeta
  ) => {
    const p = addProject(partial);

    if (meta?.voiceRecording && meta.voiceRecording.size > 0) {
      const { buildVoiceAttachment } = await import("./lib/speech");
      const attachment = await buildVoiceAttachment(
        p.id,
        meta.voiceRecording,
        meta.voiceTranscript ?? ""
      );
      updateProject(p.id, { attachments: [...p.attachments, attachment] });
    }

    setWizardOpen(false);
    navigate("project", { projectId: p.id });
  }, [addProject, updateProject, navigate]);

  const openProject = useCallback((id: string) => navigate("project", { projectId: id }), [navigate]);

  const toggleTheme = useCallback(
    () => updateSettings({ theme: settings.theme === "dark" ? "light" : "dark" }),
    [settings.theme, updateSettings]
  );

  const openShare = useCallback((id: string) => setShare({ open: true, project: getProject(id) ?? null }), [getProject]);

  const openAccount = useCallback(() => {
    navigate("settings");
    window.setTimeout(() => {
      const url = new URL(window.location.href);
      url.searchParams.set("security", "1");
      window.history.replaceState(window.history.state, "", url.toString());
      document.getElementById("account-security")?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 80);
  }, [navigate]);

  const persistRoutine = useCallback(
    async (label: string, unit?: RoutineUnit) => {
      const labels = await translateRoutineLabels(settings, label, language);
      updateSettings((prev) => {
        const goal = nextPersonalRoutineGoal(prev, label, unit, labels);
        if (!goal) return {};
        return { trackingGoals: [...prev.trackingGoals, goal] };
      });
    },
    [settings, language, updateSettings]
  );

  const backfillRoutines = useCallback(() => {
    void (async () => {
      const next = await backfillRoutineGoalLabels(settings, language);
      if (next) updateSettings({ trackingGoals: next });
    })();
  }, [settings, language, updateSettings]);

  const titles: Record<View, string> = {
    dashboard: t("nav.home"),
    projects: t("nav.projects"),
    project: nav.projectId ? getProject(nav.projectId)?.title || t("nav.projects") : t("nav.projects"),
    journal: t("nav.journal"),
    analytics: t("nav.analytics"),
    settings: t("nav.settings"),
    profile: t("nav.profile"),
  };

  const isProjectView = nav.view === "project";

  return (
    <div className="relative z-10 flex min-h-dvh">
      {!isProjectView && <Sidebar nav={nav} onNavigate={(v) => navigate(v)} />}

      <div className={cn("flex min-w-0 flex-1 flex-col", isProjectView ? "w-full" : "")}>
        <main className={cn("flex-1 px-4 pb-24 pt-2 sm:px-6 lg:pb-10", isProjectView ? "w-full max-w-none p-0" : "mx-auto w-full max-w-6xl")}>
          {!isProjectView && (
            <Topbar
              title={titles[nav.view]}
              theme={settings.theme}
              language={language}
              userName={settings.name}
              avatarUrl={settings.avatarUrl}
              onToggleTheme={toggleTheme}
              onLanguageChange={(lang: AppLanguage) => {
                setLanguage(lang);
                updateSettings({ language: lang });
              }}
              onHome={() => navigate("dashboard")}
              onProfile={() => navigate("profile")}
              onSettings={() => navigate("settings")}
              onAccount={openAccount}
              onSignOut={() => void supabase.auth.signOut()}
            />
          )}

          <div className="animate-rise" key={nav.view + (nav.projectId ?? "")}>
            {nav.view === "dashboard" && (
              <Dashboard onOpenProject={openProject} onNewProject={startProject} onOpenEntry={openEntry} onNavigate={(v) => navigate(v)} />
            )}
            {nav.view === "projects" && (
              <Projects
                onOpenProject={openProject}
                onNewProject={startProject}
              />
            )}
            {nav.view === "project" && nav.projectId && (
              <ProjectDetail projectId={nav.projectId} onBack={() => navigate("projects")} onShare={() => openShare(nav.projectId!)} />
            )}
            {nav.view === "journal" && <Journal onOpenEntry={openEntry} />}
            {nav.view === "analytics" && <Analytics />}
            {nav.view === "settings" && <Settings />}
            {nav.view === "profile" && <Profile onOpenAccount={openAccount} />}
          </div>

          {!isProjectView && (
            <div className="mt-6 lg:hidden">
              <InstallAppHint />
            </div>
          )}

          {!isProjectView && (
            <div className="mt-8 flex flex-col items-center gap-4 pb-8 text-center lg:hidden">
              <BrandSignature />
              <a
                href="https://cyllentech.com"
                target="_blank"
                rel="noopener noreferrer"
                className="w-36 opacity-90 transition-opacity hover:opacity-100"
              >
                <CylleneTechLogo />
              </a>
              <FooterCredits />
            </div>
          )}
        </main>
      </div>

      {!isProjectView && <MobileNav nav={nav} onNavigate={(v) => navigate(v)} />}

      <JournalEditor
        open={editor.open}
        entry={editor.entry}
        settings={settings}
        onClose={() => setEditor((e) => ({ ...e, open: false }))}
        onSave={(entry) => upsertEntry(entry)}
        onDelete={(id) => deleteEntry(id)}
        onPersistRoutine={persistRoutine}
        onBackfillRoutineLabels={backfillRoutines}
      />

      <ShareModal open={share.open} project={share.project} onClose={() => setShare((s) => ({ ...s, open: false }))} />

      <NewProjectWizard
        open={wizardOpen}
        onClose={() => setWizardOpen(false)}
        settings={settings}
        onCreate={createProject}
      />

    </div>
  );
}

function FooterCredits() {
  const { t } = useI18n();
  return (
    <div className="text-[10px] leading-tight text-faint">
      <p>{t("footer.rights")}</p>
      <p>
        <a
          href="https://cyllentech.com"
          target="_blank"
          rel="noopener noreferrer"
          className="transition-colors hover:text-ink"
        >
          {t("footer.productOf", { brand: "Cyllene Tech" })}
        </a>
      </p>
    </div>
  );
}

function getToday(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function appPathname(): string {
  const path = window.location.pathname.replace(/\/+$/, "");
  return path || "/";
}

function readStoredLanguage(): AppLanguage {
  try {
    const stored = localStorage.getItem("cyllog.language");
    if (stored === "en" || stored === "ku" || stored === "tr") return stored;
  } catch {
    /* ignore */
  }
  return "tr";
}

export default function App() {
  const [session, setSession] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [pathname, setPathname] = useState(appPathname);
  const [passwordRecovery, setPasswordRecovery] = useState(isRecoveryCallback);
  const [uiLang, setUiLang] = useState<AppLanguage>(readStoredLanguage);

  const setLanguage = useCallback((lang: AppLanguage) => {
    setUiLang(lang);
    try {
      localStorage.setItem("cyllog.language", lang);
    } catch {
      /* ignore */
    }
  }, []);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setLoading(false);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      // Avoid session object churn on tab focus (TOKEN_REFRESHED).
      if (event === "TOKEN_REFRESHED") return;
      setSession(session);
      if (event === "PASSWORD_RECOVERY") setPasswordRecovery(true);
    });

    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    const syncPath = () => setPathname(appPathname());
    window.addEventListener("popstate", syncPath);
    return () => window.removeEventListener("popstate", syncPath);
  }, []);

  useEffect(() => {
    if (loading) return;

    if (pathname === "/open") {
      // Client-side only — full reload was flashing the bare PWA logo splash again.
      const next = session ? "/" : "/login";
      window.history.replaceState({}, "", next);
      setPathname(next);
      return;
    }

    if (session && pathname === "/login") {
      window.history.replaceState({}, "", "/");
      setPathname("/");
      return;
    }

    if (!session && pathname === "/") {
      window.history.replaceState({}, "", "/login");
      setPathname("/login");
    }
  }, [loading, session, pathname]);

  // Keep HTML boot splash until the first real screen is ready.
  useEffect(() => {
    if (loading) return;
    if (session && !passwordRecovery) return; // DataProvider dismisses after hydrate
    dismissBootSplash();
  }, [loading, session, passwordRecovery]);

  if (loading) {
    return null;
  }

  return (
    <I18nProvider language={uiLang} setLanguage={setLanguage}>
      {session && passwordRecovery ? (
        <PasswordRecovery
          onComplete={() => {
            setPasswordRecovery(false);
          }}
        />
      ) : !session ? (
        <div className="relative">
          <Auth
            onAuthSuccess={() => {
              window.history.replaceState({}, "", "/");
              setPathname("/");
            }}
          />
          {import.meta.env.DEV && (
            <button
              onClick={() => {
                setSession({ user: { id: "dev-bypass" } });
                window.history.replaceState({}, "", "/");
                setPathname("/");
              }}
              className="absolute bottom-4 right-4 rounded-md border border-line px-3 py-1 text-[11px] text-faint hover:text-ink"
            >
              Bypass Auth (Dev)
            </button>
          )}
        </div>
      ) : (
        <DataProvider key={session.user.id}>
          <Shell />
        </DataProvider>
      )}
    </I18nProvider>
  );
}
