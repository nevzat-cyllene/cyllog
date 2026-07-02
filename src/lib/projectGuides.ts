import type { ProjectType } from "./types";

export interface ProjectGuide {
  intro: string;
  segmentTitle: string;
  segmentSubtitle: string;
  problemLabel: string;
  problemPlaceholder: string;
  solutionLabel: string;
  solutionPlaceholder: string;
  audienceLabel: string;
  audiencePlaceholder: string;
  valueLabel: string;
  valuePlaceholder: string;
  successMetricPlaceholder: string;
  assumptionsPlaceholder: string;
  pitchPlaceholder: string;
  descriptionPlaceholder: string;
}

export function projectGuide(type: ProjectType): ProjectGuide {
  if (["event", "workshop", "lesson", "education"].includes(type)) {
    return {
      intro:
        "Bu tipte proje; akış, katılımcı deneyimi, materyal hazırlığı ve tekrar kullanılabilir yapı üzerinden düşünülür.",
      segmentTitle: "Bağlam & akış",
      segmentSubtitle: "katılımcı, deneyim, uygulama dizisi",
      problemLabel: "Deneyimsel / operasyonel ihtiyaç",
      problemPlaceholder:
        "Katılımcı, öğretmen veya düzenleyici şu anda hangi hazırlık / koordinasyon / dikkat maliyetini yaşıyor?",
      solutionLabel: "Akış tasarımı",
      solutionPlaceholder:
        "Bu yapı deneyimi nasıl kolaylaştırıyor? Süre, materyal, akış, geri bildirim, paylaşım…",
      audienceLabel: "Katılımcı / kullanıcı profili",
      audiencePlaceholder:
        "Kim için? Öğrenci, öğretmen, ebeveyn, atölye katılımcısı, yaş aralığı, bağlam…",
      valueLabel: "Kaynak / etki modeli",
      valuePlaceholder:
        "Etki nerede oluşuyor? Zaman tasarrufu, öğrenme kalitesi, tekrar kullanım, kurum içi verim…",
      successMetricPlaceholder:
        "Örn. hazırlık süresini %30 azaltmak, katılımcı memnuniyetini yükseltmek, etkinliği tekrar kullanılabilir kılmak…",
      assumptionsPlaceholder:
        "Örn. öğretmenlerin materyal + akış + paylaşımı tek yerde tutmak isteyeceği varsayılıyor…",
      pitchPlaceholder:
        "Bu etkinlik / ders / atölye yapısı kim için ve hangi sonucu daha tutarlı üretmek için var?",
      descriptionPlaceholder:
        "Akış nasıl işleyecek, hangi bloklar var, hangi materyaller / roller / zaman pencereleri gerekiyor…",
    };
  }

  if (type === "travel") {
    return {
      intro:
        "Bu tipte proje; rota, zamanlama, konaklama, maliyet ve deneyim akışı üzerinden düşünülür.",
      segmentTitle: "Rota & deneyim kurgusu",
      segmentSubtitle: "konum, zaman, eşlik edenler, deneyim akışı",
      problemLabel: "Seyahat ihtiyacı / kısıtı",
      problemPlaceholder:
        "Bu seyahatte çözmek istediğin asıl mesele nedir? Dinlenme, lojistik netlik, bütçe disiplini, keşif yoğunluğu, aile uyumu…",
      solutionLabel: "Planlama yapısı",
      solutionPlaceholder:
        "Bu plan nasıl işleyecek? Şehir akışı, konaklama dizisi, ulaşım, günlük tempo, kritik rezervasyonlar…",
      audienceLabel: "Katılımcı profili",
      audiencePlaceholder:
        "Kimlerle gidiliyor? Tek kişi, çift, arkadaş grubu, aile; yaş, tempo beklentisi, hassasiyetler…",
      valueLabel: "Bütçe / deneyim mantığı",
      valuePlaceholder:
        "Bu planın iyi sayılması neye bağlı? Daha az kaos, daha iyi zaman kullanımı, bütçe kontrolü, daha kaliteli deneyim…",
      successMetricPlaceholder:
        "Örn. günlük tempoyu aşmamak, toplam bütçe sınırına uymak, kritik rezervasyonları önceden kapatmak…",
      assumptionsPlaceholder:
        "Örn. seçilen rota temposunun grup için sürdürülebilir olduğu, ulaşım sürelerinin gerçekçi olduğu varsayılıyor…",
      pitchPlaceholder:
        "Bu seyahat planı hangi kişi veya grup için nasıl bir deneyimi daha net ve stressiz kılacak?",
      descriptionPlaceholder:
        "Gün gün rota, konaklama, ulaşım, beklenti, rezervasyon ve dikkat edilmesi gerekenleri yaz…",
      };
  }

  if (type === "writing") {
    return {
      intro:
        "Bu tipte proje; tez/ana fikir, okuyucu, bölüm planı, yazım ritmi ve yayınlama yolu üzerinden düşünülür.",
      segmentTitle: "Okuyucu & tez",
      segmentSubtitle: "hedef okuyucu, ana iddia, ton",
      problemLabel: "Okuyucu ihtiyacı / boşluk",
      problemPlaceholder:
        "Bu metin hangi soruyu cevaplıyor? Okuyucu şu anda hangi bilgi, bakış açısı veya anlatı boşluğunu yaşıyor?",
      solutionLabel: "Tez & yaklaşım",
      solutionPlaceholder:
        "Ana iddia veya hikâye nedir? Hangi yapı ile anlatılacak — kurgu, araştırma, deneme, rehber…",
      audienceLabel: "Hedef okuyucu profili",
      audiencePlaceholder:
        "Kim okuyacak? Yaş, ilgi alanı, okuma alışkanlığı, akademik/genel okur, dil düzeyi…",
      valueLabel: "Yayın / değer modeli",
      valuePlaceholder:
        "Nasıl yayınlanacak ve değer nasıl oluşacak? Yayınevi, self-publish, dergi, blog, akademik dergi, telif…",
      successMetricPlaceholder:
        "Örn. taslağı 3 ayda bitirmek, haftada 5.000 kelime, dergiye kabul, ilk 1.000 okur…",
      assumptionsPlaceholder:
        "Örn. bu konuda okuyucu talebinin var olduğu, seçilen formatın konuya uygun olduğu varsayılıyor…",
      pitchPlaceholder:
        "Bu kitap / makale kimin için hangi soruyu, hangi özgün açıyla cevaplıyor?",
      descriptionPlaceholder:
        "Bölüm yapısı, anlatım tonu, kaynaklar, yazım ritmi ve yayınlama planını anlat…",
    };
  }

  if (["creator", "content"].includes(type)) {
    return {
      intro:
        "Bu tipte proje; içerik hattı, kitle beklentisi, format tutarlılığı ve görünür çıktı akışı üzerinden düşünülür.",
      segmentTitle: "Kitle & içerik hattı",
      segmentSubtitle: "izleyici, format, üretim akışı",
      problemLabel: "İçerik / dikkat ihtiyacı",
      problemPlaceholder:
        "İzleyici veya topluluk şu anda hangi bilgi, eğlence, açıklık veya takip boşluğunu yaşıyor?",
      solutionLabel: "İçerik mekanizması",
      solutionPlaceholder:
        "Bu içerik hattı bunu nasıl çözüyor? Seri format, anlatım dili, tekrar eden tema, yayın ritmi, dağıtım…",
      audienceLabel: "Kitle profili",
      audiencePlaceholder:
        "Kim için? Hangi yaş, ilgi alanı, platform, dikkat eşiği, tüketim alışkanlığı?",
      valueLabel: "Büyüme / gelir mantığı",
      valuePlaceholder:
        "Değer nasıl oluşuyor? Sponsorluk, kurs, danışmanlık, topluluk büyümesi, lead toplama…",
      successMetricPlaceholder:
        "Örn. izlenme değil; geri dönüş oranı, saklama, mesaj kalitesi, dönüşüm, paylaşım…",
      assumptionsPlaceholder:
        "Örn. bu kitlenin bu anlatım biçimini sürdürülebilir biçimde takip edeceği varsayılıyor…",
      pitchPlaceholder:
        "Bu içerik hattı kim için hangi fikri veya değeri tekrar eden biçimde görünür kılıyor?",
      descriptionPlaceholder:
        "İçerik serisi nasıl akacak, hangi formatlar olacak, üretim ritmi nasıl işleyecek…",
    };
  }

  if (type === "web") {
    return {
      intro:
        "Bu tipte proje; bilgi mimarisi, sayfa akışı, ziyaretçi niyeti ve dönüşüm mantığı üzerinden düşünülür.",
      segmentTitle: "Ziyaretçi & sayfa akışı",
      segmentSubtitle: "bilgi mimarisi, ekran akışı, dönüşüm mantığı",
      problemLabel: "Ziyaretçi ihtiyacı / kırılma noktası",
      problemPlaceholder:
        "Ziyaretçi siteye neden geliyor ve bugün nerede kayboluyor? Bilgi eksikliği, güven sorunu, dağınık akış, zayıf CTA…",
      solutionLabel: "Sayfa mekanizması",
      solutionPlaceholder:
        "Bu web yapısı bunu nasıl çözüyor? Hero, akış, bölümler, güven unsurları, CTA, bilgi hiyerarşisi…",
      audienceLabel: "Ziyaretçi profili",
      audiencePlaceholder:
        "Kim gelecek? Müşteri, okuyucu, aday, topluluk üyesi; hangi cihazdan, hangi niyetle?",
      valueLabel: "Dönüşüm / çıktı mantığı",
      valuePlaceholder:
        "Bu web ürününde asıl çıktı ne? Başvuru, satış, kayıt, iletişim, yönlendirme, okunma, güven oluşturma…",
      successMetricPlaceholder:
        "Örn. form tamamlama oranı, CTA tıklaması, rezervasyon isteği, sayfa derinliği…",
      assumptionsPlaceholder:
        "Örn. ziyaretçinin bu içerik sırası ile ikna olacağı, sayfa akışının yeterince net olduğu varsayılıyor…",
      pitchPlaceholder:
        "Bu web ürünü hangi ziyaretçiye hangi sonucu daha net ve ikna edici biçimde sunuyor?",
      descriptionPlaceholder:
        "Ana sayfa, alt sayfalar, içerik sırası, CTA yapısı ve ziyaretçi akışını anlat…",
    };
  }

  if (["saas", "app"].includes(type)) {
    return {
      intro:
        "Bu tipte proje; davranış sürtünmesi, ürün akışı, değer yakalama ve doğrulanabilir kullanıcı ihtiyacı üzerinden düşünülür.",
      segmentTitle: "Segment & ürün mantığı",
      segmentSubtitle: "davranış, kullanım akışı, değer yakalama",
      problemLabel: "Davranışsal / operasyonel gerilim",
      problemPlaceholder:
        "Kullanıcı hangi karar veya iş akışında sürtünme yaşıyor? Hangi zaman / dikkat / koordinasyon maliyeti doğuyor?",
      solutionLabel: "Müdahale mekanizması",
      solutionPlaceholder:
        "Ürün bunu hangi mekanizma ile iyileştiriyor? Otomasyon, görünürlük, geri bildirim, şablon, zamanlama…",
      audienceLabel: "Segment & kullanım bağlamı",
      audiencePlaceholder:
        "Kim için? Rol, ekip tipi, kullanım sıklığı, ortam, iş akışı…",
      valueLabel: "Değer yakalama modeli",
      valuePlaceholder:
        "Gelir veya değer nasıl oluşuyor? Abonelik, ekip lisansı, zaman tasarrufu, dönüşüm, retention…",
      successMetricPlaceholder:
        "Örn. haftalık aktif kullanıcı, dönüşüm oranı, tutunma, görev tamamlama süresi…",
      assumptionsPlaceholder:
        "Örn. kullanıcıların bu akış için ayrı bir araca gerçekten ihtiyaç duyduğu varsayılıyor…",
      pitchPlaceholder:
        "Bu ürün neyi daha hızlı, daha net veya daha düşük sürtünmeyle yapıyor?",
      descriptionPlaceholder:
        "Ürün akışı nasıl işleyecek, hangi modüller var, kullanıcı ilk değeri hangi anda görecek…",
    };
  }

  return {
    intro:
      "Bu tipte proje; bağlam, kullanıcı ihtiyacı, yürütme biçimi ve sonuç mantığı üzerinden sade şekilde tanımlanır.",
    segmentTitle: "Bağlam & değer mantığı",
    segmentSubtitle: "kim için, hangi durumda, hangi sonuç için",
    problemLabel: "Temel ihtiyaç / sürtünme",
    problemPlaceholder:
      "Bu projeyi başlatan asıl ihtiyaç nedir? Nerede belirsizlik, dağınıklık veya maliyet oluşuyor?",
    solutionLabel: "Çalışma mekanizması",
    solutionPlaceholder:
      "Bu yapı ihtiyacı hangi yol ile karşılıyor? Düzen, görünürlük, deneyim, koordinasyon, teslim…",
    audienceLabel: "Kullanım bağlamı",
    audiencePlaceholder: "Kim kullanacak, hangi sıklıkta, hangi bağlamda?",
    valueLabel: "Sonuç / kaynak mantığı",
    valuePlaceholder: "Bu işin değeri veya sürdürülebilirliği nasıl oluşuyor?",
    successMetricPlaceholder:
      "Örn. hazırlık süresi, karar netliği, tekrar kullanım oranı, kalite standardı…",
    assumptionsPlaceholder:
      "Örn. bu yapının kullanıcıya gerçekten daha az sürtünmeli geleceği varsayılıyor…",
    pitchPlaceholder:
      "Bu proje hangi bağlamda hangi sonucu daha tutarlı üretmek için var?",
    descriptionPlaceholder:
      "Bu yapının nasıl işleyeceğini, neyi organize edeceğini ve hangi çıktıyı kolaylaştıracağını anlat…",
  };
}
