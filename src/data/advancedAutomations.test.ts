import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import {
  appendSmartCorrectionIdempotent,
  applyCorrectionToStockAndCost,
  buildAutomationHealthSnapshot,
  buildMissedReminderRecoverySummary,
  buildShiftHandoffList,
  createSmartCorrection,
  evaluatePredictionAccuracy,
  evaluateSaleWithdrawalSafety,
  previewRuleChange30Days,
  reserveStockFefo,
  verifyQrTaskScan,
} from './advancedAutomations';
import { createInitialSnapshot, normalizeLoadedSnapshot } from './farmStore';
import {
  DENTAL_AGE_TABLE,
  LACTATION_FEED_TABLE,
  WAVE_DISEASE_REFERENCES,
  WAVE_FEED_FORMULAS,
  WAVE_KNOWLEDGE_BASE,
} from './knowledgeBase';

function makeSeedState() {
  const s = createInitialSnapshot();
  s.animals = [
    {
      id: 'TAF-GT-000001',
      uuid: 'u-1',
      farmId: 'FARM-MAIN',
      speciesId: 'goat',
      breed: 'ব্ল্যাক বেঙ্গল',
      name: 'Rani',
      gender: 'female',
      color: 'Black',
      dob: '2025-01-01',
      birthWeightKg: 1.8,
      currentWeightKg: 18,
      purchaseDate: '',
      purchasePrice: 0,
      estimatedMarketValue: 12000,
      motherId: '',
      fatherId: '',
      owner: 'Tushar',
      location: 'Shed A',
      status: 'active',
      notes: '',
      media: [],
      transferHistory: [],
      createdAt: '2026-01-01',
    },
  ];
  return s;
}

describe('Wave Foundation 2021 Offline Knowledge Base Safety', () => {
  it('marks every knowledge entry and feed formula as non-automated reference', () => {
    assert.ok(WAVE_KNOWLEDGE_BASE.length >= 6);
    assert.ok(DENTAL_AGE_TABLE.length === 4);
    assert.ok(LACTATION_FEED_TABLE.length === 5);
    assert.ok(WAVE_DISEASE_REFERENCES.length >= 12);
    for (const k of WAVE_KNOWLEDGE_BASE) {
      assert.equal(k.automationAllowed, false);
      assert.equal(k.publishedYear, 2021);
      assert.ok(k.sourcePage.length > 0);
    }
    for (const f of WAVE_FEED_FORMULAS) {
      assert.equal(f.automationAllowed, false);
    }
    const heat = WAVE_KNOWLEDGE_BASE.find((k) => k.id === 'WF-KB-HEAT-BREEDING');
    assert.equal(heat?.verificationStatus, 'Conflicting Information');
    const ums = WAVE_FEED_FORMULAS.find((f) => f.code === 'UMS');
    assert.equal(ums?.verificationStatus, 'Veterinary Review Required');
  });
});

describe('131. Automation Preview (Normal / Cancel-Untouched / Idempotent)', () => {
  it('simulates 30-day rule shift without mutating live snapshot and is repeatable', () => {
    const state = makeSeedState();
    const before = JSON.stringify(state);
    const p1 = previewRuleChange30Days(
      state,
      'FARM-MAIN',
      { id: 'P1', ruleNameBn: 'টেস্ট', ruleNameEn: 'Test', intervalDaysAdjustment: 5, estimatedDoseCostBdt: 30 },
      '2026-12-19',
    );
    const p2 = previewRuleChange30Days(
      state,
      'FARM-MAIN',
      { id: 'P1', ruleNameBn: 'টেস্ট', ruleNameEn: 'Test', intervalDaysAdjustment: 5, estimatedDoseCostBdt: 30 },
      '2026-12-19',
    );
    assert.equal(p1.appliedToLiveData, false);
    assert.equal(JSON.stringify(state), before);
    assert.equal(p1.changedTasks.length, p2.changedTasks.length);
    assert.equal(p1.estimatedBudgetBdt, p2.estimatedBudgetBdt);
  });
});

