import { addDays, daysBetween, todayDhaka } from './farmCalculators';
import type { AnimalRecord, DewormingRecord, FarmStateSnapshot, VaccinationRecord } from './farmTypes';
import { generateAutoVaccineSchedule } from './vaccinationScheduler';

// ---------------------------------------------------------------------------
// PART T — Automatic Vaccination & Deworming Intelligence System (§113–130)
// Guarantees:
//  - Calendar-month addition clamps end-of-month (Jan 31 + 1m -> Feb 28/29)
//  - Pre-vaccination deworming review = Vaccine Due Date - preVaccineReviewDays (default 15)
//  - Unknown history ALWAYS produces Veterinary Review Required (never fake doses)
//  - Duplicate Dose Prevention merges overlapping regular + pre-vaccine reviews
//    into ONE review task carrying both reasons (never emits 2 dose orders!)
//  - Never invents a fake "5-day safe gap"
//  - Sold / deceased / archived animals produce zero future reminders
// ---------------------------------------------------------------------------

export interface LinkedHealthReminderSettings {
  vaccineLeadDays: number; // default 30
  preVaccineDewormReviewDays: number; // default 15
  kidDewormReviewMonths: number; // default 1
  adultDewormReviewMonths: number; // default 2
  adultAgeThresholdMonths: number | null; // null until vet/policy confirmed
  dewormLeadDays: number; // default 7
  dailyNotifyHourDhaka: number; // default 12 (12:00 PM Asia/Dhaka)
  groupNotificationsEnabled: boolean;
  overdueRemindersEnabled: boolean;
  autoRescheduleEnabled: boolean;
  duplicatePreventionEnabled: boolean;
  offlineReminderEnabled: boolean;
  safeIntervalDaysApproved: number | null; // null = unknown -> Veterinary Review Required
}

export const DEFAULT_LINKED_HEALTH_SETTINGS: LinkedHealthReminderSettings = {
  vaccineLeadDays: 30,
  preVaccineDewormReviewDays: 15,
  kidDewormReviewMonths: 1,
  adultDewormReviewMonths: 2,
  adultAgeThresholdMonths: 6, // configurable policy ref; override per vet approval
  dewormLeadDays: 7,
  dailyNotifyHourDhaka: 12,
  groupNotificationsEnabled: true,
  overdueRemindersEnabled: true,
  autoRescheduleEnabled: true,
  duplicatePreventionEnabled: true,
  offlineReminderEnabled: true,
  safeIntervalDaysApproved: null,
};

export function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

export function daysInMonth(year: number, month1Based: number): number {
  if (month1Based === 2) return isLeapYear(year) ? 29 : 28;
  if ([4, 6, 9, 11].includes(month1Based)) return 30;
  return 31;
}

/**
 * Calendar-month addition clamping end-of-month dates:
 * e.g. 2026-01-31 + 1m -> 2026-02-28 | 2028-01-31 + 1m -> 2028-02-29
 */
export function addCalendarMonthsClamped(isoDate: string, monthsToAdd: number): string {
  const parts = isoDate.slice(0, 10).split('-').map((n) => Number.parseInt(n, 10));
  if (parts.length !== 3 || parts.some((x) => !Number.isFinite(x))) return isoDate;
  const [y, m, d] = parts;
  const totalMonths = y * 12 + (m - 1) + monthsToAdd;
  const targetYear = Math.floor(totalMonths / 12);
  const targetMonth = (totalMonths % 12 + 12) % 12 + 1;
  const clampedDay = Math.min(d, daysInMonth(targetYear, targetMonth));
  return `${String(targetYear).padStart(4, '0')}-${String(targetMonth).padStart(2, '0')}-${String(clampedDay).padStart(2, '0')}`;
}

export function getAnimalAgeMonths(dobIso: string, refIso: string): number | null {
  if (!dobIso) return null;
  const d = daysBetween(dobIso, refIso);
  if (d === null || d < 0) return null;
  return Math.floor(d / 30.4375);
}

export type DewormingReviewReason =
  | 'age_monthly_kid'
  | 'age_bimonthly_adult'
  | 'pre_vaccination_review'
  | 'new_purchase_check'
  | 'unknown_history_review';

