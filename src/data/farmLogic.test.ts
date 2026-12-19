import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

// Minimal in-memory localStorage polyfill for Node.js unit tests
const memoryStorage = new Map<string, string>();
if (typeof globalThis.localStorage === 'undefined') {
  Object.defineProperty(globalThis, 'localStorage', {
    value: {
      getItem: (k: string) => (memoryStorage.has(k) ? memoryStorage.get(k)! : null),
      setItem: (k: string, v: string) => {
        memoryStorage.set(k, String(v));
      },
      removeItem: (k: string) => {
        memoryStorage.delete(k);
      },
      clear: () => {
        memoryStorage.clear();
      },
    },
    configurable: true,
  });
}

import { DEFAULT_SPECIES } from './farmTypes';
import {
  GOAT_FATTENING_REFERENCE_FORMULA,
  calcAnimalAdgAndProjection,
  calcAssetDepreciation,
  calcDairySummary,
  calcExpectedDelivery,
  calcFarmManagementScore,
  calcFeedFormulaMetrics,
  calcFinanceSummary,
  calcNonDoubleCountedPoultryTotal,
  calcWaterDailyRequirement,
  detectInbreedingRisk,
  formatBDTLocalized,
  formatDateLocalized,
  getActiveWithdrawalWarnings,
  parseDelimitedImport,
  scaleFeedFormulaBatch,
  toBengaliDigits,
  validateFeedFormulaTotals,
} from './farmCalculators';
import {
  applyVaccinationWithInventoryAndFinance,
  createInitialSnapshot,
  createOffspringProfilesFromBreeding,
  exportEncryptedZipBackup,
  generateFarmAlerts,
  generateNextAnimalIdentity,
  importZipBackup,
  moveCollectionItemToTrash,
  normalizeLoadedSnapshot,
  runMidnightRollover,
  saveFarmState,
} from './farmStore';
import {
  buildVaccinationRecordFromAutoItem,
  calcVaccineInventoryPlan,
  computeDobFromAge,
  generateAutoVaccineSchedule,
  groupAutoVaccineItems,
} from './vaccinationScheduler';
import {
  answerOfflineFarmQuery,
  buildDailyFarmAiSummary,
} from './offlineAiEngine';
import {
  createMasterPin,
  evaluatePinCreationMatch,
  isValidPinFormat,
  verifyMasterPin,
} from './farmSecurity';

describe('Localization & Formatting Helpers', () => {
  it('converts ASCII digits to Bengali numerals and formats localized BDT & dates', () => {
    assert.equal(toBengaliDigits('8,50,000'), '৮,৫০,০০০');
    assert.equal(formatBDTLocalized(850000, 'bn'), '৳ ৮,৫০,০০০');
    assert.equal(formatBDTLocalized(850000, 'en'), '৳ 8,50,000');
    assert.equal(formatDateLocalized('2026-12-05', 'bn'), '০৫-১২-২০২৬');
    assert.equal(formatDateLocalized('2026-12-05', 'en'), '05-12-2026');
  });
});

