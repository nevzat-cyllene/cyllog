import { useEffect, useMemo, useRef, useState } from "react";
import {
  Bot,
  CalendarClock,
  Check,
  ChevronLeft,
  Coins,
  Copy,
  Download,
  Edit3,
  Eye,
  FileText,
  Image as ImageIcon,
  Layers,
  Mic,
  NotebookText,
  Paperclip,
  Plus,
  Share2,
  Tag as TagIcon,
  Trash2,
  UploadCloud,
  X,
} from "lucide-react";
import type { AttachmentKind, BudgetItem, Project, ProjectAttachment, ProjectType } from "../lib/types";
import { useData } from "../lib/storage";
import {
  CURRENCIES,
  STATUS_META,
  STATUS_ORDER,
} from "../lib/content";
import {
  getAttachmentAccessUrl,
  storagePathFromUrl,
  uploadProjectFile,
} from "../lib/supabase";
import { formatLong } from "../lib/date";
import { projectCoach, generateExecutionPlan } from "../lib/ai";
import { exportProject } from "../lib/exportDocument";
import { AIPanel } from "../components/AIPanel";
import { ProjectVoiceUpdateModal } from "../components/ProjectVoiceUpdateModal";
import {
  VoiceHighlightProvider,
  VoiceSectionDot,
  VoiceUpdateBanner,
  VoiceFieldWrap,
} from "../components/VoiceChangeHighlight";
import type { VoiceUpdateChange } from "../lib/voiceUpdateChanges";
import { sectionsWithChanges } from "../lib/voiceUpdateChanges";
import {
  Badge,
  Button,
  Card,
  Field,
  Input,
  Modal,
  ProgressBar,
  Select,
  Slider,
  Spinner,
} from "../components/ui";
import { cn } from "../utils/cn";
import { projectGuide } from "../lib/projectGuides";
import {
  executionFieldDefs,
  isExecutionPlanComplete,
  isExecutionPlanEmpty,
} from "../lib/projectExecutionPlan";
import { LogoMark } from "../components/Brand";
import { AutoGrowTextarea } from "../components/AutoGrowTextarea";
import { useI18n } from "../lib/i18n/I18nContext";
import type { MessageKey } from "../lib/i18n/messages";

const SECTION_I18N: Record<string, MessageKey> = {
  vision: "section.vision",
  segment: "section.segment",
  market: "section.market",
  competitors: "section.competitors",
  finance: "section.finance",
  marketing: "section.marketing",
  ops: "section.ops",
  metrics: "section.metrics",
  materials: "section.materials",
  media: "section.media",
  notes: "section.notes",
  execution: "section.execution",
  ai: "section.ai",
};

interface ProjectSectionItem {
  id: string;
  label: string;
  icon: typeof Bot;
  isCustom?: boolean;
}

type SectionId = string;

function insertExecutionSection(sections: ProjectSectionItem[]): ProjectSectionItem[] {
  const execution: ProjectSectionItem = {
    id: "execution",
    label: "Tasarım & uygulama planı",
    icon: Layers,
  };
  const opsIdx = sections.findIndex((s) => s.id === "ops");
  if (opsIdx === -1) return [...sections, execution];
  return [...sections.slice(0, opsIdx), execution, ...sections.slice(opsIdx)];
}

const MEDIA_SECTION: ProjectSectionItem = {
  id: "media",
  label: "Belge & döküman",
  icon: Paperclip,
};

/** Tüm proje tiplerinde belge / görsel / ses bölümü olsun. */
function ensureMediaSection(sections: ProjectSectionItem[]): ProjectSectionItem[] {
  const withLabel = sections.map((s) =>
    s.id === "media" ? { ...s, label: MEDIA_SECTION.label, icon: MEDIA_SECTION.icon } : s
  );
  if (withLabel.some((s) => s.id === "media")) return withLabel;
  const notesIdx = withLabel.findIndex((s) => s.id === "notes");
  if (notesIdx === -1) return [...withLabel, MEDIA_SECTION];
  return [...withLabel.slice(0, notesIdx), MEDIA_SECTION, ...withLabel.slice(notesIdx)];
}

function projectSections(type: ProjectType): ProjectSectionItem[] {
  let sections: ProjectSectionItem[] = [];
  if (["saas", "app"].includes(type)) {
    sections = [
      { id: "vision", label: "Proje amacı", icon: NotebookText },
      { id: "segment", label: "Segment & ürün", icon: Bot },
      { id: "market", label: "Pazar analizi", icon: FileText },
      { id: "competitors", label: "Rakip analizi", icon: Copy },
      { id: "finance", label: "Bütçe & finansman", icon: Coins },
      { id: "marketing", label: "Pazarlama & reklam", icon: Share2 },
      { id: "ops", label: "Yol haritası", icon: CalendarClock },
      { id: "metrics", label: "Metrikler", icon: Bot },
      { id: "notes", label: "Notlar", icon: FileText },
    ];
  } else if (type === "web") {
    sections = [
      { id: "vision", label: "Amaç", icon: NotebookText },
      { id: "segment", label: "Ziyaretçi & akış", icon: Bot },
      { id: "market", label: "Pazar / benzer siteler", icon: FileText },
      { id: "marketing", label: "CTA & tanıtım", icon: Share2 },
      { id: "finance", label: "Bütçe", icon: Coins },
      { id: "ops", label: "Sayfa planı", icon: CalendarClock },
      { id: "metrics", label: "Dönüşüm metrikleri", icon: Bot },
      { id: "media", label: "Ekler", icon: Paperclip },
      { id: "notes", label: "Notlar", icon: FileText },
    ];
  } else if (type === "writing") {
    sections = [
      { id: "vision", label: "Tez & amaç", icon: NotebookText },
      { id: "segment", label: "Okuyucu & yaklaşım", icon: Bot },
      { id: "market", label: "Alan / benzer eserler", icon: FileText },
      { id: "ops", label: "Bölüm planı & yazım", icon: CalendarClock },
      { id: "marketing", label: "Yayın & tanıtım", icon: Share2 },
      { id: "materials", label: "Kaynakça & araştırma", icon: Paperclip },
      { id: "metrics", label: "Yazım ritmi & hedefler", icon: Bot },
      { id: "media", label: "Ekler", icon: Paperclip },
      { id: "notes", label: "Notlar", icon: FileText },
    ];
  } else if (["creator", "content"].includes(type)) {
    sections = [
      { id: "vision", label: "İçerik amacı", icon: NotebookText },
      { id: "segment", label: "Kitle & format", icon: Bot },
      { id: "marketing", label: "Dağıtım kanalları", icon: Share2 },
      { id: "finance", label: "Gelir / sponsor", icon: Coins },
      { id: "ops", label: "İçerik takvimi", icon: CalendarClock },
      { id: "metrics", label: "Performans", icon: Bot },
      { id: "media", label: "Ekler", icon: Paperclip },
      { id: "notes", label: "Notlar", icon: FileText },
    ];
  } else if (["event", "workshop", "lesson", "education"].includes(type)) {
    sections = [
      { id: "vision", label: "Etkinlik amacı", icon: NotebookText },
      { id: "segment", label: "Katılımcı & akış", icon: Bot },
      { id: "ops", label: "Program planı", icon: CalendarClock },
      { id: "finance", label: "Bütçe / kaynak", icon: Coins },
      { id: "marketing", label: "Duyuru & katılım", icon: Share2 },
      { id: "materials", label: "Materyaller", icon: Paperclip },
      { id: "metrics", label: "Başarı ölçümü", icon: Bot },
      { id: "notes", label: "Notlar", icon: FileText },
    ];
  } else if (type === "travel") {
    sections = [
      { id: "vision", label: "Seyahat amacı", icon: NotebookText },
      { id: "segment", label: "Rota & katılımcı", icon: Bot },
      { id: "ops", label: "Günlük plan", icon: CalendarClock },
      { id: "finance", label: "Bütçe", icon: Coins },
      { id: "materials", label: "Rezervasyonlar", icon: Paperclip },
      { id: "metrics", label: "Kontrol listesi", icon: Bot },
      { id: "notes", label: "Notlar", icon: FileText },
    ];
  } else {
    sections = [
      { id: "vision", label: "Amaç & vizyon", icon: NotebookText },
      { id: "segment", label: "Bağlam", icon: Bot },
      { id: "finance", label: "Bütçe", icon: Coins },
      { id: "ops", label: "Yürütme", icon: CalendarClock },
      { id: "media", label: "Ekler", icon: Paperclip },
      { id: "notes", label: "Notlar", icon: FileText },
    ];
  }
  
  sections = insertExecutionSection(sections);
  sections = ensureMediaSection(sections);
  sections.push({ id: "ai", label: "Cyllog Analizi", icon: Bot });
  return sections;
}

function ProjectLogo({
  project,
  editMode,
  onChange,
  onUpload,
  uploadState,
}: {
  project: Project;
  editMode: boolean;
  onChange: (url: string) => void;
  onUpload: (file: File | null) => void;
  uploadState: { loading: boolean; msg: string; ok?: boolean };
}) {
  if (project.logo) {
    return (
      <div className="relative h-11 w-11 shrink-0 overflow-hidden rounded-xl border border-line bg-panel2">
        <img src={project.logo} alt="Proje logosu" className="h-full w-full object-cover" />
        {editMode && (
          <button
            onClick={() => onChange("")}
            className="absolute right-0 top-0 m-0.5 rounded-full bg-panel/90 p-0.5 text-faint shadow"
            title="Logoyu kaldır"
          >
            <X size={12} />
          </button>
        )}
      </div>
    );
  }
  if (editMode) {
    return (
      <label
        className="grid h-11 w-11 shrink-0 cursor-pointer place-items-center rounded-xl border border-dashed border-line bg-canvas2/45 text-faint transition-colors hover:border-accent/35 hover:text-ink"
        title="Logo yükle"
      >
        {uploadState.loading ? <UploadCloud size={16} /> : <ImageIcon size={16} />}
        <input
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => void onUpload(e.target.files?.[0] ?? null)}
        />
      </label>
    );
  }
  return (
    <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-line bg-panel2/55">
      <LogoMark compact />
    </div>
  );
}