describe('132. Smart Correction (Normal / PIN-Fail / Idempotent Duplicate)', () => {
  it('preserves immutable original, blocks unverified PIN, requires approval for medical, and deduplicates repeats', () => {
    const unverified = createSmartCorrection({
      farmId: 'FARM-MAIN',
      module: 'feed',
      originalRecordId: 'FL-1',
      originalSnapshot: { quantityKg: 10 },
      correctedFields: { quantityKg: 8 },
      reason: 'Scale typo',
      stockDeltaQty: 2,
      costDeltaBdt: -100,
      pinVerified: false,
      createdByRole: 'admin',
    });
    const blocked = appendSmartCorrectionIdempotent([], unverified);
    assert.equal(blocked.applied, false);

    const medCorr = createSmartCorrection({
      farmId: 'FARM-MAIN',
      module: 'health',
      originalRecordId: 'HLT-1',
      originalSnapshot: { dose: '1ml' },
      correctedFields: { dose: '2ml' },
      reason: 'Vet corrected record',
      pinVerified: true,
      createdByRole: 'manager',
    });
    assert.equal(medCorr.requiresApproval, true);
    assert.equal(medCorr.approvalStatus, 'pending_review');
    const medStockCheck = applyCorrectionToStockAndCost(10, 500, medCorr);
    assert.equal(medStockCheck.applied, false);

    const feedCorr = createSmartCorrection({
      farmId: 'FARM-MAIN',
      module: 'feed',
      originalRecordId: 'FL-2',
      originalSnapshot: { quantityKg: 10 },
      correctedFields: { quantityKg: 12 },
      reason: 'Extra scoop logged',
      stockDeltaQty: -2,
      costDeltaBdt: 80,
      pinVerified: true,
      createdByRole: 'admin',
    });
    const first = appendSmartCorrectionIdempotent([], feedCorr);
    const second = appendSmartCorrectionIdempotent(first.list, feedCorr);
    assert.equal(first.applied, true);
    assert.equal(second.applied, false);
    const applied = applyCorrectionToStockAndCost(20, 400, feedCorr);
    assert.equal(applied.updatedInventoryQty, 18);
    assert.equal(applied.updatedCostBdt, 480);
  });
});

describe('133. Missed Reminder Recovery (Consolidated / Denied / Duplicate Suppressed)', () => {
  it('merges 7 days of missed incomplete alerts without spam and skips completed items', () => {
    const summary = buildMissedReminderRecoverySummary({
      lastSuccessfulRunAt: '2026-12-12T09:00:00',
      nowIso: '2026-12-19T10:00:00',
      candidateAlerts: [
        { key: 'VAC-1', title: 'PPR Rani', dueDate: '2026-12-14', category: 'vaccination' },
        { key: 'VAC-1', title: 'PPR Rani', dueDate: '2026-12-14', category: 'vaccination' },
        { key: 'VAC-2', title: 'FMD Rani', dueDate: '2026-12-15', category: 'vaccination', completed: true },
        { key: 'VAC-3', title: 'Future Task', dueDate: '2026-12-25', category: 'vaccination' },
      ],
      notificationPermission: 'denied',
    });
    assert.equal(summary.missedDaysCount, 7);
    assert.equal(summary.consolidatedCount, 1);
    assert.equal(summary.duplicatesSuppressedCount, 1);
    assert.equal(summary.notificationStatus, 'permission_denied');
  });
});

