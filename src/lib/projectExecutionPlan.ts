import type { Project, ProjectType } from "./types";

export const EXECUTION_FIELD_KEYS = [
  "exec-summary",
  "exec-discovery",
  "exec-design",
  "exec-build",
  "exec-qa-launch",
  "exec-tools",
] as const;

export type ExecutionFieldKey = (typeof EXECUTION_FIELD_KEYS)[number];

/** Alan dolu sayılması için minimum karakter (kısa başlık yeterli değil). */
export const EXECUTION_FIELD_MIN_LEN = 48;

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
    placeholder: "Amaç | Nasıl | Araçlar | Çıktılar | Tahmini süre",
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
      placeholder: "Kaynaklar, röportaj, arşiv, okuma listesi — nasıl, hangi araçlar?",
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
      placeholder: "Akış, oturum planı, materyaller…",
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

export function fieldIsFilled(value: string | undefined): boolean {
  return (value ?? "").trim().length >= EXECUTION_FIELD_MIN_LEN;
}

/** Hiçbir faz alanı dolu değil. */
export function isExecutionPlanEmpty(sectionData: Record<string, string> | undefined): boolean {
  const data = sectionData ?? {};
  return EXECUTION_FIELD_KEYS.every((key) => !(data[key] ?? "").trim());
}

/** Eksik veya çok kısa faz alanları. */
export function missingExecutionFields(
  sectionData: Record<string, string> | undefined
): ExecutionFieldKey[] {
  const data = sectionData ?? {};
  return EXECUTION_FIELD_KEYS.filter((key) => !fieldIsFilled(data[key]));
}

/** Altı fazın tamamı yeterli detayda dolu mu? */
export function isExecutionPlanComplete(sectionData: Record<string, string> | undefined): boolean {
  return missingExecutionFields(sectionData).length === 0;
}

export function mergeTechIntoExecBuild(sectionData: Record<string, string>): Record<string, string> {
  const out = { ...sectionData };
  const tech = (out.tech ?? "").trim();
  if (tech && !(out["exec-build"] ?? "").trim()) {
    out["exec-build"] = tech;
  }
  return out;
}

export const EXECUTION_PLAN_RULES = `TASARIM & UYGULAMA PLANI — ZORUNLU TAM PLAN:
sectionData içinde AŞAĞIDAKİ 6 ANAHTARIN HEPSİ dolu olmalı; hiçbiri boş veya tek cümle olamaz:
1. "exec-summary" — 3–5 fazlı yürütme özeti (keşif → tasarım → üretim → lansman), her faz bir satır.
2. "exec-discovery" — Amaç, Nasıl (adım adım), Araçlar (en az 3 somut araç), Çıktılar, Tahmini süre.
3. "exec-design" — UX/UI veya tipe uygun tasarım: wireframe, Figma, tasarım sistemi, referans uygulamalar.
4. "exec-build" — Platform, dil, framework, repo, mimari, CI/CD — somut stack.
5. "exec-qa-launch" — Test, deploy, izleme, geri bildirim döngüsü.
6. "exec-tools" — Araç envanteri: kategori → araç → amaç (en az 5 satır).

KURALLAR:
- Eksik anahtar YASAK. Yalnızca summary yazıp diğerlerini atlama.
- Her alan en az 5 satır / 80 karakter; madde madde yaz.
- "Kim" / rol / sorumluluk yazma.
- Varsayımlar "Varsayım:" ile işaretlensin.
- milestones ile uyum: ilk adımlar discovery/design.`;

export function executionPlanSchemaSnippet(keys: readonly ExecutionFieldKey[] = EXECUTION_FIELD_KEYS): string {
  return keys.map((k) => `    "${k}": ""`).join(",\n");
}

export function buildExecutionPlanPrompt(project: Project): string {
  const sd = project.sectionData ?? {};
  const defs = executionFieldDefs(project.type);
  const fieldGuide = defs
    .map((d) => `- "${d.key}" (${d.label}): ${d.placeholder}`)
    .join("\n");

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
    `Mevcut tech notu: ${sd.tech ?? ""}\n\n` +
    `ZORUNLU alanlar (hepsi detaylı doldurulacak):\n${fieldGuide}`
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
      else if (Array.isArray(val)) out[key] = val.map(String).join("\n");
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
    "exec-summary": `1) Keşif — ${title} için pazar ve kullanıcı ihtiyacını doğrula.\n2) Tasarım — akış, arayüz veya deneyim taslağını netleştir.\n3) Üretim — MVP veya ilk sürümü inşa et.\n4) Lansman — test et, yayınla, geri bildirim topla.\n5) Ölçüm — ilk metrikleri oku ve bir sonraki iterasyonu planla.`,
    "exec-discovery": `Amaç: Problem ve hedef kitlenin doğrulanması.\nNasıl:\n• 5 hedef kullanıcı görüşmesi\n• Rakip ürün incelemesi (en az 3)\n• Kısa anket (10–15 soru)\nAraçlar: Google Forms, LinkedIn, Notion, benzer uygulama mağazası yorumları.\nÇıktı: Görüşme notları + öncelik listesi + varsayım haritası.\nSüre: Varsayım: 1–2 hafta.`,
    "exec-design": `Amaç: Kullanıcı deneyimi ve görsel dil.\nNasıl:\n• Kullanıcı akışı / sayfa haritası\n• Wireframe → yüksek sadakat mockup\n• Tıklanabilir prototip\n• 2–3 kullanıcı ile hızlı test\nAraçlar: Figma, referans uygulama incelemesi, basit kullanılabilirlik notları.\nÇıktı: Onaylı prototip veya sayfa haritası + temel tasarım token’ları.\nSüre: Varsayım: 1 hafta.`,
    "exec-build": `Amaç: ${type === "saas" || type === "app" ? "Çalışan MVP" : "İlk teslim sürümü"}.\nNasıl:\n• Repo ve ortam kurulumu\n• Temel modüller (auth, ana akış, veri modeli)\n• Staging deploy\n• Duman testi\nAraçlar: GitHub, Vercel/Netlify, ${type === "app" ? "Flutter veya React Native" : "React + Vite"}, Cursor/VS Code.\nÇıktı: Deploy edilmiş demo URL’si.\nSüre: Varsayım: 2–4 hafta.`,
    "exec-qa-launch": `Amaç: Kalite kontrolü ve ilk kullanıcıya ulaşma.\nNasıl:\n• Manuel test senaryoları\n• Beta kullanıcı grubu (3–10 kişi)\n• Hata düzeltme turu\n• Yayın ve duyuru\nAraçlar: Staging URL, basit analytics, geri bildirim formu.\nÇıktı: Canlı sürüm + ilk metrikler + geri bildirim özeti.\nSüre: Varsayım: 3–5 gün.`,
    "exec-tools": `Planlama: Cyllog / Notion — yol haritası ve notlar\nTasarım: Figma — UI ve prototip\nKod: GitHub + VS Code/Cursor — kaynak kontrolü\nDeploy: Vercel veya benzeri — önizleme ve prod\nAnalitik: Basit event / pageview aracı\nİletişim: Google Meet, e-posta, WhatsApp`,
  };
}

/** Eksik fazları yerel şablonla tamamla — hiçbir başlık boş kalmasın. */
export function ensureAllExecutionFields(
  partial: Record<string, string>,
  project: Project
): Record<string, string> {
  const fallback = localExecutionPlanFallback(project);
  const out = { ...partial };
  for (const key of EXECUTION_FIELD_KEYS) {
    if (!fieldIsFilled(out[key])) {
      out[key] = fallback[key]!;
    }
  }
  return out;
}
