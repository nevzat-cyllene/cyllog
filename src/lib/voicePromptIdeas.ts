export interface VoicePromptIdea {
  id: string;
  tag: string;
  text: string;
}

/** Sesle proje eklerken dönen örnek fikirler — LifeOS tonu: rasyonel, yapılandırılmış, hype’sız. */
export const VOICE_PROMPT_IDEAS: VoicePromptIdea[] = [
  {
    id: "workshop",
    tag: "Eğitim",
    text: "Hafta sonu öğrencilerim için bir kodlama kampı yapıyorum — 2 günlük program, hangi modülleri işleyeceğiz, materyal listesi ve bütçe nasıl olsun?",
  },
  {
    id: "research",
    tag: "Araştırma",
    text: "Uzaktan çalışan ekiplerde odak süresi ve toplantı yükünü inceleyen bir araştırma — hipotez, ölçüm planı, literatür taraması ve başarı kriterleri nasıl kurgulanır?",
  },
  {
    id: "writing",
    tag: "Makale",
    text: "Bir makale yazacağım: yapay zekanın sınıfta öğretmenin rolünü nasıl değiştirdiği, Türkiye'deki pilot okullar ve gelecek senaryoları — giriş, üç ana bölüm ve güçlü bir sonuç.",
  },
  {
    id: "lifeos",
    tag: "Kişisel sistem",
    text: "Kişisel verim sistemimi yeniden yapılandırıyorum — uyku, derin çalışma, hareket ve somut çıktı ölçümlerini tek çatıda takip etmek; hangi metrikler anlamlı olur?",
  },
  {
    id: "saas",
    tag: "Ürün",
    text: "Küçük işletmeler stok ve siparişi Excel'de takip ediyor; basit bir panel düşünüyorum — problem tanımı, kullanıcı akışı, riskler ve ilk MVP kapsamı nasıl sınırlanır?",
  },
  {
    id: "event",
    tag: "Atölye",
    text: "15 kişilik UX tasarım workshop'u planlıyorum — sabah teori, öğleden sonra pratik, kaynak listesi, katılımcı anketi ve duyuru kanalları.",
  },
  {
    id: "travel",
    tag: "Seyahat",
    text: "5 günlük Roma gezisi planlıyorum — müze rezervasyonları, günlük rota, bütçe kalemleri ve yağmurlu güne alternatif Plan B.",
  },
  {
    id: "web",
    tag: "Web sitesi",
    text: "Kişisel portfolyo sitesi yapacağım — proje vitrinleri, kısa hikâye, iletişim formu ve hangi sayfalar önce gelmeli?",
  },
];
