import { addDays, daysBetween, nowDhakaIso, todayDhaka } from './farmCalculators';
import type {
  FarmStateSnapshot,
  FarmTask,
  HealthRecord,
  InventoryItem,
  VaccinationRecord,
} from './farmTypes';
import { generateAutoVaccineSchedule } from './vaccinationScheduler';

// ---------------------------------------------------------------------------
// 131. Automation Preview (30-Day Dry-Run Copy Before Rule Apply)
// ---------------------------------------------------------------------------
export interface RulePreviewProposal {
  id: string;
  ruleNameBn: string;
  ruleNameEn: string;
  leadDaysOverride?: number;
  intervalDaysAdjustment?: number;
  estimatedDoseCostBdt?: number;
  targetSpeciesIds?: string[];
  cancelExistingOverdue?: boolean;
}

export interface AutomationPreviewResult {
  proposalId: string;
  dryRunAt: string;
  horizonDays: number;
  createdTasks: Array<{ key: string; title: string; dueDate: string; animalId: string }>;
  changedTasks: Array<{ key: string; title: string; oldDueDate: string; newDueDate: string; animalId: string }>;
  canceledTasks: Array<{ key: string; title: string; oldDueDate: string; animalId: string }>;
  affectedAnimalIds: string[];
  conflictNotes: string[];
  estimatedBudgetBdt: number;
  appliedToLiveData: false;
}

export function previewRuleChange30Days(
  state: FarmStateSnapshot,
  farmId: string,
  proposal: RulePreviewProposal,
  todayIso: string = todayDhaka(),
): AutomationPreviewResult {
  const horizonDays = 30;
  const endIso = addDays(todayIso, horizonDays);
  const currentSchedule = generateAutoVaccineSchedule(state, farmId, {
    todayIso,
    leadDays: horizonDays,
  }).filter((item) => !item.completed && item.dueDate <= endIso);

  const shiftDays = Number(proposal.intervalDaysAdjustment || 0);
  const unitCost = Math.max(0, Number(proposal.estimatedDoseCostBdt ?? 25));
  const targetSet = proposal.targetSpeciesIds?.length
    ? new Set(proposal.targetSpeciesIds)
    : null;

  const createdTasks: AutomationPreviewResult['createdTasks'] = [];
  const changedTasks: AutomationPreviewResult['changedTasks'] = [];
  const canceledTasks: AutomationPreviewResult['canceledTasks'] = [];
  const affected = new Set<string>();
  const conflictNotes: string[] = [];

  for (const item of currentSchedule) {
    if (targetSet && !targetSet.has(item.speciesId)) continue;
    affected.add(item.animalId);
    const key = `${item.animalId}|${item.vaccineId}`;

    if (proposal.cancelExistingOverdue && item.dueDate < todayIso) {
      canceledTasks.push({
        key,
        title: item.titleEn,
        oldDueDate: item.dueDate,
        animalId: item.animalId,
      });
      continue;
    }

    if (shiftDays !== 0) {
      const nextDue = addDays(item.dueDate, shiftDays);
      changedTasks.push({
        key,
        title: item.titleEn,
        oldDueDate: item.dueDate,
        newDueDate: nextDue,
        animalId: item.animalId,
      });
      if (nextDue < todayIso) {
        conflictNotes.push(`${item.animalId}: shifted due date ${nextDue} lands in the past`);
      }
    }
  }

  // Simulate expanded lead-window tasks that are newly surfaced
  if ((proposal.leadDaysOverride ?? horizonDays) > horizonDays) {
    const expanded = generateAutoVaccineSchedule(state, farmId, {
      todayIso,
      leadDays: proposal.leadDaysOverride!,
    }).filter((item) => !item.completed && item.dueDate > endIso);
    for (const item of expanded) {
      if (targetSet && !targetSet.has(item.speciesId)) continue;
      affected.add(item.animalId);
      createdTasks.push({
        key: `${item.animalId}|${item.vaccineId}`,
        title: item.titleEn,
        dueDate: item.dueDate,
        animalId: item.animalId,
      });
    }
  }

  const totalAffectedDoses = changedTasks.length + createdTasks.length;
  const inventoryAvailable = state.inventory
    .filter((i) => i.farmId === farmId && i.category === 'vaccine' && (!i.expiryDate || i.expiryDate >= todayIso))
    .reduce((s, i) => s + Math.max(0, i.quantity), 0);
  if (totalAffectedDoses > inventoryAvailable && totalAffectedDoses > 0) {
    conflictNotes.push(
      `Stock shortage risk: ${totalAffectedDoses} affected dose(s) vs ${inventoryAvailable} unexpired vaccine unit(s) in stock`,
    );
  }

  return {
    proposalId: proposal.id,
    dryRunAt: nowDhakaIso(),
    horizonDays,
    createdTasks,
    changedTasks,
    canceledTasks,
    affectedAnimalIds: Array.from(affected),
    conflictNotes,
    estimatedBudgetBdt: Math.round(totalAffectedDoses * unitCost),
    appliedToLiveData: false,
  };
}

