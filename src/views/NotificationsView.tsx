import { useEffect, useMemo, useState } from 'react';
import {
  Bell,
  Calendar,
  CheckCircle2,
  Clock,
  Eye,
  Filter,
  ShieldAlert,
  Syringe,
  X,
} from 'lucide-react';
import {
  addDays,
  formatBDT,
  formatDateLocalized,
  nowDhakaIso,
  todayDhaka,
  toBengaliDigits,
} from '../data/farmCalculators';
import { generateFarmAlerts, makeId } from '../data/farmStore';
import {
  buildVaccinationRecordFromAutoItem,
  generateAutoVaccineSchedule,
  groupAutoVaccineItems,
  type AutoVaccineItem,
} from '../data/vaccinationScheduler';
import type {
  CustomReminder,
  FarmStateSnapshot,
  ReminderInboxEntry,
  VaccinationRecord,
} from '../data/farmTypes';

const WEB_NOTIF_LAST_DATE_KEY = 'taf_web_notif_last_date_v1';

interface NotificationsViewProps {
  state: FarmStateSnapshot;
  onSaveReminder: (r: CustomReminder) => void;
  onToggleReminder: (id: string) => void;
  onSnoozeAlert: (key: string, untilDate: string) => void;
  onClearHistory: () => void;
  onSaveVaccination: (rec: VaccinationRecord) => void;
  onUpdateReminderState?: (entry: ReminderInboxEntry) => void;
}

type InboxTabId =
  | 'today'
  | 'tomorrow'
  | 'next7'
  | 'all'
  | 'pending'
  | 'overdue'
  | 'completed'
  | 'history';

type ReminderCategoryFilter =
  | 'all'
  | 'vaccination_auto'
  | 'vaccination'
  | 'deworming'
  | 'health_emergency'
  | 'medicine'
  | 'breeding'
  | 'delivery'
  | 'stock'
  | 'expiry'
  | 'service'
  | 'fodder'
  | 'fodder_care'
  | 'hatching'
  | 'loan'
  | 'bill'
  | 'task'
  | 'custom';

function phaseLabel(daysRemaining: number, bn: boolean): string {
  if (daysRemaining < 0) {
    const d = Math.abs(daysRemaining);
    return bn ? `${toBengaliDigits(d)} দিন সময় পার` : `${d}d overdue`;
  }
  if (daysRemaining === 0) return bn ? 'আজ নির্ধারিত' : 'Due today';
  if (daysRemaining === 1) return bn ? 'আগামীকাল' : 'Tomorrow';
  return bn ? `${toBengaliDigits(daysRemaining)} দিন বাকি` : `${daysRemaining}d left`;
}

function addHoursIso(hours: number): string {
  const dt = new Date(Date.now() + hours * 3600_000);
  return dt.toLocaleString('sv-SE', { timeZone: 'Asia/Dhaka' }).replace(' ', 'T');
}

