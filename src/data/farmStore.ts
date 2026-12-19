import {
  DEFAULT_SPECIES,
  type AnimalRecord,
  type AuditLogEntry,
  type FarmDataCollections,
  type FarmProfile,
  type FarmStateSnapshot,
  type FarmTemplate,
  type FinanceTx,
  type ReminderInboxEntry,
  type SpeciesDefinition,
  type TrashItem,
  type VaccinationRecord,
} from './farmTypes';
import { addDays, formatDateLocalized, nowDhakaIso, todayDhaka } from './farmCalculators';
import { hasMasterPin, sanitizeSnapshotForExport } from './farmSecurity';
import { saveSnapshotToIndexedDb } from './indexedDbStore';
import { generateAutoVaccineSchedule, groupAutoVaccineItems } from './vaccinationScheduler';

const STORAGE_KEY = 'tushar_agro_farm_v2';
const DAILY_BACKUP_KEY = 'tushar_agro_farm_daily_backup';
const PREV_BACKUP_KEY = 'tushar_agro_farm_previous_backup';
const LEGACY_V1_KEY = 'farm_records_records';

const SPECIES_CODE_MAP: Record<string, string> = {
  goat: 'GT',
  cattle: 'CT',
  buffalo: 'BF',
  sheep: 'SH',
  chicken: 'CK',
  duck: 'DK',
  pigeon: 'PG',
  quail: 'QL',
  rabbit: 'RB',
  horse: 'HR',
  turkey: 'TK',
  goose: 'GS',
  other: 'OT',
};

export function makeId(prefix = 'ID'): string {
  const rand = crypto.randomUUID().slice(0, 8).toUpperCase();
  return `${prefix}-${rand}`;
}

export function getSpeciesCode(
  speciesId: string,
  catalog: SpeciesDefinition[] = DEFAULT_SPECIES,
): string {
  if (SPECIES_CODE_MAP[speciesId]) return SPECIES_CODE_MAP[speciesId];
  const sp = catalog.find((s) => s.id === speciesId);
  const raw = (sp?.nameEn || speciesId || 'AN').replace(/[^a-zA-Z]/g, '').toUpperCase();
  if (raw.length >= 2) return raw.slice(0, 2);
  if (raw.length === 1) return `${raw}X`;
  return 'AN';
}

export function extractMaxSeqForCode(
  state: Pick<FarmStateSnapshot, 'animals' | 'trash' | 'animalIdCounters'>,
  code: string,
): number {
  let maxSeq = state.animalIdCounters?.[code] || 0;
  const re = new RegExp(`^TAF-${code}-(\\d+)$`);
  for (const a of state.animals) {
    const m = re.exec(a.id);
    if (m) maxSeq = Math.max(maxSeq, Number.parseInt(m[1], 10) || 0);
  }
  for (const t of state.trash) {
    if (t.collection === 'animals') {
      const tid = String((t.payload as { id?: string }).id || '');
      const m = re.exec(tid);
      if (m) maxSeq = Math.max(maxSeq, Number.parseInt(m[1], 10) || 0);
    }
  }
  return maxSeq;
}

export function generateNextAnimalIdentity(
  state: Pick<FarmStateSnapshot, 'animals' | 'trash' | 'animalIdCounters' | 'speciesCatalog'>,
  speciesId: string,
  reservedSeqByCode?: Record<string, number>,
): { id: string; uuid: string; code: string; seq: number } {
  const code = getSpeciesCode(speciesId, state.speciesCatalog);
  const baseMax = extractMaxSeqForCode(state, code);
  const reserved = reservedSeqByCode?.[code] || 0;
  const seq = Math.max(baseMax, reserved) + 1;
  if (reservedSeqByCode) reservedSeqByCode[code] = seq;
  return {
    id: `TAF-${code}-${String(seq).padStart(6, '0')}`,
    uuid: crypto.randomUUID(),
    code,
    seq,
  };
}

export function peekNextAnimalIdPreview(
  state: Pick<FarmStateSnapshot, 'animals' | 'trash' | 'animalIdCounters' | 'speciesCatalog'>,
  speciesId: string,
): string {
  const code = getSpeciesCode(speciesId, state.speciesCatalog);
  const next = extractMaxSeqForCode(state, code) + 1;
  return `TAF-${code}-${String(next).padStart(6, '0')}`;
}

export const DEFAULT_DASHBOARD_CARD_ORDER: string[] = [
  'totalAnimals',
  'todayIncome',
  'todayExpense',
  'todayProfit',
  'sickAnimals',
  'pregnantAnimals',
  'newborns',
  'dairyToday',
  'eggsToday',
  'feedStock',
  'medStock',
  'monthlyProfit',
];

export function createEmptyCollections(): FarmDataCollections {
  return {
    animals: [],
    breeding: [],
    health: [],
    vaccinations: [],
    deworming: [],
    weights: [],
    feedFormulas: [],
    feedLogs: [],
    fodderPlots: [],
    fodderOperations: [],
    silage: [],
    poultryBatches: [],
    poultryDailyLogs: [],
    eggLogs: [],
    incubatorBatches: [],
    dairyLogs: [],
    finance: [],
    budgets: [],
    sales: [],
    marketPrices: [],
    inventory: [],
    stockMovements: [],
    workers: [],
    attendance: [],
    tasks: [],
    reminders: [],
    documents: [],
  };
}

export function createInitialSnapshot(): FarmStateSnapshot {
  const defaultFarmId = 'FARM-MAIN';
  const today = todayDhaka();
  return {
    ...createEmptyCollections(),
    farms: [
      {
        id: defaultFarmId,
        name: 'Tushar Green Agro',
        address: 'Bangladesh',
        ownerName: 'Tushar',
        createdAt: today,
      },
    ],
    activeFarmId: defaultFarmId,
    speciesCatalog: [...DEFAULT_SPECIES],
    animalIdCounters: {},
    snoozedAlerts: {},
    notificationHistory: [],
    auditLogs: [],
    trash: [],
    templates: [],
    aiHistory: [],
    backupHistory: [],
    lastBackupTime: '',
    autoBackupEnabled: true,
    cloudSyncEnabled: false,
    widgets: {
      kpis: true,
      speciesBreakdown: true,
      financeChart: true,
      alertsAndTasks: true,
      stockSummary: true,
      dairyAndEggs: true,
      multiFarmComparison: true,
      cardOrder: [...DEFAULT_DASHBOARD_CARD_ORDER],
    },
    security: {
      appLockEnabled: false,
      appPinHash: '',
      editPinEnabled: true,
      editPinHash: '',
      deletePinEnabled: true,
      deletePinHash: '',
      pinConfigured: false,
      biometricEnabled: false,
      pinLengthPreference: 6,
      autoLockMinutes: 0,
      activeRole: 'admin',
    },
    language: 'bn',
    theme: 'system',
    aiProvider: 'gemini',
    aiModel: 'gemini-4-hydrogen',
    setupCompleted: false,
    weatherLocation: { name: 'Dhaka, Bangladesh', lat: 23.8103, lon: 90.4125 },
    voiceSpeed: 1,
    voicePitch: 1,
    aiTemperature: 0.4,
    aiMaxTokens: 1200,
    aiFallbackEnabled: true,
    aiEnabled: true,
    aiExternalConsent: false,
    aiUsageStats: { offlineQueries: 0, onlineQueries: 0, lastQueryAt: '' },
    biosecurityLogs: [],
    vaccineLots: [],
    reminderStates: {},
    lastRolloverDate: today,
    feedMixLogs: [],
    feedRecipeVersions: [],
    sheds: [],
    pens: [],
    penTransfers: [],
    quarantineCases: [],
    waterConfigs: [],
    waterLogs: [],
    manureRecords: [],
    assets: [],
    customers: [],
    auctions: [],
    emergencyIncidents: [],
    emergencyContacts: [],
    evacuationChecklist: [],
    fontScale: 'md',
    useBengaliDigits: true,
    enabledModules: {},
    lastAutomationRunAt: `${today}T09:00:00`,
    failedAutomationRulesCount: 0,
    smartCorrections: [],
    stockReservations: [],
    predictionSamples: [],
  };
}

