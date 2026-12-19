import { addDays, daysBetween, todayDhaka } from './farmCalculators';
import type { AnimalRecord, FarmStateSnapshot, HealthRecord } from './farmTypes';

// ---------------------------------------------------------------------------
// 12. Automatic Animal Life Stage Classification
// ---------------------------------------------------------------------------
export type AnimalLifeStage =
  | 'Newborn'
  | 'Young Kid'
  | 'Growing Kid'
  | 'Weaning Stage'
  | 'Young Adult'
  | 'Adult'
  | 'Breeding Animal'
  | 'Senior Animal'
  | 'Unknown';

export function classifyAnimalLifeStage(
  animal: Pick<AnimalRecord, 'speciesId' | 'dob' | 'gender' | 'status'>,
  refDateIso: string = todayDhaka(),
): AnimalLifeStage {
  if (!animal.dob) return 'Unknown';
  const ageDays = daysBetween(animal.dob, refDateIso);
  if (ageDays === null || ageDays < 0) return 'Unknown';

  if (animal.speciesId === 'goat' || animal.speciesId === 'sheep') {
    if (ageDays <= 14) return 'Newborn';
    if (ageDays <= 60) return 'Young Kid';
    if (ageDays <= 90) return 'Weaning Stage';
    if (ageDays <= 180) return 'Growing Kid';
    if (ageDays <= 365) return 'Young Adult';
    if (ageDays > 365 * 6) return 'Senior Animal';
    if (animal.status === 'pregnant') return 'Breeding Animal';
    return 'Adult';
  }
  if (animal.speciesId === 'cattle' || animal.speciesId === 'buffalo') {
    if (ageDays <= 30) return 'Newborn';
    if (ageDays <= 180) return 'Weaning Stage';
    if (ageDays <= 540) return 'Young Adult';
    if (ageDays > 365 * 10) return 'Senior Animal';
    return 'Adult';
  }
  return ageDays <= 30 ? 'Newborn' : 'Adult';
}

// ---------------------------------------------------------------------------
// 13. AI Dental Age Estimator (Wave Foundation Dec 2021 p.15)
// Never overwrites a confirmed DOB.
// ---------------------------------------------------------------------------
export interface DentalAgeEstimate {
  permanentPairs: number;
  ageMinMonths: number;
  ageMaxMonths: number;
  weightRefKg: string;
  approxDobEarliest: string;
  approxDobLatest: string;
  uncertaintyNoteBn: string;
  uncertaintyNoteEn: string;
  sourcePage: string;
}

export function estimateAgeFromDentalPairs(
  permanentPairs: 0 | 1 | 2 | 3 | 4,
  refDateIso: string = todayDhaka(),
): DentalAgeEstimate {
  const table: Record<number, { minM: number; maxM: number; w: string }> = {
    0: { minM: 0, maxM: 13, w: '<12 kg' },
    1: { minM: 14, maxM: 16, w: '12–15 kg' },
    2: { minM: 18, maxM: 21, w: '16–17 kg' },
    3: { minM: 26, maxM: 28, w: '23–25 kg' },
    4: { minM: 34, maxM: 40, w: '30–35 kg' },
  };
  const row = table[permanentPairs] || table[0];
  return {
    permanentPairs,
    ageMinMonths: row.minM,
    ageMaxMonths: row.maxM,
    weightRefKg: row.w,
    approxDobEarliest: addDays(refDateIso, -Math.round(row.maxM * 30.44)),
    approxDobLatest: addDays(refDateIso, -Math.round(row.minM * 30.44)),
    uncertaintyNoteBn: 'দাঁত দেখে বয়স কেবল আনুমানিক রেফারেন্স; নিশ্চিত জন্মতারিখ পরিবর্তন করা হয় না।',
    uncertaintyNoteEn: 'Dental age is an approximate range only; confirmed DOB is never overwritten.',
    sourcePage: 'Wave Foundation 2021, printed p.15 / PDF p.19',
  };
}

// ---------------------------------------------------------------------------
// 36. Disease Cluster Detection (24h / 48h / 7d window)
// ---------------------------------------------------------------------------
export interface DiseaseClusterAlert {
  shedOrLocation: string;
  diseaseOrSymptom: string;
  windowHours: 24 | 48 | 168;
  affectedAnimalIds: string[];
  firstSeenDate: string;
  noteBn: string;
  noteEn: string;
}