// ---------------------------------------------------------------------------
// 132. Smart Correction (Immutable Original + Amendment Delta)
// ---------------------------------------------------------------------------
export interface SmartCorrectionRecord {
  id: string;
  idempotencyKey: string;
  farmId: string;
  module: 'feed' | 'inventory' | 'finance' | 'health' | 'vaccination' | 'weight';
  originalRecordId: string;
  originalSnapshotJson: string;
  correctedFieldsJson: string;
  reason: string;
  stockDeltaQty: number;
  costDeltaBdt: number;
  requiresApproval: boolean;
  approvalStatus: 'approved' | 'pending_review' | 'rejected';
  pinVerified: boolean;
  createdByRole: 'admin' | 'manager' | 'worker';
  createdAt: string;
  followUpTaskAdjustmentNote?: string;
}

export function createSmartCorrection(params: {
  idempotencyKey?: string;
  farmId: string;
  module: SmartCorrectionRecord['module'];
  originalRecordId: string;
  originalSnapshot: Record<string, unknown>;
  correctedFields: Record<string, unknown>;
  reason: string;
  stockDeltaQty?: number;
  costDeltaBdt?: number;
  pinVerified: boolean;
  createdByRole: 'admin' | 'manager' | 'worker';
  followUpTaskAdjustmentNote?: string;
}): SmartCorrectionRecord {
  const isMedical = params.module === 'health' || params.module === 'vaccination';
  const requiresApproval = isMedical || params.createdByRole === 'worker';
  const idempotencyKey =
    params.idempotencyKey ||
    `CORR|${params.farmId}|${params.module}|${params.originalRecordId}|${JSON.stringify(params.correctedFields)}`;

  return {
    id: `CORR-${Date.now().toString(36).toUpperCase()}`,
    idempotencyKey,
    farmId: params.farmId,
    module: params.module,
    originalRecordId: params.originalRecordId,
    originalSnapshotJson: JSON.stringify(params.originalSnapshot),
    correctedFieldsJson: JSON.stringify(params.correctedFields),
    reason: params.reason.trim(),
    stockDeltaQty: Number(params.stockDeltaQty || 0),
    costDeltaBdt: Number(params.costDeltaBdt || 0),
    requiresApproval,
    approvalStatus: requiresApproval ? 'pending_review' : 'approved',
    pinVerified: params.pinVerified,
    createdByRole: params.createdByRole,
    createdAt: nowDhakaIso(),
    followUpTaskAdjustmentNote: params.followUpTaskAdjustmentNote,
  };
}

export function appendSmartCorrectionIdempotent(
  existing: SmartCorrectionRecord[],
  correction: SmartCorrectionRecord,
): { list: SmartCorrectionRecord[]; applied: boolean; reason?: string } {
  if (!correction.pinVerified) {
    return { list: existing, applied: false, reason: 'PIN verification is required for correction entries.' };
  }
  if (!correction.reason) {
    return { list: existing, applied: false, reason: 'A correction reason is required.' };
  }
  if (existing.some((c) => c.idempotencyKey === correction.idempotencyKey)) {
    return { list: existing, applied: false, reason: 'Duplicate correction ignored (idempotent).' };
  }
  return { list: [correction, ...existing], applied: true };
}