// Migrate any v1 records automatically so existing data is never lost
function migrateLegacyV1(snapshot: FarmStateSnapshot): FarmStateSnapshot {
  try {
    const rawV1 = localStorage.getItem(LEGACY_V1_KEY);
    if (!rawV1) return snapshot;
    const rows = JSON.parse(rawV1) as Array<Record<string, string>>;
    if (!Array.isArray(rows) || rows.length === 0) return snapshot;
    if (localStorage.getItem('tushar_agro_farm_v1_migrated') === '1') {
      return snapshot;
    }

    const farmId = snapshot.activeFarmId;
    const speciesMap: Record<string, string> = {
      ছাগল: 'goat',
      goat: 'goat',
      গরু: 'cattle',
      cattle: 'cattle',
      মহিষ: 'buffalo',
      buffalo: 'buffalo',
      ভেড়া: 'sheep',
      sheep: 'sheep',
    };
    const reserved: Record<string, number> = { ...snapshot.animalIdCounters };

    for (const r of rows) {
      if (r.type === 'পশু') {
        const spKey = (r['প্রজাতি'] || 'goat').trim().toLowerCase();
        const speciesId = speciesMap[spKey] || 'goat';
        const identity = generateNextAnimalIdentity(snapshot, speciesId, reserved);
        snapshot.animals.push({
          id: r.id || identity.id,
          uuid: crypto.randomUUID(),
          farmId,
          speciesId,
          breed: r['জাত'] || '',
          name: r['নাম'] || 'Unnamed',
          gender: (r['লিঙ্গ'] || '').includes('মাদি') || (r['লিঙ্গ'] || '').toLowerCase() === 'female' ? 'female' : 'male',
          color: r['রং'] || '',
          dob: r['জন্ম তারিখ'] || '',
          birthWeightKg: 0,
          currentWeightKg: Number(r['ওজন']) || 0,
          purchaseDate: r['ক্রয় তারিখ'] || '',
          purchasePrice: Number(r['ক্রয়মূল্য']) || 0,
          estimatedMarketValue: Number(r['বর্তমান মূল্য']) || 0,
          motherId: r['মায়ের আইডি'] || '',
          fatherId: r['বাবার আইডি'] || '',
          owner: 'Tushar',
          location: r['অবস্থান'] || '',
          status: 'active',
          notes: r['পরিচিতি'] || '',
          media: r.photo
            ? [{ id: makeId('IMG'), type: 'image', dataUrl: r.photo, addedAt: todayDhaka() }]
            : [],
          transferHistory: [],
          createdAt: todayDhaka(),
        });
      } else if (r.type === 'আয়' || r.type === 'ব্যয়') {
        snapshot.finance.push({
          id: r.id || makeId('FIN'),
          farmId,
          kind: r.type === 'আয়' ? 'income' : 'expense',
          category: r.type,
          description: r['বিবরণ'] || '',
          amount: Number(r['টাকা']) || 0,
          paidAmount: Number(r['টাকা']) || 0,
          date: r['তারিখ'] || todayDhaka(),
          party: '',
          status: 'paid',
        });
      }
    }
    snapshot.animalIdCounters = { ...snapshot.animalIdCounters, ...reserved };
    localStorage.setItem('tushar_agro_farm_v1_migrated', '1');
  } catch {
    // Non-fatal
  }
  return snapshot;
}

export function normalizeLoadedSnapshot(
  parsed: Partial<FarmStateSnapshot>,
): FarmStateSnapshot {
  const base = createInitialSnapshot();
  const loadedSpecies = parsed.speciesCatalog?.length
    ? parsed.speciesCatalog
    : base.speciesCatalog;
  const mergedSpecies = [...loadedSpecies];
  for (const defSp of base.speciesCatalog) {
    if (!mergedSpecies.some((s) => s.id === defSp.id)) {
      mergedSpecies.push(defSp);
    }
  }
  const speciesCatalog = mergedSpecies;
  const animals: AnimalRecord[] = Array.isArray(parsed.animals)
    ? parsed.animals.map((a) => ({
        ...a,
        uuid: a.uuid || crypto.randomUUID(),
        media: Array.isArray(a.media) ? a.media : [],
        transferHistory: Array.isArray(a.transferHistory) ? a.transferHistory : [],
      }))
    : [];

  const counters: Record<string, number> = { ...(parsed.animalIdCounters || {}) };
  for (const a of animals) {
    const m = /^TAF-([A-Z]{2,})-(\d+)$/.exec(a.id);
    if (m) {
      counters[m[1]] = Math.max(counters[m[1]] || 0, Number.parseInt(m[2], 10) || 0);
    }
  }

  const hasExistingData =
    animals.length > 0 || (parsed.finance?.length || 0) > 0;
  const pinConfigured = hasMasterPin();

  const farms = parsed.farms?.length
    ? parsed.farms.map((f) =>
        f.id === 'FARM-MAIN' && f.name === 'Tushar Agro Farm'
          ? { ...f, name: 'Tushar Green Agro' }
          : f,
      )
    : base.farms;

  return {
    ...base,
    ...parsed,
    animals,
    documents: Array.isArray(parsed.documents) ? parsed.documents : [],
    biosecurityLogs: Array.isArray(parsed.biosecurityLogs) ? parsed.biosecurityLogs : [],
    vaccineLots: Array.isArray(parsed.vaccineLots) ? parsed.vaccineLots : [],
    reminderStates: parsed.reminderStates && typeof parsed.reminderStates === 'object' ? parsed.reminderStates : {},
    lastRolloverDate: parsed.lastRolloverDate || base.lastRolloverDate,
    feedMixLogs: Array.isArray(parsed.feedMixLogs) ? parsed.feedMixLogs : [],
    feedRecipeVersions: Array.isArray(parsed.feedRecipeVersions) ? parsed.feedRecipeVersions : [],
    sheds: Array.isArray(parsed.sheds) ? parsed.sheds : [],
    pens: Array.isArray(parsed.pens) ? parsed.pens : [],
    penTransfers: Array.isArray(parsed.penTransfers) ? parsed.penTransfers : [],
    quarantineCases: Array.isArray(parsed.quarantineCases) ? parsed.quarantineCases : [],
    waterConfigs: Array.isArray(parsed.waterConfigs) ? parsed.waterConfigs : [],
    waterLogs: Array.isArray(parsed.waterLogs) ? parsed.waterLogs : [],
    manureRecords: Array.isArray(parsed.manureRecords) ? parsed.manureRecords : [],
    assets: Array.isArray(parsed.assets) ? parsed.assets : [],
    customers: Array.isArray(parsed.customers) ? parsed.customers : [],
    auctions: Array.isArray(parsed.auctions) ? parsed.auctions : [],
    emergencyIncidents: Array.isArray(parsed.emergencyIncidents) ? parsed.emergencyIncidents : [],
    emergencyContacts: Array.isArray(parsed.emergencyContacts) ? parsed.emergencyContacts : [],
    evacuationChecklist: Array.isArray(parsed.evacuationChecklist) ? parsed.evacuationChecklist : [],
    aiEnabled: parsed.aiEnabled ?? true,
    aiExternalConsent: parsed.aiExternalConsent ?? false,
    aiUsageStats: parsed.aiUsageStats || base.aiUsageStats,
    lastAutomationRunAt: parsed.lastAutomationRunAt || base.lastAutomationRunAt,
    failedAutomationRulesCount: parsed.failedAutomationRulesCount ?? 0,
    smartCorrections: Array.isArray(parsed.smartCorrections) ? parsed.smartCorrections : [],
    stockReservations: Array.isArray(parsed.stockReservations) ? parsed.stockReservations : [],
    predictionSamples: Array.isArray(parsed.predictionSamples) ? parsed.predictionSamples : [],
    farms,
    activeFarmId: parsed.activeFarmId || base.activeFarmId,
    speciesCatalog,
    animalIdCounters: counters,
    widgets: {
      ...base.widgets,
      ...(parsed.widgets || {}),
      cardOrder:
        Array.isArray(parsed.widgets?.cardOrder) &&
        parsed.widgets.cardOrder.length > 0
          ? parsed.widgets.cardOrder
          : [...DEFAULT_DASHBOARD_CARD_ORDER],
    },
    security: {
      ...base.security,
      ...(parsed.security || {}),
      appPinHash: '',
      editPinHash: '',
      deletePinHash: '',
      pinConfigured,
      editPinEnabled: true,
      deletePinEnabled: true,
    },
    setupCompleted: parsed.setupCompleted ?? hasExistingData,
    weatherLocation: parsed.weatherLocation || base.weatherLocation,
  };
}

export function loadFarmState(): FarmStateSnapshot {
  const base = createInitialSnapshot();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return migrateLegacyV1(base);
    }
    const parsed = JSON.parse(raw) as Partial<FarmStateSnapshot>;
    return normalizeLoadedSnapshot(parsed);
  } catch {
    return base;
  }
}

function safeStorageSet(key: string, value: string): boolean {
  try {
    localStorage.setItem(key, value);
    return true;
  } catch {
    const evictable = [
      'tushar_agro_weather_cache_v1',
      PREV_BACKUP_KEY,
      DAILY_BACKUP_KEY,
    ];
    for (const candidate of evictable) {
      if (candidate === key) continue;
      try {
        localStorage.removeItem(candidate);
        localStorage.setItem(key, value);
        return true;
      } catch {
        // Continue trying remaining non-critical keys
      }
    }
    return false;
  }
}

