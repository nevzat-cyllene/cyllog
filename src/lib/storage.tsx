import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type {
  AppData,
  JournalEntry,
  Project,
  RoutineMetric,
  Settings,
} from "./types";
import { DEFAULT_ROUTINES, DEFAULT_SETTINGS } from "./content";
import { dateKey } from "./date";
import { supabase } from "./supabase";

const STORAGE_KEY = "cyllog.v2";
const DATA_VERSION = 2;

const EMPTY_DATA: AppData = {
  projects: [],
  journal: [],
  settings: DEFAULT_SETTINGS,
  version: DATA_VERSION,
};


function uid(): string {
  return crypto.randomUUID();
}

export function makeRoutine(label: string, value: number | null = null): RoutineMetric {
  return { id: uid(), label, value };
}

function defaultRoutines(): RoutineMetric[] {
  return DEFAULT_ROUTINES.map((label) => makeRoutine(label, null));
}

function normalizeProject(raw: Partial<Project>): Project {
  const now = new Date().toISOString();
  return {
    id: raw.id ?? uid(),
    title: raw.title ?? "",
    pitch: raw.pitch ?? "",
    description: raw.description ?? "",
    type: raw.type ?? "other",
    status: raw.status ?? "idea",
    progress: raw.progress ?? 0,
    budget: raw.budget ?? null,
    spent: raw.spent ?? null,
    currency: raw.currency ?? "â‚º",
    deadline: raw.deadline ?? null,
    problem: raw.problem ?? "",
    solution: raw.solution ?? "",
    audience: raw.audience ?? "",
    revenueModel: raw.revenueModel ?? "",
    successMetric: raw.successMetric ?? "",
    assumptions: raw.assumptions ?? "",
    positioning: raw.positioning ?? "",
    notes: raw.notes ?? "",
    tags: raw.tags ?? [],
    milestones: raw.milestones ?? [],
    links: raw.links ?? [],
    attachments: raw.attachments ?? [],
    budgetItems: raw.budgetItems ?? [],
    sectionData: raw.sectionData ?? {},
    logo: raw.logo ?? "",
    tagline: raw.tagline ?? "",
    accent: raw.accent ?? "#60a5fa",
    createdAt: raw.createdAt ?? now,
    updatedAt: raw.updatedAt ?? now,
    archived: raw.archived ?? false,
  };
}

function normalizeEntry(raw: Partial<JournalEntry>): JournalEntry {
  const now = new Date().toISOString();
  const derivedRoutines =
    raw.routines && raw.routines.length
      ? raw.routines.map((r) => ({ id: r.id ?? uid(), label: r.label, value: r.value ?? null }))
      : [
          makeRoutine("Spor / hareket", raw.sports ?? null),
          makeRoutine("Beslenme / diyet", raw.nutrition ?? null),
          makeRoutine("Kitap okuma", null),
        ];

  return {
    id: raw.id ?? uid(),
    date: raw.date ?? dateKey(),
    bedtime: raw.bedtime ?? "",
    wakeTime: raw.wakeTime ?? "",
    sleepHours: raw.sleepHours ?? null,
    sleepQuality: raw.sleepQuality ?? null,
    sleepNote: raw.sleepNote ?? "",
    routines: derivedRoutines,
    sports: raw.sports ?? null,
    diction: raw.diction ?? null,
    nutrition: raw.nutrition ?? null,
    mood: raw.mood ?? null,
    energy: raw.energy ?? null,
    focus: raw.focus ?? null,
    tangibleOutput: raw.tangibleOutput ?? null,
    wins: raw.wins ?? "",
    comment: raw.comment ?? "",
    nextDay: raw.nextDay ?? "",
    gratitude: raw.gratitude ?? "",
    createdAt: raw.createdAt ?? now,
    updatedAt: raw.updatedAt ?? now,
  };
}

export function newProject(partial?: Partial<Project>): Project {
  return normalizeProject(partial ?? {});
}

export function newEntry(date: string, settings?: Settings): JournalEntry {
  const customRoutines = settings?.trackingGoals.map((g) => g.label) || [];
  const routines = [...new Set([...customRoutines, ...DEFAULT_ROUTINES])];

  return normalizeEntry({
    date,
    routines: routines.map((label) => makeRoutine(label, null)),
  });
}