export function detectDiseaseClusters(
  healthRecords: HealthRecord[],
  animals: AnimalRecord[],
  windowHours: 24 | 48 | 168 = 24,
  minAnimals = 2,
  refDateIso: string = todayDhaka(),
): DiseaseClusterAlert[] {
  const maxDays = Math.ceil(windowHours / 24);
  const animalLoc = new Map(animals.map((a) => [a.id, a.location || 'Unknown Shed']));
  const buckets = new Map<string, { loc: string; key: string; ids: Set<string>; first: string }>();

  for (const h of healthRecords) {
    const age = daysBetween(h.startDate, refDateIso);
    if (age === null || age < 0 || age > maxDays) continue;
    const loc = animalLoc.get(h.animalId) || 'Unknown Shed';
    const dKey = (h.diseaseName || h.symptoms || 'Unknown').trim().toLowerCase();
    const bKey = `${loc}|${dKey}`;
    const existing = buckets.get(bKey);
    if (existing) {
      existing.ids.add(h.animalId);
      if (h.startDate < existing.first) existing.first = h.startDate;
    } else {
      buckets.set(bKey, {
        loc,
        key: h.diseaseName || h.symptoms || 'Unknown',
        ids: new Set([h.animalId]),
        first: h.startDate,
      });
    }
  }

  const alerts: DiseaseClusterAlert[] = [];
  for (const b of buckets.values()) {
    if (b.ids.size >= minAnimals) {
      alerts.push({
        shedOrLocation: b.loc,
        diseaseOrSymptom: b.key,
        windowHours,
        affectedAnimalIds: Array.from(b.ids),
        firstSeenDate: b.first,
        noteBn: `সতর্কতা: গত ${windowHours} ঘণ্টায় ${b.loc}-এ ${b.ids.size}টি পশুতে "${b.key}" দেখা গেছে (সম্ভাব্য সংযোগ — নিশ্চিত কারণ নয়)।`,
        noteEn: `Cluster alert: ${b.ids.size} animals in ${b.loc} logged "${b.key}" within ${windowHours}h (possible link, vet review advised).`,
      });
    }
  }
  return alerts;
}

// ---------------------------------------------------------------------------
// 73. Cash Shortage Prediction (7d / 30d)
// ---------------------------------------------------------------------------
export interface CashShortageForecast {
  horizonDays: 7 | 30;
  currentCashBdt: number;
  expectedReceivablesBdt: number;
  plannedExpensesBdt: number;
  projectedBalanceBdt: number;
  shortageBdt: number;
  isShortageRisk: boolean;
}

export function predictCashShortage(
  state: FarmStateSnapshot,
  farmId: string,
  horizonDays: 7 | 30,
  todayIso: string = todayDhaka(),
): CashShortageForecast {
  const tx = state.finance.filter((f) => f.farmId === farmId);
  const income = tx.filter((f) => f.kind === 'income').reduce((s, f) => s + (f.paidAmount || f.amount || 0), 0);
  const expense = tx.filter((f) => f.kind === 'expense').reduce((s, f) => s + (f.paidAmount || f.amount || 0), 0);
  const currentCashBdt = Math.round(income - expense);

  const endIso = addDays(todayIso, horizonDays);
  const expectedReceivablesBdt = Math.round(
    tx
      .filter((f) => f.kind === 'receivable' && f.status !== 'paid' && (!f.dueDate || f.dueDate <= endIso))
      .reduce((s, f) => s + Math.max(0, f.amount - (f.paidAmount || 0)), 0),
  );

  // Estimate daily feed + prorated worker salary over horizon
  const activeAnimals = state.animals.filter(
    (a) => a.farmId === farmId && !a.archived && a.status !== 'sold' && a.status !== 'deceased',
  );
  const estDailyFeedBdt = activeAnimals.length * 25;
  const monthlySalaries = state.workers
    .filter((w) => w.farmId === farmId)
    .reduce((s, w) => s + (w.monthlySalary || 0), 0);
  const plannedExpensesBdt = Math.round(
    estDailyFeedBdt * horizonDays + (monthlySalaries / 30) * horizonDays,
  );

  const projectedBalanceBdt = currentCashBdt + expectedReceivablesBdt - plannedExpensesBdt;
  const shortageBdt = projectedBalanceBdt < 0 ? Math.abs(projectedBalanceBdt) : 0;

  return {
    horizonDays,
    currentCashBdt,
    expectedReceivablesBdt,
    plannedExpensesBdt,
    projectedBalanceBdt,
    shortageBdt,
    isShortageRisk: shortageBdt > 0,
  };
}

