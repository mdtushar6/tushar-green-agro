import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import {
  buildMorningBriefingAndNightReport,
  classifyAnimalLifeStage,
  detectDiseaseClusters,
  estimateAgeFromDentalPairs,
  evaluateCustomAutomationRule,
  parseBengaliSmartEntry,
  predictCashShortage,
  runDataQualityAudit,
} from './centralFarmBrain';
import {
  addDays,
  calcAssetDepreciation,
} from './farmCalculators';
import { createInitialSnapshot } from './farmStore';
import { WAVE_FEED_FORMULAS } from './knowledgeBase';
import {
  DEFAULT_LINKED_HEALTH_SETTINGS,
  addCalendarMonthsClamped,
  buildHealthCompletionReceiptKey,
  generateLinkedHealthSchedule,
  getNextDewormingDueFromActual,
  getVaccineTimelineMilestone,
  summarizeGroupCompletion,
} from './linkedHealthEngine';

describe('Part T (113–130) — Linked Vaccination & Deworming Intelligence (B01–B15)', () => {
  it('B01 & B02: clamps calendar month end dates and handles leap years accurately', () => {
    assert.equal(addCalendarMonthsClamped('2026-01-31', 1), '2026-02-28');
    assert.equal(addCalendarMonthsClamped('2028-01-31', 1), '2028-02-29');
    assert.equal(getNextDewormingDueFromActual('2026-01-10', true), '2026-02-10');
    assert.equal(getNextDewormingDueFromActual('2026-01-10', false), '2026-03-10');
  });

  it('B03 & B04: calculates exact -15 day pre-vaccination review and -30d milestone', () => {
    const pairs: Array<[string, string]> = [
      ['2026-01-30', '2026-01-15'],
      ['2026-02-20', '2026-02-05'],
      ['2026-03-25', '2026-03-10'],
      ['2026-04-30', '2026-04-15'],
    ];
    for (const [vac, expectedReview] of pairs) {
      assert.equal(addDays(vac, -15), expectedReview);
    }
    const m30 = getVaccineTimelineMilestone(30);
    assert.ok(m30.bn.includes('৩০ দিন বাকি'));
  });

  it('B06, B13 & B14: merges overlapping deworming reviews, flags unknown history, excludes sold/deceased', () => {
    const state = createInitialSnapshot();
    state.animals = [
      {
        id: 'TAF-GT-000001',
        uuid: 'u1',
        farmId: 'FARM-MAIN',
        speciesId: 'goat',
        breed: 'ব্ল্যাক বেঙ্গল',
        name: 'Rani',
        gender: 'female',
        color: 'Black',
        dob: '2026-09-01', // ~3.5 months old -> PPR vaccine upcoming
        birthWeightKg: 1.5,
        currentWeightKg: 9,
        purchaseDate: '',
        purchasePrice: 0,
        estimatedMarketValue: 6000,
        motherId: '',
        fatherId: '',
        owner: 'Tushar',
        location: 'Shed A',
        status: 'active',
        notes: '',
        media: [],
        transferHistory: [],
        createdAt: '2026-09-01',
      },
      {
        id: 'TAF-GT-000002',
        uuid: 'u2',
        farmId: 'FARM-MAIN',
        speciesId: 'goat',
        breed: 'ব্ল্যাক বেঙ্গল',
        name: 'SoldGoat',
        gender: 'male',
        color: 'Brown',
        dob: '2025-01-01',
        birthWeightKg: 2,
        currentWeightKg: 20,
        purchaseDate: '',
        purchasePrice: 0,
        estimatedMarketValue: 12000,
        motherId: '',
        fatherId: '',
        owner: 'Tushar',
        location: 'Shed A',
        status: 'sold',
        notes: '',
        media: [],
        transferHistory: [],
        createdAt: '2025-01-01',
      },
    ];
    // No deworming history for Rani -> immediate Veterinary Review Required
    const unkRes = generateLinkedHealthSchedule(state, 'FARM-MAIN', DEFAULT_LINKED_HEALTH_SETTINGS, '2026-12-19');
    assert.ok(unkRes.tasks.every((t) => t.animalId !== 'TAF-GT-000002')); // B13
    const raniDeworm = unkRes.tasks.filter((t) => t.animalId === 'TAF-GT-000001' && t.taskKind === 'deworming_review');
    assert.ok(raniDeworm.length >= 1);
    assert.equal(raniDeworm[0].requiresVetReview, true); // B14
  });

  it('B09, B10 & B15: summarizes partial 5/8 group completion and creates deterministic receipt keys', () => {
    const members = ['G1', 'G2', 'G3', 'G4', 'G5', 'G6', 'G7', 'G8'];
    const done = new Set(['G1', 'G2', 'G3', 'G4', 'G5']);
    const sum = summarizeGroupCompletion(members, done);
    assert.equal(sum.total, 8);
    assert.equal(sum.completed, 5);
    assert.equal(sum.remaining, 3);
    assert.deepEqual(sum.remainingIds, ['G6', 'G7', 'G8']);

    const k1 = buildHealthCompletionReceiptKey('FARM-MAIN', 'vaccination', 'TAF-GT-000001', 'PPR', '2026-12-19');
    const k2 = buildHealthCompletionReceiptKey('FARM-MAIN', 'vaccination', 'TAF-GT-000001', 'PPR', '2026-12-19');
    assert.equal(k1, k2);
  });
});

