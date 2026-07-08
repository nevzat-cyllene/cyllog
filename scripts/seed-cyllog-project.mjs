/**
 * Cyllog = bu repo'daki uygulama (Rational LifeOS).
 * Cyllene Lex vb. ticari ürünlerden ayrı; mevcut geliştirdiğimiz günlük + rutin + inceleme ürünü.
 */
import { createClient } from "@supabase/supabase-js";
import { randomUUID } from "node:crypto";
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

const TARGET_EMAIL = "nevzatkyak@gmail.com";
const SUPABASE_URL = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
const SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SERVICE_KEY;

if (!SUPABASE_URL || !SERVICE_ROLE_KEY) {
  throw new Error("Missing SUPABASE_URL/VITE_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY.");
}

const supabase = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
});

const CYLLOG_GOAL =
  "Günlük kayıtları, sabah/akşam check-in'leri, uyku, özelleştirilebilir rutinler ve proje dosyalarını tek yüzeyde toplayan kişisel LifeOS. " +
  "Evrensel bilgeliği tekrar etmek değil; kullanıcının kendi verisinde hangi ritmin, rutinin ve kararın ölçülebilir iz bıraktığını görünür kılmak.";

const cyllogDefinition = {
  title: "Cyllog",
  tagline: "Rational LifeOS — girdi, ritim ve çıktı izi",
  pitch:
    "Uyku, sabah/akşam check-in, rutinler, gün sonu değerlendirme ve projeleri tek panelde birleştiren; yeterli kayıt birikince kişisel örüntü ve haftalık AI özeti üreten web uygulaması.",
  description:
    "React + Vite PWA. Supabase ile bulut senkron. Günlük editörü (taslak otomatik kayıt), sesle giriş, çok dil (TR/EN/KU), inceleme grafikleri, rutin korelasyonları, tahlil PDF importu, deney önerileri ve proje modülü.",
  audience:
    "Kendi yaşam ritmini, üretkenliğini ve kararlarını veriyle takip etmek isteyen bireyler; özellikle günlük tutan, rutin deneyen ve projelerini aynı sistemde görmek isteyen kullanıcılar.",
  problem:
    "İnsanlar uyku, enerji, odak ve rutin ilişkisini bilir ama hafıza yanılgısı, dağınık notlar ve ölçümsüz günler yüzünden kendi örüntülerini göremez. 'Meşguldüm ama çıktı yok' ile 'iyi gün' ayrışmaz.",
  solution:
    "Her gün kısa yapılandırılmış kayıt (uyku, sabah kotası, rutinler, akşam kotası, wins, yorum). İnceleme katmanı korelasyon ve metin taramasıyla şüpheli bağlantıları gösterir. Haftalık AI özeti kayıtları bir araya getirir. Projeler ayrı dosya olarak yaşar.",
  revenueModel:
    "Şimdilik kişisel ürün / bootstrap. İleride: ücretsiz günlük + premium AI/inceleme, veya küçük abonelik. B2B değil; önce tek kullanıcı değeri.",
  successMetric:
    "7/30 gün retention, haftalık kayıt serisi, inceleme sayfası açılışı, haftalık AI özeti yenileme, somut çıktı oranı, rutin başına anlamlı insight çıkması.",
  assumptions:
    "Değer 'yeni gerçek keşfetmek'te değil, kişisel geri bildirim döngüsünde. AI kesin neden iddia etmemeli. Örüntü için en az 5–7 günlük veri gerekir.",
  positioning:
    "Mood tracker veya motivasyon uygulaması değil; dürüst, sade, rasyonel koç tonunda kişisel kayıt ve örüntü aynası. Notion + spreadsheet + günlük karışımı değil; günlük ritme optimize.",
  budget: 120000,
  progress: 58,
  status: "building",
  accent: "#60a5fa",
  tags: ["lifeos", "journal", "routines", "analytics", "pwa", "ai", "personal"],
  milestones: [
    "Günlük çekirdeği (uyku, sabah/akşam check-in, rutinler, wins)",
    "İnceleme grafikleri ve algoritmik insight kartları",
    "Haftalık AI değerlendirme + yerel özet yedek",
    "Sesle giriş (günlük + proje güncelleme)",
    "Rutin etki analizi (korelasyon + değerlendirme metni)",
    "Proje modülü (sihirbaz, ses, export, uygulama planı)",
    "Tahlil PDF import ve sağlık insight'ları",
    "Çok dil (TR / EN / KU) ve PWA kurulum",
    "Beta: 5–10 tutarlı kullanıcıdan geri bildirim",
  ],
  market:
    "Genel wellness uygulamaları kalabalık; Cyllog niş olarak 'yapılandırılmış günlük + rutin + çıktı izi + proje' birleşiminde duruyor. Diaspora ve çok dilli kullanıcı için KU desteği fark.",
  alternatives: "Day One, Stoic, Bear/Obsidian günlük, Notion şablonları, Excel, Apple Health + manuel not.",
  opportunity:
    "Kişisel veride özelleştirilebilir rutinler (WPM, ortam presetleri vb.) ve metin+skor birlikte okununca generic wellness'ten ayrışır.",
  competitors: "Day One, Stoic, Exist.io, Gyroscope, generic habit tracker'lar.",
  channels: "Kişisel kullanım → tanıdık çevre → X/LinkedIn build-in-public → Product Hunt (erken).",
  links: [{ label: "Repo / kaynak", url: "https://github.com" }],
  budgetItems: [
    { id: "cyllog-b1", label: "Supabase + Groq API", amount: 1500, currency: "₺" },
    { id: "cyllog-b2", label: "Domain / hosting", amount: 800, currency: "₺" },
    { id: "cyllog-b3", label: "Tasarım / ikon / PWA", amount: 2000, currency: "₺" },
  ],
  extraSectionData: {
    tech: "React 19, Vite 7, Tailwind 4, TypeScript, Recharts, Supabase (auth + DB + storage), Groq llama-3.3-70b, PWA singlefile build.",
    "exec-summary":
      "1) Çekirdek günlük + senkron — güvenilir kayıt döngüsü.\n" +
      "2) İnceleme + insight — kullanıcının kendi örüntüsü.\n" +
      "3) AI katmanı — haftalık özet, proje koçu, ses import (abartısız ton).\n" +
      "4) Cilalama + beta — PWA, i18n, performans, 5–10 kullanıcı geri bildirimi.",
    "exec-discovery":
      "Amaç: 'Herkes bilir' eleştirisine rağmen kişisel geri bildirim değerini doğrulamak.\n" +
      "Nasıl: Kendi kullanım + 5 beta kullanıcı, haftalık kayıt serisi ve inceleme açılışı ölç.\n" +
      "Araçlar: Cyllog'un kendi analytics'i, kısa görüşme, günlük notlar.\n" +
      "Çıktı: Hangi insight'ların gerçekten 'aha' yarattığı listesi.\n" +
      "Süre: Varsayım: 4–6 hafta aktif kullanım verisi.",
    "exec-design":
      "Amaç: Mobil öncelikli, sakin, tarama dostu arayüz.\n" +
      "Nasıl: Dashboard → günlük → inceleme akışı; ses modalları create/update ayrımı.\n" +
      "Araçlar: Tailwind token'ları, lucide ikonlar, mevcut UI kit.\n" +
      "Çıktı: Tutarlı tipografi, düşük bilişsel yük, KU/TR/EN metin uyumu.\n" +
      "Süre: Sürekli iterasyon.",
    "exec-build":
      "Amaç: Tek repo PWA, Supabase backend.\n" +
      "Nasıl: src/pages (Dashboard, Journal, Analytics, Projects), src/lib (insights, ai, storage).\n" +
      "Araçlar: Vite, Supabase JS, Groq API, git.\n" +
      "Çıktı: dist singlefile veya standart deploy; günlük draft localStorage yedek.\n" +
      "Süre: Aktif geliştirme devam ediyor.",
    "exec-qa-launch":
      "Amaç: Güvenilir kayıt kaybı olmadan beta.\n" +
      "Nasıl: npm run build, manuel smoke test, taslak kurtarma, offline/PWA kontrolü.\n" +
      "Araçlar: Tarayıcı devtools, gerçek telefon testi.\n" +
      "Çıktı: 5–10 kişilik kapalı beta → geri bildirim döngüsü.\n" +
      "Süre: Varsayım: beta öncesi 1–2 hafta sertleştirme.",
    "exec-tools":
      "Kod: GitHub\nBackend: Supabase\nAI: Groq\nIDE: Cursor\nAnaliz: Cyllog kendi İnceleme ekranı\nTasarım: In-app Tailwind",
    custom_mvp:
      "• Günlük + rutin + sabah/akşam check-in\n• İnceleme grafikleri\n• Haftalık AI özet\n• Rutin etki insight'ları",
    custom_flow:
      "Kullanıcı → günlük kaydı → veri birikimi → inceleme/AI özet → rutin veya odak kararı → proje dosyasında takip.",
    custom_priority:
      "Önce kendi günlük kullanımında 30 gün seri; sonra beta. Insight'lar abartılı iddia etmemeli.",
    "primary-metric":
      "Haftalık aktif kayıt günü, inceleme açılışı, somut çıktı %, kullanıcının 'bu benim için işe yaradı' geri bildirimi.",
    "secondary-metrics":
      "Seri uzunluğu, AI özet yenileme, rutin insight sayısı, sesle giriş kullanımı, PWA kurulum.",
    "risk-signals":
      "Veri azken boş insight; AI akademik tona kayabilir; generic wellness ile karıştırılma riski.",
  },
};

