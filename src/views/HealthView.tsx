import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  Calendar as CalendarIcon,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Package,
  ShieldAlert,
  Syringe,
  X,
} from 'lucide-react';
import {
  addDays,
  calcHealthRecoveryDays,
  formatBDT,
  formatDateLocalized,
  todayDhaka,
  toBengaliDigits,
} from '../data/farmCalculators';
import { exportLinesToPdf, makeId } from '../data/farmStore';
import {
  calcVaccineInventoryPlan,
  generateAutoVaccineSchedule,
  VACCINE_CATALOG,
  VET_REFERENCE_LIBRARY,
} from '../data/vaccinationScheduler';
import type {
  BiosecurityLog,
  DewormingRecord,
  FarmStateSnapshot,
  HealthRecord,
  VaccinationRecord,
  VaccineLotRecord,
  VetApprovalStatus,
} from '../data/farmTypes';

export type HealthSubTab =
  | 'calendar'
  | 'vaccine'
  | 'stock_plan'
  | 'vet_library'
  | 'treatment'
  | 'deworm'
  | 'biosecurity'
  | 'passport';

interface HealthViewProps {
  state: FarmStateSnapshot;
  initialSubTab?: HealthSubTab | null;
  onClearInitialSubTab?: () => void;
  onSaveHealth: (rec: HealthRecord, isEdit: boolean) => void;
  onDeleteHealth: (rec: HealthRecord) => void;
  onSaveVaccination: (rec: VaccinationRecord) => void;
  onUpdateVaccination?: (rec: VaccinationRecord) => void;
  onDeleteVaccination?: (rec: VaccinationRecord) => void;
  onSaveDeworming: (rec: DewormingRecord) => void;
  onUpdateDeworming?: (rec: DewormingRecord) => void;
  onDeleteDeworming?: (rec: DewormingRecord) => void;
  onSaveBiosecurity?: (rec: BiosecurityLog) => void;
  onDeleteBiosecurity?: (rec: BiosecurityLog) => void;
  onSaveVaccineLot?: (lot: VaccineLotRecord) => void;
  onDeleteVaccineLot?: (lot: VaccineLotRecord) => void;
}

const APPROVAL_LABELS: Record<VetApprovalStatus, { bn: string; en: string; color: string }> = {
  verified_schedule: { bn: 'যাচাইকৃত সূচি', en: 'Verified Schedule', color: '#16A34A' },
  vet_review_required: { bn: 'ভেট রিভিউ প্রয়োজন', en: 'Vet Review Required', color: '#7C3AED' },
  vet_entered_instruction: { bn: 'ভেট নির্দেশিত', en: 'Vet Instruction', color: '#00695C' },
  historical_record: { bn: 'পূর্ববর্তী রেকর্ড', en: 'Historical Record', color: '#64748B' },
};