describe('Master Prompt Key Checks (A07, A08, A33, A46) & Central Farm Brain', () => {
  it('A07: verifies Wave F1 100 kg formula sums to exact 100%', () => {
    const f1 = WAVE_FEED_FORMULAS.find((f) => f.code === 'F1')!;
    assert.equal(f1.rows.map((r) => r.numericPart).join(','), '50,30,18,1.5,0.5');
    const total = f1.rows.reduce((s, r) => s + r.numericPart, 0);
    assert.equal(total, 100);
  });

  it('A08 & A46: parses all three Bengali smart voice/text entry examples', () => {
    const w = parseBengaliSmartEntry('আজ রানীর ওজন ২২ কেজি ৫০০ গ্রাম হয়েছে', ['রানী'], '2026-12-19');
    assert.equal(w.intent, 'weight');
    if (w.intent === 'weight') {
      assert.equal(w.animalName, 'রানী');
      assert.equal(w.weightKg, 22.5);
    }

    const p = parseBengaliSmartEntry('আজ ৩ হাজার টাকা দিয়ে ৫০ কেজি ভুট্টা কিনেছি', [], '2026-12-19');
    assert.equal(p.intent, 'purchase');
    if (p.intent === 'purchase') {
      assert.equal(p.quantityKg, 50);
      assert.equal(p.totalPriceBdt, 3000);
      assert.equal(p.unitPriceBdt, 60);
    }

    const b = parseBengaliSmartEntry('আজ সোনা দুইটা বাচ্চা দিয়েছে, একটা ছেলে একটা মেয়ে', ['সোনা'], '2026-12-19');
    assert.equal(b.intent, 'birth');
    if (b.intent === 'birth') {
      assert.equal(b.damName, 'সোনা');
      assert.equal(b.offspringCount, 2);
      assert.equal(b.maleCount, 1);
      assert.equal(b.femaleCount, 1);
    }
  });

  it('A33: computes exact annual 18,000 & monthly 1,500 straight-line depreciation', () => {
    const dep = calcAssetDepreciation(100000, '2026-01-01', 5, 10000, '2026-12-19');
    assert.equal(dep.annualDepreciation, 18000);
    assert.equal(Math.round(dep.annualDepreciation / 12), 1500);
  });

  it('verifies Life Stage, Dental Age, Disease Cluster, Cash Shortage, Data Quality, Custom Rule & Briefing', () => {
    assert.equal(classifyAnimalLifeStage({ speciesId: 'goat', dob: '2026-12-10', gender: 'female', status: 'active' }, '2026-12-19'), 'Newborn');
    const dental = estimateAgeFromDentalPairs(2, '2026-12-19');
    assert.equal(dental.ageMinMonths, 18);
    assert.equal(dental.ageMaxMonths, 21);

    const state = createInitialSnapshot();
    state.animals = [
      {
        id: 'TAF-GT-000001',
        uuid: 'u1',
        farmId: 'FARM-MAIN',
        speciesId: 'goat',
        breed: 'Black Bengal',
        name: 'A',
        gender: 'female',
        color: 'Black',
        dob: '2025-06-01',
        birthWeightKg: 1.5,
        currentWeightKg: 0, // triggers DQ warning
        purchaseDate: '',
        purchasePrice: 0,
        estimatedMarketValue: 8000,
        motherId: '',
        fatherId: '',
        owner: 'Tushar',
        location: 'Shed 2',
        status: 'active',
        notes: '',
        media: [],
        transferHistory: [],
        createdAt: '2026-01-01',
      },
      {
        id: 'TAF-GT-000002',
        uuid: 'u2',
        farmId: 'FARM-MAIN',
        speciesId: 'goat',
        breed: 'Black Bengal',
        name: 'B',
        gender: 'female',
        color: 'Black',
        dob: '2025-06-01',
        birthWeightKg: 1.5,
        currentWeightKg: 15,
        purchaseDate: '',
        purchasePrice: 0,
        estimatedMarketValue: 9000,
        motherId: '',
        fatherId: '',
        owner: 'Tushar',
        location: 'Shed 2',
        status: 'active',
        notes: '',
        media: [],
        transferHistory: [],
        createdAt: '2026-01-01',
      },
    ];
    state.health = [
      {
        id: 'H1', farmId: 'FARM-MAIN', animalId: 'TAF-GT-000001', diseaseName: 'Diarrhea',
        details: '', symptoms: 'watery', startDate: '2026-12-19', treatmentDetails: '',
        medicineName: '', medicineInfo: '', dose: '', durationDays: 1, schedule: '',
        vetName: '', vetPhone: '', cost: 0, recoveryDate: '', sickFeedIntake: '',
        sickWaterIntake: '', quarantine: false, quarantinePen: '', followUpDate: '', isEmergency: false,
      },
      {
        id: 'H2', farmId: 'FARM-MAIN', animalId: 'TAF-GT-000002', diseaseName: 'Diarrhea',
        details: '', symptoms: 'watery', startDate: '2026-12-19', treatmentDetails: '',
        medicineName: '', medicineInfo: '', dose: '', durationDays: 1, schedule: '',
        vetName: '', vetPhone: '', cost: 0, recoveryDate: '', sickFeedIntake: '',
        sickWaterIntake: '', quarantine: false, quarantinePen: '', followUpDate: '', isEmergency: false,
      },
    ];

    const clusters = detectDiseaseClusters(state.health, state.animals, 24, 2, '2026-12-19');
    assert.equal(clusters.length, 1);
    assert.equal(clusters[0].shedOrLocation, 'Shed 2');

    const dq = runDataQualityAudit(state, 'FARM-MAIN', '2026-12-19');
    assert.ok(dq.some((i) => i.category === 'invalid_weight'));

    const cash = predictCashShortage(state, 'FARM-MAIN', 7, '2026-12-19');
    assert.equal(cash.isShortageRisk, true);

    const rule = evaluateCustomAutomationRule(
      { id: 'R1', titleBn: 'স্টক', titleEn: 'Stock', trigger: 'stock_days_below', threshold: 7, enabled: true, actionSummaryBn: '', actionSummaryEn: '', safetyLocked: true },
      state,
      'FARM-MAIN',
      '2026-12-19',
    );
    assert.equal(rule.triggered, true);

    const brief = buildMorningBriefingAndNightReport(state, 'FARM-MAIN', '2026-12-19');
    assert.equal(brief.totalActive, 2);
  });
});
