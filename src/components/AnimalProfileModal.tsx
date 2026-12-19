import { useMemo, useRef, useState } from 'react';
import {
  Activity,
  ArrowLeft,
  Baby,
  Bell,
  Bot,
  Calendar,
  Camera,
  CheckCircle2,
  ClipboardList,
  DollarSign,
  Edit3,
  FileText,
  GitFork,
  HeartPulse,
  History,
  Lock,
  Milk,
  Pill,
  Plus,
  QrCode,
  Scale,
  Share2,
  ShieldCheck,
  Syringe,
  Trash2,
  TrendingUp,
  Utensils,
  Wallet,
} from 'lucide-react';
import {
  addDays,
  calcAgeLabel,
  calcAnimalAdgAndProjection,
  calcAnimalFinancialBreakdown,
  calcExpectedDelivery,
  calcHealthRecoveryDays,
  detectInbreedingRisk,
  formatBDT,
  getActiveWithdrawalWarnings,
  todayDhaka,
} from '../data/farmCalculators';
import { exportLinesToPdf, makeId } from '../data/farmStore';
import type {
  AnimalDocument,
  AnimalMedia,
  AnimalRecord,
  BreedingRecord,
  CustomReminder,
  DairyLog,
  DewormingRecord,
  FarmStateSnapshot,
  FeedLog,
  FinanceTx,
  HealthRecord,
  VaccinationRecord,
  WeightRecord,
} from '../data/farmTypes';
import { BarcodeSvg, QrCodeImage } from './BarcodeSvg';

export type AnimalProfileTab =
  | 'overview'
  | 'health'
  | 'income'
  | 'expenses'
  | 'profit_loss'
  | 'feed'
  | 'weight'
  | 'breeding'
  | 'family_tree'
  | 'production'
  | 'vaccination'
  | 'medicine'
  | 'media'
  | 'documents'
  | 'reminders'
  | 'history';

export interface AnimalProfileCallbacks {
  onEditAnimalRequest: (animal: AnimalRecord) => void;
  onShareAnimal: (animal: AnimalRecord) => void;
  onTransferAnimal: (animalId: string, toFarmId: string, note: string) => void;
  onSaveHealth: (rec: HealthRecord, isEdit: boolean) => void;
  onDeleteHealth: (rec: HealthRecord) => void;
  onSaveFinanceTx: (tx: FinanceTx, isEdit: boolean) => void;
  onDeleteFinanceTx: (tx: FinanceTx) => void;
  onSaveFeedLog: (log: FeedLog) => void;
  onDeleteFeedLog: (log: FeedLog) => void;
  onSaveWeight: (w: WeightRecord) => void;
  onDeleteWeight: (w: WeightRecord) => void;
  onSaveBreeding: (rec: BreedingRecord, isEdit: boolean) => void;
  onDeleteBreeding: (rec: BreedingRecord) => void;
  onSaveDairyLog: (log: DairyLog) => void;
  onDeleteDairyLog: (log: DairyLog) => void;
  onSaveVaccination: (v: VaccinationRecord) => void;
  onDeleteVaccination: (v: VaccinationRecord) => void;
  onSaveDeworming: (d: DewormingRecord) => void;
  onDeleteDeworming: (d: DewormingRecord) => void;
  onAddAnimalMedia: (animalId: string, media: AnimalMedia) => void;
  onDeleteAnimalMedia: (animalId: string, mediaId: string) => void;
  onSaveDocument: (doc: AnimalDocument) => void;
  onDeleteDocument: (doc: AnimalDocument) => void;
  onSaveReminder: (rem: CustomReminder) => void;
  onToggleReminder: (remId: string) => void;
  onDeleteReminder: (rem: CustomReminder) => void;
}

const PROFILE_TABS: Array<{
  id: AnimalProfileTab;
  bn: string;
  en: string;
  Icon: typeof HeartPulse;
}> = [
  { id: 'overview', bn: 'সারসংক্ষেপ', en: 'Overview', Icon: ClipboardList },
  { id: 'health', bn: 'স্বাস্থ্য', en: 'Health', Icon: HeartPulse },
  { id: 'income', bn: 'আয়', en: 'Income', Icon: TrendingUp },
  { id: 'expenses', bn: 'ব্যয়', en: 'Expenses', Icon: Wallet },
  { id: 'profit_loss', bn: 'লাভ-ক্ষতি', en: 'P&L', Icon: DollarSign },
  { id: 'feed', bn: 'খাদ্য', en: 'Feed', Icon: Utensils },
  { id: 'weight', bn: 'ওজন', en: 'Weight', Icon: Scale },
  { id: 'breeding', bn: 'প্রজনন', en: 'Breeding', Icon: Baby },
  { id: 'family_tree', bn: 'বংশতালিকা', en: 'Family Tree', Icon: GitFork },
  { id: 'production', bn: 'উৎপাদন', en: 'Production', Icon: Milk },
  { id: 'vaccination', bn: 'টিকা', en: 'Vaccination', Icon: Syringe },
  { id: 'medicine', bn: 'ওষুধ', en: 'Medicine', Icon: Pill },
  { id: 'media', bn: 'ছবি/ভিডিও', en: 'Media', Icon: Camera },
  { id: 'documents', bn: 'ডকুমেন্ট', en: 'Documents', Icon: FileText },
  { id: 'reminders', bn: 'রিমাইন্ডার', en: 'Reminders', Icon: Bell },
  { id: 'history', bn: 'ইতিহাস', en: 'History', Icon: History },
];

