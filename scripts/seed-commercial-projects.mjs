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

const commercialProjects = [
  {
    title: "Cyllene Lex",
    tagline: "Avukatlar için AI dosya, dava ve evrak asistanı",
    pitch: "Müvekkil, dava dosyası, evrak, süre ve dilekçe taslaklarını tek hukuk panelinde düzenleyen avukat denetimli AI ofis asistanı.",
    description: "Solo avukatlar ve küçük hukuk büroları için CRM, dosya yönetimi, belge özeti, süre takibi ve dilekçe taslağı üreten güvenli çalışma alanı.",
    audience: "Solo avukatlar, 2–10 kişilik hukuk büroları, icra, kira, iş hukuku, aile hukuku ve ticaret hukuku çalışan ekipler.",
    problem: "UYAP, UETS, e-imza, duruşma, tebligat, müvekkil ve evrak takibi arasında günlük ofis işi parçalanıyor.",
    solution: "Müvekkil ve dosya kartları, PDF yükleme, AI belge özeti, süre takvimi, görevler ve avukatın kontrol ettiği dilekçe taslakları.",
    revenueModel: "Solo paket aylık 1.500–3.500 TL; büro paketi aylık 5.000–15.000 TL; kurulum ve eğitim 10.000–50.000 TL.",
    successMetric: "Aktif dosya, AI ile özetlenen belge, kaçırılmayan süre/duruşma, avukat başına kazanılan haftalık zaman ve yenileme oranı.",
    assumptions: "İlk sürüm resmi sistemlere izinsiz erişmeden manuel giriş, belge yükleme, takvim ve AI özet ile değer üretebilir; ürün hukuki tavsiye vermez.",
    positioning: "Eski tip hukuk takip programı değil; küçük hukuk bürosunun Türkçe, modern ve avukat denetimli AI çalışma alanı.",
    budget: 500000, progress: 12, status: "planning", accent: "#38bdf8",
    tags: ["legal-tech", "ai", "saas", "kvkk", "b2b"],
    milestones: ["Büro, kullanıcı, müvekkil ve dosya kartları", "Belge yükleme ve klasörleme", "AI belge özeti ve dosya içi arama", "Duruşma/süre takvimi", "Dilekçe taslak motoru", "5 hukuk bürosuyla pilot"],
    market: "Türkiye'deki küçük hukuk büroları için günlük operasyon yükü yüksek; güvenli, Türkçe legal AI katmanında modern ürün boşluğu var.",
    alternatives: "UYAP/UETS, mevcut hukuk takip programları, e-posta, klasörler, Excel ve manuel takvim.",
    opportunity: "Belge özeti ve iş akışı AI ile hızlanıyor; küçük bürolar kurumsal legal AI araçlarının dışında kalıyor.",
    competitors: "Harvey, Clio, Spellbook, EvenUp ve yerel hukuk ofisi takip programları.",
    channels: "Baro çevreleri, LinkedIn, hukukçu YouTube kanalları, WhatsApp üzerinden birebir demo.",
  },
  {
    title: "Roj Match / Heval Chat",
    tagline: "Kürtçe dating ve güvenli sosyal tanışma uygulaması",
    pitch: "Kürtçe konuşan veya Kürt kültürüyle bağ kurmak isteyen 18+ kullanıcılar için güvenli, saygılı ve diaspora odaklı sosyal tanışma alanı.",
    description: "Kurmancî, Soranî, Türkçe ve İngilizce destekli; profil, match, güvenli chat, raporlama ve güçlü moderasyon katmanı olan niş bir sosyal uygulama.",
    audience: "Türkiye, Irak Kürdistan Bölgesi, Suriye, İran ve Avrupa diasporasındaki 18+ Kürt gençleri ve profesyoneller.",
    problem: "Genel dating uygulamalarında sahte profil, güven sorunu, kültürel uyumsuzluk ve swipe yorgunluğu yaygın.",
    solution: "Kültürel profile dayalı eşleşme, yaş/doğrulama, raporla-engelle, AI spam/taciz tespiti ve topluluk/etkinlik modu.",
    revenueModel: "Premium abonelik, profil doğrulama, boost/görünürlük, ciddi ilişki modu ve etkinlik/dijital buluşma bileti.",
    successMetric: "Doğrulanmış profil oranı, kadın kullanıcı oranı, match ve sohbet başlatma oranı, şikâyet oranı, 7/30 gün retention ve premium dönüşüm.",
    assumptions: "Önce landing page ve bekleme listesiyle topluluk talebi test edilmeli; güvenlik, moderasyon ve 18+ doğrulama ürünün temelidir.",
    positioning: "Politik değil; kültür, dil, saygı ve güvenli sosyal bağ üzerine kurulu premium diaspora topluluk ürünü.",
    budget: 850000, progress: 3, status: "idea", accent: "#a78bfa",
    tags: ["mobile", "community", "dating", "diaspora", "moderation"],
    milestones: ["Landing page ve bekleme listesi", "Çok dilli onboarding", "18+ yaş ve profil doğrulama", "Match ve güvenli chat", "Raporla/engelle ve moderasyon paneli", "Topluluk pilotu"],
    market: "Kültürel bağlamı merkezine alan niş dating uygulamaları güçlü topluluk yaratabilir; diaspora ilk giriş noktasıdır.",
    alternatives: "Tinder, Bumble, Hinge, Muzz ve mevcut küçük Kürt odaklı uygulamalar.",
    opportunity: "Kültürel kalite, kadın güvenliği ve iyi moderasyonla premium bir boşluk yaratılabilir.",
    competitors: "Tinder, Bumble, Hinge, Muzz, Mem u Zin, Evindari ve Evîn.",
    channels: "Instagram, TikTok, Kürtçe mikro influencerlar ve diaspora toplulukları.",
  },
  {
    title: "Cyllene Agency Intelligence",
    tagline: "Ajanslar için white-label AI rapor paneli",
    pitch: "Ajansların müşterilerine daha profesyonel, estetik ve stratejik rapor sunmasını sağlayan white-label AI paneli.",
    description: "Müşteri bazlı dashboard, manuel veya bağlı metrikler, AI strateji notu, PDF/portal paylaşımı ve ajans markasıyla sunulan raporlama ürünü.",
    audience: "Sosyal medya ve performans ajansları, SEO danışmanları, web ajansları ve freelancer pazarlamacılar.",
    problem: "Ajanslar müşterilerine çoğunlukla ekran görüntüsü, Excel veya yüzeysel metrik sunuyor; 'ne oldu ve şimdi ne yapacağız?' sorusu yanıtsız kalıyor.",
    solution: "Metrikleri tek yerde toplayan, AI ile yorumlayan, stratejik öneri ve premium PDF/portal üreten müşteri rapor sistemi.",
    revenueModel: "Ajans başına aylık abonelik, müşteri sayısına göre paket ve white-label özel kurulum.",
    successMetric: "Ajans başına müşteri sayısı, aylık oluşturulan rapor, rapor üretim süresi, görüntülenme ve abonelik yenileme oranı.",
    assumptions: "İlk satış için beş ajans pilotu yeterli; başlangıçta manuel metrik girişiyle entegrasyon karmaşıklığı ertelenebilir.",
    positioning: "Gösterge paneli değil; ajansın müşterisine sunduğu, Türkçe anlatımı güçlü stratejik rapor katmanı.",
    budget: 375000, progress: 10, status: "planning", accent: "#60a5fa",
    tags: ["agency", "reporting", "ai", "white-label", "saas"],
    milestones: ["Ajans ve müşteri hesapları", "Manuel metrik girişi", "AI rapor üretimi", "PDF ve müşteri portalı", "White-label renk/logo", "5 ajans pilotu"],
    market: "Ajanslar raporlamayı doğrudan müşteriye değer olarak yansıtabilir; yerel dil ve anlatım güçlü bir fark yaratır.",
    alternatives: "Looker Studio, Excel, ekran görüntüleri ve manuel sunumlar.",
    opportunity: "Ajansların daha hızlı, daha estetik ve daha yorumlu rapor ihtiyacı sürekli; AI üretim süresini ciddi azaltabilir.",
    competitors: "AgencyAnalytics, Whatagraph, Databox ve Looker Studio.",
    channels: "Demo PDF'ler, LinkedIn, ajans grupları, Instagram içerikleri ve doğrudan ajans demoları.",
  },
  {
    title: "Cyllene Clinic Scribe",
    tagline: "Klinikler için AI ön görüşme ve hasta notu asistanı",
    pitch: "Hasta ön kayıt, randevu öncesi bilgi toplama, görüşme özeti ve takip görevlerini düzenleyen klinik operasyon asistanı.",
    description: "Diş, estetik ve özel muayenehaneler için hasta ön formu, AI özeti, klinik notu, takip görevi ve randevu hazırlık paneli.",
    audience: "Diş klinikleri, estetik/güzellik merkezleri, fizik tedavi, psikolog/terapist ofisleri ve özel muayenehaneler.",
    problem: "Randevu öncesi hasta bilgisi, notlar, eksikler ve takip adımları dağınık kalıyor; personel ve hekim zaman kaybediyor.",
    solution: "Ön formu AI ile özetleyen, klinik notu ve takip görevini hasta kartında toplayan, randevu öncesini hazırlayan sistem.",
    revenueModel: "Klinik başına aylık 3.000–15.000 TL ve 15.000–60.000 TL kurulum/eğitim.",
    successMetric: "Tamamlanan ön form oranı, eksik bilgi azalması, personel zaman tasarrufu, takip dönüşü ve randevuya gelmeme oranı.",
    assumptions: "Tıbbi teşhis veya tavsiye vermeden; kayıt, özet, iş akışı ve operasyon katmanında başlanmalı. KVKK kritik.",
    positioning: "Klinik yönetim sistemi değil; hasta görüşmesi ve takip operasyonunu sadeleştiren Türkçe AI çalışma alanı.",
    budget: 500000, progress: 8, status: "planning", accent: "#34d399",
    tags: ["health-tech", "ai", "clinic", "kvkk", "saas"],
    milestones: ["Hasta ön formu", "Randevu öncesi AI özeti", "Klinik notu ve takip görevi", "Basit hasta kartı", "Personel rolleri", "3 klinikle pilot"],
    market: "Küçük klinikler için pratik hasta hazırlığı ve takip ihtiyacı yüksek; küresel AI scribe ürünleri yerel iş akışına tam oturmuyor.",
    alternatives: "Klinik yönetim yazılımları, WhatsApp, not defteri, Excel ve manuel hasta kaydı.",
    opportunity: "AI scribe pazarı büyürken, Türkçe ve WhatsApp'a yakın küçük klinik akışı belirgin bir giriş noktasıdır.",
    competitors: "Abridge, Nabla, Freed, Ambience, DeepScribe ve yerel klinik yönetim yazılımları.",
    channels: "Diş ve estetik kliniklerine birebir demo, mevcut Cyllene Flow satış hattı ve WhatsApp.",
  },
  {
    title: "Cyllene Tender Radar",
    tagline: "İhale, fırsat takip ve AI şartname özeti",
    pitch: "Firmaların uygun ihaleleri, şartnameleri, son tarihleri ve fırsatları takip edip AI ile özetlemesini sağlayan B2B panel.",
    description: "Firma profili, anahtar kelime takibi, manuel ihale kaydı, PDF şartname özeti, uygunluk skoru, hatırlatma ve ekip görevleri.",
    audience: "İnşaat ve yazılım firmaları, temizlik/güvenlik şirketleri, medikal tedarikçiler ve danışmanlık firmaları.",
    problem: "KOBİ'ler uygun ihaleyi ayıklamakta, şartname okumakta ve son tarihi takip etmekte zorlanıyor; fırsat kaçırmak doğrudan para kaybı.",
    solution: "Şartnameyi özetleyen, firma profilini fırsatla eşleştiren, risk/uygunluk notu ve görev akışı veren fırsat pipeline'ı.",
    revenueModel: "Firma başına aylık abonelik, sektörel paket ve 10.000–30.000 TL kurulum.",
    successMetric: "Takip edilen ihale, uygun bulunan fırsat, başvuruya dönüşüm, kaçırılmayan son tarih ve tasarruf edilen zaman.",
    assumptions: "İlk MVP yasal veri kullanımına dikkat ederek manuel PDF yükleme ve AI özet ile çıkarılabilir.",
    positioning: "İhale listesi değil; 'bana uygun fırsatı bul ve karar için özetle' diyen firmaya çalışma alanı.",
    budget: 350000, progress: 5, status: "idea", accent: "#f59e0b",
    tags: ["procurement", "b2b", "ai", "documents", "saas"],
    milestones: ["Firma profili ve anahtar kelimeler", "Manuel ihale/fırsat kaydı", "PDF şartname yükleme", "AI özet ve uygunluk skoru", "Son tarih hatırlatma", "Sektörel pilot"],
    market: "İhale takibi doğrudan gelir fırsatına bağlı olduğu için B2B ödeme motivasyonu güçlüdür.",
    alternatives: "İhale listeleme siteleri, resmi sistemler, e-posta uyarıları, Excel ve manuel PDF okuma.",
    opportunity: "AI ile uzun şartnamenin hızlı okunması ve şirket profiline göre eleme, farklılaşan operasyonel değer üretir.",
    competitors: "İhale listeleme siteleri, TED veri sistemleri ve resmi ihale platformları.",
    channels: "Ticaret odaları, LinkedIn, sektör grupları ve doğrudan firma demosu.",
  },
  {
    title: "Cyllene BuildOps",
    tagline: "Müteahhit, şantiye ve taşeron iş takip sistemi",
    pitch: "Şantiye, ekip, taşeron, malzeme, masraf ve günlük iş akışını WhatsApp karmaşasından çıkaran pratik saha paneli.",
    description: "Şantiye kartı, görevler, fotoğraf kanıtı, malzeme/masraf takibi, taşeron kartı, hakediş ve haftalık ilerleme raporu.",
    audience: "Küçük müteahhitler, taşeron ekipleri, mimarlık ofisleri, inşaat malzemesi firmaları ve şantiye danışmanları.",
    problem: "Saha bilgisi WhatsApp, telefon, defter ve sözlü takipte dağılıyor; iş, malzeme ve hakediş görünürlüğü kayboluyor.",
    solution: "Mobil kullanımı kolay; günlük iş, fotoğraf, malzeme, masraf ve gecikme takibini tek şantiye kartında toplayan sistem.",
    revenueModel: "Şantiye başına aylık ücret, firma paketi ve kurulum/eğitim.",
    successMetric: "Şantiye başına günlük kayıt, tamamlanan görev, geciken iş, malzeme maliyeti, fotoğraf kanıtı ve haftalık ilerleme.",
    assumptions: "Doğu Anadolu'da birebir satış avantajı var; ürün teknik değil, saha çalışanının kullanacağı kadar pratik olmalı.",
    positioning: "Ağır ERP değil; küçük inşaat ekibinin günlük saha hafızası ve operasyon panosu.",
    budget: 500000, progress: 4, status: "idea", accent: "#fb923c",
    tags: ["construction", "field-ops", "b2b", "mobile", "saas"],
    milestones: ["Şantiye, ekip ve taşeron kartları", "Günlük iş ve fotoğraf kaydı", "Malzeme/masraf takibi", "Hakediş ve gecikme uyarısı", "Haftalık şantiye raporu", "Saha pilotu"],
    market: "İnşaat ve taşeron işleri Türkiye genelinde dağınık yürür; saha görünürlüğü doğrudan maliyet ve teslim kalitesiyle ilişkilidir.",
    alternatives: "WhatsApp, telefon, defter, Excel ve genel amaçlı görev uygulamaları.",
    opportunity: "Fotoğraf kanıtı ve basit günlük kayıt ile masaüstü ERP'lerin kapsamadığı saha akışına girilebilir.",
    competitors: "Genel proje yönetimi araçları, şantiye ERP'leri ve manuel takip.",
    channels: "Tanıdık müteahhit/taşeron çevresi, saha demo videoları ve yerinde satış.",
  },
  {
    title: "Cyllene Ledger",
    tagline: "Esnaf ve KOBİ için tahsilat, evrak ve masraf asistanı",
    pitch: "Küçük işletmenin alacak, borç, masraf, evrak ve tahsilat düzenini sade bir AI destekli patron panelinde toplayan asistan.",
    description: "Müşteri/tedarikçi kartları, alacak-borç kaydı, masraf, evrak fotoğrafı, tahsilat hatırlatması ve AI haftalık nakit özeti.",
    audience: "Esnaf, küçük KOBİ, servis/onarım işletmeleri, yerel toptancılar, ajanslar ve klinikler.",
    problem: "Birçok küçük işletme muhasebeciye belge verse de günlük nakit, alacak, borç ve tahsilat disiplinini yeterince görünür yönetemiyor.",
    solution: "Muhasebecinin yerine geçmeden, patrona günlük para görünürlüğü, tahsilat takibi, evrak düzeni ve haftalık özet veren araç.",
    revenueModel: "Aylık 500–2.500 TL, kurulum/eğitim ve muhasebeci/ajans kanal satışı.",
    successMetric: "Takip edilen alacak, tahsil edilen tutar, geciken ödeme, evrak eksikliği, haftalık nakit durumu ve aktif kullanıcı oranı.",
    assumptions: "Büyük muhasebe yazılımlarıyla yarışmak yerine basit, patron odaklı para takip asistanı konumuna odaklanmalı.",
    positioning: "Tam muhasebe değil; küçük işletme sahibinin haftalık para aynası.",
    budget: 325000, progress: 5, status: "idea", accent: "#22c55e",
    tags: ["finance", "sme", "collections", "ai", "saas"],
    milestones: ["Müşteri ve tedarikçi kartları", "Alacak/borç ve masraf kaydı", "Evrak fotoğrafı", "Tahsilat hatırlatması", "AI haftalık finans özeti", "Esnaf pilotu"],
    market: "Küçük işletmelerin nakit ve tahsilat disiplini için sade araç ihtiyacı yaygın; mevcut muhasebe çözümleri ağır kalabiliyor.",
    alternatives: "Paraşüt, Logo, Mikro, defter, Excel, WhatsApp ve muhasebeciyle telefon trafiği.",
    opportunity: "AI haftalık yorum, WhatsApp hatırlatma ve sade arayüzle günlük işletme sahibine doğrudan değer sunabilir.",
    competitors: "Paraşüt, Logo, Mikro ve genel finans takip uygulamaları.",
    channels: "Esnaf ziyaretleri, WhatsApp demosu, kısa video ve muhasebeci/ajans ortaklıkları.",
  },
  {
    title: "Cyllene Atlas",
    tagline: "Yerel pazar ve bölgesel karar zekâsı",
    pitch: "Şehir, ilçe, rakip, müşteri, reklam ve trend sinyallerini haftalık karar raporuna dönüştüren yerel pazar zekâsı paneli.",
    description: "İşletme profili, rakip haritası, manuel veri, trend/kampanya notu, AI memo ve PDF rapor ile sektör bazlı karar desteği.",
    audience: "Klinikler, turizm işletmeleri, emlakçılar, ajanslar ve eğitim kurumları.",
    problem: "Yerel işletmeler reklam verse de bölgesel talep, rakip yoğunluğu ve müşteri davranışını aynı yerde okuyamıyor.",
    solution: "Yerel pazar sinyallerini ve rakipleri sadeleştirip, sektöre özel aksiyon önerisi üreten haftalık karar raporu.",
    revenueModel: "Kurulum, aylık abonelik ve rapor hizmeti.",
    successMetric: "Rakip sayısı, arama/trend sinyali, lead sayısı, kampanya önerisi, rapor okunma ve müşteri dönüşüm oranı.",
    assumptions: "Herkese pazar zekâsı satmak yerine klinik, ajans veya turizm gibi tek bir dikeyle başlanmalı.",
    positioning: "Genel dashboard değil; belirli bir şehir ve sektör için aksiyona dönük karar memo'su.",
    budget: 375000, progress: 4, status: "idea", accent: "#06b6d4",
    tags: ["market-intelligence", "local-data", "ai", "reports", "b2b"],
    milestones: ["İşletme profili", "Rakip listesi ve harita", "Manuel veri/sinyal girişi", "AI haftalık memo", "PDF rapor", "Bir dikeyde pilot"],
    market: "Yerel karar vericiler karmaşık analitik araçlar yerine sektör ve lokasyon bağlamı olan sade yorum arıyor.",
    alternatives: "Power BI, Databox, Looker Studio, Semrush, Similarweb ve manuel araştırma.",
    opportunity: "Yerel veri, sektör şablonu ve AI yorumunu aynı raporda buluşturmak küçük işletme için erişilebilir olabilir.",
    competitors: "Power BI, Databox, Looker Studio, Semrush ve Similarweb.",
    channels: "Ajanslar üzerinden satış, klinik/turizm/emlak sektörü odaklı demolar.",
  },
  {
    title: "Cyllene Real Estate Locus",
    tagline: "Emlak ve lokasyon değer analizi",
    pitch: "Mahalle, cadde veya yatırım bölgesini lokasyon, çevre, hizmet, ulaşım ve risk sinyalleriyle analiz eden premium emlak raporu.",
    description: "Bölge seçimi, POI analizi, manuel rakip/ilan verisi, lokasyon skoru, AI yatırım notu ve müşteri sunumuna hazır PDF.",
    audience: "Emlakçılar, inşaat firmaları, gayrimenkul yatırımcıları, değerleme danışmanları ve belediyeler.",
    problem: "Emlak kararları çoğu zaman söylentiyle veriliyor; lokasyon değeri, çevre hizmetleri ve gelişim sinyalleri birlikte okunmuyor.",
    solution: "Harita, çevre noktaları, kullanıcı verisi ve yatırım mantığını birleştirerek anlaşılır lokasyon skoru ve raporu üretmek.",
    revenueModel: "Rapor başına satış ve emlak ofisi için aylık paket.",
    successMetric: "Üretilen rapor, müşteri dönüşümü, rapor sonrası ziyaret/satış ve abonelik yenileme.",
    assumptions: "İlan verisi scraping ile başlamamalı; açık harita ve kullanıcı girdisiyle güvenli bir başlangıç yapılmalı.",
    positioning: "İlan sitesi değil; emlak danışmanının müşterisine sunduğu açıklanabilir yatırım/lokasyon raporu.",
    budget: 375000, progress: 3, status: "idea", accent: "#e879f9",
    tags: ["real-estate", "location", "maps", "ai", "reports"],
    milestones: ["Bölge seçimi", "POI ve çevre analizi", "Manuel rakip/ilan girişi", "Lokasyon skoru", "AI yatırım notu", "Demo PDF"],
    market: "Gelişen bölgelerde lokasyon kararının veriyle desteklenmesi emlak ofisi ve yatırımcı için somut satış malzemesi olabilir.",
    alternatives: "İlan siteleri, harita servisleri, manuel ekspertiz ve kulaktan dolma bilgi.",
    opportunity: "Mevcut servisler fiyat veya ham veri sunuyor; müşteri sunumuna hazır, açıklanabilir lokasyon yorumu eksik kalıyor.",
    competitors: "İlan siteleri, harita servisleri ve değerleme danışmanlığı.",
    channels: "Emlak ofislerine demo rapor, inşaat firmalarına saha sunumu ve yatırım içerik üreticileri.",
  },
  {
    title: "Cyllene Sentinel",
    tagline: "Uydu, tarım, iklim ve arazi zekâsı",
    pitch: "Uydu, hava, kuraklık, yangın ve arazi verilerini kullanarak tarım paydaşlarına saha zekâsı ve risk raporu sağlayan harita ürünü.",
    description: "Parsel seçimi, NDVI/bitki sağlığı, hava ve yağış, risk skoru, AI yorum ve haftalık arazi raporu.",
    audience: "Büyük çiftçiler, ziraat mühendisleri, kooperatifler, belediyeler ve tarım danışmanları.",
    problem: "Su, sıcaklık, kuraklık ve verim riski artıyor; arazi sinyalleri sahada düzenli ve anlaşılır izlenemiyor.",
    solution: "Uydu ve iklim verisini tek parsel için basitleştirip risk, bitki sağlığı ve aksiyon notu üreten harita temelli panel.",
    revenueModel: "Arazi başına rapor, danışman paketi ve kooperatif paketi; hibe/proje desteği de araştırılabilir.",
    successMetric: "İzlenen arazi, risk alarmı, bitki sağlığı skoru, yağış eksikliği, ısı stresi ve rapor okunma oranı.",
    assumptions: "Tek tek çiftçiye SaaS satışı zor olabilir; ziraat danışmanı ve kooperatif kanalı ilk dağıtım yolu olmalı.",
    positioning: "Ham uydu görüntüsü değil; yerel bağlamda okunabilir arazi ritmi ve saha risk raporu.",
    budget: 575000, progress: 2, status: "idea", accent: "#84cc16",
    tags: ["agritech", "satellite", "climate", "maps", "ai"],
    milestones: ["Tek parsel seçimi", "Uydu görüntüsü ve NDVI", "Hava/yağış verisi", "Risk skoru", "AI haftalık rapor", "Ziraat danışmanı pilotu"],
    market: "Kuraklık ve iklim riski tarım kararlarını zorlaştırıyor; teknik verinin danışmanlık paketine çevrilme potansiyeli var.",
    alternatives: "CropX, OneSoil, Planet, Sentinel Hub, ziraat danışmanlarının manuel saha takibi.",
    opportunity: "Yerel dil, uygun fiyat ve danışman/kooperatif modeli küresel araçların erişemediği kullanım alanı yaratabilir.",
    competitors: "CropX, OneSoil, Planet ve Sentinel Hub.",
    channels: "Ziraat mühendisleri, kooperatifler, belediyeler ve harita tabanlı canlı demolar.",
  },
  {
    title: "Cyllene Export Radar",
    tagline: "İhracat ve ticaret fırsat zekâsı",
    pitch: "KOBİ ve üreticilere ürünlerini hangi pazara satabileceklerini veriyle analiz eden ülke fırsat skoru ve AI pazar raporu.",
    description: "Ürün girişi, ülke karşılaştırma, ticaret hacmi, rekabet/dijital talep sinyali, fırsat skoru ve pazar giriş raporu.",
    audience: "KOBİ'ler, üreticiler, ihracat danışmanları, ticaret odaları ve e-ticaret firmaları.",
    problem: "Üreticiler hedef ülke, fiyat, rekabet, lojistik ve talebi sistemli değerlendiremediği için ihracat kararını erteleyebiliyor.",
    solution: "Ürün ve ülke verisini karşılaştıran, pazar fırsatını açıklayan, ilk giriş için net öneri veren rapor çalışma alanı.",
    revenueModel: "Rapor başına satış ve aylık ihracat danışman paneli.",
    successMetric: "Üretilen rapor, fırsat skoru, teklif dönüşümü, müşteri görüşmesi ve abonelik yenileme.",
    assumptions: "Canlı API karmaşıklığına girmeden önce yarı manuel araştırma + AI rapor hizmetiyle talep doğrulanabilir.",
    positioning: "Ham ticaret verisi değil; KOBİ'nin anlayacağı dille ürün-pazar eşleşmesi ve ilk giriş önerisi.",
    budget: 425000, progress: 3, status: "idea", accent: "#14b8a6",
    tags: ["export", "trade", "market-intelligence", "ai", "b2b"],
    milestones: ["Ürün girişi", "Hedef ülke karşılaştırması", "Ticaret hacmi/rekabet sinyali", "Fırsat skoru", "AI pazar raporu", "KOBİ pilotu"],
    market: "Özellikle Doğu ve Güneydoğu'daki üreticiler için Irak, Körfez, Avrupa ve diaspora pazarları potansiyel giriş noktalarıdır.",
    alternatives: "UN Comtrade, Trademap, danışmanlık şirketleri, Excel ve manuel pazar araştırması.",
    opportunity: "Karmaşık ticaret verisini hızlı, anlaşılır ve eyleme dönük rapora çevirmek KOBİ için erişilebilir değer yaratır.",
    competitors: "UN Comtrade, Trademap ve geleneksel ihracat danışmanlığı.",
    channels: "Ticaret odaları, LinkedIn, KOBİ toplantıları ve ihracat danışmanları.",
  },
  {
    title: "Cyllene Media Lens",
    tagline: "Medya, siyaset ve anlatı analizi",
    pitch: "Haber ve kamusal anlatı akışını konu, aktör, ton, risk ve gündem değişimi üzerinden kaynaklı biçimde görselleştiren analiz ürünü.",
    description: "Konu takibi, kaynak haritası, aktör/entity çıkarımı, ton analizi, zaman çizgisi ve haftalık çok dilli rapor.",
    audience: "Gazeteciler, araştırmacılar, STK'lar, akademisyenler, medya ajansları ve düşünce kuruluşları.",
    problem: "Hızlı gündem, bilgi kirliliği ve kutuplaşma nedeniyle medya akışındaki anlatı değişimlerini kaynaklı biçimde takip etmek zor.",
    solution: "Seçilen konulardaki haberleri toplayıp aktör, ton, kaynak çeşitliliği ve anlatı kümelerini haftalık rapora dönüştürmek.",
    revenueModel: "Araştırma raporu, kurum aboneliği ve özel izleme paketi.",
    successMetric: "Haber hacmi, aktör görünürlüğü, ton değişimi, kaynak çeşitliliği, ani gündem sıçraması ve rapor okunma oranı.",
    assumptions: "Ürün politik manipülasyon aracı olmamalı; şeffaf kaynaklı araştırma ve medya okuryazarlığı aracı olarak kalmalı.",
    positioning: "Gündemi tekrar eden bir dinleme aracı değil; anlatının yönünü, kaynaklarını ve değişimini görünür kılan araştırma katmanı.",
    budget: 500000, progress: 2, status: "idea", accent: "#64748b",
    tags: ["media", "research", "nlp", "ai", "analytics"],
    milestones: ["Üç konu takibi", "Haber kaynak listesi", "Aktör ve ton analizi", "Zaman çizgisi", "Haftalık PDF", "Araştırmacı/STK pilotu"],
    market: "Çok dilli ve bölgesel bağlama duyarlı medya araştırması; gazetecilik, STK ve akademi için niş ama güçlü bir ihtiyaca cevap verebilir.",
    alternatives: "Meltwater, Brandwatch, Talkwalker, GDELT ve manuel medya takibi.",
    opportunity: "Türkçe, Kürtçe ve Arapça bağlamı ile şeffaf kaynaklı raporlama, küresel dinleme araçlarından ayrışabilir.",
    competitors: "Meltwater, Brandwatch, Talkwalker ve GDELT.",
    channels: "Akademik çevreler, gazeteciler, STK'lar, medya ajansları ve düşünce kuruluşları.",
  },
];