export function applyCorrectionToStockAndCost(
  inventoryQty: number,
  recordedCostBdt: number,
  correction: Pick<SmartCorrectionRecord, 'stockDeltaQty' | 'costDeltaBdt' | 'approvalStatus'>,
): { updatedInventoryQty: number; updatedCostBdt: number; applied: boolean } {
  if (correction.approvalStatus !== 'approved') {
    return {
      updatedInventoryQty: inventoryQty,
      updatedCostBdt: recordedCostBdt,
      applied: false,
    };
  }
  return {
    updatedInventoryQty: Math.max(0, Math.round((inventoryQty + correction.stockDeltaQty) * 100) / 100),
    updatedCostBdt: Math.max(0, Math.round((recordedCostBdt + correction.costDeltaBdt) * 100) / 100),
    applied: true,
  };
}

// ---------------------------------------------------------------------------
// 133. Missed Reminder Recovery (Single Consolidated Catch-Up Summary)
// ---------------------------------------------------------------------------
export interface MissedReminderRecoverySummary {
  runKey: string;
  lastSuccessfulRunAt: string;
  evaluatedAt: string;
  missedDaysCount: number;
  consolidatedCount: number;
  duplicatesSuppressedCount: number;
  items: Array<{ key: string; title: string; dueDate: string; category: string }>;
  notificationStatus: 'ready' | 'permission_denied' | 'unsupported';
  nextRetryAt: string;
  bannerTextBn: string;
  bannerTextEn: string;
}

export function buildMissedReminderRecoverySummary(params: {
  lastSuccessfulRunAt: string;
  nowIso?: string;
  candidateAlerts: Array<{
    key: string;
    title: string;
    dueDate: string;
    category: string;
    completed?: boolean;
    cancelled?: boolean;
  }>;
  notificationPermission?: 'granted' | 'denied' | 'default' | 'unsupported';
}): MissedReminderRecoverySummary {
  const nowIso = params.nowIso || nowDhakaIso();
  const lastDate = params.lastSuccessfulRunAt.slice(0, 10) || nowIso.slice(0, 10);
  const todayIso = nowIso.slice(0, 10);
  const rawDays = daysBetween(lastDate, todayIso) ?? 0;
  const missedDaysCount = Math.max(0, rawDays);

  // Deduplicate by alert key and exclude already-completed/cancelled tasks
  const seen = new Set<string>();
  const items: MissedReminderRecoverySummary['items'] = [];
  let duplicatesSuppressedCount = 0;

  for (const a of params.candidateAlerts) {
    if (a.completed || a.cancelled) continue;
    if (a.dueDate > todayIso) continue;
    if (seen.has(a.key)) {
      duplicatesSuppressedCount += 1;
      continue;
    }
    seen.add(a.key);
    items.push({ key: a.key, title: a.title, dueDate: a.dueDate, category: a.category });
  }

  const perm = params.notificationPermission ?? 'default';
  const notificationStatus: MissedReminderRecoverySummary['notificationStatus'] =
    perm === 'granted' ? 'ready' : perm === 'denied' ? 'permission_denied' : 'unsupported';

  const nextRetryAt = addDays(todayIso, 1) + 'T09:00:00';
  const count = items.length;

  return {
    runKey: `RECOVERY|${lastDate}|${todayIso}`,
    lastSuccessfulRunAt: params.lastSuccessfulRunAt,
    evaluatedAt: nowIso,
    missedDaysCount,
    consolidatedCount: count,
    duplicatesSuppressedCount,
    items,
    notificationStatus,
    nextRetryAt,
    bannerTextBn:
      count > 0
        ? `একত্রিত রিমাইন্ডার: ${missedDaysCount} দিনের মিস হওয়া ${count}টি অসম্পূর্ণ কাজ পাওয়া গেছে (ডুপ্লিকেট বাদ: ${duplicatesSuppressedCount}টি)।`
        : 'মিস হওয়া কোনো অসম্পূর্ণ রিমাইন্ডার নেই।',
    bannerTextEn:
      count > 0
        ? `Consolidated catch-up: ${count} incomplete missed reminder(s) across ${missedDaysCount} day(s) (${duplicatesSuppressedCount} duplicate(s) suppressed).`
        : 'No missed incomplete reminders found.',
  };
}