function toProject(definition, existingId) {
  const now = new Date().toISOString();
  const customSections = [
    { id: "custom_mvp", label: "MVP kapsamı" },
    { id: "custom_flow", label: "Sistem akışı" },
    { id: "custom_priority", label: "İlk doğrulama" },
  ];
  const sectionData = {
    customSections,
    "market-size": definition.market,
    alternatives: definition.alternatives,
    opportunity: definition.opportunity,
    "direct-competitors": definition.competitors,
    "indirect-competitors": "Kağıt günlük, Notion şablonu, Excel, Apple Notes, genel habit tracker.",
    channels: definition.channels,
    "primary-metric": definition.successMetric,
    "secondary-metrics": definition.extraSectionData?.["secondary-metrics"] ?? "",
    "risk-signals": definition.assumptions,
    tech: definition.extraSectionData?.tech ?? "",
    ...(definition.extraSectionData ?? {}),
  };

  return {
    id: existingId || randomUUID(),
    title: definition.title,
    tagline: definition.tagline,
    pitch: definition.pitch,
    description: `Proje amacı:\n${CYLLOG_GOAL}\n\nTeknik / ürün özeti:\n${definition.description}`,
    type: "web",
    status: definition.status,
    progress: definition.progress,
    budget: definition.budget,
    spent: null,
    currency: "₺",
    deadline: null,
    problem: definition.problem,
    solution: definition.solution,
    audience: definition.audience,
    revenueModel: definition.revenueModel,
    successMetric: definition.successMetric,
    assumptions: definition.assumptions,
    positioning: definition.positioning,
    notes:
      `Kaynak: Mevcut Cyllog kod tabanı (cyllog/cyllog).\n\n` +
      `Bu kayıt, geliştirdiğimiz uygulamanın kendisidir — Cyllene ticari ürünleri değil.\n\n` +
      `İlk odak: ${definition.channels}`,
    tags: definition.tags,
    milestones: definition.milestones.map((title, index) => ({
      id: `cyllog-m${index + 1}`,
      title,
      done: index < 6,
    })),
    links: definition.links ?? [],
    attachments: [],
    budgetItems: definition.budgetItems ?? [],
    sectionData,
    logo: "",
    accent: definition.accent,
    createdAt: now,
    updatedAt: now,
    archived: false,
  };
}