export function saveFarmState(state: FarmStateSnapshot): void {
  const sanitized = sanitizeSnapshotForExport(state);
  try {
    const prev = localStorage.getItem(STORAGE_KEY);
    if (prev) {
      safeStorageSet(PREV_BACKUP_KEY, prev);
    }
  } catch {
    // Ignore read failures on restricted storage
  }

  const serialized = JSON.stringify(sanitized);
  safeStorageSet(STORAGE_KEY, serialized);

  // Automatic daily snapshot backup (sanitized - zero PIN hashes)
  if (sanitized.autoBackupEnabled) {
    const today = todayDhaka();
    let shouldWriteDaily = true;
    try {
      const dailyRaw = localStorage.getItem(DAILY_BACKUP_KEY);
      if (dailyRaw) {
        const parsed = JSON.parse(dailyRaw) as { date?: string };
        if (parsed.date === today) shouldWriteDaily = false;
      }
    } catch {
      shouldWriteDaily = true;
    }
    if (shouldWriteDaily) {
      safeStorageSet(
        DAILY_BACKUP_KEY,
        JSON.stringify({ date: today, snapshot: sanitized }),
      );
    }
  }

  // Non-blocking dual persistence in IndexedDB
  void saveSnapshotToIndexedDb(sanitized);
}

let scheduledSaveTimer: ReturnType<typeof setTimeout> | null = null;
let pendingSaveSnapshot: FarmStateSnapshot | null = null;

export function scheduleSaveFarmState(
  state: FarmStateSnapshot,
  delayMs = 220,
): void {
  pendingSaveSnapshot = state;
  if (scheduledSaveTimer !== null) {
    clearTimeout(scheduledSaveTimer);
  }
  scheduledSaveTimer = setTimeout(() => {
    scheduledSaveTimer = null;
    if (pendingSaveSnapshot) {
      const target = pendingSaveSnapshot;
      pendingSaveSnapshot = null;
      saveFarmState(target);
    }
  }, delayMs);
}

export function flushScheduledFarmSave(): void {
  if (scheduledSaveTimer !== null) {
    clearTimeout(scheduledSaveTimer);
    scheduledSaveTimer = null;
  }
  if (pendingSaveSnapshot) {
    const target = pendingSaveSnapshot;
    pendingSaveSnapshot = null;
    saveFarmState(target);
  }
}

