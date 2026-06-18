import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowRight, Check, ChevronDown, FolderPlus } from "lucide-react";
import type { Project, ProjectType } from "../lib/types";
import { Button, Card, Field, Input, Modal } from "./ui";
import { PROJECT_TYPE_OPTIONS, TYPE_META } from "../lib/content";
import { projectGuide } from "../lib/projectGuides";
import { cn } from "../utils/cn";

export function NewProjectWizard({
  open,
  onClose,
  onCreate,
}: {
  open: boolean;
  onClose: () => void;
  onCreate: (partial: Partial<Project>) => void;
}) {
  const [type, setType] = useState<ProjectType>("other");
  const [title, setTitle] = useState("");
  const guide = useMemo(() => projectGuide(type), [type]);

  useEffect(() => {
    if (!open) return;
    setType("other");
    setTitle("");
  }, [open]);

  const create = () => {
    const cleanTitle = title.trim();
    if (!cleanTitle) return;
    onCreate({
      title: cleanTitle,
      type,
      pitch: "",
      description: "",
      problem: "",
      solution: "",
      audience: "",
      revenueModel: "",
      successMetric: "",
      assumptions: "",
      positioning: "",
      sectionData: {},
      logo: "",
      tagline: "",
      status: "idea",
      progress: 0,
      tags: [],
      milestones: [],
      links: [],
      attachments: [],
      budgetItems: [],
      notes: "",
    });
    onClose();
  };

  return (
    <Modal open={open} onClose={onClose} size="lg">
      <div className="px-5 pb-5 pt-6 sm:px-7">
        <div className="mb-1 flex items-center gap-2">
          <FolderPlus size={18} className="text-accent" />
          <h2 className="text-lg font-semibold">Yeni proje oluştur</h2>
        </div>
        <p className="mb-5 text-[13px] text-faint">Proje adını ve türünü seç. Devam edince proje sunum ekranı açılır.</p>

        <Card className="p-5 sm:p-6">
          <div className="grid gap-4 lg:grid-cols-2">
            <Field label="Proje adı">
              <Input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && title.trim() && create()}
                placeholder="Projeniz için bir isim yazınız"
              />
            </Field>
            <Field label="Proje türü">
              <ProjectTypeDropdown value={type} onChange={setType} />
            </Field>
          </div>

          <div className="mt-5 rounded-2xl border border-line bg-canvas2/45 p-4">
            <div className="text-[12px] font-semibold uppercase tracking-wide text-faint">Seçilen yapı</div>
            <div className="mt-1 text-sm font-medium text-ink">{TYPE_META[type]}</div>
            <p className="mt-2 text-[13px] leading-relaxed text-muted">{guide.intro}</p>
          </div>

          <div className="mt-5 flex justify-end gap-2 border-t border-line pt-4">
            <Button variant="ghost" size="md" onClick={onClose}>Vazgeç</Button>
            <Button variant="primary" size="md" onClick={create} disabled={!title.trim()}>
              <ArrowRight size={15} /> Devam et
            </Button>
          </div>
        </Card>
      </div>
    </Modal>
  );
}

function ProjectTypeDropdown({
  value,
  onChange,
}: {
  value: ProjectType;
  onChange: (value: ProjectType) => void;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDown = (event: MouseEvent) => {
      if (!ref.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, []);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex h-11 w-full items-center justify-between rounded-xl border border-line bg-canvas2/90 px-3.5 text-left text-sm text-ink transition-all hover:border-accent/30 focus:border-accent/60 focus:ring-2 focus:ring-accent/15"
      >
        <span>{TYPE_META[value]}</span>
        <ChevronDown size={16} className={cn("text-faint transition-transform", open && "rotate-180")} />
      </button>
      {open && (
        <div className="absolute left-0 right-0 top-12 z-[80] max-h-[320px] overflow-y-auto rounded-2xl border border-line bg-panel p-1.5 shadow-[0_24px_80px_-34px_rgba(2,8,23,.65)]">
          {PROJECT_TYPE_OPTIONS.map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => {
                onChange(item);
                setOpen(false);
              }}
              className={cn(
                "flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left text-sm transition-colors",
                item === value ? "bg-accent/10 text-ink" : "text-muted hover:bg-panel2 hover:text-ink"
              )}
            >
              <span>{TYPE_META[item]}</span>
              {item === value && <Check size={14} className="text-accent" />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}