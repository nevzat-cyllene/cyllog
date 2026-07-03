import { createClient } from "@supabase/supabase-js";
import { existsSync, readFileSync } from "node:fs";

for (const file of [".env.local", "env.local"]) {
  if (!existsSync(file)) continue;
  for (const line of readFileSync(file, "utf8").split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#") || !trimmed.includes("=")) continue;
    const [key, ...value] = trimmed.split("=");
    process.env[key] ??= value.join("=");
  }
}

const SUPABASE_URL = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
const SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SERVICE_KEY;
const GROQ_KEY = process.env.VITE_GROQ_API_KEY || process.env.GROQ_API_KEY;

if (!SUPABASE_URL || !SERVICE_ROLE_KEY) {
  throw new Error("Missing SUPABASE_URL/VITE_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY.");
}

const supabase = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
});

const EXEC_KEYS = [
  "exec-summary",
  "exec-discovery",
  "exec-design",
  "exec-build",
  "exec-qa-launch",
  "exec-roles",
  "exec-tools",
];

const EXECUTION_PLAN_RULES = `TASARIM & UYGULAMA PLANI (exec-* alanları):
- sectionData["exec-summary"]: 3–5 fazlı yürütme özeti.
- sectionData["exec-discovery"]: Amaç, Kim, Nasıl, Araçlar, Çıktılar, Tahmini süre.
- sectionData["exec-design"]: UX/UI veya proje tipine uygun tasarım fazı.
- sectionData["exec-build"]: Platform, dil, framework, repo, mimari, CI/CD.
- sectionData["exec-qa-launch"]: Test, deploy, izleme, geri bildirim.
- sectionData["exec-roles"]: Rol matrisi.
- sectionData["exec-tools"]: Araç envanteri.
- Her exec-* alanı en az 4 madde; varsayımlar "Varsayım:" ile işaretlensin.`;

function isExecutionPlanEmpty(sectionData) {
  const data = sectionData ?? {};
  return !EXEC_KEYS.some((key) => (data[key] ?? "").trim().length > 20);
}

function mergeTechIntoExecBuild(sectionData) {
  const out = { ...sectionData };
  const tech = (out.tech ?? "").trim();
  if (tech && !(out["exec-build"] ?? "").trim()) {
    out["exec-build"] = tech;
  }
  return out;
}

function buildPrompt(project) {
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
    `Kilometre taşları: ${(project.milestones ?? []).map((m) => m.title).join("; ")}\n` +
    `Bütçe kalemleri: ${(project.budgetItems ?? []).map((b) => b.label).join("; ")}\n` +
    `Mevcut tech notu: ${sd.tech ?? ""}\n\n` +
    `Görev: Bu proje için tasarım ve uygulama planı üret. Her fazda Amaç, Kim, Nasıl, Araçlar, Çıktı, Süre olsun.\n` +
    `Sadece JSON döndür:\n` +
    `{"sectionData":{${EXEC_KEYS.map((k) => `"${k}": ""`).join(", ")}}}`
  );
}

function parseExecutionPlanJson(raw) {
  const match = raw.trim().match(/\{[\s\S]*\}/);
  if (!match) return null;
  try {
    const parsed = JSON.parse(match[0]);
    const sectionData =
      parsed.sectionData && typeof parsed.sectionData === "object"
        ? parsed.sectionData
        : parsed;
    const out = {};
    for (const key of EXEC_KEYS) {
      const val = sectionData[key];
      if (typeof val === "string" && val.trim()) out[key] = val.trim();
    }
    return Object.keys(out).length ? out : null;
  } catch {
    return null;
  }
}