export function readPreviousSnapshot(): FarmStateSnapshot | null {
  try {
    const raw = localStorage.getItem(PREV_BACKUP_KEY);
    if (!raw) return null;
    return normalizeLoadedSnapshot(JSON.parse(raw) as Partial<FarmStateSnapshot>);
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------
// Duplicate-Guarded Finance Synchronization
// ---------------------------------------------------------------------------
export function upsertLinkedFinanceTx(
  finance: FinanceTx[],
  tx: Omit<FinanceTx, 'id'> & { id?: string },
): FinanceTx[] {
  if (tx.amount <= 0) return finance;
  if (tx.sourceModule && tx.sourceRecordId) {
    const existing = finance.find(
      (f) =>
        f.sourceModule === tx.sourceModule &&
        f.sourceRecordId === tx.sourceRecordId,
    );
    if (existing) {
      return finance.map((f) =>
        f.id === existing.id ? { ...f, ...tx, id: existing.id } : f,
      );
    }
  }
  return [...finance, { ...tx, id: tx.id || makeId('FIN') }];
}

// ---------------------------------------------------------------------------
// Idempotent Vaccination Save (Single-Deduct Inventory + Single Finance Tx)
// ---------------------------------------------------------------------------
export function applyVaccinationWithInventoryAndFinance(
  state: FarmStateSnapshot,
  record: VaccinationRecord,
): FarmStateSnapshot {
  const dedupeKey =
    record.idempotencyKey ||
    `${record.farmId}|${record.targetId}|${record.vaccineId || record.vaccineName}|${record.date}`;
  const alreadyExists = state.vaccinations.some(
    (v) =>
      v.id === record.id ||
      (v.idempotencyKey && v.idempotencyKey === dedupeKey) ||
      (!record.idempotencyKey &&
        v.farmId === record.farmId &&
        v.targetId === record.targetId &&
        v.vaccineName === record.vaccineName &&
        v.date === record.date),
  );
  if (alreadyExists) {
    return state;
  }

  const finalRecord: VaccinationRecord = { ...record, idempotencyKey: dedupeKey };
  let nextInventory = state.inventory;
  let nextStockMovements = state.stockMovements;
  const qtyUsed = Math.max(0, Number(finalRecord.qtyUsed || 0));

  if (finalRecord.inventoryId && qtyUsed > 0) {
    const invItem = state.inventory.find((i) => i.id === finalRecord.inventoryId);
    const today = todayDhaka();
    const isExpired = Boolean(invItem?.expiryDate && invItem.expiryDate < today);
    if (invItem && !isExpired) {
      nextInventory = state.inventory.map((i) =>
        i.id === invItem.id
          ? { ...i, quantity: Math.max(0, i.quantity - qtyUsed) }
          : i,
      );
      nextStockMovements = [
        {
          id: makeId('STK'),
          farmId: finalRecord.farmId,
          inventoryId: invItem.id,
          itemName: invItem.name,
          direction: 'out',
          quantity: qtyUsed,
          date: finalRecord.date || today,
          reason: `Vaccination ${finalRecord.vaccineName} -> ${finalRecord.targetId}`,
          totalCost: qtyUsed * (invItem.unitCost || 0),
        },
        ...state.stockMovements,
      ];
    }
  }

  const totalCost = Math.max(0, (finalRecord.cost || 0) + (finalRecord.serviceCost || 0));
  const nextFinance =
    totalCost > 0
      ? upsertLinkedFinanceTx(state.finance, {
          farmId: finalRecord.farmId,
          kind: 'expense',
          category: 'টিকা ও ভ্যাকসিন',
          description: `${finalRecord.vaccineName} (${finalRecord.targetId})`,
          amount: totalCost,
          paidAmount: totalCost,
          date: finalRecord.date || todayDhaka(),
          party: finalRecord.manufacturer || 'Vet / Agro',
          linkedAnimalId: finalRecord.targetType === 'animal' ? finalRecord.targetId : undefined,
          sourceModule: 'vaccination',
          sourceRecordId: finalRecord.id,
          status: 'paid',
        })
      : state.finance;

  return {
    ...state,
    vaccinations: [finalRecord, ...state.vaccinations],
    inventory: nextInventory,
    stockMovements: nextStockMovements,
    finance: nextFinance,
  };
}

// ---------------------------------------------------------------------------
// Midnight Rollover Engine (Preserves originalDueDate, Updates Missed Statuses)
// ---------------------------------------------------------------------------
export function runMidnightRollover(
  state: FarmStateSnapshot,
  todayIso: string = todayDhaka(),
): FarmStateSnapshot {
  const existingStates = state.reminderStates || {};
  const nextStates: Record<string, ReminderInboxEntry> = {};
  let changed = state.lastRolloverDate !== todayIso;

  for (const [key, entry] of Object.entries(existingStates)) {
    const originalDue = entry.originalDueDate || entry.dueDate;
    let nextStatus = entry.status;
    let nextSnooze = entry.snoozedUntilIso;

    if (entry.status === 'completed' || entry.status === 'cancelled') {
      nextStates[key] = { ...entry, originalDueDate: originalDue };
      continue;
    }

    if (entry.status === 'snoozed' && entry.snoozedUntilIso) {
      const snoozeDay = entry.snoozedUntilIso.slice(0, 10);
      if (snoozeDay <= todayIso) {
        nextSnooze = undefined;
        nextStatus = entry.dueDate < todayIso ? 'overdue' : entry.dueDate === todayIso ? 'due_today' : 'active';
        changed = true;
      }
    } else if (entry.dueDate < todayIso && entry.status !== 'overdue') {
      nextStatus = 'overdue';
      changed = true;
    } else if (entry.dueDate === todayIso && (entry.status === 'scheduled' || entry.status === 'active' || entry.status === 'pending')) {
      nextStatus = 'due_today';
      changed = true;
    }

    nextStates[key] = {
      ...entry,
      originalDueDate: originalDue,
      status: nextStatus,
      snoozedUntilIso: nextSnooze,
      updatedAt: nowDhakaIso(),
    };
  }

  // Clean expired date-based snoozedAlerts
  const nextSnoozedAlerts: Record<string, string> = {};
  for (const [k, untilDate] of Object.entries(state.snoozedAlerts || {})) {
    if (untilDate > todayIso) {
      nextSnoozedAlerts[k] = untilDate;
    } else {
      changed = true;
    }
  }

  if (!changed) return state;
  return {
    ...state,
    reminderStates: nextStates,
    snoozedAlerts: nextSnoozedAlerts,
    lastRolloverDate: todayIso,
  };
}

// ---------------------------------------------------------------------------
// Audit Log, Delete Impact Counter & Recycle Bin Helpers
// ---------------------------------------------------------------------------
export function appendAuditLog(
  state: FarmStateSnapshot,
  action: AuditLogEntry['action'],
  module: string,
  summary: string,
  meta?: {
    animalId?: string;
    animalName?: string;
    oldValue?: string;
    newValue?: string;
    pinVerified?: boolean;
  },
): AuditLogEntry[] {
  const entry: AuditLogEntry = {
    id: makeId('AUD'),
    farmId: state.activeFarmId,
    timestamp: nowDhakaIso(),
    actorRole: state.security.activeRole,
    action,
    module,
    summary,
    animalId: meta?.animalId,
    animalName: meta?.animalName,
    oldValue: meta?.oldValue,
    newValue: meta?.newValue,
    pinVerified: meta?.pinVerified,
  };
  return [entry, ...state.auditLogs].slice(0, 400);
}

export function computeDeleteImpactSummary(
  state: FarmStateSnapshot,
  collection: keyof FarmDataCollections,
  id: string,
): Array<{ labelBn: string; labelEn: string; count: number }> {
  if (collection !== 'animals') return [];
  const rows: Array<{ labelBn: string; labelEn: string; count: number }> = [
    {
      labelBn: 'স্বাস্থ্য ও চিকিৎসা রেকর্ড',
      labelEn: 'Health Records',
      count: state.health.filter((h) => h.animalId === id).length,
    },
    {
      labelBn: 'টিকার রেকর্ড',
      labelEn: 'Vaccinations',
      count: state.vaccinations.filter((v) => v.targetId === id).length,
    },
    {
      labelBn: 'ওজন ও খাদ্য লগ',
      labelEn: 'Weight & Feed Logs',
      count:
        state.weights.filter((w) => w.animalId === id).length +
        state.feedLogs.filter((f) => f.animalId === id).length,
    },
    {
      labelBn: 'প্রজনন রেকর্ড',
      labelEn: 'Breeding Records',
      count: state.breeding.filter((b) => b.damId === id || b.sireId === id).length,
    },
    {
      labelBn: 'আর্থিক লেনদেন',
      labelEn: 'Finance Transactions',
      count: state.finance.filter(
        (t) => t.linkedAnimalId === id || t.sourceRecordId === id,
      ).length,
    },
    {
      labelBn: 'ডকুমেন্ট ও রিমাইন্ডার',
      labelEn: 'Documents & Reminders',
      count:
        state.documents.filter((d) => d.animalId === id).length +
        state.reminders.filter((r) => r.animalId === id).length,
    },
  ];
  return rows.filter((r) => r.count > 0);
}

export function moveCollectionItemToTrash<K extends keyof FarmDataCollections>(
  state: FarmStateSnapshot,
  collection: K,
  id: string,
  label: string,
  auditMeta?: {
    animalId?: string;
    animalName?: string;
    oldValue?: string;
    pinVerified?: boolean;
  },
): FarmStateSnapshot {
  const list = state[collection] as Array<{ id: string }>;
  const target = list.find((item) => item.id === id);
  if (!target) return state;

  const trashEntry: TrashItem = {
    id: makeId('TRASH'),
    farmId: state.activeFarmId,
    deletedAt: nowDhakaIso(),
    collection,
    label,
    payload: target as unknown as Record<string, unknown>,
  };

  return {
    ...state,
    [collection]: list.filter((item) => item.id !== id),
    trash: [trashEntry, ...state.trash].slice(0, 200),
    auditLogs: appendAuditLog(state, 'delete', String(collection), label, {
      animalId: auditMeta?.animalId ?? (collection === 'animals' ? id : undefined),
      animalName: auditMeta?.animalName,
      oldValue: auditMeta?.oldValue || label,
      newValue: 'Moved to Recycle Bin',
      pinVerified: auditMeta?.pinVerified ?? true,
    }),
  };
}

// ---------------------------------------------------------------------------
// Independent Farm Copy (with relational ID remapping) & Template Engine
// ---------------------------------------------------------------------------
export function createIndependentFarmCopy(
  state: FarmStateSnapshot,
  sourceFarmId: string,
  newFarmName: string,
  options: {
    settingsOnly: boolean;
    includeAnimals: boolean;
    includeHealthAndBreeding: boolean;
    includeFeedAndFodder: boolean;
    includeFinance: boolean;
  },
): { nextState: FarmStateSnapshot; newFarm: FarmProfile } {
  const srcFarm = state.farms.find((f) => f.id === sourceFarmId);
  const newFarmId = makeId('FARM');
  const newFarm: FarmProfile = {
    id: newFarmId,
    name: newFarmName.trim() || `${srcFarm?.name || 'Farm'} (Copy)`,
    address: srcFarm?.address || '',
    ownerName: srcFarm?.ownerName || '',
    logoDataUrl: srcFarm?.logoDataUrl,
    createdAt: todayDhaka(),
    isCopyOf: sourceFarmId,
    copyMode: 'independent',
  };

  if (options.settingsOnly) {
    return {
      newFarm,
      nextState: {
        ...state,
        farms: [...state.farms, newFarm],
        feedFormulas: [
          ...state.feedFormulas,
          ...state.feedFormulas
            .filter((f) => f.farmId === sourceFarmId)
            .map((f) => ({ ...f, id: makeId('FF'), farmId: newFarmId })),
        ],
        auditLogs: appendAuditLog(
          state,
          'create',
          'farm_copy',
          `Settings-only copy: ${newFarm.name}`,
        ),
      },
    };
  }

  // Generate fresh sequential permanent Animal IDs & UUIDs in the copy while remapping relations
  const animalIdMap = new Map<string, { id: string; uuid: string }>();
  const reservedCounters: Record<string, number> = {
    ...(state.animalIdCounters || {}),
  };
  const srcAnimals = state.animals.filter((a) => a.farmId === sourceFarmId);
  if (options.includeAnimals) {
    for (const a of srcAnimals) {
      const identity = generateNextAnimalIdentity(
        state,
        a.speciesId,
        reservedCounters,
      );
      animalIdMap.set(a.id, { id: identity.id, uuid: identity.uuid });
    }
  }

  const remapAnimalId = (oldId: string) => animalIdMap.get(oldId)?.id || oldId;

  const copiedAnimals: AnimalRecord[] = options.includeAnimals
    ? srcAnimals.map((a) => {
        const mapped = animalIdMap.get(a.id)!;
        return {
          ...a,
          id: mapped.id,
          uuid: mapped.uuid,
          farmId: newFarmId,
          motherId: a.motherId ? remapAnimalId(a.motherId) : '',
          fatherId: a.fatherId ? remapAnimalId(a.fatherId) : '',
        };
      })
    : [];

  const copiedHealth = options.includeHealthAndBreeding
    ? state.health
        .filter((h) => h.farmId === sourceFarmId)
        .map((h) => ({
          ...h,
          id: makeId('HLT'),
          farmId: newFarmId,
          animalId: remapAnimalId(h.animalId),
        }))
    : [];

  const copiedVaccines = options.includeHealthAndBreeding
    ? state.vaccinations
        .filter((v) => v.farmId === sourceFarmId)
        .map((v) => ({
          ...v,
          id: makeId('VAC'),
          farmId: newFarmId,
          targetId:
            v.targetType === 'animal' ? remapAnimalId(v.targetId) : v.targetId,
        }))
    : [];

  const copiedDeworming = options.includeHealthAndBreeding
    ? state.deworming
        .filter((d) => d.farmId === sourceFarmId)
        .map((d) => ({
          ...d,
          id: makeId('DWR'),
          farmId: newFarmId,
          animalId: remapAnimalId(d.animalId),
        }))
    : [];

  const copiedBreeding = options.includeHealthAndBreeding
    ? state.breeding
        .filter((b) => b.farmId === sourceFarmId)
        .map((b) => ({
          ...b,
          id: makeId('BRD'),
          farmId: newFarmId,
          damId: remapAnimalId(b.damId),
          sireId: remapAnimalId(b.sireId),
          offspringIds: b.offspringIds.map(remapAnimalId),
        }))
    : [];

  const copiedWeights = options.includeAnimals
    ? state.weights
        .filter((w) => w.farmId === sourceFarmId)
        .map((w) => ({
          ...w,
          id: makeId('WGT'),
          farmId: newFarmId,
          animalId: remapAnimalId(w.animalId),
        }))
    : [];

  const copiedDocuments = options.includeAnimals
    ? state.documents
        .filter((d) => d.farmId === sourceFarmId)
        .map((d) => ({
          ...d,
          id: makeId('DOC'),
          farmId: newFarmId,
          animalId: remapAnimalId(d.animalId),
        }))
    : [];

  const copiedFeedFormulas = options.includeFeedAndFodder
    ? state.feedFormulas
        .filter((f) => f.farmId === sourceFarmId)
        .map((f) => ({ ...f, id: makeId('FF'), farmId: newFarmId }))
    : [];

  const copiedFeedLogs = options.includeFeedAndFodder
    ? state.feedLogs
        .filter((f) => f.farmId === sourceFarmId)
        .map((f) => ({
          ...f,
          id: makeId('FL'),
          farmId: newFarmId,
          animalId: f.animalId === 'ALL' ? 'ALL' : remapAnimalId(f.animalId),
        }))
    : [];

  const copiedFinance = options.includeFinance
    ? state.finance
        .filter((f) => f.farmId === sourceFarmId)
        .map((f) => ({
          ...f,
          id: makeId('FIN'),
          farmId: newFarmId,
          linkedAnimalId: f.linkedAnimalId
            ? remapAnimalId(f.linkedAnimalId)
            : undefined,
        }))
    : [];

  return {
    newFarm,
    nextState: {
      ...state,
      animalIdCounters: reservedCounters,
      farms: [...state.farms, newFarm],
      animals: [...state.animals, ...copiedAnimals],
      health: [...state.health, ...copiedHealth],
      vaccinations: [...state.vaccinations, ...copiedVaccines],
      deworming: [...state.deworming, ...copiedDeworming],
      breeding: [...state.breeding, ...copiedBreeding],
      weights: [...state.weights, ...copiedWeights],
      documents: [...state.documents, ...copiedDocuments],
      feedFormulas: [...state.feedFormulas, ...copiedFeedFormulas],
      feedLogs: [...state.feedLogs, ...copiedFeedLogs],
      finance: [...state.finance, ...copiedFinance],
      auditLogs: appendAuditLog(
        state,
        'create',
        'farm_copy',
        `Independent copy created: ${newFarm.name} (${copiedAnimals.length} animals with fresh permanent IDs & UUIDs)`,
      ),
    },
  };
}

export function createOffspringProfilesFromBreeding(
  state: FarmStateSnapshot,
  breedingId: string,
  babies: Array<{
    name?: string;
    gender: 'male' | 'female';
    birthWeightKg?: number;
    breed?: string;
    color?: string;
    notes?: string;
  }>,
): { nextState: FarmStateSnapshot; createdAnimals: AnimalRecord[] } {
  const rec = state.breeding.find((b) => b.id === breedingId);
  if (!rec || babies.length === 0) {
    return { nextState: state, createdAnimals: [] };
  }
  const dam = state.animals.find((a) => a.id === rec.damId);
  const reserved: Record<string, number> = { ...(state.animalIdCounters || {}) };
  const dob = rec.birthDate || todayDhaka();
  const createdAnimals: AnimalRecord[] = [];

  for (let i = 0; i < babies.length; i += 1) {
    const baby = babies[i];
    const identity = generateNextAnimalIdentity(state, rec.speciesId, reserved);
    const defaultName = `${dam?.name || rec.damId} Baby ${i + 1}`;
    createdAnimals.push({
      id: identity.id,
      uuid: identity.uuid,
      farmId: rec.farmId,
      speciesId: rec.speciesId,
      breed: baby.breed || dam?.breed || '',
      name: baby.name?.trim() || defaultName,
      gender: baby.gender,
      color: baby.color || dam?.color || '',
      dob,
      birthWeightKg: baby.birthWeightKg ?? rec.offspringBirthWeightKg ?? 0,
      currentWeightKg: baby.birthWeightKg ?? rec.offspringBirthWeightKg ?? 0,
      purchaseDate: '',
      purchasePrice: 0,
      estimatedMarketValue: 0,
      motherId: rec.damId,
      fatherId: rec.sireId,
      owner: dam?.owner || state.farms.find((f) => f.id === rec.farmId)?.ownerName || 'Tushar',
      location: dam?.location || 'Shed A',
      status: 'active',
      notes: baby.notes || `Born from breeding ${rec.id}`,
      media: [],
      transferHistory: [],
      createdAt: todayDhaka(),
    });
  }

  const createdIds = createdAnimals.map((a) => a.id);
  const nextBreeding = state.breeding.map((b) =>
    b.id === rec.id
      ? {
          ...b,
          outcome: 'success' as const,
          isPregnant: false,
          birthDate: dob,
          offspringCount: Math.max(b.offspringCount, (b.offspringIds?.length || 0) + createdIds.length),
          offspringIds: Array.from(new Set([...(b.offspringIds || []), ...createdIds])),
        }
      : b,
  );

  const nextAnimals = state.animals.map((a) =>
    a.id === rec.damId && a.status === 'pregnant'
      ? { ...a, status: 'active' as const }
      : a,
  );

  return {
    createdAnimals,
    nextState: {
      ...state,
      animalIdCounters: reserved,
      animals: [...nextAnimals, ...createdAnimals],
      breeding: nextBreeding,
      auditLogs: appendAuditLog(
        state,
        'create',
        'breeding_offspring',
        `Created ${createdAnimals.length} offspring profile(s): ${createdIds.join(', ')}`,
        { animalId: createdIds[0] },
      ),
    },
  };
}

// ---------------------------------------------------------------------------
// Smart Notification Aggregator (All 17 Alert Categories)
// ---------------------------------------------------------------------------
export interface GeneratedAlert {
  key: string;
  category: string;
  titleBn: string;
  titleEn: string;
  detailBn: string;
  detailEn: string;
  dueDate: string;
  severity: 'info' | 'warning' | 'urgent';
}

export function generateFarmAlerts(
  state: FarmStateSnapshot,
  farmId: string,
  todayOverride?: string,
): GeneratedAlert[] {
  const today = todayOverride || todayDhaka();
  const soon = addDays(today, 7);
  const vacSoon = addDays(today, 30);
  const alerts: GeneratedAlert[] = [];
  const animalNames = new Map<string, string>(
    state.animals.filter((a) => a.farmId === farmId).map((a) => [a.id, a.name?.trim() || a.id]),
  );
  const labelAnimal = (id: string) => {
    const nm = animalNames.get(id);
    return nm && nm !== id ? `${nm} (${id})` : id;
  };

  const pushIfNotSnoozed = (alert: GeneratedAlert) => {
    const snoozeUntil = state.snoozedAlerts[alert.key];
    if (snoozeUntil && snoozeUntil > today) return;
    alerts.push(alert);
  };

  // 1a. Automatic Age-Based, Purchased & Seasonal Vaccination Schedules (30-day daily lookahead)
  const autoItems = generateAutoVaccineSchedule(state, farmId, { todayIso: today, leadDays: 30 });
  const autoGroups = groupAutoVaccineItems(autoItems).filter(
    (g) => g.activeItems.length > 0 && (g.inNotifyWindow || g.isOverdue),
  );
  const coveredAutoTargets = new Set<string>();
  for (const g of autoGroups) {
    const names = g.activeItems.map((it) => it.animalName).join(', ');
    for (const it of g.activeItems) {
      coveredAutoTargets.add(`${it.animalId}|${it.dueDate}`);
    }
    const dueLabelBn = formatDateLocalized(g.dueDate, 'bn');
    const dueLabelEn = formatDateLocalized(g.dueDate, 'en');
    pushIfNotSnoozed({
      key: `auto-${g.groupKey}`,
      category: 'vaccination_auto',
      titleBn: g.titleBn,
      titleEn: g.titleEn,
      detailBn: `পশু (${g.activeItems.length}টি): ${names} | তারিখ: ${dueLabelBn}`,
      detailEn: `Animals (${g.activeItems.length}): ${names} | Due: ${dueLabelEn}`,
      dueDate: g.dueDate,
      severity: g.dueDate <= today ? 'urgent' : g.dueDate <= soon ? 'warning' : 'info',
    });
  }

  // 1b. Manual Vaccinations not already represented in auto schedule
  for (const v of state.vaccinations.filter((x) => x.farmId === farmId)) {
    if (v.nextDueDate && v.nextDueDate <= vacSoon) {
      if (coveredAutoTargets.has(`${v.targetId}|${v.nextDueDate}`)) continue;
      pushIfNotSnoozed({
        key: `vac-${v.id}`,
        category: 'vaccination',
        titleBn: `টিকার রিমাইন্ডার: ${v.vaccineName}`,
        titleEn: `Vaccine Due: ${v.vaccineName}`,
        detailBn: `পশু: ${labelAnimal(v.targetId)} | তারিখ: ${formatDateLocalized(v.nextDueDate, 'bn')}`,
        detailEn: `Target: ${labelAnimal(v.targetId)} | Date: ${formatDateLocalized(v.nextDueDate, 'en')}`,
        dueDate: v.nextDueDate,
        severity: v.nextDueDate <= today ? 'urgent' : v.nextDueDate <= soon ? 'warning' : 'info',
      });
    }
  }

  // 2. Deworming
  for (const d of state.deworming.filter((x) => x.farmId === farmId)) {
    if (d.nextDueDate && d.nextDueDate <= soon) {
      pushIfNotSnoozed({
        key: `dew-${d.id}`,
        category: 'deworming',
        titleBn: `কৃমিনাশক রিমাইন্ডার: ${d.medicineName}`,
        titleEn: `Deworming Due: ${d.medicineName}`,
        detailBn: `পশু: ${d.animalId} | তারিখ: ${d.nextDueDate}`,
        detailEn: `Animal: ${d.animalId} | Date: ${d.nextDueDate}`,
        dueDate: d.nextDueDate,
        severity: d.nextDueDate <= today ? 'urgent' : 'warning',
      });
    }
  }

  // 3. Health Follow-up & Medicine & Emergency
  for (const h of state.health.filter((x) => x.farmId === farmId)) {
    if (!h.recoveryDate && h.isEmergency) {
      pushIfNotSnoozed({
        key: `hlt-emg-${h.id}`,
        category: 'health_emergency',
        titleBn: `জরুরি স্বাস্থ্য সতর্কতা: ${h.animalId}`,
        titleEn: `Emergency Health Alert: ${h.animalId}`,
        detailBn: `রোগ: ${h.diseaseName} | ওষুধ: ${h.medicineName}`,
        detailEn: `Disease: ${h.diseaseName} | Med: ${h.medicineName}`,
        dueDate: h.startDate,
        severity: 'urgent',
      });
    }
    if (!h.recoveryDate && h.followUpDate && h.followUpDate <= soon) {
      pushIfNotSnoozed({
        key: `hlt-fu-${h.id}`,
        category: 'medicine',
        titleBn: `চিকিৎসা ফলো-আপ ও ওষুধ: ${h.animalId}`,
        titleEn: `Treatment Follow-up: ${h.animalId}`,
        detailBn: `ওষুধ: ${h.medicineName} (${h.schedule || h.dose}) | ${h.followUpDate}`,
        detailEn: `Med: ${h.medicineName} | ${h.followUpDate}`,
        dueDate: h.followUpDate,
        severity: h.followUpDate <= today ? 'urgent' : 'warning',
      });
    }
  }

  // 4. Breeding & Delivery
  for (const b of state.breeding.filter((x) => x.farmId === farmId)) {
    if (b.nextHeatDate && b.nextHeatDate <= soon && !b.isPregnant) {
      pushIfNotSnoozed({
        key: `heat-${b.id}`,
        category: 'breeding',
        titleBn: `প্রজনন/হিট সাইকেল রিমাইন্ডার: ${b.damId}`,
        titleEn: `Breeding / Heat Reminder: ${b.damId}`,
        detailBn: `সম্ভাব্য তারিখ: ${b.nextHeatDate}`,
        detailEn: `Expected: ${b.nextHeatDate}`,
        dueDate: b.nextHeatDate,
        severity: 'info',
      });
    }
    if (b.isPregnant && b.outcome === 'ongoing' && b.expectedDeliveryDate <= soon) {
      pushIfNotSnoozed({
        key: `del-${b.id}`,
        category: 'delivery',
        titleBn: `সম্ভাব্য প্রসবের রিমাইন্ডার: ${b.damId}`,
        titleEn: `Expected Delivery: ${b.damId}`,
        detailBn: `সম্ভাব্য তারিখ: ${b.expectedDeliveryDate}`,
        detailEn: `Due: ${b.expectedDeliveryDate}`,
        dueDate: b.expectedDeliveryDate,
        severity: b.expectedDeliveryDate <= today ? 'urgent' : 'warning',
      });
    }
  }

  // 5. Inventory: Low Stock, Medicine Expiry, Equipment Service
  for (const inv of state.inventory.filter((x) => x.farmId === farmId)) {
    if (inv.quantity <= inv.minAlertQty) {
      pushIfNotSnoozed({
        key: `stk-${inv.id}`,
        category: 'stock',
        titleBn: `স্টক কম সতর্কতা: ${inv.name}`,
        titleEn: `Low Stock Alert: ${inv.name}`,
        detailBn: `অবশিষ্ট: ${inv.quantity} ${inv.unit}`,
        detailEn: `Remaining: ${inv.quantity} ${inv.unit}`,
        dueDate: today,
        severity: inv.quantity <= 0 ? 'urgent' : 'warning',
      });
    }
    if (inv.expiryDate && inv.expiryDate <= soon) {
      pushIfNotSnoozed({
        key: `exp-${inv.id}`,
        category: 'expiry',
        titleBn: `মেয়াদ সতর্কতা: ${inv.name}`,
        titleEn: `Expiry Alert: ${inv.name}`,
        detailBn: `মেয়াদ শেষ: ${inv.expiryDate}`,
        detailEn: `Expires: ${inv.expiryDate}`,
        dueDate: inv.expiryDate,
        severity: inv.expiryDate <= today ? 'urgent' : 'warning',
      });
    }
    if (inv.serviceDate && inv.serviceDate <= soon) {
      pushIfNotSnoozed({
        key: `srv-${inv.id}`,
        category: 'service',
        titleBn: `যন্ত্রপাতি সার্ভিস রিমাইন্ডার: ${inv.name}`,
        titleEn: `Equipment Service Due: ${inv.name}`,
        detailBn: `তারিখ: ${inv.serviceDate}`,
        detailEn: `Date: ${inv.serviceDate}`,
        dueDate: inv.serviceDate,
        severity: 'info',
      });
    }
  }

  // 6. Fodder Harvest & Irrigation/Fertilizer
  for (const p of state.fodderPlots.filter((x) => x.farmId === farmId)) {
    if (p.nextHarvestDate && p.nextHarvestDate <= soon) {
      pushIfNotSnoozed({
        key: `fod-${p.id}`,
        category: 'fodder',
        titleBn: `ঘাস কাটার রিমাইন্ডার: ${p.plotName}`,
        titleEn: `Fodder Harvest Due: ${p.plotName}`,
        detailBn: `জাত: ${p.grassVariety} | তারিখ: ${p.nextHarvestDate}`,
        detailEn: `Variety: ${p.grassVariety} | Date: ${p.nextHarvestDate}`,
        dueDate: p.nextHarvestDate,
        severity: 'info',
      });
    }
  }
  for (const op of state.fodderOperations.filter((x) => x.farmId === farmId)) {
    if (
      (op.type === 'irrigation' || op.type === 'fertilizer') &&
      op.nextDueDate &&
      op.nextDueDate <= soon
    ) {
      pushIfNotSnoozed({
        key: `fop-${op.id}`,
        category: 'fodder_care',
        titleBn:
          op.type === 'irrigation' ? 'সেচ রিমাইন্ডার' : 'সার প্রয়োগ রিমাইন্ডার',
        titleEn:
          op.type === 'irrigation' ? 'Irrigation Due' : 'Fertilizer Due',
        detailBn: `${op.details} | তারিখ: ${op.nextDueDate}`,
        detailEn: `${op.details} | Date: ${op.nextDueDate}`,
        dueDate: op.nextDueDate,
        severity: 'info',
      });
    }
  }

  // 7. Incubator Hatching
  for (const inc of state.incubatorBatches.filter((x) => x.farmId === farmId)) {
    if (inc.status === 'incubating' && inc.expectedHatchDate <= soon) {
      pushIfNotSnoozed({
        key: `inc-${inc.id}`,
        category: 'hatching',
        titleBn: `ডিম ফোটার রিমাইন্ডার: ${inc.batchName}`,
        titleEn: `Hatching Due: ${inc.batchName}`,
        detailBn: `ডিম: ${inc.eggCount} | সম্ভাব্য তারিখ: ${inc.expectedHatchDate}`,
        detailEn: `Eggs: ${inc.eggCount} | Expected: ${inc.expectedHatchDate}`,
        dueDate: inc.expectedHatchDate,
        severity: 'warning',
      });
    }
  }

  // 8. Loans & Bills & Salary
  for (const tx of state.finance.filter((x) => x.farmId === farmId)) {
    if (
      tx.status !== 'paid' &&
      tx.dueDate &&
      tx.dueDate <= soon
    ) {
      pushIfNotSnoozed({
        key: `fin-${tx.id}`,
        category: tx.kind === 'loan' ? 'loan' : 'bill',
        titleBn:
          tx.kind === 'loan'
            ? `ঋণ পরিশোধের রিমাইন্ডার: ${tx.party}`
            : `বিল/বকেয়া রিমাইন্ডার: ${tx.description}`,
        titleEn:
          tx.kind === 'loan'
            ? `Loan Repayment Due: ${tx.party}`
            : `Bill Due: ${tx.description}`,
        detailBn: `বকেয়া: ৳${Math.max(0, tx.amount - tx.paidAmount)} | ${tx.dueDate}`,
        detailEn: `Due: ৳${Math.max(0, tx.amount - tx.paidAmount)} | ${tx.dueDate}`,
        dueDate: tx.dueDate,
        severity: tx.dueDate <= today ? 'urgent' : 'warning',
      });
    }
  }

  // 9. Worker Tasks & Weight Reminders & Custom Reminders
  for (const t of state.tasks.filter((x) => x.farmId === farmId)) {
    if (t.status === 'pending' && t.dueDate <= soon) {
      pushIfNotSnoozed({
        key: `tsk-${t.id}`,
        category: 'task',
        titleBn: `কর্মচারীর কাজ: ${t.title}`,
        titleEn: `Worker Task: ${t.title}`,
        detailBn: `সময়সীমা: ${t.dueDate}`,
        detailEn: `Due: ${t.dueDate}`,
        dueDate: t.dueDate,
        severity: t.priority === 'high' ? 'urgent' : 'info',
      });
    }
  }
  for (const r of state.reminders.filter((x) => x.farmId === farmId)) {
    if (!r.done && r.dueDate <= soon) {
      pushIfNotSnoozed({
        key: `rem-${r.id}`,
        category: r.category || 'custom',
        titleBn: r.title,
        titleEn: r.title,
        detailBn: `${r.notes} | ${r.dueDate}`,
        detailEn: `${r.notes} | ${r.dueDate}`,
        dueDate: r.dueDate,
        severity: r.dueDate <= today ? 'urgent' : 'info',
      });
    }
  }

  return alerts.sort((a, b) => a.dueDate.localeCompare(b.dueDate));
}

// ---------------------------------------------------------------------------
// Export Helpers (CSV, XLSX, PDF, JSON)
// ---------------------------------------------------------------------------
function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function csvSafeCell(val: unknown): string {
  const str = String(val ?? '');
  const guarded = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${guarded.replace(/"/g, '""')}"`;
}

export function exportRowsToCsv(
  rows: Array<Record<string, unknown>>,
  filename: string,
): void {
  const keys = Array.from(
    new Set(rows.flatMap((r) => Object.keys(r)).filter((k) => k !== 'media')),
  );
  const header = keys.map(csvSafeCell).join(',');
  const lines = rows.map((r) => keys.map((k) => csvSafeCell(r[k])).join(','));
  const content = `\uFEFF${[header, ...lines].join('\n')}`;
  downloadBlob(new Blob([content], { type: 'text/csv;charset=utf-8' }), filename);
}

function xmlEscape(s: string): string {
  return s
    .replace(/[^\n\r\t\x20-\uFFFF]/g, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export async function exportWorkbookXlsx(
  sheets: Array<{ name: string; rows: Array<Record<string, unknown>> }>,
  filename: string,
): Promise<void> {
  try {
    const { default: JSZip } = await import('jszip');
  const zip = new JSZip();
  const safeSheets = sheets.filter((s) => s.rows.length > 0);
  const activeSheets =
    safeSheets.length > 0 ? safeSheets : [{ name: 'Summary', rows: [{ status: 'No data' }] }];

  zip.file(
    '[Content_Types].xml',
    `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>${activeSheets
      .map(
        (_, i) =>
          `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`,
      )
      .join('')}</Types>`,
  );
  zip.file(
    '_rels/.rels',
    '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>',
  );
  zip.file(
    'xl/workbook.xml',
    `<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${activeSheets
      .map(
        (s, i) =>
          `<sheet name="${xmlEscape(s.name.slice(0, 30))}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`,
      )
      .join('')}</sheets></workbook>`,
  );
  zip.file(
    'xl/_rels/workbook.xml.rels',
    `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${activeSheets
      .map(
        (_, i) =>
          `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`,
      )
      .join('')}</Relationships>`,
  );

  activeSheets.forEach((sheet, i) => {
    const keys = Array.from(
      new Set(
        sheet.rows.flatMap((r) => Object.keys(r)).filter((k) => k !== 'media'),
      ),
    );
    const matrix = [
      keys,
      ...sheet.rows.map((r) =>
        keys.map((k) =>
          typeof r[k] === 'object' ? JSON.stringify(r[k]) : String(r[k] ?? ''),
        ),
      ),
    ];
    const rowsXml = matrix
      .map(
        (row) =>
          `<row>${row
            .map(
              (v) =>
                `<c t="inlineStr"><is><t xml:space="preserve">${xmlEscape(
                  v,
                )}</t></is></c>`,
            )
            .join('')}</row>`,
      )
      .join('');
    zip.file(
      `xl/worksheets/sheet${i + 1}.xml`,
      `<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>${rowsXml}</sheetData></worksheet>`,
    );
  });

    const blob = await zip.generateAsync({
      type: 'blob',
      mimeType:
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });
    downloadBlob(blob, filename);
  } catch (err) {
    console.error('XLSX export failed:', err);
  }
}

export async function exportLinesToPdf(
  title: string,
  lines: string[],
  filename: string,
  logoDataUrl?: string,
): Promise<void> {
  try {
    const { jsPDF } = await import('jspdf');
    const doc = new jsPDF({ unit: 'pt', format: 'a4' });

    // Render Unicode Bengali cleanly via offscreen Canvas pages so Bengali glyphs never break
    if (typeof document !== 'undefined') {
      const pageW = 1240;
      const pageH = 1754;
      const marginX = 72;
      const maxTextW = pageW - marginX * 2;
      const lineHeight = 38;

      const wrapText = (ctx: CanvasRenderingContext2D, text: string, maxW: number): string[] => {
        if (!text) return [''];
        const words = text.split(' ');
        const out: string[] = [];
        let current = '';
        for (const w of words) {
          const test = current ? `${current} ${w}` : w;
          if (ctx.measureText(test).width > maxW && current) {
            out.push(current);
            current = w;
          } else {
            current = test;
          }
        }
        if (current) out.push(current);
        return out.length ? out : [text];
      };

      const renderCanvas = document.createElement('canvas');
      renderCanvas.width = pageW;
      renderCanvas.height = pageH;
      const mCtx = renderCanvas.getContext('2d');

      if (mCtx) {
        mCtx.font = '24px "Hind Siliguri", "Noto Sans Bengali", "Plus Jakarta Sans", sans-serif';
        const wrappedLines: string[] = [];
        for (const line of lines) {
          const split = wrapText(mCtx, line, maxTextW);
          wrappedLines.push(...split);
        }

        let logoImg: HTMLImageElement | null = null;
        if (logoDataUrl && logoDataUrl.startsWith('data:image/')) {
          logoImg = await new Promise<HTMLImageElement | null>((resolve) => {
            const img = new Image();
            img.onload = () => resolve(img);
            img.onerror = () => resolve(null);
            img.src = logoDataUrl;
          });
        }

        const headerHeight = 148;
        const footerHeight = 72;
        const linesPerFirstPage = Math.floor((pageH - headerHeight - footerHeight - 60) / lineHeight);
        const linesPerNextPage = Math.floor((pageH - 110 - footerHeight) / lineHeight);

        const pages: string[][] = [];
        if (wrappedLines.length === 0) {
          pages.push([]);
        } else {
          pages.push(wrappedLines.slice(0, linesPerFirstPage));
          let idx = linesPerFirstPage;
          while (idx < wrappedLines.length) {
            pages.push(wrappedLines.slice(idx, idx + linesPerNextPage));
            idx += linesPerNextPage;
          }
        }

        pages.forEach((pageLines, pageIndex) => {
          if (pageIndex > 0) doc.addPage();
          const canvas = document.createElement('canvas');
          canvas.width = pageW;
          canvas.height = pageH;
          const ctx = canvas.getContext('2d')!;
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(0, 0, pageW, pageH);

          let y = 84;
          if (pageIndex === 0) {
            ctx.fillStyle = '#075E45';
            ctx.fillRect(0, 0, pageW, headerHeight);
            if (logoImg) {
              ctx.drawImage(logoImg, marginX, 28, 92, 92);
            }
            const textStartX = logoImg ? marginX + 114 : marginX;
            ctx.fillStyle = '#D1FAE5';
            ctx.font = '600 20px "Hind Siliguri", "Noto Sans Bengali", "Plus Jakarta Sans", sans-serif';
            ctx.fillText('Tushar Green Agro · Official Farm Report', textStartX, 58);
            ctx.fillStyle = '#FFFFFF';
            ctx.font = '700 32px "Hind Siliguri", "Noto Sans Bengali", "Plus Jakarta Sans", sans-serif';
            ctx.fillText(title, textStartX, 106, pageW - textStartX - marginX);
            y = headerHeight + 58;
          } else {
            ctx.fillStyle = '#075E45';
            ctx.font = '600 20px "Hind Siliguri", "Noto Sans Bengali", "Plus Jakarta Sans", sans-serif';
            ctx.fillText(`Tushar Green Agro — ${title}`, marginX, 64);
            ctx.strokeStyle = '#CFE0DA';
            ctx.beginPath();
            ctx.moveTo(marginX, 82);
            ctx.lineTo(pageW - marginX, 82);
            ctx.stroke();
            y = 122;
          }

          ctx.fillStyle = '#0F241D';
          ctx.font = '400 24px "Hind Siliguri", "Noto Sans Bengali", "Plus Jakarta Sans", sans-serif';
          for (const pl of pageLines) {
            if (pl.startsWith('---') || pl.startsWith('===')) {
              ctx.fillStyle = '#075E45';
              ctx.font = '700 25px "Hind Siliguri", "Noto Sans Bengali", "Plus Jakarta Sans", sans-serif';
              ctx.fillText(pl.replace(/^[-=]+\s*|\s*[-=]+$/g, ''), marginX, y);
              ctx.fillStyle = '#0F241D';
              ctx.font = '400 24px "Hind Siliguri", "Noto Sans Bengali", "Plus Jakarta Sans", sans-serif';
            } else {
              ctx.fillText(pl, marginX, y);
            }
            y += lineHeight;
          }

          ctx.fillStyle = '#526861';
          ctx.font = '400 18px "Hind Siliguri", "Noto Sans Bengali", "Plus Jakarta Sans", sans-serif';
          ctx.fillText(
            `Tushar Green Agro | ${formatDateLocalized(todayDhaka(), 'bn')} | পৃষ্ঠা ${pageIndex + 1}/${pages.length}`,
            marginX,
            pageH - 36,
          );

          const imgData = canvas.toDataURL('image/png');
          doc.addImage(imgData, 'PNG', 0, 0, 595.28, 841.89);
        });

        doc.save(filename);
        return;
      }
    }

    // Fallback when headless / no DOM canvas
    doc.setFontSize(14);
    doc.text(`Tushar Green Agro - ${title}`, 36, 44);
    doc.setFontSize(10);
    let y = 72;
    for (const line of lines) {
      if (y > 790) {
        doc.addPage();
        y = 44;
      }
      const wrapped = doc.splitTextToSize(line, 520) as string[];
      for (const w of wrapped) {
        if (y > 790) {
          doc.addPage();
          y = 44;
        }
        doc.text(w, 36, y);
        y += 16;
      }
    }
    doc.save(filename);
  } catch (err) {
    console.error('PDF export failed:', err);
  }
}

export function exportJsonFile(data: unknown, filename: string): void {
  const blob = new Blob([JSON.stringify(data, null, 2)], {
    type: 'application/json;charset=utf-8',
  });
  downloadBlob(blob, filename);
}

// ---------------------------------------------------------------------------
// ZIP Backup with SHA-256 Checksum & Optional AES-GCM Encryption
// ---------------------------------------------------------------------------
async function sha256HexFromString(text: string): Promise<string> {
  const data = new TextEncoder().encode(text);
  const hash = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(hash))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

async function deriveAesKeyFromPassphrase(passphrase: string, salt: Uint8Array): Promise<CryptoKey> {
  const baseKey = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(passphrase),
    'PBKDF2',
    false,
    ['deriveKey'],
  );
  const saltBuf = new Uint8Array(salt).buffer;
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt: saltBuf, iterations: 120_000, hash: 'SHA-256' },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
}

function bytesToBase64(bytes: Uint8Array): string {
  let bin = '';
  for (let i = 0; i < bytes.length; i += 1) {
    bin += String.fromCharCode(bytes[i]);
  }
  return btoa(bin);
}

function base64ToBytes(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) {
    out[i] = bin.charCodeAt(i);
  }
  return out;
}

export async function exportEncryptedZipBackup(
  state: FarmStateSnapshot,
  passphrase?: string,
  filename?: string,
): Promise<{ ok: boolean; sha256: string; encrypted: boolean; blob: Blob }> {
  const { default: JSZip } = await import('jszip');
  const sanitized = sanitizeSnapshotForExport(state);
  const jsonPayload = JSON.stringify(sanitized, null, 2);
  const sha256 = await sha256HexFromString(jsonPayload);
  const zip = new JSZip();
  const useEncryption = Boolean(passphrase && passphrase.trim().length > 0);

  zip.file(
    'manifest.json',
    JSON.stringify(
      {
        app: 'Tushar Green Agro',
        version: '2.1',
        createdAt: nowDhakaIso(),
        sha256,
        encrypted: useEncryption,
        animalCount: sanitized.animals.length,
      },
      null,
      2,
    ),
  );

  if (useEncryption && passphrase) {
    const salt = new Uint8Array(16);
    const iv = new Uint8Array(12);
    crypto.getRandomValues(salt);
    crypto.getRandomValues(iv);
    const key = await deriveAesKeyFromPassphrase(passphrase.trim(), salt);
    const encryptedBuf = await crypto.subtle.encrypt(
      { name: 'AES-GCM', iv },
      key,
      new TextEncoder().encode(jsonPayload),
    );
    zip.file(
      'farm-backup.enc.json',
      JSON.stringify({
        alg: 'AES-256-GCM-PBKDF2',
        salt: bytesToBase64(salt),
        iv: bytesToBase64(iv),
        ciphertext: bytesToBase64(new Uint8Array(encryptedBuf)),
      }),
    );
  } else {
    zip.file('farm-backup.json', jsonPayload);
  }

  const blob = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE' });
  if (typeof document !== 'undefined') {
    downloadBlob(
      blob,
      filename || `Tushar-Green-Agro-Backup-${todayDhaka()}${useEncryption ? '-encrypted' : ''}.zip`,
    );
  }
  return { ok: true, sha256, encrypted: useEncryption, blob };
}

export async function importZipBackup(
  fileBuffer: ArrayBuffer,
  passphrase?: string,
): Promise<{
  ok: boolean;
  snapshot?: FarmStateSnapshot;
  sha256?: string;
  needsPassphrase?: boolean;
  error?: string;
}> {
  try {
    const { default: JSZip } = await import('jszip');
    const zip = await JSZip.loadAsync(fileBuffer);
    const manifestFile = zip.file('manifest.json');
    if (!manifestFile) {
      return { ok: false, error: 'ZIP ফাইলে manifest.json পাওয়া যায়নি।' };
    }
    const manifest = JSON.parse(await manifestFile.async('string')) as {
      sha256?: string;
      encrypted?: boolean;
    };

    let jsonText = '';
    if (manifest.encrypted) {
      const encFile = zip.file('farm-backup.enc.json');
      if (!encFile) return { ok: false, error: 'এনক্রিপ্টেড ব্যাকআপ ডেটা পাওয়া যায়নি।' };
      if (!passphrase || !passphrase.trim()) {
        return { ok: false, needsPassphrase: true, error: 'পাসওয়ার্ড/পাসফ্রেজ দিন।' };
      }
      const encObj = JSON.parse(await encFile.async('string')) as {
        salt: string;
        iv: string;
        ciphertext: string;
      };
      const salt = base64ToBytes(encObj.salt);
      const iv = base64ToBytes(encObj.iv);
      const ciphertext = base64ToBytes(encObj.ciphertext);
      const key = await deriveAesKeyFromPassphrase(passphrase.trim(), salt);
      try {
        const plainBuf = await crypto.subtle.decrypt(
          { name: 'AES-GCM', iv: new Uint8Array(iv).buffer },
          key,
          new Uint8Array(ciphertext).buffer,
        );
        jsonText = new TextDecoder().decode(plainBuf);
      } catch {
        return { ok: false, error: 'ভুল পাসফ্রেজ অথবা ক্ষতিগ্রস্ত এনক্রিপ্টেড ফাইল।' };
      }
    } else {
      const plainFile = zip.file('farm-backup.json');
      if (!plainFile) return { ok: false, error: 'farm-backup.json পাওয়া যায়নি।' };
      jsonText = await plainFile.async('string');
    }

    const actualHash = await sha256HexFromString(jsonText);
    if (manifest.sha256 && actualHash !== manifest.sha256) {
      return { ok: false, error: 'SHA-256 চেকসাম মেলেনি — ফাইলটি ক্ষতিগ্রস্ত হতে পারে।' };
    }

    const parsed = JSON.parse(jsonText) as Partial<FarmStateSnapshot>;
    const normalized = normalizeLoadedSnapshot(parsed);
    return { ok: true, snapshot: normalized, sha256: actualHash };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'ZIP রিস্টোর ব্যর্থ হয়েছে।',
    };
  }
}