export interface LinkedHealthTask {
  key: string;
  animalId: string;
  animalName: string;
  speciesId: string;
  taskKind: 'vaccination' | 'deworming_review';
  vaccineId?: string;
  vaccineName?: string;
  dueDate: string;
  windowStartDate: string;
  daysRemaining: number;
  status: 'scheduled' | 'due_today' | 'overdue' | 'vet_review_required';
  reasons: DewormingReviewReason[];
  mergedDates: string[]; // preserves multiple overlapping review dates when deduplicated
  requiresVetReview: boolean;
  lastDewormingDate?: string;
  milestoneTagBn?: string;
  milestoneTagEn?: string;
  noteBn: string;
  noteEn: string;
}

export interface HealthCalendarDayBucket {
  date: string;
  colorKey: 'blue_vaccine' | 'purple_deworm' | 'orange_today' | 'red_overdue' | 'green_done' | 'yellow_vet_review';
  tasks: LinkedHealthTask[];
  completedCount: number;
}

export interface GroupHealthAlert {
  groupKey: string;
  farmId: string;
  taskKind: 'vaccination' | 'deworming_review';
  label: string;
  dueDate: string;
  totalCount: number;
  completedCount: number;
  remainingCount: number;
  members: Array<{ animalId: string; animalName: string; key: string }>;
}

/**
 * Generates milestone label for Vaccination (-30, -21, -15, -14, -7, -3, -1, 0, overdue)
 */
export function getVaccineTimelineMilestone(daysRemaining: number): { bn: string; en: string } {
  if (daysRemaining < 0) {
    return {
      bn: `সময় উত্তীর্ণ (${Math.abs(daysRemaining)} দিন বিলম্ব)`,
      en: `Overdue (${Math.abs(daysRemaining)}d late)`,
    };
  }
  if (daysRemaining === 0) return { bn: 'আজ টিকা দেওয়ার দিন', en: 'Due Today' };
  if (daysRemaining === 1) return { bn: 'আগামীকাল টিকা', en: 'Tomorrow' };
  if (daysRemaining === 3) return { bn: 'টিকার প্রস্তুতি (৩ দিন বাকি)', en: 'Prep (3d left)' };
  if (daysRemaining === 7) return { bn: 'টিকার স্টক যাচাই (৭ দিন বাকি)', en: 'Check Stock (7d left)' };
  if (daysRemaining === 14) return { bn: 'কৃমিনাশকের অবস্থা যাচাই (১৪ দিন বাকি)', en: 'Verify Deworming (14d left)' };
  if (daysRemaining === 15) return { bn: 'কৃমিনাশক পর্যালোচনা (১৫ দিন বাকি)', en: 'Pre-Vaccine Deworm Review (15d)' };
  if (daysRemaining === 21) return { bn: 'প্রস্তুতির রিমাইন্ডার (২১ দিন বাকি)', en: 'Prep Reminder (21d left)' };
  if (daysRemaining === 30) return { bn: 'টিকার আগাম নোটিশ (৩০ দিন বাকি)', en: 'Early Notice (30d left)' };
  return { bn: `${daysRemaining} দিন বাকি`, en: `${daysRemaining}d remaining` };
}

/**
 * Builds the complete linked Vaccination + Deworming schedule with Duplicate Dose Prevention (§113–123)
 */
