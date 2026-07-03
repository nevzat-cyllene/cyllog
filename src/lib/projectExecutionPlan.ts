import type { Project, ProjectType, Settings } from "./types";

export const EXECUTION_FIELD_KEYS = [
  "exec-summary",
  "exec-discovery",
  "exec-design",
  "exec-build",
  "exec-qa-launch",
  "exec-roles",
  "exec-tools",
] as const;

export type ExecutionFieldKey = (typeof EXECUTION_FIELD_KEYS)[number];

export interface ExecutionFieldDef {
  key: ExecutionFieldKey;
  label: string;
  placeholder: string;
}

const DEFAULT_LABELS: Record<ExecutionFieldKey, { label: string; placeholder: string }> = {
  "exec-summary": {
    label: "Yürütme özeti",
    placeholder: "3–5 fazlı genel plan: keşif → tasarım → üretim → lansman…",
  },
  "exec-discovery": {
    label: "Keşif & araştırma",
    placeholder: "Amaç | Kim yapar | Nasıl | Araçlar | Çıktılar | Tahmini süre",
  },
  "exec-design": {
    label: "Tasarım (UX/UI)",
    placeholder: "Wireframe, tasarım sistemi, Figma, kullanıcı testi, erişilebilirlik…",
  },
  "exec-build": {
    label: "Geliştirme / üretim",
    placeholder: "Platform, dil, framework, repo, mimari, CI/CD…",
  },
  "exec-qa-launch": {
    label: "Test & lansman",
    placeholder: "QA, deploy, izleme, geri bildirim döngüsü…",
  },
  "exec-roles": {
    label: "Roller & sorumluluklar",
    placeholder: "Kurucu, tasarımcı, geliştirici, pazarlama — solo projede kim ne yapar?",
  },
  "exec-tools": {
    label: "Araç envanteri",
    placeholder: "Kategori → araç → amaç (Notion, Figma, GitHub, Vercel…)",
  },
};

const TYPE_OVERRIDES: Partial<
  Record<ProjectType, Partial<Record<ExecutionFieldKey, { label: string; placeholder: string }>>>
> = {
  writing: {
    "exec-discovery": {
      label: "Araştırma & kaynak tarama",
      placeholder: "Kaynaklar, röportaj, arşiv, okuma listesi — kim, nasıl, hangi araçlar?",
    },
    "exec-design": {
      label: "Anlatı & yapı tasarımı",
      placeholder: "Bölüm planı, ton, anlatı akışı, taslak şablonu…",
    },
    "exec-build": {
      label: "Yazım & düzenleme",
      placeholder: "Yazım aracı, editör, versiyonlama, yayın formatı…",
    },
  },
  event: {
    "exec-discovery": {
      label: "Mekân & katılımcı araştırması",
      placeholder: "Mekân seçimi, kapasite, bütçe, katılımcı profili…",
    },
    "exec-design": {
      label: "Program & deneyim tasarımı",
      placeholder: "Akış, oturum planı, materyaller, rol dağılımı…",
    },
    "exec-build": {
      label: "Lojistik & hazırlık",
      placeholder: "Rezervasyon, ekipman, davetiye, catering…",
    },
  },
  workshop: {
    "exec-discovery": {
      label: "Katılımcı & ihtiyaç analizi",
      placeholder: "Hedef kitle, ön anket, beklenti haritası…",
    },
    "exec-design": {
      label: "Atölye akış tasarımı",
      placeholder: "Modüller, egzersizler, materyaller, zamanlama…",
    },
  },
  travel: {
    "exec-discovery": {
      label: "Rota & bütçe araştırması",
      placeholder: "Destinasyon, sezon, ulaşım, konaklama karşılaştırması…",
    },
    "exec-design": {
      label: "Günlük plan tasarımı",
      placeholder: "Gün gün rota, tempo, rezervasyon önceliği…",
    },
    "exec-build": {
      label: "Rezervasyon & hazırlık",
      placeholder: "Bilet, otel, vize, sigorta, paketleme…",
    },
  },
  web: {
    "exec-build": {
      label: "Site geliştirme",
      placeholder: "CMS veya statik site, hosting, domain, SEO altyapısı…",
    },
  },
};

export function executionFieldDefs(type: ProjectType): ExecutionFieldDef[] {
  const overrides = TYPE_OVERRIDES[type] ?? {};
  return EXECUTION_FIELD_KEYS.map((key) => ({
    key,
    label: overrides[key]?.label ?? DEFAULT_LABELS[key].label,
    placeholder: overrides[key]?.placeholder ?? DEFAULT_LABELS[key].placeholder,
  }));
}

export function isExecutionPlanEmpty(sectionData: Record<string, string> | undefined): boolean {
  const data = sectionData ?? {};
  return !EXECUTION_FIELD_KEYS.some((key) => (data[key] ?? "").trim().length > 20);
}

export function mergeTechIntoExecBuild(sectionData: Record<string, string>): Record<string, string> {
  const out = { ...sectionData };
  const tech = (out.tech ?? "").trim();
  if (tech && !(out["exec-build"] ?? "").trim()) {
    out["exec-build"] = tech;
  }
  return out;
}

