import type {
  AnimalRecord,
  BreedingRecord,
  DairyLog,
  EggLog,
  FarmStateSnapshot,
  FeedLog,
  FinanceTx,
  FodderPlot,
  HealthRecord,
  IncubatorBatch,
  InventoryItem,
  PoultryBatch,
  PoultryDailyLog,
  SpeciesDefinition,
  VaccinationRecord,
  WeightRecord,
} from './farmTypes';

// ---------------------------------------------------------------------------
// Bangladesh Timezone (Asia/Dhaka) & BDT Currency Helpers
// ---------------------------------------------------------------------------
export function todayDhaka(): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Dhaka',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
  return parts;
}

export function nowDhakaIso(): string {
  return new Date().toLocaleString('sv-SE', { timeZone: 'Asia/Dhaka' }).replace(' ', 'T');
}

const BN_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'] as const;

export function toBengaliDigits(val: number | string): string {
  return String(val).replace(/\d/g, (d) => BN_DIGITS[Number(d)] ?? d);
}

export function formatBDT(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return `৳${safe.toLocaleString('en-IN', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })}`;
}

export function formatBDTLocalized(amount: number, lang: 'bn' | 'en'): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const formatted = safe.toLocaleString('en-IN', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  });
  return lang === 'bn' ? `৳ ${toBengaliDigits(formatted)}` : `৳ ${formatted}`;
}

export function formatDateLocalized(iso: string, lang: 'bn' | 'en'): string {
  if (!iso) return '-';
  if (/^\d{4}-\d{2}-\d{2}/.test(iso)) {
    const [y, m, d] = iso.slice(0, 10).split('-');
    if (lang === 'bn') {
      return toBengaliDigits(`${d}-${m}-${y}`);
    }
    return `${d}-${m}-${y}`;
  }
  return lang === 'bn' ? toBengaliDigits(iso) : iso;
}

const ISO_DAY_CACHE = new Map<string, number | null>();

function parseIsoUtcDay(iso: string): number | null {
  if (!iso || iso.length !== 10 || iso.charCodeAt(4) !== 45 || iso.charCodeAt(7) !== 45) {
    return null;
  }
  const cached = ISO_DAY_CACHE.get(iso);
  if (cached !== undefined) return cached;
  const y = Number(iso.slice(0, 4));
  const m = Number(iso.slice(5, 7));
  const d = Number(iso.slice(8, 10));
  if (!Number.isInteger(y) || !Number.isInteger(m) || !Number.isInteger(d) || m < 1 || m > 12 || d < 1 || d > 31) {
    if (ISO_DAY_CACHE.size < 20_000) ISO_DAY_CACHE.set(iso, null);
    return null;
  }
  const ms = Date.UTC(y, m - 1, d);
  const dt = new Date(ms);
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) {
    if (ISO_DAY_CACHE.size < 20_000) ISO_DAY_CACHE.set(iso, null);
    return null;
  }
  const dayNum = Math.floor(ms / 86_400_000);
  if (ISO_DAY_CACHE.size < 20_000) ISO_DAY_CACHE.set(iso, dayNum);
  return dayNum;
}