export function NotificationsView({
  state,
  onSaveReminder,
  onToggleReminder,
  onSnoozeAlert,
  onClearHistory,
  onSaveVaccination,
  onUpdateReminderState,
}: NotificationsViewProps) {
  const bn = state.language === 'bn';
  const lang = state.language;
  const farmId = state.activeFarmId;
  const today = todayDhaka();
  const tomorrow = addDays(today, 1);
  const next7End = addDays(today, 7);
  const activeFarm = state.farms.find((f) => f.id === farmId);

  const autoItems = useMemo(
    () => generateAutoVaccineSchedule(state, farmId, { todayIso: today, leadDays: 30 }),
    [state, farmId, today],
  );
  const autoGroups = useMemo(() => groupAutoVaccineItems(autoItems), [autoItems]);

  const rawAlerts = useMemo(
    () => generateFarmAlerts(state, farmId, today).filter((a) => a.category !== 'vaccination_auto'),
    [state, farmId, today],
  );
  const customReminders = useMemo(
    () => state.reminders.filter((r) => r.farmId === farmId),
    [state.reminders, farmId],
  );

  const reminderStates = state.reminderStates || {};
  const [localViewedKeys, setLocalViewedKeys] = useState<Record<string, string>>({});

  const [tab, setTab] = useState<InboxTabId>('today');
  const [categoryFilter, setCategoryFilter] = useState<ReminderCategoryFilter>('all');
  const [speciesFilter, setSpeciesFilter] = useState<string>('all');
  const [statusNotice, setStatusNotice] = useState('');

  // Snooze picker state
  const [snoozeTarget, setSnoozeTarget] = useState<{ key: string; dueDate: string; label: string } | null>(null);
  const [customSnoozeDt, setCustomSnoozeDt] = useState(`${tomorrow}T09:00`);

  // Explicit Confirmation Modal state for completing vaccination items
  const [confirmVacModal, setConfirmVacModal] = useState<{
    items: AutoVaccineItem[];
    title: string;
  } | null>(null);
  const [confirmMeta, setConfirmMeta] = useState({
    batchLot: '',
    manufacturer: '',
    expiryDate: '',
    cost: 0,
    serviceCost: 0,
    notes: '',
  });

  // Custom Reminder Form
  const [form, setForm] = useState<CustomReminder>({
    id: makeId('REM'),
    farmId,
    title: '',
    dueDate: today,
    category: 'custom',
    notes: '',
    done: false,
  });

  // Daily browser notification by 12:00 PM Asia/Dhaka if open
  useEffect(() => {
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    if (Notification.permission !== 'granted') return;
    const activeDueGroups = autoGroups.filter(
      (g) => g.activeItems.length > 0 && (g.inNotifyWindow || g.isOverdue),
    );
    if (activeDueGroups.length === 0) return;
    const timePart = nowDhakaIso().slice(11, 16);
    if (timePart < '11:30') return;
    try {
      if (localStorage.getItem(WEB_NOTIF_LAST_DATE_KEY) === today) return;
      const top = activeDueGroups[0];
      const names = top.activeItems.map((i) => i.animalName).join(', ');
      new Notification(`${activeFarm?.name || 'Tushar Green Agro'} · ${bn ? top.titleBn : top.titleEn}`, {
        body: bn
          ? `${phaseLabel(top.daysRemaining, true)} · ${names} · তারিখ: ${formatDateLocalized(top.dueDate, 'bn')}`
          : `${phaseLabel(top.daysRemaining, false)} · ${names} · Due: ${formatDateLocalized(top.dueDate, 'en')}`,
      });
      localStorage.setItem(WEB_NOTIF_LAST_DATE_KEY, today);
    } catch {
      // Ignore in restricted iframe
    }
  }, [autoGroups, activeFarm?.name, bn, today]);

  const markAsViewed = (key: string, dueDate: string) => {
    const existing = reminderStates[key];
    if (existing?.status === 'completed' || existing?.viewedAt) return;
    const now = nowDhakaIso();
    setLocalViewedKeys((prev) => ({ ...prev, [key]: now }));
    onUpdateReminderState?.({
      key,
      status: existing?.status === 'snoozed' ? 'snoozed' : 'viewed',
      originalDueDate: existing?.originalDueDate || dueDate,
      dueDate,
      viewedAt: now,
      updatedAt: now,
    });
  };

  const applySnoozePreset = (
    key: string,
    originalDue: string,
    preset: '30m' | '1h' | '3h' | 'evening' | 'tomorrow' | 'custom',
  ) => {
    let untilIso = '';
    if (preset === '30m') {
      untilIso = new Date(Date.now() + 30 * 60_000)
        .toLocaleString('sv-SE', { timeZone: 'Asia/Dhaka' })
        .replace(' ', 'T');
    } else if (preset === '1h') {
      untilIso = addHoursIso(1);
    } else if (preset === '3h') {
      untilIso = addHoursIso(3);
    } else if (preset === 'evening') {
      untilIso = `${today}T18:00:00`;
    } else if (preset === 'tomorrow') {
      untilIso = `${tomorrow}T09:00:00`;
    } else {
      untilIso = customSnoozeDt ? `${customSnoozeDt}:00`.slice(0, 19) : `${tomorrow}T09:00:00`;
    }

    const untilDate = untilIso.slice(0, 10);
    // For date-based legacy store filter (`snoozedAlerts`), snooze date keeps today hidden if pushed to tomorrow
    onSnoozeAlert(key, untilDate > today ? untilDate : addDays(today, 1));
    onUpdateReminderState?.({
      key,
      status: 'snoozed',
      originalDueDate: reminderStates[key]?.originalDueDate || originalDue,
      dueDate: originalDue,
      snoozedUntilIso: untilIso,
      viewedAt: reminderStates[key]?.viewedAt || nowDhakaIso(),
      updatedAt: nowDhakaIso(),
    });
    setSnoozeTarget(null);
    setStatusNotice(
      bn
        ? `রিমাইন্ডার স্নুজ করা হয়েছে (${formatDateLocalized(untilIso.slice(0, 10), 'bn')} ${untilIso.slice(11, 16)}) · মূল তারিখ (${formatDateLocalized(originalDue, 'bn')}) অপরিবর্তিত আছে।`
        : `Snoozed until ${untilIso.slice(0, 16)} (original due date ${formatDateLocalized(originalDue, 'en')} preserved).`,
    );
  };

  // Summary KPIs
  const summaryStats = useMemo(() => {
    const dueTodayCount =
      autoItems.filter((i) => !i.completed && i.dueDate === today).length +
      rawAlerts.filter((a) => a.dueDate === today).length +
      customReminders.filter((r) => !r.done && r.dueDate === today).length;
    const overdueCount =
      autoItems.filter((i) => !i.completed && i.isOverdue).length +
      rawAlerts.filter((a) => a.dueDate < today).length +
      customReminders.filter((r) => !r.done && r.dueDate < today).length;
    const active30Count = autoItems.filter((i) => !i.completed && (i.inNotifyWindow || i.isOverdue)).length;
    const completedTodayCount =
      autoItems.filter((i) => i.completed && i.completedDate === today).length +
      state.vaccinations.filter((v) => v.farmId === farmId && v.date === today).length;
    const vetReviewCount = autoGroups.filter((g) => g.activeItems.length > 0 && g.requiresVetVerification).length;
    const viewedSet = new Set<string>();
    const activeAutoSet = new Set(autoItems.filter((i) => !i.completed).map((i) => `auto-${i.key}`));
    const activeRawSet = new Set(rawAlerts.map((a) => a.key));
    for (const r of Object.values(reminderStates)) {
      if (r.status === 'viewed' && (activeAutoSet.has(r.key) || activeRawSet.has(r.key))) {
        viewedSet.add(r.key);
      }
    }
    for (const k of Object.keys(localViewedKeys)) {
      if (activeAutoSet.has(k) || activeRawSet.has(k)) {
        viewedSet.add(k);
      }
    }
    const viewedPendingCount = viewedSet.size;

    return {
      dueTodayCount,
      overdueCount,
      active30Count,
      completedTodayCount,
      vetReviewCount,
      viewedPendingCount,
    };
  }, [autoItems, autoGroups, rawAlerts, customReminders, today, state.vaccinations, farmId, reminderStates, localViewedKeys]);

  // Filter Auto Vaccine Groups by Tab & Filters
  const filteredAutoGroups = useMemo(() => {
    if (categoryFilter !== 'all' && categoryFilter !== 'vaccination_auto') return [];
    return autoGroups.filter((g) => {
      const itemsPool = tab === 'completed' ? g.completedItems : g.activeItems;
      if (itemsPool.length === 0) return false;
      if (speciesFilter !== 'all' && !itemsPool.some((i) => i.speciesId === speciesFilter)) {
        return false;
      }
      if (tab === 'today') return g.dueDate === today;
      if (tab === 'tomorrow') return g.dueDate === tomorrow;
      if (tab === 'next7') return g.dueDate >= today && g.dueDate <= next7End;
      if (tab === 'overdue') return g.isOverdue;
      if (tab === 'pending') return g.activeItems.length > 0 && (g.inNotifyWindow || g.isOverdue);
      if (tab === 'all' || tab === 'completed') return true;
      return false;
    });
  }, [autoGroups, categoryFilter, speciesFilter, tab, today, tomorrow, next7End]);

  // Filter Other Alerts
  const filteredAlerts = useMemo(() => {
    if (tab === 'completed' || tab === 'history') return [];
    return rawAlerts.filter((a) => {
      if (categoryFilter !== 'all' && a.category !== categoryFilter) return false;
      if (tab === 'today') return a.dueDate === today;
      if (tab === 'tomorrow') return a.dueDate === tomorrow;
      if (tab === 'next7') return a.dueDate >= today && a.dueDate <= next7End;
      if (tab === 'overdue') return a.dueDate < today;
      if (tab === 'pending' || tab === 'all') return true;
      return false;
    });
  }, [rawAlerts, categoryFilter, tab, today, tomorrow, next7End]);

  // Filter Custom Reminders
  const filteredCustomReminders = useMemo(() => {
    if (tab === 'history') return [];
    if (categoryFilter !== 'all' && categoryFilter !== 'custom') return [];
    return customReminders.filter((r) => {
      if (tab === 'completed') return r.done;
      if (r.done) return false;
      if (tab === 'today') return r.dueDate === today;
      if (tab === 'tomorrow') return r.dueDate === tomorrow;
      if (tab === 'next7') return r.dueDate >= today && r.dueDate <= next7End;
      if (tab === 'overdue') return r.dueDate < today;
      return true;
    });
  }, [customReminders, categoryFilter, tab, today, tomorrow, next7End]);

  const openConfirmModal = (items: AutoVaccineItem[], title: string) => {
    const pending = items.filter((i) => !i.completed);
    if (pending.length === 0) return;
    setConfirmMeta({
      batchLot: '',
      manufacturer: '',
      expiryDate: '',
      cost: 0,
      serviceCost: 0,
      notes: '',
    });
    setConfirmVacModal({ items: pending, title });
  };

  const handleConfirmCompleteVaccines = () => {
    if (!confirmVacModal) return;
    const now = nowDhakaIso();
    let completedCount = 0;

    for (const item of confirmVacModal.items) {
      if (item.vaccineId === 'VET_VERIFY') {
        onSnoozeAlert(`auto-${item.key}`, addDays(today, 30));
        onUpdateReminderState?.({
          key: item.key,
          status: 'completed',
          originalDueDate: item.dueDate,
          dueDate: item.dueDate,
          completedAt: now,
          updatedAt: now,
        });
        completedCount += 1;
        continue;
      }

      const rec = buildVaccinationRecordFromAutoItem(item, makeId('VAC'), today, {
        batchLot: confirmMeta.batchLot.trim() || undefined,
        manufacturer: confirmMeta.manufacturer.trim() || undefined,
        expiryDate: confirmMeta.expiryDate || undefined,
        cost: Number(confirmMeta.cost) || 0,
        serviceCost: Number(confirmMeta.serviceCost) || 0,
        notes: confirmMeta.notes.trim()
          ? `[${item.vaccineId}] ${confirmMeta.notes.trim()}`
          : undefined,
      });
      onSaveVaccination(rec);
      onUpdateReminderState?.({
        key: item.key,
        status: 'completed',
        originalDueDate: item.dueDate,
        dueDate: item.dueDate,
        completedAt: now,
        updatedAt: now,
      });
      completedCount += 1;
    }

    setStatusNotice(
      bn
        ? `${toBengaliDigits(completedCount)}টি পশুর "${confirmVacModal.title}" সম্পন্ন হিসেবে সংরক্ষিত হয়েছে ✓`
        : `Completed "${confirmVacModal.title}" for ${completedCount} animal(s) ✓`,
    );
    setConfirmVacModal(null);
  };

  const sendTestBrowserNotification = async () => {
    if (!('Notification' in window)) {
      setStatusNotice(
        bn ? 'এই ব্রাউজারে Notification API নেই।' : 'Browser notifications unsupported.',
      );
      return;
    }
    const perm = await Notification.requestPermission();
    if (perm === 'granted') {
      const top = autoGroups.find(
        (g) => g.activeItems.length > 0 && (g.inNotifyWindow || g.isOverdue),
      );
      const body = top
        ? bn
          ? `${top.titleBn} · ${top.activeItems.map((i) => i.animalName).join(', ')} · তারিখ: ${formatDateLocalized(top.dueDate, 'bn')}`
          : `${top.titleEn} · ${top.activeItems.map((i) => i.animalName).join(', ')} · Due: ${formatDateLocalized(top.dueDate, 'en')}`
        : bn
          ? `${toBengaliDigits(summaryStats.active30Count)}টি সক্রিয় টিকার রিমাইন্ডার রয়েছে।`
          : `${summaryStats.active30Count} active vaccine reminders.`;
      new Notification(activeFarm?.name || 'Tushar Green Agro', { body });
      setStatusNotice(bn ? 'নোটিফিকেশন পাঠানো হয়েছে ✓' : 'Notification sent ✓');
    } else {
      setStatusNotice(bn ? 'অনুমতি দেওয়া হয়নি।' : 'Permission denied.');
    }
  };

  const tabItems: Array<{ id: InboxTabId; bn: string; en: string; count?: number }> = [
    { id: 'today', bn: 'আজ', en: 'Today', count: summaryStats.dueTodayCount },
    { id: 'tomorrow', bn: 'আগামীকাল', en: 'Tomorrow' },
    { id: 'next7', bn: 'আগামী ৭ দিন', en: 'Next 7d' },
    { id: 'all', bn: 'সব রিমাইন্ডার', en: 'All Reminders' },
    { id: 'pending', bn: 'বাকি', en: 'Pending', count: summaryStats.active30Count },
    { id: 'overdue', bn: 'সময় পার হয়েছে', en: 'Overdue', count: summaryStats.overdueCount },
    { id: 'completed', bn: 'সম্পন্ন', en: 'Completed' },
    { id: 'history', bn: 'ইতিহাস', en: 'History' },
  ];

  const categoryOptions: Array<{ id: ReminderCategoryFilter; bn: string; en: string }> = [
    { id: 'all', bn: 'সব ক্যাটাগরি (১৫+)', en: 'All Categories (15+)' },
    { id: 'vaccination_auto', bn: '১. স্বয়ংক্রিয় টিকা (Auto)', en: '1. Auto Vaccination' },
    { id: 'vaccination', bn: '২. টিকা (ম্যানুয়াল)', en: '2. Vaccine Follow-up' },
    { id: 'deworming', bn: '৩. কৃমিনাশক', en: '3. Deworming' },
    { id: 'health_emergency', bn: '৪. জরুরি স্বাস্থ্য সতর্কতা', en: '4. Health Emergency' },
    { id: 'medicine', bn: '৫. চিকিৎসা ও ওষুধ ফলো-আপ', en: '5. Medicine Follow-up' },
    { id: 'breeding', bn: '৬. প্রজনন ও হিট সাইকেল', en: '6. Breeding & Heat' },
    { id: 'delivery', bn: '৭. সম্ভাব্য প্রসব', en: '7. Delivery Due' },
    { id: 'stock', bn: '৮. কম স্টক সতর্কতা', en: '8. Low Stock' },
    { id: 'expiry', bn: '৯. মেয়াদোত্তীর্ণ সতর্কতা', en: '9. Expiry Alert' },
    { id: 'service', bn: '১০. যন্ত্রপাতি সার্ভিসিং', en: '10. Equipment Service' },
    { id: 'fodder', bn: '১১. ঘাস কাটার সময়', en: '11. Fodder Harvest' },
    { id: 'fodder_care', bn: '১২. সেচ ও সার প্রয়োগ', en: '12. Irrigation / Fertilizer' },
    { id: 'hatching', bn: '১৩. ডিম ফোটা (ইনকিউবেটর)', en: '13. Egg Hatching' },
    { id: 'loan', bn: '১৪. ঋণের কিস্তি', en: '14. Loan Due' },
    { id: 'bill', bn: '১৫. বকেয়া বিল / বেতন', en: '15. Bills & Salary' },
    { id: 'task', bn: '১৬. কর্মচারীর কাজ', en: '16. Worker Task' },
    { id: 'custom', bn: '১৭. নিজস্ব রিমাইন্ডার', en: '17. Custom Reminder' },
  ];

  return (
    <div className="space-y-4 text-xs">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-bold flex items-center gap-2">
            <Bell className="w-5 h-5" style={{ color: 'var(--m3-primary)' }} />
            <span>{bn ? 'ডেইলি রিমাইন্ডার ইনবক্স ও স্মার্ট অ্যালার্ট' : 'Daily Reminder Inbox & Smart Alerts'}</span>
          </h2>
          <p className="text-[11px]" style={{ color: 'var(--m3-on-surface-variant)' }}>
            {bn
              ? 'দৃশ্যমান হওয়া মানেই সম্পন্ন নয় — প্রতিটি টিকা বা কাজে নিশ্চিতকরণ পপআপের মাধ্যমে সম্পন্ন করলে তবেই ইনবক্স থেকে সরবে। রাত ১২টায় অবশিষ্ট কাজ স্বয়ংক্রিয়ভাবে পরদিন রোলওভার হয়।'
              : 'Viewing does not dismiss a reminder — explicit confirmation is required to complete. Missed items automatically roll over at midnight Asia/Dhaka preserving original due dates.'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => void sendTestBrowserNotification()}
          className="px-3.5 py-2 rounded-xl border font-semibold cursor-pointer"
          style={{ borderColor: 'var(--m3-outline)', color: 'var(--m3-primary)' }}
        >
          {bn ? 'ব্রাউজার নোটিফিকেশন টেস্ট' : 'Test Browser Notification'}
        </button>
      </div>

      {/* 6 Summary KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 tabular-nums">
        <KpiCard label={bn ? 'আজ নির্ধারিত' : 'Due Today'} value={summaryStats.dueTodayCount} accent="var(--m3-primary)" bn={bn} />
        <KpiCard label={bn ? 'সময় পার হয়েছে' : 'Overdue'} value={summaryStats.overdueCount} accent="var(--m3-error)" bn={bn} />
        <KpiCard label={bn ? 'সক্রিয় ৩০ দিন' : 'Active (30d)'} value={summaryStats.active30Count} accent="#00695C" bn={bn} />
        <KpiCard label={bn ? 'দেখা হয়েছে (বাকি)' : 'Viewed / Pending'} value={summaryStats.viewedPendingCount} accent="#B45309" bn={bn} />
        <KpiCard label={bn ? 'আজ সম্পন্ন' : 'Completed Today'} value={summaryStats.completedTodayCount} accent="#16A34A" bn={bn} />
        <KpiCard label={bn ? 'ভেট রিভিউ প্রয়োজন' : 'Vet Review Needed'} value={summaryStats.vetReviewCount} accent="#7C3AED" bn={bn} />
      </div>

      {/* 8 Inbox Filter Tabs */}
      <div className="flex flex-wrap gap-1.5">
        {tabItems.map((t) => {
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className="px-3 py-1.5 rounded-xl border font-semibold whitespace-nowrap shrink-0 cursor-pointer tabular-nums"
              style={{
                borderColor: 'var(--m3-outline)',
                backgroundColor: active ? 'var(--m3-primary)' : 'var(--m3-surface)',
                color: active ? 'var(--m3-on-primary)' : 'var(--m3-on-surface)',
              }}
            >
              {bn ? t.bn : t.en}
              {typeof t.count === 'number' && ` (${bn ? toBengaliDigits(t.count) : t.count})`}
            </button>
          );
        })}
      </div>

      {/* Category & Species Filter Bar */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        <label className="flex items-center gap-2 rounded-xl border px-3 py-2" style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}>
          <Filter className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--m3-primary)' }} />
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value as ReminderCategoryFilter)}
            className="w-full bg-transparent outline-none"
          >
            {categoryOptions.map((c) => (
              <option key={c.id} value={c.id}>
                {bn ? c.bn : c.en}
              </option>
            ))}
          </select>
        </label>
        <label className="flex items-center gap-2 rounded-xl border px-3 py-2" style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}>
          <Syringe className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--m3-primary)' }} />
          <select
            value={speciesFilter}
            onChange={(e) => setSpeciesFilter(e.target.value)}
            className="w-full bg-transparent outline-none"
          >
            <option value="all">{bn ? 'সব প্রজাতি' : 'All Species'}</option>
            {state.speciesCatalog.map((sp) => (
              <option key={sp.id} value={sp.id}>
                {bn ? sp.nameBn : sp.nameEn}
              </option>
            ))}
          </select>
        </label>
      </div>

      {statusNotice && (
        <div
          className="rounded-xl border px-3 py-2.5 flex items-center justify-between gap-2 font-medium"
          style={{
            backgroundColor: 'var(--m3-primary-container)',
            borderColor: 'var(--m3-outline)',
            color: 'var(--m3-on-primary-container)',
          }}
        >
          <span>{statusNotice}</span>
          <button type="button" onClick={() => setStatusNotice('')} className="cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* History Tab */}
      {tab === 'history' && (
        <div
          className="rounded-2xl border p-4 space-y-2.5"
          style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}
        >
          <div className="flex justify-between items-center">
            <span className="font-bold text-sm">{bn ? 'নোটিফিকেশন ও রিমাইন্ডার ইতিহাস' : 'Notification & Alert History'}</span>
            {state.notificationHistory.length > 0 && (
              <button type="button" onClick={onClearHistory} className="font-semibold cursor-pointer" style={{ color: 'var(--m3-error)' }}>
                {bn ? 'ইতিহাস মুছুন' : 'Clear History'}
              </button>
            )}
          </div>
          {state.notificationHistory.length === 0 ? (
            <p style={{ color: 'var(--m3-on-surface-variant)' }}>
              {bn ? 'কোনো পূর্ববর্তী নোটিফিকেশন লগ নেই।' : 'No notification history recorded yet.'}
            </p>
          ) : (
            state.notificationHistory.slice(0, 40).map((h) => (
              <div key={h.id} className="border-b py-2 flex flex-wrap justify-between gap-2" style={{ borderColor: 'var(--m3-outline)' }}>
                <div>
                  <div className="font-semibold">{h.title}</div>
                  <div style={{ color: 'var(--m3-on-surface-variant)' }}>{h.detail}</div>
                </div>
                <div className="text-[11px] tabular-nums" style={{ color: 'var(--m3-on-surface-variant)' }}>
                  {formatDateLocalized(h.dueDate, lang)} · {h.timestamp.slice(11, 16)}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* Auto Vaccination Groups */}
      {tab !== 'history' && (
        <div
          className="rounded-2xl border p-4 space-y-3"
          style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="font-bold text-sm">
              {bn
                ? `স্বয়ংক্রিয় টিকার রিমাইন্ডার ও পশু-ভিত্তিক চেকলিস্ট (${toBengaliDigits(filteredAutoGroups.length)})`
                : `Auto Vaccination Schedule & Per-Animal Checklist (${filteredAutoGroups.length})`}
            </div>
            {tab === 'today' && filteredAutoGroups.length === 0 && summaryStats.active30Count > 0 && (
              <button
                type="button"
                onClick={() => setTab('pending')}
                className="px-3 py-1 rounded-xl border font-semibold cursor-pointer"
                style={{ borderColor: 'var(--m3-outline)', color: 'var(--m3-primary)' }}
              >
                {bn ? `সক্রিয় ${toBengaliDigits(summaryStats.active30Count)}টি দেখুন` : `View ${summaryStats.active30Count} active`}
              </button>
            )}
          </div>

          {filteredAutoGroups.length === 0 ? (
            <p style={{ color: 'var(--m3-on-surface-variant)' }}>
              {bn
                ? 'এই ট্যাবে বা ফিল্টারে কোনো স্বয়ংক্রিয় টিকার রিমাইন্ডার নেই। "সব রিমাইন্ডার" বা "বাকি" ট্যাবে দেখতে পারেন।'
                : 'No vaccination reminders match this tab or filter.'}
            </p>
          ) : (
            <div className="space-y-3">
              {filteredAutoGroups.map((g) => {
                const rows = tab === 'completed' ? g.completedItems : [...g.activeItems, ...g.completedItems];
                const stateEntry = reminderStates[g.groupKey];
                const isViewed = Boolean(stateEntry?.viewedAt || localViewedKeys[g.groupKey]);

                return (
                  <div
                    key={g.groupKey}
                    className="rounded-xl border p-3.5 space-y-2.5"
                    style={{
                      borderColor: g.isOverdue && g.activeItems.length > 0 ? 'var(--m3-error)' : 'var(--m3-outline)',
                      backgroundColor: 'var(--m3-background)',
                    }}
                  >
                    <div
                      className="flex flex-wrap items-start justify-between gap-2 cursor-pointer"
                      onClick={() => markAsViewed(g.groupKey, g.dueDate)}
                    >
                      <div className="space-y-0.5 flex-1 min-w-[200px]">
                        <div className="font-bold text-sm">{bn ? g.titleBn : g.titleEn}</div>
                        <div className="text-[11px] tabular-nums flex flex-wrap items-center gap-x-2" style={{ color: 'var(--m3-on-surface-variant)' }}>
                          <span>
                            {bn ? 'মূল নির্ধারিত তারিখ:' : 'Due Date:'}{' '}
                            <strong style={{ color: 'var(--m3-on-surface)' }}>
                              {formatDateLocalized(g.dueDate, lang)}
                            </strong>
                          </span>
                          <span>·</span>
                          <span>
                            {bn
                              ? `রিমাইন্ডার শুরু: ${formatDateLocalized(g.startNotifyDate, 'bn')}`
                              : `Notify from: ${formatDateLocalized(g.startNotifyDate, 'en')}`}
                          </span>
                          {isViewed && g.activeItems.length > 0 && (
                            <>
                              <span>·</span>
                              <span className="inline-flex items-center gap-1 font-semibold" style={{ color: '#B45309' }}>
                                <Eye className="w-3 h-3" />
                                {bn ? 'দেখা হয়েছে (সম্পন্ন বাকি)' : 'Viewed (Pending)'}
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                      <div className="text-[11px] font-bold whitespace-nowrap tabular-nums" style={{
                        color: g.activeItems.length === 0 ? '#16A34A' : g.isOverdue ? 'var(--m3-error)' : 'var(--m3-primary)',
                      }}>
                        {g.activeItems.length === 0
                          ? (bn ? 'সম্পন্ন ✓' : 'Completed ✓')
                          : phaseLabel(g.daysRemaining, bn)}
                      </div>
                    </div>

                    <p className="text-[11px] leading-relaxed" style={{ color: 'var(--m3-on-surface-variant)' }}>
                      <strong style={{ color: 'var(--m3-on-surface)' }}>{bn ? 'কারণ ও সতর্কতা:' : 'Reason:'}</strong>{' '}
                      {bn ? g.reasonBn : g.reasonEn}
                    </p>

                    {g.requiresVetVerification && (
                      <div className="flex items-start gap-1.5 text-[11px] font-semibold" style={{ color: '#B45309' }}>
                        <ShieldAlert className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                        <span>
                          {bn
                            ? 'এই টিকার সময়সূচি নিশ্চিত করতে পশুচিকিৎসকের পরামর্শ প্রয়োজন। (যাচাই ছাড়া স্বয়ংক্রিয় সম্পন্ন হবে না)'
                            : 'Veterinarian review required before administering this schedule.'}
                        </span>
                      </div>
                    )}

                    {/* Action Controls */}
                    {g.activeItems.length > 0 && (
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => markAsViewed(g.groupKey, g.dueDate)}
                            className="px-2.5 py-1 rounded-lg border text-[11px] font-medium cursor-pointer inline-flex items-center gap-1"
                            style={{ borderColor: 'var(--m3-outline)', color: 'var(--m3-on-surface-variant)' }}
                          >
                            <Eye className="w-3 h-3" />
                            {bn ? 'দেখেছি (Mark Viewed)' : 'Mark Viewed'}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              markAsViewed(g.groupKey, g.dueDate);
                              setSnoozeTarget({
                                key: g.groupKey,
                                dueDate: g.dueDate,
                                label: bn ? g.titleBn : g.titleEn,
                              });
                            }}
                            className="px-2.5 py-1 rounded-lg border text-[11px] font-medium cursor-pointer inline-flex items-center gap-1"
                            style={{ borderColor: 'var(--m3-outline)', color: 'var(--m3-primary)' }}
                          >
                            <Clock className="w-3 h-3" />
                            {bn ? 'স্নুজ (Snooze)' : 'Snooze'}
                          </button>
                        </div>

                        {g.activeItems.length > 1 && (
                          <button
                            type="button"
                            onClick={() => openConfirmModal(g.activeItems, bn ? g.titleBn : g.titleEn)}
                            className="px-3 py-1.5 rounded-lg font-semibold cursor-pointer inline-flex items-center gap-1"
                            style={{ backgroundColor: 'var(--m3-primary)', color: 'var(--m3-on-primary)' }}
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            {bn
                              ? `বাকি ${toBengaliDigits(g.activeItems.length)}টি পশু সম্পন্ন করুন`
                              : `Complete All (${g.activeItems.length})`}
                          </button>
                        )}
                      </div>
                    )}

                    {/* Per-animal list */}
                    <div
                      className="rounded-xl p-2.5 space-y-1.5 border"
                      style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}
                    >
                      <div className="text-[11px] tabular-nums" style={{ color: 'var(--m3-on-surface-variant)' }}>
                        {bn
                          ? `পশু-ভিত্তিক চেকলিস্ট · বাকি: ${toBengaliDigits(g.activeItems.length)}/${toBengaliDigits(rows.length)} · সম্পূর্ণ টিক না দিলে বাকি পশু পরদিন আবার আসবে`
                          : `Per-animal checklist · Pending ${g.activeItems.length}/${rows.length}`}
                      </div>
                      <div className="space-y-1">
                        {rows.map((item) => (
                          <div
                            key={item.key}
                            className="flex items-center justify-between gap-2 rounded-lg px-2.5 py-1.5"
                            style={{ backgroundColor: 'var(--m3-background)' }}
                          >
                            <label className="flex items-center gap-2 min-w-0 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={item.completed}
                                disabled={item.completed}
                                onChange={() => {
                                  markAsViewed(item.key, item.dueDate);
                                  openConfirmModal([item], `${item.animalName} · ${bn ? item.vaccineNameBn : item.vaccineNameEn}`);
                                }}
                                aria-label={`${item.animalName} - ${bn ? g.titleBn : g.titleEn}`}
                                className="w-4 h-4 accent-[#075E45] cursor-pointer"
                              />
                              <span className={item.completed ? 'line-through opacity-60 truncate' : 'font-semibold truncate'}>
                                {item.animalName}
                                {item.animalName !== item.animalId ? ` (${item.animalId})` : ''}
                              </span>
                            </label>
                            <div className="flex items-center gap-2 shrink-0 text-[11px] tabular-nums">
                              {!item.completed && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    markAsViewed(item.key, item.dueDate);
                                    openConfirmModal([item], `${item.animalName} · ${bn ? item.vaccineNameBn : item.vaccineNameEn}`);
                                  }}
                                  className="font-semibold cursor-pointer"
                                  style={{ color: 'var(--m3-primary)' }}
                                >
                                  {bn ? 'টিকা দিন ✓' : 'Complete'}
                                </button>
                              )}
                              <span style={{ color: item.completed ? '#16A34A' : 'var(--m3-on-surface-variant)' }}>
                                {item.completed
                                  ? (bn
                                      ? `সম্পন্ন ✓ ${item.completedDate ? formatDateLocalized(item.completedDate, 'bn') : ''}`
                                      : `Done ${item.completedDate ? formatDateLocalized(item.completedDate, 'en') : ''}`)
                                  : (bn ? 'অপেক্ষমাণ' : 'Pending')}
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Other Alerts (Health, Stock, Expiry, Fodder, Loans, Tasks) */}
      {tab !== 'completed' && tab !== 'history' && (
        <div
          className="rounded-2xl border p-4 space-y-2.5"
          style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}
        >
          <div className="font-bold text-sm tabular-nums">
            {bn
              ? `অন্যান্য খামার রিমাইন্ডার ও সতর্কতা (${toBengaliDigits(filteredAlerts.length)})`
              : `Other Farm Alerts (${filteredAlerts.length})`}
          </div>
          {filteredAlerts.length === 0 ? (
            <p style={{ color: 'var(--m3-on-surface-variant)' }}>
              {bn ? 'এই ট্যাবে অতিরিক্ত কোনো সতর্কতা নেই।' : 'No other alerts in this view.'}
            </p>
          ) : (
            filteredAlerts.map((a) => {
              const st = reminderStates[a.key];
              const isViewed = Boolean(st?.viewedAt || localViewedKeys[a.key]);
              return (
                <div
                  key={a.key}
                  onClick={() => markAsViewed(a.key, a.dueDate)}
                  className="rounded-xl border p-3 flex flex-wrap items-center justify-between gap-2"
                  style={{
                    borderColor: a.severity === 'urgent' ? 'var(--m3-error)' : 'var(--m3-outline)',
                    backgroundColor: a.severity === 'urgent' ? 'var(--m3-error-container)' : 'var(--m3-background)',
                    color: a.severity === 'urgent' ? 'var(--m3-error)' : 'var(--m3-on-surface)',
                  }}
                >
                  <div className="space-y-0.5">
                    <div className="font-bold">{bn ? a.titleBn : a.titleEn}</div>
                    <div className="text-[11px] tabular-nums">
                      {bn ? a.detailBn : a.detailEn} · {bn ? 'তারিখ:' : 'Due:'} {formatDateLocalized(a.dueDate, lang)}
                      {isViewed && ` · ${bn ? 'দেখা হয়েছে' : 'Viewed'}`}
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setSnoozeTarget({
                          key: a.key,
                          dueDate: a.dueDate,
                          label: bn ? a.titleBn : a.titleEn,
                        });
                      }}
                      className="px-2.5 py-1 rounded-lg border font-medium cursor-pointer"
                      style={{
                        borderColor: 'var(--m3-outline)',
                        backgroundColor: 'var(--m3-surface)',
                        color: 'var(--m3-primary)',
                      }}
                    >
                      {bn ? 'স্নুজ' : 'Snooze'}
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* Custom Reminder Creator */}
      <div
        className="rounded-2xl border p-4 space-y-3"
        style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}
      >
        <div className="font-bold text-sm flex items-center gap-1.5">
          <Calendar className="w-4 h-4" style={{ color: 'var(--m3-primary)' }} />
          <span>{bn ? 'নিজস্ব রিমাইন্ডার তৈরি করুন' : 'Create Custom Reminder'}</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
          <input
            type="text"
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            placeholder={bn ? 'রিমাইন্ডার শিরোনাম *' : 'Title *'}
            className="rounded-xl border px-2.5 py-2"
            style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
          />
          <input
            type="date"
            value={form.dueDate}
            onChange={(e) => setForm({ ...form, dueDate: e.target.value })}
            className="rounded-xl border px-2.5 py-2"
            style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
          />
          <input
            type="text"
            value={form.notes}
            onChange={(e) => setForm({ ...form, notes: e.target.value })}
            placeholder={bn ? 'বিবরণ' : 'Notes'}
            className="rounded-xl border px-2.5 py-2"
            style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
          />
          <button
            type="button"
            onClick={() => {
              if (!form.title.trim()) return;
              onSaveReminder({ ...form, id: makeId('REM'), farmId });
              setForm({
                id: makeId('REM'),
                farmId,
                title: '',
                dueDate: today,
                category: 'custom',
                notes: '',
                done: false,
              });
            }}
            className="px-4 py-2 rounded-xl font-semibold cursor-pointer"
            style={{ backgroundColor: 'var(--m3-primary)', color: 'var(--m3-on-primary)' }}
          >
            {bn ? 'রিমাইন্ডার যোগ' : 'Add Reminder'}
          </button>
        </div>

        {filteredCustomReminders.length > 0 && (
          <div className="space-y-1.5 pt-2">
            {filteredCustomReminders.map((r) => (
              <div
                key={r.id}
                className="flex justify-between items-center border-b py-1.5 gap-2"
                style={{ borderColor: 'var(--m3-outline)' }}
              >
                <span className={r.done ? 'line-through opacity-60' : ''}>
                  <b>{r.title}</b> · {formatDateLocalized(r.dueDate, lang)} {r.notes ? `· ${r.notes}` : ''}
                </span>
                <button
                  type="button"
                  onClick={() => onToggleReminder(r.id)}
                  className="px-2.5 py-1 rounded-lg border cursor-pointer shrink-0"
                  style={{ borderColor: 'var(--m3-outline)', color: 'var(--m3-primary)' }}
                >
                  {r.done ? (bn ? 'সম্পন্ন ✓' : 'Done ✓') : (bn ? 'সম্পন্ন চিহ্ন দিন' : 'Mark Done')}
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Snooze Presets Modal */}
      {snoozeTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4">
          <div
            className="w-full max-w-sm rounded-2xl border p-5 space-y-3 text-xs"
            style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}
          >
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-sm">{bn ? 'রিমাইন্ডার স্নুজ করুন' : 'Snooze Reminder'}</h3>
              <button type="button" onClick={() => setSnoozeTarget(null)} className="cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <p style={{ color: 'var(--m3-on-surface-variant)' }}>
              {snoozeTarget.label} · {bn ? 'মূল তারিখ:' : 'Original due:'} {formatDateLocalized(snoozeTarget.dueDate, lang)}
            </p>
            <div className="grid grid-cols-2 gap-2">
              <button type="button" onClick={() => applySnoozePreset(snoozeTarget.key, snoozeTarget.dueDate, '30m')} className="px-3 py-2 rounded-xl border font-medium cursor-pointer" style={{ borderColor: 'var(--m3-outline)' }}>
                {bn ? '৩০ মিনিট' : '30 Minutes'}
              </button>
              <button type="button" onClick={() => applySnoozePreset(snoozeTarget.key, snoozeTarget.dueDate, '1h')} className="px-3 py-2 rounded-xl border font-medium cursor-pointer" style={{ borderColor: 'var(--m3-outline)' }}>
                {bn ? '১ ঘণ্টা' : '1 Hour'}
              </button>
              <button type="button" onClick={() => applySnoozePreset(snoozeTarget.key, snoozeTarget.dueDate, '3h')} className="px-3 py-2 rounded-xl border font-medium cursor-pointer" style={{ borderColor: 'var(--m3-outline)' }}>
                {bn ? '৩ ঘণ্টা' : '3 Hours'}
              </button>
              <button type="button" onClick={() => applySnoozePreset(snoozeTarget.key, snoozeTarget.dueDate, 'evening')} className="px-3 py-2 rounded-xl border font-medium cursor-pointer" style={{ borderColor: 'var(--m3-outline)' }}>
                {bn ? 'আজ সন্ধ্যা ৬টা' : 'Tonight (6 PM)'}
              </button>
              <button type="button" onClick={() => applySnoozePreset(snoozeTarget.key, snoozeTarget.dueDate, 'tomorrow')} className="col-span-2 px-3 py-2 rounded-xl border font-semibold cursor-pointer" style={{ borderColor: 'var(--m3-outline)', color: 'var(--m3-primary)' }}>
                {bn ? 'আগামীকাল সকাল ৯টা' : 'Tomorrow Morning (9 AM)'}
              </button>
            </div>
            <div className="space-y-1.5 pt-1 border-t" style={{ borderColor: 'var(--m3-outline)' }}>
              <span className="font-medium">{bn ? 'কাস্টম তারিখ ও সময়:' : 'Custom Date & Time:'}</span>
              <div className="flex gap-2">
                <input
                  type="datetime-local"
                  value={customSnoozeDt}
                  onChange={(e) => setCustomSnoozeDt(e.target.value)}
                  className="flex-1 rounded-xl border px-2.5 py-1.5"
                  style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
                />
                <button
                  type="button"
                  onClick={() => applySnoozePreset(snoozeTarget.key, snoozeTarget.dueDate, 'custom')}
                  className="px-3 py-1.5 rounded-xl font-semibold cursor-pointer"
                  style={{ backgroundColor: 'var(--m3-primary)', color: 'var(--m3-on-primary)' }}
                >
                  {bn ? 'সেট' : 'Set'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Explicit Confirmation Modal before Vaccination Completion */}
      {confirmVacModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div
            className="w-full max-w-md rounded-2xl border p-5 space-y-3 text-xs max-h-[90dvh] overflow-y-auto"
            style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold">{bn ? 'টিকা প্রদান নিশ্চিত করুন' : 'Confirm Vaccine Administration'}</h3>
              <button type="button" onClick={() => setConfirmVacModal(null)} className="cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <p style={{ color: 'var(--m3-on-surface-variant)' }}>
              {confirmVacModal.title} ·{' '}
              <b>
                {bn
                  ? `${toBengaliDigits(confirmVacModal.items.length)}টি পশু`
                  : `${confirmVacModal.items.length} animal(s)`}
              </b>{' '}
              · {bn ? 'তারিখ:' : 'Date:'} {formatDateLocalized(today, lang)}
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <label className="space-y-1">
                <span>{bn ? 'ব্যাচ / লট নম্বর' : 'Batch / Lot #'}</span>
                <input
                  type="text"
                  value={confirmMeta.batchLot}
                  onChange={(e) => setConfirmMeta({ ...confirmMeta, batchLot: e.target.value })}
                  placeholder="e.g. LRI-2026-04"
                  className="w-full rounded-xl border px-2.5 py-1.5"
                  style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
                />
              </label>
              <label className="space-y-1">
                <span>{bn ? 'প্রস্তুতকারক / কোম্পানি' : 'Manufacturer'}</span>
                <input
                  type="text"
                  value={confirmMeta.manufacturer}
                  onChange={(e) => setConfirmMeta({ ...confirmMeta, manufacturer: e.target.value })}
                  placeholder="LRI / DLS"
                  className="w-full rounded-xl border px-2.5 py-1.5"
                  style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
                />
              </label>
              <label className="space-y-1">
                <span>{bn ? 'ভায়ালের মেয়াদ শেষ' : 'Lot Expiry Date'}</span>
                <input
                  type="date"
                  value={confirmMeta.expiryDate}
                  onChange={(e) => setConfirmMeta({ ...confirmMeta, expiryDate: e.target.value })}
                  className="w-full rounded-xl border px-2.5 py-1.5"
                  style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
                />
              </label>
              <label className="space-y-1">
                <span>{bn ? 'প্রতি পশু ভ্যাকসিন খরচ (৳)' : 'Vaccine Cost/Animal (৳)'}</span>
                <input
                  type="number"
                  value={confirmMeta.cost}
                  onChange={(e) => setConfirmMeta({ ...confirmMeta, cost: Number(e.target.value) || 0 })}
                  className="w-full rounded-xl border px-2.5 py-1.5"
                  style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
                />
              </label>
              <label className="space-y-1">
                <span>{bn ? 'ভেট/সার্ভিস ফি (৳)' : 'Vet Service Fee (৳)'}</span>
                <input
                  type="number"
                  value={confirmMeta.serviceCost}
                  onChange={(e) => setConfirmMeta({ ...confirmMeta, serviceCost: Number(e.target.value) || 0 })}
                  className="w-full rounded-xl border px-2.5 py-1.5"
                  style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
                />
              </label>
              <label className="space-y-1">
                <span>{bn ? 'পর্যবেক্ষণ / নোট' : 'Observation / Notes'}</span>
                <input
                  type="text"
                  value={confirmMeta.notes}
                  onChange={(e) => setConfirmMeta({ ...confirmMeta, notes: e.target.value })}
                  placeholder={bn ? 'স্বাভাবিক' : 'Normal'}
                  className="w-full rounded-xl border px-2.5 py-1.5"
                  style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
                />
              </label>
            </div>
            {(confirmMeta.cost > 0 || confirmMeta.serviceCost > 0) && (
              <div className="text-[11px] font-semibold tabular-nums" style={{ color: 'var(--m3-primary)' }}>
                {bn
                  ? `মোট খরচ: ${formatBDT((confirmMeta.cost + confirmMeta.serviceCost) * confirmVacModal.items.length)} (আর্থিক হিসাবে স্বয়ংক্রিয়ভাবে যুক্ত হবে)`
                  : `Total Cost: ${formatBDT((confirmMeta.cost + confirmMeta.serviceCost) * confirmVacModal.items.length)}`}
              </div>
            )}
            <div className="flex justify-end gap-2 pt-1">
              <button type="button" onClick={() => setConfirmVacModal(null)} className="px-3.5 py-2 rounded-xl border cursor-pointer" style={{ borderColor: 'var(--m3-outline)' }}>
                {bn ? 'বাতিল' : 'Cancel'}
              </button>
              <button
                type="button"
                onClick={handleConfirmCompleteVaccines}
                className="px-4 py-2 rounded-xl font-semibold cursor-pointer"
                style={{ backgroundColor: 'var(--m3-primary)', color: 'var(--m3-on-primary)' }}
              >
                {bn ? 'নিশ্চিত ও সংরক্ষণ ✓' : 'Confirm & Save ✓'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function KpiCard({
  label,
  value,
  accent,
  bn,
}: {
  label: string;
  value: number;
  accent: string;
  bn: boolean;
}) {
  return (
    <div
      className="rounded-xl border p-3"
      style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}
    >
      <div className="text-[11px]" style={{ color: 'var(--m3-on-surface-variant)' }}>
        {label}
      </div>
      <div className="text-lg font-bold mt-0.5 tabular-nums" style={{ color: accent }}>
        {bn ? toBengaliDigits(value) : value}
      </div>
    </div>
  );
}