// ---------------------------------------------------------------------------
// 134. Automatic Stock Reservation (FEFO — Earliest Expiry First)
// ---------------------------------------------------------------------------
export interface StockReservationAllocation {
  id: string;
  groupKey: string;
  itemName: string;
  inventoryId: string;
  batchLabel: string;
  expiryDate: string;
  reservedQty: number;
  consumedQty: number;
  status: 'reserved' | 'consumed' | 'released';
}

export interface FefoReservationResult {
  groupKey: string;
  requestedQty: number;
  reservedQty: number;
  shortageQty: number;
  allocations: StockReservationAllocation[];
  conflicts: string[];
  updatedAvailableByLot: Record<string, number>;
}

export function reserveStockFefo(params: {
  groupKey: string;
  itemName: string;
  requestedQty: number;
  inventory: InventoryItem[];
  existingReservations: StockReservationAllocation[];
  todayIso?: string;
}): FefoReservationResult {
  const todayIso = params.todayIso || todayDhaka();
  const requestedQty = Math.max(0, Number(params.requestedQty || 0));

  // Prevent double reservation when same groupKey is executed again (idempotent)
  const existingForGroup = params.existingReservations.filter(
    (r) => r.groupKey === params.groupKey && r.status === 'reserved',
  );
  if (existingForGroup.length > 0) {
    const alreadyReserved = existingForGroup.reduce((s, r) => s + r.reservedQty, 0);
    return {
      groupKey: params.groupKey,
      requestedQty,
      reservedQty: alreadyReserved,
      shortageQty: Math.max(0, requestedQty - alreadyReserved),
      allocations: [],
      conflicts: [],
      updatedAvailableByLot: {},
    };
  }

  // Compute remaining free qty per inventory lot after subtracting active reservations
  const reservedByLot: Record<string, number> = {};
  for (const r of params.existingReservations) {
    if (r.status === 'reserved') {
      reservedByLot[r.inventoryId] = (reservedByLot[r.inventoryId] || 0) + r.reservedQty;
    }
  }

  const normalizedName = params.itemName.trim().toLowerCase();
  const matchingLots = params.inventory
    .filter((inv) => {
      const sameName = inv.name.trim().toLowerCase().includes(normalizedName) || normalizedName.includes(inv.name.trim().toLowerCase());
      const notExpired = !inv.expiryDate || inv.expiryDate >= todayIso;
      return sameName && notExpired && inv.quantity > 0;
    })
    .sort((a, b) => {
      const ea = a.expiryDate || '9999-12-31';
      const eb = b.expiryDate || '9999-12-31';
      return ea.localeCompare(eb);
    });

  let remainingNeed = requestedQty;
  const allocations: StockReservationAllocation[] = [];
  const updatedAvailableByLot: Record<string, number> = {};
  const conflicts: string[] = [];

  for (const lot of matchingLots) {
    const alreadyHeld = reservedByLot[lot.id] || 0;
    const freeQty = Math.max(0, lot.quantity - alreadyHeld);
    if (freeQty <= 0) continue;
    const takeQty = Math.min(remainingNeed, freeQty);
    if (takeQty > 0) {
      allocations.push({
        id: `RES-${params.groupKey}-${lot.id}`,
        groupKey: params.groupKey,
        itemName: lot.name,
        inventoryId: lot.id,
        batchLabel: lot.barcode || lot.id,
        expiryDate: lot.expiryDate || 'N/A',
        reservedQty: takeQty,
        consumedQty: 0,
        status: 'reserved',
      });
      remainingNeed -= takeQty;
      updatedAvailableByLot[lot.id] = freeQty - takeQty;
    }
    if (remainingNeed <= 0) break;
  }

  const reservedQty = requestedQty - remainingNeed;
  if (remainingNeed > 0) {
    conflicts.push(
      `Shortage for ${params.groupKey}: needed ${requestedQty}, reserved ${reservedQty}, short ${remainingNeed}`,
    );
  }

  return {
    groupKey: params.groupKey,
    requestedQty,
    reservedQty,
    shortageQty: remainingNeed,
    allocations,
    conflicts,
    updatedAvailableByLot,
  };
}

// ---------------------------------------------------------------------------
// 135. Withdrawal Period Tracking (Milk / Meat / Egg + Unknown ≠ 0)
// ---------------------------------------------------------------------------
export interface ExtendedWithdrawalRecord {
  id: string;
  animalId: string;
  source: 'medicine' | 'vaccine';
  productName: string;
  lastAdministeredDate: string;
  meatWithdrawalDays: number | null; // null = unknown (requires review, NEVER 0!)
  milkWithdrawalDays: number | null;
  eggWithdrawalDays?: number | null;
}