export function addDays(isoDate: string, days: number): string {
  const baseDay = parseIsoUtcDay(isoDate);
  if (baseDay === null || !Number.isFinite(days)) return '';
  const dt = new Date((baseDay + Math.trunc(days)) * 86_400_000);
  const y = dt.getUTCFullYear();
  const m = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const d = String(dt.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function daysBetween(startIso: string, endIso: string): number | null {
  const a = parseIsoUtcDay(startIso);
  const b = parseIsoUtcDay(endIso);
  if (a === null || b === null) return null;
  return b - a;
}

// ---------------------------------------------------------------------------
// Animal Age & Growth Calculators
// ---------------------------------------------------------------------------
export function calcAgeLabel(dob: string, lang: 'bn' | 'en', refDate: string = todayDhaka()): string {
  if (!dob) return lang === 'bn' ? 'অজানা' : 'Unknown';
  const days = daysBetween(dob, refDate);
  if (days === null || days < 0) return lang === 'bn' ? 'অজানা' : 'Unknown';
  const years = Math.floor(days / 365);
  const months = Math.floor((days % 365) / 30);
  const remDays = (days % 365) % 30;
  if (lang === 'bn') {
    if (years > 0) {
      return `${toBengaliDigits(years)} বছর ${toBengaliDigits(months)} মাস ${toBengaliDigits(remDays)} দিন`;
    }
    if (months > 0) {
      return `${toBengaliDigits(months)} মাস ${toBengaliDigits(remDays)} দিন`;
    }
    return `${toBengaliDigits(days)} দিন`;
  }
  if (years > 0) return `${years}y ${months}m ${remDays}d`;
  if (months > 0) return `${months}m ${remDays}d`;
  return `${days}d`;
}

export function calcAnimalAdgAndProjection(
  animal: AnimalRecord | undefined,
  weights: WeightRecord[],
): {
  adgGramsPerDay: number;
  totalGainKg: number;
  weightGainPct: number;
  costPerKgGain: number;
  projected30dWeightKg: number | null;
  projected60dWeightKg: number | null;
  projected90dWeightKg: number | null;
  hasEnoughData: boolean;
  dataPointsCount: number;
  weightDropAlert: boolean;
  weightDeltaLatestKg: number;
} {
  const sorted = [...weights]
    .filter((w) => w.weightKg > 0 && w.date)
    .sort((a, b) => a.date.localeCompare(b.date));

  const points: Array<{ date: string; weightKg: number }> = [];
  if (animal && animal.birthWeightKg > 0 && animal.dob) {
    points.push({ date: animal.dob, weightKg: animal.birthWeightKg });
  }
  for (const w of sorted) {
    if (!points.some((p) => p.date === w.date && p.weightKg === w.weightKg)) {
      points.push({ date: w.date, weightKg: w.weightKg });
    }
  }
  if (points.length === 1 && animal && animal.currentWeightKg > 0 && animal.currentWeightKg !== points[0].weightKg) {
    points.push({ date: todayDhaka(), weightKg: animal.currentWeightKg });
  }

  const firstWeight = points[0] || null;
  const lastWeight = points.length > 0 ? points[points.length - 1] : null;
  const prevWeight = points.length >= 2 ? points[points.length - 2] : null;
  const spanDays = firstWeight && lastWeight ? (daysBetween(firstWeight.date, lastWeight.date) || 0) : 0;
  const hasEnoughData = points.length >= 2 && spanDays >= 1;

  if (!firstWeight || !lastWeight) {
    return {
      adgGramsPerDay: 0,
      totalGainKg: 0,
      weightGainPct: 0,
      costPerKgGain: 0,
      projected30dWeightKg: null,
      projected60dWeightKg: null,
      projected90dWeightKg: null,
      hasEnoughData: false,
      dataPointsCount: points.length,
      weightDropAlert: false,
      weightDeltaLatestKg: 0,
    };
  }

  const totalDays = Math.max(1, spanDays);
  const rawGainKg = lastWeight.weightKg - firstWeight.weightKg;
  const totalGainKg = Math.max(0, rawGainKg);
  const weightGainPct =
    firstWeight.weightKg > 0 ? (totalGainKg / firstWeight.weightKg) * 100 : 0;
  const adgGramsPerDay = hasEnoughData ? (rawGainKg * 1000) / totalDays : 0;
  const totalFeedCost = sorted.reduce((s, w) => s + (w.feedCost || 0), 0);
  const costPerKgGain = totalGainKg > 0 ? totalFeedCost / totalGainKg : 0;
  const weightDeltaLatestKg = prevWeight ? lastWeight.weightKg - prevWeight.weightKg : 0;
  const weightDropAlert = Boolean(prevWeight && weightDeltaLatestKg < -0.2);

  return {
    adgGramsPerDay,
    totalGainKg,
    weightGainPct,
    costPerKgGain,
    projected30dWeightKg: hasEnoughData ? Math.max(0, lastWeight.weightKg + (adgGramsPerDay * 30) / 1000) : null,
    projected60dWeightKg: hasEnoughData ? Math.max(0, lastWeight.weightKg + (adgGramsPerDay * 60) / 1000) : null,
    projected90dWeightKg: hasEnoughData ? Math.max(0, lastWeight.weightKg + (adgGramsPerDay * 90) / 1000) : null,
    hasEnoughData,
    dataPointsCount: points.length,
    weightDropAlert,
    weightDeltaLatestKg,
  };
}

// ---------------------------------------------------------------------------
// Breeding & Inbreeding Risk Detector
// ---------------------------------------------------------------------------
export function detectInbreedingRisk(
  damId: string,
  sireId: string,
  animals: AnimalRecord[],
): { hasRisk: boolean; reasonBn: string; reasonEn: string } {
  if (!damId || !sireId) {
    return { hasRisk: false, reasonBn: '', reasonEn: '' };
  }
  if (damId === sireId) {
    return {
      hasRisk: true,
      reasonBn: 'সতর্কতা: একই পশু মা ও বাবা হিসেবে নির্বাচিত হয়েছে!',
      reasonEn: 'Alert: Same animal selected as both Dam and Sire!',
    };
  }
  const byId = new Map(animals.map((a) => [a.id, a]));
  const dam = byId.get(damId);
  const sire = byId.get(sireId);
  if (!dam || !sire) return { hasRisk: false, reasonBn: '', reasonEn: '' };

  if (dam.fatherId === sire.id || sire.motherId === dam.id) {
    return {
      hasRisk: true,
      reasonBn: 'উচ্চ ইনব্রিডিং ঝুঁকি: পিতা-কন্যা বা মাতা-পুত্র সম্পর্ক শনাক্ত হয়েছে!',
      reasonEn: 'High Inbreeding Risk: Parent-offspring relationship detected!',
    };
  }

  const damParents = [dam.motherId, dam.fatherId].filter(Boolean);
  const sireParents = [sire.motherId, sire.fatherId].filter(Boolean);
  const sharedParent = damParents.find((p) => sireParents.includes(p));
  if (sharedParent) {
    return {
      hasRisk: true,
      reasonBn: `ইনব্রিডিং ঝুঁকি: উভয়ের অভিন্ন অভিভাবক (${sharedParent}) রয়েছে!`,
      reasonEn: `Inbreeding Risk: Shared parent (${sharedParent}) detected!`,
    };
  }
  return { hasRisk: false, reasonBn: '', reasonEn: '' };
}

export function calcExpectedDelivery(
  breedingDate: string,
  speciesId: string,
  catalog: SpeciesDefinition[],
): string {
  const sp = catalog.find((s) => s.id === speciesId);
  const days = sp?.gestationOrIncubationDays || 150;
  return addDays(breedingDate, days);
}

// ---------------------------------------------------------------------------
// Feed & Fodder Calculators
// ---------------------------------------------------------------------------
export function calcDailyFeedRequirement(
  animals: AnimalRecord[],
  speciesCatalog: SpeciesDefinition[],
): { concentrateKg: number; fodderKg: number; sqFtNeeded: number } {
  const active = animals.filter(
    (a) => a.status !== 'sold' && a.status !== 'deceased',
  );
  const bySpecies = new Map(speciesCatalog.map((s) => [s.id, s]));
  let concentrateKg = 0;
  let fodderKg = 0;
  let sqFtNeeded = 0;

  for (const a of active) {
    const sp = bySpecies.get(a.speciesId);
    const weightFactor =
      a.currentWeightKg > 0 && sp?.category === 'livestock'
        ? Math.max(0.5, a.currentWeightKg / (sp.id === 'cattle' || sp.id === 'buffalo' ? 250 : 25))
        : 1;
    concentrateKg += (sp?.dailyFeedKgPerAnimal || 0.5) * weightFactor;
    fodderKg += (sp?.dailyFodderKgPerAnimal || 3) * weightFactor;
    sqFtNeeded += sp?.sqFtPerAnimal || 15;
  }

  return { concentrateKg, fodderKg, sqFtNeeded };
}

export function calcFeedDaysRemaining(
  inventory: InventoryItem[],
  dailyFeedKg: number,
): number {
  const totalFeedStockKg = inventory
    .filter((i) => i.category === 'feed')
    .reduce((s, i) => s + Math.max(0, i.quantity), 0);
  if (dailyFeedKg <= 0) return totalFeedStockKg > 0 ? 999 : 0;
  return Math.floor(totalFeedStockKg / dailyFeedKg);
}

export function calcFodderLandNeededDecimal(
  dailyFodderKg: number,
  yieldKgPerDecimalPerCut = 120,
  rotationDays = 55,
): number {
  if (dailyFodderKg <= 0) return 0;
  const totalNeededForCycle = dailyFodderKg * rotationDays;
  return Math.ceil((totalNeededForCycle / Math.max(1, yieldKgPerDecimalPerCut)) * 10) / 10;
}

export function calcFeedNutritionTotals(logs: FeedLog[]): {
  totalKg: number;
  proteinKg: number;
  energyKcal: number;
  totalCost: number;
  totalWasteKg: number;
} {
  return logs.reduce(
    (acc, l) => ({
      totalKg: acc.totalKg + l.quantityKg,
      proteinKg: acc.proteinKg + (l.quantityKg * (l.proteinPct || 0)) / 100,
      energyKcal: acc.energyKcal + l.quantityKg * (l.energyKcalPerKg || 0),
      totalCost: acc.totalCost + l.cost,
      totalWasteKg: acc.totalWasteKg + (l.wasteKg || 0),
    }),
    { totalKg: 0, proteinKg: 0, energyKcal: 0, totalCost: 0, totalWasteKg: 0 },
  );
}

export interface ReferenceFeedFormula {
  id: string;
  nameBn: string;
  nameEn: string;
  targetSpecies: string;
  verificationStatus: 'verified' | 'unverified_reference';
  claimedTotalKg: number;
  actualTotalKg: number;
  discrepancyKg: number;
  claimedCpLabelBn: string;
  claimedCpLabelEn: string;
  validationWarningBn: string;
  validationWarningEn: string;
  sourceLabelBn: string;
  ingredients: Array<{
    nameBn: string;
    nameEn: string;
    kgForBatch: number;
    proteinPct: number;
    energyKcalPerKg: number;
    fibrePct: number;
    calciumPct: number;
    phosphorusPct: number;
    dryMatterPct: number;
    costPerKg: number;
    roleBn: string;
  }>;
}

// Uploaded Image Reference: Goat Fattening Concentrate Formula (97 kg actual sum vs 100 kg header -> 3 kg discrepancy preserved explicitly!)
export const GOAT_FATTENING_REFERENCE_FORMULA: ReferenceFeedFormula = {
  id: 'REF-GOAT-FATTENING-97KG',
  nameBn: 'ছাগল দ্রুত মোটাতাজাকরণ দানাদার খাদ্য (আপলোডকৃত রেফারেন্স রেসিপি)',
  nameEn: 'Goat Fattening Concentrate (Uploaded Reference Recipe)',
  targetSpecies: 'goat',
  verificationStatus: 'unverified_reference',
  claimedTotalKg: 100,
  actualTotalKg: 97,
  discrepancyKg: 3,
  claimedCpLabelBn: '১৮–২০% ক্রুড প্রোটিন (পোস্টার দাবি — যাচাইকৃত নয়)',
  claimedCpLabelEn: '18–20% Crude Protein (Poster claim — unverified)',
  validationWarningBn:
    'সতর্কতা: পোস্টার শিরোনামে ১০০ কেজি লেখা থাকলেও তালিকাভুক্ত উপাদানের যোগফল ৯৭ কেজি (৩ কেজি ঘাটতি)! এটি যাচাইবিহীন রেফারেন্স রেসিপি — খামারে প্রয়োগের আগে প্রাণিপুষ্টিবিদের সাথে যাচাই করুন।',
  validationWarningEn:
    'Validation Warning: Poster header states 100 kg, but listed ingredients sum to 97 kg (3 kg shortfall). Stored as Unverified Reference Recipe; confirm with an animal nutritionist before feeding.',
  sourceLabelBn: 'আপলোডকৃত ছাগল মোটাতাজাকরণ দানাদার পোস্টার (Unverified Reference)',
  ingredients: [
    { nameBn: 'ভুট্টা ভাঙা / গম ভাঙা', nameEn: 'Crushed Maize / Wheat', kgForBatch: 35, proteinPct: 9.5, energyKcalPerKg: 3300, fibrePct: 2.8, calciumPct: 0.04, phosphorusPct: 0.28, dryMatterPct: 88, costPerKg: 38, roleBn: 'শক্তি প্রদানকারী' },
    { nameBn: 'গম বা চালের ভুসি', nameEn: 'Wheat / Rice Bran', kgForBatch: 25, proteinPct: 14.5, energyKcalPerKg: 2350, fibrePct: 10.5, calciumPct: 0.12, phosphorusPct: 1.05, dryMatterPct: 89, costPerKg: 34, roleBn: 'আঁশ ও শক্তি' },
    { nameBn: 'সরিষার খৈল / তিল খৈল', nameEn: 'Mustard / Sesame Oil Cake', kgForBatch: 15, proteinPct: 35.0, energyKcalPerKg: 2550, fibrePct: 11.0, calciumPct: 0.65, phosphorusPct: 0.95, dryMatterPct: 90, costPerKg: 58, roleBn: 'প্রোটিনের প্রধান উৎস' },
    { nameBn: 'সয়াবিন মিল / ডালের খোসা', nameEn: 'Soybean Meal / Pulse Husk', kgForBatch: 15, proteinPct: 38.0, energyKcalPerKg: 2700, fibrePct: 9.5, calciumPct: 0.32, phosphorusPct: 0.65, dryMatterPct: 90, costPerKg: 66, roleBn: 'উচ্চমানের প্রোটিন' },
    { nameBn: 'ডিএসিপি (DCP) বা ঝিনুক গুঁড়া', nameEn: 'DCP / Oyster Shell Powder', kgForBatch: 2, proteinPct: 0, energyKcalPerKg: 0, fibrePct: 0, calciumPct: 23.0, phosphorusPct: 16.0, dryMatterPct: 96, costPerKg: 75, roleBn: 'ক্যালসিয়াম ও ফসফরাস' },
    { nameBn: 'মিনারেল প্রিমিক্স', nameEn: 'Mineral Premix', kgForBatch: 1.5, proteinPct: 0, energyKcalPerKg: 0, fibrePct: 0, calciumPct: 18.0, phosphorusPct: 8.0, dryMatterPct: 98, costPerKg: 240, roleBn: 'ভিটামিন ও খনিজ' },
    { nameBn: 'সাধারণ লবণ', nameEn: 'Common Salt', kgForBatch: 1.5, proteinPct: 0, energyKcalPerKg: 0, fibrePct: 0, calciumPct: 0, phosphorusPct: 0, dryMatterPct: 99, costPerKg: 25, roleBn: 'ইলেকট্রোলাইট ভারসাম্য' },
    { nameBn: 'গুড় বা চিটাগুড় (Molasses)', nameEn: 'Jaggery / Molasses', kgForBatch: 2, proteinPct: 3.0, energyKcalPerKg: 2400, fibrePct: 0, calciumPct: 0.8, phosphorusPct: 0.08, dryMatterPct: 75, costPerKg: 48, roleBn: 'স্বাদ ও শক্তি বৃদ্ধি' },
  ],
};

export function validateFeedFormulaTotals(
  ingredients: Array<{ percent: number }>,
  expectedTotal = 100,
): {
  sum: number;
  expectedTotal: number;
  discrepancy: number;
  isValid: boolean;
} {
  const sum = Math.round(ingredients.reduce((s, x) => s + (Number(x.percent) || 0), 0) * 100) / 100;
  const discrepancy = Math.round((expectedTotal - sum) * 100) / 100;
  return {
    sum,
    expectedTotal,
    discrepancy,
    isValid: Math.abs(discrepancy) < 0.01,
  };
}

export function scaleFeedFormulaBatch(
  ingredients: Array<{ name: string; percent: number; costPerKg?: number }>,
  targetBatchKg: number,
): Array<{ name: string; scaledKg: number; ratioPct: number; estimatedCost: number }> {
  const rawTotal = ingredients.reduce((s, i) => s + Math.max(0, Number(i.percent) || 0), 0);
  const divisor = rawTotal > 0 ? rawTotal : 100;
  return ingredients.map((ing) => {
    const qty = Math.max(0, Number(ing.percent) || 0);
    const scaledKg = Math.round(((qty / divisor) * targetBatchKg) * 100) / 100;
    const ratioPct = Math.round(((qty / divisor) * 100) * 10) / 10;
    return {
      name: ing.name,
      scaledKg,
      ratioPct,
      estimatedCost: Math.round(scaledKg * (ing.costPerKg || 0) * 100) / 100,
    };
  });
}

export function calcFeedFormulaMetrics(
  ingredients: Array<{
    percent: number;
    proteinPct: number;
    energyKcalPerKg: number;
    costPerKg: number;
    dryMatterPct?: number;
    fibrePct?: number;
    calciumPct?: number;
    phosphorusPct?: number;
  }>,
): {
  pctSum: number;
  protein: number;
  energy: number;
  costPerKg: number;
  dryMatterPct: number;
  fibrePct: number;
  calciumPct: number;
  phosphorusPct: number;
} {
  const pctSum = ingredients.reduce((s, x) => s + (x.percent || 0), 0);
  const norm = pctSum > 0 ? pctSum : 100;
  const protein = ingredients.reduce(
    (s, x) => s + ((x.percent || 0) / norm) * (x.proteinPct || 0),
    0,
  );
  const energy = ingredients.reduce(
    (s, x) => s + ((x.percent || 0) / norm) * (x.energyKcalPerKg || 0),
    0,
  );
  const costPerKg = ingredients.reduce(
    (s, x) => s + ((x.percent || 0) / norm) * (x.costPerKg || 0),
    0,
  );
  const dryMatterPct = ingredients.reduce(
    (s, x) => s + ((x.percent || 0) / norm) * (x.dryMatterPct ?? 88),
    0,
  );
  const fibrePct = ingredients.reduce(
    (s, x) => s + ((x.percent || 0) / norm) * (x.fibrePct ?? 6),
    0,
  );
  const calciumPct = ingredients.reduce(
    (s, x) => s + ((x.percent || 0) / norm) * (x.calciumPct ?? 0.2),
    0,
  );
  const phosphorusPct = ingredients.reduce(
    (s, x) => s + ((x.percent || 0) / norm) * (x.phosphorusPct ?? 0.4),
    0,
  );
  return { pctSum, protein, energy, costPerKg, dryMatterPct, fibrePct, calciumPct, phosphorusPct };
}

export function calcWaterDailyRequirement(
  animals: AnimalRecord[],
  speciesCatalog: SpeciesDefinition[],
): { totalLitersPerDay: number; livestockLiters: number; poultryLiters: number } {
  const active = animals.filter((a) => !a.archived && a.status !== 'sold' && a.status !== 'deceased');
  const spMap = new Map(speciesCatalog.map((s) => [s.id, s]));
  let livestockLiters = 0;
  let poultryLiters = 0;
  for (const a of active) {
    const sp = spMap.get(a.speciesId);
    if (sp?.category === 'poultry') {
      poultryLiters += a.speciesId === 'duck' || a.speciesId === 'goose' ? 0.5 : 0.25;
    } else if (a.speciesId === 'cattle' || a.speciesId === 'buffalo' || a.speciesId === 'horse') {
      livestockLiters += a.status === 'pregnant' ? 55 : 42;
    } else {
      livestockLiters += a.status === 'pregnant' ? 6 : 4;
    }
  }
  return {
    totalLitersPerDay: Math.round((livestockLiters + poultryLiters) * 10) / 10,
    livestockLiters: Math.round(livestockLiters * 10) / 10,
    poultryLiters: Math.round(poultryLiters * 10) / 10,
  };
}

export function calcAssetDepreciation(
  purchaseCost: number,
  purchaseDate: string,
  usefulLifeYears: number,
  salvageValue = 0,
  refDate: string = todayDhaka(),
): {
  annualDepreciation: number;
  accumulatedDepreciation: number;
  currentBookValue: number;
  ageYears: number;
} {
  const cost = Math.max(0, purchaseCost || 0);
  const salvage = Math.max(0, Math.min(cost, salvageValue || 0));
  const life = Math.max(1, usefulLifeYears || 5);
  const daysOwned = purchaseDate ? Math.max(0, daysBetween(purchaseDate, refDate) || 0) : 0;
  const ageYears = daysOwned / 365;
  const annualDepreciation = (cost - salvage) / life;
  const accumulatedDepreciation = Math.min(cost - salvage, annualDepreciation * ageYears);
  const currentBookValue = Math.max(salvage, cost - accumulatedDepreciation);
  return {
    annualDepreciation: Math.round(annualDepreciation),
    accumulatedDepreciation: Math.round(accumulatedDepreciation),
    currentBookValue: Math.round(currentBookValue),
    ageYears: Math.round(ageYears * 10) / 10,
  };
}

// ---------------------------------------------------------------------------
// Poultry & Egg/Hatchery Calculators
// ---------------------------------------------------------------------------
export function calcPoultryBatchStats(
  batch: PoultryBatch,
  logs: PoultryDailyLog[],
): {
  ageDays: number;
  totalMortality: number;
  aliveCount: number;
  mortalityRatePct: number;
  totalFeedKg: number;
  latestAvgWeightKg: number;
  totalMeatKg: number;
  fcr: number;
  totalCost: number;
  costPerKgMeat: number;
  netProfit: number;
} {
  const bLogs = logs
    .filter((l) => l.batchId === batch.id)
    .sort((a, b) => a.date.localeCompare(b.date));
  const ageDays = Math.max(0, daysBetween(batch.startDate, todayDhaka()) || 0);
  const totalMortality = bLogs.reduce((s, l) => s + l.mortalityCount, 0);
  const aliveCount = Math.max(0, batch.initialCount - totalMortality);
  const mortalityRatePct =
    batch.initialCount > 0 ? (totalMortality / batch.initialCount) * 100 : 0;
  const totalFeedKg = bLogs.reduce((s, l) => s + l.feedKg, 0);
  const latestAvgWeightKg =
    bLogs.length > 0 ? bLogs[bLogs.length - 1].avgWeightKg : 0;
  const totalMeatKg = aliveCount * latestAvgWeightKg;
  const fcr = totalMeatKg > 0 ? totalFeedKg / totalMeatKg : 0;
  const totalCost =
    batch.purchaseCost +
    bLogs.reduce((s, l) => s + l.feedCost + l.medicineCost, 0);
  const costPerKgMeat = totalMeatKg > 0 ? totalCost / totalMeatKg : 0;
  const netProfit = batch.saleRevenue - totalCost;

  return {
    ageDays,
    totalMortality,
    aliveCount,
    mortalityRatePct,
    totalFeedKg,
    latestAvgWeightKg,
    totalMeatKg,
    fcr,
    totalCost,
    costPerKgMeat,
    netProfit,
  };
}

export function calcEggSummary(logs: EggLog[]): {
  totalGood: number;
  totalBroken: number;
  totalSpoiled: number;
  totalSold: number;
  currentStock: number;
  totalCost: number;
  totalRevenue: number;
  costPerEgg: number;
} {
  const totalGood = logs.reduce((s, l) => s + l.goodEggs, 0);
  const totalBroken = logs.reduce((s, l) => s + l.brokenEggs, 0);
  const totalSpoiled = logs.reduce((s, l) => s + l.spoiledEggs, 0);
  const totalSold = logs.reduce((s, l) => s + l.soldEggs, 0);
  const totalCost = logs.reduce((s, l) => s + l.productionCost, 0);
  const totalRevenue = logs.reduce((s, l) => s + l.salePriceTotal, 0);
  const currentStock = Math.max(0, totalGood - totalSold);
  const costPerEgg = totalGood > 0 ? totalCost / totalGood : 0;

  return {
    totalGood,
    totalBroken,
    totalSpoiled,
    totalSold,
    currentStock,
    totalCost,
    totalRevenue,
    costPerEgg,
  };
}

export function calcNonDoubleCountedPoultryTotal(
  animals: AnimalRecord[],
  batches: PoultryBatch[],
  dailyLogs: PoultryDailyLog[],
): number {
  const activeBatches = batches.filter((b) => b.status === 'active');
  const activeBatchIds = new Set(activeBatches.map((b) => b.id));
  const batchAliveTotal = activeBatches.reduce(
    (sum, b) => sum + calcPoultryBatchStats(b, dailyLogs).aliveCount,
    0,
  );
  const poultrySpecies = new Set(['chicken', 'duck', 'pigeon', 'quail']);
  const individualStandaloneCount = animals.filter(
    (a) =>
      a.status !== 'sold' &&
      a.status !== 'deceased' &&
      !a.archived &&
      poultrySpecies.has(a.speciesId) &&
      (!a.linkedBatchId || !activeBatchIds.has(a.linkedBatchId)),
  ).length;
  return batchAliveTotal + individualStandaloneCount;
}

export function calcHatchRatePct(batch: IncubatorBatch): number {
  if (batch.eggCount <= 0) return 0;
  return (batch.hatchedCount / batch.eggCount) * 100;
}

// ---------------------------------------------------------------------------
// Dairy & Finance Calculators
// ---------------------------------------------------------------------------
export function calcDairySummary(logs: DairyLog[]): {
  totalLiters: number;
  soldLiters: number;
  calfConsumedLiters: number;
  familyConsumedLiters: number;
  spoiledLiters: number;
  totalRevenue: number;
  totalCost: number;
  costPerLiter: number;
  totalDue: number;
} {
  let totalLiters = 0;
  let soldLiters = 0;
  let calfConsumedLiters = 0;
  let familyConsumedLiters = 0;
  let spoiledLiters = 0;
  let totalRevenue = 0;
  let totalCost = 0;
  let totalPaid = 0;

  for (const l of logs) {
    const liters = l.morningLiters + (l.noonLiters || 0) + l.eveningLiters;
    totalLiters += liters;
    soldLiters += l.soldLiters;
    calfConsumedLiters += l.calfConsumedLiters || 0;
    familyConsumedLiters += l.familyConsumedLiters || 0;
    spoiledLiters += l.spoiledLiters || 0;
    const rev = l.soldLiters * l.pricePerLiter;
    totalRevenue += rev;
    totalCost += l.productionCost;
    totalPaid += l.paidAmount;
  }

  return {
    totalLiters,
    soldLiters,
    calfConsumedLiters,
    familyConsumedLiters,
    spoiledLiters,
    totalRevenue,
    totalCost,
    costPerLiter: totalLiters > 0 ? totalCost / totalLiters : 0,
    totalDue: Math.max(0, totalRevenue - totalPaid),
  };
}

export function calcFinanceSummary(
  txs: FinanceTx[],
  animals: AnimalRecord[],
  inventory: InventoryItem[],
): {
  totalIncome: number;
  totalExpense: number;
  netProfit: number;
  todayIncome: number;
  todayExpense: number;
  monthIncome: number;
  monthExpense: number;
  yearIncome: number;
  yearExpense: number;
  totalLoansPending: number;
  totalReceivablesPending: number;
  animalAssetValue: number;
  inventoryAssetValue: number;
  totalFarmAssets: number;
  totalInvestment: number;
  roiPct: number;
} {
  const today = todayDhaka();
  const month = today.slice(0, 7);
  const year = today.slice(0, 4);

  let totalIncome = 0;
  let totalExpense = 0;
  let todayIncome = 0;
  let todayExpense = 0;
  let monthIncome = 0;
  let monthExpense = 0;
  let yearIncome = 0;
  let yearExpense = 0;
  let totalLoansPending = 0;
  let totalReceivablesPending = 0;

  for (const t of txs) {
    if (t.kind === 'income') {
      totalIncome += t.amount;
      if (t.date === today) todayIncome += t.amount;
      if (t.date.startsWith(month)) monthIncome += t.amount;
      if (t.date.startsWith(year)) yearIncome += t.amount;
    } else if (t.kind === 'expense') {
      totalExpense += t.amount;
      if (t.date === today) todayExpense += t.amount;
      if (t.date.startsWith(month)) monthExpense += t.amount;
      if (t.date.startsWith(year)) yearExpense += t.amount;
    } else if (t.kind === 'loan') {
      totalLoansPending += Math.max(0, t.amount - t.paidAmount);
    } else if (t.kind === 'receivable') {
      totalReceivablesPending += Math.max(0, t.amount - t.paidAmount);
    }
  }

  const activeAnimals = animals.filter(
    (a) => a.status !== 'sold' && a.status !== 'deceased',
  );
  const animalAssetValue = activeAnimals.reduce(
    (s, a) => s + (a.estimatedMarketValue || a.purchasePrice || 0),
    0,
  );
  // Avoid double counting animal purchases that already exist in finance (`sourceModule === 'animals'`)
  const linkedAnimalPurchaseIds = new Set(
    txs
      .filter((t) => t.kind === 'expense' && t.sourceModule === 'animals')
      .map((t) => t.sourceRecordId || t.linkedAnimalId)
      .filter(Boolean),
  );
  const unlinkedAnimalPurchaseInvestment = animals.reduce(
    (s, a) =>
      linkedAnimalPurchaseIds.has(a.id) ? s : s + (a.purchasePrice || 0),
    0,
  );
  const inventoryAssetValue = inventory.reduce(
    (s, i) => s + Math.max(0, i.quantity) * Math.max(0, i.unitCost),
    0,
  );

  const totalFarmAssets = animalAssetValue + inventoryAssetValue;
  const totalInvestment = unlinkedAnimalPurchaseInvestment + totalExpense;
  const netProfit = totalIncome - totalExpense;
  const roiPct =
    totalInvestment > 0
      ? ((totalIncome + totalFarmAssets - totalInvestment) / totalInvestment) * 100
      : 0;

  return {
    totalIncome,
    totalExpense,
    netProfit,
    todayIncome,
    todayExpense,
    monthIncome,
    monthExpense,
    yearIncome,
    yearExpense,
    totalLoansPending,
    totalReceivablesPending,
    animalAssetValue,
    inventoryAssetValue,
    totalFarmAssets,
    totalInvestment,
    roiPct,
  };
}

export interface AnimalFinancialBreakdown {
  totalIncome: number;
  totalExpense: number;
  operatingExpense: number;
  netRealizedProfit: number;
  todayExpense: number;
  weeklyExpense: number;
  monthlyExpense: number;
  yearlyExpense: number;
  daysInFarm: number;
  avgDailyExpense: number;
  weightGainKg: number;
  costPerKgGain: number;
  estimatedSalePrice: number;
  projectedProfitIfSoldNow: number;
  incomeByCategory: {
    animalSale: number;
    milkSale: number;
    eggSale: number;
    breedingOrOffspring: number;
    other: number;
  };
  expenseByCategory: {
    purchase: number;
    feed: number;
    medicine: number;
    treatmentVet: number;
    vaccineDeworm: number;
    breeding: number;
    transportAndOther: number;
  };
  transactions: Array<{
    id: string;
    kind: 'income' | 'expense';
    category: string;
    description: string;
    amount: number;
    date: string;
    sourceModule?: string;
    fromFinanceTxId?: string;
  }>;
}

export function calcAnimalFinancialBreakdown(
  animal: AnimalRecord,
  params: {
    finance: FinanceTx[];
    health: HealthRecord[];
    feedLogs: FeedLog[];
    weights: WeightRecord[];
    dairyLogs: DairyLog[];
  },
): AnimalFinancialBreakdown {
  const today = todayDhaka();
  const weekStart = addDays(today, -6);
  const monthPrefix = today.slice(0, 7);
  const yearPrefix = today.slice(0, 4);

  const linkedTxs = params.finance.filter(
    (f) =>
      (f.linkedAnimalId === animal.id || f.sourceRecordId === animal.id) &&
      (f.kind === 'income' || f.kind === 'expense'),
  );

  const seenSourceKeys = new Set(
    linkedTxs
      .filter((t) => t.sourceModule && t.sourceRecordId)
      .map((t) => `${t.sourceModule}:${t.sourceRecordId}`),
  );

  const rows: AnimalFinancialBreakdown['transactions'] = linkedTxs.map((t) => ({
    id: t.id,
    kind: t.kind === 'income' ? 'income' : 'expense',
    category: t.category,
    description: t.description,
    amount: t.amount,
    date: t.date,
    sourceModule: t.sourceModule,
    fromFinanceTxId: t.id,
  }));

  // Ensure animal.purchasePrice appears exactly once even if finance row missing
  if (
    animal.purchasePrice > 0 &&
    !seenSourceKeys.has(`animals:${animal.id}`) &&
    !rows.some(
      (r) => r.kind === 'expense' && /ক্রয়|purchase/i.test(r.category),
    )
  ) {
    rows.push({
      id: `PUR-${animal.id}`,
      kind: 'expense',
      category: 'পশু ক্রয়',
      description: `${animal.name} (${animal.id})`,
      amount: animal.purchasePrice,
      date: animal.purchaseDate || animal.createdAt || today,
      sourceModule: 'animals',
    });
  }

  // Ensure animal.salePrice appears if sold & not yet in finance
  if (
    animal.status === 'sold' &&
    (animal.salePrice || 0) > 0 &&
    !seenSourceKeys.has(`animal_sale:${animal.id}`) &&
    !rows.some((r) => r.kind === 'income' && /বিক্রি|sale/i.test(r.category))
  ) {
    rows.push({
      id: `SAL-${animal.id}`,
      kind: 'income',
      category: 'পশু বিক্রি',
      description: `${animal.name} (${animal.id})`,
      amount: animal.salePrice || 0,
      date: animal.saleDate || today,
      sourceModule: 'animal_sale',
    });
  }

  // Ensure direct feed/health/dairy rows not yet synced to finance still count once
  for (const h of params.health) {
    if (
      h.animalId === animal.id &&
      h.cost > 0 &&
      !seenSourceKeys.has(`health:${h.id}`)
    ) {
      rows.push({
        id: `HLT-${h.id}`,
        kind: 'expense',
        category: 'ওষুধ ও চিকিৎসা',
        description: `${h.diseaseName} (${h.medicineName || 'Vet'})`,
        amount: h.cost,
        date: h.startDate || today,
        sourceModule: 'health',
      });
    }
  }
  for (const fl of params.feedLogs) {
    if (
      fl.animalId === animal.id &&
      fl.cost > 0 &&
      !seenSourceKeys.has(`feed:${fl.id}`)
    ) {
      rows.push({
        id: `FD-${fl.id}`,
        kind: 'expense',
        category: 'খাদ্য খরচ',
        description: `${fl.feedName} (${fl.quantityKg}kg)`,
        amount: fl.cost,
        date: fl.date || today,
        sourceModule: 'feed',
      });
    }
  }

  const incomeByCategory = {
    animalSale: 0,
    milkSale: 0,
    eggSale: 0,
    breedingOrOffspring: 0,
    other: 0,
  };
  const expenseByCategory = {
    purchase: 0,
    feed: 0,
    medicine: 0,
    treatmentVet: 0,
    vaccineDeworm: 0,
    breeding: 0,
    transportAndOther: 0,
  };

  let totalIncome = 0;
  let totalExpense = 0;
  let operatingExpense = 0;
  let todayExpense = 0;
  let weeklyExpense = 0;
  let monthlyExpense = 0;
  let yearlyExpense = 0;

  for (const r of rows) {
    const cat = r.category.toLowerCase();
    if (r.kind === 'income') {
      totalIncome += r.amount;
      if (cat.includes('দুধ') || cat.includes('milk') || r.sourceModule === 'dairy_sale') {
        incomeByCategory.milkSale += r.amount;
      } else if (cat.includes('ডিম') || cat.includes('egg')) {
        incomeByCategory.eggSale += r.amount;
      } else if (
        cat.includes('প্রজনন') ||
        cat.includes('বাচ্চা') ||
        cat.includes('breeding') ||
        cat.includes('offspring')
      ) {
        incomeByCategory.breedingOrOffspring += r.amount;
      } else if (
        cat.includes('পশু বিক্রি') ||
        cat.includes('sale') ||
        r.sourceModule === 'animal_sale'
      ) {
        incomeByCategory.animalSale += r.amount;
      } else {
        incomeByCategory.other += r.amount;
      }
    } else {
      totalExpense += r.amount;
      const isPurchase =
        r.sourceModule === 'animals' || cat.includes('ক্রয়') || cat.includes('purchase');
      if (!isPurchase) {
        operatingExpense += r.amount;
      }
      if (r.date === today) todayExpense += r.amount;
      if (r.date >= weekStart && r.date <= today) weeklyExpense += r.amount;
      if (r.date.startsWith(monthPrefix)) monthlyExpense += r.amount;
      if (r.date.startsWith(yearPrefix)) yearlyExpense += r.amount;

      if (isPurchase) {
        expenseByCategory.purchase += r.amount;
      } else if (cat.includes('খাদ্য') || cat.includes('feed') || r.sourceModule === 'feed') {
        expenseByCategory.feed += r.amount;
      } else if (
        cat.includes('টিকা') ||
        cat.includes('কৃমি') ||
        cat.includes('vaccin') ||
        cat.includes('deworm') ||
        r.sourceModule === 'vaccination' ||
        r.sourceModule === 'deworming'
      ) {
        expenseByCategory.vaccineDeworm += r.amount;
      } else if (cat.includes('প্রজনন') || cat.includes('breed')) {
        expenseByCategory.breeding += r.amount;
      } else if (cat.includes('চিকিৎসক') || cat.includes('ডাক্তার') || cat.includes('vet')) {
        expenseByCategory.treatmentVet += r.amount;
      } else if (
        cat.includes('ওষুধ') ||
        cat.includes('চিকিৎসা') ||
        cat.includes('medicine') ||
        r.sourceModule === 'health'
      ) {
        expenseByCategory.medicine += r.amount;
      } else {
        expenseByCategory.transportAndOther += r.amount;
      }
    }
  }

  const startDate = animal.purchaseDate || animal.createdAt || animal.dob || today;
  const endDate =
    animal.status === 'sold' && animal.saleDate
      ? animal.saleDate
      : animal.status === 'deceased' && animal.deathDate
        ? animal.deathDate
        : today;
  const daysInFarm = Math.max(1, (daysBetween(startDate, endDate) ?? 0) + 1);
  const avgDailyExpense = operatingExpense / daysInFarm;

  const animalWeights = params.weights
    .filter((w) => w.animalId === animal.id && w.weightKg > 0)
    .sort((a, b) => a.date.localeCompare(b.date));
  const firstWt =
    animal.birthWeightKg > 0
      ? animal.birthWeightKg
      : animalWeights[0]?.weightKg || 0;
  const latestWt =
    animalWeights.length > 0
      ? animalWeights[animalWeights.length - 1].weightKg
      : animal.currentWeightKg;
  const weightGainKg = Math.max(0, latestWt - firstWt);
  const costPerKgGain = weightGainKg > 0 ? totalExpense / weightGainKg : 0;

  const netRealizedProfit = totalIncome - totalExpense;
  const estimatedSalePrice = animal.estimatedMarketValue || 0;
  const projectedProfitIfSoldNow =
    animal.status === 'sold'
      ? netRealizedProfit
      : estimatedSalePrice + totalIncome - totalExpense;

  return {
    totalIncome,
    totalExpense,
    operatingExpense,
    netRealizedProfit,
    todayExpense,
    weeklyExpense,
    monthlyExpense,
    yearlyExpense,
    daysInFarm,
    avgDailyExpense,
    weightGainKg,
    costPerKgGain,
    estimatedSalePrice,
    projectedProfitIfSoldNow,
    incomeByCategory,
    expenseByCategory,
    transactions: [...rows].sort((a, b) => b.date.localeCompare(a.date)),
  };
}

// ---------------------------------------------------------------------------
// Farm Expansion Simulator
// ---------------------------------------------------------------------------
export interface ExpansionInputs {
  newAnimalCount: number;
  costPerAnimal: number;
  newPoultryCount: number;
  costPerChick: number;
  dailyFeedKgPerAnimal: number;
  feedCostPerKg: number;
  fodderKgPerAnimal: number;
  housingSqFtPerAnimal: number;
  extraWorkers: number;
  salaryPerWorker: number;
  monthlyUtilitiesAndMisc: number;
  expectedMonthlyRevenueNormal: number;
  poultryCycleMonths: number;
  poultryRevenuePerBird: number;
  bestCaseMultiplier: number;
  worstCaseMultiplier: number;
}

export interface ExpansionResult {
  initialCapex: number;
  fodderLandDecimalNeeded: number;
  dailyFeedKgTotal: number;
  housingSqFtNeeded: number;
  monthlyOpex: number;
  breakEvenMonthsNormal: number;
  scenarios: Array<{
    name: 'best' | 'normal' | 'worst';
    month6Revenue: number;
    month6Expense: number;
    month6Net: number;
    month12Revenue: number;
    month12Expense: number;
    month12Net: number;
    paybackMonths: number;
  }>;
}

export function runExpansionSimulation(
  input: ExpansionInputs,
): ExpansionResult {
  const initialCapex =
    input.newAnimalCount * input.costPerAnimal +
    input.newPoultryCount * input.costPerChick;

  const dailyFeedKgTotal =
    input.newAnimalCount * input.dailyFeedKgPerAnimal +
    input.newPoultryCount * 0.1;

  const dailyFodderTotal = input.newAnimalCount * input.fodderKgPerAnimal;
  const fodderLandDecimalNeeded = calcFodderLandNeededDecimal(dailyFodderTotal);
  const housingSqFtNeeded =
    input.newAnimalCount * input.housingSqFtPerAnimal +
    input.newPoultryCount * 1.5;

  const monthlyFeedCost = dailyFeedKgTotal * 30 * input.feedCostPerKg;
  const monthlyWorkerCost = input.extraWorkers * input.salaryPerWorker;
  const monthlyOpex =
    monthlyFeedCost + monthlyWorkerCost + input.monthlyUtilitiesAndMisc;

  const monthlyPoultryAvg =
    input.poultryCycleMonths > 0
      ? (input.newPoultryCount * input.poultryRevenuePerBird) /
        input.poultryCycleMonths
      : 0;
  const baseMonthlyRevenue =
    input.expectedMonthlyRevenueNormal + monthlyPoultryAvg;

  const scenarios = (
    [
      ['best', input.bestCaseMultiplier],
      ['normal', 1],
      ['worst', input.worstCaseMultiplier],
    ] as const
  ).map(([name, mult]) => {
    const monthlyRev = baseMonthlyRevenue * mult;
    const m6Rev = monthlyRev * 6;
    const m6Exp = initialCapex + monthlyOpex * 6;
    const m12Rev = monthlyRev * 12;
    const m12Exp = initialCapex + monthlyOpex * 12;
    const monthlyNet = monthlyRev - monthlyOpex;
    const paybackMonths =
      monthlyNet > 0 ? Math.ceil((initialCapex / monthlyNet) * 10) / 10 : -1;

    return {
      name,
      month6Revenue: m6Rev,
      month6Expense: m6Exp,
      month6Net: m6Rev - m6Exp,
      month12Revenue: m12Rev,
      month12Expense: m12Exp,
      month12Net: m12Rev - m12Exp,
      paybackMonths,
    };
  });

  const normalMonthlyNet = baseMonthlyRevenue - monthlyOpex;
  const breakEvenMonthsNormal =
    normalMonthlyNet > 0
      ? Math.ceil((initialCapex / normalMonthlyNet) * 10) / 10
      : -1;

  return {
    initialCapex,
    fodderLandDecimalNeeded,
    dailyFeedKgTotal,
    housingSqFtNeeded,
    monthlyOpex,
    breakEvenMonthsNormal,
    scenarios,
  };
}

// ---------------------------------------------------------------------------
// Fodder Rotation Helper
// ---------------------------------------------------------------------------
export function calcNextFodderCutDate(
  plot: FodderPlot,
): string {
  const base = plot.lastHarvestDate || plot.plantingDate;
  if (!base) return '';
  return addDays(base, plot.rotationDays || 55);
}

// ---------------------------------------------------------------------------
// Health Recovery Days
// ---------------------------------------------------------------------------
export function calcHealthRecoveryDays(h: HealthRecord): number | null {
  if (!h.startDate || !h.recoveryDate) return null;
  const d = daysBetween(h.startDate, h.recoveryDate);
  return d !== null && d >= 0 ? d : null;
}

// ---------------------------------------------------------------------------
// Breeding Success Rate
// ---------------------------------------------------------------------------
export function calcBreedingSuccessRate(records: BreedingRecord[]): number {
  const completed = records.filter((r) => r.outcome !== 'ongoing');
  if (completed.length === 0) return 0;
  const successes = completed.filter((r) => r.outcome === 'success').length;
  return (successes / completed.length) * 100;
}

// ---------------------------------------------------------------------------
// Withdrawal Period Checker (§18 & §54 Food Safety Alert)
// ---------------------------------------------------------------------------
export interface WithdrawalWarningItem {
  source: 'medicine' | 'vaccine';
  name: string;
  givenDate: string;
  withdrawalDays: number;
  safeAfterDate: string;
  daysRemaining: number;
}

export function getActiveWithdrawalWarnings(
  animalId: string,
  healthRecords: HealthRecord[],
  vaccinations: VaccinationRecord[],
  refDate: string = todayDhaka(),
): WithdrawalWarningItem[] {
  const items: WithdrawalWarningItem[] = [];
  for (const h of healthRecords) {
    if (h.animalId !== animalId) continue;
    const wDays = Number(h.withdrawalDays || 0);
    if (wDays <= 0 || !h.startDate) continue;
    const safeAfterDate = addDays(h.startDate, wDays);
    const rem = daysBetween(refDate, safeAfterDate);
    if (rem !== null && rem > 0) {
      items.push({
        source: 'medicine',
        name: h.medicineName || h.diseaseName,
        givenDate: h.startDate,
        withdrawalDays: wDays,
        safeAfterDate,
        daysRemaining: rem,
      });
    }
  }
  for (const v of vaccinations) {
    if (v.targetId !== animalId) continue;
    const wDays = Number(v.withdrawalDays || 0);
    if (wDays <= 0 || !v.date) continue;
    const safeAfterDate = addDays(v.date, wDays);
    const rem = daysBetween(refDate, safeAfterDate);
    if (rem !== null && rem > 0) {
      items.push({
        source: 'vaccine',
        name: v.vaccineName,
        givenDate: v.date,
        withdrawalDays: wDays,
        safeAfterDate,
        daysRemaining: rem,
      });
    }
  }
  return items.sort((a, b) => b.daysRemaining - a.daysRemaining);
}

// ---------------------------------------------------------------------------
// Farm Management Score Engine (§76: 0-100 Real Weighted Audit)
// ---------------------------------------------------------------------------
export interface ManagementScoreBreakdownItem {
  key: string;
  labelBn: string;
  labelEn: string;
  score: number;
  maxScore: number;
}

export interface FarmManagementScoreResult {
  totalScore: number;
  breakdown: ManagementScoreBreakdownItem[];
  recommendationsBn: string[];
  recommendationsEn: string[];
}

export function calcFarmManagementScore(
  state: FarmStateSnapshot,
  farmId: string,
): FarmManagementScoreResult {
  const activeAnimals = state.animals.filter(
    (a) => a.farmId === farmId && !a.archived && a.status !== 'sold' && a.status !== 'deceased',
  );
  const vaccines = state.vaccinations.filter((v) => v.farmId === farmId);
  const inventory = state.inventory.filter((i) => i.farmId === farmId);
  const tasks = state.tasks.filter((t) => t.farmId === farmId);
  const bioLogs = (state.biosecurityLogs || []).filter((b) => b.farmId === farmId);
  const finance = state.finance.filter((f) => f.farmId === farmId);

  // 1. Profile Completeness (20 pts)
  let profileScore = 0;
  if (activeAnimals.length === 0) {
    profileScore = 10;
  } else {
    const completeCount = activeAnimals.filter(
      (a) => a.breed && a.currentWeightKg > 0 && a.location,
    ).length;
    profileScore = Math.round((completeCount / activeAnimals.length) * 20);
  }

  // 2. Vaccination Coverage (20 pts)
  let vaccineScore = 0;
  if (activeAnimals.length === 0) {
    vaccineScore = 10;
  } else {
    const vaccinatedIds = new Set(vaccines.map((v) => v.targetId));
    const cov = activeAnimals.filter((a) => vaccinatedIds.has(a.id)).length;
    vaccineScore = Math.min(20, Math.round((cov / activeAnimals.length) * 20) + (vaccines.length > 0 ? 4 : 0));
  }

  // 3. Stock Health (15 pts)
  let stockScore = 15;
  if (inventory.length === 0) {
    stockScore = 8;
  } else {
    const lowCount = inventory.filter((i) => i.quantity <= i.minAlertQty).length;
    stockScore = Math.max(0, 15 - lowCount * 3);
  }

  // 4. Tasks & Biosecurity (20 pts)
  let opsScore = 8;
  if (tasks.length > 0) {
    const done = tasks.filter((t) => t.status === 'completed').length;
    opsScore = Math.round((done / tasks.length) * 12);
  }
  if (bioLogs.length > 0) opsScore = Math.min(20, opsScore + 8);

  // 5. Finance & Backup Hygiene (25 pts)
  let finBackupScore = 0;
  if (finance.length > 0) finBackupScore += 10;
  if (state.autoBackupEnabled) finBackupScore += 5;
  if (state.lastBackupTime || state.backupHistory.length > 0) finBackupScore += 5;
  if (state.security.pinConfigured) finBackupScore += 5;

  const breakdown: ManagementScoreBreakdownItem[] = [
    { key: 'profile', labelBn: 'পশুর প্রোফাইল', labelEn: 'Profiles', score: profileScore, maxScore: 20 },
    { key: 'vaccine', labelBn: 'টিকা ও স্বাস্থ্য', labelEn: 'Vaccination', score: vaccineScore, maxScore: 20 },
    { key: 'stock', labelBn: 'স্টক অবস্থা', labelEn: 'Inventory', score: stockScore, maxScore: 15 },
    { key: 'ops', labelBn: 'কাজ ও বায়োসিকিউরিটি', labelEn: 'Tasks & Bio', score: opsScore, maxScore: 20 },
    { key: 'fin', labelBn: 'হিসাব ও নিরাপত্তা', labelEn: 'Finance & Safety', score: finBackupScore, maxScore: 25 },
  ];

  const totalScore = Math.max(0, Math.min(100, breakdown.reduce((s, b) => s + b.score, 0)));
  const recommendationsBn: string[] = [];
  const recommendationsEn: string[] = [];

  if (profileScore < 16) {
    recommendationsBn.push('সকল পশুর জাত, ওজন ও শেডের তথ্য সম্পূর্ণ করুন।');
    recommendationsEn.push('Complete breed, weight, and shed details on all animal profiles.');
  }
  if (vaccineScore < 15) {
    recommendationsBn.push('পশু ও পোলট্রির নিয়মিত টিকার রেকর্ড হালনাগাদ রাখুন।');
    recommendationsEn.push('Update vaccination schedules across livestock and poultry.');
  }
  if (stockScore < 12) {
    recommendationsBn.push('কম স্টক থাকা খাদ্য ও ওষুধ দ্রুত রিস্টক করুন।');
    recommendationsEn.push('Restock low feed and medicine inventory items.');
  }
  if (!state.security.pinConfigured) {
    recommendationsBn.push('ডেটা সুরক্ষার জন্য ৬-অঙ্কের মাস্টার PIN সেট করুন।');
    recommendationsEn.push('Set a 6-digit Master Security PIN to protect edit/delete actions.');
  }
  if (recommendationsBn.length === 0) {
    recommendationsBn.push('খামার ব্যবস্থাপনা চমৎকার অবস্থায় আছে! নিয়মিত ব্যাকআপ বজায় রাখুন।');
    recommendationsEn.push('Farm management score is strong! Keep regular backups active.');
  }

  return { totalScore, breakdown, recommendationsBn, recommendationsEn };
}

// ---------------------------------------------------------------------------
// CSV / TSV Bulk Import Parser (§66 Single-Pass RFC-4180)
// ---------------------------------------------------------------------------
export function parseDelimitedImport(text: string): {
  headers: string[];
  rows: string[][];
} {
  const clean = text.replace(/^\uFEFF/, '').trim();
  if (!clean) return { headers: [], rows: [] };

  let firstLine = '';
  let q0 = false;
  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    if (ch === '"') q0 = !q0;
    else if ((ch === '\n' || ch === '\r') && !q0) break;
    else firstLine += ch;
  }
  const delimiter = firstLine.includes('\t') ? '\t' : ',';

  const parsedRows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;

  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    if (ch === '"') {
      if (inQuotes && clean[i + 1] === '"') {
        cell += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      row.push(cell.trim());
      cell = '';
    } else if ((ch === '\n' || ch === '\r') && !inQuotes) {
      row.push(cell.trim());
      if (row.some((c) => c.length > 0)) parsedRows.push(row);
      row = [];
      cell = '';
      if (ch === '\r' && clean[i + 1] === '\n') i++;
    } else {
      cell += ch;
    }
  }
  row.push(cell.trim());
  if (row.some((c) => c.length > 0)) parsedRows.push(row);

  if (parsedRows.length === 0) return { headers: [], rows: [] };
  const [headers, ...rows] = parsedRows;
  return { headers, rows };
}