export function generateLinkedHealthSchedule(
  state: FarmStateSnapshot,
  farmId: string,
  settings: LinkedHealthReminderSettings = DEFAULT_LINKED_HEALTH_SETTINGS,
  todayIso: string = todayDhaka(),
  completedTaskKeys: Set<string> = new Set(),
): {
  tasks: LinkedHealthTask[];
  groups: GroupHealthAlert[];
  calendarByDate: Record<string, HealthCalendarDayBucket>;
  duplicatesMergedCount: number;
} {
  const activeAnimals: AnimalRecord[] = state.animals.filter(
    (a) => a.farmId === farmId && !a.archived && a.status !== 'sold' && a.status !== 'deceased',
  );
  const animalMap = new Map(activeAnimals.map((a) => [a.id, a]));

  // 1. Pull auto vaccination schedule
  const autoVaccines = generateAutoVaccineSchedule(state, farmId, {
    todayIso,
    leadDays: Math.max(settings.vaccineLeadDays, 45),
  }).filter((v) => !v.completed && animalMap.has(v.animalId));

  const tasks: LinkedHealthTask[] = [];
  const rawDewormByAnimal = new Map<string, LinkedHealthTask[]>();

  for (const vac of autoVaccines) {
    const animal = animalMap.get(vac.animalId)!;
    const rem = daysBetween(todayIso, vac.dueDate) ?? 0;
    const milestone = getVaccineTimelineMilestone(rem);
    const vacTaskKey = `VAC|${animal.id}|${vac.vaccineId}|${vac.dueDate}`;
    if (completedTaskKeys.has(vacTaskKey)) continue;

    tasks.push({
      key: vacTaskKey,
      animalId: animal.id,
      animalName: animal.name || animal.id,
      speciesId: animal.speciesId,
      taskKind: 'vaccination',
      vaccineId: vac.vaccineId,
      vaccineName: vac.vaccineNameBn,
      dueDate: vac.dueDate,
      windowStartDate: addDays(vac.dueDate, -settings.vaccineLeadDays),
      daysRemaining: rem,
      status: rem < 0 ? 'overdue' : rem === 0 ? 'due_today' : 'scheduled',
      reasons: [],
      mergedDates: [vac.dueDate],
      requiresVetReview: vac.approvalStatus === 'vet_review_required',
      milestoneTagBn: milestone.bn,
      milestoneTagEn: milestone.en,
      noteBn: `${vac.vaccineNameBn} — ${milestone.bn}`,
      noteEn: `${vac.vaccineNameEn} — ${milestone.en}`,
    });

    // 2. Link Pre-Vaccination Deworming Review (Vaccination Due Date - 15 days)
    const preReviewDate = addDays(vac.dueDate, -settings.preVaccineDewormReviewDays);
    const preRem = daysBetween(todayIso, preReviewDate) ?? 0;
    const preList = rawDewormByAnimal.get(animal.id) || [];
    preList.push({
      key: `DEW-PRE|${animal.id}|${vac.vaccineId}|${preReviewDate}`,
      animalId: animal.id,
      animalName: animal.name || animal.id,
      speciesId: animal.speciesId,
      taskKind: 'deworming_review',
      vaccineId: vac.vaccineId,
      vaccineName: vac.vaccineNameBn,
      dueDate: preReviewDate,
      windowStartDate: addDays(preReviewDate, -settings.dewormLeadDays),
      daysRemaining: preRem,
      status: preRem < 0 ? 'overdue' : preRem === 0 ? 'due_today' : 'scheduled',
      reasons: ['pre_vaccination_review'],
      mergedDates: [preReviewDate],
      requiresVetReview: true, // Always review before dosing
      noteBn: `${vac.vaccineNameBn} (${vac.dueDate}) এর ${settings.preVaccineDewormReviewDays} দিন আগে কৃমিনাশক পর্যালোচনা`,
      noteEn: `Pre-vaccination deworming review (${settings.preVaccineDewormReviewDays}d before ${vac.vaccineNameEn} on ${vac.dueDate})`,
    });
    rawDewormByAnimal.set(animal.id, preList);
  }

  // 3. Age-based regular deworming review (1 month kid / 2 months adult) & unknown history
  for (const animal of activeAnimals) {
    const history: DewormingRecord[] = state.deworming
      .filter((d) => d.animalId === animal.id && d.date)
      .sort((a, b) => b.date.localeCompare(a.date));
    const latest = history[0];
    const ageMonths = getAnimalAgeMonths(animal.dob, todayIso);
    const preList = rawDewormByAnimal.get(animal.id) || [];

    if (!latest) {
      // Unknown history -> Immediate Veterinary Review Required (never fake dose!)
      preList.push({
        key: `DEW-UNK|${animal.id}|${todayIso}`,
        animalId: animal.id,
        animalName: animal.name || animal.id,
        speciesId: animal.speciesId,
        taskKind: 'deworming_review',
        dueDate: todayIso,
        windowStartDate: todayIso,
        daysRemaining: 0,
        status: 'vet_review_required',
        reasons: [animal.originType === 'purchased' ? 'new_purchase_check' : 'unknown_history_review'],
        mergedDates: [todayIso],
        requiresVetReview: true,
        noteBn: 'কৃমিনাশকের পূর্ববর্তী ইতিহাস অজানা — ওষুধ প্রয়োগের আগে ভেটেরিনারি পর্যালোচনা করুন।',
        noteEn: 'Unknown deworming history — Veterinary Review Required before dosing.',
      });
      rawDewormByAnimal.set(animal.id, preList);
      continue;
    }

    const isKid =
      ageMonths !== null &&
      settings.adultAgeThresholdMonths !== null &&
      ageMonths < settings.adultAgeThresholdMonths;
    const intervalMonths = isKid ? settings.kidDewormReviewMonths : settings.adultDewormReviewMonths;
    const nextReviewDate = addCalendarMonthsClamped(latest.date, intervalMonths);
    const rem = daysBetween(todayIso, nextReviewDate) ?? 0;

    preList.push({
      key: `DEW-REG|${animal.id}|${nextReviewDate}`,
      animalId: animal.id,
      animalName: animal.name || animal.id,
      speciesId: animal.speciesId,
      taskKind: 'deworming_review',
      dueDate: nextReviewDate,
      windowStartDate: addDays(nextReviewDate, -settings.dewormLeadDays),
      daysRemaining: rem,
      status: rem < 0 ? 'overdue' : rem === 0 ? 'due_today' : 'scheduled',
      reasons: [isKid ? 'age_monthly_kid' : 'age_bimonthly_adult'],
      mergedDates: [nextReviewDate],
      requiresVetReview: settings.safeIntervalDaysApproved === null,
      lastDewormingDate: latest.date,
      noteBn: isKid
        ? `বাচ্চা ছাগলের মাসিক পর্যালোচনা (সর্বশেষ: ${latest.date})`
        : `প্রাপ্তবয়স্কের ${intervalMonths} মাসের পর্যালোচনা (সর্বশেষ: ${latest.date})`,
      noteEn: isKid
        ? `Kid monthly review (last: ${latest.date})`
        : `Adult ${intervalMonths}-month review (last: ${latest.date})`,
    });
    rawDewormByAnimal.set(animal.id, preList);
  }

  // 4. Smart Duplicate Dose Prevention (§120 / Test B06):
  // Merge multiple overlapping deworming review tasks for the same animal within 14 days
  // into ONE consolidated review card showing all reasons & dates (NO duplicate dose orders!)
  let duplicatesMergedCount = 0;
  for (const [, list] of rawDewormByAnimal.entries()) {
    const sorted = [...list].sort((a, b) => a.dueDate.localeCompare(b.dueDate));
    const merged: LinkedHealthTask[] = [];
    for (const item of sorted) {
      if (completedTaskKeys.has(item.key)) continue;
      const last = merged[merged.length - 1];
      const gap = last ? Math.abs(daysBetween(last.dueDate, item.dueDate) ?? 999) : 999;
      if (settings.duplicatePreventionEnabled && last && gap <= 14) {
        duplicatesMergedCount += 1;
        last.reasons = Array.from(new Set([...last.reasons, ...item.reasons]));
        last.mergedDates = Array.from(new Set([...last.mergedDates, ...item.mergedDates])).sort();
        last.requiresVetReview = true;
        last.status =
          last.status === 'vet_review_required' || item.status === 'vet_review_required'
            ? 'vet_review_required'
            : last.dueDate < todayIso
              ? 'overdue'
              : last.dueDate === todayIso
                ? 'due_today'
                : 'scheduled';
        last.noteBn = `${last.noteBn} + একত্রিত (${item.dueDate}: ${item.noteBn})`;
        last.noteEn = `${last.noteEn} + Merged (${item.dueDate}: ${item.noteEn})`;
      } else {
        merged.push({ ...item });
      }
    }
    tasks.push(...merged);
  }

  // 5. Group clustering (§121 / B09–B10)
  const groupBuckets = new Map<string, GroupHealthAlert>();
  for (const t of tasks) {
    const label = t.taskKind === 'vaccination' ? t.vaccineName || 'Vaccination' : 'Deworming Review';
    const gKey = `${farmId}|${t.taskKind}|${t.vaccineId || 'DEW'}|${t.dueDate}`;
    const existing = groupBuckets.get(gKey);
    if (existing) {
      existing.totalCount += 1;
      existing.remainingCount += 1;
      existing.members.push({ animalId: t.animalId, animalName: t.animalName, key: t.key });
    } else {
      groupBuckets.set(gKey, {
        groupKey: gKey,
        farmId,
        taskKind: t.taskKind,
        label,
        dueDate: t.dueDate,
        totalCount: 1,
        completedCount: 0,
        remainingCount: 1,
        members: [{ animalId: t.animalId, animalName: t.animalName, key: t.key }],
      });
    }
  }

  // 6. Calendar buckets (§123)
  const calendarByDate: Record<string, HealthCalendarDayBucket> = {};
  for (const t of tasks) {
    const bucket = calendarByDate[t.dueDate] || {
      date: t.dueDate,
      colorKey:
        t.status === 'overdue'
          ? 'red_overdue'
          : t.status === 'due_today'
            ? 'orange_today'
            : t.status === 'vet_review_required'
              ? 'yellow_vet_review'
              : t.taskKind === 'vaccination'
                ? 'blue_vaccine'
                : 'purple_deworm',
      tasks: [],
      completedCount: 0,
    };
    bucket.tasks.push(t);
    if (t.status === 'overdue') bucket.colorKey = 'red_overdue';
    calendarByDate[t.dueDate] = bucket;
  }

  // Also tag completed historical vaccinations on calendar
  for (const v of state.vaccinations.filter((x) => x.farmId === farmId)) {
    const existing = calendarByDate[v.date];
    if (existing) {
      existing.completedCount += 1;
    } else {
      calendarByDate[v.date] = {
        date: v.date,
        colorKey: 'green_done',
        tasks: [],
        completedCount: 1,
      };
    }
  }

  return {
    tasks: tasks.sort((a, b) => a.dueDate.localeCompare(b.dueDate)),
    groups: Array.from(groupBuckets.values()).sort((a, b) => a.dueDate.localeCompare(b.dueDate)),
    calendarByDate,
    duplicatesMergedCount,
  };
}