// ---------------------------------------------------------------------------
// 82. Automatic Bengali Voice / Text Smart Entry Parser
// Handles Test A08 & A46 examples:
//  - "আজ রানীর ওজন ২২ কেজি ৫০০ গ্রাম" -> weightKg: 22.5
//  - "আজ ৩ হাজার টাকা দিয়ে ৫০ কেজি ভুট্টা কিনেছি" -> qty 50, total 3000, unit 60
//  - "আজ সোনা দুইটা বাচ্চা দিয়েছে, একটা ছেলে একটা মেয়ে" -> birth, 2 babies (1M, 1F)
// ---------------------------------------------------------------------------
const BN_TO_EN_DIGITS: Record<string, string> = {
  '০': '0', '১': '1', '২': '2', '৩': '3', '৪': '4',
  '৫': '5', '৬': '6', '৭': '7', '৮': '8', '৯': '9',
};

const BN_NUMBER_WORDS: Array<[string, number]> = [
  ['একটা', 1], ['একটি', 1], ['এক', 1],
  ['দুইটা', 2], ['দুটি', 2], ['দুটো', 2], ['দুই', 2],
  ['তিনটা', 3], ['তিনটি', 3], ['তিন', 3],
  ['চারটা', 4], ['চারটি', 4], ['চার', 4],
];

export function normalizeBengaliDigits(input: string): string {
  return input.replace(/[০-৯]/g, (ch) => BN_TO_EN_DIGITS[ch] ?? ch);
}

export type ParsedBengaliEntry =
  | {
      intent: 'weight';
      animalName: string;
      weightKg: number;
      dateIso: string;
      confidence: 'high' | 'needs_review';
    }
  | {
      intent: 'purchase';
      itemName: string;
      quantityKg: number;
      totalPriceBdt: number;
      unitPriceBdt: number;
      dateIso: string;
      confidence: 'high' | 'needs_review';
    }
  | {
      intent: 'birth';
      damName: string;
      offspringCount: number;
      maleCount: number;
      femaleCount: number;
      dateIso: string;
      confidence: 'high' | 'needs_review';
    }
  | {
      intent: 'unknown';
      rawText: string;
      confidence: 'needs_review';
    };