const originalProjectGoals = {
  "Cyllene Lex": "Avukatların dava dosyası, müvekkil, duruşma, süre, e-tebligat, evrak, dilekçe taslağı ve ofis iş akışını tek panelden yönetmesini sağlamak. AI burada “avukat yerine karar veren” değil; evrak özetleyen, süre hatırlatan, dilekçe taslağı oluşturan, dosya içi arama yapan yardımcıdır.",
  "Roj Match / Heval Chat": "Kürtçe konuşan veya Kürt kültürüyle bağını korumak isteyen 18+ kullanıcılar için güvenli, saygılı, modern, kültürel bağlama duyarlı dating ve sosyal tanışma uygulaması yapmak.",
  "Cyllene Agency Intelligence": "Ajansların müşterilerine daha profesyonel, estetik, AI destekli, kaynaklı ve stratejik rapor sunmasını sağlamak.",
  "Cyllene Clinic Scribe": "Kliniklerin hasta ön kayıt, randevu öncesi bilgi toplama, görüşme özeti, işlem sonrası takip ve hasta dosyası notlarını düzenlemesini sağlamak.",
  "Cyllene Tender Radar": "Firmaların kendilerine uygun ihaleleri, şartnameleri, son tarihleri ve fırsatları takip edip AI ile özetlemesini sağlamak.",
  "Cyllene BuildOps": "Küçük/orta ölçekli müteahhitlerin şantiye, taşeron, malzeme, hakediş, günlük iş ilerleme, fotoğraf ve masraf takibini tek sistemden yapmasını sağlamak.",
  "Cyllene Ledger": "Küçük işletmelerin alacak, borç, masraf, evrak, fatura hatırlatma, tahsilat ve günlük kasa düzenini basit bir AI destekli panelle yönetmesini sağlamak.",
  "Cyllene Atlas": "Bir işletmenin şehir, ilçe, rakip, müşteri, reklam, trend ve lokasyon verisini okuyup haftalık karar raporu üretmek.",
  "Cyllene Real Estate Locus": "Bir mahalle, cadde veya yatırım bölgesinin emlak değerini lokasyon, işletme yoğunluğu, çevre hizmetleri, ulaşım, arama ilgisi ve risk sinyalleriyle analiz etmek.",
  "Cyllene Sentinel": "Uydu, hava, kuraklık, yangın ve arazi verilerini kullanarak çiftçilere, ziraat mühendislerine, kooperatiflere ve belediyelere saha zekâsı sağlamak.",
  "Cyllene Export Radar": "KOBİ’lere ve üreticilere hangi ürünü hangi pazara satabileceklerini veriyle analiz etmek.",
  "Cyllene Media Lens": "Haber, medya ve kamusal anlatı akışını analiz ederek konu, aktör, ton, risk, söylem ve gündem değişimlerini görselleştirmek.",
};