export const EXECUTION_PLAN_RULES = `TASARIM & UYGULAMA PLANI (exec-* alanları — accept durumunda ZORUNLU):
- sectionData["exec-summary"]: 3–5 fazlı yürütme özeti (keşif → tasarım → üretim → lansman).
- sectionData["exec-discovery"]: Amaç, Kim yapar, Nasıl (adım adım), Araçlar (en az 3 somut araç), Çıktılar, Tahmini süre.
- sectionData["exec-design"]: UX/UI veya proje tipine uygun tasarım fazı — wireframe, Figma, tasarım sistemi, referans uygulamalar.
- sectionData["exec-build"]: Platform (web/iOS/Android), dil, framework, repo yapısı, mimari, CI/CD — somut stack öner.
- sectionData["exec-qa-launch"]: Test planı, deploy, izleme (analytics), geri bildirim döngüsü.
- sectionData["exec-roles"]: Rol matrisi — solo projede "Kurucu (sen)" ile başla; ekip varsa görev dağılımı.
- sectionData["exec-tools"]: Araç envanteri — kategori → araç → amaç (Notion, Figma, GitHub, Vercel, Typeform vb.).
- Her exec-* alanı en az 4 madde içermeli; varsayımlar "Varsayım:" ile işaretlensin.
- milestones: ilk 2 adım discovery/design fazına denk gelsin.
- tech alanı kullanılıyorsa exec-build ile uyumlu olsun.`;

export function executionPlanSchemaSnippet(): string {
  return EXECUTION_FIELD_KEYS.map((k) => `    "${k}": ""`).join(",\n");
}

export function buildExecutionPlanPrompt(project: Project): string {
  const sd = project.sectionData ?? {};
  return (
    `Proje: ${project.title}\n` +
    `Tür: ${project.type}\n` +
    `Özet: ${project.pitch || project.description}\n` +
    `Problem: ${project.problem}\n` +
    `Çözüm: ${project.solution}\n` +
    `Hedef kitle: ${project.audience}\n` +
    `Pazar: ${sd["market-size"] ?? ""}\n` +
    `Rakipler: ${sd["direct-competitors"] ?? ""}\n` +
    `Kilometre taşları: ${project.milestones.map((m) => m.title).join("; ")}\n` +
    `Bütçe kalemleri: ${project.budgetItems.map((b) => b.label).join("; ")}\n` +
    `Mevcut tech notu: ${sd.tech ?? ""}`
  );
}

export function parseExecutionPlanJson(raw: string): Record<string, string> | null {
  const trimmed = raw.trim();
  const match = trimmed.match(/\{[\s\S]*\}/);
  if (!match) return null;
  try {
    const parsed = JSON.parse(match[0]) as Record<string, unknown>;
    const sectionData =
      parsed.sectionData && typeof parsed.sectionData === "object"
        ? (parsed.sectionData as Record<string, unknown>)
        : parsed;
    const out: Record<string, string> = {};
    for (const key of EXECUTION_FIELD_KEYS) {
      const val = sectionData[key];
      if (typeof val === "string" && val.trim()) out[key] = val.trim();
    }
    return Object.keys(out).length ? out : null;
  } catch {
    return null;
  }
}

export function localExecutionPlanFallback(project: Project): Record<string, string> {
  const type = project.type;
  const title = project.title;
  return {
    "exec-summary": `1) Keşif — ${title} için pazar ve kullanıcı ihtiyacını doğrula.\n2) Tasarım — akış, arayüz veya deneyim taslağını netleştir.\n3) Üretim — MVP veya ilk sürümü inşa et.\n4) Lansman — test et, yayınla, geri bildirim topla.`,
    "exec-discovery": `Amaç: Problem ve hedef kitlenin doğrulanması.\nKim: Kurucu (sen).\nNasıl: 5 hedef kullanıcı görüşmesi, rakip inceleme, kısa anket.\nAraçlar: Google Forms, LinkedIn, Notion.\nÇıktı: Görüşme notları + öncelik listesi.\nSüre: Varsayım: 1–2 hafta.`,
    "exec-design": `Amaç: Kullanıcı deneyimi ve görsel dil.\nKim: Kurucu veya freelance tasarımcı.\nNasıl: Wireframe → mockup → prototip.\nAraçlar: Figma, referans uygulama incelemesi.\nÇıktı: Tıklanabilir prototip veya sayfa haritası.\nSüre: Varsayım: 1 hafta.`,
    "exec-build": `Amaç: ${type === "saas" || type === "app" ? "Çalışan MVP" : "İlk teslim sürümü"}.\nKim: Kurucu / geliştirici.\nNasıl: Repo kur → temel modüller → test.\nAraçlar: GitHub, Vercel/Netlify, ${type === "app" ? "Flutter veya React Native" : "React + Vite"}.\nÇıktı: Deploy edilmiş demo.\nSüre: Varsayım: 2–4 hafta.`,
    "exec-qa-launch": `Amaç: Kalite kontrolü ve ilk kullanıcıya ulaşma.\nKim: Kurucu.\nNasıl: Manuel test → beta kullanıcı → düzeltme → yayın.\nAraçlar: TestFlight/Play Console veya staging URL, basit analytics.\nÇıktı: Lansman + ilk metrikler.\nSüre: Varsayım: 3–5 gün.`,
    "exec-roles": `Kurucu: Strateji, keşif, koordinasyon.\nTasarım: UX/UI (sen veya outsource).\nGeliştirme: MVP kodlama.\nPazarlama: İlk kullanıcı edinimi.`,
    "exec-tools": `Planlama: Notion veya Cyllog\nTasarım: Figma\nKod: GitHub + VS Code/Cursor\nDeploy: Vercel\nİletişim: Google Meet, WhatsApp`,
  };
}