export interface WithdrawalSafetyEvaluation {
  animalId: string;
  targetSaleType: 'meat' | 'milk' | 'egg' | 'live_animal';
  status: 'safe' | 'blocked_active_withdrawal' | 'review_unknown_withdrawal';
  canProceedWithoutOverride: boolean;
  blockingItems: Array<{
    productName: string;
    lastAdministeredDate: string;
    safeAfterDate: string | null;
    daysRemaining: number | null;
    reason: 'active_withdrawal' | 'unknown_withdrawal';
  }>;
  summaryBn: string;
  summaryEn: string;
}

export function evaluateSaleWithdrawalSafety(params: {
  animalId: string;
  targetSaleType: 'meat' | 'milk' | 'egg' | 'live_animal';
  healthRecords: HealthRecord[];
  vaccinations: VaccinationRecord[];
  extendedRecords?: ExtendedWithdrawalRecord[];
  refDate?: string;
}): WithdrawalSafetyEvaluation {
  const refDate = params.refDate || todayDhaka();
  const blockingItems: WithdrawalSafetyEvaluation['blockingItems'] = [];

  const checkEntry = (
    productName: string,
    lastAdministeredDate: string,
    wDays: number | null | undefined,
  ) => {
    if (!lastAdministeredDate) return;
    if (wDays === null || wDays === undefined) {
      blockingItems.push({
        productName,
        lastAdministeredDate,
        safeAfterDate: null,
        daysRemaining: null,
        reason: 'unknown_withdrawal',
      });
      return;
    }
    if (wDays <= 0) return;
    const safeAfter = addDays(lastAdministeredDate, wDays);
    const rem = daysBetween(refDate, safeAfter);
    if (rem !== null && rem > 0) {
      blockingItems.push({
        productName,
        lastAdministeredDate,
        safeAfterDate: safeAfter,
        daysRemaining: rem,
        reason: 'active_withdrawal',
      });
    }
  };

  if (params.extendedRecords?.length) {
    for (const r of params.extendedRecords) {
      if (r.animalId !== params.animalId) continue;
      if (params.targetSaleType === 'milk') {
        checkEntry(r.productName, r.lastAdministeredDate, r.milkWithdrawalDays);
      } else if (params.targetSaleType === 'egg') {
        checkEntry(r.productName, r.lastAdministeredDate, r.eggWithdrawalDays ?? null);
      } else {
        checkEntry(r.productName, r.lastAdministeredDate, r.meatWithdrawalDays);
      }
    }
  } else {
    for (const h of params.healthRecords) {
      if (h.animalId !== params.animalId) continue;
      const wDays = h.withdrawalDays === undefined ? null : Number(h.withdrawalDays);
      const lastDate =
        h.doseScheduleLogs?.filter((d) => d.status === 'given').map((d) => d.date).sort().at(-1) ||
        h.startDate;
      checkEntry(h.medicineName || h.diseaseName, lastDate, wDays);
    }
    for (const v of params.vaccinations) {
      if (v.targetId !== params.animalId) continue;
      const wDays = v.withdrawalDays === undefined ? null : Number(v.withdrawalDays);
      checkEntry(v.vaccineName, v.date, wDays);
    }
  }

  const hasActive = blockingItems.some((i) => i.reason === 'active_withdrawal');
  const hasUnknown = blockingItems.some((i) => i.reason === 'unknown_withdrawal');

  if (hasActive) {
    return {
      animalId: params.animalId,
      targetSaleType: params.targetSaleType,
      status: 'blocked_active_withdrawal',
      canProceedWithoutOverride: false,
      blockingItems,
      summaryBn: `সতর্কতা: সক্রিয় উইথড্রয়াল পিরিয়ড চালু আছে — ${blockingItems.length}টি রেকর্ডের কারণে বিক্রি স্থগিত রাখুন।`,
      summaryEn: `Blocked: active withdrawal period across ${blockingItems.length} treatment record(s).`,
    };
  }

  if (hasUnknown) {
    return {
      animalId: params.animalId,
      targetSaleType: params.targetSaleType,
      status: 'review_unknown_withdrawal',
      canProceedWithoutOverride: false,
      blockingItems,
      summaryBn: 'উইথড্রয়াল পিরিয়ড অজানা (শূন্য ধরা হবে না) — বিক্রির আগে ওষুধের লেবেল/ভেট যাচাই করুন।',
      summaryEn: 'Unknown withdrawal period (never treated as 0) — review label/vet before sale.',
    };
  }

  return {
    animalId: params.animalId,
    targetSaleType: params.targetSaleType,
    status: 'safe',
    canProceedWithoutOverride: true,
    blockingItems: [],
    summaryBn: 'সক্রিয় কোনো উইথড্রয়াল বাধা পাওয়া যায়নি।',
    summaryEn: 'No active or unknown withdrawal restriction found.',
  };
}