describe('Livestock & Poultry Calculators', () => {
  it('calculates gestation delivery dates per species', () => {
    assert.equal(calcExpectedDelivery('2026-01-01', 'goat', DEFAULT_SPECIES), '2026-05-31');
    assert.equal(calcExpectedDelivery('2026-01-01', 'cattle', DEFAULT_SPECIES), '2026-10-11');
  });

  it('detects inbreeding risks for self, parent-offspring, and half-siblings', () => {
    const base = createInitialSnapshot();
    const sire = {
      id: 'TAF-GT-000001',
      uuid: 'u1',
      farmId: 'FARM-MAIN',
      speciesId: 'goat',
      breed: 'Black Bengal',
      name: 'King',
      gender: 'male' as const,
      color: 'Black',
      dob: '2023-01-01',
      birthWeightKg: 2,
      currentWeightKg: 35,
      purchaseDate: '',
      purchasePrice: 0,
      estimatedMarketValue: 20000,
      motherId: '',
      fatherId: '',
      owner: 'Tushar',
      location: 'Shed A',
      status: 'active' as const,
      notes: '',
      media: [],
      transferHistory: [],
      createdAt: '2026-01-01',
    };
    const daughter = {
      ...sire,
      id: 'TAF-GT-000002',
      uuid: 'u2',
      name: 'Rani',
      gender: 'female' as const,
      fatherId: 'TAF-GT-000001',
    };
    const unrelatedSire = {
      ...sire,
      id: 'TAF-GT-000003',
      uuid: 'u3',
      name: 'Boer Duke',
    };
    const riskParent = detectInbreedingRisk(daughter.id, sire.id, [sire, daughter, unrelatedSire]);
    assert.equal(riskParent.hasRisk, true);
    const noRisk = detectInbreedingRisk(daughter.id, unrelatedSire.id, [sire, daughter, unrelatedSire]);
    assert.equal(noRisk.hasRisk, false);
    assert.ok(base.speciesCatalog.length >= 10);
  });

  it('keeps permanent animal IDs monotonic even after trash deletion', () => {
    let state = createInitialSnapshot();
    const id1 = generateNextAnimalIdentity(state, 'goat');
    assert.equal(id1.id, 'TAF-GT-000001');
    state = {
      ...state,
      animalIdCounters: { ...state.animalIdCounters, [id1.code]: id1.seq },
      animals: [
        {
          id: id1.id,
          uuid: id1.uuid,
          farmId: state.activeFarmId,
          speciesId: 'goat',
          breed: 'Black Bengal',
          name: 'G1',
          gender: 'female',
          color: '',
          dob: '',
          birthWeightKg: 0,
          currentWeightKg: 20,
          purchaseDate: '',
          purchasePrice: 12000,
          estimatedMarketValue: 15000,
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
      ],
    };
    state = moveCollectionItemToTrash(state, 'animals', id1.id, 'G1');
    const id2 = generateNextAnimalIdentity(state, 'goat');
    assert.equal(id2.id, 'TAF-GT-000002');
  });

  it('avoids poultry double-counting when individual bird is linked to an active batch', () => {
    const animals = [
      {
        id: 'TAF-CK-000001',
        uuid: 'u-ck1',
        farmId: 'FARM-MAIN',
        speciesId: 'chicken',
        breed: 'Layer',
        name: 'Hen-1',
        gender: 'female' as const,
        color: '',
        dob: '',
        birthWeightKg: 0,
        currentWeightKg: 1.8,
        purchaseDate: '',
        purchasePrice: 300,
        estimatedMarketValue: 500,
        motherId: '',
        fatherId: '',
        owner: 'Tushar',
        location: 'Coop 1',
        status: 'active' as const,
        linkedBatchId: 'BATCH-1',
        notes: '',
        media: [],
        transferHistory: [],
        createdAt: '2026-01-01',
      },
      {
        id: 'TAF-DK-000001',
        uuid: 'u-dk1',
        farmId: 'FARM-MAIN',
        speciesId: 'duck',
        breed: 'Desi',
        name: 'Standalone Duck',
        gender: 'female' as const,
        color: '',
        dob: '',
        birthWeightKg: 0,
        currentWeightKg: 2.1,
        purchaseDate: '',
        purchasePrice: 400,
        estimatedMarketValue: 600,
        motherId: '',
        fatherId: '',
        owner: 'Tushar',
        location: 'Pond',
        status: 'active' as const,
        notes: '',
        media: [],
        transferHistory: [],
        createdAt: '2026-01-01',
      },
    ];
    const batches = [
      {
        id: 'BATCH-1',
        farmId: 'FARM-MAIN',
        batchCode: 'LAY-01',
        speciesId: 'chicken',
        birdType: 'Layer' as const,
        breed: 'Lohmann',
        startDate: '2026-01-01',
        initialCount: 200,
        purchaseCost: 20000,
        biosecurityNotes: '',
        status: 'active' as const,
        saleRevenue: 0,
      },
    ];
    const dailyLogs = [
      {
        id: 'PL-1',
        farmId: 'FARM-MAIN',
        batchId: 'BATCH-1',
        date: '2026-01-10',
        feedKg: 20,
        feedCost: 1100,
        avgWeightKg: 1.5,
        mortalityCount: 5,
        tempC: 27,
        humidityPct: 65,
        medicineCost: 0,
        notes: '',
      },
    ];
    // 195 alive from BATCH-1 + 1 standalone duck = 196 (Hen-1 is linked to BATCH-1 so not double counted)
    assert.equal(calcNonDoubleCountedPoultryTotal(animals, batches, dailyLogs), 196);
  });

  it('computes 3-shift dairy summary, weightGainPct, feed formula metrics, and finance deduplication', () => {
    const dairy = calcDairySummary([
      {
        id: 'D-1',
        farmId: 'FARM-MAIN',
        animalId: 'TAF-CT-000001',
        date: '2026-12-01',
        morningLiters: 8,
        noonLiters: 4,
        eveningLiters: 6,
        soldLiters: 14,
        calfConsumedLiters: 2,
        familyConsumedLiters: 1.5,
        spoiledLiters: 0.5,
        pricePerLiter: 80,
        productionCost: 540,
        buyerName: 'Rahim',
        paidAmount: 1000,
        lactationStage: 'Peak',
      },
    ]);
    assert.equal(dairy.totalLiters, 18);
    assert.equal(dairy.calfConsumedLiters, 2);
    assert.equal(dairy.familyConsumedLiters, 1.5);
    assert.equal(dairy.spoiledLiters, 0.5);
    assert.equal(dairy.totalRevenue, 1120);
    assert.equal(dairy.totalDue, 120);
    assert.equal(dairy.costPerLiter, 30);

    const growth = calcAnimalAdgAndProjection(
      {
        id: 'TAF-GT-000001',
        uuid: 'u1',
        farmId: 'FARM-MAIN',
        speciesId: 'goat',
        breed: 'Boer',
        name: 'Hero',
        gender: 'male',
        color: '',
        dob: '2026-01-01',
        birthWeightKg: 4,
        currentWeightKg: 10,
        purchaseDate: '',
        purchasePrice: 0,
        estimatedMarketValue: 0,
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
      [
        {
          id: 'W-1',
          farmId: 'FARM-MAIN',
          animalId: 'TAF-GT-000001',
          date: '2026-01-31',
          weightKg: 10,
          feedUsedKg: 10,
          feedCost: 600,
          notes: '',
        },
      ],
    );
    assert.equal(growth.totalGainKg, 6);
    assert.equal(growth.weightGainPct, 150);
    assert.equal(growth.adgGramsPerDay, 200);

    const fm = calcFeedFormulaMetrics([
      { percent: 60, proteinPct: 10, energyKcalPerKg: 3200, costPerKg: 45, dryMatterPct: 88 },
      { percent: 40, proteinPct: 25, energyKcalPerKg: 2600, costPerKg: 55, dryMatterPct: 90 },
    ]);
    assert.equal(fm.pctSum, 100);
    assert.equal(fm.protein, 16);
    assert.equal(Math.round(fm.dryMatterPct * 10) / 10, 88.8);

    const fin = calcFinanceSummary(
      [
        {
          id: 'F-1',
          farmId: 'FARM-MAIN',
          kind: 'expense',
          category: 'পশু ক্রয়',
          description: 'Animal purchase',
          amount: 15000,
          paidAmount: 15000,
          date: '2026-01-01',
          party: '',
          linkedAnimalId: 'TAF-GT-000001',
          sourceModule: 'animals',
          sourceRecordId: 'TAF-GT-000001',
          status: 'paid',
        },
      ],
      [
        {
          id: 'TAF-GT-000001',
          uuid: 'u1',
          farmId: 'FARM-MAIN',
          speciesId: 'goat',
          breed: 'Boer',
          name: 'Hero',
          gender: 'male',
          color: '',
          dob: '2026-01-01',
          birthWeightKg: 4,
          currentWeightKg: 10,
          purchaseDate: '2026-01-01',
          purchasePrice: 15000,
          estimatedMarketValue: 20000,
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
      ],
      [],
    );
    // Purchase must NOT be double counted in totalInvestment
    assert.equal(fin.totalInvestment, 15000);
  });

  it('creates sequential offspring animal profiles from breeding records', () => {
    let state = createInitialSnapshot();
    state = {
      ...state,
      animals: [
        {
          id: 'TAF-GT-000001',
          uuid: 'dam-uuid',
          farmId: 'FARM-MAIN',
          speciesId: 'goat',
          breed: 'Black Bengal',
          name: 'Shyama',
          gender: 'female',
          color: 'Black',
          dob: '2024-01-01',
          birthWeightKg: 1.5,
          currentWeightKg: 24,
          purchaseDate: '',
          purchasePrice: 0,
          estimatedMarketValue: 16000,
          motherId: '',
          fatherId: '',
          owner: 'Tushar',
          location: 'Shed B',
          status: 'pregnant',
          notes: '',
          media: [],
          transferHistory: [],
          createdAt: '2025-01-01',
        },
      ],
      breeding: [
        {
          id: 'BRD-1',
          farmId: 'FARM-MAIN',
          speciesId: 'goat',
          damId: 'TAF-GT-000001',
          sireId: 'TAF-GT-000002',
          heatDate: '2026-01-01',
          nextHeatDate: '2026-01-22',
          breedingDate: '2026-01-01',
          expectedDeliveryDate: '2026-05-31',
          isPregnant: true,
          outcome: 'success',
          birthDate: '2026-05-30',
          offspringCount: 2,
          offspringGenders: '1M, 1F',
          offspringBirthWeightKg: 1.4,
          offspringIds: [],
          notes: '',
        },
      ],
    };
    const { nextState, createdAnimals } = createOffspringProfilesFromBreeding(state, 'BRD-1', [
      { gender: 'male', birthWeightKg: 1.5 },
      { gender: 'female', birthWeightKg: 1.3 },
    ]);
    assert.equal(createdAnimals.length, 2);
    assert.equal(createdAnimals[0].id, 'TAF-GT-000002');
    assert.equal(createdAnimals[1].id, 'TAF-GT-000003');
    assert.equal(createdAnimals[0].motherId, 'TAF-GT-000001');
    assert.equal(createdAnimals[0].fatherId, 'TAF-GT-000002');
    assert.equal(nextState.breeding[0].offspringIds.length, 2);
    assert.equal(nextState.animals.find((a) => a.id === 'TAF-GT-000001')?.status, 'active');
  });
});

describe('Master Security PIN & PBKDF2 Verification', () => {
  it('validates PIN creation match, hashes with PBKDF2, and verifies PIN', async () => {
    localStorage.clear();
    assert.equal(isValidPinFormat('1234'), true);
    assert.equal(isValidPinFormat('12345'), false);
    assert.equal(evaluatePinCreationMatch('1234', '1234', 'en').status, 'match');
    assert.equal(evaluatePinCreationMatch('1234', '1235', 'en').status, 'mismatch');

    const created = await createMasterPin({ pin: '2468', confirmPin: '2468' });
    assert.equal(created.ok, true);
    assert.ok(created.recoveryCode?.startsWith('TAF-'));

    const good = await verifyMasterPin('2468');
    assert.equal(good.ok, true);

    const bad = await verifyMasterPin('9999');
    assert.equal(bad.ok, false);
    assert.equal(bad.attemptsLeft, 4);
  });
});

describe('Storage Quota Recovery & Snapshot Normalization', () => {
  it('evicts non-critical cache on QuotaExceededError without throwing', () => {
    localStorage.clear();
    localStorage.setItem('tushar_agro_weather_cache_v1', 'cached-weather');
    const origSetItem = localStorage.setItem;
    let weatherEvicted = false;

    try {
      Object.defineProperty(localStorage, 'setItem', {
        configurable: true,
        value: (k: string, v: string) => {
          if (k === 'tushar_agro_farm_v2' && memoryStorage.has('tushar_agro_weather_cache_v1')) {
            const err = new Error('QuotaExceededError');
            err.name = 'QuotaExceededError';
            throw err;
          }
          memoryStorage.set(k, String(v));
        },
      });

      const snap = createInitialSnapshot();
      saveFarmState(snap);
      weatherEvicted = !memoryStorage.has('tushar_agro_weather_cache_v1');
      assert.equal(weatherEvicted, true);
      assert.ok(memoryStorage.has('tushar_agro_farm_v2'));
    } finally {
      Object.defineProperty(localStorage, 'setItem', {
        configurable: true,
        value: origSetItem,
      });
    }
  });

  it('normalizes malformed imported snapshots safely', () => {
    const normalized = normalizeLoadedSnapshot({
      animals: undefined,
      security: {
        appPinHash: 'leaked',
        editPinHash: 'leaked',
        deletePinHash: 'leaked',
        pinConfigured: false,
        appLockEnabled: false,
        editPinEnabled: false,
        deletePinEnabled: false,
        autoLockMinutes: 5,
        activeRole: 'admin',
      },
    });
    assert.equal(normalized.security.appPinHash, '');
    assert.equal(normalized.security.editPinEnabled, true);
    assert.equal(normalized.security.deletePinEnabled, true);
    assert.ok(Array.isArray(normalized.animals));
  });
});

describe('Expanded Species, Withdrawal Safety, Management Score & CSV Parser', () => {
  it('supports horse, turkey, and goose with unique HR/TK/GS ID prefixes', () => {
    const ids = DEFAULT_SPECIES.map((s) => s.id);
    assert.ok(ids.includes('horse'));
    assert.ok(ids.includes('turkey'));
    assert.ok(ids.includes('goose'));

    const snap = createInitialSnapshot();
    const hr = generateNextAnimalIdentity(snap, 'horse');
    const tk = generateNextAnimalIdentity(snap, 'turkey');
    const gs = generateNextAnimalIdentity(snap, 'goose');
    assert.equal(hr.id, 'TAF-HR-000001');
    assert.equal(tk.id, 'TAF-TK-000001');
    assert.equal(gs.id, 'TAF-GS-000001');
  });

  it('tracks medicine & vaccine withdrawal periods and computes 0-100 Farm Management Score', () => {
    const warnings = getActiveWithdrawalWarnings(
      'TAF-GT-000001',
      [
        {
          id: 'H1',
          farmId: 'farm-1',
          animalId: 'TAF-GT-000001',
          diseaseName: 'Fever',
          details: '',
          symptoms: '',
          startDate: '2026-12-10',
          treatmentDetails: '',
          medicineName: 'Oxytetracycline',
          withdrawalDays: 14,
          medicineInfo: '',
          dose: '2ml',
          durationDays: 3,
          schedule: 'Once daily',
          vetName: '',
          vetPhone: '',
          cost: 200,
          recoveryDate: '',
          sickFeedIntake: '',
          sickWaterIntake: '',
          quarantine: false,
          quarantinePen: '',
          followUpDate: '',
          isEmergency: false,
        },
      ],
      [],
      '2026-12-15',
    );
    assert.equal(warnings.length, 1);
    assert.equal(warnings[0].name, 'Oxytetracycline');
    assert.equal(warnings[0].safeAfterDate, '2026-12-24');
    assert.equal(warnings[0].daysRemaining, 9);

    const expired = getActiveWithdrawalWarnings('TAF-GT-000001', [
      {
        id: 'H1',
        farmId: 'farm-1',
        animalId: 'TAF-GT-000001',
        diseaseName: 'Fever',
        details: '',
        symptoms: '',
        startDate: '2026-12-01',
        treatmentDetails: '',
        medicineName: 'Oxytetracycline',
        withdrawalDays: 7,
        medicineInfo: '',
        dose: '2ml',
        durationDays: 3,
        schedule: 'Once daily',
        vetName: '',
        vetPhone: '',
        cost: 200,
        recoveryDate: '',
        sickFeedIntake: '',
        sickWaterIntake: '',
        quarantine: false,
        quarantinePen: '',
        followUpDate: '',
        isEmergency: false,
      },
    ], [], '2026-12-15');
    assert.equal(expired.length, 0);

    const snap = createInitialSnapshot();
    const audit = calcFarmManagementScore(snap, snap.activeFarmId);
    assert.ok(audit.totalScore >= 0 && audit.totalScore <= 100);
    assert.equal(audit.breakdown.length, 5);
    assert.ok(audit.recommendationsBn.length > 0);
  });

  it('parses quoted CSV fields with internal commas and escaped quotes without splitting', () => {
    const csv = 'name,speciesId,weight,notes\n"Raja, Jr.",goat,42,"Said ""healthy"""\nNawab,cow,320,Qurbani';
    const parsed = parseDelimitedImport(csv);
    assert.deepEqual(parsed.headers, ['name', 'speciesId', 'weight', 'notes']);
    assert.equal(parsed.rows.length, 2);
    assert.equal(parsed.rows[0][0], 'Raja, Jr.');
    assert.equal(parsed.rows[0][3], 'Said "healthy"');
    assert.equal(parsed.rows[1][0], 'Nawab');
  });
});

describe('Automatic Vaccination Scheduler & Alerts', () => {
  it('syncs age (days/months/years) into ISO DOB accurately', () => {
    assert.equal(computeDobFromAge('2026-12-16', 7, 'days'), '2026-12-09');
    assert.equal(computeDobFromAge('2026-12-16', 6, 'months'), '2026-06-16');
    assert.equal(computeDobFromAge('2026-12-16', 2, 'years'), '2024-12-16');
  });

  it('groups eligible animals into March FMD 30 days ahead and keeps unticked animals active', () => {
    const snap = createInitialSnapshot();
    const baseAnimal = {
      farmId: snap.activeFarmId,
      breed: 'Black Bengal',
      gender: 'female' as const,
      color: 'Black',
      birthWeightKg: 1.5,
      currentWeightKg: 18,
      purchaseDate: '',
      purchasePrice: 0,
      estimatedMarketValue: 15000,
      motherId: '',
      fatherId: '',
      owner: 'Tushar',
      location: 'Shed A',
      status: 'active' as const,
      notes: '',
      media: [],
      transferHistory: [],
      createdAt: '2025-01-01',
    };
    const state = {
      ...snap,
      animals: [
        { ...baseAnimal, id: 'TAF-GT-000001', uuid: 'u1', speciesId: 'goat', name: 'রাজা', dob: '2025-01-10' },
        { ...baseAnimal, id: 'TAF-GT-000002', uuid: 'u2', speciesId: 'goat', name: 'রানি', dob: '2025-08-20' },
        { ...baseAnimal, id: 'TAF-GT-000003', uuid: 'u3', speciesId: 'goat', name: 'ছোট্ট', dob: '2027-01-20' },
      ],
    };

    const today = '2027-01-30'; // 30 days before 2027-03-01
    const items = generateAutoVaccineSchedule(state, snap.activeFarmId, { todayIso: today, leadDays: 30 });
    const groups = groupAutoVaccineItems(items);
    const marchFmd = groups.find((g) => g.groupKey === 'VAX|SEASONAL-FMD|2027-03-01');
    assert.ok(marchFmd, 'March FMD group should exist');
    assert.equal(marchFmd.inNotifyWindow, true);
    assert.equal(marchFmd.activeItems.length, 2);
    assert.deepEqual(marchFmd.activeItems.map((i) => i.animalName).sort(), ['রাজা', 'রানি'].sort());

    const alerts = generateFarmAlerts(state, snap.activeFarmId, today);
    const fmdAlert = alerts.find((a) => a.key === 'auto-VAX|SEASONAL-FMD|2027-03-01');
    assert.ok(fmdAlert, 'generateFarmAlerts should surface March FMD 30 days ahead');
    assert.ok(fmdAlert.detailBn.includes('রাজা'));
    assert.ok(fmdAlert.detailBn.includes('রানি'));

    // Tick only Raja
    const rajaItem = marchFmd.activeItems.find((i) => i.animalName === 'রাজা')!;
    const vacRec = buildVaccinationRecordFromAutoItem(rajaItem, 'VAC-1', today);
    assert.equal(vacRec.nextDueDate, '2027-07-29'); // 180-day revaccination (not 30-day booster)

    const nextState = { ...state, vaccinations: [...state.vaccinations, vacRec] };
    const nextDay = '2027-01-31';
    const nextGroups = groupAutoVaccineItems(
      generateAutoVaccineSchedule(nextState, snap.activeFarmId, { todayIso: nextDay, leadDays: 30 }),
    );
    const nextMarch = nextGroups.find((g) => g.groupKey === 'VAX|SEASONAL-FMD|2027-03-01')!;
    assert.equal(nextMarch.activeItems.length, 1);
    assert.equal(nextMarch.activeItems[0].animalName, 'রানি');
    assert.equal(nextMarch.completedItems.length, 1);
    assert.equal(nextMarch.completedItems[0].animalName, 'রাজা');
  });

  it('starts reminders immediately when purchased or newborn vaccine is due in under 30 days', () => {
    const snap = createInitialSnapshot();
    const state = {
      ...snap,
      animals: [
        {
          id: 'TAF-GT-000010',
          uuid: 'u10',
          farmId: snap.activeFarmId,
          speciesId: 'goat',
          breed: 'Black Bengal',
          name: 'হী',
          gender: 'female' as const,
          color: 'Black',
          dob: '2025-12-16',
          birthWeightKg: 0,
          currentWeightKg: 20,
          purchaseDate: '2026-12-16',
          purchasePrice: 12000,
          estimatedMarketValue: 12000,
          motherId: '',
          fatherId: '',
          owner: 'Tushar',
          location: 'Quarantine',
          status: 'quarantine' as const,
          notes: '',
          media: [],
          transferHistory: [],
          createdAt: '2026-12-16',
        },
        {
          id: 'TAF-CK-000001',
          uuid: 'u11',
          farmId: snap.activeFarmId,
          speciesId: 'chicken',
          breed: 'Sonali',
          name: 'সোনালি-১',
          gender: 'female' as const,
          color: 'Gold',
          dob: '2026-12-16',
          birthWeightKg: 0.04,
          currentWeightKg: 0.04,
          purchaseDate: '',
          purchasePrice: 0,
          estimatedMarketValue: 50,
          motherId: '',
          fatherId: '',
          owner: 'Tushar',
          location: 'Brooder',
          status: 'active' as const,
          notes: '',
          media: [],
          transferHistory: [],
          createdAt: '2026-12-16',
        },
      ],
    };

    const items = generateAutoVaccineSchedule(state, snap.activeFarmId, { todayIso: '2026-12-16', leadDays: 30 });
    const boughtPpr = items.find((i) => i.animalId === 'TAF-GT-000010' && i.vaccineId === 'VAC-GT-PPR');
    assert.ok(boughtPpr);
    assert.equal(boughtPpr.dueDate, '2026-12-23');
    assert.equal(boughtPpr.startNotifyDate, '2026-12-16');
    assert.equal(boughtPpr.inNotifyWindow, true);
    assert.equal(boughtPpr.requiresVetVerification, true);

    const chickBcrdv = items.find((i) => i.animalId === 'TAF-CK-000001' && i.vaccineId === 'VAC-CK-BCRDV');
    assert.ok(chickBcrdv);
    assert.equal(chickBcrdv.dueDate, '2026-12-21');
    assert.equal(chickBcrdv.startNotifyDate, '2026-12-16');
    assert.equal(chickBcrdv.inNotifyWindow, true);
    assert.ok(chickBcrdv.reasonBn.length > 10);

    // Per-animal VET_VERIFY snooze on purchased animals without DOB
    const noDobState = {
      ...snap,
      animals: [
        { ...state.animals[0], id: 'TAF-GT-000020', uuid: 'u20', name: 'কালু', dob: '', purchaseDate: '2026-12-16', createdAt: '2026-12-16T08:00:00Z' },
        { ...state.animals[0], id: 'TAF-GT-000021', uuid: 'u21', name: 'ধলু', dob: '', purchaseDate: '2026-12-16', createdAt: '2026-12-16T08:00:00Z' },
      ],
      snoozedAlerts: {
        'auto-VAX|VET_VERIFY|TAF-GT-000020|2026-12-19': '2027-01-15',
      },
    };
    const noDobItems = generateAutoVaccineSchedule(noDobState, snap.activeFarmId, { todayIso: '2026-12-16', leadDays: 30 });
    const kaluVerify = noDobItems.find((i) => i.animalId === 'TAF-GT-000020' && i.vaccineId === 'VET_VERIFY')!;
    const dholuVerify = noDobItems.find((i) => i.animalId === 'TAF-GT-000021' && i.vaccineId === 'VET_VERIFY')!;
    assert.equal(kaluVerify.completed, true);
    assert.equal(dholuVerify.completed, false);
    assert.equal(dholuVerify.startNotifyDate, '2026-12-16');
  });

  it('handles 45d->15d lead window and 10-animal 6/10 partial batch completion cleanly', () => {
    const snap = createInitialSnapshot();
    const goats = Array.from({ length: 10 }, (_, idx) => ({
      id: `TAF-GT-${String(idx + 1).padStart(6, '0')}`,
      uuid: `u-b-${idx + 1}`,
      farmId: snap.activeFarmId,
      speciesId: 'goat',
      breed: 'Black Bengal',
      name: `ছাগল-${idx + 1}`,
      gender: 'female' as const,
      color: 'Black',
      dob: '2026-01-01', // PPR eligible at +90d = 2026-04-01
      birthWeightKg: 1.5,
      currentWeightKg: 10,
      purchaseDate: '',
      purchasePrice: 0,
      estimatedMarketValue: 9000,
      motherId: '',
      fatherId: '',
      owner: 'Tushar',
      location: 'Shed A',
      status: 'active' as const,
      notes: '',
      media: [],
      transferHistory: [],
      createdAt: '2026-01-01',
    }));

    // 45 days before 2026-04-01 is 2026-02-15 -> leadDays=45 puts startNotifyDate at 2026-02-15
    const beforeLead = generateAutoVaccineSchedule(
      { ...snap, animals: goats },
      snap.activeFarmId,
      { todayIso: '2026-02-14', leadDays: 45 },
    ).filter((i) => i.vaccineId === 'VAC-GT-PPR');
    assert.equal(beforeLead.length, 10);
    assert.equal(beforeLead[0].startNotifyDate, '2026-02-15');
    assert.equal(beforeLead[0].inNotifyWindow, false);

    // Simulate 6/10 completed on 2026-04-01
    const vacs = goats.slice(0, 6).map((g, i) => ({
      id: `VAC-BATCH-${i}`,
      farmId: snap.activeFarmId,
      targetType: 'animal' as const,
      targetId: g.id,
      vaccineId: 'VAC-GT-PPR',
      vaccineName: 'PPR টিকা',
      date: '2026-04-01',
      nextDueDate: '2027-04-01',
      cost: 10,
      doseNumber: 1,
      notes: '',
    }));

    const afterPartial = generateAutoVaccineSchedule(
      { ...snap, animals: goats, vaccinations: vacs },
      snap.activeFarmId,
      { todayIso: '2026-04-02', leadDays: 30 },
    );
    const pprOverdue = afterPartial.filter((i) => i.vaccineId === 'VAC-GT-PPR' && i.dueDate === '2026-04-01' && !i.completed);
    assert.equal(pprOverdue.length, 4);
    assert.equal(pprOverdue[0].isOverdue, true);
  });
});

describe('Tushar Green Agro Parity: Feed Validation, Inventory, Finance, Rollover & Offline AI', () => {
  it('flags Goat Fattening 97kg vs 100kg (3kg shortfall) and scales proportionally without silent padding', () => {
    assert.equal(GOAT_FATTENING_REFERENCE_FORMULA.actualTotalKg, 97);
    assert.equal(GOAT_FATTENING_REFERENCE_FORMULA.claimedTotalKg, 100);
    assert.equal(GOAT_FATTENING_REFERENCE_FORMULA.discrepancyKg, 3);
    assert.equal(GOAT_FATTENING_REFERENCE_FORMULA.verificationStatus, 'unverified_reference');

    const validation = validateFeedFormulaTotals(
      GOAT_FATTENING_REFERENCE_FORMULA.ingredients.map((i) => ({ percent: i.kgForBatch })),
      GOAT_FATTENING_REFERENCE_FORMULA.claimedTotalKg,
    );
    assert.equal(validation.sum, 97);
    assert.equal(validation.discrepancy, 3);
    assert.equal(validation.isValid, false);

    const scaled = scaleFeedFormulaBatch(
      GOAT_FATTENING_REFERENCE_FORMULA.ingredients.map((i) => ({
        name: i.nameBn,
        percent: i.kgForBatch,
        costPerKg: i.costPerKg,
      })),
      50,
    );
    const scaledSum = scaled.reduce((s, r) => s + r.scaledKg, 0);
    assert.ok(Math.abs(scaledSum - 50) <= 0.1);
  });

  it('excludes expired vaccine lots in inventory planner and enforces idempotent vaccination deduction', () => {
    const snap = createInitialSnapshot();
    const goat = {
      id: 'TAF-GT-000001',
      uuid: 'u-p1',
      farmId: snap.activeFarmId,
      speciesId: 'goat',
      breed: 'Black Bengal',
      name: 'ময়না',
      gender: 'female' as const,
      color: 'Black',
      dob: '2026-01-01',
      birthWeightKg: 1.5,
      currentWeightKg: 12,
      purchaseDate: '',
      purchasePrice: 0,
      estimatedMarketValue: 12000,
      motherId: '',
      fatherId: '',
      owner: 'Tushar',
      location: 'Shed A',
      status: 'active' as const,
      notes: '',
      media: [],
      transferHistory: [],
      createdAt: '2026-01-01',
    };
    const state = {
      ...snap,
      animals: [goat],
      inventory: [
        {
          id: 'INV-VAC-1',
          farmId: snap.activeFarmId,
          name: 'PPR Vaccine Bottle',
          category: 'vaccine' as const,
          quantity: 50,
          unit: 'dose',
          minAlertQty: 10,
          unitCost: 5,
          barcode: '',
          supplierName: '',
          supplierPhone: '',
          purchaseDate: '2026-01-01',
          expiryDate: '2027-01-01',
          location: 'Cold Chain',
          serviceDate: '',
          repairHistory: '',
          notes: '',
        },
        {
          id: 'INV-VAC-EXPIRED',
          farmId: snap.activeFarmId,
          name: 'PPR Expired Stock',
          category: 'vaccine' as const,
          quantity: 100,
          unit: 'dose',
          minAlertQty: 10,
          unitCost: 5,
          barcode: '',
          supplierName: '',
          supplierPhone: '',
          purchaseDate: '2025-06-01',
          expiryDate: '2026-01-15',
          location: 'Cold Chain',
          serviceDate: '',
          repairHistory: '',
          notes: '',
        },
      ],
    };

    const plan = calcVaccineInventoryPlan(state, snap.activeFarmId, 30, '2026-03-20');
    assert.equal(plan.expiredStockCount, 1);
    const pprLine = plan.lines.find((l) => l.vaccineId === 'VAC-GT-PPR');
    assert.ok(pprLine);
    assert.equal(pprLine.usableStockDoses, 50); // Expired 100 doses strictly excluded

    // Idempotent vaccination application: calling twice with same idempotencyKey deducts stock & finance once
    const rec = {
      id: 'VAC-IDEM-1',
      farmId: snap.activeFarmId,
      targetType: 'animal' as const,
      targetId: goat.id,
      vaccineId: 'VAC-GT-PPR',
      vaccineName: 'PPR টিকা',
      date: '2026-03-20',
      nextDueDate: '2027-03-20',
      cost: 120,
      inventoryId: 'INV-VAC-1',
      qtyUsed: 2,
      idempotencyKey: 'KEY-PPR-1',
      notes: '',
    };
    const once = applyVaccinationWithInventoryAndFinance(state, rec);
    const twice = applyVaccinationWithInventoryAndFinance(once, rec);
    assert.equal(once.vaccinations.length, 1);
    assert.equal(twice.vaccinations.length, 1);
    assert.equal(twice.inventory.find((i) => i.id === 'INV-VAC-1')!.quantity, 48);
    assert.equal(twice.finance.filter((f) => f.sourceModule === 'vaccination').length, 1);
  });

  it('preserves originalDueDate across midnight rollover when snooze expires and guards insufficient ADG data', () => {
    const snap = createInitialSnapshot();
    const withReminder = {
      ...snap,
      reminderStates: {
        'REM-TEST-1': {
          key: 'REM-TEST-1',
          dueDate: '2026-04-01',
          originalDueDate: '2026-04-01',
          status: 'snoozed' as const,
          snoozedUntilIso: '2026-04-03',
          updatedAt: '2026-04-01T10:00:00',
        },
        'REM-DONE-1': {
          key: 'REM-DONE-1',
          dueDate: '2026-04-01',
          originalDueDate: '2026-04-01',
          status: 'completed' as const,
          updatedAt: '2026-04-01T10:00:00',
        },
      },
    };
    const rolled = runMidnightRollover(withReminder, '2026-04-03');
    assert.ok(rolled.reminderStates);
    assert.equal(rolled.reminderStates['REM-TEST-1'].status, 'overdue');
    assert.equal(rolled.reminderStates['REM-TEST-1'].originalDueDate, '2026-04-01');
    assert.equal(rolled.reminderStates['REM-DONE-1'].status, 'completed');

    // ADG guard with 1 point -> projections null, no crash
    const singlePointAdg = calcAnimalAdgAndProjection(undefined, [
      { id: 'W1', farmId: 'FARM-MAIN', animalId: 'TAF-GT-000001', date: '2026-04-01', weightKg: 14, feedUsedKg: 0, feedCost: 0, notes: '' },
    ]);
    assert.equal(singlePointAdg.hasEnoughData, false);
    assert.equal(singlePointAdg.projected30dWeightKg, null);
    assert.equal(singlePointAdg.projected90dWeightKg, null);

    // Weight drop alert check
    const dropAdg = calcAnimalAdgAndProjection(undefined, [
      { id: 'W1', farmId: 'FARM-MAIN', animalId: 'TAF-GT-000001', date: '2026-03-01', weightKg: 20, feedUsedKg: 0, feedCost: 0, notes: '' },
      { id: 'W2', farmId: 'FARM-MAIN', animalId: 'TAF-GT-000001', date: '2026-04-01', weightKg: 18.5, feedUsedKg: 0, feedCost: 0, notes: '' },
    ]);
    assert.equal(dropAdg.weightDropAlert, true);
    assert.equal(dropAdg.weightDeltaLatestKg, -1.5);
  });

  it('calculates asset depreciation, herd water requirement, and grounded offline AI answers', () => {
    const dep = calcAssetDepreciation(100000, '2025-01-01', 5, 10000, '2026-01-01');
    assert.equal(dep.annualDepreciation, 18000);
    assert.equal(dep.currentBookValue, 82000);

    const snap = createInitialSnapshot();
    const state = {
      ...snap,
      animals: [
        {
          id: 'TAF-CT-000001',
          uuid: 'u-w1',
          farmId: snap.activeFarmId,
          speciesId: 'cattle',
          breed: 'Sahiwal',
          name: 'লালু',
          gender: 'female' as const,
          color: 'Red',
          dob: '2024-01-01',
          birthWeightKg: 22,
          currentWeightKg: 260,
          purchaseDate: '',
          purchasePrice: 0,
          estimatedMarketValue: 95000,
          motherId: '',
          fatherId: '',
          owner: 'Tushar',
          location: 'Shed B',
          status: 'pregnant' as const,
          notes: '',
          media: [],
          transferHistory: [],
          createdAt: '2024-01-01',
        },
        {
          id: 'TAF-GT-000001',
          uuid: 'u-w2',
          farmId: snap.activeFarmId,
          speciesId: 'goat',
          breed: 'Black Bengal',
          name: 'রাজা',
          gender: 'male' as const,
          color: 'Black',
          dob: '2025-01-01',
          birthWeightKg: 1.5,
          currentWeightKg: 24,
          purchaseDate: '',
          purchasePrice: 0,
          estimatedMarketValue: 18000,
          motherId: '',
          fatherId: '',
          owner: 'Tushar',
          location: 'Shed A',
          status: 'active' as const,
          notes: '',
          media: [],
          transferHistory: [],
          createdAt: '2025-01-01',
        },
      ],
    };
    const water = calcWaterDailyRequirement(state.animals, state.speciesCatalog);
    assert.equal(water.totalLitersPerDay, 59);

    const dailyBrief = buildDailyFarmAiSummary(state, snap.activeFarmId, 'bn', '2026-04-01');
    assert.ok(dailyBrief.headline.includes('২টি'));

    const aiReply = answerOfflineFarmQuery(state, snap.activeFarmId, 'আজকের টিকার অবস্থা ও ফর্মুলা কী?', 'bn', '2026-04-01');
    assert.ok(aiReply.answer.length > 20);
    assert.ok(aiReply.answer.includes('৯৭') || aiReply.answer.includes('টিকা') || aiReply.answer.includes('২টি'));
  });
});

describe('Final Audit Edge Cases: Exclusion, Rollover, Immutability & Encrypted Backup', () => {
  it('excludes sold, deceased, and archived animals from automatic vaccine scheduling and prevents duplicate keys', () => {
    const snap = createInitialSnapshot();
    const baseAnimal = {
      farmId: snap.activeFarmId,
      speciesId: 'goat',
      breed: 'Black Bengal',
      gender: 'female' as const,
      color: 'Black',
      dob: '2025-01-01',
      birthWeightKg: 1.5,
      currentWeightKg: 18,
      purchaseDate: '',
      purchasePrice: 0,
      estimatedMarketValue: 14000,
      motherId: '',
      fatherId: '',
      owner: 'Tushar',
      location: 'Shed A',
      notes: '',
      media: [],
      transferHistory: [],
      createdAt: '2025-01-01',
    };
    const state = {
      ...snap,
      animals: [
        { ...baseAnimal, id: 'TAF-GT-000101', uuid: 'u101', name: 'Active Goat', status: 'active' as const },
        { ...baseAnimal, id: 'TAF-GT-000102', uuid: 'u102', name: 'Sold Goat', status: 'sold' as const },
        { ...baseAnimal, id: 'TAF-GT-000103', uuid: 'u103', name: 'Deceased Goat', status: 'deceased' as const },
        { ...baseAnimal, id: 'TAF-GT-000104', uuid: 'u104', name: 'Archived Goat', status: 'active' as const, archived: true },
      ],
    };

    const items = generateAutoVaccineSchedule(state, snap.activeFarmId, { todayIso: '2026-02-15', leadDays: 30 });
    const scheduledIds = new Set(items.map((i) => i.animalId));
    assert.equal(scheduledIds.has('TAF-GT-000101'), true);
    assert.equal(scheduledIds.has('TAF-GT-000102'), false);
    assert.equal(scheduledIds.has('TAF-GT-000103'), false);
    assert.equal(scheduledIds.has('TAF-GT-000104'), false);

    // Every generated item key must be strictly unique (zero duplicates)
    const keys = items.map((i) => i.key);
    assert.equal(keys.length, new Set(keys).size);

    // Running midnight rollover + alert generation multiple times keeps keys unique
    const rolled1 = runMidnightRollover(state, '2026-02-15');
    const rolled2 = runMidnightRollover(rolled1, '2026-02-15');
    const alerts1 = generateFarmAlerts(rolled1, snap.activeFarmId, '2026-02-15');
    const alerts2 = generateFarmAlerts(rolled2, snap.activeFarmId, '2026-02-15');
    assert.equal(alerts1.length, alerts2.length);
    assert.equal(alerts2.length, new Set(alerts2.map((a) => a.key)).size);
  });

  it('transitions scheduled->due_today and viewed->overdue cleanly while preserving originalDueDate across midnight rollover', () => {
    const snap = createInitialSnapshot();
    const state = {
      ...snap,
      reminderStates: {
        'REM-SCHEDULED': {
          key: 'REM-SCHEDULED',
          dueDate: '2026-05-10',
          originalDueDate: '2026-05-10',
          status: 'scheduled' as const,
          updatedAt: '2026-05-09T10:00:00',
        },
        'REM-VIEWED-PAST': {
          key: 'REM-VIEWED-PAST',
          dueDate: '2026-05-09',
          originalDueDate: '2026-05-08',
          status: 'viewed' as const,
          updatedAt: '2026-05-09T10:00:00',
        },
      },
    };
    const rolled = runMidnightRollover(state, '2026-05-10');
    assert.ok(rolled.reminderStates);
    assert.equal(rolled.reminderStates['REM-SCHEDULED'].status, 'due_today');
    assert.equal(rolled.reminderStates['REM-VIEWED-PAST'].status, 'overdue');
    assert.equal(rolled.reminderStates['REM-VIEWED-PAST'].originalDueDate, '2026-05-08');
  });

  it('keeps permanent animal ID immutable across farm/owner transfer history updates', () => {
    let state = createInitialSnapshot();
    const identity = generateNextAnimalIdentity(state, 'cattle');
    const originalId = identity.id;
    assert.equal(originalId, 'TAF-CT-000001');
    const calf = {
      id: originalId,
      uuid: identity.uuid,
      farmId: 'FARM-MAIN',
      speciesId: 'cattle',
      breed: 'Sahiwal',
      name: 'Boshu',
      gender: 'male' as const,
      color: 'Red',
      dob: '2025-06-01',
      birthWeightKg: 20,
      currentWeightKg: 145,
      purchaseDate: '',
      purchasePrice: 0,
      estimatedMarketValue: 65000,
      motherId: '',
      fatherId: '',
      owner: 'Tushar',
      location: 'Shed A',
      status: 'active' as const,
      notes: '',
      media: [],
      transferHistory: [
        {
          date: '2026-02-01',
          from: 'FARM-MAIN',
          to: 'FARM-BRANCH-2',
          note: 'Breeding transfer — Owner transfer keeps ID',
        },
      ],
      createdAt: '2025-06-01',
    };
    state = normalizeLoadedSnapshot({
      ...state,
      animals: [{ ...calf, farmId: 'FARM-BRANCH-2', owner: 'Karim' }],
    });
    assert.equal(state.animals[0].id, originalId);
    assert.equal(state.animals[0].transferHistory.length, 1);
  });

  it('encrypts ZIP backup with AES-256-GCM + SHA-256 and verifies restore with right/wrong passphrase', async () => {
    const snap = createInitialSnapshot();
    const secretState = {
      ...snap,
      animals: [
        {
          id: 'TAF-GT-000501',
          uuid: 'u-zip-501',
          farmId: snap.activeFarmId,
          speciesId: 'goat',
          breed: 'Black Bengal',
          name: 'Tara',
          gender: 'female' as const,
          color: 'Black',
          dob: '2025-03-01',
          birthWeightKg: 1.5,
          currentWeightKg: 20,
          purchaseDate: '',
          purchasePrice: 0,
          estimatedMarketValue: 15000,
          motherId: '',
          fatherId: '',
          owner: 'Tushar',
          location: 'Shed Z',
          status: 'active' as const,
          notes: 'Encrypted backup test',
          media: [],
          transferHistory: [],
          createdAt: '2025-03-01',
        },
      ],
    };

    const exported = await exportEncryptedZipBackup(secretState, 'TusharAgro#2026');
    assert.equal(exported.ok, true);
    assert.equal(exported.encrypted, true);
    assert.equal(exported.sha256.length, 64);

    const buf = await exported.blob.arrayBuffer();
    const wrong = await importZipBackup(buf, 'WrongPass123');
    assert.equal(wrong.ok, false);

    const missingPass = await importZipBackup(buf, '');
    assert.equal(missingPass.ok, false);
    assert.equal(missingPass.needsPassphrase, true);

    const restored = await importZipBackup(buf, 'TusharAgro#2026');
    assert.equal(restored.ok, true);
    assert.equal(restored.sha256, exported.sha256);
    assert.equal(restored.snapshot?.animals.length, 1);
    assert.equal(restored.snapshot?.animals[0].id, 'TAF-GT-000501');
  });
});