async function compressAnimalImage(file: File): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('image'));
      el.src = url;
    });
    const maxDim = 900;
    const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(img.width * scale));
    canvas.height = Math.max(1, Math.round(img.height * scale));
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('canvas');
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/jpeg', 0.82);
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function AnimalProfileModal({
  animal,
  state,
  callbacks,
  onSelectAnimal,
  onClose,
}: {
  animal: AnimalRecord;
  state: FarmStateSnapshot;
  callbacks: AnimalProfileCallbacks;
  onSelectAnimal: (animalId: string) => void;
  onClose: () => void;
}) {
  const bn = state.language === 'bn';
  const [activeTab, setActiveTab] = useState<AnimalProfileTab>('overview');
  const [qrModalOpen, setQrModalOpen] = useState(false);

  // Linked Data
  const healthRows = useMemo(
    () =>
      state.health
        .filter((h) => h.animalId === animal.id)
        .sort((a, b) => b.startDate.localeCompare(a.startDate)),
    [state.health, animal.id],
  );
  const vaccineRows = useMemo(
    () =>
      state.vaccinations
        .filter((v) => v.targetId === animal.id)
        .sort((a, b) => b.date.localeCompare(a.date)),
    [state.vaccinations, animal.id],
  );
  const dewormRows = useMemo(
    () =>
      state.deworming
        .filter((d) => d.animalId === animal.id)
        .sort((a, b) => b.date.localeCompare(a.date)),
    [state.deworming, animal.id],
  );
  const weightRows = useMemo(
    () =>
      state.weights
        .filter((w) => w.animalId === animal.id)
        .sort((a, b) => b.date.localeCompare(a.date)),
    [state.weights, animal.id],
  );
  const feedRows = useMemo(
    () =>
      state.feedLogs
        .filter((f) => f.animalId === animal.id)
        .sort((a, b) => b.date.localeCompare(a.date)),
    [state.feedLogs, animal.id],
  );
  const breedingRows = useMemo(
    () =>
      state.breeding
        .filter(
          (b) =>
            b.damId === animal.id ||
            b.sireId === animal.id ||
            b.offspringIds.includes(animal.id),
        )
        .sort((a, b) => b.breedingDate.localeCompare(a.breedingDate)),
    [state.breeding, animal.id],
  );
  const dairyRows = useMemo(
    () =>
      state.dairyLogs
        .filter((d) => d.animalId === animal.id)
        .sort((a, b) => b.date.localeCompare(a.date)),
    [state.dairyLogs, animal.id],
  );
  const docRows = useMemo(
    () =>
      state.documents
        .filter((d) => d.animalId === animal.id)
        .sort((a, b) => b.date.localeCompare(a.date)),
    [state.documents, animal.id],
  );
  const reminderRows = useMemo(
    () =>
      state.reminders
        .filter((r) => r.animalId === animal.id)
        .sort((a, b) => a.dueDate.localeCompare(b.dueDate)),
    [state.reminders, animal.id],
  );

  const fin = useMemo(
    () =>
      calcAnimalFinancialBreakdown(animal, {
        finance: state.finance.filter((f) => f.farmId === animal.farmId),
        health: healthRows,
        feedLogs: feedRows,
        weights: weightRows,
        dairyLogs: dairyRows,
      }),
    [animal, state.finance, healthRows, feedRows, weightRows, dairyRows],
  );
  const adgStats = useMemo(
    () => calcAnimalAdgAndProjection(animal, weightRows),
    [animal, weightRows],
  );

  const speciesDef = state.speciesCatalog.find((s) => s.id === animal.speciesId);
  const speciesLabel = speciesDef
    ? bn
      ? speciesDef.nameBn
      : speciesDef.nameEn
    : animal.speciesId;
  const farmObj = state.farms.find((f) => f.id === animal.farmId);
  const heroPhoto = animal.media.find((m) => m.type === 'image')?.dataUrl;

  const statusMeta: Record<
    AnimalRecord['status'],
    { bn: string; en: string; color: string }
  > = {
    active: { bn: '✓ সুস্থ', en: '✓ Healthy', color: 'var(--m3-success)' },
    sick: { bn: '⚠ অসুস্থ', en: '⚠ Sick', color: 'var(--m3-error)' },
    quarantine: {
      bn: 'কোয়ারেন্টাইন',
      en: 'Quarantine',
      color: 'var(--m3-error)',
    },
    pregnant: { bn: 'গর্ভবতী', en: 'Pregnant', color: 'var(--m3-info)' },
    sold: { bn: 'বিক্রিত', en: 'Sold', color: 'var(--m3-warning)' },
    deceased: { bn: 'মৃত', en: 'Deceased', color: 'var(--m3-error)' },
  };

  const activeWithdrawals = useMemo(
    () =>
      getActiveWithdrawalWarnings(
        animal.id,
        state.health,
        state.vaccinations,
      ),
    [animal.id, state.health, state.vaccinations],
  );

  // Sub-form states (each tab has its own contextual + button)
  const [showAddForm, setShowAddForm] = useState(false);
  const [editingHealth, setEditingHealth] = useState<HealthRecord | null>(null);
  const [healthForm, setHealthForm] = useState({
    diseaseName: '',
    symptoms: '',
    startDate: todayDhaka(),
    temperatureC: '',
    sickFeedIntake: '',
    sickWaterIntake: '',
    vetName: '',
    vetPhone: '',
    medicineName: '',
    genericName: '',
    brandName: '',
    route: 'oral' as NonNullable<HealthRecord['route']>,
    withdrawalDays: '0',
    severity: 'mild' as NonNullable<HealthRecord['severity']>,
    medicinePhoto: '',
    dose: '',
    schedule: '',
    durationDays: '5',
    medicineCost: '0',
    treatmentCost: '0',
    recoveryDate: '',
    treatmentOutcome: 'ongoing' as NonNullable<HealthRecord['treatmentOutcome']>,
    followUpDate: addDays(todayDhaka(), 3),
    quarantine: false,
    quarantinePen: '',
    isEmergency: false,
    details: '',
  });
  const [aiConsent, setAiConsent] = useState(false);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiHealthReply, setAiHealthReply] = useState('');

  // Income / Expense Quick Form
  const [finForm, setFinForm] = useState({
    category: 'দুধ বিক্রি',
    amount: '',
    date: todayDhaka(),
    party: '',
    description: '',
  });
  // Feed Form
  const [feedForm, setFeedForm] = useState({
    category: 'concentrate' as FeedLog['category'],
    feedName: '',
    quantityKg: '1',
    cost: '0',
    wasteKg: '0',
    date: todayDhaka(),
    notes: '',
  });
  // Weight Form
  const [weightForm, setWeightForm] = useState({
    weightKg: String(animal.currentWeightKg || 0),
    date: todayDhaka(),
    feedUsedKg: '0',
    feedCost: '0',
    notes: '',
  });
  // Breeding Form
  const [breedForm, setBreedForm] = useState({
    partnerId: '',
    breedingDate: todayDhaka(),
    isPregnant: true,
    notes: '',
  });
  // Dairy Form
  const [dairyForm, setDairyForm] = useState({
    date: todayDhaka(),
    morningLiters: '0',
    eveningLiters: '0',
    soldLiters: '0',
    pricePerLiter: '80',
    buyerName: '',
    productionCost: '0',
  });
  // Vaccine Form
  const [vacForm, setVacForm] = useState({
    vaccineName: '',
    date: todayDhaka(),
    nextDueDate: addDays(todayDhaka(), 180),
    cost: '0',
    notes: '',
  });
  // Deworming Form
  const [dewForm, setDewForm] = useState({
    medicineName: '',
    date: todayDhaka(),
    nextDueDate: addDays(todayDhaka(), 90),
    cost: '0',
    notes: '',
  });
  // Document Form
  const [docForm, setDocForm] = useState({
    title: '',
    docType: 'vet_report' as AnimalDocument['docType'],
    date: todayDhaka(),
    notes: '',
    fileDataUrl: '',
    fileName: '',
  });
  // Reminder Form
  const [remForm, setRemForm] = useState({
    title: '',
    dueDate: addDays(todayDhaka(), 3),
    category: 'health',
    notes: '',
  });
  // Farm transfer
  const [transferTargetFarm, setTransferTargetFarm] = useState('');
  const [transferNote, setTransferNote] = useState('');

  const mediaInputRef = useRef<HTMLInputElement | null>(null);
  const medPhotoRef = useRef<HTMLInputElement | null>(null);
  const docFileRef = useRef<HTMLInputElement | null>(null);

  const switchTab = (tab: AnimalProfileTab) => {
    setActiveTab(tab);
    setShowAddForm(false);
    setEditingHealth(null);
    if (tab === 'income') {
      setFinForm({
        category: 'দুধ বিক্রি',
        amount: '',
        date: todayDhaka(),
        party: '',
        description: '',
      });
    } else if (tab === 'expenses') {
      setFinForm({
        category: 'খাদ্য খরচ',
        amount: '',
        date: todayDhaka(),
        party: '',
        description: '',
      });
    }
  };

  // Family Tree Relations
  const mother = state.animals.find((a) => a.id === animal.motherId);
  const father = state.animals.find((a) => a.id === animal.fatherId);
  const offspring = state.animals.filter(
    (a) => a.motherId === animal.id || a.fatherId === animal.id,
  );
  const siblings = state.animals.filter(
    (a) =>
      a.id !== animal.id &&
      ((animal.motherId && a.motherId === animal.motherId) ||
        (animal.fatherId && a.fatherId === animal.fatherId)),
  );

  // Unified Reverse-Chronological Lifetime Timeline
  const timelineEvents = useMemo(() => {
    const events: Array<{
      id: string;
      date: string;
      kind: string;
      title: string;
      detail: string;
    }> = [
      {
        id: 'created',
        date: animal.createdAt || animal.purchaseDate || todayDhaka(),
        kind: 'profile',
        title: bn ? 'প্রোফাইল তৈরি হয়েছে' : 'Animal Profile Created',
        detail: `ID: ${animal.id} | UUID: ${animal.uuid.slice(0, 8)}…`,
      },
    ];
    for (const tr of animal.transferHistory) {
      events.push({
        id: `tr-${tr.date}-${tr.to}`,
        date: tr.date,
        kind: 'transfer',
        title: bn ? 'খামার স্থানান্তর' : 'Farm Transfer',
        detail: `${tr.from} → ${tr.to} ${tr.note ? `(${tr.note})` : ''}`,
      });
    }
    for (const h of healthRows) {
      events.push({
        id: h.id,
        date: h.startDate,
        kind: 'health',
        title: `${bn ? 'স্বাস্থ্য:' : 'Health:'} ${h.diseaseName}`,
        detail: `${h.medicineName || '-'} | ${formatBDT(h.cost)} ${h.recoveryDate ? `(${bn ? 'সুস্থ' : 'Recovered'}: ${h.recoveryDate})` : ''}`,
      });
    }
    for (const v of vaccineRows) {
      events.push({
        id: v.id,
        date: v.date,
        kind: 'vaccine',
        title: `${bn ? 'টিকা:' : 'Vaccine:'} ${v.vaccineName}`,
        detail: `${bn ? 'পরবর্তী:' : 'Next:'} ${v.nextDueDate || '-'} | ${formatBDT(v.cost)}`,
      });
    }
    for (const d of dewormRows) {
      events.push({
        id: d.id,
        date: d.date,
        kind: 'deworm',
        title: `${bn ? 'কৃমিনাশক:' : 'Deworming:'} ${d.medicineName}`,
        detail: `${bn ? 'পরবর্তী:' : 'Next:'} ${d.nextDueDate || '-'}`,
      });
    }
    for (const w of weightRows) {
      events.push({
        id: w.id,
        date: w.date,
        kind: 'weight',
        title: `${bn ? 'ওজন রেকর্ড:' : 'Weight:'} ${w.weightKg} kg`,
        detail: w.notes || '',
      });
    }
    for (const b of breedingRows) {
      events.push({
        id: b.id,
        date: b.breedingDate,
        kind: 'breeding',
        title: `${bn ? 'প্রজনন:' : 'Breeding:'} ${b.damId} × ${b.sireId}`,
        detail: `${b.outcome} | Due: ${b.expectedDeliveryDate || '-'}`,
      });
    }
    for (const tx of fin.transactions) {
      events.push({
        id: tx.id,
        date: tx.date,
        kind: tx.kind,
        title: `${tx.kind === 'income' ? '+' : '-'}${formatBDT(tx.amount)} (${tx.category})`,
        detail: tx.description,
      });
    }
    for (const doc of docRows) {
      events.push({
        id: doc.id,
        date: doc.date,
        kind: 'document',
        title: `${bn ? 'ডকুমেন্ট:' : 'Doc:'} ${doc.title}`,
        detail: doc.docType,
      });
    }
    for (const a of state.auditLogs) {
      if (a.animalId === animal.id || a.summary.includes(animal.id)) {
        events.push({
          id: a.id,
          date: a.timestamp.slice(0, 10),
          kind: 'audit',
          title: `Audit [${a.action}] ${a.pinVerified ? 'PIN✓' : ''}`,
          detail: `${a.summary} ${a.oldValue ? `(${a.oldValue} → ${a.newValue})` : ''}`,
        });
      }
    }
    return events.sort((a, b) => b.date.localeCompare(a.date));
  }, [
    animal,
    healthRows,
    vaccineRows,
    dewormRows,
    weightRows,
    breedingRows,
    fin.transactions,
    docRows,
    state.auditLogs,
    bn,
  ]);

  const runInProfileAiHealthAnalysis = async () => {
    if (!aiConsent || aiLoading) return;
    setAiLoading(true);
    setAiHealthReply('');
    try {
      const prompt = [
        bn
          ? `নিচের পশুর সম্পূর্ণ স্বাস্থ্য প্রোফাইল বিশ্লেষণ করে সম্ভাব্য রোগ, করণীয় প্রাথমিক যত্ন এবং কখন পশুচিকিৎসক দেখাতে হবে তা বাংলায় সংক্ষেপে বলুন (সতর্কতা: চূড়ান্ত চিকিৎসা প্রেসক্রিপশন নয়)।`
          : `Analyze this animal health profile, suggest possible causes, care guidance, and when to call a licensed veterinarian:`,
        JSON.stringify(
          {
            id: animal.id,
            name: animal.name,
            species: speciesLabel,
            breed: animal.breed,
            age: calcAgeLabel(animal.dob, state.language),
            weightKg: animal.currentWeightKg,
            status: animal.status,
            recentHealth: healthRows.slice(0, 5),
            vaccines: vaccineRows.slice(0, 5),
            deworming: dewormRows.slice(0, 3),
          },
          null,
          2,
        ),
      ].join('\n');
      const res = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          provider: state.aiProvider,
          model: state.aiModel,
          mode: 'health',
          language: state.language,
          temperature: state.aiTemperature ?? 0.4,
          maxTokens: state.aiMaxTokens ?? 1024,
          fallbackEnabled: state.aiFallbackEnabled !== false,
          prompt,
        }),
      });
      const rawText = await res.text();
      let json: { text?: string; error?: string } = {};
      try {
        json = rawText ? (JSON.parse(rawText) as { text?: string; error?: string }) : {};
      } catch {
        json = { error: `HTTP ${res.status}: Invalid server response` };
      }
      setAiHealthReply(res.ok ? json.text || '' : json.error || `HTTP ${res.status}`);
    } catch {
      setAiHealthReply(
        bn
          ? 'অফলাইন বা সার্ভার সংযোগ নেই — ইন্টারনেট পেলে AI বিশ্লেষণ চালানো যাবে।'
          : 'Offline / server unreachable.',
      );
    } finally {
      setAiLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-2 sm:p-4">
      <div
        className="w-full max-w-4xl rounded-3xl border shadow-2xl flex flex-col max-h-[94dvh] overflow-hidden text-xs"
        style={{
          backgroundColor: 'var(--m3-background)',
          borderColor: 'var(--m3-outline)',
          color: 'var(--m3-on-surface)',
        }}
      >
        {/* Top Sticky Header (Matches Screenshot 1) */}
        <div
          className="flex items-center justify-between gap-2 px-4 py-3 border-b shrink-0"
          style={{
            backgroundColor: 'var(--m3-surface)',
            borderColor: 'var(--m3-outline)',
          }}
        >
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={onClose}
              aria-label="Back"
              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl cursor-pointer"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h3 className="text-base sm:text-lg font-bold truncate">
                Animal Profile
              </h3>
              <div
                className="text-[11px] font-mono truncate"
                style={{ color: 'var(--m3-on-surface-variant)' }}
              >
                {animal.id} · UUID: {animal.uuid.slice(0, 8)}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <span
              title={bn ? 'PIN-সুরক্ষিত Edit/Delete' : 'PIN-Protected Edits'}
              className="w-9 h-9 rounded-xl flex items-center justify-center"
              style={{
                backgroundColor: 'var(--m3-primary-container)',
                color: 'var(--m3-primary)',
              }}
            >
              <ShieldCheck className="w-4 h-4" />
            </span>
            <button
              type="button"
              onClick={() => callbacks.onEditAnimalRequest(animal)}
              className="px-3 min-h-[38px] rounded-xl border font-semibold inline-flex items-center gap-1 cursor-pointer"
              style={{
                borderColor: 'var(--m3-outline)',
                color: 'var(--m3-primary)',
                backgroundColor: 'var(--m3-surface)',
              }}
            >
              <Edit3 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">
                {bn ? 'সম্পাদনা (PIN)' : 'Edit (PIN)'}
              </span>
            </button>
            <button
              type="button"
              onClick={() => {
                const vacLines = vaccineRows.map(
                  (v) => `• ${v.date}: ${v.vaccineName} (Next: ${v.nextDueDate || '-'})`,
                );
                const dewLines = dewormRows.map(
                  (d) => `• ${d.date}: ${d.medicineName} (Next: ${d.nextDueDate || '-'})`,
                );
                const hltLines = healthRows.map(
                  (h) => `• ${h.startDate}: ${h.diseaseName} | ${h.medicineName || '-'} (${h.treatmentOutcome || '-'})`,
                );
                exportLinesToPdf(
                  `Digital Animal Health Passport — ${animal.id}`,
                  [
                    `Farm: ${farmObj?.name || 'Tushar Green Agro'}`,
                    `Animal ID: ${animal.id} | UUID: ${animal.uuid}`,
                    `Name: ${animal.name} | Species: ${speciesLabel} (${animal.breed || '-'})`,
                    `Age: ${calcAgeLabel(animal.dob, state.language)} | Gender: ${animal.gender} | Color: ${animal.color || '-'}`,
                    `Weight: ${animal.currentWeightKg} kg | Height: ${animal.heightCm || 0} cm | Status: ${animal.status}`,
                    `Pedigree: Dam=${animal.motherId || '-'} | Sire=${animal.fatherId || '-'}`,
                    '(Privacy Notice: Owner phone & purchase/sale financials omitted)',
                    '--- Vaccinations ---',
                    ...(vacLines.length ? vacLines : ['None recorded']),
                    '--- Deworming ---',
                    ...(dewLines.length ? dewLines : ['None recorded']),
                    '--- Veterinary & Treatments ---',
                    ...(hltLines.length ? hltLines : ['Healthy / No treatments']),
                  ],
                  `health-passport-${animal.id}.pdf`,
                  farmObj?.logoDataUrl,
                );
              }}
              title={bn ? 'গোপনীয়তা রক্ষা করে ডিজিটাল হেলথ পাসপোর্ট PDF' : 'Privacy-Safe Digital Health Passport PDF'}
              className="px-2.5 min-h-[38px] rounded-xl border font-semibold inline-flex items-center gap-1 cursor-pointer"
              style={{
                borderColor: 'var(--m3-outline)',
                color: 'var(--m3-primary)',
                backgroundColor: 'var(--m3-surface)',
              }}
            >
              <FileText className="w-3.5 h-3.5" />
              <span className="hidden md:inline">
                {bn ? 'হেলথ পাসপোর্ট PDF' : 'Health Passport'}
              </span>
            </button>
            <button
              type="button"
              onClick={() => {
                exportLinesToPdf(
                  `Digital Animal ID Card — ${animal.id}`,
                  [
                    `Farm: ${farmObj?.name || 'Tushar Green Agro'}`,
                    `Permanent ID: ${animal.id}`,
                    `Global UUID: ${animal.uuid}`,
                    `Name: ${animal.name}`,
                    `Species / Breed: ${speciesLabel} (${animal.breed || '-'})`,
                    `Gender / Color: ${animal.gender} / ${animal.color || '-'}`,
                    `DOB: ${animal.dob || '-'} ${animal.isApproxDob ? '(Approx.)' : ''} | Age: ${calcAgeLabel(animal.dob, state.language)}`,
                    `Weight: ${animal.currentWeightKg} kg | Height: ${animal.heightCm || 0} cm | BCS: ${animal.bcs ?? 3}/5`,
                    `Birth Place: ${animal.birthPlace || '-'} | Special Marks: ${animal.specialMarks || '-'}`,
                    `Lineage: Dam=${animal.motherId || '-'} | Sire=${animal.fatherId || '-'}`,
                    `Owner: ${animal.owner} | Shed: ${animal.location || '-'} | Status: ${animal.status}`,
                    `QR Verify URL: ${window.location.origin}/?animal=${encodeURIComponent(animal.id)}`,
                    activeWithdrawals.length > 0
                      ? `FOOD SAFETY WARNING: Active withdrawal until ${activeWithdrawals[0].safeAfterDate}`
                      : 'Food Safety Status: Clear (No active withdrawal)',
                  ],
                  `id-card-${animal.id}.pdf`,
                  farmObj?.logoDataUrl,
                );
              }}
              title={bn ? 'প্রিন্টেবল ডিজিটাল ID কার্ড PDF' : 'Printable Digital ID Card PDF'}
              className="px-2.5 min-h-[38px] rounded-xl border font-semibold inline-flex items-center gap-1 cursor-pointer"
              style={{
                borderColor: 'var(--m3-outline)',
                color: 'var(--m3-primary)',
                backgroundColor: 'var(--m3-surface)',
              }}
            >
              <QrCode className="w-3.5 h-3.5" />
              <span className="hidden md:inline">
                {bn ? 'ID কার্ড PDF' : 'ID Card'}
              </span>
            </button>
            <button
              type="button"
              onClick={() => callbacks.onShareAnimal(animal)}
              aria-label="Share"
              className="min-h-[38px] px-2.5 rounded-xl border inline-flex items-center gap-1 cursor-pointer"
              style={{
                borderColor: 'var(--m3-outline)',
                backgroundColor: 'var(--m3-surface)',
              }}
            >
              <Share2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Horizontal 16-Tab Strip */}
        <div
          className="flex gap-1.5 overflow-x-auto scroll-tabs-x px-4 py-2 border-b shrink-0"
          style={{
            backgroundColor: 'var(--m3-surface)',
            borderColor: 'var(--m3-outline)',
          }}
        >
          {PROFILE_TABS.map(({ id, bn: tBn, en: tEn, Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => switchTab(id)}
                className="px-3 py-1.5 rounded-xl font-semibold whitespace-nowrap inline-flex items-center gap-1.5 cursor-pointer shrink-0 transition-colors"
                style={{
                  backgroundColor: active
                    ? 'var(--m3-primary)'
                    : 'var(--m3-background)',
                  color: active
                    ? 'var(--m3-on-primary)'
                    : 'var(--m3-on-surface)',
                  border: active ? 'none' : '1px solid var(--m3-outline)',
                }}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{bn ? tBn : tEn}</span>
              </button>
            );
          })}
        </div>

        {/* Main Scrollable Content */}
        <div className="flex-1 overflow-y-auto scroll-touch p-4 space-y-4">
          {/* Active Withdrawal Food Safety Warning Banner (§25) */}
          {activeWithdrawals.length > 0 && (
            <div
              className="rounded-2xl border p-3.5 space-y-1 text-xs"
              style={{
                backgroundColor: 'var(--m3-error-container)',
                borderColor: 'var(--m3-error)',
                color: 'var(--m3-error)',
              }}
            >
              <div className="font-bold">
                ⚠️{' '}
                {bn
                  ? 'খাদ্য নিরাপত্তা সতর্কতা: উইথড্রয়াল পিরিয়ড চলছে!'
                  : 'Food Safety Warning: Active Withdrawal Period!'}
              </div>
              {activeWithdrawals.map((w, idx) => (
                <div key={`${w.name}-${idx}`}>
                  • {w.name} —{' '}
                  {bn
                    ? `আরো ${w.daysRemaining} দিন বাকি (নিরাপদ তারিখ: ${w.safeAfterDate})`
                    : `${w.daysRemaining} days left (Safe after: ${w.safeAfterDate})`}
                </div>
              ))}
            </div>
          )}
          {/* Hero Card + Permanent QR (Screenshot 1) */}
          <div
            className="rounded-3xl border p-4 flex flex-wrap items-center justify-between gap-4"
            style={{
              backgroundColor: 'var(--m3-surface)',
              borderColor: 'var(--m3-outline)',
            }}
          >
            <div className="flex items-center gap-3.5 min-w-0">
              {heroPhoto ? (
                <img
                  src={heroPhoto}
                  alt={animal.name}
                  className="w-24 h-24 rounded-2xl object-cover border shrink-0"
                  style={{ borderColor: 'var(--m3-outline)' }}
                />
              ) : (
                <div
                  className="w-24 h-24 rounded-2xl border flex flex-col items-center justify-center shrink-0"
                  style={{
                    borderColor: 'var(--m3-outline)',
                    backgroundColor: 'var(--m3-background)',
                    color: 'var(--m3-on-surface-variant)',
                  }}
                >
                  <Camera className="w-6 h-6" />
                  <span className="text-[10px] mt-1">No Photo</span>
                </div>
              )}

              <div className="space-y-1 min-w-0">
                <h4 className="text-lg sm:text-xl font-bold leading-tight truncate">
                  {animal.name}
                </h4>
                <div
                  className="font-mono text-xs font-semibold flex items-center gap-1"
                  style={{ color: 'var(--m3-on-surface-variant)' }}
                >
                  <Lock className="w-3 h-3" />
                  <span>{animal.id}</span>
                </div>
                <div className="text-xs tabular-nums">
                  {bn ? 'বয়স:' : 'Age:'}{' '}
                  <b>{calcAgeLabel(animal.dob, state.language)}</b> ·{' '}
                  {speciesLabel} ({animal.breed || '-'})
                </div>
                <div className="text-xs tabular-nums">
                  {bn ? 'ওজন:' : 'Weight:'} <b>{animal.currentWeightKg} kg</b> ·{' '}
                  {farmObj?.name || animal.farmId} ({animal.location || '-'})
                </div>
                <div
                  className="font-semibold text-xs"
                  style={{ color: statusMeta[animal.status].color }}
                >
                  {statusMeta[animal.status][state.language]}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setQrModalOpen(true)}
              className="flex flex-col items-center gap-1 p-2 rounded-2xl border cursor-pointer"
              style={{
                borderColor: 'var(--m3-outline)',
                backgroundColor: 'var(--m3-background)',
              }}
            >
              <QrCodeImage value={animal.id} size={74} />
              <span
                className="text-[11px] font-medium"
                style={{ color: 'var(--m3-on-surface-variant)' }}
              >
                Permanent QR
              </span>
            </button>
          </div>

          {/* 2x2 Summary KPI Cards (Screenshot 1) */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 tabular-nums">
            <div
              className="rounded-2xl border p-3.5"
              style={{
                backgroundColor: 'var(--m3-surface)',
                borderColor: 'var(--m3-outline)',
              }}
            >
              <div
                className="text-[11px] font-medium"
                style={{ color: 'var(--m3-on-surface-variant)' }}
              >
                {bn ? 'মোট আয়' : 'Total Income'}
              </div>
              <div
                className="text-lg font-bold mt-1"
                style={{ color: 'var(--m3-success)' }}
              >
                {formatBDT(fin.totalIncome)}
              </div>
            </div>
            <div
              className="rounded-2xl border p-3.5"
              style={{
                backgroundColor: 'var(--m3-surface)',
                borderColor: 'var(--m3-outline)',
              }}
            >
              <div
                className="text-[11px] font-medium"
                style={{ color: 'var(--m3-on-surface-variant)' }}
              >
                {bn ? 'মোট ব্যয়' : 'Total Expense'}
              </div>
              <div
                className="text-lg font-bold mt-1"
                style={{ color: 'var(--m3-error)' }}
              >
                {formatBDT(fin.totalExpense)}
              </div>
            </div>
            <div
              className="rounded-2xl border p-3.5"
              style={{
                backgroundColor: 'var(--m3-surface)',
                borderColor: 'var(--m3-outline)',
              }}
            >
              <div
                className="text-[11px] font-medium"
                style={{ color: 'var(--m3-on-surface-variant)' }}
              >
                {bn ? 'নিট লাভ' : 'Net Profit'}
              </div>
              <div
                className="text-lg font-bold mt-1"
                style={{
                  color:
                    fin.netRealizedProfit >= 0
                      ? 'var(--m3-success)'
                      : 'var(--m3-error)',
                }}
              >
                {formatBDT(fin.netRealizedProfit)}
              </div>
            </div>
            <div
              className="rounded-2xl border p-3.5"
              style={{
                backgroundColor: 'var(--m3-surface)',
                borderColor: 'var(--m3-outline)',
              }}
            >
              <div
                className="text-[11px] font-medium"
                style={{ color: 'var(--m3-on-surface-variant)' }}
              >
                {bn ? 'বর্তমান ওজন' : 'Current Weight'}
              </div>
              <div className="text-lg font-bold mt-1">
                {animal.currentWeightKg} {bn ? 'কেজি' : 'kg'}
              </div>
            </div>
          </div>

          {/* ============================================================== */}
          {/* TAB 1: OVERVIEW (Screenshot 1 Action Launcher Grid + Metadata) */}
          {/* ============================================================== */}
          {activeTab === 'overview' && (
            <div className="space-y-4">
              <div className="grid grid-cols-3 sm:grid-cols-5 gap-2.5">
                {PROFILE_TABS.filter((t) => t.id !== 'overview').map(
                  ({ id, bn: tBn, en: tEn, Icon }) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => switchTab(id)}
                      className="rounded-2xl border p-3 flex flex-col items-center justify-center gap-1.5 min-h-[76px] cursor-pointer hover:opacity-90 transition-opacity"
                      style={{
                        backgroundColor: 'var(--m3-surface)',
                        borderColor: 'var(--m3-outline)',
                      }}
                    >
                      <Icon
                        className="w-5 h-5"
                        style={{ color: 'var(--m3-primary)' }}
                      />
                      <span className="text-[11px] font-semibold text-center leading-tight">
                        {bn ? tBn : tEn}
                      </span>
                    </button>
                  ),
                )}
              </div>

              {/* Complete Identity & Profile Specifications */}
              <div
                className="rounded-2xl border p-4 space-y-3"
                style={{
                  backgroundColor: 'var(--m3-surface)',
                  borderColor: 'var(--m3-outline)',
                }}
              >
                <div className="font-bold text-sm">
                  {bn ? 'সম্পূর্ণ পরিচয় ও প্রোফাইল তথ্য' : 'Complete Animal Identity'}
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 tabular-nums">
                  <div>
                    <span style={{ color: 'var(--m3-on-surface-variant)' }}>
                      {bn ? 'স্থায়ী Animal ID:' : 'Permanent ID:'}
                    </span>{' '}
                    <b className="font-mono">{animal.id}</b>
                  </div>
                  <div>
                    <span style={{ color: 'var(--m3-on-surface-variant)' }}>
                      Global UUID:
                    </span>{' '}
                    <b className="font-mono text-[10px]">{animal.uuid}</b>
                  </div>
                  <div>
                    <span style={{ color: 'var(--m3-on-surface-variant)' }}>
                      {bn ? 'লিঙ্গ / রং:' : 'Gender / Color:'}
                    </span>{' '}
                    <b>
                      {animal.gender === 'female'
                        ? bn
                          ? 'স্ত্রী'
                          : 'Female'
                        : bn
                          ? 'পুরুষ'
                          : 'Male'}{' '}
                      / {animal.color || '-'}
                    </b>
                  </div>
                  <div>
                    <span style={{ color: 'var(--m3-on-surface-variant)' }}>
                      {bn ? 'জন্ম তারিখ:' : 'DOB:'}
                    </span>{' '}
                    <b>
                      {animal.dob || '-'}
                      {animal.isApproxDob ? (bn ? ' (আনুমানিক)' : ' (Approx.)') : ''}
                    </b>
                  </div>
                  <div>
                    <span style={{ color: 'var(--m3-on-surface-variant)' }}>
                      {bn ? 'জন্ম ওজন:' : 'Birth Weight:'}
                    </span>{' '}
                    <b>{animal.birthWeightKg} kg</b>
                  </div>
                  <div>
                    <span style={{ color: 'var(--m3-on-surface-variant)' }}>
                      {bn ? 'উচ্চতা / BCS:' : 'Height / BCS:'}
                    </span>{' '}
                    <b>
                      {animal.heightCm || 0} cm · BCS {animal.bcs ?? 3}/5
                    </b>
                  </div>
                  <div>
                    <span style={{ color: 'var(--m3-on-surface-variant)' }}>
                      {bn ? 'জন্মস্থান:' : 'Birth Place:'}
                    </span>{' '}
                    <b>{animal.birthPlace || '-'}</b>
                  </div>
                  <div>
                    <span style={{ color: 'var(--m3-on-surface-variant)' }}>
                      {bn ? 'বিশেষ চিহ্ন:' : 'Special Marks:'}
                    </span>{' '}
                    <b>{animal.specialMarks || '-'}</b>
                  </div>
                  <div>
                    <span style={{ color: 'var(--m3-on-surface-variant)' }}>
                      {bn ? 'ক্রয়ের তারিখ:' : 'Purchase Date:'}
                    </span>{' '}
                    <b>{animal.purchaseDate || '-'}</b>
                  </div>
                  <div>
                    <span style={{ color: 'var(--m3-on-surface-variant)' }}>
                      {bn ? 'ক্রয়মূল্য:' : 'Purchase Price:'}
                    </span>{' '}
                    <b>{formatBDT(animal.purchasePrice)}</b>
                  </div>
                  <div>
                    <span style={{ color: 'var(--m3-on-surface-variant)' }}>
                      {bn ? 'বিক্রেতা / উৎস:' : 'Seller / Source:'}
                    </span>{' '}
                    <b>{animal.sellerInfo || '-'}</b>
                  </div>
                  <div>
                    <span style={{ color: 'var(--m3-on-surface-variant)' }}>
                      {bn ? 'আনুমানিক বাজারমূল্য:' : 'Est. Market Value:'}
                    </span>{' '}
                    <b>{formatBDT(animal.estimatedMarketValue)}</b>
                  </div>
                  <div>
                    <span style={{ color: 'var(--m3-on-surface-variant)' }}>
                      {bn ? 'সম্ভাব্য লাভ (এখন বেচলে):' : 'Projected Profit Now:'}
                    </span>{' '}
                    <b
                      style={{
                        color:
                          fin.projectedProfitIfSoldNow >= 0
                            ? 'var(--m3-success)'
                            : 'var(--m3-error)',
                      }}
                    >
                      {formatBDT(fin.projectedProfitIfSoldNow)}
                    </b>
                  </div>
                  <div>
                    <span style={{ color: 'var(--m3-on-surface-variant)' }}>
                      {bn ? 'মায়ের ID:' : 'Mother ID:'}
                    </span>{' '}
                    <b>{animal.motherId || '-'}</b>
                  </div>
                  <div>
                    <span style={{ color: 'var(--m3-on-surface-variant)' }}>
                      {bn ? 'বাবার ID:' : 'Father ID:'}
                    </span>{' '}
                    <b>{animal.fatherId || '-'}</b>
                  </div>
                  <div>
                    <span style={{ color: 'var(--m3-on-surface-variant)' }}>
                      {bn ? 'খামার ও ঘর:' : 'Farm & Shed:'}
                    </span>{' '}
                    <b>
                      {farmObj?.name || animal.farmId} · {animal.location || '-'}
                    </b>
                  </div>
                  <div>
                    <span style={{ color: 'var(--m3-on-surface-variant)' }}>
                      {bn ? 'উৎস ও পূর্বের টিকা তথ্য:' : 'Origin & Prior Vac:'}
                    </span>{' '}
                    <b>
                      {animal.originType === 'purchased'
                        ? bn
                          ? 'ক্রয়কৃত'
                          : 'Purchased'
                        : animal.originType === 'transfer'
                          ? bn
                            ? 'স্থানান্তরিত'
                            : 'Transferred'
                          : bn
                            ? 'খামারে জন্ম'
                            : 'Farm-born'}{' '}
                      ·{' '}
                      {animal.priorVacHistoryStatus === 'known'
                        ? bn
                          ? 'টিকার ইতিহাস জানা'
                          : 'Vac history known'
                        : animal.priorVacHistoryStatus === 'partial'
                          ? bn
                            ? 'আংশিক টিকা তথ্য'
                            : 'Partial vac history'
                          : bn
                            ? 'টিকার ইতিহাস অজানা'
                            : 'Unknown vac history'}
                    </b>
                  </div>
                </div>
                {(animal.priorDiseaseHistory || animal.priorTreatmentHistory) && (
                  <div
                    className="rounded-xl border p-2.5 space-y-1"
                    style={{
                      borderColor: 'var(--m3-outline)',
                      backgroundColor: 'var(--m3-background)',
                    }}
                  >
                    {animal.priorDiseaseHistory && (
                      <div>
                        <b>{bn ? 'পূর্বের রোগের ইতিহাস:' : 'Prior Disease History:'}</b>{' '}
                        {animal.priorDiseaseHistory}
                      </div>
                    )}
                    {animal.priorTreatmentHistory && (
                      <div>
                        <b>{bn ? 'পূর্বের চিকিৎসা ইতিহাস:' : 'Prior Treatment History:'}</b>{' '}
                        {animal.priorTreatmentHistory}
                      </div>
                    )}
                  </div>
                )}
                {animal.notes && (
                  <div
                    className="rounded-xl border p-2.5"
                    style={{
                      borderColor: 'var(--m3-outline)',
                      backgroundColor: 'var(--m3-background)',
                    }}
                  >
                    <b>{bn ? 'অতিরিক্ত নোট:' : 'Notes:'}</b> {animal.notes}
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-4 pt-1">
                  <BarcodeSvg value={animal.id} />
                </div>
              </div>

              {/* Inter-farm transfer (preserves Permanent ID & QR) */}
              {state.farms.length > 1 && (
                <div
                  className="rounded-2xl border p-4 space-y-2"
                  style={{
                    backgroundColor: 'var(--m3-surface)',
                    borderColor: 'var(--m3-outline)',
                  }}
                >
                  <div className="font-bold">
                    {bn
                      ? 'অন্য খামারে স্থানান্তর (স্থায়ী ID ও QR কোড অপরিবর্তিত থাকবে)'
                      : 'Transfer Between Farms (Keeps Permanent ID & QR)'}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <select
                      value={transferTargetFarm}
                      onChange={(e) => setTransferTargetFarm(e.target.value)}
                      className="rounded-xl border px-3 py-1.5"
                      style={{
                        borderColor: 'var(--m3-outline)',
                        backgroundColor: 'var(--m3-background)',
                      }}
                    >
                      <option value="">
                        {bn ? 'খামার নির্বাচন করুন' : 'Select Target Farm'}
                      </option>
                      {state.farms
                        .filter((f) => f.id !== animal.farmId)
                        .map((f) => (
                          <option key={f.id} value={f.id}>
                            {f.name}
                          </option>
                        ))}
                    </select>
                    <input
                      type="text"
                      value={transferNote}
                      onChange={(e) => setTransferNote(e.target.value)}
                      placeholder={bn ? 'স্থানান্তরের নোট' : 'Transfer note'}
                      className="rounded-xl border px-3 py-1.5 flex-1 min-w-[160px]"
                      style={{
                        borderColor: 'var(--m3-outline)',
                        backgroundColor: 'var(--m3-background)',
                      }}
                    />
                    <button
                      type="button"
                      disabled={!transferTargetFarm}
                      onClick={() => {
                        callbacks.onTransferAnimal(
                          animal.id,
                          transferTargetFarm,
                          transferNote,
                        );
                        setTransferTargetFarm('');
                        setTransferNote('');
                      }}
                      className="px-4 py-1.5 rounded-xl font-semibold disabled:opacity-40 cursor-pointer"
                      style={{
                        backgroundColor: 'var(--m3-primary)',
                        color: 'var(--m3-on-primary)',
                      }}
                    >
                      {bn ? 'স্থানান্তর (PIN)' : 'Transfer (PIN)'}
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ============================================================== */}
          {/* TAB 2: HEALTH PROFILE (Section 5 — Comprehensive Vet Profile) */}
          {/* ============================================================== */}
          {activeTab === 'health' && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="font-bold text-sm">
                  {bn
                    ? `স্বাস্থ্য ও চিকিৎসা প্রোফাইল (${healthRows.length})`
                    : `Animal Health Profile (${healthRows.length})`}
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingHealth(null);
                      setHealthForm({
                        diseaseName: '',
                        symptoms: '',
                        startDate: todayDhaka(),
                        temperatureC: '',
                        sickFeedIntake: '',
                        sickWaterIntake: '',
                        vetName: '',
                        vetPhone: '',
                        medicineName: '',
                        genericName: '',
                        brandName: '',
                        route: 'oral',
                        withdrawalDays: '0',
                        severity: 'mild',
                        medicinePhoto: '',
                        dose: '',
                        schedule: '',
                        durationDays: '5',
                        medicineCost: '0',
                        treatmentCost: '0',
                        recoveryDate: '',
                        treatmentOutcome: 'ongoing',
                        followUpDate: addDays(todayDhaka(), 3),
                        quarantine: false,
                        quarantinePen: '',
                        isEmergency: false,
                        details: '',
                      });
                      setShowAddForm((s) => !s);
                    }}
                    className="px-3.5 py-2 rounded-xl font-semibold inline-flex items-center gap-1 cursor-pointer"
                    style={{
                      backgroundColor: 'var(--m3-primary)',
                      color: 'var(--m3-on-primary)',
                    }}
                  >
                    <Plus className="w-4 h-4" />
                    {bn ? 'নতুন স্বাস্থ্য রেকর্ড যোগ' : 'Add Health Record'}
                  </button>
                </div>
              </div>

              {/* In-Profile AI Health Analysis */}
              <div
                className="rounded-2xl border p-3.5 space-y-2"
                style={{
                  backgroundColor: 'var(--m3-surface)',
                  borderColor: 'var(--m3-outline)',
                }}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 font-semibold">
                    <Bot className="w-4 h-4" style={{ color: 'var(--m3-primary)' }} />
                    <span>
                      {bn
                        ? 'AI স্বাস্থ্য বিশ্লেষণ (এই পশুর লক্ষণ ও ইতিহাসসহ)'
                        : 'AI Health Analysis (Animal Profile Context)'}
                    </span>
                  </div>
                  <button
                    type="button"
                    disabled={!aiConsent || aiLoading}
                    onClick={() => void runInProfileAiHealthAnalysis()}
                    className="px-3 py-1.5 rounded-xl font-semibold disabled:opacity-40 cursor-pointer"
                    style={{
                      backgroundColor: 'var(--m3-primary)',
                      color: 'var(--m3-on-primary)',
                    }}
                  >
                    {aiLoading
                      ? bn
                        ? 'বিশ্লেষণ চলছে...'
                        : 'Analyzing...'
                      : bn
                        ? 'AI পরামর্শ নিন'
                        : 'Analyze Health'}
                  </button>
                </div>
                <label className="flex items-center gap-2 cursor-pointer text-[11px]">
                  <input
                    type="checkbox"
                    checked={aiConsent}
                    onChange={(e) => setAiConsent(e.target.checked)}
                    className="accent-[#075E45]"
                  />
                  <span>
                    {bn
                      ? 'সম্মতি দিচ্ছি: এই পশুর বয়স, ওজন ও স্বাস্থ্য রেকর্ড বিশ্লেষণের জন্য AI-তে পাঠানো হবে।'
                      : 'Consent: Send this animal profile & health history to AI.'}
                  </span>
                </label>
                {aiHealthReply && (
                  <div
                    className="rounded-xl border p-3 whitespace-pre-wrap leading-relaxed"
                    style={{
                      backgroundColor: 'var(--m3-background)',
                      borderColor: 'var(--m3-outline)',
                    }}
                  >
                    {aiHealthReply}
                  </div>
                )}
              </div>

              {/* Add / Edit Health Form */}
              {showAddForm && (
                <div
                  className="rounded-2xl border p-4 space-y-3"
                  style={{
                    backgroundColor: 'var(--m3-surface)',
                    borderColor: 'var(--m3-outline)',
                  }}
                >
                  <div className="font-bold text-sm">
                    {editingHealth
                      ? bn
                        ? 'স্বাস্থ্য রেকর্ড সম্পাদনা (PIN সুরক্ষিত)'
                        : 'Edit Health Record (PIN Protected)'
                      : bn
                        ? 'নতুন রোগ / চিকিৎসা রেকর্ড (PIN ছাড়াই যোগ)'
                        : 'New Health / Treatment Entry'}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <Field
                      label={bn ? 'রোগের নাম *' : 'Disease / Condition *'}
                      value={healthForm.diseaseName}
                      onChange={(v) => setHealthForm({ ...healthForm, diseaseName: v })}
                    />
                    <Field
                      label={bn ? 'লক্ষণসমূহ' : 'Symptoms'}
                      value={healthForm.symptoms}
                      onChange={(v) => setHealthForm({ ...healthForm, symptoms: v })}
                    />
                    <Field
                      label={bn ? 'অসুস্থ হওয়ার তারিখ' : 'Sick Start Date'}
                      type="date"
                      value={healthForm.startDate}
                      onChange={(v) => setHealthForm({ ...healthForm, startDate: v })}
                    />
                    <Field
                      label={bn ? 'শরীরের তাপমাত্রা (°C)' : 'Body Temp (°C)'}
                      type="number"
                      value={healthForm.temperatureC}
                      onChange={(v) =>
                        setHealthForm({ ...healthForm, temperatureC: v })
                      }
                    />
                    <Field
                      label={bn ? 'অসুস্থতায় খাদ্য গ্রহণ' : 'Feed Intake When Sick'}
                      value={healthForm.sickFeedIntake}
                      onChange={(v) =>
                        setHealthForm({ ...healthForm, sickFeedIntake: v })
                      }
                    />
                    <Field
                      label={bn ? 'পানি পান' : 'Water Intake'}
                      value={healthForm.sickWaterIntake}
                      onChange={(v) =>
                        setHealthForm({ ...healthForm, sickWaterIntake: v })
                      }
                    />
                    <Field
                      label={bn ? 'ডাক্তারের নাম' : 'Vet Name'}
                      value={healthForm.vetName}
                      onChange={(v) => setHealthForm({ ...healthForm, vetName: v })}
                    />
                    <Field
                      label={bn ? 'ডাক্তারের ফোন' : 'Vet Phone'}
                      value={healthForm.vetPhone}
                      onChange={(v) => setHealthForm({ ...healthForm, vetPhone: v })}
                    />
                    <Field
                      label={bn ? 'ওষুধের নাম' : 'Medicine Name'}
                      value={healthForm.medicineName}
                      onChange={(v) =>
                        setHealthForm({ ...healthForm, medicineName: v })
                      }
                    />
                    <Field
                      label={bn ? 'জেনেরিক নাম' : 'Generic Name'}
                      value={healthForm.genericName}
                      onChange={(v) =>
                        setHealthForm({ ...healthForm, genericName: v })
                      }
                    />
                    <Field
                      label={bn ? 'ব্র্যান্ড / কোম্পানি' : 'Brand Name'}
                      value={healthForm.brandName}
                      onChange={(v) =>
                        setHealthForm({ ...healthForm, brandName: v })
                      }
                    />
                    <label className="block space-y-1">
                      <span style={{ color: 'var(--m3-on-surface-variant)' }}>
                        {bn ? 'প্রয়োগের পথ (Route)' : 'Route'}
                      </span>
                      <select
                        value={healthForm.route}
                        onChange={(e) =>
                          setHealthForm({
                            ...healthForm,
                            route: e.target.value as NonNullable<HealthRecord['route']>,
                          })
                        }
                        className="w-full rounded-xl border px-2.5 py-2"
                        style={{
                          backgroundColor: 'var(--m3-background)',
                          borderColor: 'var(--m3-outline)',
                        }}
                      >
                        <option value="oral">{bn ? 'মুখে খাওয়ানো (Oral)' : 'Oral'}</option>
                        <option value="im">{bn ? 'মাংসে ইনজেকশন (IM)' : 'IM Injection'}</option>
                        <option value="iv">{bn ? 'শিরায় ইনজেকশন (IV)' : 'IV Injection'}</option>
                        <option value="sc">{bn ? 'চামড়ার নিচে (SC)' : 'Subcutaneous (SC)'}</option>
                        <option value="topical">{bn ? 'বাহ্যিক মলম/স্প্রে (Topical)' : 'Topical'}</option>
                      </select>
                    </label>
                    <Field
                      label={bn ? 'উইথড্রয়াল পিরিয়ড (দিন)' : 'Withdrawal Days'}
                      type="number"
                      value={healthForm.withdrawalDays}
                      onChange={(v) =>
                        setHealthForm({ ...healthForm, withdrawalDays: v })
                      }
                    />
                    <label className="block space-y-1">
                      <span style={{ color: 'var(--m3-on-surface-variant)' }}>
                        {bn ? 'রোগের তীব্রতা' : 'Severity'}
                      </span>
                      <select
                        value={healthForm.severity}
                        onChange={(e) =>
                          setHealthForm({
                            ...healthForm,
                            severity: e.target.value as NonNullable<HealthRecord['severity']>,
                          })
                        }
                        className="w-full rounded-xl border px-2.5 py-2"
                        style={{
                          backgroundColor: 'var(--m3-background)',
                          borderColor: 'var(--m3-outline)',
                        }}
                      >
                        <option value="mild">{bn ? 'হালকা (Mild)' : 'Mild'}</option>
                        <option value="moderate">{bn ? 'মাঝারি (Moderate)' : 'Moderate'}</option>
                        <option value="severe">{bn ? 'গুরুতর (Severe)' : 'Severe'}</option>
                      </select>
                    </label>
                    <Field
                      label={bn ? 'ডোজ / মাত্রা' : 'Prescribed Dose'}
                      value={healthForm.dose}
                      onChange={(v) => setHealthForm({ ...healthForm, dose: v })}
                    />
                    <Field
                      label={bn ? 'খাওয়ানোর সময়সূচি' : 'Schedule (Time)'}
                      value={healthForm.schedule}
                      onChange={(v) => setHealthForm({ ...healthForm, schedule: v })}
                    />
                    <Field
                      label={bn ? 'চিকিৎসার মেয়াদ (দিন)' : 'Duration (Days)'}
                      type="number"
                      value={healthForm.durationDays}
                      onChange={(v) =>
                        setHealthForm({ ...healthForm, durationDays: v })
                      }
                    />
                    <Field
                      label={bn ? 'ওষুধের খরচ (৳)' : 'Medicine Cost (৳)'}
                      type="number"
                      value={healthForm.medicineCost}
                      onChange={(v) =>
                        setHealthForm({ ...healthForm, medicineCost: v })
                      }
                    />
                    <Field
                      label={bn ? 'চিকিৎসা/ডাক্তার ফি (৳)' : 'Treatment / Vet Cost (৳)'}
                      type="number"
                      value={healthForm.treatmentCost}
                      onChange={(v) =>
                        setHealthForm({ ...healthForm, treatmentCost: v })
                      }
                    />
                    <Field
                      label={bn ? 'সুস্থ হওয়ার তারিখ' : 'Recovery Date'}
                      type="date"
                      value={healthForm.recoveryDate}
                      onChange={(v) =>
                        setHealthForm({ ...healthForm, recoveryDate: v })
                      }
                    />
                    <Field
                      label={bn ? 'ফলো-আপ তারিখ' : 'Follow-Up Date'}
                      type="date"
                      value={healthForm.followUpDate}
                      onChange={(v) =>
                        setHealthForm({ ...healthForm, followUpDate: v })
                      }
                    />
                    <label className="block space-y-1">
                      <span style={{ color: 'var(--m3-on-surface-variant)' }}>
                        {bn ? 'চিকিৎসার ফলাফল' : 'Outcome'}
                      </span>
                      <select
                        value={healthForm.treatmentOutcome}
                        onChange={(e) =>
                          setHealthForm({
                            ...healthForm,
                            treatmentOutcome: e.target.value as NonNullable<
                              HealthRecord['treatmentOutcome']
                            >,
                          })
                        }
                        className="w-full rounded-xl border px-2.5 py-2"
                        style={{
                          backgroundColor: 'var(--m3-background)',
                          borderColor: 'var(--m3-outline)',
                        }}
                      >
                        <option value="ongoing">{bn ? 'চিকিৎসাধীন' : 'Ongoing'}</option>
                        <option value="recovered">{bn ? 'সম্পূর্ণ সুস্থ' : 'Recovered'}</option>
                        <option value="chronic">{bn ? 'দীর্ঘমেয়াদী' : 'Chronic'}</option>
                        <option value="referred">{bn ? 'রেফার্ড' : 'Referred'}</option>
                        <option value="deceased">{bn ? 'মৃত' : 'Deceased'}</option>
                      </select>
                    </label>
                    <div className="space-y-1">
                      <span style={{ color: 'var(--m3-on-surface-variant)' }}>
                        {bn ? 'ওষুধের ছবি' : 'Medicine Photo'}
                      </span>
                      <button
                        type="button"
                        onClick={() => medPhotoRef.current?.click()}
                        className="w-full rounded-xl border px-3 py-2 text-left cursor-pointer"
                        style={{
                          borderColor: 'var(--m3-outline)',
                          backgroundColor: 'var(--m3-background)',
                        }}
                      >
                        {healthForm.medicinePhoto
                          ? bn
                            ? 'ছবি যুক্ত ✓'
                            : 'Photo Attached ✓'
                          : bn
                            ? '+ ওষুধের ছবি তুলুন/দিন'
                            : '+ Attach Medicine Photo'}
                      </button>
                      <input
                        ref={medPhotoRef}
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (!f) return;
                          void compressAnimalImage(f).then((dataUrl) =>
                            setHealthForm((p) => ({ ...p, medicinePhoto: dataUrl })),
                          );
                          e.target.value = '';
                        }}
                      />
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-4">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={healthForm.quarantine}
                        onChange={(e) =>
                          setHealthForm({ ...healthForm, quarantine: e.target.checked })
                        }
                        className="accent-[#075E45]"
                      />
                      <span>{bn ? 'কোয়ারেন্টাইন' : 'Quarantine'}</span>
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={healthForm.isEmergency}
                        onChange={(e) =>
                          setHealthForm({ ...healthForm, isEmergency: e.target.checked })
                        }
                        className="accent-[#dc2626]"
                      />
                      <span>{bn ? 'জরুরি অবস্থা' : 'Emergency Alert'}</span>
                    </label>
                  </div>
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setShowAddForm(false)}
                      className="px-3 py-1.5 rounded-xl border cursor-pointer"
                      style={{ borderColor: 'var(--m3-outline)' }}
                    >
                      {bn ? 'বাতিল' : 'Cancel'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (!healthForm.diseaseName.trim()) return;
                        const medCost = Number(healthForm.medicineCost) || 0;
                        const trtCost = Number(healthForm.treatmentCost) || 0;
                        const rec: HealthRecord = {
                          id: editingHealth?.id || makeId('HLT'),
                          farmId: animal.farmId,
                          animalId: animal.id,
                          diseaseName: healthForm.diseaseName.trim(),
                          details: healthForm.details,
                          symptoms: healthForm.symptoms,
                          startDate: healthForm.startDate,
                          temperatureC: healthForm.temperatureC
                            ? Number(healthForm.temperatureC)
                            : undefined,
                          treatmentDetails: healthForm.details,
                          medicineName: healthForm.medicineName,
                          genericName: healthForm.genericName || undefined,
                          brandName: healthForm.brandName || undefined,
                          route: healthForm.route,
                          withdrawalDays: Number(healthForm.withdrawalDays) || 0,
                          severity: healthForm.severity,
                          medicinePhoto: healthForm.medicinePhoto || undefined,
                          medicineInfo: '',
                          dose: healthForm.dose,
                          durationDays: Number(healthForm.durationDays) || 1,
                          schedule: healthForm.schedule,
                          vetName: healthForm.vetName,
                          vetPhone: healthForm.vetPhone,
                          medicineCost: medCost,
                          treatmentCost: trtCost,
                          cost: medCost + trtCost,
                          recoveryDate: healthForm.recoveryDate,
                          treatmentOutcome: healthForm.treatmentOutcome,
                          sickFeedIntake: healthForm.sickFeedIntake,
                          sickWaterIntake: healthForm.sickWaterIntake,
                          quarantine: healthForm.quarantine,
                          quarantinePen: healthForm.quarantinePen,
                          followUpDate: healthForm.followUpDate,
                          isEmergency: healthForm.isEmergency,
                          media: editingHealth?.media,
                        };
                        callbacks.onSaveHealth(rec, Boolean(editingHealth));
                        setShowAddForm(false);
                        setEditingHealth(null);
                      }}
                      className="px-4 py-1.5 rounded-xl font-semibold cursor-pointer"
                      style={{
                        backgroundColor: 'var(--m3-primary)',
                        color: 'var(--m3-on-primary)',
                      }}
                    >
                      {editingHealth
                        ? bn
                          ? 'PIN দিয়ে আপডেট'
                          : 'Update (PIN)'
                        : bn
                          ? 'সংরক্ষণ'
                          : 'Save Record'}
                    </button>
                  </div>
                </div>
              )}

              {/* Health Records List */}
              {healthRows.length === 0 ? (
                <EmptyBox
                  text={
                    bn
                      ? 'এই পশুর কোনো অসুস্থতা বা চিকিৎসার রেকর্ড নেই।'
                      : 'No health records logged yet for this animal.'
                  }
                />
              ) : (
                healthRows.map((h) => {
                  const recDays = calcHealthRecoveryDays(h);
                  return (
                    <div
                      key={h.id}
                      className="rounded-2xl border p-3.5 space-y-1.5"
                      style={{
                        backgroundColor: 'var(--m3-surface)',
                        borderColor: h.isEmergency
                          ? 'var(--m3-error)'
                          : 'var(--m3-outline)',
                      }}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <div className="font-bold text-sm">
                            {h.diseaseName} {h.isEmergency ? '🚨' : ''}
                          </div>
                          <div style={{ color: 'var(--m3-on-surface-variant)' }}>
                            {h.startDate} · {bn ? 'লক্ষণ:' : 'Symptoms:'} {h.symptoms || '-'}{' '}
                            {h.temperatureC ? `· ${h.temperatureC}°C` : ''}
                          </div>
                        </div>
                        <div className="flex gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingHealth(h);
                              setHealthForm({
                                diseaseName: h.diseaseName,
                                symptoms: h.symptoms,
                                startDate: h.startDate,
                                temperatureC: h.temperatureC ? String(h.temperatureC) : '',
                                sickFeedIntake: h.sickFeedIntake,
                                sickWaterIntake: h.sickWaterIntake,
                                vetName: h.vetName,
                                vetPhone: h.vetPhone,
                                medicineName: h.medicineName,
                                genericName: h.genericName || '',
                                brandName: h.brandName || '',
                                route: h.route || 'oral',
                                withdrawalDays: String(h.withdrawalDays ?? 0),
                                severity: h.severity || 'mild',
                                medicinePhoto: h.medicinePhoto || '',
                                dose: h.dose,
                                schedule: h.schedule,
                                durationDays: String(h.durationDays || 1),
                                medicineCost: String(h.medicineCost ?? h.cost),
                                treatmentCost: String(h.treatmentCost ?? 0),
                                recoveryDate: h.recoveryDate,
                                treatmentOutcome: h.treatmentOutcome || 'ongoing',
                                followUpDate: h.followUpDate,
                                quarantine: h.quarantine,
                                quarantinePen: h.quarantinePen,
                                isEmergency: h.isEmergency,
                                details: h.details,
                              });
                              setShowAddForm(true);
                            }}
                            className="px-2.5 py-1 rounded-lg border cursor-pointer"
                            style={{ borderColor: 'var(--m3-outline)', color: 'var(--m3-primary)' }}
                          >
                            {bn ? 'সম্পাদনা (PIN)' : 'Edit'}
                          </button>
                          <button
                            type="button"
                            onClick={() => callbacks.onDeleteHealth(h)}
                            className="px-2.5 py-1 rounded-lg cursor-pointer"
                            style={{ color: 'var(--m3-error)' }}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 pt-1 tabular-nums">
                        <div>
                          <b>{bn ? 'ওষুধ:' : 'Med:'}</b> {h.medicineName || '-'} ({h.dose || '-'})
                        </div>
                        <div>
                          <b>{bn ? 'সময়/মেয়াদ:' : 'Schedule:'}</b> {h.schedule || '-'} ({h.durationDays}d)
                        </div>
                        <div>
                          <b>{bn ? 'চিকিৎসক:' : 'Vet:'}</b> {h.vetName || '-'} {h.vetPhone}
                        </div>
                        <div>
                          <b>{bn ? 'মোট খরচ:' : 'Total Cost:'}</b> {formatBDT(h.cost)}
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-3 text-[11px]">
                        <span>
                          {bn ? 'খাদ্য/পানি:' : 'Intake:'} {h.sickFeedIntake || '-'} /{' '}
                          {h.sickWaterIntake || '-'}
                        </span>
                        {h.genericName && (
                          <span>
                            {bn ? 'জেনেরিক/ব্র্যান্ড:' : 'Generic/Brand:'} {h.genericName}{' '}
                            {h.brandName ? `(${h.brandName})` : ''}
                          </span>
                        )}
                        {h.route && (
                          <span className="uppercase font-semibold">Route: {h.route}</span>
                        )}
                        {Number(h.withdrawalDays || 0) > 0 && (
                          <span style={{ color: 'var(--m3-warning)' }} className="font-semibold">
                            Withdrawal: {h.withdrawalDays}d
                          </span>
                        )}
                        {h.recoveryDate && (
                          <span style={{ color: 'var(--m3-success)' }}>
                            {bn ? 'সুস্থ:' : 'Recovered:'} {h.recoveryDate} (
                            {recDays ?? 0} {bn ? 'দিন' : 'days'})
                          </span>
                        )}
                      </div>
                      {h.medicinePhoto && (
                        <img
                          src={h.medicinePhoto}
                          alt={h.medicineName}
                          className="h-16 w-16 rounded-xl object-cover border mt-1"
                        />
                      )}
                    </div>
                  );
                })
              )}
            </div>
          )}

          {/* ============================================================== */}
          {/* TAB 3 & 4: INCOME / EXPENSES (Section 6 — Pre-Linked to Animal) */}
          {/* ============================================================== */}
          {(activeTab === 'income' || activeTab === 'expenses') && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="font-bold text-sm">
                  {activeTab === 'income'
                    ? `${bn ? 'পশু-ভিত্তিক আয়' : 'Animal Income'} (${formatBDT(fin.totalIncome)})`
                    : `${bn ? 'পশু-ভিত্তিক ব্যয় ও বিনিয়োগ' : 'Animal Expenses'} (${formatBDT(fin.totalExpense)})`}
                </div>
                <button
                  type="button"
                  onClick={() => setShowAddForm((s) => !s)}
                  className="px-3.5 py-2 rounded-xl font-semibold inline-flex items-center gap-1 cursor-pointer"
                  style={{
                    backgroundColor: 'var(--m3-primary)',
                    color: 'var(--m3-on-primary)',
                  }}
                >
                  <Plus className="w-4 h-4" />
                  {activeTab === 'income'
                    ? bn
                      ? 'নতুন আয় যোগ'
                      : 'Add Income'
                    : bn
                      ? 'নতুন ব্যয় যোগ'
                      : 'Add Expense'}
                </button>
              </div>

              {activeTab === 'expenses' && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 tabular-nums">
                  {[
                    [bn ? 'আজকের ব্যয়' : 'Today', fin.todayExpense],
                    [bn ? 'সাপ্তাহিক ব্যয় (৭ দিন)' : '7-Day Weekly', fin.weeklyExpense],
                    [bn ? 'মাসিক ব্যয়' : 'Monthly', fin.monthlyExpense],
                    [bn ? 'বার্ষিক ব্যয়' : 'Yearly', fin.yearlyExpense],
                  ].map(([lbl, val]) => (
                    <div
                      key={String(lbl)}
                      className="rounded-xl border p-2.5"
                      style={{
                        backgroundColor: 'var(--m3-surface)',
                        borderColor: 'var(--m3-outline)',
                      }}
                    >
                      <div style={{ color: 'var(--m3-on-surface-variant)' }}>{lbl}</div>
                      <div className="font-bold text-sm mt-0.5">{formatBDT(Number(val))}</div>
                    </div>
                  ))}
                </div>
              )}

              {showAddForm && (
                <div
                  className="rounded-2xl border p-4 grid grid-cols-1 sm:grid-cols-2 gap-2.5"
                  style={{
                    backgroundColor: 'var(--m3-surface)',
                    borderColor: 'var(--m3-outline)',
                  }}
                >
                  <label className="block space-y-1">
                    <span style={{ color: 'var(--m3-on-surface-variant)' }}>
                      {bn ? 'ক্যাটাগরি' : 'Category'}
                    </span>
                    <select
                      value={finForm.category}
                      onChange={(e) => setFinForm({ ...finForm, category: e.target.value })}
                      className="w-full rounded-xl border px-3 py-2"
                      style={{
                        backgroundColor: 'var(--m3-background)',
                        borderColor: 'var(--m3-outline)',
                      }}
                    >
                      {activeTab === 'income' ? (
                        <>
                          <option value="পশু বিক্রি">{bn ? 'পশু বিক্রি' : 'Animal Sale'}</option>
                          <option value="দুধ বিক্রি">{bn ? 'দুধ বিক্রি' : 'Milk Sale'}</option>
                          <option value="ডিম বিক্রি">{bn ? 'ডিম বিক্রি' : 'Egg Sale'}</option>
                          <option value="বাচ্চা ও প্রজনন আয়">
                            {bn ? 'বাচ্চা বিক্রি / প্রজনন সেবা আয়' : 'Offspring / Breeding Income'}
                          </option>
                          <option value="অন্যান্য আয়">{bn ? 'অন্যান্য আয়' : 'Other Income'}</option>
                        </>
                      ) : (
                        <>
                          <option value="খাদ্য খরচ">{bn ? 'দৈনিক খাদ্য খরচ' : 'Feed Cost'}</option>
                          <option value="ওষুধ ও চিকিৎসা">{bn ? 'ওষুধ খরচ' : 'Medicine Cost'}</option>
                          <option value="পশুচিকিৎসক ফি">{bn ? 'ডাক্তার ও চিকিৎসা খরচ' : 'Vet / Treatment'}</option>
                          <option value="টিকা ও কৃমিনাশক">{bn ? 'টিকা / কৃমিনাশক খরচ' : 'Vaccine / Deworm'}</option>
                          <option value="প্রজনন খরচ">{bn ? 'প্রজনন খরচ' : 'Breeding Cost'}</option>
                          <option value="পরিবহন ও কর্মচারী খরচ">
                            {bn ? 'পরিবহন / বরাদ্দ শ্রমিক ব্যয়' : 'Transport / Labor Allocation'}
                          </option>
                          <option value="অন্যান্য খরচ">{bn ? 'অন্যান্য খরচ' : 'Other Expense'}</option>
                        </>
                      )}
                    </select>
                  </label>
                  <Field
                    label={bn ? 'পরিমাণ (৳) *' : 'Amount (৳) *'}
                    type="number"
                    value={finForm.amount}
                    onChange={(v) => setFinForm({ ...finForm, amount: v })}
                  />
                  <Field
                    label={bn ? 'তারিখ' : 'Date'}
                    type="date"
                    value={finForm.date}
                    onChange={(v) => setFinForm({ ...finForm, date: v })}
                  />
                  <Field
                    label={bn ? 'বিবরণ' : 'Description'}
                    value={finForm.description}
                    onChange={(v) => setFinForm({ ...finForm, description: v })}
                  />
                  <div className="sm:col-span-2 flex justify-end gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setShowAddForm(false)}
                      className="px-3 py-1.5 rounded-xl border cursor-pointer"
                      style={{ borderColor: 'var(--m3-outline)' }}
                    >
                      {bn ? 'বাতিল' : 'Cancel'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const amt = Number(finForm.amount) || 0;
                        if (amt <= 0) return;
                        callbacks.onSaveFinanceTx(
                          {
                            id: makeId('FIN'),
                            farmId: animal.farmId,
                            kind: activeTab === 'income' ? 'income' : 'expense',
                            category: finForm.category,
                            description:
                              finForm.description.trim() ||
                              `${finForm.category} (${animal.name})`,
                            amount: amt,
                            paidAmount: amt,
                            date: finForm.date,
                            party: finForm.party,
                            linkedAnimalId: animal.id,
                            status: 'paid',
                          },
                          false,
                        );
                        setShowAddForm(false);
                      }}
                      className="px-4 py-1.5 rounded-xl font-semibold cursor-pointer"
                      style={{
                        backgroundColor: 'var(--m3-primary)',
                        color: 'var(--m3-on-primary)',
                      }}
                    >
                      {bn ? 'হিসাব সংরক্ষণ' : 'Save Entry'}
                    </button>
                  </div>
                </div>
              )}

              {fin.transactions.filter(
                (t) => t.kind === (activeTab === 'income' ? 'income' : 'expense'),
              ).length === 0 ? (
                <EmptyBox
                  text={
                    activeTab === 'income'
                      ? bn
                        ? 'এখনো কোনো আয় যুক্ত হয়নি।'
                        : 'No income records yet for this animal.'
                      : bn
                        ? 'এখনো কোনো ব্যয় যুক্ত হয়নি।'
                        : 'No expense records yet for this animal.'
                  }
                />
              ) : (
                <div className="space-y-2">
                  {fin.transactions
                    .filter((t) => t.kind === (activeTab === 'income' ? 'income' : 'expense'))
                    .map((tx) => {
                      const sourceFin = tx.fromFinanceTxId
                        ? state.finance.find((f) => f.id === tx.fromFinanceTxId)
                        : undefined;
                      return (
                        <div
                          key={tx.id}
                          className="rounded-xl border p-3 flex items-center justify-between gap-2 tabular-nums"
                          style={{
                            backgroundColor: 'var(--m3-surface)',
                            borderColor: 'var(--m3-outline)',
                          }}
                        >
                          <div className="min-w-0">
                            <div className="font-bold truncate">{tx.category}</div>
                            <div
                              className="text-[11px] truncate"
                              style={{ color: 'var(--m3-on-surface-variant)' }}
                            >
                              {tx.date} · {tx.description}
                            </div>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <span
                              className="font-bold text-sm"
                              style={{
                                color:
                                  tx.kind === 'income'
                                    ? 'var(--m3-success)'
                                    : 'var(--m3-error)',
                              }}
                            >
                              {formatBDT(tx.amount)}
                            </span>
                            {sourceFin && (
                              <button
                                type="button"
                                onClick={() => callbacks.onDeleteFinanceTx(sourceFin)}
                                className="p-1.5 cursor-pointer"
                                style={{ color: 'var(--m3-error)' }}
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                </div>
              )}
            </div>
          )}

          {/* ============================================================== */}
          {/* TAB 5: PROFIT & LOSS (Section 6 — Realized vs Projected P&L) */}
          {/* ============================================================== */}
          {activeTab === 'profit_loss' && (
            <div className="space-y-4 tabular-nums">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {[
                  [
                    bn ? 'মোট বিনিয়োগ (ক্রয়+খরচ)' : 'Total Investment',
                    formatBDT(fin.totalExpense),
                    'var(--m3-error)',
                  ],
                  [
                    bn ? 'বাস্তবায়িত আয়' : 'Realized Income',
                    formatBDT(fin.totalIncome),
                    'var(--m3-success)',
                  ],
                  [
                    bn ? 'বাস্তবায়িত নিট লাভ/ক্ষতি' : 'Realized Net P&L',
                    formatBDT(fin.netRealizedProfit),
                    fin.netRealizedProfit >= 0 ? 'var(--m3-success)' : 'var(--m3-error)',
                  ],
                  [
                    bn ? 'এখন বিক্রি করলে সম্ভাব্য লাভ' : 'Projected Profit Now',
                    formatBDT(fin.projectedProfitIfSoldNow),
                    fin.projectedProfitIfSoldNow >= 0
                      ? 'var(--m3-success)'
                      : 'var(--m3-error)',
                  ],
                  [
                    bn ? 'গড় দৈনিক ব্যয়' : 'Avg Daily Expense',
                    `${formatBDT(fin.avgDailyExpense)} / দিন`,
                    'var(--m3-on-surface)',
                  ],
                  [
                    bn ? 'প্রতি কেজি বৃদ্ধিতে খরচ' : 'Cost / kg Weight Gain',
                    fin.costPerKgGain > 0 ? formatBDT(fin.costPerKgGain) : '—',
                    'var(--m3-on-surface)',
                  ],
                  [
                    bn ? 'খামারে অবস্থানকাল' : 'Days in Farm',
                    `${fin.daysInFarm} ${bn ? 'দিন' : 'days'}`,
                    'var(--m3-on-surface)',
                  ],
                  [
                    bn ? 'আনুমানিক বিক্রয়মূল্য' : 'Est. Market Value',
                    formatBDT(fin.estimatedSalePrice),
                    'var(--m3-primary)',
                  ],
                ].map(([label, val, col]) => (
                  <div
                    key={String(label)}
                    className="rounded-2xl border p-3"
                    style={{
                      backgroundColor: 'var(--m3-surface)',
                      borderColor: 'var(--m3-outline)',
                    }}
                  >
                    <div
                      className="text-[11px]"
                      style={{ color: 'var(--m3-on-surface-variant)' }}
                    >
                      {label}
                    </div>
                    <div className="text-base font-bold mt-1" style={{ color: String(col) }}>
                      {val}
                    </div>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div
                  className="rounded-2xl border p-4 space-y-2"
                  style={{
                    backgroundColor: 'var(--m3-surface)',
                    borderColor: 'var(--m3-outline)',
                  }}
                >
                  <div className="font-bold text-sm">
                    {bn ? 'আয়ের খাতভিত্তিক বিশ্লেষণ' : 'Income Breakdown'}
                  </div>
                  {[
                    [bn ? 'পশু বিক্রি' : 'Animal Sale', fin.incomeByCategory.animalSale],
                    [bn ? 'দুধ বিক্রি' : 'Milk Sale', fin.incomeByCategory.milkSale],
                    [bn ? 'ডিম বিক্রি' : 'Egg Sale', fin.incomeByCategory.eggSale],
                    [
                      bn ? 'বাচ্চা ও প্রজনন আয়' : 'Offspring / Breeding',
                      fin.incomeByCategory.breedingOrOffspring,
                    ],
                    [bn ? 'অন্যান্য আয়' : 'Other Income', fin.incomeByCategory.other],
                  ].map(([k, v]) => (
                    <div key={String(k)} className="flex justify-between border-b py-1" style={{ borderColor: 'var(--m3-outline)' }}>
                      <span>{k}</span>
                      <b style={{ color: 'var(--m3-success)' }}>{formatBDT(Number(v))}</b>
                    </div>
                  ))}
                </div>

                <div
                  className="rounded-2xl border p-4 space-y-2"
                  style={{
                    backgroundColor: 'var(--m3-surface)',
                    borderColor: 'var(--m3-outline)',
                  }}
                >
                  <div className="font-bold text-sm">
                    {bn ? 'ব্যয়ের খাতভিত্তিক বিশ্লেষণ' : 'Expense Breakdown'}
                  </div>
                  {[
                    [bn ? 'পশু ক্রয়মূল্য' : 'Purchase Price', fin.expenseByCategory.purchase],
                    [bn ? 'দৈনিক খাদ্য খরচ' : 'Feed Cost', fin.expenseByCategory.feed],
                    [bn ? 'ওষুধ খরচ' : 'Medicine Cost', fin.expenseByCategory.medicine],
                    [bn ? 'চিকিৎসা/ডাক্তার ফি' : 'Vet / Treatment', fin.expenseByCategory.treatmentVet],
                    [bn ? 'টিকা ও কৃমিনাশক' : 'Vaccine / Deworm', fin.expenseByCategory.vaccineDeworm],
                    [bn ? 'প্রজনন খরচ' : 'Breeding Cost', fin.expenseByCategory.breeding],
                    [bn ? 'পরিবহন ও অন্যান্য' : 'Transport & Other', fin.expenseByCategory.transportAndOther],
                  ].map(([k, v]) => (
                    <div key={String(k)} className="flex justify-between border-b py-1" style={{ borderColor: 'var(--m3-outline)' }}>
                      <span>{k}</span>
                      <b style={{ color: 'var(--m3-error)' }}>{formatBDT(Number(v))}</b>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* ============================================================== */}
          {/* TAB 6: FEED */}
          {/* ============================================================== */}
          {activeTab === 'feed' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="font-bold text-sm">
                  {bn ? `খাদ্য ও পুষ্টি লগ (${feedRows.length})` : `Animal Feed Logs (${feedRows.length})`}
                </div>
                <button
                  type="button"
                  onClick={() => setShowAddForm((s) => !s)}
                  className="px-3.5 py-2 rounded-xl font-semibold inline-flex items-center gap-1 cursor-pointer"
                  style={{ backgroundColor: 'var(--m3-primary)', color: 'var(--m3-on-primary)' }}
                >
                  <Plus className="w-4 h-4" />
                  {bn ? 'খাদ্য লগ যোগ' : 'Add Feed Log'}
                </button>
              </div>
              {showAddForm && (
                <div
                  className="rounded-2xl border p-4 grid grid-cols-1 sm:grid-cols-3 gap-2.5"
                  style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}
                >
                  <Field
                    label={bn ? 'খাবারের নাম *' : 'Feed Name *'}
                    value={feedForm.feedName}
                    onChange={(v) => setFeedForm({ ...feedForm, feedName: v })}
                  />
                  <Field
                    label={bn ? 'পরিমাণ (কেজি)' : 'Quantity (kg)'}
                    type="number"
                    value={feedForm.quantityKg}
                    onChange={(v) => setFeedForm({ ...feedForm, quantityKg: v })}
                  />
                  <Field
                    label={bn ? 'খরচ (৳)' : 'Cost (৳)'}
                    type="number"
                    value={feedForm.cost}
                    onChange={(v) => setFeedForm({ ...feedForm, cost: v })}
                  />
                  <Field
                    label={bn ? 'তারিখ' : 'Date'}
                    type="date"
                    value={feedForm.date}
                    onChange={(v) => setFeedForm({ ...feedForm, date: v })}
                  />
                  <Field
                    label={bn ? 'উচ্ছিষ্ট (কেজি)' : 'Waste (kg)'}
                    type="number"
                    value={feedForm.wasteKg}
                    onChange={(v) => setFeedForm({ ...feedForm, wasteKg: v })}
                  />
                  <div className="flex items-end justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        if (!feedForm.feedName.trim()) return;
                        callbacks.onSaveFeedLog({
                          id: makeId('FL'),
                          farmId: animal.farmId,
                          animalId: animal.id,
                          category: feedForm.category,
                          feedName: feedForm.feedName.trim(),
                          quantityKg: Number(feedForm.quantityKg) || 0,
                          proteinPct: 16,
                          energyKcalPerKg: 2600,
                          cost: Number(feedForm.cost) || 0,
                          wasteKg: Number(feedForm.wasteKg) || 0,
                          date: feedForm.date,
                          notes: feedForm.notes,
                        });
                        setShowAddForm(false);
                      }}
                      className="px-4 py-2 rounded-xl font-semibold cursor-pointer"
                      style={{ backgroundColor: 'var(--m3-primary)', color: 'var(--m3-on-primary)' }}
                    >
                      {bn ? 'সংরক্ষণ' : 'Save Feed'}
                    </button>
                  </div>
                </div>
              )}
              {feedRows.length === 0 ? (
                <EmptyBox text={bn ? 'এই পশুর জন্য কোনো খাদ্য লগ নেই।' : 'No feed logs yet.'} />
              ) : (
                feedRows.map((f) => (
                  <div
                    key={f.id}
                    className="rounded-xl border p-3 flex justify-between items-center tabular-nums"
                    style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}
                  >
                    <div>
                      <div className="font-bold">
                        {f.feedName} ({f.quantityKg} kg)
                      </div>
                      <div style={{ color: 'var(--m3-on-surface-variant)' }}>
                        {f.date} · {formatBDT(f.cost)}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => callbacks.onDeleteFeedLog(f)}
                      className="p-1.5 cursor-pointer"
                      style={{ color: 'var(--m3-error)' }}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))
              )}
            </div>
          )}

          {/* ============================================================== */}
          {/* TAB 7: WEIGHT & GROWTH */}
          {/* ============================================================== */}
          {activeTab === 'weight' && (
            <div className="space-y-3 tabular-nums">
              <div className="flex items-center justify-between gap-2">
                <div className="font-bold text-sm">
                  {bn ? `ওজন ও বৃদ্ধি (${weightRows.length})` : `Weight & Growth (${weightRows.length})`}
                </div>
                <button
                  type="button"
                  onClick={() => setShowAddForm((s) => !s)}
                  className="px-3.5 py-2 rounded-xl font-semibold inline-flex items-center gap-1 cursor-pointer"
                  style={{ backgroundColor: 'var(--m3-primary)', color: 'var(--m3-on-primary)' }}
                >
                  <Plus className="w-4 h-4" />
                  {bn ? 'ওজন যোগ করুন' : 'Add Weight'}
                </button>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <StatBox label={bn ? 'দৈনিক বৃদ্ধি (ADG)' : 'ADG'} value={`${adgStats.adgGramsPerDay.toFixed(1)} g/d`} />
                <StatBox label={bn ? 'মোট ওজন বৃদ্ধি' : 'Total Gain'} value={`${adgStats.totalGainKg.toFixed(1)} kg`} />
                <StatBox
                  label={bn ? '৩০ দিনে সম্ভাব্য' : '30d Projected'}
                  value={
                    adgStats.hasEnoughData && adgStats.projected30dWeightKg != null
                      ? `${adgStats.projected30dWeightKg.toFixed(1)} kg`
                      : bn
                        ? 'তথ্য অপর্যাপ্ত'
                        : 'Insufficient data'
                  }
                />
                <StatBox
                  label={bn ? '৯০ দিনে সম্ভাব্য' : '90d Projected'}
                  value={
                    adgStats.hasEnoughData && adgStats.projected90dWeightKg != null
                      ? `${adgStats.projected90dWeightKg.toFixed(1)} kg`
                      : bn
                        ? 'তথ্য অপর্যাপ্ত'
                        : 'Insufficient data'
                  }
                />
              </div>
              {!adgStats.hasEnoughData && (
                <div
                  className="rounded-xl border px-3 py-2 text-[11px]"
                  style={{
                    borderColor: 'var(--m3-outline)',
                    backgroundColor: 'var(--m3-background)',
                    color: 'var(--m3-on-surface-variant)',
                  }}
                >
                  {bn
                    ? 'ওজন পূর্বাভাসের জন্য কমপক্ষে ২টি ভিন্ন তারিখের ওজন রেকর্ড প্রয়োজন।'
                    : 'At least 2 weight records on different dates are needed for ADG projection.'}
                </div>
              )}
              {adgStats.weightDropAlert && (
                <div
                  className="rounded-xl border px-3 py-2 text-[11px] font-semibold"
                  style={{
                    borderColor: '#d97706',
                    backgroundColor: 'rgba(217, 119, 6, 0.08)',
                    color: '#b45309',
                  }}
                >
                  {bn
                    ? `সতর্কতা: সর্বশেষ ওজন ${Math.abs(adgStats.weightDeltaLatestKg).toFixed(1)} কেজি কমেছে — কৃমি, খাদ্য ঘাটতি বা রোগ পরীক্ষা করুন।`
                    : `Alert: Latest weight dropped by ${Math.abs(adgStats.weightDeltaLatestKg).toFixed(1)} kg — check parasites, feed, or illness.`}
                </div>
              )}
              {showAddForm && (
                <div
                  className="rounded-2xl border p-4 grid grid-cols-1 sm:grid-cols-4 gap-2.5"
                  style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}
                >
                  <Field
                    label={bn ? 'ওজন (কেজি) *' : 'Weight (kg) *'}
                    type="number"
                    value={weightForm.weightKg}
                    onChange={(v) => setWeightForm({ ...weightForm, weightKg: v })}
                  />
                  <Field
                    label={bn ? 'তারিখ' : 'Date'}
                    type="date"
                    value={weightForm.date}
                    onChange={(v) => setWeightForm({ ...weightForm, date: v })}
                  />
                  <Field
                    label={bn ? 'নোট' : 'Notes'}
                    value={weightForm.notes}
                    onChange={(v) => setWeightForm({ ...weightForm, notes: v })}
                  />
                  <div className="flex items-end">
                    <button
                      type="button"
                      onClick={() => {
                        const wt = Number(weightForm.weightKg) || 0;
                        if (wt <= 0) return;
                        callbacks.onSaveWeight({
                          id: makeId('WGT'),
                          farmId: animal.farmId,
                          animalId: animal.id,
                          date: weightForm.date,
                          weightKg: wt,
                          feedUsedKg: Number(weightForm.feedUsedKg) || 0,
                          feedCost: Number(weightForm.feedCost) || 0,
                          notes: weightForm.notes,
                        });
                        setShowAddForm(false);
                      }}
                      className="w-full py-2 rounded-xl font-semibold cursor-pointer"
                      style={{ backgroundColor: 'var(--m3-primary)', color: 'var(--m3-on-primary)' }}
                    >
                      {bn ? 'সংরক্ষণ' : 'Save Weight'}
                    </button>
                  </div>
                </div>
              )}
              {weightRows.length === 0 ? (
                <EmptyBox text={bn ? 'এখনো আলাদা ওজন লগ যোগ করা হয়নি।' : 'No weight entries yet.'} />
              ) : (
                weightRows.map((w) => (
                  <div
                    key={w.id}
                    className="rounded-xl border p-3 flex justify-between items-center"
                    style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}
                  >
                    <div>
                      <div className="font-bold">{w.weightKg} kg</div>
                      <div style={{ color: 'var(--m3-on-surface-variant)' }}>
                        {w.date} {w.notes ? `· ${w.notes}` : ''}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => callbacks.onDeleteWeight(w)}
                      className="p-1.5 cursor-pointer"
                      style={{ color: 'var(--m3-error)' }}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))
              )}
            </div>
          )}

          {/* ============================================================== */}
          {/* TAB 8: BREEDING */}
          {/* ============================================================== */}
          {activeTab === 'breeding' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="font-bold text-sm">
                  {bn ? `প্রজনন রেকর্ড (${breedingRows.length})` : `Breeding Records (${breedingRows.length})`}
                </div>
                <button
                  type="button"
                  onClick={() => setShowAddForm((s) => !s)}
                  className="px-3.5 py-2 rounded-xl font-semibold inline-flex items-center gap-1 cursor-pointer"
                  style={{ backgroundColor: 'var(--m3-primary)', color: 'var(--m3-on-primary)' }}
                >
                  <Plus className="w-4 h-4" />
                  {bn ? 'প্রজনন যোগ' : 'Add Breeding'}
                </button>
              </div>
              {showAddForm && (
                <div
                  className="rounded-2xl border p-4 space-y-2.5"
                  style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}
                >
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <label className="block space-y-1">
                      <span style={{ color: 'var(--m3-on-surface-variant)' }}>
                        {animal.gender === 'female'
                          ? bn
                            ? 'পুরুষ পশু (Sire)'
                            : 'Sire (Male)'
                          : bn
                            ? 'স্ত্রী পশু (Dam)'
                            : 'Dam (Female)'}
                      </span>
                      <select
                        value={breedForm.partnerId}
                        onChange={(e) => setBreedForm({ ...breedForm, partnerId: e.target.value })}
                        className="w-full rounded-xl border px-3 py-2"
                        style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
                      >
                        <option value="">{bn ? 'বাছাই করুন' : 'Select'}</option>
                        {state.animals
                          .filter(
                            (x) =>
                              x.farmId === animal.farmId &&
                              x.id !== animal.id &&
                              x.gender !== animal.gender,
                          )
                          .map((x) => (
                            <option key={x.id} value={x.id}>
                              {x.name} ({x.id})
                            </option>
                          ))}
                      </select>
                    </label>
                    <Field
                      label={bn ? 'প্রজননের তারিখ' : 'Breeding Date'}
                      type="date"
                      value={breedForm.breedingDate}
                      onChange={(v) => setBreedForm({ ...breedForm, breedingDate: v })}
                    />
                    <Field
                      label={bn ? 'নোট' : 'Notes'}
                      value={breedForm.notes}
                      onChange={(v) => setBreedForm({ ...breedForm, notes: v })}
                    />
                  </div>
                  {breedForm.partnerId && (() => {
                    const damId = animal.gender === 'female' ? animal.id : breedForm.partnerId;
                    const sireId = animal.gender === 'male' ? animal.id : breedForm.partnerId;
                    const risk = detectInbreedingRisk(damId, sireId, state.animals);
                    return risk.hasRisk ? (
                      <div className="font-semibold" style={{ color: 'var(--m3-error)' }}>
                        ⚠ {bn ? risk.reasonBn : risk.reasonEn}
                      </div>
                    ) : null;
                  })()}
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        const damId = animal.gender === 'female' ? animal.id : breedForm.partnerId;
                        const sireId = animal.gender === 'male' ? animal.id : breedForm.partnerId;
                        if (!damId || !sireId) return;
                        callbacks.onSaveBreeding(
                          {
                            id: makeId('BRD'),
                            farmId: animal.farmId,
                            speciesId: animal.speciesId,
                            damId,
                            sireId,
                            heatDate: breedForm.breedingDate,
                            nextHeatDate: addDays(breedForm.breedingDate, 21),
                            breedingDate: breedForm.breedingDate,
                            expectedDeliveryDate: calcExpectedDelivery(
                              breedForm.breedingDate,
                              animal.speciesId,
                              state.speciesCatalog,
                            ),
                            isPregnant: breedForm.isPregnant,
                            outcome: 'ongoing',
                            offspringCount: 0,
                            offspringGenders: '',
                            offspringBirthWeightKg: 0,
                            offspringIds: [],
                            notes: breedForm.notes,
                          },
                          false,
                        );
                        setShowAddForm(false);
                      }}
                      className="px-4 py-1.5 rounded-xl font-semibold cursor-pointer"
                      style={{ backgroundColor: 'var(--m3-primary)', color: 'var(--m3-on-primary)' }}
                    >
                      {bn ? 'সংরক্ষণ' : 'Save Breeding'}
                    </button>
                  </div>
                </div>
              )}
              {breedingRows.length === 0 ? (
                <EmptyBox text={bn ? 'কোনো প্রজনন রেকর্ড নেই।' : 'No breeding records.'} />
              ) : (
                breedingRows.map((b) => (
                  <div
                    key={b.id}
                    className="rounded-xl border p-3 flex justify-between items-center"
                    style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}
                  >
                    <div>
                      <div className="font-bold">
                        {b.damId} × {b.sireId} ({b.outcome})
                      </div>
                      <div style={{ color: 'var(--m3-on-surface-variant)' }}>
                        {b.breedingDate} · {bn ? 'সম্ভাব্য প্রসব:' : 'Expected:'} {b.expectedDeliveryDate}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => callbacks.onDeleteBreeding(b)}
                      className="p-1.5 cursor-pointer"
                      style={{ color: 'var(--m3-error)' }}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))
              )}
            </div>
          )}

          {/* ============================================================== */}
          {/* TAB 9: FAMILY TREE */}
          {/* ============================================================== */}
          {activeTab === 'family_tree' && (
            <div className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div
                  className="rounded-2xl border p-3.5 space-y-1"
                  style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}
                >
                  <div style={{ color: 'var(--m3-on-surface-variant)' }}>
                    {bn ? 'মা (Mother / Dam)' : 'Mother (Dam)'}
                  </div>
                  {mother ? (
                    <button
                      type="button"
                      onClick={() => onSelectAnimal(mother.id)}
                      className="font-bold underline cursor-pointer text-left"
                      style={{ color: 'var(--m3-primary)' }}
                    >
                      {mother.name} ({mother.id})
                    </button>
                  ) : (
                    <div className="font-semibold">{animal.motherId || (bn ? 'অজানা' : 'Unknown')}</div>
                  )}
                </div>
                <div
                  className="rounded-2xl border p-3.5 space-y-1"
                  style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}
                >
                  <div style={{ color: 'var(--m3-on-surface-variant)' }}>
                    {bn ? 'বাবা (Father / Sire)' : 'Father (Sire)'}
                  </div>
                  {father ? (
                    <button
                      type="button"
                      onClick={() => onSelectAnimal(father.id)}
                      className="font-bold underline cursor-pointer text-left"
                      style={{ color: 'var(--m3-primary)' }}
                    >
                      {father.name} ({father.id})
                    </button>
                  ) : (
                    <div className="font-semibold">{animal.fatherId || (bn ? 'অজানা' : 'Unknown')}</div>
                  )}
                </div>
              </div>

              <div
                className="rounded-2xl border p-4 space-y-2"
                style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}
              >
                <div className="font-bold">
                  {bn ? `সন্তান / বাচ্চা (${offspring.length})` : `Offspring (${offspring.length})`}
                </div>
                {offspring.length === 0 ? (
                  <p style={{ color: 'var(--m3-on-surface-variant)' }}>
                    {bn ? 'নিবন্ধিত কোনো সন্তান নেই।' : 'No registered offspring.'}
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {offspring.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => onSelectAnimal(c.id)}
                        className="px-3 py-1.5 rounded-xl border font-semibold cursor-pointer"
                        style={{ borderColor: 'var(--m3-outline)', color: 'var(--m3-primary)' }}
                      >
                        {c.name} ({c.id})
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div
                className="rounded-2xl border p-4 space-y-2"
                style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}
              >
                <div className="font-bold">
                  {bn ? `সহোদর (${siblings.length})` : `Siblings (${siblings.length})`}
                </div>
                {siblings.length === 0 ? (
                  <p style={{ color: 'var(--m3-on-surface-variant)' }}>
                    {bn ? 'সহোদর পাওয়া যায়নি।' : 'No siblings found.'}
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {siblings.map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => onSelectAnimal(s.id)}
                        className="px-3 py-1.5 rounded-xl border font-semibold cursor-pointer"
                        style={{ borderColor: 'var(--m3-outline)', color: 'var(--m3-primary)' }}
                      >
                        {s.name} ({s.id})
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ============================================================== */}
          {/* TAB 10: PRODUCTION (Dairy / Milk) */}
          {/* ============================================================== */}
          {activeTab === 'production' && (
            <div className="space-y-3 tabular-nums">
              <div className="flex items-center justify-between gap-2">
                <div className="font-bold text-sm">
                  {bn ? `দুধ উৎপাদন রেকর্ড (${dairyRows.length})` : `Production Logs (${dairyRows.length})`}
                </div>
                <button
                  type="button"
                  onClick={() => setShowAddForm((s) => !s)}
                  className="px-3.5 py-2 rounded-xl font-semibold inline-flex items-center gap-1 cursor-pointer"
                  style={{ backgroundColor: 'var(--m3-primary)', color: 'var(--m3-on-primary)' }}
                >
                  <Plus className="w-4 h-4" />
                  {bn ? 'উৎপাদন লগ যোগ' : 'Add Production'}
                </button>
              </div>
              {showAddForm && (
                <div
                  className="rounded-2xl border p-4 grid grid-cols-2 sm:grid-cols-4 gap-2.5"
                  style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}
                >
                  <Field
                    label={bn ? 'তারিখ' : 'Date'}
                    type="date"
                    value={dairyForm.date}
                    onChange={(v) => setDairyForm({ ...dairyForm, date: v })}
                  />
                  <Field
                    label={bn ? 'সকাল (লিটার)' : 'Morning (L)'}
                    type="number"
                    value={dairyForm.morningLiters}
                    onChange={(v) => setDairyForm({ ...dairyForm, morningLiters: v })}
                  />
                  <Field
                    label={bn ? 'বিকাল (লিটার)' : 'Evening (L)'}
                    type="number"
                    value={dairyForm.eveningLiters}
                    onChange={(v) => setDairyForm({ ...dairyForm, eveningLiters: v })}
                  />
                  <Field
                    label={bn ? 'বিক্রি (লিটার)' : 'Sold (L)'}
                    type="number"
                    value={dairyForm.soldLiters}
                    onChange={(v) => setDairyForm({ ...dairyForm, soldLiters: v })}
                  />
                  <Field
                    label={bn ? 'দাম/লিটার (৳)' : 'Price/L'}
                    type="number"
                    value={dairyForm.pricePerLiter}
                    onChange={(v) => setDairyForm({ ...dairyForm, pricePerLiter: v })}
                  />
                  <Field
                    label={bn ? 'ক্রেতা' : 'Buyer'}
                    value={dairyForm.buyerName}
                    onChange={(v) => setDairyForm({ ...dairyForm, buyerName: v })}
                  />
                  <div className="col-span-2 flex items-end justify-end">
                    <button
                      type="button"
                      onClick={() => {
                        const m = Number(dairyForm.morningLiters) || 0;
                        const e = Number(dairyForm.eveningLiters) || 0;
                        const s = Number(dairyForm.soldLiters) || 0;
                        const ppl = Number(dairyForm.pricePerLiter) || 0;
                        callbacks.onSaveDairyLog({
                          id: makeId('DRY'),
                          farmId: animal.farmId,
                          animalId: animal.id,
                          date: dairyForm.date,
                          morningLiters: m,
                          eveningLiters: e,
                          soldLiters: s,
                          pricePerLiter: ppl,
                          productionCost: Number(dairyForm.productionCost) || 0,
                          buyerName: dairyForm.buyerName,
                          paidAmount: s * ppl,
                          lactationStage: '',
                        });
                        setShowAddForm(false);
                      }}
                      className="px-4 py-2 rounded-xl font-semibold cursor-pointer"
                      style={{ backgroundColor: 'var(--m3-primary)', color: 'var(--m3-on-primary)' }}
                    >
                      {bn ? 'সংরক্ষণ' : 'Save Log'}
                    </button>
                  </div>
                </div>
              )}
              {dairyRows.length === 0 ? (
                <EmptyBox text={bn ? 'কোনো উৎপাদন লগ নেই।' : 'No production logs yet.'} />
              ) : (
                dairyRows.map((d) => (
                  <div
                    key={d.id}
                    className="rounded-xl border p-3 flex justify-between items-center"
                    style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}
                  >
                    <div>
                      <div className="font-bold">
                        {d.morningLiters + d.eveningLiters} L ({bn ? 'বিক্রি:' : 'Sold:'} {d.soldLiters} L)
                      </div>
                      <div style={{ color: 'var(--m3-on-surface-variant)' }}>
                        {d.date} · {formatBDT(d.soldLiters * d.pricePerLiter)}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => callbacks.onDeleteDairyLog(d)}
                      className="p-1.5 cursor-pointer"
                      style={{ color: 'var(--m3-error)' }}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))
              )}
            </div>
          )}

          {/* ============================================================== */}
          {/* TAB 11: VACCINATION */}
          {/* ============================================================== */}
          {activeTab === 'vaccination' && (
            <div className="space-y-3 tabular-nums">
              <div className="flex items-center justify-between gap-2">
                <div className="font-bold text-sm">
                  {bn ? `টিকা ইতিহাস (${vaccineRows.length})` : `Vaccination History (${vaccineRows.length})`}
                </div>
                <button
                  type="button"
                  onClick={() => setShowAddForm((s) => !s)}
                  className="px-3.5 py-2 rounded-xl font-semibold inline-flex items-center gap-1 cursor-pointer"
                  style={{ backgroundColor: 'var(--m3-primary)', color: 'var(--m3-on-primary)' }}
                >
                  <Plus className="w-4 h-4" />
                  {bn ? 'নতুন টিকা যোগ' : 'Add Vaccine'}
                </button>
              </div>
              {(animal.originType === 'purchased' || animal.priorVacHistoryStatus === 'unknown') && (
                <div
                  className="rounded-xl border px-3 py-2 text-[11px]"
                  style={{
                    borderColor: '#d97706',
                    backgroundColor: 'rgba(217, 119, 6, 0.08)',
                    color: '#92400e',
                  }}
                >
                  {bn
                    ? 'পূর্বের টিকার তথ্য অজানা বা ক্রয়কৃত পশু: মূল টিকা (PPR/FMD/Anthrax) শুরু করার আগে পশুচিকিৎসকের পরামর্শ ও কোয়ারেন্টাইন পর্যবেক্ষণ নিশ্চিত করুন।'
                    : 'Purchased or unknown prior vaccination history: consult vet & complete quarantine before administering baseline vaccines.'}
                </div>
              )}
              {showAddForm && (
                <div
                  className="rounded-2xl border p-4 grid grid-cols-1 sm:grid-cols-3 gap-2.5"
                  style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}
                >
                  <Field
                    label={bn ? 'টিকার নাম *' : 'Vaccine Name *'}
                    value={vacForm.vaccineName}
                    onChange={(v) => setVacForm({ ...vacForm, vaccineName: v })}
                  />
                  <Field
                    label={bn ? 'তারিখ' : 'Date'}
                    type="date"
                    value={vacForm.date}
                    onChange={(v) => setVacForm({ ...vacForm, date: v })}
                  />
                  <Field
                    label={bn ? 'পরবর্তী টিকার তারিখ' : 'Next Due Date'}
                    type="date"
                    value={vacForm.nextDueDate}
                    onChange={(v) => setVacForm({ ...vacForm, nextDueDate: v })}
                  />
                  <Field
                    label={bn ? 'খরচ (৳)' : 'Cost (৳)'}
                    type="number"
                    value={vacForm.cost}
                    onChange={(v) => setVacForm({ ...vacForm, cost: v })}
                  />
                  <Field
                    label={bn ? 'নোট' : 'Notes'}
                    value={vacForm.notes}
                    onChange={(v) => setVacForm({ ...vacForm, notes: v })}
                  />
                  <div className="flex items-end justify-end">
                    <button
                      type="button"
                      onClick={() => {
                        if (!vacForm.vaccineName.trim()) return;
                        const cleanName = vacForm.vaccineName.trim();
                        callbacks.onSaveVaccination({
                          id: makeId('VAC'),
                          farmId: animal.farmId,
                          targetType: 'animal',
                          targetId: animal.id,
                          vaccineName: cleanName,
                          date: vacForm.date,
                          nextDueDate: vacForm.nextDueDate,
                          cost: Number(vacForm.cost) || 0,
                          notes: vacForm.notes,
                          idempotencyKey: `vac:${animal.id}:${cleanName.toLowerCase()}:${vacForm.date}`,
                        });
                        setShowAddForm(false);
                      }}
                      className="px-4 py-2 rounded-xl font-semibold cursor-pointer"
                      style={{ backgroundColor: 'var(--m3-primary)', color: 'var(--m3-on-primary)' }}
                    >
                      {bn ? 'সংরক্ষণ' : 'Save Vaccine'}
                    </button>
                  </div>
                </div>
              )}
              {vaccineRows.length === 0 ? (
                <EmptyBox text={bn ? 'এখনো কোনো টিকা দেওয়া হয়নি।' : 'No vaccinations recorded.'} />
              ) : (
                vaccineRows.map((v) => (
                  <div
                    key={v.id}
                    className="rounded-xl border p-3 flex justify-between items-center"
                    style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}
                  >
                    <div>
                      <div className="font-bold">{v.vaccineName}</div>
                      <div style={{ color: 'var(--m3-on-surface-variant)' }}>
                        {v.date} · {bn ? 'পরবর্তী:' : 'Next:'} {v.nextDueDate || '-'} · {formatBDT(v.cost)}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => callbacks.onDeleteVaccination(v)}
                      className="p-1.5 cursor-pointer"
                      style={{ color: 'var(--m3-error)' }}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))
              )}
            </div>
          )}

          {/* ============================================================== */}
          {/* TAB 12: MEDICINE & DEWORMING */}
          {/* ============================================================== */}
          {activeTab === 'medicine' && (
            <div className="space-y-3 tabular-nums">
              <div className="flex items-center justify-between gap-2">
                <div className="font-bold text-sm">
                  {bn ? 'ওষুধ ও কৃমিনাশক তালিকা' : 'Medicines & Deworming'}
                </div>
                <button
                  type="button"
                  onClick={() => setShowAddForm((s) => !s)}
                  className="px-3.5 py-2 rounded-xl font-semibold inline-flex items-center gap-1 cursor-pointer"
                  style={{ backgroundColor: 'var(--m3-primary)', color: 'var(--m3-on-primary)' }}
                >
                  <Plus className="w-4 h-4" />
                  {bn ? 'কৃমিনাশক / ওষুধ যোগ' : 'Add Deworming'}
                </button>
              </div>
              {showAddForm && (
                <div
                  className="rounded-2xl border p-4 grid grid-cols-1 sm:grid-cols-3 gap-2.5"
                  style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}
                >
                  <Field
                    label={bn ? 'ওষুধের নাম *' : 'Medicine Name *'}
                    value={dewForm.medicineName}
                    onChange={(v) => setDewForm({ ...dewForm, medicineName: v })}
                  />
                  <Field
                    label={bn ? 'তারিখ' : 'Date'}
                    type="date"
                    value={dewForm.date}
                    onChange={(v) => setDewForm({ ...dewForm, date: v })}
                  />
                  <Field
                    label={bn ? 'পরবর্তী তারিখ' : 'Next Due'}
                    type="date"
                    value={dewForm.nextDueDate}
                    onChange={(v) => setDewForm({ ...dewForm, nextDueDate: v })}
                  />
                  <Field
                    label={bn ? 'খরচ (৳)' : 'Cost (৳)'}
                    type="number"
                    value={dewForm.cost}
                    onChange={(v) => setDewForm({ ...dewForm, cost: v })}
                  />
                  <div className="sm:col-span-2 flex items-end justify-end">
                    <button
                      type="button"
                      onClick={() => {
                        if (!dewForm.medicineName.trim()) return;
                        callbacks.onSaveDeworming({
                          id: makeId('DWR'),
                          farmId: animal.farmId,
                          animalId: animal.id,
                          medicineName: dewForm.medicineName.trim(),
                          date: dewForm.date,
                          nextDueDate: dewForm.nextDueDate,
                          cost: Number(dewForm.cost) || 0,
                          notes: dewForm.notes,
                        });
                        setShowAddForm(false);
                      }}
                      className="px-4 py-2 rounded-xl font-semibold cursor-pointer"
                      style={{ backgroundColor: 'var(--m3-primary)', color: 'var(--m3-on-primary)' }}
                    >
                      {bn ? 'সংরক্ষণ' : 'Save Deworming'}
                    </button>
                  </div>
                </div>
              )}
              {dewormRows.map((d) => (
                <div
                  key={d.id}
                  className="rounded-xl border p-3 flex justify-between items-center"
                  style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}
                >
                  <div>
                    <div className="font-bold">{d.medicineName}</div>
                    <div style={{ color: 'var(--m3-on-surface-variant)' }}>
                      {d.date} · {bn ? 'পরবর্তী:' : 'Next:'} {d.nextDueDate} · {formatBDT(d.cost)}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => callbacks.onDeleteDeworming(d)}
                    className="p-1.5 cursor-pointer"
                    style={{ color: 'var(--m3-error)' }}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
              {healthRows
                .filter((h) => h.medicineName)
                .map((h) => (
                  <div
                    key={h.id}
                    className="rounded-xl border p-3 flex items-center justify-between gap-2"
                    style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}
                  >
                    <div>
                      <div className="font-bold">
                        {h.medicineName} — {h.dose || '-'} ({h.schedule || '-'})
                      </div>
                      <div style={{ color: 'var(--m3-on-surface-variant)' }}>
                        {h.startDate} · {h.diseaseName} ({h.durationDays}d)
                      </div>
                    </div>
                    {h.medicinePhoto && (
                      <img src={h.medicinePhoto} alt={h.medicineName} className="w-12 h-12 rounded-lg object-cover border" />
                    )}
                  </div>
                ))}
              {dewormRows.length === 0 && healthRows.filter((h) => h.medicineName).length === 0 && (
                <EmptyBox text={bn ? 'কোনো ওষুধ বা কৃমিনাশক রেকর্ড নেই।' : 'No medicine logs yet.'} />
              )}
            </div>
          )}

          {/* ============================================================== */}
          {/* TAB 13: MEDIA (Photos & Videos) */}
          {/* ============================================================== */}
          {activeTab === 'media' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="font-bold text-sm">
                  {bn ? `ছবি ও ভিডিও (${animal.media.length})` : `Photos & Videos (${animal.media.length})`}
                </div>
                <button
                  type="button"
                  onClick={() => mediaInputRef.current?.click()}
                  className="px-3.5 py-2 rounded-xl font-semibold inline-flex items-center gap-1 cursor-pointer"
                  style={{ backgroundColor: 'var(--m3-primary)', color: 'var(--m3-on-primary)' }}
                >
                  <Plus className="w-4 h-4" />
                  {bn ? 'ছবি/ভিডিও যোগ' : 'Add Media'}
                </button>
                <input
                  ref={mediaInputRef}
                  type="file"
                  accept="image/*,video/*"
                  className="hidden"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    if (f.type.startsWith('video/')) {
                      if (f.size <= 4_000_000) {
                        const r = new FileReader();
                        r.onload = () => {
                          callbacks.onAddAnimalMedia(animal.id, {
                            id: makeId('VID'),
                            type: 'video',
                            dataUrl: String(r.result),
                            caption: f.name,
                            addedAt: todayDhaka(),
                          });
                        };
                        r.readAsDataURL(f);
                      }
                    } else {
                      const dataUrl = await compressAnimalImage(f);
                      callbacks.onAddAnimalMedia(animal.id, {
                        id: makeId('IMG'),
                        type: 'image',
                        dataUrl,
                        caption: f.name,
                        addedAt: todayDhaka(),
                      });
                    }
                    e.target.value = '';
                  }}
                />
              </div>
              {animal.media.length === 0 ? (
                <EmptyBox text={bn ? 'এখনো কোনো ছবি বা ভিডিও যোগ করা হয়নি।' : 'No media added yet.'} />
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {animal.media.map((m) => (
                    <div
                      key={m.id}
                      className="rounded-2xl border p-2 space-y-1.5 relative"
                      style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}
                    >
                      {m.type === 'image' ? (
                        <img
                          src={m.dataUrl}
                          alt={m.caption || animal.name}
                          className="w-full h-36 rounded-xl object-cover"
                        />
                      ) : (
                        <video src={m.dataUrl} controls className="w-full h-36 rounded-xl" />
                      )}
                      <div className="flex items-center justify-between gap-1 text-[11px]">
                        <span className="truncate">{m.addedAt}</span>
                        <button
                          type="button"
                          onClick={() => callbacks.onDeleteAnimalMedia(animal.id, m.id)}
                          className="p-1 cursor-pointer"
                          style={{ color: 'var(--m3-error)' }}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* ============================================================== */}
          {/* TAB 14: DOCUMENTS */}
          {/* ============================================================== */}
          {activeTab === 'documents' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="font-bold text-sm">
                  {bn ? `রিপোর্ট ও ডকুমেন্ট (${docRows.length})` : `Documents & Reports (${docRows.length})`}
                </div>
                <button
                  type="button"
                  onClick={() => setShowAddForm((s) => !s)}
                  className="px-3.5 py-2 rounded-xl font-semibold inline-flex items-center gap-1 cursor-pointer"
                  style={{ backgroundColor: 'var(--m3-primary)', color: 'var(--m3-on-primary)' }}
                >
                  <Plus className="w-4 h-4" />
                  {bn ? 'ডকুমেন্ট যোগ' : 'Add Document'}
                </button>
              </div>
              {showAddForm && (
                <div
                  className="rounded-2xl border p-4 grid grid-cols-1 sm:grid-cols-2 gap-2.5"
                  style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}
                >
                  <Field
                    label={bn ? 'ডকুমেন্ট শিরোনাম *' : 'Title *'}
                    value={docForm.title}
                    onChange={(v) => setDocForm({ ...docForm, title: v })}
                  />
                  <label className="block space-y-1">
                    <span style={{ color: 'var(--m3-on-surface-variant)' }}>
                      {bn ? 'ধরন' : 'Type'}
                    </span>
                    <select
                      value={docForm.docType}
                      onChange={(e) =>
                        setDocForm({ ...docForm, docType: e.target.value as AnimalDocument['docType'] })
                      }
                      className="w-full rounded-xl border px-3 py-2"
                      style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
                    >
                      <option value="vet_report">{bn ? 'ভেট রিপোর্ট' : 'Vet Report'}</option>
                      <option value="lab_test">{bn ? 'ল্যাব পরীক্ষা' : 'Lab Test'}</option>
                      <option value="purchase_receipt">{bn ? 'ক্রয় রসিদ' : 'Purchase Receipt'}</option>
                      <option value="certificate">{bn ? 'স্বাস্থ্য সনদ' : 'Certificate'}</option>
                      <option value="other">{bn ? 'অন্যান্য' : 'Other'}</option>
                    </select>
                  </label>
                  <Field
                    label={bn ? 'তারিখ' : 'Date'}
                    type="date"
                    value={docForm.date}
                    onChange={(v) => setDocForm({ ...docForm, date: v })}
                  />
                  <Field
                    label={bn ? 'নোট' : 'Notes'}
                    value={docForm.notes}
                    onChange={(v) => setDocForm({ ...docForm, notes: v })}
                  />
                  <div>
                    <button
                      type="button"
                      onClick={() => docFileRef.current?.click()}
                      className="px-3 py-2 rounded-xl border cursor-pointer"
                      style={{ borderColor: 'var(--m3-outline)', color: 'var(--m3-primary)' }}
                    >
                      {docForm.fileName || (bn ? '+ ফাইল/ছবি সংযুক্ত (ঐচ্ছিক)' : '+ Attach File')}
                    </button>
                    <input
                      ref={docFileRef}
                      type="file"
                      accept="image/*,application/pdf"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (!f) return;
                        const r = new FileReader();
                        r.onload = () =>
                          setDocForm((p) => ({
                            ...p,
                            fileDataUrl: String(r.result),
                            fileName: f.name,
                          }));
                        r.readAsDataURL(f);
                        e.target.value = '';
                      }}
                    />
                  </div>
                  <div className="flex justify-end items-end">
                    <button
                      type="button"
                      onClick={() => {
                        if (!docForm.title.trim()) return;
                        callbacks.onSaveDocument({
                          id: makeId('DOC'),
                          farmId: animal.farmId,
                          animalId: animal.id,
                          title: docForm.title.trim(),
                          docType: docForm.docType,
                          date: docForm.date,
                          notes: docForm.notes,
                          fileDataUrl: docForm.fileDataUrl || undefined,
                          fileName: docForm.fileName || undefined,
                        });
                        setShowAddForm(false);
                      }}
                      className="px-4 py-2 rounded-xl font-semibold cursor-pointer"
                      style={{ backgroundColor: 'var(--m3-primary)', color: 'var(--m3-on-primary)' }}
                    >
                      {bn ? 'সংরক্ষণ' : 'Save Doc'}
                    </button>
                  </div>
                </div>
              )}
              {docRows.length === 0 ? (
                <EmptyBox text={bn ? 'কোনো ডকুমেন্ট সংরক্ষিত নেই।' : 'No documents uploaded.'} />
              ) : (
                docRows.map((d) => (
                  <div
                    key={d.id}
                    className="rounded-xl border p-3 flex justify-between items-center gap-2"
                    style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}
                  >
                    <div>
                      <div className="font-bold">{d.title}</div>
                      <div style={{ color: 'var(--m3-on-surface-variant)' }}>
                        {d.docType} · {d.date} {d.notes ? `· ${d.notes}` : ''}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      {d.fileDataUrl && (
                        <a
                          href={d.fileDataUrl}
                          download={d.fileName || `${d.title}.bin`}
                          className="px-2.5 py-1 rounded-lg border"
                          style={{ borderColor: 'var(--m3-outline)', color: 'var(--m3-primary)' }}
                        >
                          {bn ? 'ডাউনলোড' : 'Download'}
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={() => callbacks.onDeleteDocument(d)}
                        className="p-1.5 cursor-pointer"
                        style={{ color: 'var(--m3-error)' }}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {/* ============================================================== */}
          {/* TAB 15: REMINDERS */}
          {/* ============================================================== */}
          {activeTab === 'reminders' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="font-bold text-sm">
                  {bn ? `রিমাইন্ডার (${reminderRows.length})` : `Animal Reminders (${reminderRows.length})`}
                </div>
                <button
                  type="button"
                  onClick={() => setShowAddForm((s) => !s)}
                  className="px-3.5 py-2 rounded-xl font-semibold inline-flex items-center gap-1 cursor-pointer"
                  style={{ backgroundColor: 'var(--m3-primary)', color: 'var(--m3-on-primary)' }}
                >
                  <Plus className="w-4 h-4" />
                  {bn ? 'রিমাইন্ডার যোগ' : 'Add Reminder'}
                </button>
              </div>
              {showAddForm && (
                <div
                  className="rounded-2xl border p-4 grid grid-cols-1 sm:grid-cols-3 gap-2.5"
                  style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}
                >
                  <Field
                    label={bn ? 'শিরোনাম *' : 'Title *'}
                    value={remForm.title}
                    onChange={(v) => setRemForm({ ...remForm, title: v })}
                  />
                  <Field
                    label={bn ? 'তারিখ' : 'Due Date'}
                    type="date"
                    value={remForm.dueDate}
                    onChange={(v) => setRemForm({ ...remForm, dueDate: v })}
                  />
                  <Field
                    label={bn ? 'নোট' : 'Notes'}
                    value={remForm.notes}
                    onChange={(v) => setRemForm({ ...remForm, notes: v })}
                  />
                  <div className="sm:col-span-3 flex justify-end">
                    <button
                      type="button"
                      onClick={() => {
                        if (!remForm.title.trim()) return;
                        callbacks.onSaveReminder({
                          id: makeId('REM'),
                          farmId: animal.farmId,
                          animalId: animal.id,
                          title: `${remForm.title.trim()} (${animal.id})`,
                          dueDate: remForm.dueDate,
                          category: remForm.category,
                          notes: remForm.notes,
                          done: false,
                        });
                        setShowAddForm(false);
                      }}
                      className="px-4 py-2 rounded-xl font-semibold cursor-pointer"
                      style={{ backgroundColor: 'var(--m3-primary)', color: 'var(--m3-on-primary)' }}
                    >
                      {bn ? 'রিমাইন্ডার সেভ' : 'Save Reminder'}
                    </button>
                  </div>
                </div>
              )}
              {reminderRows.length === 0 ? (
                <EmptyBox text={bn ? 'এই পশুর জন্য আলাদা রিমাইন্ডার নেই।' : 'No animal reminders set.'} />
              ) : (
                reminderRows.map((r) => (
                  <div
                    key={r.id}
                    className="rounded-xl border p-3 flex justify-between items-center gap-2"
                    style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}
                  >
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={r.done}
                        onChange={() => callbacks.onToggleReminder(r.id)}
                        className="accent-[#075E45] w-4 h-4"
                      />
                      <div className={r.done ? 'line-through opacity-60' : ''}>
                        <div className="font-bold">{r.title}</div>
                        <div style={{ color: 'var(--m3-on-surface-variant)' }}>
                          <Calendar className="w-3 h-3 inline mr-1" />
                          {r.dueDate} {r.notes ? `· ${r.notes}` : ''}
                        </div>
                      </div>
                    </label>
                    <button
                      type="button"
                      onClick={() => callbacks.onDeleteReminder(r)}
                      className="p-1.5 cursor-pointer"
                      style={{ color: 'var(--m3-error)' }}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))
              )}
            </div>
          )}

          {/* ============================================================== */}
          {/* TAB 16: LIFETIME HISTORY TIMELINE */}
          {/* ============================================================== */}
          {activeTab === 'history' && (
            <div className="space-y-2 tabular-nums">
              <div className="font-bold text-sm">
                {bn
                  ? `সম্পূর্ণ জীবনকালীন টাইমলাইন (${timelineEvents.length})`
                  : `Lifetime Activity Timeline (${timelineEvents.length})`}
              </div>
              {timelineEvents.map((ev) => (
                <div
                  key={ev.id}
                  className="rounded-xl border p-3 flex items-start justify-between gap-2"
                  style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}
                >
                  <div>
                    <div className="font-bold">{ev.title}</div>
                    {ev.detail && (
                      <div style={{ color: 'var(--m3-on-surface-variant)' }}>
                        {ev.detail}
                      </div>
                    )}
                  </div>
                  <span
                    className="text-[11px] shrink-0"
                    style={{ color: 'var(--m3-on-surface-variant)' }}
                  >
                    {ev.date}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Enlarged Permanent QR & Barcode Modal */}
        {qrModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
            <div
              className="w-full max-w-sm rounded-3xl border p-6 space-y-4 text-center shadow-xl max-h-[90dvh] overflow-y-auto scroll-touch"
              style={{
                backgroundColor: 'var(--m3-surface)',
                borderColor: 'var(--m3-outline)',
              }}
            >
              <div className="flex items-center justify-center gap-2 font-bold text-base">
                <QrCode className="w-5 h-5" style={{ color: 'var(--m3-primary)' }} />
                <span>{animal.name}</span>
              </div>
              <div className="font-mono text-xs">{animal.id}</div>
              <div className="flex justify-center">
                <QrCodeImage value={animal.id} size={180} />
              </div>
              <div className="flex justify-center">
                <BarcodeSvg value={animal.id} />
              </div>
              <div className="flex items-center justify-center gap-1 text-[11px]" style={{ color: 'var(--m3-success)' }}>
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>{bn ? 'স্থায়ী ও অপরিবর্তনযোগ্য ID' : 'Permanent Immutable Identity'}</span>
              </div>
              <button
                type="button"
                onClick={() => setQrModalOpen(false)}
                className="w-full py-2.5 rounded-xl font-semibold cursor-pointer"
                style={{ backgroundColor: 'var(--m3-primary)', color: 'var(--m3-on-primary)' }}
              >
                {bn ? 'বন্ধ করুন' : 'Close'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function Field({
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
        className="w-full rounded-xl border px-3 py-2 text-xs outline-none"
        style={{
          backgroundColor: 'var(--m3-background)',
          borderColor: 'var(--m3-outline)',
        }}
      />
    </label>
  );
}

function StatBox({ label, value }: { label: string; value: string }) {
  return (
    <div
      className="rounded-xl border p-2.5"
      style={{
        backgroundColor: 'var(--m3-surface)',
        borderColor: 'var(--m3-outline)',
      }}
    >
      <div className="text-[11px]" style={{ color: 'var(--m3-on-surface-variant)' }}>
        {label}
      </div>
      <div className="font-bold text-sm mt-0.5">{value}</div>
    </div>
  );
}

function EmptyBox({ text }: { text: string }) {
  return (
    <div
      className="rounded-2xl border p-6 text-center"
      style={{
        backgroundColor: 'var(--m3-surface)',
        borderColor: 'var(--m3-outline)',
        color: 'var(--m3-on-surface-variant)',
      }}
    >
      {text}
    </div>
  );
}