// ---------------------------------------------------------------------------
// 136. QR Task Verification (Read-Only Scan + End-of-Shift Handoff)
// ---------------------------------------------------------------------------
export interface QrVerificationResult {
  scannedCode: string;
  matchedAnimalId: string | null;
  matchedAnimalName: string | null;
  status: 'ok' | 'wrong_animal' | 'already_completed' | 'not_found';
  todayTasks: Array<{ id: string; title: string; status: FarmTask['status'] }>;
  lastRecordSummary: string;
  mutatedTaskState: false;
  warningBn: string;
  warningEn: string;
}

export function verifyQrTaskScan(params: {
  scannedQrText: string;
  expectedAnimalId?: string;
  expectedTaskId?: string;
  state: FarmStateSnapshot;
  farmId: string;
  todayIso?: string;
}): QrVerificationResult {
  const todayIso = params.todayIso || todayDhaka();
  const raw = params.scannedQrText.trim();
  const idMatch = /TAF-[A-Z]{2,}-\d+/i.exec(raw);
  const extractedId = idMatch ? idMatch[0].toUpperCase() : raw.toUpperCase();

  const animal = params.state.animals.find(
    (a) => a.farmId === params.farmId && a.id.toUpperCase() === extractedId,
  );

  if (!animal) {
    return {
      scannedCode: raw,
      matchedAnimalId: null,
      matchedAnimalName: null,
      status: 'not_found',
      todayTasks: [],
      lastRecordSummary: 'No record found',
      mutatedTaskState: false,
      warningBn: 'এই QR কোডের কোনো পশু এই খামারে পাওয়া যায়নি।',
      warningEn: 'No matching animal found in this farm for the scanned QR.',
    };
  }

  const todayTasks = params.state.tasks
    .filter(
      (t) =>
        t.farmId === params.farmId &&
        t.dueDate === todayIso &&
        (t.title.includes(animal.id) || t.notes.includes(animal.id)),
    )
    .map((t) => ({ id: t.id, title: t.title, status: t.status }));

  const lastVac = params.state.vaccinations
    .filter((v) => v.targetId === animal.id)
    .sort((a, b) => b.date.localeCompare(a.date))[0];
  const lastHealth = params.state.health
    .filter((h) => h.animalId === animal.id)
    .sort((a, b) => b.startDate.localeCompare(a.startDate))[0];

  const lastRecordSummary = lastHealth
    ? `Health: ${lastHealth.diseaseName} (${lastHealth.startDate})`
    : lastVac
      ? `Vaccine: ${lastVac.vaccineName} (${lastVac.date})`
      : 'No prior health/vaccine entry';

  if (params.expectedAnimalId && params.expectedAnimalId.toUpperCase() !== animal.id.toUpperCase()) {
    return {
      scannedCode: raw,
      matchedAnimalId: animal.id,
      matchedAnimalName: animal.name,
      status: 'wrong_animal',
      todayTasks,
      lastRecordSummary,
      mutatedTaskState: false,
      warningBn: `ভুল পশু স্ক্যান হয়েছে! প্রত্যাশিত ছিল ${params.expectedAnimalId}, পাওয়া গেছে ${animal.id}।`,
      warningEn: `Wrong animal scanned! Expected ${params.expectedAnimalId}, got ${animal.id}.`,
    };
  }

  const targetTask = params.expectedTaskId
    ? params.state.tasks.find((t) => t.id === params.expectedTaskId)
    : undefined;
  if (targetTask?.status === 'completed') {
    return {
      scannedCode: raw,
      matchedAnimalId: animal.id,
      matchedAnimalName: animal.name,
      status: 'already_completed',
      todayTasks,
      lastRecordSummary,
      mutatedTaskState: false,
      warningBn: 'এই কাজটি ইতিমধ্যে সম্পন্ন হয়েছে। QR স্ক্যান কোনো কাজ পরিবর্তন করে না।',
      warningEn: 'Task is already completed. Scanning QR never mutates task state.',
    };
  }

  return {
    scannedCode: raw,
    matchedAnimalId: animal.id,
    matchedAnimalName: animal.name,
    status: 'ok',
    todayTasks,
    lastRecordSummary,
    mutatedTaskState: false,
    warningBn: 'যাচাইকৃত (Read-only): কাজ সম্পন্ন করতে আলাদাভাবে নিশ্চিত করুন।',
    warningEn: 'Verified (read-only): explicitly confirm to mark any task complete.',
  };
}

