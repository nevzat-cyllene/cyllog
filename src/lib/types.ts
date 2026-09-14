export type View =
  | "dashboard"
  | "projects"
  | "project"
  | "journal"
  | "analytics"
  | "settings"
  | "profile";

export type AppLanguage = "tr" | "en" | "ku";

export type ProjectStatus =
  | "idea"
  | "planning"
  | "building"
  | "launched"
  | "paused";

export type ProjectType =
  | "saas"
  | "app"
  | "web"
  | "product"
  | "content"
  | "creator"
  | "writing"
  | "research"
  | "education"
  | "lesson"
  | "event"
  | "workshop"
  | "community"
  | "health"
  | "career"
  | "finance"
  | "home"
  | "travel"
  | "family"
  | "nonprofit"
  | "other";

export interface Milestone {
  id: string;
  title: string;
  done: boolean;
}

export interface ProjectLink {
  label: string;
  url: string;
}

export interface BudgetItem {
  id: string;
  label: string;
  amount: number;
  currency: string;
}

export type AttachmentKind = "note" | "image" | "document" | "video" | "link" | "audio";

export type ProjectCreateMeta = {
  voiceRecording?: Blob | null;
  voiceTranscript?: string;
};


export interface ProjectAttachment {
  id: string;
  kind: AttachmentKind;
  title: string;
  url: string;
  content: string;
  mimeType: string;
  sizeKb: number | null;
  createdAt: string;
  /** Supabase storage yolu — görüntüleme için imzalı URL üretilir */
  storagePath?: string;
}

export interface Project {
  id: string;
  title: string;
  pitch: string;
  description: string;
  type: ProjectType;
  status: ProjectStatus;
  progress: number;
  budget: number | null;
  spent: number | null;
  currency: string;
  deadline: string | null;
  problem: string;
  solution: string;
  audience: string;
  revenueModel: string;
  successMetric: string;
  assumptions: string;
  positioning: string;
  notes: string;
  tags: string[];
  milestones: Milestone[];
  links: ProjectLink[];
  attachments: ProjectAttachment[];
  budgetItems: BudgetItem[];
  sectionData: Record<string, string>;
  logo: string;
  tagline: string;
  accent: string;
  createdAt: string;
  updatedAt: string;
  archived: boolean;
}

export type RoutineUnit = "score" | "minutes" | "wpm";

export interface RoutineMetric {
  id: string;
  label: string;
  value: number | null;
  unit?: RoutineUnit;
}

export interface CheckInMetrics {
  mood: number | null;
  energy: number | null;
  /** Morning alertness, separate from last night's sleep quality. */
  alertness?: number | null;
  focus?: number | null;
  completedAt?: string | null;
}

export interface JournalCheckIns {
  morning?: CheckInMetrics;
  evening?: CheckInMetrics;
  midday?: CheckInMetrics;
}

export interface JournalEntry {
  id: string;
  date: string;
  bedtime: string;
  wakeTime: string;
  /** Legacy / derived hours mapped from quality so older analyses stay numeric. */
  sleepHours: number | null;
  /** Sleep quality 1–5: berbat → efsane. Older logs may still be 1–10. */
  sleepQuality: number | null;
  sleepNote: string;
  routines: RoutineMetric[];
  sports: number | null;
  diction: number | null;
  nutrition: number | null;
  /** @deprecated evening slot mirror — use checkIns.evening */
  mood: number | null;
  /** @deprecated evening slot mirror — use checkIns.evening */
  energy: number | null;
  /** @deprecated evening slot mirror — use checkIns.evening */
  focus: number | null;
  checkIns?: JournalCheckIns;
  tangibleOutput: boolean | null;
  wins: string;
  comment: string;
  nextDay: string;
  gratitude: string;
  createdAt: string;
  updatedAt: string;
}

export type GoalCadence = "day" | "week" | "month";
export type GoalMode = "increase" | "reduce" | "maintain";

export interface TrackingGoal {
  id: string;
  label: string;
  target: string;
  cadence: GoalCadence;
  mode: GoalMode;
  unit?: RoutineUnit;
  /** Custom routine display names per UI language (built-ins use i18n keys). */
  labels?: Partial<Record<AppLanguage, string>>;
}

export type ExperimentTargetMetric = "morningEnergy" | "eveningMood" | "eveningFocus" | "dayDrift";

export type ExperimentTriggerId =
  | "morning_energy_mystery"
  | "day_collapse"
  | "focus_gap"
  | "unexplained_mood_swing";

export type ExperimentStatus = "suggested" | "active" | "completed" | "dismissed";

export interface ExperimentVerdict {
  r: number | null;
  n: number;
  summary: string;
  signal: boolean;
}

export interface TrackingExperiment {
  id: string;
  triggerId: ExperimentTriggerId;
  hypothesis: string;
  metricLabel: string;
  unit: RoutineUnit;
  targetMetric: ExperimentTargetMetric;
  status: ExperimentStatus;
  startedAt: string | null;
  durationDays: number;
  createdAt: string;
  dismissedAt?: string | null;
  source: "ai" | "rule";
  reason?: string;
  verdict?: ExperimentVerdict;
  /** Dil öneri üretildiğinde; UI dili değişince bekleyen öneriler yenilenir */
  language?: AppLanguage;
}

export type HealthSex = "male" | "female" | "unspecified";

export interface HealthProfile {
  heightCm: number | null;
  weightKg: number | null;
  birthYear: number | null;
  sex: HealthSex;
}

export type LabMarkerCode =
  | "b12"
  | "vitd"
  | "ferritin"
  | "iron"
  | "tsh"
  | "hgb"
  | "glucose"
  | "crp"
  | "alt"
  | "ast"
  | "ldl"
  | "hdl"
  | "triglycerides"
  | "wbc"
  | "platelets";

export interface LabValue {
  code: LabMarkerCode | string;
  name: string;
  value: number;
  unit: string;
  refLow: number | null;
  refHigh: number | null;
}

export interface LabReport {
  id: string;
  date: string;
  source: "pdf" | "manual";
  values: LabValue[];
  createdAt: string;
  /** Original upload file name when source is pdf */
  fileName?: string;
}

export type LabBand = "low" | "lowNormal" | "normal" | "highNormal" | "high";

export interface WeeklyReviewCache {
  weekKey: string;
  text: string;
  source: "grok" | "local" | "error";
  createdAt: string;
}

export interface Settings {
  name: string;
  avatarUrl?: string;
  theme: "dark" | "light";
  language?: AppLanguage;
  grokApiKey: string;
  grokModel: string;
  goals: {
    sleep: number;
    journalDaysPerWeek: number;
    moveDaysPerWeek: number;
  };
  trackingGoals: TrackingGoal[];
  experiments?: TrackingExperiment[];
  health?: HealthProfile;
  labReports?: LabReport[];
  /** Haftalık inceleme — hafta anahtarı değişince AI yeniden üretir */
  weeklyReview?: WeeklyReviewCache;
}

export interface AppData {
  projects: Project[];
  journal: JournalEntry[];
  settings: Settings;
  version: number;
}
