import type { Project } from "./types";

const CYLLOG_GOAL =
  "Günlük kayıtları, sabah/akşam check-in'leri, uyku, özelleştirilebilir rutinler ve proje dosyalarını tek yüzeyde toplayan kişisel LifeOS. " +
  "Evrensel bilgeliği tekrar etmek değil; kullanıcının kendi verisinde hangi ritmin, rutinin ve kararın ölçülebilir iz bıraktığını görünür kılmak.";

/** Bu repo'daki Cyllog uygulamasının proje dosyası şablonu (Cyllene ürünleri değil). */
export function buildCyllogSelfProjectPartial(): Partial<Project> {
  const milestones = [
    "Günlük çekirdeği (uyku, sabah/akşam check-in, rutinler, wins)",
    "İnceleme grafikleri ve algoritmik insight kartları",
    "Haftalık AI değerlendirme + yerel özet yedek",
    "Sesle giriş (günlük + proje güncelleme)",
    "Rutin etki analizi (korelasyon + değerlendirme metni)",
    "Proje modülü (sihirbaz, ses, export, uygulama planı)",
    "Tahlil PDF import ve sağlık insight'ları",
    "Çok dil (TR / EN / KU) ve PWA kurulum",
    "Beta: 5–10 tutarlı kullanıcıdan geri bildirim",
  ];

  return {
    title: "Cyllog",
    tagline: "Rational LifeOS — girdi, ritim ve çıktı izi",
    pitch:
      "Uyku, sabah/akşam check-in, rutinler, gün sonu değerlendirme ve projeleri tek panelde birleştiren; yeterli kayıt birikince kişisel örüntü ve haftalık AI özeti üreten web uygulaması.",
    description:
      `Proje amacı:\n${CYLLOG_GOAL}\n\n` +
      "Teknik / ürün özeti:\n" +
      "React + Vite PWA. Supabase ile bulut senkron. Günlük editörü (taslak otomatik kayıt), sesle giriş, çok dil (TR/EN/KU), inceleme grafikleri, rutin korelasyonları, tahlil PDF importu, deney önerileri ve proje modülü.",
    type: "web",
    status: "building",
    progress: 58,
    budget: 120000,
    spent: null,
    currency: "₺",
    deadline: null,
    problem:
      "İnsanlar uyku, enerji, odak ve rutin ilişkisini bilir ama hafıza yanılgısı, dağınık notlar ve ölçümsüz günler yüzünden kendi örüntülerini göremez. 'Meşguldüm ama çıktı yok' ile 'iyi gün' ayrışmaz.",
    solution:
      "Her gün kısa yapılandırılmış kayıt (uyku, sabah kotası, rutinler, akşam kotası, wins, yorum). İnceleme katmanı korelasyon ve metin taramasıyla şüpheli bağlantıları gösterir. Haftalık AI özeti kayıtları bir araya getirir. Projeler ayrı dosya olarak yaşar.",
    audience:
      "Kendi yaşam ritmini, üretkenliğini ve kararlarını veriyle takip etmek isteyen bireyler; özellikle günlük tutan, rutin deneyen ve projelerini aynı sistemde görmek isteyen kullanıcılar.",
    revenueModel:
      "Şimdilik kişisel ürün / bootstrap. İleride: ücretsiz günlük + premium AI/inceleme veya küçük abonelik.",
    successMetric:
      "7/30 gün retention, haftalık kayıt serisi, inceleme açılışı, haftalık AI özeti yenileme, somut çıktı oranı, rutin başına anlamlı insight.",
    assumptions:
      "Değer 'yeni gerçek keşfetmek'te değil, kişisel geri bildirim döngüsünde. AI kesin neden iddia etmemeli. Örüntü için en az 5–7 günlük veri gerekir.",
    positioning:
      "Mood tracker veya motivasyon uygulaması değil; dürüst, sade, rasyonel koç tonunda kişisel kayıt ve örüntü aynası.",
    notes:
      "Kaynak: Mevcut Cyllog kod tabanı (cyllog/cyllog).\n\n" +
      "Bu kayıt geliştirdiğimiz uygulamanın kendisidir — Cyllene ticari ürünleri değil.\n\n" +
      "İlk odak: Kişisel kullanım → tanıdık çevre → build-in-public.",
    tags: ["lifeos", "journal", "routines", "analytics", "pwa", "ai", "personal"],
    links: [],
    budgetItems: [
      { id: "cyllog-b1", label: "Supabase + Groq API", amount: 1500, currency: "₺" },
      { id: "cyllog-b2", label: "Domain / hosting", amount: 800, currency: "₺" },
      { id: "cyllog-b3", label: "Tasarım / ikon / PWA", amount: 2000, currency: "₺" },
    ],
    milestones: milestones.map((title, index) => ({
      id: `cyllog-m${index + 1}`,
      title,
      done: index < 6,
    })),
    sectionData: {
      customSections: [
        { id: "custom_mvp", label: "MVP kapsamı" },
        { id: "custom_flow", label: "Sistem akışı" },
        { id: "custom_priority", label: "İlk doğrulama" },
      ],
      tech: "React 19, Vite 7, Tailwind 4, TypeScript, Recharts, Supabase, Groq llama-3.3-70b, PWA.",
      "market-size":
        "Wellness kalabalık; Cyllog 'yapılandırılmış günlük + rutin + çıktı izi + proje' birleşiminde duruyor.",
      alternatives: "Day One, Stoic, Notion şablonları, Excel, Apple Health + manuel not.",
      opportunity: "Özelleştirilebilir rutinler ve metin+skor birlikte okununca generic wellness'ten ayrışır.",
      "direct-competitors": "Day One, Stoic, Exist.io, Gyroscope, habit tracker'lar.",
      "indirect-competitors": "Kağıt günlük, Notion, Apple Notes.",
      channels: "Kişisel kullanım → tanıdık çevre → build-in-public.",
      "primary-metric":
        "Haftalık aktif kayıt günü, inceleme açılışı, somut çıktı %, 'bu benim için işe yaradı' geri bildirimi.",
      "secondary-metrics": "Seri uzunluğu, AI özet yenileme, sesle giriş, PWA kurulum.",
      "risk-signals": "Veri azken boş insight; AI tonu; generic wellness ile karıştırılma.",
      "exec-summary":
        "1) Çekirdek günlük + senkron.\n2) İnceleme + insight.\n3) AI katmanı (haftalık özet, proje koçu).\n4) Beta ve sertleştirme.",
      "exec-discovery":
        "Amaç: Kişisel geri bildirim değerini doğrulamak.\nNasıl: Kendi kullanım + beta, kayıt serisi ölç.\nÇıktı: Hangi insight'lar 'aha' yaratıyor.",
      "exec-design":
        "Amaç: Mobil öncelikli, sakin arayüz.\nNasıl: Dashboard → günlük → inceleme; ses modalları create/update ayrımı.",
      "exec-build":
        "Amaç: Tek repo PWA, Supabase.\nNasıl: pages + lib (insights, ai, storage).\nAraçlar: Vite, Supabase JS, Groq.",
      "exec-qa-launch":
        "Amaç: Kayıt kaybı olmadan beta.\nNasıl: build, smoke test, taslak kurtarma, telefon testi.",
      "exec-tools": "GitHub · Supabase · Groq · Cursor · Cyllog İnceleme",
      custom_mvp:
        "• Günlük + rutin + sabah/akşam check-in\n• İnceleme grafikleri\n• Haftalık AI özet\n• Rutin etki insight'ları",
      custom_flow:
        "Kullanıcı → günlük → veri birikimi → inceleme/AI → rutin kararı → proje dosyası.",
      custom_priority: "Önce 30 gün kişisel seri; insight'lar abartılı iddia etmemeli.",
    },
    logo: "",
    accent: "#60a5fa",
    archived: false,
  };
}

export function hasCyllogSelfProject(projects: Project[]): boolean {
  return projects.some((p) => p.title.trim().toLowerCase() === "cyllog");
}

export function selfProjectSeedKey(userId: string): string {
  return `cyllog.self-project-seeded.${userId}`;
}