describe('134. FEFO Automatic Stock Reservation (Normal / Shortage / No Double Allocation)', () => {
  it('reserves earliest expiry first, reports shortage, and blocks second group double allocation', () => {
    const inventory = [
      {
        id: 'INV-LATE',
        farmId: 'FARM-MAIN',
        category: 'vaccine' as const,
        name: 'PPR Vaccine',
        barcode: 'LOT-L',
        quantity: 3,
        unit: 'dose',
        minAlertQty: 2,
        unitCost: 15,
        expiryDate: '2027-09-01',
        supplierName: '',
        supplierPhone: '',
        purchaseDate: '2026-12-01',
        serviceDate: '',
        repairHistory: '',
      },
      {
        id: 'INV-EARLY',
        farmId: 'FARM-MAIN',
        category: 'vaccine' as const,
        name: 'PPR Vaccine',
        barcode: 'LOT-E',
        quantity: 5,
        unit: 'dose',
        minAlertQty: 2,
        unitCost: 15,
        expiryDate: '2027-01-15',
        supplierName: '',
        supplierPhone: '',
        purchaseDate: '2026-12-01',
        serviceDate: '',
        repairHistory: '',
      },
    ];
    const r1 = reserveStockFefo({
      groupKey: 'GRP-A',
      itemName: 'PPR',
      requestedQty: 10,
      inventory,
      existingReservations: [],
      todayIso: '2026-12-19',
    });
    assert.equal(r1.reservedQty, 8);
    assert.equal(r1.shortageQty, 2);
    assert.equal(r1.allocations[0].inventoryId, 'INV-EARLY');

    // Idempotent repeat
    const r1Repeat = reserveStockFefo({
      groupKey: 'GRP-A',
      itemName: 'PPR',
      requestedQty: 10,
      inventory,
      existingReservations: r1.allocations,
      todayIso: '2026-12-19',
    });
    assert.equal(r1Repeat.allocations.length, 0);

    // Second group cannot double-reserve the same 8 doses
    const r2 = reserveStockFefo({
      groupKey: 'GRP-B',
      itemName: 'PPR',
      requestedQty: 4,
      inventory,
      existingReservations: r1.allocations,
      todayIso: '2026-12-19',
    });
    assert.equal(r2.reservedQty, 0);
    assert.equal(r2.shortageQty, 4);
  });
});

describe('135. Withdrawal Period Tracking (Active Block / Unknown != 0 / Milk vs Meat)', () => {
  it('blocks sale during active withdrawal and flags unknown withdrawal for review', () => {
    const activeMilk = evaluateSaleWithdrawalSafety({
      animalId: 'TAF-GT-000001',
      targetSaleType: 'milk',
      healthRecords: [],
      vaccinations: [],
      extendedRecords: [
        {
          id: 'E1',
          animalId: 'TAF-GT-000001',
          source: 'medicine',
          productName: 'Antibiotic X',
          lastAdministeredDate: '2026-12-17',
          meatWithdrawalDays: 14,
          milkWithdrawalDays: 5,
        },
      ],
      refDate: '2026-12-19',
    });
    assert.equal(activeMilk.status, 'blocked_active_withdrawal');
    assert.equal(activeMilk.canProceedWithoutOverride, false);

    const unknownWd = evaluateSaleWithdrawalSafety({
      animalId: 'TAF-GT-000001',
      targetSaleType: 'meat',
      healthRecords: [],
      vaccinations: [],
      extendedRecords: [
        {
          id: 'E2',
          animalId: 'TAF-GT-000001',
          source: 'medicine',
          productName: 'Unlabeled Drug',
          lastAdministeredDate: '2026-12-10',
          meatWithdrawalDays: null,
          milkWithdrawalDays: null,
        },
      ],
      refDate: '2026-12-19',
    });
    assert.equal(unknownWd.status, 'review_unknown_withdrawal');
    assert.equal(unknownWd.canProceedWithoutOverride, false);
  });
});

