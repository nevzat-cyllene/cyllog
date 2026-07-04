import type { JournalEntry, LabReport, LabValue, Settings } from "./types";
import type { Insight } from "./insights";
import { periodStats } from "./insights";
import { addDaysKey, dateKey, diffDays } from "./date";
import { bandLabel, evaluateBand, latestLabReport, markerByCode } from "./labParse";
import { translate } from "./i18n/messages";

const STALE_LAB_DAYS = 180;

function isLowish(band: ReturnType<typeof evaluateBand>): boolean {
  return band === "low" || band === "lowNormal";
}

function isHighish(band: ReturnType<typeof evaluateBand>): boolean {
  return band === "high" || band === "highNormal";
}

function findValue(report: LabReport, codes: string[]): LabValue | undefined {
  return report.values.find((v) => codes.includes(String(v.code)));
}

export function buildHealthInsights(
  entries: JournalEntry[],
  settings: Settings,
  rangeLabel: string
): Insight[] {
  const out: Insight[] = [];
  const lang = settings.language ?? "tr";
  const report = latestLabReport(settings);
  if (!report?.values.length) {
    out.push({
      id: "health-no-lab",
      tone: "info",
      title: translate(lang, "insight.noLabTitle"),
      text: translate(lang, "insight.noLabText"),
    });
    return out;
  }

  const ageDays = diffDays(report.date, dateKey());
  if (ageDays > STALE_LAB_DAYS) {
    out.push({
      id: "health-stale-lab",
      tone: "warn",
      title: "Tahlil güncel değil",
      text: `Son tahlil ${report.date} tarihli (${Math.floor(ageDays / 30)} ay önce). e-Nabız'dan güncel PDF yüklemen daha doğru bağlantılar kurar.`,
    });
  }

  const recent = entries.filter((e) => e.date >= addDaysKey(dateKey(), -13));
  const stats = periodStats(recent.length ? recent : entries.slice(-14), settings);

  const pushMatch = (
    id: string,
    title: string,
    text: string,
    tone: Insight["tone"] = "info"
  ) => {
    out.push({ id, tone, title, text });
  };

  const b12 = findValue(report, ["b12"]);
  if (b12) {
    const band = evaluateBand(b12);
    const morningLow = (stats.morningEnergy ?? 5) < 3;
    if (isLowish(band) && morningLow) {
      pushMatch(
        "health-b12-morning",
        "B12 ↔ sabah enerjisi",
        `B12 ${bandLabel(band!)} bantta (${b12.value} ${b12.unit}); sabah enerji ortalaman ${stats.morningEnergy ?? "?"}/5. Düşük sabah enerjisinin bir kısmı biyolojik yönden açıklanabilir.`,
        "warn"
      );
    } else if (band === "normal" && morningLow) {
      pushMatch(
        "health-b12-normal-morning-low",
        "B12 normal, enerji düşük",
        `B12 normal aralıkta; sabah enerji düşüklüğü biyolojik değil davranışsal görünüyor — uyku, rutin veya gün içi yük daha olası.`,
        "neutral"
      );
    }
  }

  const vitd = findValue(report, ["vitd"]);
  if (vitd) {
    const band = evaluateBand(vitd);
    const moodLow = (stats.eveningMood ?? 5) < 3;
    if (isLowish(band) && moodLow) {
      pushMatch(
        "health-vitd-mood",
        "D vitamini ↔ akşam ruh hali",
        `D vitamini ${bandLabel(band!)} (${vitd.value} ${vitd.unit}); akşam ruh hali ortalaması ${stats.eveningMood ?? "?"}/5. İkisi birlikte görünüyor.`,
        "warn"
      );
    }
  }

  const ferritin = findValue(report, ["ferritin"]);
  const iron = findValue(report, ["iron"]);
  const ironMarker = ferritin ?? iron;
  if (ironMarker) {
    const band = evaluateBand(ironMarker);
    const driftLow = (stats.avgDayDrift ?? 0) <= -0.5;
    if (isLowish(band) && driftLow) {
      pushMatch(
        "health-iron-drift",
        "Demir deposu ↔ gün içi çöküş",
        `${ironMarker.name} ${bandLabel(band!)}; gün içi ruh drift ortalaması ${stats.avgDayDrift ?? "?"}. Gün ortası çöküşü kısmen açıklayabilir.`,
        "warn"
      );
    }
  }

  const tsh = findValue(report, ["tsh"]);
  if (tsh) {
    const band = evaluateBand(tsh);
    const sleepLow = (stats.quality ?? 10) < 6 || (stats.sleep ?? 99) < settings.goals.sleep;
    if (band && band !== "normal" && sleepLow) {
      pushMatch(
        "health-tsh-sleep",
        "TSH ↔ uyku",
        `TSH ${bandLabel(band)} (${tsh.value} ${tsh.unit}); uyku ortalaması ${stats.sleep ?? "?"}s, kalite ${stats.quality ?? "?"}/10. Tiroid-uyku bağlantısı izleniyor.`,
        "info"
      );
    }
  }

  const hgb = findValue(report, ["hgb"]);
  if (hgb) {
    const band = evaluateBand(hgb);
    const energyLow = (stats.morningEnergy ?? 5) < 3 && (stats.eveningEnergy ?? 5) < 3;
    if (isLowish(band) && energyLow) {
      pushMatch(
        "health-hgb-energy",
        "Hemoglobin ↔ enerji",
        `Hemoglobin ${bandLabel(band!)}; sabah ve akşam enerji düşük. Oksijen taşıma kapasitesi enerji tabanıyla uyumlu.`,
        "warn"
      );
    }
  }

  const glucose = findValue(report, ["glucose"]);
  if (glucose) {
    const band = evaluateBand(glucose);
    const focusLow = (stats.eveningFocus ?? 5) < 3;
    if (isHighish(band) && focusLow) {
      pushMatch(
        "health-glucose-focus",
        "Glukoz ↔ odak",
        `Açlık glukozu ${bandLabel(band!)}; akşam odak ${stats.eveningFocus ?? "?"}/5. Kan şekeri dalgalanması odak düşüşüyle birlikte görülebilir.`,
        "info"
      );
    }
  }

  const crp = findValue(report, ["crp"]);
  if (crp) {
    const band = evaluateBand(crp);
    const moodVar = (stats.eveningMood ?? 3) <= 2.5;
    if (isHighish(band) && moodVar) {
      pushMatch(
        "health-crp-mood",
        "CRP ↔ ruh hali",
        `CRP ${bandLabel(band!)}; akşam ruh hali düşük. Enflamasyon sinyali duygusal yorgunlukla örtüşebilir.`,
        "info"
      );
    }
  }

  if (!out.some((i) => i.id.startsWith("health-") && i.id !== "health-no-lab" && i.id !== "health-stale-lab")) {
    const behavioral = report.values.filter((v) => markerByCode(String(v.code))?.behavioral);
    if (behavioral.length) {
      pushMatch(
        "health-no-clear-link",
        "Belirgin biyolojik örtüşme yok",
        `${rangeLabel} kayıtlarında davranış metrikleri ile tahlil bantları arasında güçlü bir eşleşme çıkmadı. Kayıt akışı devam ettikçe bağlantılar netleşir.`,
        "neutral"
      );
    }
  }

  return out;
}