function localFallback(project) {
  const title = project.title;
  const type = project.type ?? "other";
  return {
    "exec-summary": `1) Keşif — ${title} için pazar ve ihtiyacı doğrula.\n2) Tasarım — deneyim taslağını netleştir.\n3) Üretim — MVP inşa et.\n4) Lansman — test et, yayınla.`,
    "exec-discovery": `Amaç: Problem doğrulama.\nKim: Kurucu.\nNasıl: Görüşme, rakip inceleme, anket.\nAraçlar: Google Forms, LinkedIn, Notion.\nÇıktı: Öncelik listesi.\nSüre: Varsayım: 1–2 hafta.`,
    "exec-design": `Amaç: UX/UI.\nKim: Kurucu veya tasarımcı.\nNasıl: Wireframe → mockup.\nAraçlar: Figma.\nÇıktı: Prototip.\nSüre: Varsayım: 1 hafta.`,
    "exec-build": `Amaç: MVP.\nKim: Geliştirici.\nNasıl: Repo → modüller → deploy.\nAraçlar: GitHub, ${type === "app" ? "Flutter" : "React + Vite"}.\nÇıktı: Demo.\nSüre: Varsayım: 2–4 hafta.`,
    "exec-qa-launch": `Amaç: QA ve lansman.\nKim: Kurucu.\nNasıl: Test → beta → düzeltme.\nAraçlar: Staging, analytics.\nÇıktı: Yayın.\nSüre: Varsayım: 3–5 gün.`,
    "exec-roles": `Kurucu: Strateji ve koordinasyon.\nTasarım: UX/UI.\nGeliştirme: MVP.\nPazarlama: İlk kullanıcı.`,
    "exec-tools": `Planlama: Notion\nTasarım: Figma\nKod: GitHub\nDeploy: Vercel`,
  };
}

async function askGrok(prompt) {
  if (!GROQ_KEY) return null;
  const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${GROQ_KEY}`,
    },
    body: JSON.stringify({
      model: "llama-3.3-70b-versatile",
      temperature: 0.4,
      max_tokens: 3500,
      messages: [
        {
          role: "system",
          content: `Sen Cyllog proje uygulama planı uzmanısın. Türkçe, somut, uygulanabilir.\n${EXECUTION_PLAN_RULES}\nSadece geçerli JSON döndür.`,
        },
        { role: "user", content: prompt },
      ],
    }),
  });
  if (!res.ok) {
    const t = await res.text().catch(() => "");
    throw new Error(`Grok hatası (${res.status}): ${t.slice(0, 160)}`);
  }
  const json = await res.json();
  return json?.choices?.[0]?.message?.content ?? null;
}

async function generateExecutionPlan(project) {
  const prompt = buildPrompt(project);
  if (GROQ_KEY) {
    try {
      const text = await askGrok(prompt);
      const parsed = text ? parseExecutionPlanJson(text) : null;
      if (parsed) {
        return mergeTechIntoExecBuild({ ...(project.sectionData ?? {}), ...parsed });
      }
    } catch (err) {
      console.warn(`  AI fallback for ${project.title}:`, err.message);
    }
  }
  return mergeTechIntoExecBuild({
    ...(project.sectionData ?? {}),
    ...localFallback(project),
  });
}

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function main() {
  const { data: rows, error } = await supabase.from("projects").select("id, title, metadata");
  if (error) throw error;

  let updated = 0;
  let skipped = 0;

  for (const row of rows ?? []) {
    const project = row.metadata;
    if (!project || typeof project !== "object") {
      console.log(`Skip (no metadata): ${row.title}`);
      skipped++;
      continue;
    }
    if (!isExecutionPlanEmpty(project.sectionData)) {
      console.log(`Skip (plan exists): ${row.title}`);
      skipped++;
      continue;
    }

    const sectionData = await generateExecutionPlan(project);
    const merged = { ...project, sectionData };
    const { error: updateError } = await supabase
      .from("projects")
      .update({
        metadata: merged,
        tech_architecture: sectionData.tech || sectionData["exec-build"]?.slice(0, 500) || "",
      })
      .eq("id", row.id);

    if (updateError) throw updateError;
    console.log(`Updated: ${row.title}`);
    updated++;
    await sleep(GROQ_KEY ? 800 : 100);
  }

  console.log(`Done. Updated ${updated}, skipped ${skipped}.`);
  if (!GROQ_KEY) {
    console.warn("VITE_GROQ_API_KEY not set — used local fallback templates.");
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
