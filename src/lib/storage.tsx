import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type {
  AppData,
  JournalEntry,
  Project,
  RoutineMetric,
  RoutineUnit,
  Settings,
} from "./types";
import { DEFAULT_SETTINGS, dedupeTrackingGoals, resolveRoutineUnit } from "./content";
import { dateKey } from "./date";
import { supabase } from "./supabase";
import { parseUserProfile } from "./userProfile";
import { normalizeCheckIns, syncLegacyMentalFields } from "./journalCheckIns";
import {
  deleteDailyLog,
  deleteProject as deleteProjectRow,
  insertProject,
  listDailyLogs,
  listProjects,
  requireUser,
  updateProject as updateProjectRow,
  upsertDailyLog,
} from "./dataScope";
import { AppSplash } from "../components/AppSplash";
import { bootSplashVisible, dismissBootSplash } from "./bootSplash";
import {
  buildCyllogSelfProjectPartial,
  hasCyllogSelfProject,
  selfProjectSeedKey,
} from "./cyllogProjectSeed";

const STORAGE_KEY_PREFIX = "cyllog.v2";
const DATA_VERSION = 2;

function settingsStorageKey(userId: string | null): string {
  return userId ? `${STORAGE_KEY_PREFIX}.${userId}` : `${STORAGE_KEY_PREFIX}.guest`;
}

function journalStorageKey(userId: string): string {
  return `${STORAGE_KEY_PREFIX}.${userId}.journal`;
}

function journalPendingSyncKey(userId: string): string {
  return `${STORAGE_KEY_PREFIX}.${userId}.journalPendingSync`;
}

function journalBackupSyncPrimedKey(userId: string): string {
  return `${STORAGE_KEY_PREFIX}.${userId}.journalBackupSyncPrimed`;
}

const EMPTY_DATA: AppData = {
  projects: [],
  journal: [],
  settings: DEFAULT_SETTINGS,
  version: DATA_VERSION,
};


function uid(): string {
  return crypto.randomUUID();
}