export function ProjectDetail({
  projectId,
  onBack,
  onShare,
}: {
  projectId: string;
  onBack: () => void;
  onShare: () => void;
}) {
  const { getProject, updateProject, deleteProject, settings } = useData();
  const { t } = useI18n();
  const project = getProject(projectId);
  const editMode = true;
  const baseSections = useMemo(() => projectSections(project?.type ?? "other"), [project?.type]);
  const [activeSection, setActiveSection] = useState<SectionId>("vision");
  const [mobileReading, setMobileReading] = useState(false);
  const [isLg, setIsLg] = useState(
    () => typeof window !== "undefined" && window.matchMedia("(min-width: 1024px)").matches
  );
  const [exportOpen, setExportOpen] = useState(false);
  const [exportBusy, setExportBusy] = useState<"pdf" | "word" | null>(null);
  const exportRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const sidebarHoverTimer = useRef<number | null>(null);
  const [newMilestone, setNewMilestone] = useState("");
  const [newProcessTask, setNewProcessTask] = useState("");
  const [newTag, setNewTag] = useState("");
  const [newSectionName, setNewSectionName] = useState("");
  const [uploadState, setUploadState] = useState<{ loading: boolean; msg: string; ok?: boolean }>({
    loading: false,
    msg: "",
  });
  const [logoUploadState, setLogoUploadState] = useState<{ loading: boolean; msg: string; ok?: boolean }>({
    loading: false,
    msg: "",
  });
  const [mediaDragOver, setMediaDragOver] = useState(false);
  const [newBudget, setNewBudget] = useState<{ label: string; amount: string; currency: string }>({
    label: "",
    amount: "",
    currency: "₺",
  });
  const [expandedBudgetId, setExpandedBudgetId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [projectDeleteOpen, setProjectDeleteOpen] = useState(false);
  const [voiceUpdateOpen, setVoiceUpdateOpen] = useState(false);
  const [voiceChanges, setVoiceChanges] = useState<VoiceUpdateChange[]>([]);
  const [seenVoiceChangeIds, setSeenVoiceChangeIds] = useState<Set<string>>(() => new Set());
  const [expandedVoiceChangeId, setExpandedVoiceChangeId] = useState<string | null>(null);
  const [editingSectionId, setEditingSectionId] = useState<string | null>(null);
  const [editingSectionName, setEditingSectionName] = useState("");
  const [newFieldName, setNewFieldName] = useState("");
  const [execPlanBusy, setExecPlanBusy] = useState(false);
  const autoPlanRef = useRef<string | null>(null);

  useEffect(() => {
    if (!project) return;
    // Kısmi plan (yalnızca özet vb.) de tamamlanır — tüm fazlar zorunlu
    if (isExecutionPlanComplete(project.sectionData)) return;
    const attemptKey = `${project.id}:complete-plan`;
    if (autoPlanRef.current === attemptKey) return;
    autoPlanRef.current = attemptKey;
    let cancelled = false;
    setExecPlanBusy(true);
    void generateExecutionPlan(settings, project)
      .then((patch) => {
        if (cancelled) {
          autoPlanRef.current = null;
          return;
        }
        if (!patch.sectionData) {
          autoPlanRef.current = null;
          return;
        }
        updateProject(project.id, {
          sectionData: { ...(project.sectionData ?? {}), ...patch.sectionData },
        });
      })
      .catch(() => {
        autoPlanRef.current = null;
      })
      .finally(() => {
        if (!cancelled) setExecPlanBusy(false);
      });
    return () => {
      cancelled = true;
    };
  }, [project, settings, updateProject]);

  const setConfirmFieldDelete = (info: { id: string; isCustom: boolean; label: string } | null) => {
    if (!info) return;
    if (info.isCustom) {
      setExtra("sectionCustomFields", sectionCustomFields.filter(x => x.id !== info.id) as any);
    } else {
      setExtra("hiddenFields", [...hiddenFields, info.id] as any);
    }
  };

  useEffect(() => {
    return () => {
      if (sidebarHoverTimer.current !== null) {
        window.clearTimeout(sidebarHoverTimer.current);
      }
    };
  }, []);

  useEffect(() => {
    const mq = window.matchMedia("(min-width: 1024px)");
    const sync = () => setIsLg(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  useEffect(() => {
    setMobileReading(false);
    setActiveSection("vision");
    setExportOpen(false);
    setVoiceChanges([]);
    setSeenVoiceChangeIds(new Set());
    setExpandedVoiceChangeId(null);
  }, [projectId]);

  useEffect(() => {
    if (!exportOpen) return;
    const close = (e: MouseEvent) => {
      if (exportRef.current && !exportRef.current.contains(e.target as Node)) {
        setExportOpen(false);
      }
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [exportOpen]);

  if (!project) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Card className="p-10 text-center">
          <p className="text-muted">{t("project.notFound")}</p>
          <Button className="mt-4" variant="soft" onClick={onBack}>
            {t("project.backToProjects")}
          </Button>
        </Card>
      </div>
    );
  }

  const p = project;
  const guide = projectGuide(p.type);
  const showSectionContent = isLg || mobileReading;

  const activeVoiceChanges = useMemo(
    () => voiceChanges.filter((c) => !seenVoiceChangeIds.has(c.id)),
    [voiceChanges, seenVoiceChangeIds]
  );
  const changedSectionIds = useMemo(
    () => sectionsWithChanges(voiceChanges, seenVoiceChangeIds),
    [voiceChanges, seenVoiceChangeIds]
  );

  const markVoiceChangeSeen = (id: string) => {
    setSeenVoiceChangeIds((prev) => new Set([...prev, id]));
    setExpandedVoiceChangeId((cur) => (cur === id ? null : cur));
  };

  const downloadProjectExport = async (format: "pdf" | "word") => {
    setExportBusy(format);
    try {
      await exportProject(p, format);
      setExportOpen(false);
    } finally {
      setExportBusy(null);
    }
  };
  const set = <K extends keyof typeof p>(k: K, v: (typeof p)[K]) =>
    updateProject(p.id, { [k]: v } as Partial<typeof p>);
  const getExtra = (key: string) => p.sectionData?.[key] ?? "";
  const setExtra = (key: string, value: string) =>
    set("sectionData", { ...(p.sectionData ?? {}), [key]: value });
  const doneM = p.milestones.filter((m) => m.done).length;

  const processTasks: { id: string; title: string; done: boolean }[] = Array.isArray(p.sectionData?.processTasks) ? (p.sectionData!.processTasks as any) : [];
  const hiddenSections: string[] = Array.isArray(p.sectionData?.hiddenSections) ? p.sectionData!.hiddenSections : [];
  const customSections: { id: string; label: string }[] = Array.isArray(p.sectionData?.customSections) ? p.sectionData!.customSections : [];
  const sectionCustomFields: { id: string; sectionId: string; label: string }[] = Array.isArray(p.sectionData?.sectionCustomFields) ? p.sectionData!.sectionCustomFields : [];
  const hiddenFields: string[] = Array.isArray(p.sectionData?.hiddenFields) ? p.sectionData!.hiddenFields : [];

  const addSectionCustomField = () => {
    const t = newFieldName.trim();
    if (!t) return;
    const id = `field_${Date.now()}`;
    setExtra("sectionCustomFields", [...sectionCustomFields, { id, sectionId: activeSection, label: t }] as any);
    setNewFieldName("");
  };
  
  const allSections = [
    ...baseSections.filter((s) => !hiddenSections.includes(s.id)).map((s) => ({
      ...s,
      label:
        getExtra(`section-name-${s.id}`) ||
        (SECTION_I18N[s.id] ? t(SECTION_I18N[s.id]!) : s.label),
    })),
    ...customSections.map((s) => ({ id: s.id, label: s.label, icon: FileText as any, isCustom: true })),
  ];

  const startRenameSection = (id: string, currentLabel: string) => {
    if (!editMode) setEditMode(true);
    setEditingSectionId(id);
    setEditingSectionName(currentLabel);
  };

  const saveSectionRename = (id: string, isCustom: boolean | undefined) => {
    const trimmed = editingSectionName.trim();
    if (trimmed) {
      if (isCustom) {
        setExtra("customSections", customSections.map(s => s.id === id ? { ...s, label: trimmed } : s) as any);
      } else {
        setExtra(`section-name-${id}`, trimmed);
      }
    }
    setEditingSectionId(null);
  };

  const clearSidebarHover = () => {
    if (sidebarHoverTimer.current !== null) {
      window.clearTimeout(sidebarHoverTimer.current);
      sidebarHoverTimer.current = null;
    }
  };

  const activateSection = (section: SectionId) => {
    clearSidebarHover();
    setActiveSection(section);
    const isMobile = window.matchMedia("(max-width: 1023px)").matches;
    if (isMobile) {
      setMobileReading(true);
      requestAnimationFrame(() => {
        window.scrollTo({ top: 0, behavior: "smooth" });
      });
    }
  };

  const jumpToVoiceChange = (change: VoiceUpdateChange) => {
    activateSection(change.sectionId);
    setExpandedVoiceChangeId(change.id);
    requestAnimationFrame(() => {
      contentRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  };

  const selectSectionTab = (section: SectionId) => {
    if (section === activeSection) return;
    clearSidebarHover();
    setActiveSection(section);
    requestAnimationFrame(() => {
      contentRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  };

  const showSectionList = () => {
    if (window.history.state?.cyllogProjectSection) {
      window.history.back();
      return;
    }
    setMobileReading(false);
    requestAnimationFrame(() => {
      window.scrollTo({ top: 0, behavior: "smooth" });
    });
  };

  /** Mobilde bölüm okurken geri → sidebar; listede geri → projeler. */
  const handleBack = () => {
    const isMobile = window.matchMedia("(max-width: 1023px)").matches;
    if (isMobile && mobileReading) {
      showSectionList();
      return;
    }
    onBack();
  };

  // Mobil bölüm görünümünde donanım/tarayıcı geri tuşu önce sidebar'a döner
  useEffect(() => {
    if (!mobileReading) return;
    if (!window.matchMedia("(max-width: 1023px)").matches) return;

    window.history.pushState({ cyllogProjectSection: true }, "");
    const onPopState = () => {
      setMobileReading(false);
      requestAnimationFrame(() => {
        window.scrollTo({ top: 0, behavior: "smooth" });
      });
    };
    window.addEventListener("popstate", onPopState);
    return () => {
      window.removeEventListener("popstate", onPopState);
    };
  }, [mobileReading]);

  const previewSection = (section: SectionId) => {
    if (editMode || section === activeSection) return;
    clearSidebarHover();
    sidebarHoverTimer.current = window.setTimeout(() => {
      setActiveSection(section);
      sidebarHoverTimer.current = null;
    }, 55);
  };

  const toggleSectionHide = (id: string) => {
    if (hiddenSections.includes(id)) {
      setExtra("hiddenSections", hiddenSections.filter((x) => x !== id) as any);
    } else {
      setExtra("hiddenSections", [...hiddenSections, id] as any);
      if (activeSection === id) setActiveSection("vision");
    }
  };

  const addCustomSection = () => {
    const t = newSectionName.trim();
    if (!t) return;
    const id = `custom_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`;
    setExtra("customSections", [...customSections, { id, label: t }] as any);
    setNewSectionName("");
    activateSection(id);
  };

  const removeCustomSection = (id: string) => {
    setExtra("customSections", customSections.filter((x) => x.id !== id) as any);
    if (activeSection === id) setActiveSection("vision");
  };

  const addMilestone = () => {
    const t = newMilestone.trim();
    if (!t) return;
    set("milestones", [...p.milestones, { id: cryptoId(), title: t, done: false }]);
    setNewMilestone("");
  };

  const addProcessTask = () => {
    const t = newProcessTask.trim();
    if (!t) return;
    setExtra("processTasks", [...processTasks, { id: cryptoId(), title: t, done: false }] as any);
    setNewProcessTask("");
  };

  const toggleProcessTask = (id: string) =>
    setExtra("processTasks", processTasks.map((x) => (x.id === id ? { ...x, done: !x.done } : x)) as any);

  const removeProcessTask = (id: string) =>
    setExtra("processTasks", processTasks.filter((x) => x.id !== id) as any);

  const addTag = () => {
    const t = newTag.trim().toLowerCase();
    if (!t || p.tags.includes(t)) return;
    set("tags", [...p.tags, t]);
    setNewTag("");
  };

  const addBudgetItem = () => {
    const label = newBudget.label.trim();
    const amount = Number(newBudget.amount);
    if (!label || Number.isNaN(amount) || amount <= 0) return;
    const items: BudgetItem[] = [
      ...(p.budgetItems ?? []),
      { id: cryptoId(), label, amount, currency: newBudget.currency },
    ];
    saveBudgetItems(items);
    setNewBudget({ label: "", amount: "", currency: newBudget.currency });
  };

  const removeBudgetItem = (id: string) => {
    saveBudgetItems((p.budgetItems ?? []).filter((b) => b.id !== id));
  };

  const updateBudgetItem = (id: string, patch: Partial<BudgetItem>) => {
    saveBudgetItems(
      (p.budgetItems ?? []).map((item) => (item.id === id ? { ...item, ...patch } : item))
    );
  };

  const saveBudgetItems = (items: BudgetItem[]) => {
    const totalInProjectCurrency = items
      .filter((item) => item.currency === p.currency)
      .reduce((total, item) => total + item.amount, 0);
    updateProject(p.id, {
      budgetItems: items,
      budget: totalInProjectCurrency || null,
    });
  };

  const attachmentKindForFile = (file: File): AttachmentKind => {
    const type = file.type || "";
    const name = file.name.toLowerCase();
    if (type.startsWith("image/") || /\.(png|jpe?g|gif|webp|svg|avif)$/i.test(name)) return "image";
    if (type.startsWith("audio/") || /\.(webm|mp3|wav|m4a|ogg)$/i.test(name)) return "audio";
    return "document";
  };

  const onLogoUpload = async (file: File | null) => {
    if (!file) return;
    setLogoUploadState({ loading: true, msg: "Yükleniyor…" });
    try {
      const uploaded = await uploadProjectFile(file, p.id);
      set("logo", uploaded.url);
      setLogoUploadState({ loading: false, ok: true, msg: "" });
    } catch (e) {
      setLogoUploadState({ loading: false, ok: false, msg: (e as Error).message });
    }
  };

  const onFileUpload = async (files: FileList | File[] | File | null) => {
    const list = !files
      ? []
      : files instanceof File
        ? [files]
        : Array.from(files);
    if (!list.length) return;

    setUploadState({ loading: true, msg: list.length > 1 ? `${list.length} dosya yükleniyor…` : "Yükleniyor…" });
    const added: ProjectAttachment[] = [];
    const errors: string[] = [];

    for (const file of list) {
      try {
        const uploaded = await uploadProjectFile(file, p.id);
        added.push({
          id: cryptoId(),
          kind: attachmentKindForFile(file),
          title: file.name,
          url: uploaded.url,
          storagePath: uploaded.storagePath,
          content: "",
          mimeType: uploaded.mimeType,
          sizeKb: uploaded.sizeKb,
          createdAt: new Date().toISOString(),
        });
      } catch (e) {
        errors.push(`${file.name}: ${e instanceof Error ? e.message : "hata"}`);
      }
    }

    if (added.length) {
      updateProject(p.id, {
        attachments: [...added, ...(p.attachments ?? [])],
      });
    }

    if (errors.length && !added.length) {
      setUploadState({ loading: false, ok: false, msg: errors[0]! });
      return;
    }

    setUploadState({
      loading: false,
      ok: true,
      msg: errors.length
        ? `${added.length} yüklendi, ${errors.length} başarısız`
        : added.length === 1
          ? "Yüklendi"
          : `${added.length} dosya yüklendi`,
    });
    setTimeout(() => setUploadState({ loading: false, msg: "" }), 3200);
  };

  return (
    <div className="relative min-h-screen w-full bg-canvas">
      {editMode && <AmbientProjectShapes accent={p.accent} />}

      {/* Top navigation */}
      <div className="fixed inset-x-0 top-0 z-50 flex items-center justify-between gap-3 border-b border-line/50 bg-canvas/85 px-4 pb-2.5 pt-[max(10px,env(safe-area-inset-top))] backdrop-blur-md lg:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={handleBack}
            className="flex shrink-0 items-center gap-0.5 rounded-lg py-1 pl-0.5 pr-1 text-[15px] font-medium text-muted transition-colors hover:text-ink active:opacity-70"
          >
            <ChevronLeft size={22} strokeWidth={2.25} className="-mr-0.5" />
            <span className="lg:inline">{mobileReading ? t("project.backSections") : t("project.backProjects")}</span>
          </button>
        </div>
        <div ref={exportRef} className="relative flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={() => setExportOpen((v) => !v)}
            className="flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-[14px] font-medium text-muted transition-colors hover:text-ink active:opacity-70"
          >
            {exportBusy ? <Spinner className="h-4 w-4" /> : <Download size={17} strokeWidth={2} />}
            <span className="hidden sm:inline">{t("project.download")}</span>
          </button>
          {exportOpen && (
            <div className="absolute right-0 top-full z-50 mt-1 min-w-[168px] overflow-hidden rounded-xl border border-line bg-panel p-1 shadow-[0_18px_50px_-24px_rgba(2,8,23,.85)]">
              <button
                type="button"
                disabled={!!exportBusy}
                onClick={() => downloadProjectExport("pdf")}
                className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-[13px] text-ink hover:bg-canvas2 disabled:opacity-50"
              >
                <FileText size={15} className="text-faint" /> {t("project.downloadPdf")}
              </button>
              <button
                type="button"
                disabled={!!exportBusy}
                onClick={() => downloadProjectExport("word")}
                className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-[13px] text-ink hover:bg-canvas2 disabled:opacity-50"
              >
                <FileText size={15} className="text-faint" /> {t("project.downloadWord")}
              </button>
            </div>
          )}
          <button
            type="button"
            onClick={onShare}
            className="flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-[14px] font-medium text-muted transition-colors hover:text-ink active:opacity-70"
          >
            <Share2 size={17} strokeWidth={2} />
            <span className="hidden sm:inline">{t("project.share")}</span>
          </button>
        </div>
      </div>

      <div className="mx-auto flex h-full max-w-[1600px] flex-col gap-4 px-6 pb-24 pt-14 lg:px-10 lg:pt-16">
        {/* Top Bar (Notion-like project header) */}
        <div className="mx-auto flex w-full max-w-3xl translate-x-0 items-center gap-3 rounded-xl border border-line2/55 bg-canvas2/72 px-4 py-3 shadow-[0_18px_70px_-42px_rgba(2,8,23,.92)] backdrop-blur-md sm:gap-4 lg:translate-x-10">
          <ProjectLogo project={p} editMode={editMode} onChange={(url) => set("logo", url)} onUpload={onLogoUpload} uploadState={logoUploadState} />
          <div className="min-w-0 flex-1">
            <input
              value={p.title}
              spellCheck={false}
              onChange={(e) => set("title", e.target.value)}
              readOnly={!editMode}
              placeholder={t("project.namePlaceholder")}
              className={cn(
                "w-full bg-transparent text-[21px] font-semibold tracking-tight outline-none",
                editMode ? "text-ink" : "text-ink/95",
                activeVoiceChanges.some((c) => c.id === "title") && "rounded-lg ring-2 ring-amber-500/40 ring-offset-2 ring-offset-canvas2/80"
              )}
            />
            <input
              value={p.tagline}
              spellCheck={false}
              onChange={(e) => set("tagline", e.target.value)}
              readOnly={!editMode}
              placeholder={editMode ? t("project.taglinePlaceholder") : ""}
              className={cn(
                "mt-0.5 w-full bg-transparent text-[15px] outline-none",
                editMode ? "text-muted placeholder:text-faint" : "text-faint",
                activeVoiceChanges.some((c) => c.id === "tagline") && "rounded-lg ring-2 ring-amber-500/40 ring-offset-1 ring-offset-canvas2/80"
              )}
            />
          </div>
          <div className="flex shrink-0 flex-col items-end gap-2 sm:flex-row sm:items-center">
            <button
              type="button"
              onClick={() => setVoiceUpdateOpen(true)}
              title={t("project.voiceUpdateHint")}
              className="inline-flex items-center gap-1.5 rounded-xl border border-accent/25 bg-accent/10 px-3 py-2 text-[12px] font-semibold text-accent transition-colors hover:bg-accent/15 sm:text-[13px]"
            >
              <Mic size={15} strokeWidth={2.25} />
              <span className="hidden xs:inline sm:inline">{t("project.voiceUpdate")}</span>
            </button>
            <Badge dot={STATUS_META[p.status].dot}>{STATUS_META[p.status].label}</Badge>
            {p.deadline && (
              <span className="hidden text-[11px] text-faint md:inline">
                {formatLong(p.deadline)}
              </span>
            )}
          </div>
        </div>

        <div className="grid w-full grid-cols-1 gap-8 lg:grid-cols-[220px_minmax(0,1fr)]">
          {mobileReading && (
            <div className="sticky top-[52px] z-20 -mx-2 border-b border-line bg-canvas/95 px-2 py-2 backdrop-blur-md lg:hidden">
              <SectionTabBar
                sections={allSections}
                activeId={activeSection}
                onSelect={selectSectionTab}
                onShowList={showSectionList}
              />
            </div>
          )}

          <aside
            className={cn(
              "mt-5 pl-5 lg:-mt-[42px] lg:translate-x-6 lg:pl-0",
              mobileReading && "hidden lg:block"
            )}
          >
            <div className="sticky top-[76px] space-y-1">
              {allSections.map((item) => {
                const Icon = item.icon;
                const active = item.id === activeSection;
                return (
                  <div key={item.id} className="relative group w-full">
                    <button
                      onClick={() => activateSection(item.id)}
                      onDoubleClick={() => startRenameSection(item.id, item.label)}
                      className={cn(
                        "group flex w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-left text-[13.5px] transition-all duration-150 ease-[cubic-bezier(.2,.8,.2,1)]",
                        editMode && "pr-9",
                        active
                          ? "translate-x-1 border-accent/24 bg-panel2/85 text-ink shadow-[0_18px_48px_-38px_rgba(96,165,250,.68)]"
                          : "border-transparent text-muted hover:translate-x-0.5 hover:border-accent/24 hover:bg-panel2/70 hover:text-ink"
                      )}
                    >
                      <span
                        className={cn(
                          "grid h-7 w-7 place-items-center rounded-lg border bg-canvas2 transition-colors",
                          active ? "border-accent/20 text-accent" : "border-line text-faint group-hover:border-accent/35 group-hover:bg-accent/10 group-hover:text-accent"
                        )}
                      >
                        <Icon size={14} />
                      </span>
                      {editingSectionId === item.id ? (
                        <input
                          autoFocus
                          spellCheck={false}
                          value={editingSectionName}
                          onChange={(e) => setEditingSectionName(e.target.value)}
                          onBlur={() => saveSectionRename(item.id, item.isCustom)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") saveSectionRename(item.id, item.isCustom);
                            if (e.key === "Escape") setEditingSectionId(null);
                          }}
                          className="w-full bg-transparent outline-none ring-1 ring-accent/50 rounded px-1"
                          onClick={(e) => e.stopPropagation()}
                          onDoubleClick={(e) => e.stopPropagation()}
                        />
                      ) : (
                        <span className="min-w-0 flex-1 truncate">{item.label}</span>
                      )}
                      {item.id === "media" && p.attachments.length > 0 && (
                        <span className="shrink-0 rounded-full bg-accent/15 px-1.5 py-0.5 text-[10px] font-semibold text-accent">
                          {p.attachments.length}
                        </span>
                      )}
                      {changedSectionIds.has(item.id) && <VoiceSectionDot />}
                    </button>
                    {editMode && (
                      <div className={cn(
                        "absolute right-2 top-1/2 z-10 flex -translate-y-1/2 items-center gap-0.5 transition-opacity",
                        confirmDeleteId === item.id ? "opacity-100" : "opacity-0 group-hover:opacity-100"
                      )}>
                        {confirmDeleteId === item.id ? (
                          <>
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                item.isCustom ? removeCustomSection(item.id) : toggleSectionHide(item.id);
                                setConfirmDeleteId(null);
                              }}
                              className="grid h-6 w-6 place-items-center rounded-md bg-red-500 text-white shadow-sm transition-colors hover:bg-red-600"
                              title="Evet, onayla"
                            >
                              <Check size={13} strokeWidth={2.5} />
                            </button>
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                setConfirmDeleteId(null);
                              }}
                              className="grid h-6 w-6 place-items-center rounded-md border border-line bg-panel text-faint shadow-sm transition-colors hover:text-ink"
                              title="İptal"
                            >
                              <X size={13} strokeWidth={2.5} />
                            </button>
                          </>
                        ) : (
                          <>
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                startRenameSection(item.id, item.label);
                              }}
                              className="grid h-6 w-6 place-items-center rounded-md text-faint transition-colors hover:bg-black/5 hover:text-ink dark:hover:bg-white/10"
                              title="Yeniden adlandır"
                            >
                              <Edit3 size={13} strokeWidth={2.5} />
                            </button>
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                setConfirmDeleteId(item.id);
                              }}
                              className="grid h-6 w-6 place-items-center rounded-md text-faint transition-colors hover:bg-red-500/10 hover:text-red-500"
                              title={item.isCustom ? "Alanı Sil" : "Alanı Gizle"}
                            >
                              <Trash2 size={13} strokeWidth={2.5} />
                            </button>
                          </>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
              {editMode && (
                <div className="mt-2 flex items-center gap-2 pt-2 border-t border-line">
                  <Input value={newSectionName} onChange={(e) => setNewSectionName(e.target.value)} onKeyDown={(e) => e.key === "Enter" && addCustomSection()} placeholder={t("project.newFieldName")} className="flex-1 text-[13px] h-8" />
                  <Button variant="soft" size="icon" onClick={addCustomSection} className="h-8 w-8"><Plus size={14}/></Button>
                </div>
              )}
              {editMode && hiddenSections.length > 0 && (
                <div className="mt-4 pt-4 border-t border-line">
                  <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-faint mb-2">Gizlenenler</div>
                  {baseSections.filter((s) => hiddenSections.includes(s.id)).map(item => {
                    const Icon = item.icon;
                    return (
                      <div key={item.id} className="flex items-center justify-between py-1.5 px-3 mt-1 rounded-lg border border-line bg-canvas2/50 opacity-60 transition-opacity hover:opacity-100">
                        <div className="flex items-center gap-2 text-[12.5px] text-muted">
                          <Icon size={13} /> {item.label}
                        </div>
                        <button onClick={() => toggleSectionHide(item.id)} className="text-accent hover:text-accent/80 p-1" title="Geri Getir">
                          <Plus size={14} />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
              {editMode && (
                <div className="mt-6 border-t border-line pt-4">
                  <button
                    type="button"
                    onClick={() => setProjectDeleteOpen(true)}
                    className="w-full rounded-xl border border-red-500/20 bg-red-500/[0.04] px-3 py-2.5 text-left text-[12px] font-medium text-red-500 transition-colors hover:border-red-500/35 hover:bg-red-500/10"
                  >
                    {t("project.deleteProject")}
                  </button>
                  <p className="mt-2 px-1 text-[10px] leading-relaxed text-faint">
                    {t("project.deleteProjectHint")}
                  </p>
                </div>
              )}
            </div>
          </aside>

          <div
            ref={contentRef}
            className={cn(
              "relative mx-auto w-full max-w-3xl scroll-mt-[52px] flex-col lg:translate-x-10 lg:scroll-mt-[76px]",
              showSectionContent ? "flex" : "hidden"
            )}
          >
            {showSectionContent && (
            <VoiceHighlightProvider
                changes={activeVoiceChanges}
                expandedId={expandedVoiceChangeId}
                setExpandedId={setExpandedVoiceChangeId}
                markSeen={markVoiceChangeSeen}
              >
                <VoiceUpdateBanner
                  changes={activeVoiceChanges}
                  onJump={jumpToVoiceChange}
                  onDismissAll={() => {
                    setSeenVoiceChangeIds(new Set(voiceChanges.map((c) => c.id)));
                    setExpandedVoiceChangeId(null);
                  }}
                />
                <NotionContent
                  key={`${activeSection}-${mobileReading ? "read" : "desk"}`}
                  section={activeSection}
                  guide={guide}
                  editMode={editMode}
                  compact={mobileReading}
                  render={() => (
                    <div className="flex flex-col">
                      {renderSection()}
                      {renderCustomFields()}
                    </div>
                  )}
                />
              </VoiceHighlightProvider>
            )}
          </div>
        </div>

      </div>

      <Modal
        open={projectDeleteOpen}
        onClose={() => setProjectDeleteOpen(false)}
        size="sm"
        className="min-h-0 sm:min-h-0"
      >
        <div className="px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-6 sm:pb-5">
          <h2 className="pr-8 text-lg font-semibold text-ink">{t("project.deleteProjectConfirm")}</h2>
          <p className="mt-2 text-[13px] leading-relaxed text-muted">
            Bu proje ve içindeki tüm veriler kalıcı olarak silinir. Bu işlem geri alınamaz.
          </p>
          <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button variant="ghost" size="md" onClick={() => setProjectDeleteOpen(false)} className="w-full sm:w-auto">
              İptal
            </Button>
            <Button
              variant="danger"
              size="md"
              onClick={() => {
                deleteProject(p.id);
                setProjectDeleteOpen(false);
                onBack();
              }}
              className="w-full border-red-500/30 bg-red-500 text-white hover:bg-red-600 sm:w-auto"
            >
              Evet, sil
            </Button>
          </div>
        </div>
      </Modal>

      <ProjectVoiceUpdateModal
        open={voiceUpdateOpen}
        onClose={() => setVoiceUpdateOpen(false)}
        project={p}
        settings={settings}
        activeSection={activeSection}
        sectionLabel={
          allSections.find((s) => s.id === activeSection)?.label ??
          (SECTION_I18N[activeSection] ? t(SECTION_I18N[activeSection]!) : activeSection)
        }
        onApply={async (patch, attachment, changes) => {
          const next: Partial<Project> = { ...patch };
          if (attachment) {
            next.attachments = [...p.attachments, attachment];
          }
          updateProject(p.id, next);
          if (changes?.length) {
            setVoiceChanges(changes);
            setSeenVoiceChangeIds(new Set());
            setExpandedVoiceChangeId(changes[0].id);
          }
          // Metin değiştiyse o bölüme git; yalnızca ses eklendiyse medyaya düş
          const textChanges = (changes ?? []).filter((c) => c.id !== "attachments");
          if (textChanges.length) {
            const preferred =
              textChanges.find((c) => c.sectionId === activeSection) ?? textChanges[0];
            jumpToVoiceChange(preferred);
          } else if (attachment) {
            activateSection("media");
          }
        }}
      />
    </div>
  );

  function renderCustomFields() {
    const fields = sectionCustomFields.filter(f => f.sectionId === activeSection);
    
    // Default fields for the active section that are currently hidden
    const activeSectionDefaultFields = (() => {
      switch (activeSection) {
        case "vision":
          return [
            { id: "description", label: t("field.description") },
            { id: "successMetric", label: t("field.successMetric") },
            { id: "positioning", label: t("field.positioning") },
          ];
        case "segment":
          return [
            { id: "problem", label: guide.problemLabel },
            { id: "solution", label: guide.solutionLabel },
            { id: "audience", label: guide.audienceLabel },
            { id: "revenueModel", label: guide.valueLabel },
            { id: "assumptions", label: "Kritik varsayımlar" },
          ];
        case "finance":
          return [
            { id: "finance-notes", label: "Gelir Modeli & Finansal Notlar" },
          ];
        case "market":
          return [
            { id: "market-size", label: "Pazar / bağlam büyüklüğü" },
            { id: "alternatives", label: "Mevcut alternatifler" },
            { id: "opportunity", label: "Fırsat penceresi" },
          ];
        case "competitors":
          return [
            { id: "benchmark-companies", label: "Pazar oyuncuları (benchmark)" },
            { id: "direct-competitors", label: "Doğrudan rakipler" },
            { id: "indirect-competitors", label: "Dolaylı rakipler" },
            { id: "differentiation", label: "Farklılaşma" },
            { id: "moat", label: "Savunulabilirlik" },
          ];
        case "marketing":
          return [
            { id: "marketing-strategy", label: "Pazarlama stratejisi (bütünleşik)" },
            { id: "channels", label: "Kanal stratejisi" },
            { id: "message", label: "Mesaj / yaratıcı açı" },
            { id: "campaign", label: "Deneme kampanyası" },
          ];
        case "metrics":
          return [
            { id: "primary-metric", label: "Birincil metrik" },
            { id: "secondary-metrics", label: "İkincil sinyaller" },
            { id: "risk-signals", label: "Risk göstergeleri" },
          ];
        case "materials":
          return [
            { id: "market-references", label: "Kaynaklar ve benzer örnekler" },
            { id: "materials", label: "Gerekli kaynaklar" },
            { id: "checklist", label: "Kontrol listesi" },
          ];
        case "execution":
          return executionFieldDefs(p.type).map((f) => ({ id: f.key, label: f.label }));
        case "notes":
          return [
            { id: "notes", label: "Notlar" },
          ];
        default:
          return [];
      }
    })();

    const activeHiddenDefaultFields = activeSectionDefaultFields.filter(f => hiddenFields.includes(f.id));

    if (!fields.length && !activeHiddenDefaultFields.length && !editMode) return null;

    return (
      <div className="mt-8 space-y-7 pt-2">
        {fields.map(f => (
          <div key={f.id} className="relative animate-in fade-in slide-in-from-bottom-1 duration-150">
            <EditableBlock
              editing={editMode}
              fieldId={f.id}
              label={f.label}
              value={getExtra(f.id)}
              placeholder="Bu alan için notlar..."
              onChange={(v) => setExtra(f.id, v)}
              onDelete={() => setConfirmFieldDelete({ id: f.id, isCustom: true, label: f.label })}
            />
          </div>
        ))}
        
        {editMode && activeHiddenDefaultFields.length > 0 && (
          <div className="mt-6 border-t border-line/45 pt-5 animate-in fade-in">
            <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-faint mb-3">Gizlenen Varsayılan Alanlar</div>
            <div className="flex flex-wrap gap-2">
              {activeHiddenDefaultFields.map(f => (
                <button
                  key={f.id}
                  onClick={() => setExtra("hiddenFields", hiddenFields.filter(id => id !== f.id) as any)}
                  className="flex items-center gap-1.5 rounded-xl border border-line bg-panel/40 hover:bg-accent/10 hover:text-accent hover:border-accent/30 px-3 py-1.5 text-[12.5px] font-medium text-muted transition-all duration-150"
                >
                  <Plus size={13} /> {f.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {editMode && (
          <div className="mt-6 flex items-center gap-2 border-t border-line/40 pt-4">
            <Input 
              value={newFieldName} 
              onChange={(e) => setNewFieldName(e.target.value)} 
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  addSectionCustomField();
                }
              }}
              placeholder={t("project.addSubsection")} 
              className="flex-1 text-[13px] h-9" 
            />
            <Button 
              variant="soft" 
              size="sm" 
              onClick={addSectionCustomField} 
              className="h-9"
            >
              <Plus size={14} className="mr-1"/> Ekle
            </Button>
          </div>
        )}
      </div>
    );
  }

  function renderSection() {
    if (activeSection.startsWith("custom_")) {
      const cSec = customSections.find(s => s.id === activeSection);
      return (
        <div className="space-y-7 animate-in fade-in slide-in-from-bottom-2">
          <EditableBlock
            editing={editMode}
            fieldId={activeSection}
            label={cSec?.label || "Özel Alan"}
            value={getExtra(activeSection)}
            placeholder="İçerik girmek için buraya tıkla..."
            onChange={(v) => setExtra(activeSection, v)}
          />
        </div>
      );
    }
    switch (activeSection) {
      case "vision":
        return (
          <div className="space-y-7">
            <EditableBlock
              editing={editMode}
              fieldId="description"
              label={t("field.description")}
              value={p.description}
              placeholder={guide.descriptionPlaceholder}
              onChange={(v) => set("description", v)}
              hidden={hiddenFields.includes("description")}
              onDelete={() => setConfirmFieldDelete({ id: "description", isCustom: false, label: t("field.description") })}
            />
            <EditableBlock
              editing={editMode}
              fieldId="successMetric"
              label={t("field.successMetric")}
              value={p.successMetric}
              placeholder={guide.successMetricPlaceholder}
              onChange={(v) => set("successMetric", v)}
              hidden={hiddenFields.includes("successMetric")}
              onDelete={() => setConfirmFieldDelete({ id: "successMetric", isCustom: false, label: t("field.successMetric") })}
            />
            <EditableBlock
              editing={editMode}
              fieldId="positioning"
              label={t("field.positioning")}
              value={p.positioning}
              placeholder={guide.descriptionPlaceholder}
              onChange={(v) => set("positioning", v)}
              hidden={hiddenFields.includes("positioning")}
              onDelete={() => setConfirmFieldDelete({ id: "positioning", isCustom: false, label: t("field.positioning") })}
            />
          </div>
        );
      case "segment":
        return (
          <div className="space-y-7">
            <EditableBlock editing={editMode} fieldId="problem" label={guide.problemLabel} value={p.problem} placeholder={guide.problemPlaceholder} onChange={(v) => set("problem", v)} hidden={hiddenFields.includes("problem")} onDelete={() => setConfirmFieldDelete({ id: "problem", isCustom: false, label: guide.problemLabel })} />
            <EditableBlock editing={editMode} fieldId="solution" label={guide.solutionLabel} value={p.solution} placeholder={guide.solutionPlaceholder} onChange={(v) => set("solution", v)} hidden={hiddenFields.includes("solution")} onDelete={() => setConfirmFieldDelete({ id: "solution", isCustom: false, label: guide.solutionLabel })} />
            <EditableBlock editing={editMode} fieldId="audience" label={guide.audienceLabel} value={p.audience} placeholder={guide.audiencePlaceholder} onChange={(v) => set("audience", v)} hidden={hiddenFields.includes("audience")} onDelete={() => setConfirmFieldDelete({ id: "audience", isCustom: false, label: guide.audienceLabel })} />
            <EditableBlock editing={editMode} fieldId="revenueModel" label={guide.valueLabel} value={p.revenueModel} placeholder={guide.valuePlaceholder} onChange={(v) => set("revenueModel", v)} hidden={hiddenFields.includes("revenueModel")} onDelete={() => setConfirmFieldDelete({ id: "revenueModel", isCustom: false, label: guide.valueLabel })} />
            <EditableBlock editing={editMode} fieldId="assumptions" label="Kritik varsayımlar" value={p.assumptions} placeholder="Hangi varsayım kırılırsa proje anlamını kaybeder?" onChange={(v) => set("assumptions", v)} hidden={hiddenFields.includes("assumptions")} onDelete={() => setConfirmFieldDelete({ id: "assumptions", isCustom: false, label: "Kritik varsayımlar" })} />
          </div>
        );
      case "finance": {
        const items = p.budgetItems ?? [];
        const totalsByCurrency = items.reduce<Record<string, number>>((acc, item) => {
          acc[item.currency] = (acc[item.currency] ?? 0) + item.amount;
          return acc;
        }, {});
        return (
          <div className="space-y-8">
            <div className="grid gap-x-10 gap-y-6 sm:grid-cols-3">
              <div>
                <div className="text-[11px] uppercase tracking-[0.16em] text-faint">Hedef tarih</div>
                {editMode ? (
                  <Input type="date" value={p.deadline ?? ""} onChange={(e) => set("deadline", e.target.value || null)} className="mt-1" />
                ) : (
                  <div className="mt-1 text-base font-medium text-ink">{p.deadline ? formatLong(p.deadline) : "—"}</div>
                )}
              </div>
              <div>
                <div className="text-[11px] uppercase tracking-[0.16em] text-faint">Kalem sayısı</div>
                <div className="mt-1 text-base font-medium text-ink">{items.length}</div>
              </div>
              <div>
                <div className="text-[11px] uppercase tracking-[0.16em] text-faint">Toplam bütçe</div>
                <div className="mt-1 text-base font-medium text-ink">
                  {Object.keys(totalsByCurrency).length === 0
                    ? "—"
                    : Object.entries(totalsByCurrency)
                        .map(([cur, amt]) => `${amt.toLocaleString("tr-TR")} ${cur}`)
                        .join(" · ")}
                </div>
              </div>
            </div>

            <div>
              <div className="mb-3 flex items-center gap-2 text-[12px] font-semibold uppercase tracking-[0.16em] text-faint">
                <Coins size={13} /> Bütçe kalemleri
              </div>

              <VoiceFieldWrap fieldId="budgetItems">
              <div className="divide-y divide-line border-y border-line">
                {items.length === 0 && (
                  <p className="py-4 text-[13px] text-faint">
                    Henüz kalem yok. Örn. “Server / altyapı maliyeti”, “Pazarlama ve reklam”, “Tasarım” gibi giderleri tek tek ekleyebilirsin.
                  </p>
                )}
                {items.map((item) => {
                  const detail = getExtra(`budget-detail-${item.id}`).trim();
                  const expanded = expandedBudgetId === item.id;
                  return editMode ? (
                    <div key={item.id} className="flex flex-col gap-2 px-2 py-2 border-b border-line last:border-0">
                      <div className="flex items-center gap-2">
                        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-line bg-canvas2 text-faint">
                          <Coins size={14} />
                        </span>
                        <Input
                          value={item.label}
                          onChange={(e) => updateBudgetItem(item.id, { label: e.target.value })}
                          aria-label="Bütçe kalemi adı"
                          className="min-w-0 flex-1"
                        />
                        <Input
                          type="number"
                          min="0"
                          step="0.01"
                          value={item.amount}
                          onChange={(e) => updateBudgetItem(item.id, { amount: Math.max(0, Number(e.target.value) || 0) })}
                          aria-label="Bütçe kalemi tutarı"
                          className="w-32 shrink-0"
                        />
                        <Select
                          value={item.currency}
                          onChange={(e) => updateBudgetItem(item.id, { currency: e.target.value })}
                          aria-label="Para birimi"
                          className="w-20 shrink-0"
                        >
                          {CURRENCIES.map((currency) => (
                            <option key={currency} value={currency}>{currency}</option>
                          ))}
                        </Select>
                        <button
                          type="button"
                          onClick={() => removeBudgetItem(item.id)}
                          className="shrink-0 p-2 text-faint transition-colors hover:text-accent2"
                          title="Kalemi sil"
                          aria-label={`${item.label} kalemini sil`}
                        >
                          <X size={15} />
                        </button>
                      </div>
                      <Input
                        value={detail}
                        onChange={(e) => setExtra(`budget-detail-${item.id}`, e.target.value)}
                        placeholder="Kalemle ilgili detay/not (örn. tek seferlik abonelik, aylık ücret...)"
                        className="text-[13px] h-8 bg-canvas2/50"
                      />
                    </div>
                  ) : (
                    <div key={item.id} className="py-2">
                      <button
                        type="button"
                        onClick={() => detail && setExpandedBudgetId(expanded ? null : item.id)}
                        className={cn(
                          "flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left transition-all",
                          detail && "hover:bg-panel2/55 hover:text-ink"
                        )}
                      >
                        <span className="grid h-8 w-8 place-items-center rounded-lg border border-line bg-canvas2 text-faint">
                          <Coins size={14} />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-[14.5px] text-ink">{item.label}</span>
                          {detail && (
                            <span className="mt-0.5 block text-[11px] text-faint">
                              {expanded ? "Açıklamayı kapat" : "Gerekçe ve kapsamı gör"}
                            </span>
                          )}
                        </span>
                        <span className="shrink-0 text-[14.5px] font-medium text-ink">
                          {item.amount.toLocaleString("tr-TR")} {item.currency}
                        </span>
                      </button>
                      {detail && expanded && (
                        <div className="mx-2 mb-2 mt-1 rounded-xl border border-line bg-canvas2/45 px-4 py-3 text-[13px] leading-relaxed text-muted">
                          {detail.split("\n").map((line, idx) => (
                            <p key={idx} className={cn(idx > 0 && "mt-2")}>
                              {line}
                            </p>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
              </VoiceFieldWrap>

              {editMode && (
                <div className="mt-4 grid gap-2 sm:grid-cols-[1fr_140px_90px_auto]">
                  <Input
                    value={newBudget.label}
                    onChange={(e) => setNewBudget({ ...newBudget, label: e.target.value })}
                    onKeyDown={(e) => e.key === "Enter" && addBudgetItem()}
                    placeholder="Gider adı (örn. Server maliyeti)"
                  />
                  <Input
                    type="number"
                    value={newBudget.amount}
                    onChange={(e) => setNewBudget({ ...newBudget, amount: e.target.value })}
                    onKeyDown={(e) => e.key === "Enter" && addBudgetItem()}
                    placeholder="Tutar"
                  />
                  <Select value={newBudget.currency} onChange={(e) => setNewBudget({ ...newBudget, currency: e.target.value })}>
                    {CURRENCIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </Select>
                  <Button variant="primary" size="md" onClick={addBudgetItem}>
                    <Plus size={15} /> Ekle
                  </Button>
                </div>
              )}
            </div>

            <div className="pt-6 mt-6 border-t border-line">
              <EditableBlock 
                editing={editMode}
                fieldId="finance-notes"
                label="Gelir Modeli & Finansal Notlar" 
                value={getExtra("finance-notes")} 
                placeholder="Gelir beklentisi, sponsorluk, fon bulma planları veya diğer finansal detaylar buraya eklenebilir..." 
                onChange={(v) => setExtra("finance-notes", v)} 
                hidden={hiddenFields.includes("finance-notes")}
                onDelete={() => setConfirmFieldDelete({ id: "finance-notes", isCustom: false, label: "Gelir Modeli & Finansal Notlar" })}
              />
            </div>
          </div>
        );
      }
      case "market":
        return (
          <div className="space-y-7">
            <EditableBlock editing={editMode} fieldId="market-size" label="Pazar / bağlam büyüklüğü" value={getExtra("market-size")} placeholder="Bu alan ne kadar büyük, niş mi geniş mi, talep nereden doğuyor?" onChange={(v) => setExtra("market-size", v)} hidden={hiddenFields.includes("market-size")} onDelete={() => setConfirmFieldDelete({ id: "market-size", isCustom: false, label: "Pazar / bağlam büyüklüğü" })} />
            <EditableBlock editing={editMode} fieldId="alternatives" label="Mevcut alternatifler" value={getExtra("alternatives")} placeholder="Kullanıcı bugün bunu hangi araç, alışkanlık veya manuel süreçle çözüyor?" onChange={(v) => setExtra("alternatives", v)} hidden={hiddenFields.includes("alternatives")} onDelete={() => setConfirmFieldDelete({ id: "alternatives", isCustom: false, label: "Mevcut alternatifler" })} />
            <EditableBlock editing={editMode} fieldId="opportunity" label="Fırsat penceresi" value={getExtra("opportunity")} placeholder="Neden şimdi? Teknoloji, davranış, pazar veya dağıtım tarafında hangi pencere var?" onChange={(v) => setExtra("opportunity", v)} hidden={hiddenFields.includes("opportunity")} onDelete={() => setConfirmFieldDelete({ id: "opportunity", isCustom: false, label: "Fırsat penceresi" })} />
          </div>
        );
      case "competitors":
        return (
          <div className="space-y-7">
            <EditableBlock editing={editMode} fieldId="benchmark-companies" label="Pazar oyuncuları (benchmark)" value={getExtra("benchmark-companies")} placeholder="Gerçek firma adları, ne iş yaptıkları, ölçek ve pazar konumu…" onChange={(v) => setExtra("benchmark-companies", v)} hidden={hiddenFields.includes("benchmark-companies")} onDelete={() => setConfirmFieldDelete({ id: "benchmark-companies", isCustom: false, label: "Pazar oyuncuları (benchmark)" })} />
            <EditableBlock editing={editMode} fieldId="direct-competitors" label="Doğrudan rakipler" value={getExtra("direct-competitors")} placeholder="Aynı problemi benzer biçimde çözen ürünler / kişiler / hizmetler…" onChange={(v) => setExtra("direct-competitors", v)} hidden={hiddenFields.includes("direct-competitors")} onDelete={() => setConfirmFieldDelete({ id: "direct-competitors", isCustom: false, label: "Doğrudan rakipler" })} />
            <EditableBlock editing={editMode} fieldId="indirect-competitors" label="Dolaylı rakipler" value={getExtra("indirect-competitors")} placeholder="Excel, Notion, WhatsApp, manuel takip, ajans, danışman gibi alternatif davranışlar…" onChange={(v) => setExtra("indirect-competitors", v)} hidden={hiddenFields.includes("indirect-competitors")} onDelete={() => setConfirmFieldDelete({ id: "indirect-competitors", isCustom: false, label: "Dolaylı rakipler" })} />
            <EditableBlock editing={editMode} fieldId="differentiation" label="Farklılaşma" value={getExtra("differentiation")} placeholder="Neyi daha net, hızlı, düşük sürtünmeli veya daha güvenilir yapıyorsun?" onChange={(v) => setExtra("differentiation", v)} hidden={hiddenFields.includes("differentiation")} onDelete={() => setConfirmFieldDelete({ id: "differentiation", isCustom: false, label: "Farklılaşma" })} />
            <EditableBlock editing={editMode} fieldId="moat" label="Savunulabilirlik" value={getExtra("moat")} placeholder="Veri, dağıtım, topluluk, marka, iş akışı entegrasyonu gibi avantajlar…" onChange={(v) => setExtra("moat", v)} hidden={hiddenFields.includes("moat")} onDelete={() => setConfirmFieldDelete({ id: "moat", isCustom: false, label: "Savunulabilirlik" })} />
          </div>
        );
      case "marketing":
        return (
          <div className="space-y-7">
            <EditableBlock editing={editMode} fieldId="marketing-strategy" label="Pazarlama stratejisi (bütünleşik)" value={getExtra("marketing-strategy")} placeholder="Kanal, mesaj ve kampanyanın tek strateji altında özeti…" onChange={(v) => setExtra("marketing-strategy", v)} hidden={hiddenFields.includes("marketing-strategy")} onDelete={() => setConfirmFieldDelete({ id: "marketing-strategy", isCustom: false, label: "Pazarlama stratejisi (bütünleşik)" })} />
            <EditableBlock editing={editMode} fieldId="channels" label="Kanal stratejisi" value={getExtra("channels")} placeholder="Organik arama, sosyal medya, topluluk, partnerlik, reklam, e-posta, etkinlik…" onChange={(v) => setExtra("channels", v)} hidden={hiddenFields.includes("channels")} onDelete={() => setConfirmFieldDelete({ id: "channels", isCustom: false, label: "Kanal stratejisi" })} />
            <EditableBlock editing={editMode} fieldId="message" label="Mesaj / yaratıcı açı" value={getExtra("message")} placeholder="İnsanların ilgisini çekecek ana vaat, içerik açısı veya reklam fikri ne?" onChange={(v) => setExtra("message", v)} hidden={hiddenFields.includes("message")} onDelete={() => setConfirmFieldDelete({ id: "message", isCustom: false, label: "Mesaj / yaratıcı açı" })} />
            <EditableBlock editing={editMode} fieldId="campaign" label="Deneme kampanyası" value={getExtra("campaign")} placeholder="İlk test kampanyası nasıl olacak? Bütçe, hedef, süre, ölçüm…" onChange={(v) => setExtra("campaign", v)} hidden={hiddenFields.includes("campaign")} onDelete={() => setConfirmFieldDelete({ id: "campaign", isCustom: false, label: "Deneme kampanyası" })} />
          </div>
        );
      case "metrics":
        return (
          <div className="space-y-7">
            <EditableBlock editing={editMode} fieldId="primary-metric" label="Birincil metrik" value={getExtra("primary-metric")} placeholder="Bu projenin gerçekten çalıştığını hangi tek metrik gösterir?" onChange={(v) => setExtra("primary-metric", v)} hidden={hiddenFields.includes("primary-metric")} onDelete={() => setConfirmFieldDelete({ id: "primary-metric", isCustom: false, label: "Birincil metrik" })} />
            <EditableBlock editing={editMode} fieldId="secondary-metrics" label="İkincil sinyaller" value={getExtra("secondary-metrics")} placeholder="Retention, dönüşüm, tekrar kullanım, katılım, memnuniyet, teslim süresi…" onChange={(v) => setExtra("secondary-metrics", v)} hidden={hiddenFields.includes("secondary-metrics")} onDelete={() => setConfirmFieldDelete({ id: "secondary-metrics", isCustom: false, label: "İkincil sinyaller" })} />
            <EditableBlock editing={editMode} fieldId="risk-signals" label="Risk göstergeleri" value={getExtra("risk-signals")} placeholder="Hangi sinyaller projenin yanlış yolda olduğunu gösterir?" onChange={(v) => setExtra("risk-signals", v)} hidden={hiddenFields.includes("risk-signals")} onDelete={() => setConfirmFieldDelete({ id: "risk-signals", isCustom: false, label: "Risk göstergeleri" })} />
          </div>
        );
      case "materials":
        return (
          <div className="space-y-7">
            <EditableBlock editing={editMode} fieldId="market-references" label="Kaynaklar ve benzer örnekler" value={getExtra("market-references")} placeholder="Sektör raporları, benzer projeler, referans linkler…" onChange={(v) => setExtra("market-references", v)} hidden={hiddenFields.includes("market-references")} onDelete={() => setConfirmFieldDelete({ id: "market-references", isCustom: false, label: "Kaynaklar ve benzer örnekler" })} />
            <EditableBlock editing={editMode} fieldId="materials" label="Gerekli kaynaklar" value={getExtra("materials")} placeholder="Materyal, rezervasyon, doküman, ekipman, kişi, bağlantı veya hazırlık listesi…" onChange={(v) => setExtra("materials", v)} hidden={hiddenFields.includes("materials")} onDelete={() => setConfirmFieldDelete({ id: "materials", isCustom: false, label: "Gerekli kaynaklar" })} />
            <EditableBlock editing={editMode} fieldId="checklist" label="Kontrol listesi" value={getExtra("checklist")} placeholder="Başlamadan önce kapanması gereken maddeler…" onChange={(v) => setExtra("checklist", v)} hidden={hiddenFields.includes("checklist")} onDelete={() => setConfirmFieldDelete({ id: "checklist", isCustom: false, label: "Kontrol listesi" })} />
          </div>
        );
      case "execution": {
        const execFields = executionFieldDefs(p.type);
        const planEmpty = isExecutionPlanEmpty(p.sectionData);
        const planComplete = isExecutionPlanComplete(p.sectionData);
        return (
          <div className="space-y-7">
            <div className="rounded-xl border border-line bg-panel2/40 px-4 py-3">
              <p className="text-[13px] text-muted">
                Zaman çizelgesi{" "}
                <button
                  type="button"
                  className="font-medium text-accent underline-offset-2 hover:underline"
                  onClick={() => activateSection("ops")}
                >
                  Yol haritası
                </button>
                {" "}
                sekmesinde; burada nasıl yapılacağı (araçlar, yöntem, çıktılar) planlanır. Altı fazın tamamı AI ile otomatik doldurulur.
              </p>
              {execPlanBusy && (
                <p className="mt-2 inline-flex items-center gap-2 text-[13px] text-muted">
                  <Spinner className="h-4 w-4" />
                  Tüm fazlar otomatik hazırlanıyor…
                </p>
              )}
              {!execPlanBusy && !planComplete && (
                <p className="mt-2 text-[12px] text-faint">
                  {planEmpty
                    ? "Plan henüz oluşmadı; tüm başlıklar birkaç saniye içinde yazılır."
                    : "Eksik fazlar tamamlanıyor…"}
                </p>
              )}
            </div>
            {execFields.map((f) => (
              <EditableBlock
                key={f.key}
                editing={editMode}
                fieldId={f.key}
                label={f.label}
                value={getExtra(f.key)}
                placeholder={f.placeholder}
                onChange={(v) => setExtra(f.key, v)}
                hidden={hiddenFields.includes(f.key)}
                onDelete={() => setConfirmFieldDelete({ id: f.key, isCustom: false, label: f.label })}
              />
            ))}
          </div>
        );
      }
      case "ops":
        return (
          <div className="space-y-7">
            <p className="text-[13px] text-muted">
              Ne zaman yapılacağı burada; nasıl yapılacağı{" "}
              <button
                type="button"
                className="font-medium text-accent underline-offset-2 hover:underline"
                onClick={() => activateSection("execution")}
              >
                Tasarım & uygulama planı
              </button>{" "}
              sekmesinde.
            </p>
            {editMode && (
              <VoiceFieldWrap fieldId="status">
              <div>
                <div className="text-[12px] font-semibold uppercase tracking-[0.16em] text-faint">Durum hattı</div>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {STATUS_ORDER.map((s, i) => {
                    const active = p.status === s;
                    const meta = STATUS_META[s];
                    return (
                      <button
                        key={s}
                        onClick={() => set("status", s)}
                        className={cn(
                          "flex items-center gap-1.5 rounded-xl border px-3 py-2 text-[12px] font-medium transition-colors",
                          active ? "border-transparent text-slate-950" : "border-line text-muted hover:text-ink"
                        )}
                        style={active ? { background: meta.dot } : undefined}
                      >
                        {i + 1}. {meta.label}
                      </button>
                    );
                  })}
                </div>
              </div>
              </VoiceFieldWrap>
            )}
            <VoiceFieldWrap fieldId="progress">
            <div>
              <div className="text-[12px] font-semibold uppercase tracking-[0.16em] text-faint">İlerleme</div>
              {editMode ? (
                <Slider value={p.progress} min={0} max={100} accent={p.accent} onChange={(v) => set("progress", v)} />
              ) : (
                <ProgressBar value={p.progress} accent={`linear-gradient(90deg, ${p.accent}, #f8fafc)`} />
              )}
              <p className="mt-2 text-[12px] text-faint">{doneM}/{p.milestones.length || 0} kilometretaşı tamamlandı</p>
            </div>
            </VoiceFieldWrap>
            {editMode && (
              <VoiceFieldWrap fieldId="milestones">
              <div>
                <div className="text-[12px] font-semibold uppercase tracking-[0.16em] text-faint">Yeni kilometretaşı</div>
                <div className="mt-2 flex gap-2">
                  <Input value={newMilestone} onChange={(e) => setNewMilestone(e.target.value)} onKeyDown={(e) => e.key === "Enter" && addMilestone()} placeholder="Yeni kilometretaşı ekle…" />
                  <Button variant="soft" size="icon" onClick={addMilestone}>
                    <Plus size={16} />
                  </Button>
                </div>
                <div className="mt-3 space-y-2">
                  {p.milestones.map((m) => (
                    <div key={m.id} className="flex items-center gap-2.5 border-b border-line py-2">
                      <button
                        onClick={() => set("milestones", p.milestones.map((x) => (x.id === m.id ? { ...x, done: !x.done } : x)))}
                        className={cn(
                          "grid h-5 w-5 place-items-center rounded-md border transition-colors",
                          m.done ? "border-accent bg-accent/15 text-accent" : "border-line2 text-transparent hover:border-accent"
                        )}
                      >
                        <Check size={13} />
                      </button>
                      <span className={cn("flex-1 text-[14.5px]", m.done && "line-through text-muted")}>{m.title}</span>
                      <button onClick={() => set("milestones", p.milestones.filter((x) => x.id !== m.id))} className="text-faint hover:text-accent2">
                        <X size={14} />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
              </VoiceFieldWrap>
            )}
            <div>
              <div className="text-[12px] font-semibold uppercase tracking-[0.16em] text-faint">Süreç panosu</div>
              <p className="mt-1 text-[12px] text-faint">
                Aklına gelen adımı veya fikri anında yaz; sonra sıraya koy, bitirdikçe işaretle.
              </p>
              {editMode && (
                <div className="mt-2 flex gap-2">
                  <Input
                    value={newProcessTask}
                    onChange={(e) => setNewProcessTask(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && addProcessTask()}
                    placeholder="Örn. renk paletini seç, logo taslağı çiz, 3 rakip incele…"
                  />
                  <Button variant="soft" size="icon" onClick={addProcessTask}>
                    <Plus size={16} />
                  </Button>
                </div>
              )}
              {processTasks.length > 0 && (
                <div className="mt-3 space-y-2">
                  {processTasks.map((t) => (
                    <div key={t.id} className="flex items-center gap-2.5 border-b border-line py-2">
                      <button
                        onClick={() => toggleProcessTask(t.id)}
                        className={cn(
                          "grid h-5 w-5 place-items-center rounded-md border transition-colors",
                          t.done ? "border-accent bg-accent/15 text-accent" : "border-line2 text-transparent hover:border-accent"
                        )}
                      >
                        <Check size={13} />
                      </button>
                      <span className={cn("flex-1 text-[14.5px]", t.done && "line-through text-muted")}>{t.title}</span>
                      {editMode && (
                        <button onClick={() => removeProcessTask(t.id)} className="text-faint hover:text-accent2">
                          <X size={14} />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
              {processTasks.length > 0 && (
                <p className="mt-2 text-[11px] text-faint">
                  {processTasks.filter((t) => t.done).length}/{processTasks.length} tamamlandı
                </p>
              )}
            </div>
            <VoiceFieldWrap fieldId="tags">
            <div>
              <div className="text-[12px] font-semibold uppercase tracking-[0.16em] text-faint">Etiketler</div>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {p.tags.map((t) => (
                  <span key={t} className="inline-flex items-center gap-1 rounded-full border border-line bg-panel2/60 px-2 py-0.5 text-[12px]">
                    <TagIcon size={11} className="text-faint" /> {t}
                    {editMode && (
                      <button onClick={() => set("tags", p.tags.filter((x) => x !== t))} className="text-faint hover:text-accent2">
                        <X size={12} />
                      </button>
                    )}
                  </span>
                ))}
              </div>
              {editMode && (
                <div className="mt-2 flex gap-2">
                  <Input value={newTag} onChange={(e) => setNewTag(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addTag(); } }} placeholder="etiket ekle" />
                  <Button variant="soft" size="icon" onClick={addTag}>
                    <Plus size={16} />
                  </Button>
                </div>
              )}
            </div>
            </VoiceFieldWrap>
          </div>
        );
      case "media": {
        const files = (p.attachments ?? []).filter((a) => a.kind !== "note" && a.kind !== "link");
        const removeAsset = (id: string) =>
          updateProject(p.id, { attachments: p.attachments.filter((a) => a.id !== id) });

        return (
          <div className="space-y-5">
            <label
              onDragOver={(e) => {
                e.preventDefault();
                setMediaDragOver(true);
              }}
              onDragLeave={() => setMediaDragOver(false)}
              onDrop={(e) => {
                e.preventDefault();
                setMediaDragOver(false);
                void onFileUpload(e.dataTransfer.files);
              }}
              className={cn(
                "flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border border-dashed px-4 py-10 text-center transition-colors",
                mediaDragOver
                  ? "border-accent/50 bg-accent/10 text-ink"
                  : "border-line2 bg-canvas2/40 text-muted hover:border-accent/35 hover:bg-canvas2/60 hover:text-ink",
                uploadState.loading && "pointer-events-none opacity-60"
              )}
            >
              {uploadState.loading ? <Spinner className="h-6 w-6" /> : <UploadCloud size={22} className="text-accent" />}
              <span className="text-[14px] font-medium text-ink">{t("project.addFile")}</span>
              <span className="text-[12px] text-faint">{t("project.addFileHint")}</span>
              <input
                type="file"
                multiple
                accept="image/*,.pdf,.doc,.docx,.ppt,.pptx,.txt,.svg,.xlsx,.csv"
                className="hidden"
                disabled={uploadState.loading}
                onChange={(e) => {
                  void onFileUpload(e.target.files);
                  e.target.value = "";
                }}
              />
            </label>

            {uploadState.msg && (
              <p className={cn("text-[13px]", uploadState.ok ? "text-good" : "text-accent2")}>
                {uploadState.msg}
              </p>
            )}

            {files.length === 0 ? (
              <p className="py-6 text-center text-[13px] text-faint">{t("project.noFiles")}</p>
            ) : (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {files.map((asset) => (
                  <MediaFileCard
                    key={asset.id}
                    asset={asset}
                    onRemove={editMode ? () => removeAsset(asset.id) : undefined}
                  />
                ))}
              </div>
            )}
          </div>
        );
      }
      case "notes":
        return (
          <EditableBlock
            editing={editMode}
            fieldId="notes"
            label="Notlar"
            value={p.notes}
            placeholder="Projeyle ilgili gözlem, karar gerekçesi, kullanıcı geri bildirimi, sonraki versiyon notları…"
            onChange={(v) => set("notes", v)}
            hidden={hiddenFields.includes("notes")}
            onDelete={() => setConfirmFieldDelete({ id: "notes", isCustom: false, label: "Notlar" })}
            minHeight="min-h-[220px]"
          />
        );
      case "ai": {
        const dataStr = (p.description || "") + (p.problem || "") + (p.solution || "") + (p.audience || "") + (p.notes || "") + (p.revenueModel || "") + (p.successMetric || "") + (p.positioning || "") + (p.assumptions || "");
        const hasData = dataStr.length > 20;
        
        if (!hasData) {
          return (
            <div className="rounded-2xl border border-line bg-canvas2/35 p-8 text-center shadow-soft animate-in fade-in">
              <Bot size={28} className="mx-auto mb-3 text-faint" />
              <h3 className="text-sm font-semibold text-ink">Yeterli veri yok</h3>
              <p className="mt-2 mx-auto max-w-sm text-[13px] leading-relaxed text-muted">
                Proje vizyonu, hedef kitle veya pazar analizi bölümlerine yeterli veri girildiğinde Cyllog otomatik olarak sistem açıkları için analiz yapacaktır.
              </p>
            </div>
          );
        }

        return (
          <AIPanel
            title="Cyllog Analizi"
            description="Projenin güncel ilerlemesi, eksik metrikleri ve pazar riskleri üzerinden otomatik sentez."
            autoRun
            accent={p.accent}
            run={() => projectCoach(settings, p)}
          />
        );
      }
      default:
        return null;
    }
  }
}

function SectionTabBar({
  sections,
  activeId,
  onSelect,
  onShowList,
}: {
  sections: { id: string; label: string }[];
  activeId: string;
  onSelect: (id: string) => void;
  onShowList: () => void;
}) {
  return (
    <div className="flex items-center gap-2">
      <button
        type="button"
        onClick={onShowList}
        className="shrink-0 rounded-lg border border-line bg-panel/80 px-2.5 py-1.5 text-[11px] font-semibold text-muted transition-colors hover:border-accent/30 hover:text-ink"
      >
        Bölümler
      </button>
      <div className="flex flex-1 gap-1.5 overflow-x-auto [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {sections.map((section) => {
          const active = section.id === activeId;
          return (
            <button
              key={section.id}
              type="button"
              onClick={() => onSelect(section.id)}
              className={cn(
                "shrink-0 rounded-full border px-3 py-1.5 text-[12px] font-medium transition-colors",
                active
                  ? "border-accent/30 bg-accent/12 text-accent"
                  : "border-line/70 bg-panel/50 text-muted hover:border-accent/20 hover:text-ink"
              )}
            >
              {section.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function NotionContent({
  section,
  guide,
  editMode,
  compact,
  render,
}: {
  section: SectionId;
  guide: ReturnType<typeof projectGuide>;
  editMode: boolean;
  compact?: boolean;
  render: () => React.ReactNode;
}) {
  const { t } = useI18n();
  const label = SECTION_I18N[section] ? t(SECTION_I18N[section]!) : sectionLabel(section);
  const title = SECTION_I18N[section] ? t(SECTION_I18N[section]!) : sectionTitle(section, guide);
  const subtitle =
    section === "media"
      ? t("project.mediaSubtitle")
      : sectionSubtitle(section, guide);
  return (
    <article className="mx-auto w-full max-w-3xl animate-fade">
      <header className={cn("mb-8", compact && "mb-5 lg:mb-8")}>
        <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-accent/80">
          {label}
        </div>
        <h1
          className={cn(
            "mt-2 font-display font-semibold leading-[1.1] tracking-[-0.04em]",
            compact ? "text-2xl lg:text-4xl" : "text-4xl"
          )}
        >
          {title}
        </h1>
        {subtitle && (
          <p className={cn("mt-3 leading-relaxed text-muted", compact ? "text-[14px] lg:text-[15px]" : "text-[15px]")}>
            {subtitle}
          </p>
        )}
        {!editMode && (
          <div className="mt-4 inline-flex items-center gap-2 rounded-full border border-line bg-canvas2/45 px-3 py-1 text-[11px] text-faint">
            sunum görünümü
          </div>
        )}
      </header>
      <div className="space-y-7 text-[15.5px] leading-relaxed text-ink/90">{render()}</div>
    </article>
  );
}

/** Auto-grow textarea without collapsing layout and jumping scroll position. */
function EditableBlock({
  fieldId,
  editing,
  label,
  value,
  placeholder,
  onChange,
  onDelete,
  hidden,
  className,
  minHeight,
}: {
  fieldId?: string;
  editing: boolean;
  label: string;
  value: string;
  placeholder: string;
  onChange: (value: string) => void;
  onDelete?: () => void;
  hidden?: boolean;
  className?: string;
  minHeight?: string;
}) {
  const titleRef = useRef<HTMLInputElement>(null);

  if (hidden) return null;

  return (
    <VoiceFieldWrap fieldId={fieldId}>
      <section className={cn("relative", className)}>
      <div className="flex items-center gap-2">
        <span className="h-4 w-[3px] rounded-full bg-accent/80 shrink-0" />
        {editing ? (
          <input
            ref={titleRef}
            defaultValue={label}
            spellCheck={false}
            className="text-[14px] font-bold text-ink/90 bg-transparent border-none p-0 focus:outline-none focus:ring-0 w-full"
            onBlur={(e) => {
              if (!e.target.value.trim() && !value.trim() && onDelete) {
                onDelete();
              }
            }}
          />
        ) : (
          <h2 className="text-[14px] font-bold text-ink/90">{label}</h2>
        )}
      </div>
      {editing ? (
        <div className="mt-1.5 pl-[11px]">
          <AutoGrowTextarea
            value={value}
            spellCheck={false}
            onChange={(e) => onChange(e.target.value)}
            onBlur={(e) => {
              const titleEmpty = titleRef.current ? !titleRef.current.value.trim() : false;
              if (!e.target.value.trim() && titleEmpty && onDelete) {
                onDelete();
              }
            }}
            placeholder={placeholder}
            className={cn(
              "text-[15.5px] leading-relaxed text-ink/90 placeholder:text-muted/50",
              minHeight
            )}
          />
        </div>
      ) : (
        <p className="mt-1.5 pl-[11px] text-[15.5px] leading-relaxed text-ink/90 whitespace-pre-wrap">
          {value.trim() || "—"}
        </p>
      )}
      </section>
    </VoiceFieldWrap>
  );
}

function MediaFileCard({
  asset,
  onRemove,
}: {
  asset: ProjectAttachment;
  onRemove?: () => void;
}) {
  const [url, setUrl] = useState(asset.url);
  const [broken, setBroken] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const path = asset.storagePath || storagePathFromUrl(asset.url);
    if (!path) return;
    void getAttachmentAccessUrl(path).then((signed) => {
      if (!cancelled && signed) {
        setUrl(signed);
        setBroken(false);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [asset.storagePath, asset.url]);

  const isImage = asset.kind === "image";
  const isAudio = asset.kind === "audio";
  const Icon = isAudio ? Mic : isImage ? ImageIcon : FileText;

  return (
    <div className="group relative overflow-hidden rounded-xl border border-line bg-panel2/40">
      {isImage && url && !broken ? (
        <a href={url} target="_blank" rel="noreferrer" className="block">
          <img
            src={url}
            alt={asset.title}
            className="aspect-square w-full object-cover"
            onError={() => setBroken(true)}
          />
        </a>
      ) : isAudio ? (
        <div className="space-y-2 p-3">
          <div className="flex items-center gap-2 text-[12px] font-medium text-ink">
            <Mic size={14} className="text-accent" />
            <span className="truncate">{asset.title}</span>
          </div>
          {url ? <audio controls preload="metadata" className="w-full" src={url} /> : null}
          {asset.content ? (
            <p className="line-clamp-3 text-[11px] leading-relaxed text-muted">{asset.content}</p>
          ) : null}
        </div>
      ) : (
        <a
          href={url || undefined}
          target="_blank"
          rel="noreferrer"
          className="flex aspect-square flex-col items-center justify-center gap-2 p-3 text-center hover:bg-canvas2/50"
        >
          <span className="grid h-12 w-12 place-items-center rounded-xl border border-line bg-canvas2 text-accent">
            <Icon size={22} />
          </span>
          <span className="line-clamp-2 w-full text-[12px] font-medium text-ink">{asset.title}</span>
          <span className="text-[11px] text-faint">
            {asset.sizeKb ? `${asset.sizeKb} KB` : "PDF"}
            {url ? " · ↗" : ""}
          </span>
        </a>
      )}

      {isImage && (
        <div className="flex items-center justify-between gap-1 border-t border-line/60 px-2 py-1.5">
          <span className="truncate text-[11px] text-muted">{asset.title}</span>
        </div>
      )}

      {onRemove && (
        <button
          type="button"
          onClick={onRemove}
          className="absolute right-1.5 top-1.5 grid h-7 w-7 place-items-center rounded-lg border border-line bg-panel/95 text-faint opacity-0 shadow-sm transition-opacity hover:text-accent2 group-hover:opacity-100"
          aria-label="Kaldır"
        >
          <X size={14} />
        </button>
      )}
    </div>
  );
}

function AmbientProjectShapes({ accent }: { accent: string }) {
  return (
    <div className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
      <div className="absolute left-[8%] top-[16%] h-40 w-56 rounded-[32px] border border-white/6 bg-white/[0.02] shadow-[0_30px_80px_-50px_rgba(96,165,250,.45)] [animation:floatA_16s_ease-in-out_infinite]" />
      <div className="absolute right-[10%] top-[24%] h-28 w-44 rounded-[26px] border bg-white/[0.02] [animation:floatB_18s_ease-in-out_infinite]" style={{ borderColor: `${accent}22` }} />
      <div className="absolute left-[22%] bottom-[14%] h-32 w-52 rounded-[28px] border border-white/6 bg-white/[0.02] [animation:floatC_20s_ease-in-out_infinite]" />
    </div>
  );
}

function cryptoId(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

function sectionLabel(section: SectionId): string {
  if (section === "vision") return "Amaç & vizyon";
  if (section === "segment") return "Segment & bağlam";
  if (section === "market") return "Pazar analizi";
  if (section === "competitors") return "Rakip analizi";
  if (section === "finance") return "Bütçe & finansman";
  if (section === "marketing") return "Pazarlama & reklam";
  if (section === "ops") return "Yürütme sistemi";
  if (section === "metrics") return "Metrikler";
  if (section === "materials") return "Kaynaklar & kontrol";
  if (section === "media") return "Belge & döküman";
  if (section === "notes") return "Notlar";
  if (section === "ai") return "Cyllog yorumu";
  return "Bölüm";
}

function sectionTitle(section: SectionId, guide: ReturnType<typeof projectGuide>): string {
  if (section === "vision") return "Amaç & vizyon";
  if (section === "segment") return guide.segmentTitle;
  if (section === "market") return "Pazar analizi";
  if (section === "competitors") return "Rakip analizi";
  if (section === "finance") return "Bütçe & finansman";
  if (section === "marketing") return "Pazarlama & reklam";
  if (section === "ops") return "Yürütme sistemi";
  if (section === "metrics") return "Metrikler";
  if (section === "materials") return "Kaynaklar & kontrol";
  if (section === "media") return "Belge & döküman";
  if (section === "notes") return "Notlar";
  return "Cyllog yorumu";
}

function sectionSubtitle(section: SectionId, guide: ReturnType<typeof projectGuide>): string {
  if (section === "vision") return "bağlam, çıktı ve pozisyonlama";
  if (section === "segment") return guide.segmentSubtitle;
  if (section === "market") return "talep, alternatifler ve fırsat penceresi";
  if (section === "competitors") return "doğrudan / dolaylı rakipler ve farklılaşma";
  if (section === "finance") return "maliyet, zaman ve kaynak görünürlüğü";
  if (section === "marketing") return "kanal, mesaj ve ilk test kampanyası";
  if (section === "ops") return "ilerleme, kilometre taşları, süreç panosu ve etiketler";
  if (section === "metrics") return "başarı sinyalleri ve risk göstergeleri";
  if (section === "materials") return "hazırlık listesi, rezervasyon, kaynak ve kontrol";
  if (section === "media") return "PDF, görsel ve proje dosyaları";
  if (section === "notes") return "karar gerekçesi, sahadan gözlem, ek düşünceler";
  return "kayıttan türetilen ikinci bakış";
}
