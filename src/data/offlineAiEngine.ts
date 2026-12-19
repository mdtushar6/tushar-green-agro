import {
  addDays,
  calcAnimalAdgAndProjection,
  calcDailyFeedRequirement,
  calcFeedDaysRemaining,
  calcFinanceSummary,
  calcPoultryBatchStats,
  formatBDTLocalized,
  formatDateLocalized,
  getActiveWithdrawalWarnings,
  GOAT_FATTENING_REFERENCE_FORMULA,
  todayDhaka,
  toBengaliDigits,
} from './farmCalculators';
import type { FarmStateSnapshot } from './farmTypes';
import {
  calcVaccineInventoryPlan,
  generateAutoVaccineSchedule,
  groupAutoVaccineItems,
} from './vaccinationScheduler';

export interface OfflineAiQueryResult {
  answer: string;
  category: string;
  matchedCount: number;
}

export const OFFLINE_QUICK_QUESTIONS_BN: string[] = [
  'খামারে মোট কতটি সক্রিয় পশু-পাখি আছে?',
  'আজ কোন কোন পশুর টিকা বাকি?',
  'আগামী ৭ দিনের টিকার তালিকা দেখাও',
  'সময় পার হওয়া (Overdue) টিকা আছে কিনা?',
  'পরবর্তী ৩০ দিনের ভ্যাকসিন বাজেট ও স্টক ঘাটতি কত?',
  'মেয়াদোত্তীর্ণ বা কম স্টকের ওষুধ/খাবার কী কী?',
  'অসুস্থ বা কোয়ারেন্টাইনে থাকা পশু কয়টি?',
  'গর্ভবতী পশুর তালিকা দেখাও',
  'কোন পশুর দৈনিক ওজন বৃদ্ধি (ADG) সবচেয়ে ভালো?',
  'খাদ্য খরচ কত ও গুদামের খাবারে কত দিন চলবে?',
  'ছাগল মোটাতাজাকরণ ৯৭ কেজি বনাম ১০০ কেজি ফর্মুলা স্ট্যাটাস কী?',
  'মোট আয়, ব্যয়, লাভ এবং বাকি পাওনা কত?',
  'কার কার উইথড্রয়াল পিরিয়ড (Withdrawal) চালু আছে?',
];

export const OFFLINE_QUICK_QUESTIONS_EN: string[] = [
  'How many active livestock & poultry by species?',
  'Which vaccines are due today?',
  'Show next 7 days vaccinations',
  'Are there any overdue vaccines?',
  'Next 30 days vaccine cost and vial shortfall?',
  'Low stock or expired vaccines and items?',
  'Which animals are sick or in quarantine?',
  'List pregnant females',
  'Top and lowest ADG weight performers',
  'Monthly feed cost and feed stock days remaining?',
  'Goat fattening 97kg vs 100kg recipe status?',
  'Total income, expense, net profit & due?',
  'Any active medicine withdrawal warnings?',
];

