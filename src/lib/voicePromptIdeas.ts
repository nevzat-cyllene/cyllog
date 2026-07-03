export interface VoicePromptIdea {
  id: string;
  tag: string;
  text: string;
}

/** Sesle proje eklerken dönen örnek fikirler — gerçekçi, Cyllog’un kapsamını gösterir. */
export const VOICE_PROMPT_IDEAS: VoicePromptIdea[] = [
  {
    id: "workshop",
    tag: "Eğitim",
    text: "Hafta sonu öğrencilerim için bir kodlama kampı yapıyorum — 2 günlük program, hangi modülleri işleyeceğiz, materyal listesi ve bütçe nasıl olsun?",
  },
  {
    id: "saas",
    tag: "Web yazılım",
    text: "Küçük işletmeler stok ve siparişi Excel'de takip ediyor; basit bir web paneli istiyorum — dashboard, düşük stok uyarısı, mobil uyum ve aylık abonelik modeli.",
  },
  {
    id: "writing",
    tag: "Makale",
    text: "Bir makale yazacağım: yapay zekanın sınıfta öğretmenin rolünü nasıl değiştirdiği, Türkiye'deki pilot okullar ve gelecek senaryoları — giriş, üç ana bölüm ve güçlü bir sonuç.",
  },
  {
    id: "freelance",
    tag: "SaaS",
    text: "Freelancer'lar için teklif ve sözleşme yönetimi düşünüyorum — müşteri pipeline'ı, otomatik PDF, e-imza ve ilk 90 günde nasıl 50 kullanıcıya ulaşırım?",
  },
  {
    id: "event",
    tag: "Atölye",
    text: "15 kişilik UX tasarım workshop'u planlıyorum — sabah teori, öğleden sonra pratik, kaynak listesi, katılımcı anketi ve duyuru kanalları.",
  },
  {
    id: "creator",
    tag: "İçerik",
    text: "YouTube'da haftalık üretkenlik serisi başlatmak istiyorum — 8–12 dakikalık format, thumbnail stili, sponsorluk planı ve ilk on video konusu.",
  },
  {
    id: "travel",
    tag: "Seyahat",
    text: "5 günlük Roma gezisi planlıyorum — müze rezervasyonları, günlük rota, bütçe kalemleri ve yağmurlu güne alternatif Plan B.",
  },
  {
    id: "web",
    tag: "Web sitesi",
    text: "Kişisel portfolyo sitesi yapacağım — proje vitrinleri, kısa hikâye, iletişim formu ve SEO için hangi sayfalar önce gelmeli?",
  },
];