export function parseBengaliSmartEntry(
  rawText: string,
  knownAnimalNames: string[] = [],
  todayIso: string = todayDhaka(),
): ParsedBengaliEntry {
  const norm = normalizeBengaliDigits(rawText.trim());

  // 1. Birth detection
  if (/বাচ্চা|জন্ম|প্রসব|kid|birth/i.test(norm)) {
    const damName =
      knownAnimalNames.find((nm) => norm.includes(nm)) ||
      (norm.match(/আজ\s+([^\s]+)\s+/)?.[1] ?? 'Unknown');
    let offspringCount = 0;
    const digitMatch = norm.match(/(\d+)\s*(?:টা|টি)?\s*বাচ্চা/);
    if (digitMatch) {
      offspringCount = Number.parseInt(digitMatch[1], 10);
    } else {
      for (const [word, val] of BN_NUMBER_WORDS) {
        if (norm.includes(`${word} বাচ্চা`)) {
          offspringCount = val;
          break;
        }
      }
    }
    const maleCount = /একটা\s*ছেলে|১\s*টা\s*ছেলে|ছেলে\s*১/.test(norm) ? 1 : 0;
    const femaleCount = /একটা\s*মেয়ে|১\s*টা\s*মেয়ে|মেয়ে\s*১/.test(norm) ? 1 : 0;
    return {
      intent: 'birth',
      damName,
      offspringCount: offspringCount || maleCount + femaleCount || 1,
      maleCount,
      femaleCount,
      dateIso: todayIso,
      confidence: offspringCount > 0 ? 'high' : 'needs_review',
    };
  }

  // 2. Weight detection (e.g. "২২ কেজি ৫০০ গ্রাম" -> 22.5)
  if (/ওজন|weight/i.test(norm)) {
    const kgMatch = norm.match(/(\d+(?:\.\d+)?)\s*(?:কেজি|kg)/i);
    const gmMatch = norm.match(/(\d+(?:\.\d+)?)\s*(?:গ্রাম|g)/i);
    const kg = kgMatch ? Number.parseFloat(kgMatch[1]) : 0;
    const gm = gmMatch ? Number.parseFloat(gmMatch[1]) : 0;
    const weightKg = Math.round((kg + gm / 1000) * 1000) / 1000;
    const strippedName =
      knownAnimalNames.find((nm) => norm.includes(nm)) ||
      (norm.match(/(?:আজ\s+)?([^\s]+?)র?\s+ওজন/)?.[1] ?? 'Unknown');
    return {
      intent: 'weight',
      animalName: strippedName,
      weightKg,
      dateIso: todayIso,
      confidence: weightKg > 0 ? 'high' : 'needs_review',
    };
  }

  // 3. Purchase detection (e.g. "৩ হাজার টাকা দিয়ে ৫০ কেজি ভুট্টা কিনেছি")
  if (/কিনেছি|ক্রয়|টাকা|buy|purchase/i.test(norm)) {
    let totalPriceBdt = 0;
    const thousandMatch = norm.match(/(\d+(?:\.\d+)?)\s*হাজার\s*(?:টাকা|৳)?/);
    const plainPrice = norm.match(/(\d+(?:\.\d+)?)\s*(?:টাকা|৳)/);
    if (thousandMatch) {
      totalPriceBdt = Math.round(Number.parseFloat(thousandMatch[1]) * 1000);
    } else if (plainPrice) {
      totalPriceBdt = Math.round(Number.parseFloat(plainPrice[1]));
    }
    const qtyMatch = norm.match(/(\d+(?:\.\d+)?)\s*(?:কেজি|kg)/i);
    const quantityKg = qtyMatch ? Number.parseFloat(qtyMatch[1]) : 0;
    const itemMatch = norm.match(/(?:কেজি|kg)\s+([^\s]+)\s+কিনেছি/i);
    const itemName = itemMatch?.[1] || 'Item';
    const unitPriceBdt =
      quantityKg > 0 && totalPriceBdt > 0
        ? Math.round((totalPriceBdt / quantityKg) * 100) / 100
        : 0;
    return {
      intent: 'purchase',
      itemName,
      quantityKg,
      totalPriceBdt,
      unitPriceBdt,
      dateIso: todayIso,
      confidence: totalPriceBdt > 0 && quantityKg > 0 ? 'high' : 'needs_review',
    };
  }

  return { intent: 'unknown', rawText, confidence: 'needs_review' };
}

// ---------------------------------------------------------------------------
// 86 & 87. Automatic Data Quality Checker & Missing Record Assistant
// ---------------------------------------------------------------------------
export interface DataQualityIssue {
  id: string;
  severity: 'error' | 'warning' | 'info';
  category: string;
  recordId: string;
  messageBn: string;
  messageEn: string;
  targetSection: string;
}