/**
 * Helper to validate idempotent completion tracking (§125 / Test B15)
 */
export function buildHealthCompletionReceiptKey(
  farmId: string,
  taskKind: 'vaccination' | 'deworming_review',
  animalId: string,
  code: string,
  actualDate: string,
): string {
  return `HC|${farmId}|${taskKind}|${animalId}|${code}|${actualDate}`;
}

export function getNextDewormingDueFromActual(
  actualDateIso: string,
  isKid: boolean,
  settings: LinkedHealthReminderSettings = DEFAULT_LINKED_HEALTH_SETTINGS,
): string {
  return addCalendarMonthsClamped(
    actualDateIso,
    isKid ? settings.kidDewormReviewMonths : settings.adultDewormReviewMonths,
  );
}

/**
 * Count remaining doses for a partial group completion (§121 / B10)
 */
export function summarizeGroupCompletion(
  groupMembers: string[],
  completedAnimalIds: Set<string>,
): { total: number; completed: number; remaining: number; remainingIds: string[] } {
  const remainingIds = groupMembers.filter((id) => !completedAnimalIds.has(id));
  return {
    total: groupMembers.length,
    completed: groupMembers.length - remainingIds.length,
    remaining: remainingIds.length,
    remainingIds,
  };
}

export function countActiveRemindersForAnimal(
  animal: Pick<AnimalRecord, 'status' | 'archived'>,
  scheduled: VaccinationRecord[],
): number {
  if (animal.archived || animal.status === 'sold' || animal.status === 'deceased') return 0;
  return scheduled.length;
}