export function makeRoutine(label: string, value: number | null = null, unit?: RoutineUnit): RoutineMetric {
  return { id: uid(), label, value, unit: resolveRoutineUnit(label, unit) };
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

type NormalizeEntryOptions = {
  preserveRoutinePlaceholders?: boolean;
};

function dedupeRoutines(
  routines: RoutineMetric[],
  options: NormalizeEntryOptions = {}
): RoutineMetric[] {
  const seen = new Set<string>();
  const out: RoutineMetric[] = [];
  for (const r of routines) {
    const key = (r.label ?? "").trim().toLowerCase();
    if (!key || seen.has(key)) continue;
    if (!options.preserveRoutinePlaceholders && r.value == null) continue;
    seen.add(key);
    out.push({
      id: r.id ?? uid(),
      label: r.label.trim(),
      value: r.value ?? null,
      unit: resolveRoutineUnit(r.label, r.unit),
    });
  }
  return out;
}

function legacyRoutines(raw: Partial<JournalEntry>): RoutineMetric[] {
  const routines: RoutineMetric[] = [];
  if (raw.sports != null) routines.push(makeRoutine("Spor / hareket", raw.sports, "score"));
  if (raw.nutrition != null) routines.push(makeRoutine("Beslenme / diyet", raw.nutrition, "score"));
  if (raw.diction != null) routines.push(makeRoutine("Diksiyon / pratik", raw.diction, "score"));
  return routines;
}

function mergeLegacyRoutineValues(
  raw: Partial<JournalEntry>,
  routines: RoutineMetric[]
): RoutineMetric[] {
  const seen = new Set(routines.map((r) => r.label.trim().toLowerCase()));
  const merged = [...routines];
  for (const routine of legacyRoutines(raw)) {
    const key = routine.label.trim().toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    merged.push(routine);
  }
  return merged;
}

function normalizeSettings(raw: Partial<Settings> | undefined): Settings {
  const merged = { ...DEFAULT_SETTINGS, ...(raw ?? {}) };
  return {
    ...merged,
    trackingGoals: dedupeTrackingGoals(merged.trackingGoals ?? []),
  };
}

function normalizeEntry(
  raw: Partial<JournalEntry>,
  options: NormalizeEntryOptions = {}
): JournalEntry {
  const now = new Date().toISOString();
  const derivedRoutines =
    raw.routines && raw.routines.length
      ? mergeLegacyRoutineValues(raw, dedupeRoutines(raw.routines, options))
      : legacyRoutines(raw);

  return syncLegacyMentalFields({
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
    checkIns: normalizeCheckIns(raw),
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
  });
}

function normalizeDailyLogRow(row: Record<string, unknown>): JournalEntry {
  const metadata =
    row.metadata && typeof row.metadata === "object" && !Array.isArray(row.metadata)
      ? (row.metadata as Partial<JournalEntry>)
      : {};

  return normalizeEntry({
    sleepHours: numberOrNull(row.sleep_hours),
    sleepQuality: numberOrNull(row.sleep_score),
    sports: numberOrNull(row.sport_score),
    nutrition: numberOrNull(row.nutrition_score),
    tangibleOutput: booleanOrNull(row.concrete_output),
    comment: stringOrUndefined(row.mental_notes) ?? "",
    createdAt: stringOrUndefined(row.created_at),
    updatedAt: stringOrUndefined(row.updated_at),
    ...metadata,
    id: stringOrUndefined(row.id) ?? metadata.id,
    date: stringOrUndefined(row.date) ?? metadata.date,
  });
}

function numberOrNull(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim()) {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

function booleanOrNull(value: unknown): boolean | null {
  return typeof value === "boolean" ? value : null;
}

function stringOrUndefined(value: unknown): string | undefined {
  return typeof value === "string" ? value : undefined;
}

function journalEntryTime(entry: JournalEntry): number {
  const time = new Date(entry.updatedAt || entry.createdAt).getTime();
  return Number.isFinite(time) ? time : 0;
}

function journalEntryWeight(entry: JournalEntry): number {
  const checkIns = normalizeCheckIns(entry);
  const textWeight = [
    entry.bedtime,
    entry.wakeTime,
    entry.sleepNote,
    entry.wins,
    entry.comment,
    entry.nextDay,
    entry.gratitude,
  ].join("").trim().length;
  const numericWeight = [
    entry.sleepHours,
    entry.sleepQuality,
    entry.sports,
    entry.diction,
    entry.nutrition,
    entry.mood,
    entry.energy,
    entry.focus,
    checkIns.morning?.mood,
    checkIns.morning?.energy,
    checkIns.evening?.mood,
    checkIns.evening?.energy,
    checkIns.evening?.focus,
  ].filter((value) => value != null).length;
  const routineWeight = entry.routines.filter((routine) => routine.value != null).length;
  return textWeight + numericWeight * 20 + routineWeight * 20;
}

function shouldPreferJournalEntry(candidate: JournalEntry, current: JournalEntry): boolean {
  const candidateTime = journalEntryTime(candidate);
  const currentTime = journalEntryTime(current);
  if (candidateTime !== currentTime) return candidateTime > currentTime;
  return journalEntryWeight(candidate) >= journalEntryWeight(current);
}

function dedupeJournalByDate(entries: JournalEntry[]): JournalEntry[] {
  const byDate = new Map<string, JournalEntry>();
  for (const entry of entries) {
    const normalized = normalizeEntry(entry);
    const current = byDate.get(normalized.date);
    if (!current || shouldPreferJournalEntry(normalized, current)) {
      byDate.set(normalized.date, normalized);
    }
  }
  return [...byDate.values()].sort((a, b) => b.date.localeCompare(a.date));
}

function loadLocalJournal(userId: string): JournalEntry[] {
  try {
    const raw = localStorage.getItem(journalStorageKey(userId));
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    const list = Array.isArray(parsed)
      ? parsed
      : parsed && typeof parsed === "object" && Array.isArray((parsed as Partial<AppData>).journal)
        ? (parsed as Partial<AppData>).journal
        : [];
    return dedupeJournalByDate(list.map((entry) => normalizeEntry(entry as Partial<JournalEntry>)));
  } catch {
    return [];
  }
}

function saveLocalJournal(userId: string, journal: JournalEntry[]) {
  try {
    localStorage.setItem(journalStorageKey(userId), JSON.stringify(dedupeJournalByDate(journal)));
  } catch {
    /* ignore */
  }
}

function loadPendingJournalSyncDates(userId: string): Set<string> {
  try {
    const raw = localStorage.getItem(journalPendingSyncKey(userId));
    if (!raw) return new Set();
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return new Set();
    return new Set(parsed.filter((date): date is string => typeof date === "string" && date.length > 0));
  } catch {
    return new Set();
  }
}

function savePendingJournalSyncDates(userId: string, dates: Set<string>) {
  try {
    const list = [...dates].sort((a, b) => b.localeCompare(a));
    if (list.length) {
      localStorage.setItem(journalPendingSyncKey(userId), JSON.stringify(list));
    } else {
      localStorage.removeItem(journalPendingSyncKey(userId));
    }
  } catch {
    /* ignore */
  }
}

function markJournalPendingSync(userId: string, date: string) {
  const pending = loadPendingJournalSyncDates(userId);
  pending.add(date);
  savePendingJournalSyncDates(userId, pending);
}

function clearJournalPendingSync(userId: string, date: string) {
  const pending = loadPendingJournalSyncDates(userId);
  if (!pending.delete(date)) return;
  savePendingJournalSyncDates(userId, pending);
}

function primeJournalBackupSync(userId: string, localJournal: JournalEntry[]) {
  try {
    if (localStorage.getItem(journalBackupSyncPrimedKey(userId)) === "1") return;
    const pending = loadPendingJournalSyncDates(userId);
    for (const entry of localJournal) pending.add(entry.date);
    savePendingJournalSyncDates(userId, pending);
    localStorage.setItem(journalBackupSyncPrimedKey(userId), "1");
  } catch {
    /* ignore */
  }
}

function dailyLogPayload(entry: JournalEntry): Record<string, unknown> {
  return {
    id: entry.id,
    date: entry.date,
    sleep_hours: entry.sleepHours ?? null,
    sleep_score: entry.sleepQuality ?? null,
    sport_score: entry.sports ?? null,
    nutrition_score: entry.nutrition ?? null,
    concrete_output: entry.tangibleOutput ?? false,
    mental_notes: entry.comment || "",
    metadata: entry,
  };
}

async function persistJournalEntryToCloud(userId: string, entry: JournalEntry): Promise<boolean> {
  const result = await upsertDailyLog(userId, dailyLogPayload(entry));
  if (result.error) {
    console.error("daily_log upsert failed:", result.error);
    return false;
  }
  clearJournalPendingSync(userId, entry.date);
  return true;
}

async function syncJournalBackupToCloud(userId: string, journal: JournalEntry[]) {
  const pendingDates = loadPendingJournalSyncDates(userId);
  if (!pendingDates.size) return;
  const entries = journal.filter((entry) => pendingDates.has(entry.date));

  for (const entry of entries) {
    const ok = await persistJournalEntryToCloud(userId, entry);
    if (!ok) markJournalPendingSync(userId, entry.date);
  }
}

export function newProject(partial?: Partial<Project>): Project {
  return normalizeProject(partial ?? {});
}

function carryForwardRoutinePlaceholders(previousEntry?: JournalEntry): RoutineMetric[] {
  const seen = new Set<string>();
  const routines: RoutineMetric[] = [];
  const previousRoutines = previousEntry
    ? mergeLegacyRoutineValues(previousEntry, dedupeRoutines(previousEntry.routines ?? []))
    : [];

  for (const routine of previousRoutines) {
    if (routine.value == null) continue;
    const key = routine.label.trim().toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    routines.push(makeRoutine(routine.label, null, routine.unit));
  }

  return routines;
}

export function newEntry(date: string, previousEntry?: JournalEntry): JournalEntry {
  return normalizeEntry(
    { date, routines: carryForwardRoutinePlaceholders(previousEntry) },
    { preserveRoutinePlaceholders: true }
  );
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
  updateSettings: (patch: Partial<Settings> | ((prev: Settings) => Partial<Settings>)) => void;
  exportData: () => string;
  importData: (json: string) => boolean;
  seedDemo: () => void;
  resetAll: () => void;
}

const DataContext = createContext<DataContextValue | null>(null);

export function DataProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<AppData>(EMPTY_DATA);
  const [loaded, setLoaded] = useState(false);
  const [activeUserId, setActiveUserId] = useState<string | null>(null);
  const activeUserIdRef = useRef<string | null>(null);
  const loadedRef = useRef(false);
  const inflightKeyRef = useRef<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function loadForUser(userId: string | null) {
      if (cancelled) return;

      // Tab focus / token refresh must not blank the UI and re-flash splash.
      if (userId && userId === activeUserIdRef.current && loadedRef.current) {
        return;
      }

      const inflightKey = userId ?? "__signed_out__";
      if (inflightKeyRef.current === inflightKey) return;
      inflightKeyRef.current = inflightKey;

      try {
        if (!userId) {
          activeUserIdRef.current = null;
          loadedRef.current = true;
          setActiveUserId(null);
          setData({ projects: [], journal: [], settings: DEFAULT_SETTINGS, version: DATA_VERSION });
          setLoaded(true);
          return;
        }

        setLoaded(false);
        loadedRef.current = false;
        setActiveUserId(userId);

        let projects: Project[] = [];
        let journal: JournalEntry[] = [];

        const [projRes, logRes] = await Promise.all([
          listProjects(userId).order("created_at", { ascending: false }),
          listDailyLogs(userId).order("date", { ascending: false }),
        ]);

        if (projRes.error) {
          console.error("projects load failed:", projRes.error.message);
        } else {
          projects = (projRes.data || []).map((row) => normalizeProject(row.metadata || {}));
        }

        if (logRes.error) {
          console.error("daily_logs load failed:", logRes.error.message);
        } else {
          journal = dedupeJournalByDate(
            (logRes.data || []).map((row) => normalizeDailyLogRow(row as Record<string, unknown>))
          );
        }

        const localJournal = loadLocalJournal(userId);
        if (localJournal.length) primeJournalBackupSync(userId, localJournal);
        journal = dedupeJournalByDate([...journal, ...localJournal]);

        let settings = DEFAULT_SETTINGS;
        try {
          const raw = localStorage.getItem(settingsStorageKey(userId));
          if (raw) {
            const parsed = JSON.parse(raw) as Partial<AppData>;
            if (parsed.settings) settings = normalizeSettings(parsed.settings);
          }
        } catch {
          /* ignore */
        }

        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (user?.id === userId && !settings.name.trim()) {
          const parsed = parseUserProfile(user);
          if (parsed.fullName) settings = { ...settings, name: parsed.fullName };
          if (parsed.avatarUrl) settings = { ...settings, avatarUrl: parsed.avatarUrl };
        }

        if (!cancelled) {
          activeUserIdRef.current = userId;
          loadedRef.current = true;

          let nextProjects = projects;
          const seedKey = selfProjectSeedKey(userId);
          const alreadySeeded = localStorage.getItem(seedKey) === "1";
          if (!hasCyllogSelfProject(projects) && !alreadySeeded) {
            const selfProject = newProject(buildCyllogSelfProjectPartial());
            nextProjects = [selfProject, ...projects];
            localStorage.setItem(seedKey, "1");
            void (async () => {
              try {
                await insertProject(userId, {
                  id: selfProject.id,
                  title: selfProject.title,
                  purpose: selfProject.pitch,
                  budget: selfProject.budget || 0,
                  tech_architecture: selfProject.sectionData?.tech || "",
                  metadata: selfProject,
                });
              } catch (e) {
                console.error("cyllog self-project insert failed:", e);
                localStorage.removeItem(seedKey);
              }
            })();
          }

          saveLocalJournal(userId, journal);
          void syncJournalBackupToCloud(userId, journal);
          setData({ projects: nextProjects, journal, settings, version: DATA_VERSION });
          setLoaded(true);
        }
      } finally {
        if (inflightKeyRef.current === inflightKey) inflightKeyRef.current = null;
      }
    }

    void supabase.auth.getUser().then(({ data: { user } }) => loadForUser(user?.id ?? null));

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      // TOKEN_REFRESHED fires when returning to a backgrounded tab — never full-reload.
      if (event === "TOKEN_REFRESHED") return;
      void loadForUser(session?.user?.id ?? null);
    });

    return () => {
      cancelled = true;
      subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (loaded && activeUserId) {
      try {
        localStorage.setItem(
          settingsStorageKey(activeUserId),
          JSON.stringify({ settings: data.settings })
        );
      } catch {
        /* ignore */
      }
    }
  }, [data.settings, loaded, activeUserId]);

  useEffect(() => {
    document.documentElement.classList.toggle("light", data.settings.theme === "light");
    document.documentElement.classList.toggle("dark", data.settings.theme !== "light");
  }, [data.settings.theme]);

  const addProject = useCallback((partial?: Partial<Project>) => {
    const p = newProject(partial);
    setData((d) => ({ ...d, projects: [p, ...d.projects] }));

    void (async () => {
      try {
        const user = await requireUser();
        await insertProject(user.id, {
          id: p.id,
          title: p.title,
          purpose: p.pitch,
          budget: p.budget || 0,
          tech_architecture: p.sectionData?.tech || "",
          metadata: p,
        });
      } catch (e) {
        console.error("project insert failed:", e);
      }
    })();

    return p;
  }, []);

  const updateProject = useCallback((id: string, patch: Partial<Project>) => {
    setData((d) => {
      const updated = d.projects.map((p) => {
        if (p.id === id) {
          const newP = normalizeProject({ ...p, ...patch, updatedAt: new Date().toISOString() });
          
          void (async () => {
            try {
              const user = await requireUser();
              await updateProjectRow(user.id, id, {
                  title: newP.title,
                  purpose: newP.pitch,
                  budget: newP.budget || 0,
                  tech_architecture: newP.sectionData?.tech || "",
                  metadata: newP,
                });
            } catch (e) {
              console.error("project update failed:", e);
            }
          })();
          
          return newP;
        }
        return p;
      });
      return { ...d, projects: updated };
    });
  }, []);

  const deleteProject = useCallback((id: string) => {
    setData((d) => ({ ...d, projects: d.projects.filter((p) => p.id !== id) }));
    void (async () => {
      try {
        const user = await requireUser();
        await deleteProjectRow(user.id, id);
      } catch (e) {
        console.error("project delete failed:", e);
      }
    })();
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
      
      void (async () => {
        try {
          const user = await requireUser();
          if (!copy) return;
          await insertProject(user.id, {
            id: copy.id,
            title: copy.title,
            purpose: copy.pitch,
            budget: copy.budget || 0,
            tech_architecture: copy.sectionData?.tech || "",
            metadata: copy,
          });
        } catch (e) {
          console.error("project duplicate failed:", e);
        }
      })();

      return { ...d, projects: [copy, ...d.projects] };
    });
    return copy;
  }, []);

  const getProject = useCallback(
    (id: string) => data.projects.find((p) => p.id === id),
    [data.projects]
  );

  const upsertEntry = useCallback((entry: JournalEntry) => {
    const backupUserId = activeUserIdRef.current;
    setData((d) => {
      const existing = d.journal.find((e) => e.id === entry.id || e.date === entry.date);
      const stamped = normalizeEntry({
        ...existing,
        ...entry,
        id: existing?.id ?? entry.id,
        createdAt: existing?.createdAt ?? entry.createdAt,
        updatedAt: new Date().toISOString(),
      });
      const journal = dedupeJournalByDate([
        stamped,
        ...d.journal.filter((e) => e.id !== stamped.id && e.date !== stamped.date),
      ]);

      if (backupUserId) {
        saveLocalJournal(backupUserId, journal);
        markJournalPendingSync(backupUserId, stamped.date);
      }
        
      void (async () => {
        try {
          const user = await requireUser();
          const ok = await persistJournalEntryToCloud(user.id, stamped);
          if (!ok) markJournalPendingSync(user.id, stamped.date);
        } catch (e) {
          console.error("daily_log upsert failed:", e);
          if (backupUserId) markJournalPendingSync(backupUserId, stamped.date);
        }
      })();

      return { ...d, journal };
    });
  }, []);

  const deleteEntry = useCallback((id: string) => {
    const backupUserId = activeUserIdRef.current;
    setData((d) => {
      const journal = d.journal.filter((e) => e.id !== id);
      if (backupUserId) saveLocalJournal(backupUserId, journal);
      return { ...d, journal };
    });
    void (async () => {
      try {
        const user = await requireUser();
        await deleteDailyLog(user.id, id);
      } catch (e) {
        console.error("daily_log delete failed:", e);
      }
    })();
  }, []);

  const getEntryByDate = useCallback(
    (date: string) => data.journal.find((e) => e.date === date),
    [data.journal]
  );

  const updateSettings = useCallback((patch: Partial<Settings> | ((prev: Settings) => Partial<Settings>)) => {
    setData((d) => {
      const resolved = typeof patch === "function" ? patch(d.settings) : patch;
      const next = { ...d.settings, ...resolved };
      if (resolved.trackingGoals) {
        next.trackingGoals = dedupeTrackingGoals(resolved.trackingGoals);
      }
      return { ...d, settings: next };
    });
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

  // Prefer the HTML boot splash; only mount React splash if boot was already dismissed.
  useEffect(() => {
    if (loaded) dismissBootSplash();
  }, [loaded]);

  if (!loaded) {
    if (bootSplashVisible()) return null;
    return <AppSplash />;
  }

  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
}

export function useData(): DataContextValue {
  const ctx = useContext(DataContext);
  if (!ctx) throw new Error("useData must be used within DataProvider");
  return ctx;
}