export function HealthView({
  state,
  initialSubTab,
  onClearInitialSubTab,
  onSaveHealth,
  onDeleteHealth,
  onSaveVaccination,
  onUpdateVaccination,
  onDeleteVaccination,
  onSaveDeworming,
  onUpdateDeworming,
  onDeleteDeworming,
  onSaveBiosecurity,
  onDeleteBiosecurity,
  onSaveVaccineLot,
  onDeleteVaccineLot,
}: HealthViewProps) {
  const bn = state.language === 'bn';
  const lang = state.language;
  const farmId = state.activeFarmId;
  const today = todayDhaka();
  const animals = state.animals.filter((a) => a.farmId === farmId);
  const healthList = state.health.filter((h) => h.farmId === farmId);
  const vaccines = state.vaccinations.filter((v) => v.farmId === farmId);
  const deworming = state.deworming.filter((d) => d.farmId === farmId);
  const vaccineLots = (state.vaccineLots || []).filter((l) => l.farmId === farmId);
  const medInventory = state.inventory.filter(
    (i) => i.farmId === farmId && (i.category === 'medicine' || i.category === 'vaccine'),
  );
  const expiredMeds = medInventory.filter(
    (i) => Boolean(i.expiryDate) && i.expiryDate < today,
  );
  const activeFarm = state.farms.find((f) => f.id === farmId);

  const [subTab, setSubTab] = useState<HealthSubTab>(initialSubTab || 'calendar');
  const [editing, setEditing] = useState<HealthRecord | null>(null);
  const [form, setForm] = useState<HealthRecord>(() => emptyHealth(farmId));
  const [editingVac, setEditingVac] = useState<VaccinationRecord | null>(null);
  const [vacForm, setVacForm] = useState<VaccinationRecord>(() => emptyVaccineForm(farmId, today));

  const [editingDew, setEditingDew] = useState<DewormingRecord | null>(null);
  const [dewForm, setDewForm] = useState<DewormingRecord>({
    id: makeId('DWR'),
    farmId,
    animalId: '',
    medicineName: '',
    date: today,
    nextDueDate: '',
    cost: 0,
    notes: '',
  });
  const [bioForm, setBioForm] = useState<BiosecurityLog>({
    id: makeId('BIO'),
    farmId,
    date: today,
    kind: 'disinfection',
    shedOrZone: 'Shed A',
    agentOrVisitor: '',
    notes: '',
    verifiedBy: activeFarm?.ownerName || 'Tushar',
  });
  const [lotForm, setLotForm] = useState<VaccineLotRecord>({
    id: makeId('VLT'),
    farmId,
    vaccineName: 'PPR টিকা',
    vaccineId: 'VAC-GT-PPR',
    batchLot: '',
    manufacturer: 'LRI Bangladesh',
    vialCount: 1,
    dosesPerVial: 100,
    openedVials: 0,
    wastedDoses: 0,
    remainingDoses: 100,
    costPerVial: 50,
    expiryDate: addDays(today, 180),
    storageTempC: '2-8°C',
    notes: '',
  });

  // Calendar state
  const [calMonth, setCalMonth] = useState<string>(today.slice(0, 7)); // YYYY-MM
  const [calSpeciesFilter, setCalSpeciesFilter] = useState<string>('all');
  const [calStatusFilter, setCalStatusFilter] = useState<string>('all');
  const [selectedCalDate, setSelectedCalDate] = useState<string>(today);

  // Inventory plan horizon
  const [planHorizon, setPlanHorizon] = useState<7 | 30 | 90>(30);

  // Vet Reference Library filter
  const [libGroup, setLibGroup] = useState<'all' | 'goat_sheep' | 'cattle_buffalo' | 'poultry_birds'>('all');
  const [libApproval, setLibApproval] = useState<'all' | 'verified_schedule' | 'vet_review_required'>('all');

  // Quarantine release confirmation modal (cannot auto-release by days alone)
  const [quarantineReleaseTarget, setQuarantineReleaseTarget] = useState<HealthRecord | null>(null);
  const [clearanceForm, setClearanceForm] = useState({
    vetName: '',
    examNote: '',
    confirmed: false,
  });

  const [passportAnimalId, setPassportAnimalId] = useState('');
  const [medNotice, setMedNotice] = useState('');
  const [vacListLimit, setVacListLimit] = useState(50);
  const [healthListLimit, setHealthListLimit] = useState(50);
  const [dewListLimit, setDewListLimit] = useState(50);
  const medPhotoRef = useRef<HTMLInputElement | null>(null);
  const vacPhotoRef = useRef<HTMLInputElement | null>(null);
  const bioLogs = (state.biosecurityLogs || []).filter((b) => b.farmId === farmId);

  useEffect(() => {
    if (initialSubTab) {
      setSubTab(initialSubTab);
      onClearInitialSubTab?.();
    }
  }, [initialSubTab, onClearInitialSubTab]);

  const animalMap = useMemo(() => {
    const m = new Map<string, (typeof animals)[number]>();
    for (const a of animals) m.set(a.id, a);
    return m;
  }, [animals]);
  const animalName = (id: string) => animalMap.get(id)?.name || id;
  const sickRecords = healthList.filter((h) => !h.recoveryDate);
  const quarantineRecords = healthList.filter((h) => h.quarantine && !h.recoveryDate);

  // Auto vaccine schedule & stock plan
  const autoSchedule = useMemo(
    () => generateAutoVaccineSchedule(state, farmId, { todayIso: today, leadDays: 30 }),
    [state, farmId, today],
  );
  const vaccinePlan = useMemo(
    () => calcVaccineInventoryPlan(state, farmId, planHorizon, today),
    [state, farmId, planHorizon, today],
  );

  // Prior same-disease lookup advisory when recording treatment
  const priorDiseaseMatches = useMemo(() => {
    const disease = form.diseaseName.trim().toLowerCase();
    if (!disease || disease.length < 2) return [];
    const targetSp = animals.find((a) => a.id === form.animalId)?.speciesId;
    return healthList
      .filter((h) => {
        if (editing && h.id === editing.id) return false;
        const nameMatch = h.diseaseName.toLowerCase().includes(disease) || disease.includes(h.diseaseName.toLowerCase());
        if (!nameMatch) return false;
        if (form.animalId && h.animalId === form.animalId) return true;
        if (targetSp) {
          const sp = animals.find((a) => a.id === h.animalId)?.speciesId;
          return sp === targetSp;
        }
        return true;
      })
      .slice(0, 4);
  }, [form.diseaseName, form.animalId, healthList, animals, editing]);

  // Calendar events map for selected month
  type CalDotStatus = 'completed' | 'upcoming' | 'due_today' | 'overdue' | 'vet_review';
  interface CalEventItem {
    id: string;
    date: string;
    title: string;
    animalName: string;
    speciesId: string;
    status: CalDotStatus;
    detail: string;
  }

  const calendarEvents = useMemo(() => {
    const events: CalEventItem[] = [];
    for (const v of vaccines) {
      const a = animalMap.get(v.targetId);
      const sp = a?.speciesId || 'poultry';
      if (calSpeciesFilter !== 'all' && sp !== calSpeciesFilter) continue;
      if (v.date) {
        events.push({
          id: `done-${v.id}`,
          date: v.date,
          title: v.vaccineName,
          animalName: animalName(v.targetId),
          speciesId: sp,
          status: 'completed',
          detail: `${bn ? 'সম্পন্ন · খরচ:' : 'Given · Cost:'} ${formatBDT(v.cost + (v.serviceCost || 0))}`,
        });
      }
      if (v.nextDueDate) {
        const st: CalDotStatus = v.nextDueDate < today ? 'overdue' : v.nextDueDate === today ? 'due_today' : 'upcoming';
        events.push({
          id: `next-${v.id}`,
          date: v.nextDueDate,
          title: `${v.vaccineName} (${bn ? 'পরবর্তী' : 'Next'})`,
          animalName: animalName(v.targetId),
          speciesId: sp,
          status: st,
          detail: `${bn ? 'পরবর্তী ডোজ' : 'Next dose'}`,
        });
      }
    }
    for (const it of autoSchedule) {
      if (it.completed) continue;
      if (calSpeciesFilter !== 'all' && it.speciesId !== calSpeciesFilter) continue;
      const st: CalDotStatus = it.requiresVetVerification
        ? 'vet_review'
        : it.isOverdue
          ? 'overdue'
          : it.dueDate === today
            ? 'due_today'
            : 'upcoming';
      events.push({
        id: `auto-${it.key}`,
        date: it.dueDate,
        title: bn ? it.titleBn : it.titleEn,
        animalName: it.animalName,
        speciesId: it.speciesId,
        status: st,
        detail: bn ? it.reasonBn : it.reasonEn,
      });
    }
    return events.filter((e) => calStatusFilter === 'all' || e.status === calStatusFilter);
  }, [vaccines, autoSchedule, animals, calSpeciesFilter, calStatusFilter, today, bn]);

  const calendarDays = useMemo(() => {
    const [yStr, mStr] = calMonth.split('-');
    const year = Number(yStr) || 2026;
    const monthIdx = (Number(mStr) || 1) - 1;
    const firstDay = new Date(Date.UTC(year, monthIdx, 1));
    const startWeekday = firstDay.getUTCDay(); // 0=Sun
    const daysInMonth = new Date(Date.UTC(year, monthIdx + 1, 0)).getUTCDate();
    const cells: Array<{ iso: string | null; dayNum: number | null }> = [];
    for (let i = 0; i < startWeekday; i += 1) {
      cells.push({ iso: null, dayNum: null });
    }
    for (let d = 1; d <= daysInMonth; d += 1) {
      const iso = `${calMonth}-${String(d).padStart(2, '0')}`;
      cells.push({ iso, dayNum: d });
    }
    return cells;
  }, [calMonth]);

  const shiftMonth = (delta: number) => {
    const [y, m] = calMonth.split('-').map(Number);
    const dt = new Date(Date.UTC(y, m - 1 + delta, 1));
    setCalMonth(dt.toISOString().slice(0, 7));
  };

  const selectedDateEvents = useMemo(
    () => calendarEvents.filter((e) => e.date === selectedCalDate),
    [calendarEvents, selectedCalDate],
  );

  // Disease summary report
  const diseaseSummary = useMemo(() => {
    const map = new Map<string, { count: number; cost: number }>();
    for (const h of healthList) {
      const key = h.diseaseName || 'Unspecified';
      const cur = map.get(key) ?? { count: 0, cost: 0 };
      cur.count += 1;
      cur.cost += h.cost;
      map.set(key, cur);
    }
    return Array.from(map.entries());
  }, [healthList]);

  const handleSaveHealth = () => {
    if (!form.animalId || !form.diseaseName.trim()) return;
    const recDays = calcHealthRecoveryDays(form);
    onSaveHealth(
      {
        ...form,
        farmId,
        recoveryDays: recDays ?? undefined,
      },
      Boolean(editing),
    );
    setEditing(null);
    setForm(emptyHealth(farmId));
  };

  const handleConfirmQuarantineRelease = () => {
    if (!quarantineReleaseTarget || !clearanceForm.confirmed || !clearanceForm.vetName.trim()) return;
    const recDate = todayDhaka();
    onSaveHealth(
      {
        ...quarantineReleaseTarget,
        quarantine: false,
        recoveryDate: recDate,
        treatmentOutcome: 'recovered',
        vetName: clearanceForm.vetName.trim(),
        details: `${quarantineReleaseTarget.details ? `${quarantineReleaseTarget.details} | ` : ''}Vet Clearance (${clearanceForm.vetName.trim()}): ${clearanceForm.examNote.trim() || 'Healthy'}`,
        recoveryDays: calcHealthRecoveryDays({ ...quarantineReleaseTarget, recoveryDate: recDate }) ?? undefined,
      },
      true,
    );
    setQuarantineReleaseTarget(null);
    setClearanceForm({ vetName: '', examNote: '', confirmed: false });
  };

  const filteredVetLibrary = useMemo(() => {
    return VET_REFERENCE_LIBRARY.filter((item) => {
      if (libGroup !== 'all' && item.speciesGroup !== libGroup) return false;
      if (libApproval !== 'all' && item.approvalStatus !== libApproval) return false;
      return true;
    });
  }, [libGroup, libApproval]);

  const passportAnimal = animals.find((a) => a.id === passportAnimalId);

  const subTabs: Array<{ id: HealthSubTab; bn: string; en: string }> = [
    { id: 'calendar', bn: 'ক্যালেন্ডার ও শিডিউল', en: 'Vaccine Calendar' },
    { id: 'vaccine', bn: 'টিকা লগ', en: 'Vaccine Log' },
    { id: 'stock_plan', bn: 'ভ্যাকসিন স্টক ও পরিকল্পনা', en: 'Stock & Planner' },
    { id: 'vet_library', bn: 'ভেট শিডিউল লাইব্রেরি', en: 'Vet Library' },
    { id: 'treatment', bn: 'চিকিৎসা ও কোয়ারেন্টাইন', en: 'Treatments' },
    { id: 'deworm', bn: 'কৃমিনাশক', en: 'Deworming' },
    { id: 'biosecurity', bn: 'বায়োসিকিউরিটি', en: 'Biosecurity' },
    { id: 'passport', bn: 'হেলথ পাসপোর্ট', en: 'Health Passport' },
  ];

  const dotColor = (st: CalDotStatus) => {
    if (st === 'completed') return '#16A34A';
    if (st === 'upcoming') return '#2563EB';
    if (st === 'due_today') return '#D97706';
    if (st === 'overdue') return '#DC2626';
    return '#7C3AED';
  };

  return (
    <div className="space-y-4 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-bold">
          {bn ? 'স্বাস্থ্য, টিকা ও পশুচিকিৎসা হাব' : 'Health, Vaccination & Veterinary Hub'}
        </h2>
        <div className="flex flex-wrap gap-1.5">
          {subTabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setSubTab(t.id)}
              className="px-3 py-1.5 rounded-xl border font-semibold whitespace-nowrap shrink-0 cursor-pointer"
              style={{
                backgroundColor: subTab === t.id ? 'var(--m3-primary)' : 'var(--m3-surface)',
                color: subTab === t.id ? 'var(--m3-on-primary)' : 'var(--m3-on-surface)',
                borderColor: 'var(--m3-outline)',
              }}
            >
              {bn ? t.bn : t.en}
            </button>
          ))}
        </div>
      </div>

      {/* Sick & Quarantine Summary Banner */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div
          className="rounded-2xl border p-3.5"
          style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}
        >
          <div className="font-bold text-sm tabular-nums">
            {bn ? 'অসুস্থ পশুর তালিকা:' : 'Currently Sick:'} {bn ? toBengaliDigits(sickRecords.length) : sickRecords.length}
          </div>
          {sickRecords.length === 0 ? (
            <div className="pt-1" style={{ color: 'var(--m3-on-surface-variant)' }}>
              {bn ? 'বর্তমানে কোনো অসুস্থ পশু নেই।' : 'No sick animals currently.'}
            </div>
          ) : (
            sickRecords.map((s) => (
              <div key={s.id} className="pt-1">
                • {animalName(s.animalId)} — {s.diseaseName}{' '}
                {s.isEmergency && <span style={{ color: 'var(--m3-error)' }}>({bn ? 'জরুরি!' : 'Emergency!'})</span>}
              </div>
            ))
          )}
        </div>

        <div
          className="rounded-2xl border p-3.5 space-y-1.5"
          style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}
        >
          <div className="font-bold text-sm tabular-nums">
            {bn ? 'কোয়ারেন্টাইন (ভেট ছাড়পত্র সাপেক্ষে):' : 'Quarantine (Vet Clearance Required):'}{' '}
            {bn ? toBengaliDigits(quarantineRecords.length) : quarantineRecords.length}
          </div>
          {quarantineRecords.length === 0 ? (
            <div style={{ color: 'var(--m3-on-surface-variant)' }}>
              {bn ? 'কোনো পশু কোয়ারেন্টাইনে নেই।' : 'No animals in quarantine.'}
            </div>
          ) : (
            quarantineRecords.map((q) => (
              <div key={q.id} className="pt-1 flex flex-wrap items-center justify-between gap-2">
                <span>
                  • {animalName(q.animalId)} ({q.quarantinePen || 'Isolation'} · {formatDateLocalized(q.startDate, lang)})
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setClearanceForm({ vetName: q.vetName || '', examNote: '', confirmed: false });
                    setQuarantineReleaseTarget(q);
                  }}
                  className="px-2.5 py-1 rounded-lg font-semibold cursor-pointer"
                  style={{
                    backgroundColor: 'var(--m3-primary-container)',
                    color: 'var(--m3-on-primary-container)',
                  }}
                >
                  {bn ? 'ভেট ছাড়পত্র ও মুক্তি' : 'Vet Clearance & Release'}
                </button>
              </div>
            ))
          )}
        </div>
      </div>

      {expiredMeds.length > 0 && (
        <div
          className="rounded-xl border px-3 py-2 font-semibold flex items-center gap-2"
          style={{
            backgroundColor: 'var(--m3-error-container)',
            borderColor: 'var(--m3-error)',
            color: 'var(--m3-error)',
          }}
        >
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>
            {bn ? 'মেয়াদোত্তীর্ণ ওষুধ/ভ্যাকসিন সতর্কতা:' : 'Expired Stock Warning:'}{' '}
            {expiredMeds.map((m) => `${m.name} (${formatDateLocalized(m.expiryDate, lang)})`).join(', ')}
          </span>
        </div>
      )}

      {medNotice && (
        <div
          className="rounded-xl px-3 py-2 font-medium"
          style={{ backgroundColor: 'var(--m3-error-container)', color: 'var(--m3-error)' }}
        >
          {medNotice}
        </div>
      )}

      {/* ==================================================================== */}
      {/* TAB 1: INTERACTIVE MONTHLY VACCINATION CALENDAR                      */}
      {/* ==================================================================== */}
      {subTab === 'calendar' && (
        <div className="space-y-4">
          <div
            className="rounded-2xl border p-4 space-y-3"
            style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <CalendarIcon className="w-4 h-4" style={{ color: 'var(--m3-primary)' }} />
                <span className="font-bold text-sm">{bn ? 'মাসিক টিকা ক্যালেন্ডার' : 'Monthly Vaccination Calendar'}</span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => shiftMonth(-1)}
                  className="p-1.5 rounded-lg border cursor-pointer"
                  style={{ borderColor: 'var(--m3-outline)' }}
                  aria-label="Previous Month"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <span className="font-bold text-sm tabular-nums min-w-[90px] text-center">{calMonth}</span>
                <button
                  type="button"
                  onClick={() => shiftMonth(1)}
                  className="p-1.5 rounded-lg border cursor-pointer"
                  style={{ borderColor: 'var(--m3-outline)' }}
                  aria-label="Next Month"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Filters & Legend */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <select
                value={calSpeciesFilter}
                onChange={(e) => setCalSpeciesFilter(e.target.value)}
                className="rounded-xl border px-3 py-2"
                style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
              >
                <option value="all">{bn ? 'সব প্রজাতি' : 'All Species'}</option>
                {state.speciesCatalog.map((sp) => (
                  <option key={sp.id} value={sp.id}>
                    {bn ? sp.nameBn : sp.nameEn}
                  </option>
                ))}
              </select>
              <select
                value={calStatusFilter}
                onChange={(e) => setCalStatusFilter(e.target.value)}
                className="rounded-xl border px-3 py-2"
                style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
              >
                <option value="all">{bn ? 'সব অবস্থা' : 'All Statuses'}</option>
                <option value="completed">{bn ? 'সম্পন্ন (সবুজ)' : 'Completed'}</option>
                <option value="upcoming">{bn ? 'আগামী টিকা (নীল)' : 'Upcoming'}</option>
                <option value="due_today">{bn ? 'আজকের টিকা (কমলা)' : 'Due Today'}</option>
                <option value="overdue">{bn ? 'সময় পার হয়েছে (লাল)' : 'Overdue'}</option>
                <option value="vet_review">{bn ? 'ভেট রিভিউ প্রয়োজন (বেগুনি)' : 'Vet Review'}</option>
              </select>
            </div>

            {/* Clean Color + Text Legend */}
            <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px]" style={{ color: 'var(--m3-on-surface-variant)' }}>
              <span><b style={{ color: '#16A34A' }}>●</b> {bn ? 'সম্পন্ন' : 'Completed'}</span>
              <span><b style={{ color: '#2563EB' }}>●</b> {bn ? 'আগামী দিনের টিকা' : 'Upcoming'}</span>
              <span><b style={{ color: '#D97706' }}>●</b> {bn ? 'আজকের টিকা' : 'Due Today'}</span>
              <span><b style={{ color: '#DC2626' }}>●</b> {bn ? 'সময় পার হয়েছে' : 'Overdue'}</span>
              <span><b style={{ color: '#7C3AED' }}>●</b> {bn ? 'ভেট রিভিউ প্রয়োজন' : 'Vet Review Needed'}</span>
            </div>

            {/* 7-column Grid */}
            <div className="grid grid-cols-7 gap-1 text-center font-semibold text-[11px]" style={{ color: 'var(--m3-on-surface-variant)' }}>
              {(bn ? ['রবি', 'সোম', 'মঙ্গল', 'বুধ', 'বৃহঃ', 'শুক্র', 'শনি'] : ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']).map((d) => (
                <div key={d} className="py-1">{d}</div>
              ))}
            </div>
            <div className="grid grid-cols-7 gap-1">
              {calendarDays.map((cell, idx) => {
                if (!cell.iso || cell.dayNum === null) {
                  return <div key={`empty-${idx}`} className="min-h-[54px] rounded-lg" />;
                }
                const dayEvents = calendarEvents.filter((e) => e.date === cell.iso);
                const isSelected = cell.iso === selectedCalDate;
                const isToday = cell.iso === today;
                return (
                  <button
                    key={cell.iso}
                    type="button"
                    onClick={() => setSelectedCalDate(cell.iso!)}
                    className="min-h-[56px] rounded-xl border p-1.5 flex flex-col items-start justify-between text-left cursor-pointer"
                    style={{
                      borderColor: isSelected ? 'var(--m3-primary)' : isToday ? '#D97706' : 'var(--m3-outline)',
                      backgroundColor: isSelected ? 'var(--m3-primary-container)' : 'var(--m3-background)',
                    }}
                  >
                    <span className="text-[11px] font-bold tabular-nums">
                      {bn ? toBengaliDigits(cell.dayNum) : cell.dayNum}
                    </span>
                    {dayEvents.length > 0 && (
                      <div className="flex flex-wrap gap-1 items-center w-full">
                        {dayEvents.slice(0, 4).map((ev) => (
                          <span
                            key={ev.id}
                            className="w-2 h-2 rounded-full inline-block"
                            style={{ backgroundColor: dotColor(ev.status) }}
                            title={ev.title}
                          />
                        ))}
                        {dayEvents.length > 4 && (
                          <span className="text-[9px] font-bold">+{dayEvents.length - 4}</span>
                        )}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Selected Day Details */}
            <div className="border-t pt-3 space-y-2" style={{ borderColor: 'var(--m3-outline)' }}>
              <div className="font-bold text-sm tabular-nums">
                {bn ? `তারিখের টিকা সূচি: ${formatDateLocalized(selectedCalDate, 'bn')}` : `Schedule on ${formatDateLocalized(selectedCalDate, 'en')}`}
              </div>
              {selectedDateEvents.length === 0 ? (
                <p style={{ color: 'var(--m3-on-surface-variant)' }}>
                  {bn ? 'এই তারিখে কোনো নির্ধারিত বা সম্পন্ন টিকা নেই।' : 'No vaccinations on this date.'}
                </p>
              ) : (
                selectedDateEvents.map((ev) => (
                  <div
                    key={ev.id}
                    className="rounded-xl border p-2.5 flex flex-wrap justify-between items-center gap-2"
                    style={{ borderColor: 'var(--m3-outline)', backgroundColor: 'var(--m3-background)' }}
                  >
                    <div>
                      <div className="font-bold flex items-center gap-1.5">
                        <span className="w-2.5 h-2.5 rounded-full inline-block" style={{ backgroundColor: dotColor(ev.status) }} />
                        <span>{ev.title} — {ev.animalName}</span>
                      </div>
                      <div className="text-[11px]" style={{ color: 'var(--m3-on-surface-variant)' }}>
                        {ev.detail}
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* TAB 2: INDIVIDUAL VACCINATION LOG FORM (LOT/EXPIRY/PHOTO/RX/COST)    */}
      {/* ==================================================================== */}
      {subTab === 'vaccine' && (
        <div
          className="rounded-2xl border p-4 space-y-3"
          style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}
        >
          <div className="font-bold text-sm flex items-center gap-1.5">
            <Syringe className="w-4 h-4" style={{ color: 'var(--m3-primary)' }} />
            <span>{editingVac ? (bn ? 'টিকার তথ্য সম্পাদনা' : 'Edit Vaccination Record') : (bn ? 'টিকা প্রদান ও বিস্তারিত লগ' : 'Record Vaccination (Full Lot & Traceability)')}</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <label className="space-y-1">
              <span style={{ color: 'var(--m3-on-surface-variant)' }}>{bn ? 'পশু / ব্যাচ *' : 'Animal / Batch *'}</span>
              <select
                value={vacForm.targetId}
                onChange={(e) => {
                  const id = e.target.value;
                  const isPoultry = state.poultryBatches.some((b) => b.id === id);
                  setVacForm({ ...vacForm, targetId: id, targetType: isPoultry ? 'poultry' : 'animal' });
                }}
                className="w-full rounded-xl border px-2.5 py-2"
                style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
              >
                <option value="">{bn ? 'নির্বাচন করুন *' : 'Select Animal/Batch *'}</option>
                {animals.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name} ({a.id})
                  </option>
                ))}
                {state.poultryBatches
                  .filter((b) => b.farmId === farmId)
                  .map((b) => (
                    <option key={b.id} value={b.id}>
                      Poultry: {b.batchCode}
                    </option>
                  ))}
              </select>
            </label>

            <label className="space-y-1">
              <span style={{ color: 'var(--m3-on-surface-variant)' }}>{bn ? 'ক্যাটালগ থেকে টিকা (ঐচ্ছিক)' : 'Preset Catalog Vaccine'}</span>
              <select
                value={vacForm.vaccineId || ''}
                onChange={(e) => {
                  const found = VACCINE_CATALOG.find((v) => v.vaccineId === e.target.value);
                  if (!found) {
                    setVacForm({ ...vacForm, vaccineId: undefined });
                    return;
                  }
                  const repeatDays = found.boosterIntervalDays || found.revaccinationIntervalDays || 180;
                  setVacForm({
                    ...vacForm,
                    vaccineId: found.vaccineId,
                    vaccineName: bn ? found.vaccineNameBn : found.vaccineNameEn,
                    nextDueDate: addDays(vacForm.date || today, repeatDays),
                    cost: found.govtPriceBdt || vacForm.cost,
                  });
                }}
                className="w-full rounded-xl border px-2.5 py-2"
                style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
              >
                <option value="">{bn ? 'ম্যানুয়াল / কাস্টম টিকা' : 'Custom / Manual'}</option>
                {VACCINE_CATALOG.map((v) => (
                  <option key={v.vaccineId} value={v.vaccineId}>
                    [{v.speciesId.toUpperCase()}] {bn ? v.vaccineNameBn : v.vaccineNameEn}
                  </option>
                ))}
              </select>
            </label>

            <Input
              label={bn ? 'টিকার নাম *' : 'Vaccine Name *'}
              value={vacForm.vaccineName}
              onChange={(v) => setVacForm({ ...vacForm, vaccineName: v })}
            />
            <Input
              label={bn ? 'প্রদানের তারিখ *' : 'Date Given *'}
              type="date"
              value={vacForm.date}
              onChange={(v) => setVacForm({ ...vacForm, date: v })}
            />
            <Input
              label={bn ? 'পরবর্তী ডোজের তারিখ' : 'Next Due Date'}
              type="date"
              value={vacForm.nextDueDate}
              onChange={(v) => setVacForm({ ...vacForm, nextDueDate: v })}
            />

            <label className="space-y-1">
              <span style={{ color: 'var(--m3-on-surface-variant)' }}>{bn ? 'ইনভেন্টরি থেকে ভ্যাকসিন (মেয়াদোত্তীর্ণ বাদে)' : 'From Inventory Stock'}</span>
              <select
                value={vacForm.inventoryId || ''}
                onChange={(e) => {
                  const inv = medInventory.find((m) => m.id === e.target.value);
                  if (inv?.expiryDate && inv.expiryDate < today) {
                    setMedNotice(
                      bn
                        ? `সতর্কতা: "${inv.name}" মেয়াদোত্তীর্ণ (${formatDateLocalized(inv.expiryDate, 'bn')}) — ব্যবহার নিষিদ্ধ!`
                        : `Blocked: "${inv.name}" expired!`,
                    );
                    return;
                  }
                  setMedNotice('');
                  setVacForm({
                    ...vacForm,
                    inventoryId: e.target.value || undefined,
                    expiryDate: inv?.expiryDate || vacForm.expiryDate,
                  });
                }}
                className="w-full rounded-xl border px-2.5 py-2"
                style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
              >
                <option value="">{bn ? 'স্টক থেকে কাটবেন না' : 'No stock deduction'}</option>
                {medInventory.map((m) => {
                  const exp = Boolean(m.expiryDate && m.expiryDate < today);
                  return (
                    <option key={m.id} value={m.id} disabled={exp}>
                      {m.name} ({m.quantity} {m.unit}) {exp ? (bn ? '[মেয়াদ শেষ]' : '[EXPIRED]') : ''}
                    </option>
                  );
                })}
              </select>
            </label>

            <Input
              label={bn ? 'ব্যাচ / লট নম্বর' : 'Batch / Lot #'}
              value={vacForm.batchLot || ''}
              onChange={(v) => setVacForm({ ...vacForm, batchLot: v })}
            />
            <Input
              label={bn ? 'প্রস্তুতকারক' : 'Manufacturer'}
              value={vacForm.manufacturer || ''}
              onChange={(v) => setVacForm({ ...vacForm, manufacturer: v })}
            />
            <Input
              label={bn ? 'ভায়ালের মেয়াদ শেষ' : 'Expiry Date'}
              type="date"
              value={vacForm.expiryDate || ''}
              onChange={(v) => setVacForm({ ...vacForm, expiryDate: v })}
            />
            <Input
              label={bn ? 'ভ্যাকসিন খরচ (৳)' : 'Vaccine Cost (৳)'}
              type="number"
              value={String(vacForm.cost)}
              onChange={(v) => setVacForm({ ...vacForm, cost: Number(v) || 0 })}
            />
            <Input
              label={bn ? 'সার্ভিস / ভেট ফি (৳)' : 'Service / Vet Fee (৳)'}
              type="number"
              value={String(vacForm.serviceCost || 0)}
              onChange={(v) => setVacForm({ ...vacForm, serviceCost: Number(v) || 0 })}
            />
            <Input
              label={bn ? 'ব্যবহৃত পরিমাণ (ডোজ/ইউনিট)' : 'Qty Used (doses)'}
              type="number"
              value={String(vacForm.qtyUsed || 0)}
              onChange={(v) => setVacForm({ ...vacForm, qtyUsed: Number(v) || 0 })}
            />
            <Input
              label={bn ? 'খোলা ভায়াল সংখ্যা' : 'Vials Opened'}
              type="number"
              value={String(vacForm.vialsOpened || 0)}
              onChange={(v) => setVacForm({ ...vacForm, vialsOpened: Number(v) || 0 })}
            />
            <Input
              label={bn ? 'অপচয় ডোজ' : 'Wasted Doses'}
              type="number"
              value={String(vacForm.wastedDoses || 0)}
              onChange={(v) => setVacForm({ ...vacForm, wastedDoses: Number(v) || 0 })}
            />
            <Input
              label={bn ? 'প্রেসক্রিপশন / ভেট নোট' : 'Prescription Note'}
              value={vacForm.prescriptionNote || ''}
              onChange={(v) => setVacForm({ ...vacForm, prescriptionNote: v })}
            />
            <Input
              label={bn ? 'পর্যবেক্ষণ (টিকার পর প্রতিক্রিয়া)' : 'Post-Vaccine Observation'}
              value={vacForm.observation || ''}
              onChange={(v) => setVacForm({ ...vacForm, observation: v })}
            />
            <Input
              label={bn ? 'অতিরিক্ত নোট' : 'Notes'}
              value={vacForm.notes}
              onChange={(v) => setVacForm({ ...vacForm, notes: v })}
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => vacPhotoRef.current?.click()}
              className="px-3 py-1.5 rounded-xl border cursor-pointer"
              style={{ borderColor: 'var(--m3-outline)', color: 'var(--m3-primary)' }}
            >
              {vacForm.photoDataUrl ? (bn ? 'ভায়াল/রসিদ ছবি সংযুক্ত ✓' : 'Photo Attached ✓') : (bn ? '+ ভায়াল / প্রেসক্রিপশন ছবি' : '+ Attach Photo')}
            </button>
            <input
              ref={vacPhotoRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) {
                  const r = new FileReader();
                  r.onload = () => setVacForm((p) => ({ ...p, photoDataUrl: String(r.result) }));
                  r.readAsDataURL(f);
                }
                e.target.value = '';
              }}
            />

            <button
              type="button"
              onClick={() => {
                if (!vacForm.targetId || !vacForm.vaccineName.trim()) return;
                if (editingVac && onUpdateVaccination) {
                  onUpdateVaccination({ ...vacForm, farmId });
                } else {
                  const idKey = `${farmId}|${vacForm.targetId}|${vacForm.vaccineId || vacForm.vaccineName}|${vacForm.date}`;
                  onSaveVaccination({
                    ...vacForm,
                    id: makeId('VAC'),
                    farmId,
                    idempotencyKey: idKey,
                  });
                }
                setEditingVac(null);
                setVacForm(emptyVaccineForm(farmId, todayDhaka()));
              }}
              className="px-4 py-2 rounded-xl font-semibold cursor-pointer"
              style={{ backgroundColor: 'var(--m3-primary)', color: 'var(--m3-on-primary)' }}
            >
              {editingVac ? (bn ? 'টিকা আপডেট (PIN)' : 'Update Vaccine (PIN)') : (bn ? 'টিকা সংরক্ষণ ✓' : 'Save Vaccine ✓')}
            </button>
            {editingVac && (
              <button
                type="button"
                onClick={() => {
                  setEditingVac(null);
                  setVacForm(emptyVaccineForm(farmId, todayDhaka()));
                }}
                className="px-3 py-2 cursor-pointer"
              >
                {bn ? 'বাতিল' : 'Cancel'}
              </button>
            )}
          </div>

          <div className="space-y-1.5 pt-2">
            {vaccines.length === 0 ? (
              <p style={{ color: 'var(--m3-on-surface-variant)' }}>
                {bn ? 'এখনো কোনো টিকার লগ নেই।' : 'No vaccinations logged yet.'}
              </p>
            ) : (
              <>
                {vaccines.slice(0, vacListLimit).map((v) => (
                  <div
                    key={v.id}
                    className="rounded-xl border p-3 flex flex-wrap justify-between items-center gap-2 tabular-nums"
                    style={{ borderColor: 'var(--m3-outline)', backgroundColor: 'var(--m3-background)' }}
                  >
                    <div className="space-y-0.5">
                      <div className="font-bold">
                        {v.vaccineName} → {animalName(v.targetId)}
                      </div>
                      <div className="text-[11px]" style={{ color: 'var(--m3-on-surface-variant)' }}>
                        {bn ? 'তারিখ:' : 'Date:'} {formatDateLocalized(v.date, lang)} ·{' '}
                        {bn ? 'পরবর্তী:' : 'Next:'} {v.nextDueDate ? formatDateLocalized(v.nextDueDate, lang) : '-'} ·{' '}
                        {formatBDT(v.cost + (v.serviceCost || 0))}
                        {v.batchLot ? ` · Lot: ${v.batchLot}` : ''}
                        {v.wastedDoses ? ` · ${bn ? 'অপচয়:' : 'Wasted:'} ${v.wastedDoses}` : ''}
                      </div>
                    </div>
                    <div className="flex items-center gap-2.5">
                      {onUpdateVaccination && (
                        <button
                          type="button"
                          onClick={() => {
                            setEditingVac(v);
                            setVacForm(v);
                          }}
                          className="font-semibold cursor-pointer"
                          style={{ color: 'var(--m3-primary)' }}
                        >
                          {bn ? 'সম্পাদনা' : 'Edit'}
                        </button>
                      )}
                      {onDeleteVaccination && (
                        <button
                          type="button"
                          onClick={() => onDeleteVaccination(v)}
                          className="font-semibold cursor-pointer"
                          style={{ color: 'var(--m3-error)' }}
                        >
                          {bn ? 'মুছুন' : 'Delete'}
                        </button>
                      )}
                    </div>
                  </div>
                ))}
                {vaccines.length > vacListLimit && (
                  <button
                    type="button"
                    onClick={() => setVacListLimit((n) => n + 50)}
                    className="w-full py-2 rounded-xl border font-semibold cursor-pointer"
                    style={{ borderColor: 'var(--m3-outline)', color: 'var(--m3-primary)' }}
                  >
                    {bn ? `আরও দেখুন (${vaccines.length - vacListLimit}টি বাকি)` : `Show More (${vaccines.length - vacListLimit} remaining)`}
                  </button>
                )}
              </>
            )}
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* TAB 3: VACCINE STOCK LOTS & 7/30/90-DAY PURCHASE PLANNER             */}
      {/* ==================================================================== */}
      {subTab === 'stock_plan' && (
        <div className="space-y-4">
          {/* 7 / 30 / 90 Day Purchase Planner */}
          <div
            className="rounded-2xl border p-4 space-y-3"
            style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-bold text-sm flex items-center gap-1.5">
                  <Package className="w-4 h-4" style={{ color: 'var(--m3-primary)' }} />
                  <span>{bn ? 'স্মার্ট ভ্যাকসিন ক্রয় ও ঘাটতি পরিকল্পনা' : 'Smart Vaccine Purchase Planner'}</span>
                </h3>
                <p className="text-[11px]" style={{ color: 'var(--m3-on-surface-variant)' }}>
                  {bn
                    ? 'শুধুমাত্র মেয়াদ থাকা (Unexpired) স্টক গণনা করা হয়; মেয়াদোত্তীর্ণ লট স্বয়ংক্রিয়ভাবে বাদ দেওয়া হয়েছে।'
                    : 'Only unexpired lots and inventory are counted; expired stock is automatically excluded.'}
                </p>
              </div>
              <div className="flex gap-1.5">
                {([7, 30, 90] as const).map((h) => (
                  <button
                    key={h}
                    type="button"
                    onClick={() => setPlanHorizon(h)}
                    className="px-3 py-1.5 rounded-xl border font-semibold cursor-pointer tabular-nums"
                    style={{
                      borderColor: 'var(--m3-outline)',
                      backgroundColor: planHorizon === h ? 'var(--m3-primary)' : 'var(--m3-background)',
                      color: planHorizon === h ? 'var(--m3-on-primary)' : 'var(--m3-on-surface)',
                    }}
                  >
                    {bn ? `${toBengaliDigits(h)} দিন` : `${h} Days`}
                  </button>
                ))}
              </div>
            </div>

            {/* Summary KPIs */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 tabular-nums">
              <div className="rounded-xl border p-2.5" style={{ borderColor: 'var(--m3-outline)' }}>
                <div className="text-[11px]" style={{ color: 'var(--m3-on-surface-variant)' }}>{bn ? 'মোট প্রয়োজন ডোজ' : 'Required Doses'}</div>
                <div className="font-bold text-base">{bn ? toBengaliDigits(vaccinePlan.totalRequiredDoses) : vaccinePlan.totalRequiredDoses}</div>
              </div>
              <div className="rounded-xl border p-2.5" style={{ borderColor: 'var(--m3-outline)' }}>
                <div className="text-[11px]" style={{ color: 'var(--m3-on-surface-variant)' }}>{bn ? 'ঘাটতি ডোজ' : 'Shortfall Doses'}</div>
                <div className="font-bold text-base" style={{ color: vaccinePlan.totalShortfallDoses > 0 ? 'var(--m3-error)' : '#16A34A' }}>
                  {bn ? toBengaliDigits(vaccinePlan.totalShortfallDoses) : vaccinePlan.totalShortfallDoses}
                </div>
              </div>
              <div className="rounded-xl border p-2.5" style={{ borderColor: 'var(--m3-outline)' }}>
                <div className="text-[11px]" style={{ color: 'var(--m3-on-surface-variant)' }}>{bn ? 'সম্ভাব্য ক্রয় বাজেট' : 'Est. Purchase Budget'}</div>
                <div className="font-bold text-base" style={{ color: 'var(--m3-primary)' }}>{formatBDT(vaccinePlan.totalEstimatedBudgetBdt)}</div>
              </div>
              <div className="rounded-xl border p-2.5" style={{ borderColor: 'var(--m3-outline)' }}>
                <div className="text-[11px]" style={{ color: 'var(--m3-on-surface-variant)' }}>{bn ? 'বাদ দেওয়া মেয়াদোত্তীর্ণ লট' : 'Expired Lots Excluded'}</div>
                <div className="font-bold text-base" style={{ color: vaccinePlan.expiredStockCount > 0 ? 'var(--m3-error)' : 'var(--m3-on-surface)' }}>
                  {bn ? toBengaliDigits(vaccinePlan.expiredStockCount) : vaccinePlan.expiredStockCount}
                </div>
              </div>
            </div>

            {vaccinePlan.lines.length === 0 ? (
              <p style={{ color: 'var(--m3-on-surface-variant)' }}>
                {bn ? `আগামী ${toBengaliDigits(planHorizon)} দিনে কোনো টিকার চাহিদা নেই।` : `No vaccine demand in the next ${planHorizon} days.`}
              </p>
            ) : (
              <div className="space-y-2 tabular-nums">
                {vaccinePlan.lines.map((line) => (
                  <div
                    key={line.vaccineId}
                    className="rounded-xl border p-3 flex flex-wrap justify-between items-center gap-2"
                    style={{ borderColor: 'var(--m3-outline)', backgroundColor: 'var(--m3-background)' }}
                  >
                    <div className="space-y-0.5">
                      <div className="font-bold">{bn ? line.vaccineNameBn : line.vaccineNameEn}</div>
                      <div className="text-[11px]" style={{ color: 'var(--m3-on-surface-variant)' }}>
                        {bn ? 'প্রয়োজন:' : 'Needed:'} {line.requiredDoses} · {bn ? 'বৈধ স্টক:' : 'Usable Stock:'} {line.usableStockDoses} ·{' '}
                        {bn ? 'প্রথম তারিখ:' : 'Earliest:'} {formatDateLocalized(line.earliestDueDate, lang)}
                      </div>
                      <div className="text-[11px]" style={{ color: 'var(--m3-on-surface-variant)' }}>
                        {bn ? 'পশু:' : 'Animals:'} {line.animalNames.join(', ')}
                      </div>
                    </div>
                    <div className="text-right">
                      {line.shortfallDoses > 0 ? (
                        <>
                          <div className="font-bold" style={{ color: 'var(--m3-error)' }}>
                            {bn ? `ঘাটতি: ${toBengaliDigits(line.shortfallDoses)} ডোজ (${toBengaliDigits(line.vialsToBuy)} ভায়াল)` : `Buy ${line.vialsToBuy} vials (${line.shortfallDoses} doses)`}
                          </div>
                          <div className="text-[11px]" style={{ color: 'var(--m3-on-surface-variant)' }}>
                            {bn ? 'আনুমানিক বাজেট:' : 'Est. Cost:'} {formatBDT(line.estimatedBudgetBdt)}
                          </div>
                        </>
                      ) : (
                        <span className="font-bold" style={{ color: '#16A34A' }}>
                          {bn ? 'স্টক পর্যাপ্ত ✓' : 'In Stock ✓'}
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Vaccine Lot / Vial CRUD */}
          <div
            className="rounded-2xl border p-4 space-y-3"
            style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}
          >
            <div className="font-bold text-sm">
              {bn ? 'ভ্যাকসিন ব্যাচ/লট, কোল্ড-চেইন ও অপচয় ট্র্যাকার' : 'Vaccine Lot, Vial & Wastage Inventory'}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
              <label className="space-y-1">
                <span style={{ color: 'var(--m3-on-surface-variant)' }}>{bn ? 'টিকা নির্বাচন *' : 'Vaccine *'}</span>
                <select
                  value={lotForm.vaccineId || ''}
                  onChange={(e) => {
                    const sch = VACCINE_CATALOG.find((v) => v.vaccineId === e.target.value);
                    setLotForm({
                      ...lotForm,
                      vaccineId: e.target.value || undefined,
                      vaccineName: sch ? (bn ? sch.vaccineNameBn : sch.vaccineNameEn) : lotForm.vaccineName,
                      dosesPerVial: sch?.dosesPerVial || lotForm.dosesPerVial,
                      costPerVial: sch?.govtPriceBdt || lotForm.costPerVial,
                      remainingDoses: lotForm.vialCount * (sch?.dosesPerVial || lotForm.dosesPerVial),
                    });
                  }}
                  className="w-full rounded-xl border px-2.5 py-2"
                  style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
                >
                  {VACCINE_CATALOG.map((v) => (
                    <option key={v.vaccineId} value={v.vaccineId}>
                      [{v.speciesId}] {bn ? v.vaccineNameBn : v.vaccineNameEn}
                    </option>
                  ))}
                </select>
              </label>
              <Input label={bn ? 'ব্যাচ / লট #' : 'Batch / Lot #'} value={lotForm.batchLot} onChange={(v) => setLotForm({ ...lotForm, batchLot: v })} />
              <Input label={bn ? 'প্রস্তুতকারক' : 'Manufacturer'} value={lotForm.manufacturer} onChange={(v) => setLotForm({ ...lotForm, manufacturer: v })} />
              <Input label={bn ? 'মেয়াদ শেষের তারিখ *' : 'Expiry Date *'} type="date" value={lotForm.expiryDate} onChange={(v) => setLotForm({ ...lotForm, expiryDate: v })} />
              <Input
                label={bn ? 'ভায়াল সংখ্যা' : 'Vial Count'}
                type="number"
                value={String(lotForm.vialCount)}
                onChange={(v) => {
                  const vc = Math.max(0, Number(v) || 0);
                  setLotForm({
                    ...lotForm,
                    vialCount: vc,
                    remainingDoses: Math.max(0, vc * lotForm.dosesPerVial - lotForm.wastedDoses),
                  });
                }}
              />
              <Input
                label={bn ? 'প্রতি ভায়ালে ডোজ' : 'Doses / Vial'}
                type="number"
                value={String(lotForm.dosesPerVial)}
                onChange={(v) => {
                  const dpv = Math.max(1, Number(v) || 1);
                  setLotForm({
                    ...lotForm,
                    dosesPerVial: dpv,
                    remainingDoses: Math.max(0, lotForm.vialCount * dpv - lotForm.wastedDoses),
                  });
                }}
              />
              <Input label={bn ? 'ভায়াল মূল্য (৳)' : 'Price / Vial (৳)'} type="number" value={String(lotForm.costPerVial)} onChange={(v) => setLotForm({ ...lotForm, costPerVial: Number(v) || 0 })} />
              <div className="flex items-end">
                <button
                  type="button"
                  onClick={() => {
                    if (!lotForm.vaccineName.trim()) return;
                    onSaveVaccineLot?.({ ...lotForm, id: makeId('VLT'), farmId });
                    setLotForm({
                      ...lotForm,
                      id: makeId('VLT'),
                      batchLot: '',
                    });
                  }}
                  className="w-full py-2 rounded-xl font-semibold cursor-pointer"
                  style={{ backgroundColor: 'var(--m3-primary)', color: 'var(--m3-on-primary)' }}
                >
                  {bn ? '+ ভ্যাকসিন লট যোগ' : '+ Add Vaccine Lot'}
                </button>
              </div>
            </div>

            {vaccineLots.length > 0 && (
              <div className="space-y-1.5 pt-2 tabular-nums">
                {vaccineLots.map((lot) => {
                  const isExpired = Boolean(lot.expiryDate && lot.expiryDate < today);
                  return (
                    <div
                      key={lot.id}
                      className="rounded-xl border p-2.5 flex flex-wrap justify-between items-center gap-2"
                      style={{
                        borderColor: isExpired ? 'var(--m3-error)' : 'var(--m3-outline)',
                        backgroundColor: isExpired ? 'var(--m3-error-container)' : 'var(--m3-background)',
                      }}
                    >
                      <div>
                        <div className="font-bold">
                          {lot.vaccineName} · Lot {lot.batchLot || '-'} ({lot.manufacturer})
                        </div>
                        <div className="text-[11px]" style={{ color: isExpired ? 'var(--m3-error)' : 'var(--m3-on-surface-variant)' }}>
                          {bn ? 'অবশিষ্ট ডোজ:' : 'Remaining:'} {lot.remainingDoses} · {bn ? 'মেয়াদ:' : 'Expiry:'} {formatDateLocalized(lot.expiryDate, lang)}
                          {isExpired && (bn ? ' (মেয়াদোত্তীর্ণ — পরিকল্পনা থেকে বাদ)' : ' (EXPIRED — Excluded)')}
                        </div>
                      </div>
                      {onDeleteVaccineLot && (
                        <button
                          type="button"
                          onClick={() => onDeleteVaccineLot(lot)}
                          className="font-semibold cursor-pointer"
                          style={{ color: 'var(--m3-error)' }}
                        >
                          {bn ? 'মুছুন' : 'Delete'}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* TAB 4: VETERINARY SCHEDULE REFERENCE LIBRARY                         */}
      {/* ==================================================================== */}
      {subTab === 'vet_library' && (
        <div
          className="rounded-2xl border p-4 space-y-3"
          style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-bold text-sm flex items-center gap-1.5">
                <BookOpen className="w-4 h-4" style={{ color: 'var(--m3-primary)' }} />
                <span>{bn ? 'সরকারি DLS ও ভেটেরিনারি টিকা সূচি লাইব্রেরি' : 'Veterinary Vaccine Schedule Reference Library'}</span>
              </h3>
              <p className="text-[11px]" style={{ color: 'var(--m3-on-surface-variant)' }}>
                {bn
                  ? 'কুড়িগ্রাম জেলা প্রাণিসম্পদ দপ্তর (DLS), কৃষি কথা, কৃষি স্কুল অনলাইন এবং ব্ল্যাক বেঙ্গল খামার চার্ট অনুযায়ী। দ্বন্দ্বযুক্ত বয়স বা সূচিতে ভেট রিভিউ বাধ্যতামূলক।'
                  : 'Compiled from Kurigram DLS, Krishi Katha, Krishi School Online, and Black Bengal goat charts.'}
              </p>
            </div>
          </div>

          <div
            className="rounded-xl border px-3 py-2 flex items-start gap-2 text-[11px] font-medium"
            style={{ backgroundColor: '#FEF3C7', borderColor: '#D97706', color: '#92400E' }}
          >
            <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
            <span>
              {bn
                ? 'এই টিকার সময়সূচি নিশ্চিত করতে পশুচিকিৎসকের পরামর্শ প্রয়োজন। ভ্যাকসিন অবশ্যই ২–৮°C কোল্ড-চেইনে সংরক্ষণ করুন এবং কৃমিনাশকের ৭–১৪ দিন পর সুস্থ পশুকে দিন।'
                : 'Consult a registered veterinarian before administering conflicting or age-sensitive schedules. Maintain 2–8°C cold chain.'}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <select
              value={libGroup}
              onChange={(e) => setLibGroup(e.target.value as typeof libGroup)}
              className="rounded-xl border px-3 py-2"
              style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
            >
              <option value="all">{bn ? 'সব প্রজাতি গ্রুপ' : 'All Species Groups'}</option>
              <option value="goat_sheep">{bn ? 'ছাগল ও ভেড়া' : 'Goat & Sheep'}</option>
              <option value="cattle_buffalo">{bn ? 'গরু ও মহিষ' : 'Cattle & Buffalo'}</option>
              <option value="poultry_birds">{bn ? 'হাঁস-মুরগি ও কবুতর' : 'Poultry & Birds'}</option>
            </select>
            <select
              value={libApproval}
              onChange={(e) => setLibApproval(e.target.value as typeof libApproval)}
              className="rounded-xl border px-3 py-2"
              style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
            >
              <option value="all">{bn ? 'সব অনুমোদন অবস্থা' : 'All Approval Statuses'}</option>
              <option value="verified_schedule">{bn ? 'যাচাইকৃত সূচি' : 'Verified Schedule'}</option>
              <option value="vet_review_required">{bn ? 'ভেট রিভিউ প্রয়োজন' : 'Vet Review Required'}</option>
            </select>
          </div>

          <div className="space-y-2 tabular-nums">
            {filteredVetLibrary.map((item) => {
              const ap = APPROVAL_LABELS[item.approvalStatus];
              return (
                <div
                  key={item.id}
                  className="rounded-xl border p-3 space-y-1"
                  style={{ borderColor: 'var(--m3-outline)', backgroundColor: 'var(--m3-background)' }}
                >
                  <div className="flex flex-wrap justify-between items-start gap-2">
                    <div className="font-bold text-sm">{bn ? item.vaccineNameBn : item.vaccineNameEn}</div>
                    <span className="text-[11px] font-bold" style={{ color: ap.color }}>
                      {bn ? ap.bn : ap.en} · ৳{bn ? toBengaliDigits(item.govtPriceBdt) : item.govtPriceBdt}/{bn ? 'ভায়াল' : 'vial'}
                    </span>
                  </div>
                  <div className="text-[11px]">
                    <b>{bn ? 'প্রয়োগের বয়স:' : 'Age:'}</b> {item.ageRuleBn} · <b>{bn ? 'বুস্টার ও পুনরাবৃত্তি:' : 'Repeat:'}</b> {item.boosterAndRepeatBn}
                  </div>
                  <div className="text-[11px]" style={{ color: 'var(--m3-on-surface-variant)' }}>
                    <b>{bn ? 'মাত্রা ও প্রয়োগবিধি:' : 'Dosage:'}</b> {item.dosageAndRouteBn} · <b>{bn ? 'সূত্র:' : 'Source:'}</b> {item.sourceAttribution}
                  </div>
                  {item.conflictNoteBn && (
                    <div className="text-[11px] font-semibold" style={{ color: '#B45309' }}>
                      ⚠ {item.conflictNoteBn}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* TAB 5: TREATMENT + PRIOR SAME-DISEASE ADVISORY + DOSE LOGS           */}
      {/* ==================================================================== */}
      {subTab === 'treatment' && (
        <>
          <div
            className="rounded-2xl border p-4 space-y-3"
            style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}
          >
            <div className="font-bold text-sm">
              {editing ? (bn ? 'চিকিৎসা সম্পাদনা' : 'Edit Treatment') : (bn ? 'নতুন চিকিৎসা ও ওষুধ রেকর্ড' : 'New Treatment Record')}
            </div>

            {priorDiseaseMatches.length > 0 && (
              <div
                className="rounded-xl border p-3 space-y-1 text-[11px]"
                style={{ backgroundColor: '#EFF6FF', borderColor: '#3B82F6', color: '#1E3A8A' }}
              >
                <div className="font-bold">
                  {bn
                    ? 'পূর্ববর্তী একই রোগের চিকিৎসার ইতিহাস (শুধুমাত্র তথ্য ও পরামর্শমূলক — স্বয়ংক্রিয় ডোজ নয়):'
                    : 'Prior Same-Disease History Advisory (Informational only):'}
                </div>
                {priorDiseaseMatches.map((m) => (
                  <div key={m.id}>
                    • {animalName(m.animalId)} ({formatDateLocalized(m.startDate, lang)}): {m.diseaseName} —{' '}
                    {bn ? 'ওষুধ:' : 'Med:'} {m.medicineName || '-'} ({m.dose || '-'}) · {bn ? 'ভেট:' : 'Vet:'} {m.vetName || '-'}
                  </div>
                ))}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <label className="block space-y-1">
                <span>{bn ? 'পশু নির্বাচন *' : 'Animal *'}</span>
                <select
                  value={form.animalId}
                  onChange={(e) => setForm({ ...form, animalId: e.target.value })}
                  className="w-full rounded-xl border px-2.5 py-2"
                  style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
                >
                  <option value="">{bn ? 'নির্বাচন' : 'Select'}</option>
                  {animals.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name} ({a.id})
                    </option>
                  ))}
                </select>
              </label>
              <Input label={bn ? 'রোগের নাম *' : 'Disease Name *'} value={form.diseaseName} onChange={(v) => setForm({ ...form, diseaseName: v })} />
              <Input label={bn ? 'রোগের লক্ষণ' : 'Symptoms'} value={form.symptoms} onChange={(v) => setForm({ ...form, symptoms: v })} />
              <Input label={bn ? 'শুরুর তারিখ' : 'Start Date'} type="date" value={form.startDate} onChange={(v) => setForm({ ...form, startDate: v })} />
              <Input label={bn ? 'চিকিৎসার বিস্তারিত' : 'Treatment Details'} value={form.treatmentDetails} onChange={(v) => setForm({ ...form, treatmentDetails: v })} />
              <label className="block space-y-1">
                <span>{bn ? 'স্টক থেকে ওষুধ (ঐচ্ছিক)' : 'Inventory Med (opt)'}</span>
                <select
                  value={form.medicineInventoryId || ''}
                  onChange={(e) => {
                    const inv = medInventory.find((m) => m.id === e.target.value);
                    if (inv?.expiryDate && inv.expiryDate < today) {
                      setMedNotice(
                        bn
                          ? `সতর্কতা: "${inv.name}" মেয়াদোত্তীর্ণ (${formatDateLocalized(inv.expiryDate, 'bn')}) — ব্যবহার করা যাবে না!`
                          : `Blocked: "${inv.name}" expired on ${inv.expiryDate}!`,
                      );
                      return;
                    }
                    setMedNotice('');
                    setForm({
                      ...form,
                      medicineInventoryId: e.target.value || undefined,
                      medicineName: inv ? inv.name : form.medicineName,
                    });
                  }}
                  className="w-full rounded-xl border px-2.5 py-2"
                  style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
                >
                  <option value="">{bn ? 'ম্যানুয়াল ওষুধ' : 'Manual entry'}</option>
                  {medInventory.map((m) => {
                    const isExpired = Boolean(m.expiryDate) && m.expiryDate < today;
                    return (
                      <option key={m.id} value={m.id} disabled={isExpired}>
                        {m.name} ({m.quantity} {m.unit})
                        {isExpired ? (bn ? ' [মেয়াদ শেষ]' : ' [EXPIRED]') : ''}
                      </option>
                    );
                  })}
                </select>
              </label>
              <Input label={bn ? 'ওষুধের নাম' : 'Medicine Name'} value={form.medicineName} onChange={(v) => setForm({ ...form, medicineName: v })} />
              <Input label={bn ? 'ব্যবহৃত পরিমাণ (স্টক কমবে)' : 'Qty Used'} type="number" value={String(form.medicineQtyUsed || 0)} onChange={(v) => setForm({ ...form, medicineQtyUsed: Number(v) || 0 })} />
              <Input label={bn ? 'ডোজ (চিকিৎসকের নির্দেশ)' : 'Dose'} value={form.dose} onChange={(v) => setForm({ ...form, dose: v })} />
              <Input label={bn ? 'সময়কাল (দিন)' : 'Duration (days)'} type="number" value={String(form.durationDays)} onChange={(v) => setForm({ ...form, durationDays: Number(v) || 0 })} />
              <Input label={bn ? 'ওষুধের সময়সূচি' : 'Schedule'} value={form.schedule} onChange={(v) => setForm({ ...form, schedule: v })} />
              <Input label={bn ? 'পশুচিকিৎসকের নাম' : 'Vet Name'} value={form.vetName} onChange={(v) => setForm({ ...form, vetName: v })} />
              <Input label={bn ? 'চিকিৎসকের ফোন' : 'Vet Phone'} value={form.vetPhone} onChange={(v) => setForm({ ...form, vetPhone: v })} />
              <Input label={bn ? 'চিকিৎসার মোট খরচ (৳)' : 'Total Cost (৳)'} type="number" value={String(form.cost)} onChange={(v) => setForm({ ...form, cost: Number(v) || 0 })} />
              <Input label={bn ? 'সুস্থ হওয়ার তারিখ' : 'Recovery Date'} type="date" value={form.recoveryDate} onChange={(v) => setForm({ ...form, recoveryDate: v })} />
              <Input label={bn ? 'ফলো-আপ তারিখ' : 'Follow-up Date'} type="date" value={form.followUpDate} onChange={(v) => setForm({ ...form, followUpDate: v })} />
              <Input label={bn ? 'অসুস্থ অবস্থায় খাদ্য গ্রহণ' : 'Sick Feed Intake'} value={form.sickFeedIntake} onChange={(v) => setForm({ ...form, sickFeedIntake: v })} />
              <Input label={bn ? 'পানি গ্রহণ' : 'Sick Water Intake'} value={form.sickWaterIntake} onChange={(v) => setForm({ ...form, sickWaterIntake: v })} />
              <Input label={bn ? 'কোয়ারেন্টাইন শেড/স্থান' : 'Quarantine Pen'} value={form.quarantinePen} onChange={(v) => setForm({ ...form, quarantinePen: v })} />
            </div>

            <div className="flex flex-wrap gap-4 items-center">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.quarantine}
                  onChange={(e) => setForm({ ...form, quarantine: e.target.checked })}
                  className="accent-[#075E45] h-4 w-4"
                />
                <span>{bn ? 'কোয়ারেন্টাইনে রাখুন' : 'Quarantine Active'}</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.isEmergency}
                  onChange={(e) => setForm({ ...form, isEmergency: e.target.checked })}
                  className="accent-red-600 h-4 w-4"
                />
                <span>{bn ? 'জরুরি সতর্কতা' : 'Emergency Alert'}</span>
              </label>
              <button
                type="button"
                onClick={() => medPhotoRef.current?.click()}
                className="px-3 py-1 rounded-lg border cursor-pointer"
                style={{ borderColor: 'var(--m3-outline)', color: 'var(--m3-primary)' }}
              >
                {bn ? 'ওষুধের ছবি যোগ' : 'Attach Medicine Photo'}
              </button>
              <input
                ref={medPhotoRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) {
                    const reader = new FileReader();
                    reader.onload = () => setForm((prev) => ({ ...prev, medicinePhoto: String(reader.result) }));
                    reader.readAsDataURL(f);
                  }
                  e.target.value = '';
                }}
              />
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={handleSaveHealth}
                className="px-4 py-2 rounded-xl font-semibold cursor-pointer"
                style={{ backgroundColor: 'var(--m3-primary)', color: 'var(--m3-on-primary)' }}
              >
                {editing ? (bn ? 'আপডেট' : 'Update') : (bn ? 'সংরক্ষণ' : 'Save')}
              </button>
              {editing && (
                <button
                  type="button"
                  onClick={() => {
                    setEditing(null);
                    setForm(emptyHealth(farmId));
                  }}
                  className="px-3 py-2 cursor-pointer"
                >
                  {bn ? 'বাতিল' : 'Cancel'}
                </button>
              )}
            </div>
          </div>

          {diseaseSummary.length > 0 && (
            <div
              className="rounded-2xl border p-4 space-y-1.5"
              style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}
            >
              <div className="font-bold text-sm">{bn ? 'রোগভিত্তিক রিপোর্ট' : 'Disease-wise Report'}</div>
              {diseaseSummary.map(([disease, stat]) => (
                <div key={disease} className="flex justify-between tabular-nums">
                  <span>{disease} ({stat.count} {bn ? 'বার' : 'cases'})</span>
                  <span className="font-semibold">{formatBDT(stat.cost)}</span>
                </div>
              ))}
            </div>
          )}

          <div className="space-y-2">
            {healthList.slice(0, healthListLimit).map((h) => {
              const recDays = calcHealthRecoveryDays(h);
              const logs = h.doseScheduleLogs || [];
              return (
                <div
                  key={h.id}
                  className="rounded-xl border p-3 space-y-2"
                  style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}
                >
                  <div className="flex flex-wrap justify-between gap-2">
                    <div className="space-y-0.5">
                      <div className="font-semibold">
                        {animalName(h.animalId)} — {h.diseaseName} ({formatBDT(h.cost)})
                      </div>
                      <div style={{ color: 'var(--m3-on-surface-variant)' }}>
                        {bn ? 'ওষুধ:' : 'Med:'} {h.medicineName} ({h.dose}) · {bn ? 'শুরু:' : 'Start:'} {formatDateLocalized(h.startDate, lang)} ·{' '}
                        {h.recoveryDate
                          ? `${bn ? 'সুস্থ:' : 'Recovered:'} ${formatDateLocalized(h.recoveryDate, lang)} (${recDays ?? 0} ${bn ? 'দিন' : 'days'})`
                          : bn ? 'চিকিৎসা চলমান' : 'Ongoing'}
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-2 items-center">
                      {!h.recoveryDate && (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              const nextLogs = [
                                ...(h.doseScheduleLogs || []),
                                { id: makeId('DOSE'), date: todayDhaka(), status: 'given' as const },
                              ];
                              onSaveHealth({ ...h, doseScheduleLogs: nextLogs }, true);
                            }}
                            className="px-2 py-1 rounded-lg border font-semibold cursor-pointer"
                            style={{ borderColor: 'var(--m3-outline)', color: '#075E45' }}
                          >
                            + {bn ? 'ডোজ দেওয়া হয়েছে' : 'Log Dose Given'}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              if (h.quarantine) {
                                setClearanceForm({ vetName: h.vetName || '', examNote: '', confirmed: false });
                                setQuarantineReleaseTarget(h);
                                return;
                              }
                              const recDate = todayDhaka();
                              onSaveHealth(
                                {
                                  ...h,
                                  quarantine: false,
                                  recoveryDate: recDate,
                                  recoveryDays: calcHealthRecoveryDays({ ...h, recoveryDate: recDate }) ?? undefined,
                                },
                                true,
                              );
                            }}
                            className="px-2 py-1 rounded-lg font-semibold cursor-pointer"
                            style={{ backgroundColor: 'var(--m3-primary-container)', color: 'var(--m3-on-primary-container)' }}
                          >
                            {h.quarantine
                              ? (bn ? 'ভেট ছাড়পত্রে মুক্ত করুন' : 'Vet Clearance')
                              : (bn ? 'সুস্থ হয়েছে (PIN)' : 'Mark Healthy (PIN)')}
                          </button>
                        </>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setEditing(h);
                          setForm(h);
                        }}
                        className="font-semibold cursor-pointer"
                        style={{ color: 'var(--m3-primary)' }}
                      >
                        {bn ? 'সম্পাদনা' : 'Edit'}
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteHealth(h)}
                        className="font-semibold cursor-pointer"
                        style={{ color: 'var(--m3-error)' }}
                      >
                        {bn ? 'মুছুন' : 'Delete'}
                      </button>
                    </div>
                  </div>
                  {logs.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {logs.map((d) => (
                        <button
                          key={d.id}
                          type="button"
                          onClick={() => {
                            const nextStatus =
                              d.status === 'given' ? 'missed' : d.status === 'missed' ? 'pending' : 'given';
                            onSaveHealth(
                              {
                                ...h,
                                doseScheduleLogs: logs.map((x) => (x.id === d.id ? { ...x, status: nextStatus } : x)),
                              },
                              true,
                            );
                          }}
                          className="px-2 py-0.5 rounded-lg border text-[11px] cursor-pointer"
                          style={{
                            borderColor: 'var(--m3-outline)',
                            backgroundColor: d.status === 'given' ? '#DCFCE7' : d.status === 'missed' ? 'var(--m3-error-container)' : 'var(--m3-background)',
                            color: d.status === 'given' ? '#075E45' : 'var(--m3-on-surface)',
                          }}
                        >
                          {formatDateLocalized(d.date, lang)}: {d.status.toUpperCase()}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
            {healthList.length > healthListLimit && (
              <button
                type="button"
                onClick={() => setHealthListLimit((n) => n + 50)}
                className="w-full py-2 rounded-xl border font-semibold cursor-pointer"
                style={{ borderColor: 'var(--m3-outline)', color: 'var(--m3-primary)' }}
              >
                {bn ? `আরও দেখুন (${healthList.length - healthListLimit}টি বাকি)` : `Show More (${healthList.length - healthListLimit} remaining)`}
              </button>
            )}
          </div>
        </>
      )}

      {/* ==================================================================== */}
      {/* TAB 6: DEWORMING                                                     */}
      {/* ==================================================================== */}
      {subTab === 'deworm' && (
        <div
          className="rounded-2xl border p-4 space-y-3"
          style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}
        >
          <div className="font-bold text-sm">{bn ? 'কৃমিনাশক রেকর্ড (ভ্যাকসিনের ৭–১৪ দিন আগে উত্তম)' : 'Deworming Records'}</div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <select
              value={dewForm.animalId}
              onChange={(e) => setDewForm({ ...dewForm, animalId: e.target.value })}
              className="rounded-xl border px-2.5 py-2"
              style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
            >
              <option value="">{bn ? 'পশু নির্বাচন *' : 'Select Animal *'}</option>
              {animals.map((a) => (
                <option key={a.id} value={a.id}>{a.name} ({a.id})</option>
              ))}
            </select>
            <input
              type="text"
              value={dewForm.medicineName}
              onChange={(e) => setDewForm({ ...dewForm, medicineName: e.target.value })}
              placeholder={bn ? 'কৃমিনাশক ওষুধ *' : 'Dewormer *'}
              className="rounded-xl border px-2.5 py-2"
              style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
            />
            <input
              type="date"
              value={dewForm.date}
              onChange={(e) => setDewForm({ ...dewForm, date: e.target.value })}
              className="rounded-xl border px-2.5 py-2"
              style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
            />
            <input
              type="date"
              value={dewForm.nextDueDate}
              onChange={(e) => setDewForm({ ...dewForm, nextDueDate: e.target.value })}
              className="rounded-xl border px-2.5 py-2"
              style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
            />
            <input
              type="number"
              value={dewForm.cost}
              onChange={(e) => setDewForm({ ...dewForm, cost: Number(e.target.value) || 0 })}
              placeholder={bn ? 'খরচ (৳)' : 'Cost (৳)'}
              className="rounded-xl border px-2.5 py-2"
              style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
            />
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  if (!dewForm.animalId || !dewForm.medicineName.trim()) return;
                  if (editingDew && onUpdateDeworming) {
                    onUpdateDeworming({ ...dewForm, farmId });
                  } else {
                    onSaveDeworming({ ...dewForm, id: makeId('DWR'), farmId });
                  }
                  setEditingDew(null);
                  setDewForm({
                    id: makeId('DWR'),
                    farmId,
                    animalId: '',
                    medicineName: '',
                    date: todayDhaka(),
                    nextDueDate: '',
                    cost: 0,
                    notes: '',
                  });
                }}
                className="px-4 py-2 rounded-xl font-semibold cursor-pointer"
                style={{ backgroundColor: 'var(--m3-primary)', color: 'var(--m3-on-primary)' }}
              >
                {editingDew ? (bn ? 'আপডেট (PIN)' : 'Update (PIN)') : (bn ? 'সংরক্ষণ' : 'Save')}
              </button>
              {editingDew && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingDew(null);
                    setDewForm({
                      id: makeId('DWR'),
                      farmId,
                      animalId: '',
                      medicineName: '',
                      date: todayDhaka(),
                      nextDueDate: '',
                      cost: 0,
                      notes: '',
                    });
                  }}
                  className="px-3 py-2 cursor-pointer"
                >
                  {bn ? 'বাতিল' : 'Cancel'}
                </button>
              )}
            </div>
          </div>
          <div className="space-y-1.5 pt-2 tabular-nums">
            {deworming.slice(0, dewListLimit).map((d) => (
              <div
                key={d.id}
                className="rounded-xl border p-2.5 flex flex-wrap justify-between items-center gap-2"
                style={{ borderColor: 'var(--m3-outline)' }}
              >
                <span>{d.medicineName} → {animalName(d.animalId)} ({formatDateLocalized(d.date, lang)})</span>
                <div className="flex items-center gap-2.5">
                  <span>{bn ? 'পরবর্তী:' : 'Next:'} {formatDateLocalized(d.nextDueDate, lang)} · {formatBDT(d.cost)}</span>
                  {onUpdateDeworming && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingDew(d);
                        setDewForm(d);
                      }}
                      className="font-semibold cursor-pointer"
                      style={{ color: 'var(--m3-primary)' }}
                    >
                      {bn ? 'সম্পাদনা' : 'Edit'}
                    </button>
                  )}
                  {onDeleteDeworming && (
                    <button
                      type="button"
                      onClick={() => onDeleteDeworming(d)}
                      className="font-semibold cursor-pointer"
                      style={{ color: 'var(--m3-error)' }}
                    >
                      {bn ? 'মুছুন' : 'Delete'}
                    </button>
                  )}
                </div>
              </div>
            ))}
            {deworming.length > dewListLimit && (
              <button
                type="button"
                onClick={() => setDewListLimit((n) => n + 50)}
                className="w-full py-2 rounded-xl border font-semibold cursor-pointer"
                style={{ borderColor: 'var(--m3-outline)', color: 'var(--m3-primary)' }}
              >
                {bn ? `আরও দেখুন (${deworming.length - dewListLimit}টি বাকি)` : `Show More (${deworming.length - dewListLimit} remaining)`}
              </button>
            )}
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* TAB 7: BIOSECURITY                                                   */}
      {/* ==================================================================== */}
      {subTab === 'biosecurity' && (
        <div
          className="rounded-2xl border p-4 space-y-3"
          style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}
        >
          <h3 className="text-sm font-bold">
            {bn ? 'বায়োসিকিউরিটি ও জীবাণুনাশক ব্যবস্থাপনা' : 'Biosecurity, Disinfection & Visitor Control'}
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <select
              value={bioForm.kind}
              onChange={(e) => setBioForm({ ...bioForm, kind: e.target.value as BiosecurityLog['kind'] })}
              className="rounded-xl border px-2.5 py-2"
              style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
            >
              <option value="cleaning">{bn ? 'শেড পরিষ্কার' : 'Shed Cleaning'}</option>
              <option value="disinfection">{bn ? 'জীবাণুনাশক স্প্রে' : 'Disinfection Spray'}</option>
              <option value="visitor">{bn ? 'ভিজিটর প্রবেশ লগ' : 'Visitor Entry'}</option>
              <option value="quarantine">{bn ? 'কোয়ারেন্টাইন পরীক্ষা' : 'Quarantine Check'}</option>
              <option value="disposal">{bn ? 'মৃত পশু/বর্জ্য ব্যবস্থাপনা' : 'Safe Disposal'}</option>
            </select>
            <input
              type="text"
              value={bioForm.shedOrZone}
              onChange={(e) => setBioForm({ ...bioForm, shedOrZone: e.target.value })}
              placeholder={bn ? 'শেড / জোন' : 'Shed / Zone'}
              className="rounded-xl border px-2.5 py-2"
              style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
            />
            <input
              type="date"
              value={bioForm.date}
              onChange={(e) => setBioForm({ ...bioForm, date: e.target.value })}
              className="rounded-xl border px-2.5 py-2"
              style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
            />
            <input
              type="text"
              value={bioForm.agentOrVisitor}
              onChange={(e) => setBioForm({ ...bioForm, agentOrVisitor: e.target.value })}
              placeholder={bn ? 'জীবাণুনাশক / ভিজিটরের নাম *' : 'Disinfectant / Visitor Name *'}
              className="rounded-xl border px-2.5 py-2"
              style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
            />
            <input
              type="text"
              value={bioForm.verifiedBy}
              onChange={(e) => setBioForm({ ...bioForm, verifiedBy: e.target.value })}
              placeholder={bn ? 'তত্ত্বাবধায়ক / কর্মী' : 'Verified By'}
              className="rounded-xl border px-2.5 py-2"
              style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
            />
            <button
              type="button"
              onClick={() => {
                if (!bioForm.agentOrVisitor.trim()) return;
                onSaveBiosecurity?.({ ...bioForm, id: makeId('BIO'), farmId });
                setBioForm({
                  id: makeId('BIO'),
                  farmId,
                  date: todayDhaka(),
                  kind: 'disinfection',
                  shedOrZone: 'Shed A',
                  agentOrVisitor: '',
                  notes: '',
                  verifiedBy: activeFarm?.ownerName || 'Tushar',
                });
              }}
              className="px-4 py-2 rounded-xl font-semibold cursor-pointer"
              style={{ backgroundColor: 'var(--m3-primary)', color: 'var(--m3-on-primary)' }}
            >
              {bn ? 'লগ সংরক্ষণ' : 'Save Biosecurity Log'}
            </button>
          </div>
          <div className="space-y-1.5 pt-2 tabular-nums">
            {bioLogs.length === 0 ? (
              <div style={{ color: 'var(--m3-on-surface-variant)' }}>
                {bn ? 'এখনো কোনো বায়োসিকিউরিটি লগ যোগ করা হয়নি।' : 'No biosecurity logs yet.'}
              </div>
            ) : (
              bioLogs.map((b) => (
                <div
                  key={b.id}
                  className="rounded-xl border p-2.5 flex flex-wrap justify-between items-center gap-2"
                  style={{ borderColor: 'var(--m3-outline)' }}
                >
                  <div>
                    <b>[{b.kind}]</b> {b.shedOrZone} — {b.agentOrVisitor} {b.verifiedBy ? `(${b.verifiedBy})` : ''}
                  </div>
                  <div className="flex items-center gap-2">
                    <span style={{ color: 'var(--m3-on-surface-variant)' }}>{formatDateLocalized(b.date, lang)}</span>
                    {onDeleteBiosecurity && (
                      <button
                        type="button"
                        onClick={() => onDeleteBiosecurity(b)}
                        className="text-[11px] font-semibold cursor-pointer"
                        style={{ color: 'var(--m3-error)' }}
                      >
                        {bn ? 'মুছুন (PIN)' : 'Delete (PIN)'}
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* TAB 8: DIGITAL HEALTH PASSPORT                                       */}
      {/* ==================================================================== */}
      {subTab === 'passport' && (
        <div
          className="rounded-2xl border p-4 space-y-3"
          style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-bold">{bn ? 'ডিজিটাল পশু হেলথ পাসপোর্ট' : 'Digital Animal Health Passport'}</h3>
            <select
              value={passportAnimalId}
              onChange={(e) => setPassportAnimalId(e.target.value)}
              className="rounded-xl border px-3 py-1.5"
              style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
            >
              <option value="">{bn ? 'পশু নির্বাচন' : 'Select Animal'}</option>
              {animals.map((a) => (
                <option key={a.id} value={a.id}>{a.name} ({a.id})</option>
              ))}
            </select>
          </div>

          {passportAnimal && (
            <div className="space-y-3 tabular-nums">
              <div className="rounded-xl border p-3 space-y-1" style={{ borderColor: 'var(--m3-outline)' }}>
                <div className="text-sm font-bold">{activeFarm?.name || 'Tushar Green Agro'} — Health Passport</div>
                <div>
                  ID: {passportAnimal.id} · {bn ? 'নাম:' : 'Name:'} {passportAnimal.name} · {passportAnimal.speciesId} ({passportAnimal.breed || '-'})
                </div>
                <div>
                  {bn ? 'অবস্থা:' : 'Status:'} {passportAnimal.status} · {bn ? 'জন্ম:' : 'DOB:'} {formatDateLocalized(passportAnimal.dob, lang)}
                </div>
                <div className="pt-1 font-semibold">{bn ? 'টিকা ইতিহাস:' : 'Vaccinations:'}</div>
                {vaccines.filter((v) => v.targetId === passportAnimal.id).map((v) => (
                  <div key={v.id}>
                    • {formatDateLocalized(v.date, lang)}: {v.vaccineName} ({bn ? 'পরবর্তী:' : 'Next:'} {formatDateLocalized(v.nextDueDate, lang)})
                  </div>
                ))}
                <div className="pt-1 font-semibold">{bn ? 'কৃমিনাশক:' : 'Deworming:'}</div>
                {deworming.filter((d) => d.animalId === passportAnimal.id).map((d) => (
                  <div key={d.id}>
                    • {formatDateLocalized(d.date, lang)}: {d.medicineName} ({bn ? 'পরবর্তী:' : 'Next:'} {formatDateLocalized(d.nextDueDate, lang)})
                  </div>
                ))}
                <div className="pt-1 font-semibold">{bn ? 'চিকিৎসা:' : 'Treatments:'}</div>
                {healthList.filter((h) => h.animalId === passportAnimal.id).map((h) => (
                  <div key={h.id}>
                    • {formatDateLocalized(h.startDate, lang)}: {h.diseaseName} · {h.medicineName} ({h.dose}) · {h.vetName}
                  </div>
                ))}
              </div>
              <button
                type="button"
                onClick={() => {
                  const pVacs = vaccines
                    .filter((v) => v.targetId === passportAnimal.id)
                    .map((v) => `টিকা ${formatDateLocalized(v.date, lang)}: ${v.vaccineName} (পরবর্তী ${formatDateLocalized(v.nextDueDate, lang)})`);
                  const pDew = deworming
                    .filter((d) => d.animalId === passportAnimal.id)
                    .map((d) => `কৃমিনাশক ${formatDateLocalized(d.date, lang)}: ${d.medicineName}`);
                  const pHlt = healthList
                    .filter((h) => h.animalId === passportAnimal.id)
                    .map((h) => `চিকিৎসা ${formatDateLocalized(h.startDate, lang)}: ${h.diseaseName} / ${h.medicineName}`);
                  void exportLinesToPdf(
                    `হেলথ পাসপোর্ট — ${passportAnimal.name} (${passportAnimal.id})`,
                    [
                      `খামার: ${activeFarm?.name || 'Tushar Green Agro'}`,
                      `পশু: ${passportAnimal.name} (${passportAnimal.speciesId} / ${passportAnimal.breed || '-'})`,
                      `জন্ম তারিখ: ${formatDateLocalized(passportAnimal.dob, lang)} · অবস্থা: ${passportAnimal.status}`,
                      '--- টিকা ইতিহাস ---',
                      ...(pVacs.length ? pVacs : ['কোনো রেকর্ড নেই']),
                      '--- কৃমিনাশক ---',
                      ...(pDew.length ? pDew : ['কোনো রেকর্ড নেই']),
                      '--- চিকিৎসা ---',
                      ...(pHlt.length ? pHlt : ['সুস্থ / কোনো চিকিৎসা নেই']),
                    ],
                    `health-passport-${passportAnimal.id}.pdf`,
                    activeFarm?.logoDataUrl,
                  );
                }}
                className="px-4 py-2 rounded-xl font-semibold cursor-pointer"
                style={{ backgroundColor: 'var(--m3-primary)', color: 'var(--m3-on-primary)' }}
              >
                {bn ? 'ইউনিকোড বাংলা PDF পাসপোর্ট ডাউনলোড' : 'Download Unicode PDF Passport'}
              </button>
            </div>
          )}
        </div>
      )}

      {/* Quarantine Release Confirmation Modal */}
      {quarantineReleaseTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div
            className="w-full max-w-md rounded-2xl border p-5 space-y-3 text-xs"
            style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}
          >
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-sm flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4" style={{ color: 'var(--m3-primary)' }} />
                <span>{bn ? 'কোয়ারেন্টাইন মুক্তি — ভেট ছাড়পত্র' : 'Quarantine Release — Vet Clearance'}</span>
              </h3>
              <button type="button" onClick={() => setQuarantineReleaseTarget(null)} className="cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <p style={{ color: 'var(--m3-on-surface-variant)' }}>
              {bn
                ? `শুধুমাত্র দিন পূর্ণ হলেই কোয়ারেন্টাইন স্বয়ংক্রিয়ভাবে শেষ হয় না। পশু "${animalName(quarantineReleaseTarget.animalId)}"-কে মূল শেডে ফেরানোর আগে পশুচিকিৎসকের পরীক্ষা নিশ্চিত করুন।`
                : `Confirm veterinary examination before releasing ${animalName(quarantineReleaseTarget.animalId)} from quarantine.`}
            </p>
            <Input
              label={bn ? 'পশুচিকিৎসকের নাম *' : 'Clearing Veterinarian Name *'}
              value={clearanceForm.vetName}
              onChange={(v) => setClearanceForm({ ...clearanceForm, vetName: v })}
            />
            <Input
              label={bn ? 'শারীরিক পরীক্ষার মন্তব্য' : 'Vet Exam Observation'}
              value={clearanceForm.examNote}
              onChange={(v) => setClearanceForm({ ...clearanceForm, examNote: v })}
            />
            <label className="flex items-center gap-2 cursor-pointer font-semibold">
              <input
                type="checkbox"
                checked={clearanceForm.confirmed}
                onChange={(e) => setClearanceForm({ ...clearanceForm, confirmed: e.target.checked })}
                className="accent-[#075E45] w-4 h-4"
              />
              <span>
                {bn
                  ? 'আমি নিশ্চিত করছি যে পশুটি সম্পূর্ণ সুস্থ ও সংক্রমণমুক্ত।'
                  : 'I confirm the animal passed vet health inspection.'}
              </span>
            </label>
            <div className="flex justify-end gap-2 pt-1">
              <button type="button" onClick={() => setQuarantineReleaseTarget(null)} className="px-3.5 py-2 rounded-xl border cursor-pointer" style={{ borderColor: 'var(--m3-outline)' }}>
                {bn ? 'বাতিল' : 'Cancel'}
              </button>
              <button
                type="button"
                disabled={!clearanceForm.confirmed || !clearanceForm.vetName.trim()}
                onClick={handleConfirmQuarantineRelease}
                className="px-4 py-2 rounded-xl font-semibold cursor-pointer disabled:opacity-50"
                style={{ backgroundColor: 'var(--m3-primary)', color: 'var(--m3-on-primary)' }}
              >
                {bn ? 'ছাড়পত্র অনুমোদন ও মুক্ত করুন' : 'Approve Release'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function emptyVaccineForm(farmId: string, today: string): VaccinationRecord {
  return {
    id: makeId('VAC'),
    farmId,
    targetType: 'animal',
    targetId: '',
    vaccineName: '',
    date: today,
    nextDueDate: '',
    cost: 0,
    serviceCost: 0,
    batchLot: '',
    manufacturer: '',
    expiryDate: '',
    vialsOpened: 0,
    wastedDoses: 0,
    prescriptionNote: '',
    observation: '',
    notes: '',
  };
}

function emptyHealth(farmId: string): HealthRecord {
  return {
    id: makeId('HLT'),
    farmId,
    animalId: '',
    diseaseName: '',
    details: '',
    symptoms: '',
    startDate: todayDhaka(),
    treatmentDetails: '',
    medicineName: '',
    medicineInfo: '',
    dose: '',
    durationDays: 5,
    schedule: '',
    vetName: '',
    vetPhone: '',
    cost: 0,
    recoveryDate: '',
    sickFeedIntake: '',
    sickWaterIntake: '',
    quarantine: false,
    quarantinePen: '',
    followUpDate: '',
    isEmergency: false,
  };
}

function Input({
  label,
  value,
  onChange,
  type = 'text',
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  type?: string;
}) {
  return (
    <label className="block space-y-1">
      <span style={{ color: 'var(--m3-on-surface-variant)' }}>{label}</span>
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-xl border px-2.5 py-2 outline-none"
        style={{
          backgroundColor: 'var(--m3-background)',
          borderColor: 'var(--m3-outline)',
          color: 'var(--m3-on-surface)',
        }}
      />
    </label>
  );
}