export function buildShiftHandoffList(
  state: FarmStateSnapshot,
  farmId: string,
  todayIso: string = todayDhaka(),
): {
  date: string;
  pendingCount: number;
  completedCount: number;
  handoffItems: Array<{ id: string; title: string; priority: FarmTask['priority']; status: FarmTask['status'] }>;
} {
  const todays = state.tasks.filter((t) => t.farmId === farmId && t.dueDate <= todayIso);
  const pending = todays.filter((t) => t.status !== 'completed');
  const completed = todays.filter((t) => t.status === 'completed');
  return {
    date: todayIso,
    pendingCount: pending.length,
    completedCount: completed.length,
    handoffItems: pending.map((t) => ({
      id: t.id,
      title: t.title,
      priority: t.priority,
      status: t.status,
    })),
  };
}

// ---------------------------------------------------------------------------
// 137. Prediction Accuracy (MAE / MAPE + Auto-Plan Gate)
// ---------------------------------------------------------------------------
export interface PredictionSample {
  id: string;
  metric: 'weight' | 'feed' | 'cost';
  predicted: number;
  actual: number;
  date: string;
}

export interface PredictionAccuracyReport {
  metric: 'weight' | 'feed' | 'cost';
  sampleCount: number;
  mae: number;
  mapePct: number;
  reliability: 'high' | 'medium' | 'low' | 'insufficient_data';
  autoPlanAllowed: boolean;
  reasonBn: string;
  reasonEn: string;
}

export function evaluatePredictionAccuracy(
  metric: 'weight' | 'feed' | 'cost',
  samples: PredictionSample[],
): PredictionAccuracyReport {
  const filtered = samples.filter((s) => s.metric === metric && Number.isFinite(s.predicted) && Number.isFinite(s.actual) && s.actual > 0);
  if (filtered.length < 3) {
    return {
      metric,
      sampleCount: filtered.length,
      mae: 0,
      mapePct: 0,
      reliability: 'insufficient_data',
      autoPlanAllowed: false,
      reasonBn: 'যথেষ্ট তুলনামূলক ডেটা নেই (কমপক্ষে ৩টি রেকর্ড প্রয়োজন)। অটো-প্ল্যান বন্ধ রাখা হয়েছে।',
      reasonEn: 'Insufficient history (minimum 3 samples required). Auto-plan adjustments blocked.',
    };
  }

  const totalAbsErr = filtered.reduce((s, x) => s + Math.abs(x.predicted - x.actual), 0);
  const totalPctErr = filtered.reduce((s, x) => s + (Math.abs(x.predicted - x.actual) / x.actual) * 100, 0);
  const mae = Math.round((totalAbsErr / filtered.length) * 100) / 100;
  const mapePct = Math.round((totalPctErr / filtered.length) * 10) / 10;

  if (mapePct <= 10) {
    return {
      metric,
      sampleCount: filtered.length,
      mae,
      mapePct,
      reliability: 'high',
      autoPlanAllowed: true,
      reasonBn: `নির্ভুলতা ভালো (গড় ত্রুটি ${mapePct}%)।`,
      reasonEn: `High reliability (MAPE ${mapePct}%).`,
    };
  }

  if (mapePct <= 22) {
    return {
      metric,
      sampleCount: filtered.length,
      mae,
      mapePct,
      reliability: 'medium',
      autoPlanAllowed: false,
      reasonBn: `মাঝারি ত্রুটি (${mapePct}%) — স্বয়ংক্রিয় পরিবর্তন বন্ধ, ম্যানুয়াল যাচাই প্রয়োজন।`,
      reasonEn: `Medium error (${mapePct}%) — auto-plan blocked pending manual review.`,
    };
  }

  return {
    metric,
    sampleCount: filtered.length,
    mae,
    mapePct,
    reliability: 'low',
    autoPlanAllowed: false,
    reasonBn: `বারবার বড় ত্রুটি (${mapePct}%) — পূর্বাভাসের নির্ভরযোগ্যতা কমানো হয়েছে ও অটো-প্ল্যান স্থগিত।`,
    reasonEn: `Repeated large error (${mapePct}%) — confidence downgraded and auto-plan blocked.`,
  };
}