export function buildDailyFarmAiSummary(
  state: FarmStateSnapshot,
  farmId: string,
  lang: 'bn' | 'en',
  todayIso: string = todayDhaka(),
): {
  headline: string;
  highlights: string[];
  dueTodayCount: number;
  overdueCount: number;
  sickOrQuarantineCount: number;
  vaccineBudget30d: number;
} {
  const activeAnimals = state.animals.filter(
    (a) => a.farmId === farmId && !a.archived && a.status !== 'sold' && a.status !== 'deceased',
  );
  const autoItems = generateAutoVaccineSchedule(state, farmId, { todayIso, leadDays: 30 }).filter(
    (i) => !i.completed,
  );
  const dueToday = autoItems.filter((i) => i.dueDate === todayIso);
  const overdue = autoItems.filter((i) => i.dueDate < todayIso);
  const sickOrQ = activeAnimals.filter((a) => a.status === 'sick' || a.status === 'quarantine');
  const plan30 = calcVaccineInventoryPlan(state, farmId, 30, todayIso);
  const req = calcDailyFeedRequirement(activeAnimals, state.speciesCatalog);
  const feedDays = calcFeedDaysRemaining(
    state.inventory.filter((i) => i.farmId === farmId),
    req.concentrateKg,
  );

  if (lang === 'bn') {
    return {
      headline: `আজকের খামার সারসংক্ষেপ — সক্রিয় পশু ${toBengaliDigits(activeAnimals.length)}টি`,
      highlights: [
        dueToday.length > 0
          ? `আজকের টিকা বাকি: ${toBengaliDigits(dueToday.length)}টি ডোজ`
          : 'আজ নির্ধারিত কোনো বকেয়া টিকা নেই',
        overdue.length > 0
          ? `সময় পার হওয়া টিকা: ${toBengaliDigits(overdue.length)}টি (দ্রুত ব্যবস্থা নিন)`
          : 'সময় পার হওয়া টিকা শূন্য',
        sickOrQ.length > 0
          ? `অসুস্থ/কোয়ারেন্টাইন: ${toBengaliDigits(sickOrQ.length)}টি (${sickOrQ.map((a) => a.name).join(', ')})`
          : 'সব পশু সাধারণ অবস্থায় সুস্থ আছে',
        `আগামী ৩০ দিনের সম্ভাব্য টিকা বাজেট: ${formatBDTLocalized(plan30.totalEstimatedBudgetBdt, 'bn')} · মজুদ খাদ্যে আনুমানিক ${toBengaliDigits(feedDays)} দিন চলবে`,
      ],
      dueTodayCount: dueToday.length,
      overdueCount: overdue.length,
      sickOrQuarantineCount: sickOrQ.length,
      vaccineBudget30d: plan30.totalEstimatedBudgetBdt,
    };
  }

  return {
    headline: `Daily Farm Summary — ${activeAnimals.length} active animals`,
    highlights: [
      dueToday.length > 0
        ? `Due Today: ${dueToday.length} vaccination dose(s)`
        : 'No vaccinations due today',
      overdue.length > 0
        ? `Overdue Vaccines: ${overdue.length} pending item(s)`
        : 'Zero overdue vaccines',
      sickOrQ.length > 0
        ? `Sick / Quarantine: ${sickOrQ.length} (${sickOrQ.map((a) => a.name).join(', ')})`
        : 'All livestock healthy / normal status',
      `30d Vaccine Budget: ${formatBDTLocalized(plan30.totalEstimatedBudgetBdt, 'en')} · Feed stock ~${feedDays} days`,
    ],
    dueTodayCount: dueToday.length,
    overdueCount: overdue.length,
    sickOrQuarantineCount: sickOrQ.length,
    vaccineBudget30d: plan30.totalEstimatedBudgetBdt,
  };
}