async function findUserByEmail(email) {
  let page = 1;
  while (true) {
    const { data, error } = await supabase.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) throw error;
    const user = data.users.find((item) => item.email?.toLowerCase() === email.toLowerCase());
    if (user || data.users.length < 1000) return user ?? null;
    page += 1;
  }
}

async function main() {
  const user = await findUserByEmail(TARGET_EMAIL);
  if (!user) throw new Error(`User not found: ${TARGET_EMAIL}`);

  const { data: existingRows, error: existingError } = await supabase
    .from("projects")
    .select("id, title")
    .eq("user_id", user.id);
  if (existingError) throw existingError;

  const existing = existingRows.find((row) => row.title === "Cyllog");
  const metadata = toProject(cyllogDefinition, existing?.id);

  const row = {
    id: metadata.id,
    user_id: user.id,
    title: metadata.title,
    purpose: metadata.pitch,
    budget: metadata.budget || 0,
    tech_architecture: metadata.sectionData["exec-build"] ?? metadata.sectionData.tech,
    metadata,
  };

  const { error } = existing
    ? await supabase.from("projects").update(row).eq("id", existing.id)
    : await supabase.from("projects").insert(row);
  if (error) throw error;

  console.log(`${existing ? "Updated" : "Inserted"}: Cyllog (${metadata.id}) for ${TARGET_EMAIL}`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