describe('136. Read-Only QR Task Verification & Shift Handoff', () => {
  it('warns on wrong animal and completed task without mutating task state', () => {
    const state = makeSeedState();
    state.tasks = [
      {
        id: 'TSK-1',
        farmId: 'FARM-MAIN',
        title: 'Feed Rani (TAF-GT-000001)',
        category: 'feeding',
        assignedWorkerId: '',
        dueDate: '2026-12-19',
        priority: 'high',
        status: 'completed',
        notes: 'TAF-GT-000001',
      },
      {
        id: 'TSK-2',
        farmId: 'FARM-MAIN',
        title: 'Clean Shed A',
        category: 'cleaning',
        assignedWorkerId: '',
        dueDate: '2026-12-19',
        priority: 'medium',
        status: 'pending',
        notes: '',
      },
    ];
    const wrong = verifyQrTaskScan({
      scannedQrText: 'TAF-GT-000001',
      expectedAnimalId: 'TAF-GT-000999',
      state,
      farmId: 'FARM-MAIN',
      todayIso: '2026-12-19',
    });
    assert.equal(wrong.status, 'wrong_animal');
    assert.equal(wrong.mutatedTaskState, false);

    const done = verifyQrTaskScan({
      scannedQrText: 'TAF-GT-000001',
      expectedTaskId: 'TSK-1',
      state,
      farmId: 'FARM-MAIN',
      todayIso: '2026-12-19',
    });
    assert.equal(done.status, 'already_completed');
    assert.equal(done.mutatedTaskState, false);

    const handoff = buildShiftHandoffList(state, 'FARM-MAIN', '2026-12-19');
    assert.equal(handoff.pendingCount, 1);
    assert.equal(handoff.completedCount, 1);
  });
});

describe('137. Prediction Accuracy & Auto-Plan Gate', () => {
  it('blocks insufficient data and repeated large errors while allowing accurate forecasts', () => {
    const lowData = evaluatePredictionAccuracy('weight', [
      { id: '1', metric: 'weight', predicted: 20, actual: 20, date: '2026-12-01' },
    ]);
    assert.equal(lowData.reliability, 'insufficient_data');
    assert.equal(lowData.autoPlanAllowed, false);

    const inaccurate = evaluatePredictionAccuracy('cost', [
      { id: '1', metric: 'cost', predicted: 1000, actual: 500, date: '2026-12-01' },
      { id: '2', metric: 'cost', predicted: 1200, actual: 600, date: '2026-12-05' },
      { id: '3', metric: 'cost', predicted: 1500, actual: 700, date: '2026-12-10' },
    ]);
    assert.equal(inaccurate.reliability, 'low');
    assert.equal(inaccurate.autoPlanAllowed, false);

    const good = evaluatePredictionAccuracy('feed', [
      { id: '1', metric: 'feed', predicted: 10, actual: 10.2, date: '2026-12-01' },
      { id: '2', metric: 'feed', predicted: 12, actual: 11.8, date: '2026-12-05' },
      { id: '3', metric: 'feed', predicted: 15, actual: 14.9, date: '2026-12-10' },
    ]);
    assert.equal(good.reliability, 'high');
    assert.equal(good.autoPlanAllowed, true);
  });
});

describe('138. Automation Monitoring & Snapshot Migration Safety', () => {
  it('normalizes legacy snapshots safely and computes direct fix links', () => {
    const migrated = normalizeLoadedSnapshot({ farms: [{ id: 'FARM-MAIN', name: 'Tushar Green Agro', address: 'BD', ownerName: 'Tushar', createdAt: '2026-01-01' }] });
    assert.ok(Array.isArray(migrated.smartCorrections));
    assert.ok(Array.isArray(migrated.stockReservations));
    assert.ok(Array.isArray(migrated.predictionSamples));

    const snap = buildAutomationHealthSnapshot({
      lastSuccessfulRunAt: '2026-12-19T08:00:00',
      corrections: [],
      failedRulesCount: 0,
      stockConflictCount: 2,
      notificationPermission: 'denied',
      lastVerifiedBackupAt: '',
    });
    assert.equal(snap.overallStatus, 'blocked');
    assert.ok(snap.directFixes.length >= 3);
  });
});