export function runDataQualityAudit(
  state: FarmStateSnapshot,
  farmId: string,
  todayIso: string = todayDhaka(),
): DataQualityIssue[] {
  const issues: DataQualityIssue[] = [];
  const animals = state.animals.filter((a) => a.farmId === farmId);
  const animalById = new Map(animals.map((a) => [a.id, a]));

  // Duplicate ID detection
  const seenIds = new Set<string>();
  for (const a of animals) {
    if (seenIds.has(a.id)) {
      issues.push({
        id: `DQ-DUP-${a.id}`,
        severity: 'error',
        category: 'duplicate_id',
        recordId: a.id,
        messageBn: `একই ID একাধিক পশুতে পাওয়া গেছে: ${a.id}`,
        messageEn: `Duplicate animal ID detected: ${a.id}`,
        targetSection: 'animals',
      });
    }
    seenIds.add(a.id);

    if (!a.dob) {
      issues.push({
        id: `DQ-NODOB-${a.id}`,
        severity: 'info',
        category: 'missing_dob',
        recordId: a.id,
        messageBn: `${a.name} (${a.id}): জন্মতারিখ দেওয়া নেই`,
        messageEn: `${a.name} (${a.id}): missing DOB`,
        targetSection: 'animals',
      });
    }
    if (a.currentWeightKg <= 0 && a.status !== 'sold' && a.status !== 'deceased') {
      issues.push({
        id: `DQ-WGT-${a.id}`,
        severity: 'warning',
        category: 'invalid_weight',
        recordId: a.id,
        messageBn: `${a.name} (${a.id}): ওজন শূন্য বা অবৈধ`,
        messageEn: `${a.name} (${a.id}): zero or invalid weight`,
        targetSection: 'growth',
      });
    }
    if (a.motherId) {
      const mom = animalById.get(a.motherId);
      if (mom?.dob && a.dob && a.dob < mom.dob) {
        issues.push({
          id: `DQ-MOMDOB-${a.id}`,
          severity: 'error',
          category: 'impossible_dob',
          recordId: a.id,
          messageBn: `${a.id}-এর জন্মতারিখ মায়ের (${mom.id}) জন্মতারিখের আগে!`,
          messageEn: `${a.id} DOB is earlier than mother ${mom.id} DOB!`,
          targetSection: 'breeding',
        });
      }
    }
  }

  for (const v of state.vaccinations.filter((x) => x.farmId === farmId)) {
    const a = animalById.get(v.targetId);
    if (a?.dob && v.date && v.date < a.dob) {
      issues.push({
        id: `DQ-VACDOB-${v.id}`,
        severity: 'error',
        category: 'vaccine_before_birth',
        recordId: v.id,
        messageBn: `টিকা (${v.vaccineName}) পশুর জন্মতারিখের (${a.dob}) আগে দেওয়া দেখানো হয়েছে`,
        messageEn: `Vaccine (${v.vaccineName}) date precedes animal DOB (${a.dob})`,
        targetSection: 'health',
      });
    }
  }

  for (const inv of state.inventory.filter((x) => x.farmId === farmId)) {
    if (inv.quantity < 0) {
      issues.push({
        id: `DQ-NEGSTK-${inv.id}`,
        severity: 'error',
        category: 'negative_stock',
        recordId: inv.id,
        messageBn: `স্টক ঋণাত্মক: ${inv.name} (${inv.quantity})`,
        messageEn: `Negative stock: ${inv.name} (${inv.quantity})`,
        targetSection: 'inventory',
      });
    }
  }

  for (const t of state.tasks.filter((x) => x.farmId === farmId)) {
    if (t.status === 'completed' && t.completedAt && t.completedAt.slice(0, 10) > todayIso) {
      issues.push({
        id: `DQ-FUTTASK-${t.id}`,
        severity: 'warning',
        category: 'future_completed_task',
        recordId: t.id,
        messageBn: `ভবিষ্যতের তারিখে কাজ সম্পন্ন দেখানো হয়েছে: ${t.title}`,
        messageEn: `Task marked completed in future: ${t.title}`,
        targetSection: 'workers',
      });
    }
  }

  return issues;
}

// ---------------------------------------------------------------------------
// 88. Custom Automation Rule Builder (Safe Conditions — Never Bypasses Safety)
// ---------------------------------------------------------------------------
export interface CustomAutomationRule {
  id: string;
  titleBn: string;
  titleEn: string;
  trigger: 'stock_days_below' | 'weight_overdue_days' | 'shed_capacity_pct_above';
  threshold: number;
  enabled: boolean;
  actionSummaryBn: string;
  actionSummaryEn: string;
  safetyLocked: true; // Cannot bypass medical or deletion PIN gates
}

