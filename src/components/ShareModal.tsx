import { useMemo, useState } from "react";
import {
  Check,
  Copy,
  Download,
  Link2,
  Printer,
  Share2,
} from "lucide-react";
import type { Project } from "../lib/types";
import { STATUS_META, TYPE_META } from "../lib/content";
import { formatLong } from "../lib/date";
import { Button, Modal, Segmented } from "./ui";

type Level = "brief" | "pitch" | "full";

function money(n: number | null, cur: string): string {
  if (n == null) return "—";
  return `${n.toLocaleString("tr-TR")} ${cur}`;
}

export function ShareModal({
  open,
  project,
  onClose,
}: {
  open: boolean;
  project: Project | null;
  onClose: () => void;
}) {
  const [level, setLevel] = useState<Level>("pitch");
  const [copied, setCopied] = useState(false);

  const text = useMemo(() => buildShareText(project, level), [project, level]);

  if (!project) return null;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      /* ignore */
    }
  };

  const download = () => {
    const blob = new Blob([text], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${slug(project.title)}-${level}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const print = () => {
    const w = window.open("", "_blank", "width=720,height=900");
    if (!w) return;
    w.document.write(
      `<html><head><title>${escape(project.title)}</title>
      <meta charset="utf-8"/>
      <style>
        body{font:15px/1.6 -apple-system,Segoe UI,Roboto,Inter,sans-serif;color:#171717;max-width:680px;margin:48px auto;padding:0 24px}
        h1{font-size:26px;margin:0 0 4px} h2{font-size:13px;text-transform:uppercase;letter-spacing:.06em;color:#888;margin:24px 0 6px}
        .tag{display:inline-block;background:#f1f1ef;border-radius:999px;padding:2px 10px;font-size:12px;margin:2px}
        .meta{color:#666;font-size:13px;margin-bottom:8px}
        hr{border:0;border-top:1px solid #eee;margin:20px 0}
      </style></head><body>${toHtml(project, level)}</body></html>`
    );
    w.document.close();
    w.focus();
    setTimeout(() => w.print(), 250);
  };

  return (
    <Modal open={open} onClose={onClose} size="lg">
      <div className="max-h-[88vh] overflow-y-auto px-5 pb-5 pt-6 sm:px-7">
        <div className="mb-1 flex items-center gap-2">
          <Share2 size={18} className="text-accent" />
          <h2 className="text-lg font-semibold">Projeyi Paylaş</h2>
        </div>
        <p className="mb-5 text-[13px] text-faint">
          Ne kadarını göndereceğini seç. Veri cihazında kalır — sadece senin seçtiğin metni kopyalar/PDF yapar.
        </p>

        <Segmented<Level>
          value={level}
          onChange={setLevel}
          options={[
            { value: "brief", label: "Kısa" },
            { value: "pitch", label: "Pitch" },
            { value: "full", label: "Tümü" },
          ]}
        />

        <div className="mt-4">
          <p className="mb-1.5 text-[12px] text-faint">
            {level === "brief" && "Yalnızca başlık + tek cümlelik fikir."}
            {level === "pitch" && "Başlık, problem, çözüm, hedef kitle ve gelir modeli."}
            {level === "full" && "Tüm detaylar: bütçe, kilometretaşları, ilerleme ve bağlantılar."}
          </p>
          <pre className="max-h-[300px] overflow-auto whitespace-pre-wrap rounded-xl border border-line bg-canvas2 p-4 font-sans text-[13px] leading-relaxed text-muted">
            {text}
          </pre>
        </div>

        <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-line pt-4">
          <Button variant="primary" size="md" onClick={copy}>
            {copied ? <Check size={16} /> : <Copy size={16} />}
            {copied ? "Kopyalandı" : "Metni kopyala"}
          </Button>
          <Button variant="outline" size="md" onClick={print}>
            <Printer size={16} /> PDF / Yazdır
          </Button>
          <Button variant="outline" size="md" onClick={download}>
            <Download size={16} /> .md indir
          </Button>
          <span className="ml-auto inline-flex items-center gap-1.5 text-[11px] text-faint">
            <Link2 size={13} /> Paylaşılan canlı link yok (backend gerektirir) — güvenli kopya/PDF yeterli.
          </span>
        </div>
      </div>
    </Modal>
  );
}

function buildShareText(p: Project | null, level: Level): string {
  if (!p) return "";
  const status = STATUS_META[p.status].label;
  const type = TYPE_META[p.type];
  const lines: string[] = [];

  if (level === "brief") {
    lines.push(`# ${p.title || "İsimsiz Proje"}`);
    if (p.pitch) lines.push(p.pitch);
    lines.push(`\n_Durum: ${status} · ${type}_`);
    return lines.join("\n").trim();
  }

  lines.push(`# ${p.title || "İsimsiz Proje"}`);
  if (p.pitch) lines.push(`\n> ${p.pitch}`);
  lines.push(`\n**Tür:** ${type}  ·  **Durum:** ${status}`);
  if (p.deadline) lines.push(`**Hedef tarih:** ${formatLong(p.deadline)}`);

  lines.push("\n## Problem");
  lines.push(p.problem || "—");

  lines.push("\n## Çözüm");
  lines.push(p.solution || (p.description || "—"));

  if (p.audience) {
    lines.push("\n## Hedef Kitle");
    lines.push(p.audience);
  }
  if (p.revenueModel) {
    lines.push("\n## Gelir Modeli");
    lines.push(p.revenueModel);
  }

  if (level === "full") {
    if (p.budget != null || p.spent != null) {
      lines.push("\n## Bütçe");
      lines.push(`- Toplam: ${money(p.budget, p.currency)}`);
      lines.push(`- Harcanan: ${money(p.spent, p.currency)}`);
    }
    if (p.milestones.length) {
      lines.push("\n## Kilometretaşları");
      p.milestones.forEach((m) =>
        lines.push(`- [${m.done ? "x" : " "}] ${m.title}`)
      );
    }
    if (p.progress) lines.push(`\n**İlerleme:** %${p.progress}`);
    if (p.links.length) {
      lines.push("\n## Bağlantılar");
      p.links.forEach((l) => lines.push(`- [${l.label || l.url}](${l.url})`));
    }
  }
  return lines.join("\n").trim();
}

function toHtml(p: Project, level: Level): string {
  const md = buildShareText(p, level);
  return md
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/^# (.+)$/gm, "<h1>$1</h1>")
    .replace(/^> (.+)$/gm, "<blockquote style='color:#555;border-left:3px solid #f5a524;padding-left:12px;margin:8px 0'>$1</blockquote>")
    .replace(/^## (.+)$/gm, "<h2>$1</h2>")
    .replace(/^\*\*(.+?)\*\*\*/g, "<div class='meta'>$1</div>")
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/^- \[x\] (.+)$/gm, "<div>☑ $1</div>")
    .replace(/^- \[ \] (.+)$/gm, "<div>☐ $1</div>")
    .replace(/^- (.+)$/gm, "<div>• $1</div>")
    .replace(/\n{2,}/g, "<hr/>");
}

function slug(s: string): string {
  return (
    (s || "proje")
      .toLowerCase()
      .replace(/ç/g, "c").replace(/ğ/g, "g").replace(/ı/g, "i")
      .replace(/ö/g, "o").replace(/ş/g, "s").replace(/ü/g, "u")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") || "proje"
  );
}

function escape(s: string): string {
  return (s || "").replace(/</g, "&lt;");
}