export function answerOfflineFarmQuery(
  state: FarmStateSnapshot,
  farmId: string,
  rawQuery: string,
  lang: 'bn' | 'en',
  todayIso: string = todayDhaka(),
): OfflineAiQueryResult {
  const q = rawQuery.trim();
  const ql = q.toLowerCase();
  const bn = lang === 'bn';

  const activeAnimals = state.animals.filter(
    (a) => a.farmId === farmId && !a.archived && a.status !== 'sold' && a.status !== 'deceased',
  );
  const autoItems = generateAutoVaccineSchedule(state, farmId, { todayIso, leadDays: 90 }).filter(
    (i) => !i.completed,
  );
  const spMap = new Map(state.speciesCatalog.map((s) => [s.id, s]));

  // 13. Specific Animal lookup by ID (e.g. TAF-GT-000001) or exact name match
  const idMatch = /TAF-[A-Z]{2,}-\d+/i.exec(q);
  const matchedAnimal = idMatch
    ? state.animals.find((a) => a.id.toUpperCase() === idMatch[0].toUpperCase())
    : state.animals.find(
        (a) => a.farmId === farmId && a.name && ql.includes(a.name.toLowerCase()) && a.name.trim().length >= 2,
      );
  if (matchedAnimal && (idMatch || !/মোট|কত|টিকা|বাজেট|লাভ|আয়|ব্যয়|স্টক|ফর্মুলা/.test(ql))) {
    const sp = spMap.get(matchedAnimal.speciesId);
    const vacs = state.vaccinations.filter((v) => v.targetId === matchedAnimal.id);
    const due = autoItems.filter((i) => i.animalId === matchedAnimal.id);
    const adg = calcAnimalAdgAndProjection(
      matchedAnimal,
      state.weights.filter((w) => w.animalId === matchedAnimal.id),
    );
    const wd = getActiveWithdrawalWarnings(matchedAnimal.id, state.health, state.vaccinations, todayIso);
    const ans = bn
      ? `পশু: ${matchedAnimal.name} (${matchedAnimal.id})\nপ্রজাতি ও জাত: ${sp?.nameBn || matchedAnimal.speciesId} · ${matchedAnimal.breed || '-'}\nঅবস্থা: ${matchedAnimal.status} · ওজন: ${toBengaliDigits(matchedAnimal.currentWeightKg)} কেজি · ADG: ${toBengaliDigits(Math.round(adg.adgGramsPerDay))} গ্রাম/দিন\nমোট দেওয়া টিকা: ${toBengaliDigits(vacs.length)}টি · আসন্ন নির্ধারিত টিকা: ${due.slice(0, 3).map((d) => `${d.vaccineNameBn} (${formatDateLocalized(d.dueDate, 'bn')})`).join(', ') || 'নেই'}\nউইথড্রয়াল সতর্কতা: ${wd.length > 0 ? wd.map((w) => `${w.name} (${w.daysRemaining} দিন বাকি)`).join(', ') : 'নেই'}`
      : `Animal: ${matchedAnimal.name} (${matchedAnimal.id})\nSpecies/Breed: ${sp?.nameEn || matchedAnimal.speciesId} · ${matchedAnimal.breed || '-'}\nStatus: ${matchedAnimal.status} · Weight: ${matchedAnimal.currentWeightKg} kg · ADG: ${Math.round(adg.adgGramsPerDay)} g/day\nCompleted Vaccines: ${vacs.length} · Upcoming: ${due.slice(0, 3).map((d) => `${d.vaccineNameEn} (${formatDateLocalized(d.dueDate, 'en')})`).join(', ') || 'None'}\nWithdrawal Warnings: ${wd.length > 0 ? wd.map((w) => `${w.name} (${w.daysRemaining}d left)`).join(', ') : 'None'}`;
    return { answer: ans, category: 'animal_lookup', matchedCount: 1 };
  }

  // 4. Overdue vaccines
  if (/overdue|সময় পার|বকেয়া টিকা|মেয়াদ পেরিয়ে/.test(ql)) {
    const overdue = autoItems.filter((i) => i.dueDate < todayIso);
    if (overdue.length === 0) {
      return {
        answer: bn ? 'বর্তমানে সময় পার হওয়া (Overdue) কোনো টিকা বাকি নেই।' : 'There are currently zero overdue vaccinations.',
        category: 'vaccine_overdue',
        matchedCount: 0,
      };
    }
    const groups = groupAutoVaccineItems(overdue);
    const listStr = groups
      .slice(0, 8)
      .map((g) => `• ${bn ? g.titleBn : g.titleEn} (${formatDateLocalized(g.dueDate, lang)}): ${g.activeItems.map((x) => `${x.animalName} [${x.animalId}]`).join(', ')}`)
      .join('\n');
    return {
      answer: bn
        ? `সময় পার হওয়া টিকা (${toBengaliDigits(overdue.length)}টি ডোজ):\n${listStr}`
        : `Overdue vaccinations (${overdue.length} dose(s)):\n${listStr}`,
      category: 'vaccine_overdue',
      matchedCount: overdue.length,
    };
  }

  // 2. Today due vaccines
  if (/আজ|today/.test(ql) && /টিকা|ভ্যাকসিন|vaccin/.test(ql)) {
    const dueToday = autoItems.filter((i) => i.dueDate === todayIso);
    if (dueToday.length === 0) {
      return {
        answer: bn ? `আজ (${formatDateLocalized(todayIso, 'bn')}) কোনো পশুর নির্ধারিত টিকা নেই।` : `No vaccinations are scheduled for today (${formatDateLocalized(todayIso, 'en')}).`,
        category: 'vaccine_today',
        matchedCount: 0,
      };
    }
    const lines = dueToday.map((i) => `• ${i.animalName} (${i.animalId}) — ${bn ? i.titleBn : i.titleEn}`);
    return {
      answer: bn
        ? `আজ (${formatDateLocalized(todayIso, 'bn')}) ${toBengaliDigits(dueToday.length)}টি টিকা বাকি আছে:\n${lines.join('\n')}`
        : `${dueToday.length} vaccination(s) due today:\n${lines.join('\n')}`,
      category: 'vaccine_today',
      matchedCount: dueToday.length,
    };
  }

  // 3. Next 7 days vaccines
  if (/৭ দিন|7 day|সপ্তাহ|upcoming vaccin/.test(ql)) {
    const end7 = addDays(todayIso, 7);
    const items7 = autoItems.filter((i) => i.dueDate >= todayIso && i.dueDate <= end7);
    if (items7.length === 0) {
      return {
        answer: bn ? 'আগামী ৭ দিনের মধ্যে কোনো নির্ধারিত টিকা নেই।' : 'No vaccinations due in the next 7 days.',
        category: 'vaccine_7d',
        matchedCount: 0,
      };
    }
    const groups = groupAutoVaccineItems(items7);
    return {
      answer: bn
        ? `আগামী ৭ দিনের টিকা (${toBengaliDigits(items7.length)}টি ডোজ):\n${groups.map((g) => `• ${g.titleBn} — ${formatDateLocalized(g.dueDate, 'bn')} (${toBengaliDigits(g.activeItems.length)}টি পশু: ${g.activeItems.map((x) => x.animalName).join(', ')})`).join('\n')}`
        : `Next 7 days vaccinations (${items7.length} doses):\n${groups.map((g) => `• ${g.titleEn} — ${formatDateLocalized(g.dueDate, 'en')} (${g.activeItems.length} animal(s))`).join('\n')}`,
      category: 'vaccine_7d',
      matchedCount: items7.length,
    };
  }

  // 6. 30 days vaccine budget & shortfall
  if (/৩০ দিন|30 day|বাজেট|ভায়াল|vial|shortfall|ঘাটতি|টিকার খরচ/.test(ql)) {
    const plan = calcVaccineInventoryPlan(state, farmId, 30, todayIso);
    if (plan.lines.length === 0) {
      return {
        answer: bn ? 'আগামী ৩০ দিনে কোনো বকেয়া টিকার ডোজ প্রয়োজন নেই।' : 'No pending vaccine doses needed in the next 30 days.',
        category: 'vaccine_budget',
        matchedCount: 0,
      };
    }
    const details = plan.lines
      .map(
        (l) =>
          `• ${bn ? l.vaccineNameBn : l.vaccineNameEn}: প্রয়োজন ${bn ? toBengaliDigits(l.requiredDoses) : l.requiredDoses} ডোজ · ব্যবহারযোগ্য স্টক ${bn ? toBengaliDigits(l.usableStockDoses) : l.usableStockDoses} · ঘাটতি ${bn ? toBengaliDigits(l.shortfallDoses) : l.shortfallDoses} ডোজ (${bn ? toBengaliDigits(l.vialsToBuy) : l.vialsToBuy} ভায়াল, আনুমানিক ${formatBDTLocalized(l.estimatedBudgetBdt, lang)})`,
      )
      .join('\n');
    return {
      answer: bn
        ? `আগামী ৩০ দিনের ভ্যাকসিন পরিকল্পনা:\nমোট ডোজ: ${toBengaliDigits(plan.totalRequiredDoses)} · মোট ঘাটতি: ${toBengaliDigits(plan.totalShortfallDoses)} ডোজ · সম্ভাব্য খরচ: ${formatBDTLocalized(plan.totalEstimatedBudgetBdt, 'bn')}${plan.expiredStockCount > 0 ? ` (মেয়াদোত্তীর্ণ ${toBengaliDigits(plan.expiredStockCount)}টি স্টক বাদ দেওয়া হয়েছে)` : ''}\n${details}`
        : `30-day vaccine purchase plan:\nRequired: ${plan.totalRequiredDoses} doses · Shortfall: ${plan.totalShortfallDoses} · Estimated budget: ${formatBDTLocalized(plan.totalEstimatedBudgetBdt, 'en')}\n${details}`,
      category: 'vaccine_budget',
      matchedCount: plan.lines.length,
    };
  }

  // 5. Next batch vaccines / Poultry batches
  if (/ব্যাচ|batch|পোলট্রি|poultry|মুরগি|হাঁস/.test(ql)) {
    const activeBatches = state.poultryBatches.filter((b) => b.farmId === farmId && b.status === 'active');
    if (activeBatches.length === 0) {
      return {
        answer: bn ? 'বর্তমানে কোনো সক্রিয় পোলট্রি ব্যাচ নিবন্ধিত নেই।' : 'No active poultry batches found.',
        category: 'poultry_batch',
        matchedCount: 0,
      };
    }
    const rows = activeBatches.map((b) => {
      const stats = calcPoultryBatchStats(b, state.poultryDailyLogs);
      return bn
        ? `• ${b.batchCode} (${b.birdType}): জীবিত ${toBengaliDigits(stats.aliveCount)}টি · বয়স ${toBengaliDigits(stats.ageDays)} দিন · FCR ${toBengaliDigits(stats.fcr.toFixed(2))}`
        : `• ${b.batchCode} (${b.birdType}): ${stats.aliveCount} alive · ${stats.ageDays}d old · FCR ${stats.fcr.toFixed(2)}`;
    });
    return {
      answer: bn ? `সক্রিয় পোলট্রি ব্যাচসমূহ:\n${rows.join('\n')}` : `Active Poultry Batches:\n${rows.join('\n')}`,
      category: 'poultry_batch',
      matchedCount: activeBatches.length,
    };
  }

  // 7. Low stock / expired vaccines or inventory
  if (/মেয়াদ|expir|কম স্টক|low stock|গুদাম|ইনভেন্টরি|stock/.test(ql) && !/খাদ্য/.test(ql)) {
    const inv = state.inventory.filter((i) => i.farmId === farmId);
    const low = inv.filter((i) => i.quantity <= i.minAlertQty);
    const exp = inv.filter((i) => i.expiryDate && i.expiryDate <= addDays(todayIso, 30));
    const lotExp = (state.vaccineLots || []).filter(
      (l) => l.farmId === farmId && l.expiryDate && l.expiryDate <= addDays(todayIso, 30),
    );
    return {
      answer: bn
        ? `স্টক ও মেয়াদ পর্যালোচনা:\nকম স্টক আইটেম (${toBengaliDigits(low.length)}টি): ${low.map((i) => `${i.name} (${toBengaliDigits(i.quantity)} ${i.unit})`).join(', ') || 'নেই'}\nমেয়াদোত্তীর্ণ/আসন্ন মেয়াদ শেষ (${toBengaliDigits(exp.length + lotExp.length)}টি): ${[...exp.map((i) => `${i.name} [${formatDateLocalized(i.expiryDate, 'bn')}]`), ...lotExp.map((l) => `${l.vaccineName} Lot ${l.batchLot} [${formatDateLocalized(l.expiryDate, 'bn')}]`)].join(', ') || 'নেই'}`
        : `Stock & Expiry Check:\nLow Stock (${low.length}): ${low.map((i) => `${i.name} (${i.quantity} ${i.unit})`).join(', ') || 'None'}\nExpired / Expiring in 30d (${exp.length + lotExp.length}): ${[...exp.map((i) => `${i.name} [${formatDateLocalized(i.expiryDate, 'en')}]`), ...lotExp.map((l) => `${l.vaccineName} [${formatDateLocalized(l.expiryDate, 'en')}]`)].join(', ') || 'None'}`,
      category: 'inventory_alert',
      matchedCount: low.length + exp.length + lotExp.length,
    };
  }

  // 8. Sick, Quarantine & Under-Treatment
  if (/অসুস্থ|sick|কোয়ারেন্টাইন|quarantine|চিকিৎসা|treatment/.test(ql)) {
    const sick = activeAnimals.filter((a) => a.status === 'sick' || a.status === 'quarantine');
    const activeCases = state.health.filter(
      (h) => h.farmId === farmId && (!h.treatmentOutcome || h.treatmentOutcome === 'ongoing') && !h.recoveryDate,
    );
    return {
      answer: bn
        ? `অসুস্থ ও কোয়ারেন্টাইন তথ্য:\n• অসুস্থ/কোয়ারেন্টাইন পশু (${toBengaliDigits(sick.length)}টি): ${sick.map((a) => `${a.name} (${a.id} - ${a.status})`).join(', ') || 'নেই'}\n• চলমান চিকিৎসা কেস (${toBengaliDigits(activeCases.length)}টি): ${activeCases.map((h) => `${h.animalId}: ${h.diseaseName} (${h.medicineName})`).join(', ') || 'নেই'}`
        : `Sick & Quarantine:\n• Animals (${sick.length}): ${sick.map((a) => `${a.name} (${a.id} - ${a.status})`).join(', ') || 'None'}\n• Ongoing treatments (${activeCases.length}): ${activeCases.map((h) => `${h.animalId}: ${h.diseaseName}`).join(', ') || 'None'}`,
      category: 'health_sick',
      matchedCount: sick.length + activeCases.length,
    };
  }

  // 9. Pregnant / inactive females
  if (/গর্ভবতী|pregnant|প্রজনন|হিট|female/.test(ql)) {
    const pregnant = activeAnimals.filter((a) => a.status === 'pregnant');
    const ongoingBreed = state.breeding.filter(
      (b) => b.farmId === farmId && b.isPregnant && b.outcome === 'ongoing',
    );
    return {
      answer: bn
        ? `গর্ভবতী পশুর তালিকা (${toBengaliDigits(pregnant.length)}টি):\n${pregnant.map((p) => {
            const br = ongoingBreed.find((b) => b.damId === p.id);
            return `• ${p.name} (${p.id})${br ? ` — সম্ভাব্য প্রসব: ${formatDateLocalized(br.expectedDeliveryDate, 'bn')}` : ''}`;
          }).join('\n') || 'বর্তমানে কোনো গর্ভবতী পশু চিহ্নিত নেই।'}`
        : `Pregnant Females (${pregnant.length}):\n${pregnant.map((p) => {
            const br = ongoingBreed.find((b) => b.damId === p.id);
            return `• ${p.name} (${p.id})${br ? ` — Expected delivery: ${formatDateLocalized(br.expectedDeliveryDate, 'en')}` : ''}`;
          }).join('\n') || 'None recorded.'}`,
      category: 'pregnant_females',
      matchedCount: pregnant.length,
    };
  }

  // 10. Best & worst ADG / growth performers
  if (/adg|ওজন|বৃদ্ধি|performer|সেরা|কম বাড়ছে/.test(ql)) {
    const weightsByAnimal = new Map<string, typeof state.weights>();
    for (const w of state.weights) {
      if (w.farmId !== farmId) continue;
      const arr = weightsByAnimal.get(w.animalId);
      if (arr) arr.push(w);
      else weightsByAnimal.set(w.animalId, [w]);
    }
    const evaluated = activeAnimals
      .map((a) => ({
        animal: a,
        stats: calcAnimalAdgAndProjection(
          a,
          weightsByAnimal.get(a.id) || [],
        ),
      }))
      .filter((x) => x.stats.hasEnoughData)
      .sort((a, b) => b.stats.adgGramsPerDay - a.stats.adgGramsPerDay);
    if (evaluated.length === 0) {
      return {
        answer: bn
          ? 'ওজন বৃদ্ধির তুলনার জন্য পর্যাপ্ত (কমপক্ষে ২টি ভিন্ন তারিখের) ওজন রেকর্ড নেই।'
          : 'Insufficient weight logs (need at least 2 dated weight entries per animal) to rank ADG.',
        category: 'growth_adg',
        matchedCount: 0,
      };
    }
    const top = evaluated[0];
    const low = evaluated[evaluated.length - 1];
    return {
      answer: bn
        ? `ওজন বৃদ্ধি (ADG) পারফরম্যান্স:\n• সর্বোচ্চ ADG: ${top.animal.name} (${top.animal.id}) — ${toBengaliDigits(Math.round(top.stats.adgGramsPerDay))} গ্রাম/দিন\n• সর্বনিম্ন ADG: ${low.animal.name} (${low.animal.id}) — ${toBengaliDigits(Math.round(low.stats.adgGramsPerDay))} গ্রাম/দিন`
        : `Growth ADG Ranking:\n• Highest ADG: ${top.animal.name} (${top.animal.id}) — ${Math.round(top.stats.adgGramsPerDay)} g/day\n• Lowest ADG: ${low.animal.name} (${low.animal.id}) — ${Math.round(low.stats.adgGramsPerDay)} g/day`,
      category: 'growth_adg',
      matchedCount: evaluated.length,
    };
  }

  // 12. Goat fattening 97kg vs 100kg recipe check
  if (/৯৭|97|১০০|100|মোটাতাজা|ফর্মুলা|recipe|formula/.test(ql)) {
    const f = GOAT_FATTENING_REFERENCE_FORMULA;
    return {
      answer: bn
        ? `${f.nameBn}\n• স্ট্যাটাস: যাচাইবিহীন রেফারেন্স রেসিপি (Unverified Reference)\n• প্রোটিন দাবি: ${f.claimedCpLabelBn}\n• ভ্যালিডেশন সতর্কতা: ${f.validationWarningBn}`
        : `${f.nameEn}\n• Status: Unverified Reference Recipe\n• Claim: ${f.claimedCpLabelEn}\n• Validation Warning: ${f.validationWarningEn}`,
      category: 'feed_validation',
      matchedCount: 1,
    };
  }

  // 11. Feed cost & feed stock days remaining
  if (/খাদ্য|খাবার|feed/.test(ql)) {
    const monthPrefix = todayIso.slice(0, 7);
    const monthFeedCost = state.feedLogs
      .filter((f) => f.farmId === farmId && f.date.startsWith(monthPrefix))
      .reduce((s, f) => s + f.cost, 0);
    const req = calcDailyFeedRequirement(activeAnimals, state.speciesCatalog);
    const daysLeft = calcFeedDaysRemaining(
      state.inventory.filter((i) => i.farmId === farmId),
      req.concentrateKg,
    );
    return {
      answer: bn
        ? `খাদ্য ও স্টক হিসাব:\n• চলতি মাসে নথিভুক্ত খাদ্য খরচ: ${formatBDTLocalized(monthFeedCost, 'bn')}\n• দৈনিক আনুমানিক দানাদার চাহিদা: ${toBengaliDigits(req.concentrateKg.toFixed(1))} কেজি এবং কাঁচা ঘাস: ${toBengaliDigits(req.fodderKg.toFixed(1))} কেজি\n• বর্তমান দানাদার মজুদে আনুমানিক ${toBengaliDigits(daysLeft)} দিন চলবে।`
        : `Feed & Stock Summary:\n• This month logged feed cost: ${formatBDTLocalized(monthFeedCost, 'en')}\n• Daily estimated requirement: ${req.concentrateKg.toFixed(1)} kg concentrate + ${req.fodderKg.toFixed(1)} kg green fodder\n• Current concentrate stock lasts ~${daysLeft} days.`,
      category: 'feed_summary',
      matchedCount: 1,
    };
  }

  // 15. Active withdrawal warnings
  if (/withdrawal|উইথড্র|অবশেষ|নিরাপদ|দুধ|মাংস/.test(ql)) {
    const activeWds: string[] = [];
    for (const a of activeAnimals) {
      const wd = getActiveWithdrawalWarnings(a.id, state.health, state.vaccinations, todayIso);
      for (const w of wd) {
        activeWds.push(
          bn
            ? `• ${a.name} (${a.id}): ${w.name} — আরও ${toBengaliDigits(w.daysRemaining)} দিন (নিরাপদ: ${formatDateLocalized(w.safeAfterDate, 'bn')})`
            : `• ${a.name} (${a.id}): ${w.name} — ${w.daysRemaining}d left (safe after ${formatDateLocalized(w.safeAfterDate, 'en')})`,
        );
      }
    }
    return {
      answer:
        activeWds.length > 0
          ? `${bn ? 'সক্রিয় উইথড্রয়াল সতর্কতা:' : 'Active Withdrawal Warnings:'}\n${activeWds.join('\n')}`
          : bn
            ? 'বর্তমানে কোনো পশুর সক্রিয় মেডিসিন/ভ্যাকসিন উইথড্রয়াল পিরিয়ড চালু নেই।'
            : 'No active medicine or vaccine withdrawal periods right now.',
      category: 'withdrawal',
      matchedCount: activeWds.length,
    };
  }

  // 14. Total income, expense, profit & customer due
  if (/আয়|ব্যয়|লাভ|ক্ষতি|বাকি|পাওনা|হিসাব|profit|income|expense|due|finance/.test(ql)) {
    const fin = calcFinanceSummary(
      state.finance.filter((f) => f.farmId === farmId),
      state.animals.filter((a) => a.farmId === farmId),
      state.inventory.filter((i) => i.farmId === farmId),
    );
    const salesDue = state.sales
      .filter((s) => s.farmId === farmId)
      .reduce((sum, s) => sum + Math.max(0, s.price - s.paidAmount), 0);
    return {
      answer: bn
        ? `আর্থিক সারসংক্ষেপ:\n• মোট আয়: ${formatBDTLocalized(fin.totalIncome, 'bn')}\n• মোট ব্যয়: ${formatBDTLocalized(fin.totalExpense, 'bn')}\n• নিট লাভ/ক্ষতি: ${formatBDTLocalized(fin.netProfit, 'bn')}\n• ক্রেতা ও রিসিভেবল বকেয়া: ${formatBDTLocalized(fin.totalReceivablesPending + salesDue, 'bn')}\n• পশু ও স্টক সম্পদ মূল্য: ${formatBDTLocalized(fin.totalFarmAssets, 'bn')}`
        : `Financial Summary:\n• Total Income: ${formatBDTLocalized(fin.totalIncome, 'en')}\n• Total Expense: ${formatBDTLocalized(fin.totalExpense, 'en')}\n• Net Profit: ${formatBDTLocalized(fin.netProfit, 'en')}\n• Customer Due / Receivables: ${formatBDTLocalized(fin.totalReceivablesPending + salesDue, 'en')}\n• Farm Assets: ${formatBDTLocalized(fin.totalFarmAssets, 'en')}`,
      category: 'finance_summary',
      matchedCount: 1,
    };
  }

  // 1. Default / Active count by species
  const counts = new Map<string, number>();
  for (const a of activeAnimals) {
    counts.set(a.speciesId, (counts.get(a.speciesId) || 0) + 1);
  }
  const speciesLines = Array.from(counts.entries()).map(([spId, cnt]) => {
    const sp = spMap.get(spId);
    return bn ? `• ${sp?.nameBn || spId}: ${toBengaliDigits(cnt)}টি` : `• ${sp?.nameEn || spId}: ${cnt}`;
  });
  const summary = buildDailyFarmAiSummary(state, farmId, lang, todayIso);
  return {
    answer: bn
      ? `${summary.headline}\n${speciesLines.length ? speciesLines.join('\n') : '• কোনো পশু নিবন্ধিত নেই'}\n\n${summary.highlights.map((h) => `- ${h}`).join('\n')}`
      : `${summary.headline}\n${speciesLines.length ? speciesLines.join('\n') : '• No active animals recorded'}\n\n${summary.highlights.map((h) => `- ${h}`).join('\n')}`,
    category: 'herd_overview',
    matchedCount: activeAnimals.length,
  };
}