interface DataContextValue {
  data: AppData;
  settings: Settings;
  projects: Project[];
  activeProjects: Project[];
  journal: JournalEntry[];
  addProject: (partial?: Partial<Project>) => Project;
  updateProject: (id: string, patch: Partial<Project>) => void;
  deleteProject: (id: string) => void;
  duplicateProject: (id: string) => Project | undefined;
  getProject: (id: string) => Project | undefined;
  upsertEntry: (entry: JournalEntry) => void;
  deleteEntry: (id: string) => void;
  getEntryByDate: (date: string) => JournalEntry | undefined;
  updateSettings: (patch: Partial<Settings>) => void;
  exportData: () => string;
  importData: (json: string) => boolean;
  seedDemo: () => void;
  resetAll: () => void;
}

const DataContext = createContext<DataContextValue | null>(null);

export function DataProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<AppData>(EMPTY_DATA);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    async function loadFromSupabase() {
      const { data: { user } } = await supabase.auth.getUser();

      let projects: Project[] = [];
      let journal: JournalEntry[] = [];

      if (user) {
        const [projRes, logRes] = await Promise.all([
          supabase.from('projects').select('*').order('created_at', { ascending: false }),
          supabase.from('daily_logs').select('*').order('date', { ascending: false })
        ]);

        projects = (projRes.data || []).map(row => normalizeProject(row.metadata || {}));
        journal = (logRes.data || []).map(row => normalizeEntry(row.metadata || {}));
      } else {
        try {
          const raw = localStorage.getItem(STORAGE_KEY);
          if (raw) {
            const parsed = JSON.parse(raw) as Partial<AppData>;
          if (parsed.projects) projects = parsed.projects.map(p => normalizeProject(p));
          if (parsed.journal) journal = parsed.journal.map(e => normalizeEntry(e));
        }
      } catch (e) {}
      }

      let settings = DEFAULT_SETTINGS;
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as Partial<AppData>;
          if (parsed.settings) settings = { ...DEFAULT_SETTINGS, ...parsed.settings };
        }
      } catch (e) {}

      if (user && !settings.name.trim()) {
        const firstName = String(user.user_metadata?.first_name ?? "");
        const lastName = String(user.user_metadata?.last_name ?? "");
        const fullName = [firstName, lastName].filter(Boolean).join(" ");
        if (fullName) settings = { ...settings, name: fullName };
      }

      setData({ projects, journal, settings, version: DATA_VERSION });
      setLoaded(true);
    }
    loadFromSupabase();
  }, []);

  useEffect(() => {
    if (loaded) {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify({ settings: data.settings }));
      } catch {}
    }
  }, [data.settings, loaded]);

  useEffect(() => {
    document.documentElement.classList.toggle("light", data.settings.theme === "light");
    document.documentElement.classList.toggle("dark", data.settings.theme !== "light");
  }, [data.settings.theme]);

  const addProject = useCallback((partial?: Partial<Project>) => {
    const p = newProject(partial);
    setData((d) => ({ ...d, projects: [p, ...d.projects] }));
    
    supabase.auth.getUser().then(({ data: { user } }) => {
      if (!user) return;
      supabase.from('projects').insert({
        id: p.id,
        user_id: user.id,
        title: p.title,
        purpose: p.pitch,
        budget: p.budget || 0,
        tech_architecture: p.sectionData?.tech || '',
        metadata: p
      }).then();
    });
    
    return p;
  }, []);

  const updateProject = useCallback((id: string, patch: Partial<Project>) => {
    setData((d) => {
      const updated = d.projects.map((p) => {
        if (p.id === id) {
          const newP = normalizeProject({ ...p, ...patch, updatedAt: new Date().toISOString() });
          
          supabase.auth.getUser().then(({ data: { user } }) => {
            if (!user) return;
            supabase.from('projects').update({
              title: newP.title,
              purpose: newP.pitch,
              budget: newP.budget || 0,
              tech_architecture: newP.sectionData?.tech || '',
              metadata: newP
            }).eq('id', id).then();
          });
          
          return newP;
        }
        return p;
      });
      return { ...d, projects: updated };
    });
  }, []);

  const deleteProject = useCallback((id: string) => {
    setData((d) => ({ ...d, projects: d.projects.filter((p) => p.id !== id) }));
    supabase.from('projects').delete().eq('id', id).then();
  }, []);

  const duplicateProject = useCallback((id: string) => {
    let copy: Project | undefined;
    setData((d) => {
      const src = d.projects.find((p) => p.id === id);
      if (!src) return d;
      copy = normalizeProject({
        ...src,
        id: uid(),
        title: src.title ? `${src.title} (kopya)` : "",
        milestones: src.milestones.map((m) => ({ ...m, id: uid() })),
        attachments: src.attachments.map((a) => ({ ...a, id: uid(), createdAt: new Date().toISOString() })),
        progress: 0,
        status: "idea",
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      });
      
      supabase.auth.getUser().then(({ data: { user } }) => {
        if (!user || !copy) return;
        supabase.from('projects').insert({
          id: copy.id,
          user_id: user.id,
          title: copy.title,
          purpose: copy.pitch,
          budget: copy.budget || 0,
          tech_architecture: copy.sectionData?.tech || '',
          metadata: copy
        }).then();
      });

      return { ...d, projects: [copy, ...d.projects] };
    });
    return copy;
  }, []);

  const getProject = useCallback(
    (id: string) => data.projects.find((p) => p.id === id),
    [data.projects]
  );

  const upsertEntry = useCallback((entry: JournalEntry) => {
    setData((d) => {
      const exists = d.journal.some((e) => e.id === entry.id);
      const stamped = normalizeEntry({ ...entry, updatedAt: new Date().toISOString() });
      const journal = exists
        ? d.journal.map((e) => (e.id === entry.id ? stamped : e))
        : [stamped, ...d.journal];
        
      supabase.auth.getUser().then(({ data: { user } }) => {
        if (!user) return;
        // Map mood text if needed, here we just save full metadata
        supabase.from('daily_logs').upsert({
          id: stamped.id,
          user_id: user.id,
          date: stamped.date,
          sleep_hours: stamped.sleepHours || null,
          sleep_score: stamped.sleepQuality || null,
          sport_score: stamped.sports || null,
          nutrition_score: stamped.nutrition || null,
          concrete_output: stamped.tangibleOutput || false,
          mental_notes: stamped.comment || '',
          metadata: stamped
        }).then();
      });

      return { ...d, journal };
    });
  }, []);

  const deleteEntry = useCallback((id: string) => {
    setData((d) => ({ ...d, journal: d.journal.filter((e) => e.id !== id) }));
    supabase.from('daily_logs').delete().eq('id', id).then();
  }, []);

  const getEntryByDate = useCallback(
    (date: string) => data.journal.find((e) => e.date === date),
    [data.journal]
  );

  const updateSettings = useCallback((patch: Partial<Settings>) => {
    setData((d) => ({ ...d, settings: { ...d.settings, ...patch } }));
  }, []);

  const exportData = useCallback(() => JSON.stringify(data, null, 2), [data]);

  const importData = useCallback((json: string) => {
    // Only imports to local state. Would need a bulk Supabase insert for full cloud import.
    return false;
  }, []);

  const seedDemo = useCallback(() => {
    // Disabled in Supabase mode
  }, []);

  const resetAll = useCallback(() => {
    // Disabled in Supabase mode
  }, []);

  const value = useMemo<DataContextValue>(
    () => ({
      data,
      settings: data.settings,
      projects: data.projects,
      activeProjects: data.projects.filter((p) => !p.archived),
      journal: data.journal,
      addProject,
      updateProject,
      deleteProject,
      duplicateProject,
      getProject,
      upsertEntry,
      deleteEntry,
      getEntryByDate,
      updateSettings,
      exportData,
      importData,
      seedDemo,
      resetAll,
    }),
    [
      data,
      addProject,
      updateProject,
      deleteProject,
      duplicateProject,
      getProject,
      upsertEntry,
      deleteEntry,
      getEntryByDate,
      updateSettings,
      exportData,
      importData,
      seedDemo,
      resetAll,
    ]
  );

  // Show nothing or a loader until data is fetched from Supabase
  if (!loaded) return null;

  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
}

export function useData(): DataContextValue {
  const ctx = useContext(DataContext);
  if (!ctx) throw new Error("useData must be used within DataProvider");
  return ctx;
}
