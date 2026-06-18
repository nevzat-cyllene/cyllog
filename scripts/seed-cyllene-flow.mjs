import { createClient } from "@supabase/supabase-js";
import { randomUUID } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";

for (const file of [".env.local", "env.local"]) {
  if (!existsSync(file)) continue;
  const lines = readFileSync(file, "utf8").split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#") || !trimmed.includes("=")) continue;
    const [key, ...valueParts] = trimmed.split("=");
    process.env[key] ??= valueParts.join("=");
  }
}

const TARGET_EMAIL = "nevzatkyak@gmail.com";
const SUPABASE_URL = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
const SERVICE_ROLE_KEY =
  process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SERVICE_KEY;

if (!SUPABASE_URL || !SERVICE_ROLE_KEY) {
  console.error(
    "Missing SUPABASE_URL/VITE_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY."
  );
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
});

async function findUserByEmail(email) {
  let page = 1;
  const perPage = 1000;

  while (true) {
    const { data, error } = await supabase.auth.admin.listUsers({
      page,
      perPage,
    });
    if (error) throw error;

    const user = data.users.find(
      (item) => item.email?.toLowerCase() === email.toLowerCase()
    );
    if (user) return user;
    if (data.users.length < perPage) return null;
    page += 1;
  }
}

function cylleneFlowProject(userId, existingId) {
  const id = existingId || randomUUID();
  const project = {
    id,
    title: "Cyllene Flow",
    tagline: "AI lead qualification + WhatsApp operations layer",
    pitch:
      "WhatsApp ve dijital kanallardan gelen müşteri adaylarını AI ile karşılayan, niyeti anlayan, CRM'e kaydeden, lead skoru veren ve randevu/teklif sürecine taşıyan operasyon asistanı.",
    description:
      "Cyllene Flow bir CRM, klasik chatbot veya yalnızca randevu aracı değildir. Ana katmanı, WhatsApp mesajını işletme için takip edilebilir bir operasyona dönüştüren AI destekli lead qualification ve operations layer'dır. İlk sürüm WhatsApp odaklı ilerler; mesajı alır, niyeti yorumlar, müşteriyi CRM kartına işler, skorlar, randevu ön talebi oluşturur ve gerektiğinde insan ekibe devreder.",
    type: "saas",
    status: "planning",
    progress: 18,
    budget: 500000,
    spent: null,
    currency: "₺",
    deadline: null,
    problem:
      "WhatsApp'tan yoğun lead alan işletmeler reklama para harcasa da gelen müşteriye geç döndüğünde satış, randevu ve güven kaybediyor. Mesajlar dağınık kalıyor; sekreter veya işletme sahibi önce kime döneceğini, kimin sıcak lead olduğunu ve hangi konuşmanın takip istediğini hızlıca göremiyor.",
    solution:
      "AI müşteriyi karşılar, mesaj niyetini anlar, temel bilgileri çıkarır, CRM kartı oluşturur, lead skoru verir, randevu ön talebini alır ve konuşmayı Autopilot veya Human Takeover moduna göre yönetir. Ekip panelinde hazır müşteri dosyası görür.",
    audience:
      "İlk odak; WhatsApp'tan yoğun lead alan ve müşteri değeri yüksek klinik/güzellik işletmeleri: diş klinikleri, estetik klinikleri, saç ekim klinikleri, güzellik ve lazer merkezleri. İkinci dalgada vize/turizm danışmanlığı, kurslar ve B2B servis firmaları değerlendirilebilir.",
    revenueModel:
      "Pilot müşterilerle doğrulama sonrası aylık SaaS aboneliği + kurulum/danışmanlık ücreti. İlk satış mesajı: Müşteriniz beklemek zorunda değil.",
    successMetric:
      "İlk 2-3 pilot müşteride WhatsApp mesajı -> AI cevap -> CRM kaydı -> randevu talebi akışının gerçek operasyon içinde çalışması. Birincil metrik: nitelikli lead'e dönüşen konuşma oranı ve sekreterin geri dönüş önceliğini daha hızlı belirleyebilmesi.",
    assumptions:
      "WhatsApp klinik/güzellik sektöründe ana lead kanalıdır. İşletmeler hızlı geri dönüşün satış/randevu etkisini önemser. MVP'de tam otomatik takvim, ödeme veya gelişmiş belge analizi olmadan da değer üretilebilir.",
    positioning:
      "CRM değil, klasik chatbot değil, yalnızca randevu uygulaması değil. Cyllene Flow, WhatsApp mesajını takip edilebilir satış/randevu operasyonuna çeviren AI lead qualification katmanıdır.",
    notes:
      "İlk yapılacaklar: Meta Developer hesabı aç, WhatsApp test ortamını kur, basit landing page hazırla, 10 klinik/güzellik merkeziyle görüş, MVP akışını kur, demo panel ve satış sunumu hazırla, ilk 2-3 pilot müşteride sistemi test et.",
    tags: ["whatsapp", "ai", "crm", "lead-scoring", "clinic-saas", "operations"],
    milestones: [
      { id: "cyllene-m1", title: "Meta Developer hesabı ve WhatsApp test ortamını kur", done: false },
      { id: "cyllene-m2", title: "WhatsApp mesajı alma ve AI niyet analizi prototipini çıkar", done: false },
      { id: "cyllene-m3", title: "CRM kartı, lead skoru ve randevu ön talebi akışını bağla", done: false },
      { id: "cyllene-m4", title: "Autopilot / Human Takeover modlarını demo panelde çalıştır", done: false },
      { id: "cyllene-m5", title: "Landing page, marka sunumu ve satış demosunu hazırla", done: false },
      { id: "cyllene-m6", title: "10 klinik/güzellik merkeziyle görüş ve 2-3 pilot müşteri seç", done: false },
    ],
    links: [],
    attachments: [],
    budgetItems: [
      { id: "cyllene-b1", label: "Şirket kuruluşu, muhasebe, e-imza, resmi işlemler", amount: 40000, currency: "₺" },
      { id: "cyllene-b2", label: "Domain, hosting, veritabanı, yazılım altyapısı", amount: 35000, currency: "₺" },
      { id: "cyllene-b3", label: "AI API, WhatsApp Business API, test ve otomasyon araçları", amount: 60000, currency: "₺" },
      { id: "cyllene-b4", label: "Landing page, marka tasarımı, demo panel, satış sunumu", amount: 60000, currency: "₺" },
      { id: "cyllene-b5", label: "Reklam, sosyal medya, Google/Meta test bütçesi", amount: 120000, currency: "₺" },
      { id: "cyllene-b6", label: "Satış görüşmeleri, saha ziyareti, ulaşım, müşteri bulma", amount: 40000, currency: "₺" },
      { id: "cyllene-b7", label: "Sekreter / müşteri operasyon desteği", amount: 90000, currency: "₺" },
      { id: "cyllene-b8", label: "Muhasebe, vergi, KDV, fatura ve operasyonel tampon", amount: 55000, currency: "₺" },
    ],
    sectionData: {
      hiddenSections: ["ai"],
      customSections: [
        { id: "custom_cyllene_mvp", label: "MVP kapsamı" },
        { id: "custom_cyllene_flow", label: "Sistem akışı" },
        { id: "custom_cyllene_lead", label: "CRM & lead skoru" },
      ],
      "market-size":
        "Başlangıç nişi WhatsApp'tan yoğun müşteri adayları alan, müşteri değeri yüksek işletmeler. Klinik ve güzellik segmentinde her geciken yanıt doğrudan randevu/satış kaybına dönüşebilir.",
      alternatives:
        "Manuel WhatsApp takibi, sekreter notları, Excel/Google Sheet, klasik CRM, basit chatbot veya ajans destekli takip. Bu çözümler konuşma niyetini, takip önceliğini ve randevu isteğini aynı operasyon dosyasına her zaman çevirmiyor.",
      opportunity:
        "WhatsApp Business API, LLM tabanlı niyet analizi ve küçük işletmelerin reklam maliyeti baskısı aynı anda yükseliyor. İşletmeler daha fazla lead topluyor; fakat dönüş hızı ve takip disiplini zayıf kalıyor.",
      "direct-competitors":
        "WhatsApp CRM araçları, chatbot platformları, randevu otomasyon ürünleri ve sektörel CRM çözümleri.",
      "indirect-competitors":
        "Sekreterin manuel takibi, işletme sahibinin WhatsApp üzerinden cevap vermesi, ajans/çağrı merkezi desteği, Excel veya Notion tabanlı lead listeleri.",
      differentiation:
        "Konum CRM olmak değil; WhatsApp mesajını nitelikli lead dosyasına çeviren ince operasyon katmanı olmak. Niyet analizi, skor, randevu ön talebi ve insan devralma aynı akışta birleşir.",
      moat:
        "Sektörel konuşma verisi, lead scoring kalibrasyonu, işletme bazlı takip dili ve WhatsApp operasyon alışkanlıklarına gömülme uzun vadede savunulabilirlik yaratabilir.",
      channels:
        "İlk kanal doğrudan satış: 10 klinik/güzellik merkeziyle görüşme. Paralelde basit landing page, demo video, Meta/Google düşük bütçeli test ve WhatsApp üzerinden örnek senaryo gösterimi.",
      message:
        "Ana mesaj: Müşteriniz beklemek zorunda değil. Satış fikri: Reklama para harcayıp WhatsApp'tan gelen müşteriye geç dönmek randevu kaybettirir; Cyllene Flow bu kaybı azaltır.",
      campaign:
        "İlk kampanya demo odaklı olmalı: 'Son 30 günde WhatsApp'tan kaç lead kaçtı?' sorusu üzerinden klinik/güzellik işletmelerine randevu kurtarma vaadiyle ulaş.",
      "primary-metric":
        "Pilot işletmelerde nitelikli lead'e dönüşen konuşma oranı ve randevu ön talebi sayısı.",
      "secondary-metrics":
        "İlk yanıt süresi, insan devralma oranı, takip mesajı sonrası geri dönüş, lead skorunun gerçek randevu/satışla uyumu, sekreterin panelden işlem tamamlama süresi.",
      "risk-signals":
        "WhatsApp API kurulum sürtünmesi, AI cevaplarının güven vermemesi, işletmenin insan devralma akışını kullanmaması, lead skorunun operasyonel öncelik üretmemesi.",
      custom_cyllene_mvp:
        "MVP sadece WhatsApp odaklıdır. Olacaklar: müşteri mesajını alma, AI ile niyet anlama, CRM kaydı, lead skoru, randevu ön talebi, takip mesajı mantığı, insan/AI devralma modu ve basit yönetim paneli.\n\nMVP dışında: Instagram, TikTok, Messenger, tam otomatik ödeme, kaparo sistemi, gelişmiş belge/röntgen analizi, toplu kampanya mesajları ve mobil uygulama.",
      custom_cyllene_flow:
        "Müşteri mesajı -> AI karşılama ve niyet analizi -> CRM kaydı -> lead skoru -> randevu talebi veya takip mesajı -> sekreter/ekip paneline hazır dosya.\n\nRandevu mantığı: MVP'de tam otomatik takvim şart değil. AI tercih edilen gün/saat bilgisini alır, müşteriye 'Ön randevu talebiniz ekibe iletildi' der. Sekreter panelde talebi görür, onaylar veya reddeder.",
      custom_cyllene_lead:
        "CRM kartı: ad/telefon, sorulan hizmet, mesaj zamanı, randevu isteği, lead skoru, takip tarihi ve durum: sıcak / ılık / soğuk / uygunsuz.\n\nLead skoru: randevu istedi +30, belge/röntgen gönderdi +20, telefon paylaştı +20, bütçe veya tarih belirtti +15, sadece fiyat sordu -20, alakasız mesaj -30.\n\nİnsan devralma: Autopilot modunda AI cevap verir. Human Takeover modunda ekip konuşmayı devralır; AI cevap vermez, sadece mesajları kaydeder.",
      "budget-detail-cyllene-b1":
        "Bu kalem şirketin satış yapabilir ve fatura kesebilir hale gelmesi için ayrıldı. Limited/şahıs kuruluş masrafları, mali müşavir başlangıç işlemleri, e-imza/e-fatura kurulumu, vergi dairesi ve resmi başvuru süreçleri bu paketin içindedir.\n\n40.000 TL tutar; tek seferlik kuruluş giderleri ile ilk dönem muhasebe/resmi işlem tamponunu birlikte düşünür. Yatırımcı açısından bu kalem yazılım geliştirme değil, ürünün yasal olarak satılabilir hale gelmesi için zorunlu operasyon zeminidir.",
      "budget-detail-cyllene-b2":
        "Bu bütçe domain, hosting, veritabanı, backend çalışma ortamı, dosya/log saklama, monitoring ve MVP altyapı servisleri için ayrıldı. WhatsApp mesajları, CRM kartları, lead skorları ve randevu talepleri güvenilir bir veri katmanında tutulmalıdır.\n\n35.000 TL, ilk pilot dönem için yüksek trafikli kurumsal altyapı değil; kontrollü MVP, test ortamı ve düşük/orta hacimli pilot kullanım için ayrılmış gerçekçi başlangıç altyapısıdır.",
      "budget-detail-cyllene-b3":
        "Bu kalem AI API kullanımı, WhatsApp Business API/entegrasyon giderleri, otomasyon araçları, test numaraları ve mesaj akışı denemelerini kapsar. Ürünün ana değeri mesaj niyetini anlamak, doğru cevap üretmek ve CRM'e işlenebilir veri çıkarmaktır; bu yüzden API/test bütçesi çekirdek maliyettir.\n\n60.000 TL, pilot öncesi denemeler, prompt/akış kalibrasyonu ve gerçek müşteri konuşmalarında güvenilirlik testi için ayrıldı. Bu kalem doğrudan ürün doğrulama maliyetidir.",
      "budget-detail-cyllene-b4":
        "Bu bütçe satışa çıkabilecek görünür varlıkları kapsar: landing page, temel marka kimliği, demo panel, ürün ekranları, satış sunumu ve kısa demo anlatımı. Klinik/güzellik işletmelerine sadece teknik vaat değil, görülebilir ve anlaşılır bir çözüm sunmak gerekir.\n\n60.000 TL; tasarım, metin, demo arayüzü ve satış materyalini birlikte kapsayacak şekilde ayrıldı. Yatırımcı açısından bu kalem ürünün pazara anlatılabilir hale gelmesini sağlar.",
      "budget-detail-cyllene-b5":
        "Bu kalem Meta/Google reklam testleri, sosyal medya denemeleri, kreatif üretimi ve küçük ölçekli lead toplama kampanyaları için ayrıldı. Cyllene Flow'un hedef kitlesi reklam veren işletmeler olduğu için pazar mesajı gerçek kampanya verisiyle test edilmelidir.\n\n120.000 TL, tek seferde büyük kampanya harcaması değil; farklı mesaj, sektör ve teklif varyasyonlarını test etmek için kontrollü deney bütçesidir. Amaç ilk pilot görüşmelerini ve hangi vaadin çalıştığını ölçmektir.",
      "budget-detail-cyllene-b6":
        "Bu bütçe saha görüşmeleri, klinik/güzellik merkezi ziyaretleri, ulaşım, satış toplantıları, demo hazırlığı ve müşteri bulma operasyonu için ayrıldı. Bu ürün yalnızca online formla satılacak kadar basit değildir; ilk müşterilerde güven, demo ve yüz yüze problem doğrulama önemlidir.\n\n40.000 TL, ilk 10-20 görüşme ve pilot müşteri bulma süreci için düşük ama gerekli bir satış geliştirme tamponudur.",
      "budget-detail-cyllene-b7":
        "Bu kalem pilot dönemde konuşmaları izlemek, müşteri operasyonunu anlamak, sekreter akışlarını gözlemlemek ve gerektiğinde manuel destek vermek için ayrıldı. İnsan devralma modu ve gerçek işletme kullanımı, sadece yazılımla değil operasyon gözlemiyle doğrulanır.\n\n90.000 TL; birkaç aylık yarı zamanlı operasyon desteği, müşteri takibi, kurulum sonrası eğitim ve pilotlarda canlı süreç kontrolünü kapsar. Ürünün sahadaki gerçek davranışını anlamak için kritik kalemdir.",
      "budget-detail-cyllene-b8":
        "Bu kalem KDV, fatura, beklenmeyen resmi giderler, fiyat değişimleri, API/araç kullanım sapmaları ve küçük operasyonel riskler için ayrılmış tampondur. Erken aşama projelerde tüm maliyetleri kuru kuruya net tahmin etmek yanıltıcı olur; tampon bütçe nakit akışını korur.\n\n55.000 TL, toplam 500.000 TL plan içinde yaklaşık yüzde 11 operasyonel güvenlik alanı bırakır. Bu oran erken MVP ve pilot satış süreci için makul bir risk tamponudur.",
    },
    logo: "",
    accent: "#38bdf8",
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    archived: false,
  };

  return project;
}

async function main() {
  const user = await findUserByEmail(TARGET_EMAIL);
  if (!user) throw new Error(`User not found: ${TARGET_EMAIL}`);

  const { data: existing, error: findError } = await supabase
    .from("projects")
    .select("id")
    .eq("user_id", user.id)
    .eq("title", "Cyllene Flow")
    .maybeSingle();
  if (findError) throw findError;

  const metadata = cylleneFlowProject(user.id, existing?.id);

  const row = {
    id: metadata.id,
    user_id: user.id,
    title: metadata.title,
    purpose: metadata.pitch,
    budget: metadata.budget || 0,
    tech_architecture: metadata.sectionData.custom_cyllene_flow,
    metadata,
  };

  const { error } = existing
    ? await supabase.from("projects").update(row).eq("id", existing.id)
    : await supabase.from("projects").insert(row);

  if (error) throw error;
  console.log(
    `${existing ? "Updated" : "Inserted"} Cyllene Flow for ${TARGET_EMAIL} (${user.id})`
  );
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