function toProject(definition, existingId) {
  const now = new Date().toISOString();
  const originalGoal = originalProjectGoals[definition.title];
  const customSections = [
    { id: "custom_mvp", label: "MVP kapsamı" },
    { id: "custom_flow", label: "Sistem akışı" },
    { id: "custom_priority", label: "İlk doğrulama" },
  ];
  return {
    id: existingId || randomUUID(),
    ...definition,
    description: originalGoal
      ? `Proje amacı:\n${originalGoal}\n\nTeknik / ürün özeti:\n${definition.description}`
      : definition.description,
    type: definition.title.includes("Roj Match") ? "app" : "saas",
    spent: null,
    currency: "₺",
    deadline: null,
    notes: `Kaynak: Cyllene güncel ticari proje listesi (23 Haziran 2026).\n\nİlk odak: ${definition.channels}`,
    links: [], attachments: [], budgetItems: [],
    milestones: definition.milestones.map((title, index) => ({ id: `${definition.title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-m${index + 1}`, title, done: false })),
    sectionData: {
      customSections,
      "market-size": definition.market,
      alternatives: definition.alternatives,
      opportunity: definition.opportunity,
      "direct-competitors": definition.competitors,
      "indirect-competitors": "Manuel takip, Excel, WhatsApp, e-posta, genel amaçlı araçlar ve danışmanlık hizmetleri.",
      channels: definition.channels,
      "primary-metric": definition.successMetric,
      "secondary-metrics": "Pilot müşteri görüşmesi, aktif kullanım, kullanıcı geri bildirimi, deneme süresi ve aboneliğe dönüşüm.",
      "risk-signals": definition.assumptions,
      custom_mvp: definition.milestones.slice(0, 4).map((item) => `• ${item}`).join("\n"),
      custom_flow: `${definition.audience} → ${definition.solution} → ölçülebilir sonuç → düzenli rapor/iş akışı.`,
      custom_priority: "Önce dar bir hedef müşteri grubu için demo çıkar; 5 gerçek müşteri sinyali alınca kapsamı genişlet.",
    },
    logo: "",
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
    .from("projects").select("id, title").eq("user_id", user.id);
  if (existingError) throw existingError;
  const existingByTitle = new Map(existingRows.map((row) => [row.title, row.id]));

  for (const definition of commercialProjects) {
    const existingId = existingByTitle.get(definition.title);
    const metadata = toProject(definition, existingId);
    const row = {
      id: metadata.id, user_id: user.id, title: metadata.title, purpose: metadata.pitch,
      budget: metadata.budget || 0, tech_architecture: metadata.sectionData.custom_flow, metadata,
    };
    const { error } = existingId
      ? await supabase.from("projects").update(row).eq("id", existingId)
      : await supabase.from("projects").insert(row);
    if (error) throw error;
    console.log(`${existingId ? "Updated" : "Inserted"}: ${definition.title}`);
  }
  console.log(`Completed ${commercialProjects.length} commercial projects for ${TARGET_EMAIL}.`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