// ---------------------------------------------------------------------------
// 138. Automation Monitoring Snapshot
// ---------------------------------------------------------------------------
export interface AutomationHealthSnapshot {
  checkedAt: string;
  lastSuccessfulRunAt: string;
  nextScheduledRunAt: string;
  pendingApprovalsCount: number;
  failedRulesCount: number;
  stockConflictCount: number;
  notificationPermission: 'granted' | 'denied' | 'default' | 'unsupported';
  lastVerifiedBackupAt: string;
  overallStatus: 'healthy' | 'attention' | 'blocked';
  directFixes: Array<{ labelBn: string; labelEn: string; targetSection: string }>;
}

export function buildAutomationHealthSnapshot(params: {
  lastSuccessfulRunAt: string;
  nextScheduledRunAt?: string;
  corrections: SmartCorrectionRecord[];
  failedRulesCount?: number;
  stockConflictCount?: number;
  notificationPermission?: 'granted' | 'denied' | 'default' | 'unsupported';
  lastVerifiedBackupAt: string;
}): AutomationHealthSnapshot {
  const pendingApprovalsCount = params.corrections.filter((c) => c.approvalStatus === 'pending_review').length;
  const failedRulesCount = Math.max(0, Number(params.failedRulesCount || 0));
  const stockConflictCount = Math.max(0, Number(params.stockConflictCount || 0));
  const notificationPermission = params.notificationPermission ?? 'default';

  const directFixes: AutomationHealthSnapshot['directFixes'] = [];
  if (pendingApprovalsCount > 0) {
    directFixes.push({
      labelBn: 'অপেক্ষমাণ সংশোধন অনুমোদন করুন',
      labelEn: 'Review pending corrections',
      targetSection: 'automation',
    });
  }
  if (stockConflictCount > 0) {
    directFixes.push({
      labelBn: 'ভ্যাকসিন ও ওষুধ স্টক দেখুন',
      labelEn: 'Resolve stock conflicts',
      targetSection: 'inventory',
    });
  }
  if (notificationPermission === 'denied') {
    directFixes.push({
      labelBn: 'নোটিফিকেশন অনুমতি চালু করুন',
      labelEn: 'Enable notification permission',
      targetSection: 'notifications',
    });
  }
  if (!params.lastVerifiedBackupAt) {
    directFixes.push({
      labelBn: 'ব্যাকআপ যাচাই করুন',
      labelEn: 'Verify farm backup',
      targetSection: 'security_backup',
    });
  }

  const overallStatus: AutomationHealthSnapshot['overallStatus'] =
    failedRulesCount > 0 || stockConflictCount > 0
      ? 'blocked'
      : pendingApprovalsCount > 0 || notificationPermission === 'denied' || !params.lastVerifiedBackupAt
        ? 'attention'
        : 'healthy';

  return {
    checkedAt: nowDhakaIso(),
    lastSuccessfulRunAt: params.lastSuccessfulRunAt,
    nextScheduledRunAt: params.nextScheduledRunAt || addDays(todayDhaka(), 1) + 'T09:00:00',
    pendingApprovalsCount,
    failedRulesCount,
    stockConflictCount,
    notificationPermission,
    lastVerifiedBackupAt: params.lastVerifiedBackupAt,
    overallStatus,
    directFixes,
  };
}