export function evaluateCustomAutomationRule(
  rule: CustomAutomationRule,
  state: FarmStateSnapshot,
  farmId: string,
  todayIso: string = todayDhaka(),
): { triggered: boolean; detailBn: string; detailEn: string } {
  if (!rule.enabled) {
    return { triggered: false, detailBn: 'নিয়মটি বন্ধ আছে।', detailEn: 'Rule is disabled.' };
  }
  const activeAnimals = state.animals.filter(
    (a) => a.farmId === farmId && !a.archived && a.status !== 'sold' && a.status !== 'deceased',
  );

  if (rule.trigger === 'stock_days_below') {
    const feedQty = state.inventory
      .filter((i) => i.farmId === farmId && i.category === 'feed')
      .reduce((s, i) => s + Math.max(0, i.quantity), 0);
    const dailyNeed = Math.max(0.5, activeAnimals.length * 0.5);
    const daysLeft = Math.floor(feedQty / dailyNeed);
    const triggered = daysLeft < rule.threshold;
    return {
      triggered,
      detailBn: triggered
        ? `খাদ্য মজুত ~${daysLeft} দিন (সীমা ${rule.threshold} দিনের নিচে) — কেনার তালিকা তৈরি করুন।`
        : `খাদ্য মজুত পর্যাপ্ত (~${daysLeft} দিন)।`,
      detailEn: triggered
        ? `Feed stock ~${daysLeft}d (< ${rule.threshold}d) — update shopping list.`
        : `Feed stock adequate (~${daysLeft}d).`,
    };
  }

  if (rule.trigger === 'weight_overdue_days') {
    const overdue = activeAnimals.filter((a) => {
      const latestW = state.weights
        .filter((w) => w.animalId === a.id)
        .sort((x, y) => y.date.localeCompare(x.date))[0];
      if (!latestW) return true;
      const gap = daysBetween(latestW.date, todayIso) ?? 999;
      return gap >= rule.threshold;
    });
    return {
      triggered: overdue.length > 0,
      detailBn:
        overdue.length > 0
          ? `${overdue.length}টি পশুর ওজন ${rule.threshold}+ দিন মাপা হয়নি।`
          : 'সব পশুর ওজন হালনাগাদ আছে।',
      detailEn:
        overdue.length > 0
          ? `${overdue.length} animal(s) overdue for weighing (${rule.threshold}+ days).`
          : 'All animal weights are up to date.',
    };
  }

  // shed_capacity_pct_above
  const sheds = (state.sheds || []).filter((s) => s.farmId === farmId && s.capacityAnimals > 0);
  const totalCap = sheds.reduce((s, sh) => s + sh.capacityAnimals, 0);
  const pct = totalCap > 0 ? Math.round((activeAnimals.length / totalCap) * 100) : 0;
  const triggered = totalCap > 0 && pct >= rule.threshold;
  return {
    triggered,
    detailBn: triggered
      ? `শেড ধারণক্ষমতা ${pct}% (সীমা ${rule.threshold}%) — সম্প্রসারণ পরিকল্পনা দেখুন।`
      : totalCap > 0
        ? `শেড ব্যবহার ${pct}%।`
        : 'কোনো শেড কনফিগার করা হয়নি।',
    detailEn: triggered
      ? `Shed utilization ${pct}% (≥ ${rule.threshold}%) — review expansion plan.`
      : totalCap > 0
        ? `Shed utilization ${pct}%.`
        : 'No sheds configured yet.',
  };
}

// ---------------------------------------------------------------------------
// 84 & 85. Daily Morning Briefing & Night Report (100% Real DB Data)
// ---------------------------------------------------------------------------
export function buildMorningBriefingAndNightReport(
  state: FarmStateSnapshot,
  farmId: string,
  todayIso: string = todayDhaka(),
): {
  ownerName: string;
  dateIso: string;
  totalActive: number;
  pregnantCount: number;
  sickCount: number;
  newbornCount: number;
  completedTasksToday: number;
  pendingTasksToday: number;
  incomeTodayBdt: number;
  expenseTodayBdt: number;
} {
  const farm = state.farms.find((f) => f.id === farmId);
  const active = state.animals.filter(
    (a) => a.farmId === farmId && !a.archived && a.status !== 'sold' && a.status !== 'deceased',
  );
  const todaysTasks = state.tasks.filter((t) => t.farmId === farmId && t.dueDate === todayIso);
  const todaysFin = state.finance.filter((f) => f.farmId === farmId && f.date === todayIso);

  return {
    ownerName: farm?.ownerName || 'Tushar',
    dateIso: todayIso,
    totalActive: active.length,
    pregnantCount: active.filter((a) => a.status === 'pregnant').length,
    sickCount: active.filter((a) => a.status === 'sick' || a.status === 'quarantine').length,
    newbornCount: active.filter((a) => classifyAnimalLifeStage(a, todayIso) === 'Newborn').length,
    completedTasksToday: todaysTasks.filter((t) => t.status === 'completed').length,
    pendingTasksToday: todaysTasks.filter((t) => t.status !== 'completed').length,
    incomeTodayBdt: todaysFin.filter((f) => f.kind === 'income').reduce((s, f) => s + (f.amount || 0), 0),
    expenseTodayBdt: todaysFin.filter((f) => f.kind === 'expense').reduce((s, f) => s + (f.amount || 0), 0),
  };
}
