import { useMemo, useState } from 'react';
import {
  AlertOctagon,
  ArrowRightLeft,
  Building2,
  Droplets,
  Leaf,
  PhoneCall,
  Plus,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Wrench,
} from 'lucide-react';
import {
  calcAssetDepreciation,
  calcWaterDailyRequirement,
  daysBetween,
  formatBDT,
  formatDateLocalized,
  todayDhaka,
} from '../data/farmCalculators';
import { makeId } from '../data/farmStore';
import type {
  EmergencyContact,
  EmergencyIncident,
  EquipmentAsset,
  EvacuationChecklistItem,
  FarmStateSnapshot,
  ManureRecord,
  PenRecord,
  PenTransferLog,
  QuarantineCase,
  ShedRecord,
  WaterLog,
  WaterTankConfig,
} from '../data/farmTypes';

interface FarmOperationsViewProps {
  state: FarmStateSnapshot;
  onSaveShed?: (shed: ShedRecord) => void;
  onDeleteShed?: (shed: ShedRecord) => void;
  onSavePen?: (pen: PenRecord) => void;
  onDeletePen?: (pen: PenRecord) => void;
  onSavePenTransfer?: (transfer: PenTransferLog) => void;
  onSaveQuarantine?: (q: QuarantineCase) => void;
  onClearQuarantine?: (caseId: string, vetName: string, note: string) => void;
  onSaveWaterTank?: (tank: WaterTankConfig) => void;
  onDeleteWaterTank?: (tank: WaterTankConfig) => void;
  onSaveWaterLog?: (log: WaterLog) => void;
  onDeleteWaterLog?: (log: WaterLog) => void;
  onSaveManure?: (rec: ManureRecord) => void;
  onDeleteManure?: (rec: ManureRecord) => void;
  onSaveAsset?: (asset: EquipmentAsset) => void;
  onDeleteAsset?: (asset: EquipmentAsset) => void;
  onSaveIncident?: (inc: EmergencyIncident) => void;
  onDeleteIncident?: (inc: EmergencyIncident) => void;
  onSaveContact?: (c: EmergencyContact) => void;
  onDeleteContact?: (c: EmergencyContact) => void;
  onToggleChecklist?: (id: string) => void;
  onSaveChecklistItem?: (item: EvacuationChecklistItem) => void;
}

export function FarmOperationsView({
  state,
  onSaveShed,
  onDeleteShed,
  onSavePen,
  onDeletePen,
  onSavePenTransfer,
  onSaveQuarantine,
  onClearQuarantine,
  onSaveWaterTank,
  onDeleteWaterTank,
  onSaveWaterLog,
  onDeleteWaterLog,
  onSaveManure,
  onDeleteManure,
  onSaveAsset,
  onDeleteAsset,
  onSaveIncident,
  onDeleteIncident,
  onSaveContact,
  onDeleteContact,
  onToggleChecklist,
  onSaveChecklistItem,
}: FarmOperationsViewProps) {
  const bn = state.language === 'bn';
  const farmId = state.activeFarmId;
  const activeAnimals = state.animals.filter(
    (a) => a.farmId === farmId && !a.archived && a.status !== 'sold' && a.status !== 'deceased',
  );

  const sheds = (state.sheds || []).filter((s) => s.farmId === farmId);
  const pens = (state.pens || []).filter((p) => p.farmId === farmId);
  const transfers = (state.penTransfers || []).filter((t) => t.farmId === farmId);
  const quarantines = (state.quarantineCases || []).filter((q) => q.farmId === farmId);
  const waterTanks = (state.waterConfigs || []).filter((w) => w.farmId === farmId);
  const waterLogs = (state.waterLogs || []).filter((w) => w.farmId === farmId);
  const manures = (state.manureRecords || []).filter((m) => m.farmId === farmId);
  const assets = (state.assets || []).filter((a) => a.farmId === farmId);
  const incidents = (state.emergencyIncidents || []).filter((i) => i.farmId === farmId);
  const contacts = (state.emergencyContacts || []).filter((c) => c.farmId === farmId);
  const checklist = (state.evacuationChecklist || []).filter((e) => e.farmId === farmId);

  const [tab, setTab] = useState<'sheds' | 'quarantine' | 'water' | 'manure' | 'assets' | 'emergency'>('sheds');
  const [notice, setNotice] = useState('');

  // Shed & Pen Forms
  const [shedForm, setShedForm] = useState<ShedRecord>({
    id: makeId('SHD'),
    farmId,
    name: '',
    speciesFocus: 'Goat / ছাগল',
    totalSqFt: 400,
    capacityAnimals: 25,
    ventilationNote: '',
    notes: '',
  });
  const [penForm, setPenForm] = useState<PenRecord>({
    id: makeId('PEN'),
    farmId,
    shedId: '',
    name: '',
    purpose: 'general',
    capacity: 8,
    notes: '',
  });
  const [transferForm, setTransferForm] = useState({
    animalId: '',
    toLocation: '',
    reason: '',
  });

  // Quarantine Forms + Vet Clearance Modal
  const [qForm, setQForm] = useState<QuarantineCase>({
    id: makeId('QRN'),
    farmId,
    animalId: '',
    entryDate: todayDhaka(),
    expectedMinDays: 14,
    reason: '',
    penLocation: 'কোয়ারেন্টাইন পেন',
    vetCleared: false,
    vetExamNote: '',
    status: 'active',
  });
  const [clearingCase, setClearingCase] = useState<QuarantineCase | null>(null);
  const [vetClearName, setVetClearName] = useState('');
  const [vetClearNote, setVetClearNote] = useState('');

  // Water Forms
  const dailyWaterReq = useMemo(
    () => calcWaterDailyRequirement(activeAnimals, state.speciesCatalog),
    [activeAnimals, state.speciesCatalog],
  );
  const [tankForm, setTankForm] = useState<WaterTankConfig>({
    id: makeId('WTK'),
    farmId,
    tankName: '',
    capacityLiters: 2000,
    currentLevelLiters: 1500,
    sourceType: 'tube_well',
    lastSanitizedDate: todayDhaka(),
  });
  const [wLogForm, setWLogForm] = useState<WaterLog>({
    id: makeId('WLG'),
    farmId,
    date: todayDhaka(),
    consumedLiters: Math.round(dailyWaterReq.totalLitersPerDay),
    phLevel: 7.1,
    tdsPpm: 220,
    qualityStatus: 'good',
    treatmentCost: 0,
    notes: '',
  });

  // Manure Form
  const [manureForm, setManureForm] = useState<ManureRecord>({
    id: makeId('MNR'),
    farmId,
    date: todayDhaka(),
    kind: 'raw_dung',
    quantityKg: 0,
    soldKg: 0,
    revenue: 0,
    cost: 0,
    buyerName: '',
    notes: '',
  });

  // Asset Form
  const [assetForm, setAssetForm] = useState<EquipmentAsset>({
    id: makeId('AST'),
    farmId,
    name: '',
    category: 'machinery',
    purchaseDate: todayDhaka(),
    purchaseCost: 0,
    usefulLifeYears: 5,
    salvageValue: 0,
    warrantyUntil: '',
    lastServiceDate: '',
    nextServiceDate: '',
    condition: 'good',
    notes: '',
  });

  // Emergency Forms
  const [incForm, setIncForm] = useState<EmergencyIncident>({
    id: makeId('EMG'),
    farmId,
    date: todayDhaka(),
    kind: 'heatwave',
    severity: 'medium',
    title: '',
    affectedAnimalIds: [],
    actionTaken: '',
    estimatedLoss: 0,
    resolved: false,
  });
  const [contactForm, setContactForm] = useState<EmergencyContact>({
    id: makeId('ECT'),
    farmId,
    name: '',
    role: 'পশুচিকিৎসক / Vet',
    phone: '',
    location: '',
  });
  const [checkTitle, setCheckTitle] = useState('');

  const manureTotals = useMemo(() => {
    return manures.reduce(
      (acc, m) => ({
        producedKg: acc.producedKg + m.quantityKg,
        soldKg: acc.soldKg + m.soldKg,
        revenue: acc.revenue + m.revenue,
        cost: acc.cost + m.cost,
      }),
      { producedKg: 0, soldKg: 0, revenue: 0, cost: 0 },
    );
  }, [manures]);

  const assetTotals = useMemo(() => {
    return assets.reduce(
      (acc, a) => {
        const dep = calcAssetDepreciation(a.purchaseCost, a.purchaseDate, a.usefulLifeYears, a.salvageValue);
        return {
          cost: acc.cost + a.purchaseCost,
          bookValue: acc.bookValue + dep.currentBookValue,
          annualDep: acc.annualDep + dep.annualDepreciation,
        };
      },
      { cost: 0, bookValue: 0, annualDep: 0 },
    );
  }, [assets]);

  return (
    <div className="space-y-4 text-xs tabular-nums">
      <div>
        <h2 className="text-lg font-bold">
          {bn ? 'শেড, কোয়ারেন্টাইন, পানি, সার, সম্পদ ও জরুরি ব্যবস্থাপনা' : 'Sheds, Quarantine, Water, Manure, Assets & Emergency'}
        </h2>
        <div className="text-[11px]" style={{ color: 'var(--m3-on-surface-variant)' }}>
          {bn
            ? 'খামারের অবকাঠামো, পশু স্থানান্তর, ভেট-নিশ্চিত কোয়ারেন্টাইন মুক্তি, দৈনিক পানির চাহিদা, জৈব সার আয় ও যন্ত্রপাতির অবচয়।'
            : 'Infrastructure, pen transfers, vet-cleared quarantine, water balance, manure revenue & asset depreciation.'}
        </div>
      </div>

      {notice && (
        <div
          className="rounded-xl border px-3 py-2 font-medium flex justify-between items-center"
          style={{
            backgroundColor: 'var(--m3-primary-container)',
            borderColor: 'var(--m3-primary)',
            color: 'var(--m3-on-primary-container)',
          }}
        >
          <span>{notice}</span>
          <button type="button" onClick={() => setNotice('')} className="font-bold cursor-pointer">
            ×
          </button>
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-1.5 border-b pb-2" style={{ borderColor: 'var(--m3-outline)' }}>
        {(
          [
            { id: 'sheds', bn: `শেড ও পেন (${sheds.length}/${pens.length})`, en: `Sheds & Pens`, icon: Building2 },
            { id: 'quarantine', bn: `কোয়ারেন্টাইন (${quarantines.filter((q) => q.status === 'active').length})`, en: `Quarantine`, icon: ShieldAlert },
            { id: 'water', bn: 'পানি ব্যবস্থাপনা', en: 'Water', icon: Droplets },
            { id: 'manure', bn: 'গোবর ও জৈব সার', en: 'Manure & Compost', icon: Leaf },
            { id: 'assets', bn: `যন্ত্রপাতি ও সম্পদ (${assets.length})`, en: `Assets`, icon: Wrench },
            { id: 'emergency', bn: `জরুরি ও দুর্যোগ (${incidents.filter((i) => !i.resolved).length})`, en: `Emergency`, icon: AlertOctagon },
          ] as const
        ).map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className="px-3 py-1.5 rounded-xl font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              style={{
                backgroundColor: active ? 'var(--m3-primary)' : 'var(--m3-surface)',
                color: active ? 'var(--m3-on-primary)' : 'var(--m3-on-surface)',
                border: `1px solid ${active ? 'var(--m3-primary)' : 'var(--m3-outline)'}`,
              }}
            >
              <Icon className="w-3.5 h-3.5" />
              {bn ? t.bn : t.en}
            </button>
          );
        })}
      </div>

      {/* 1. SHEDS & PENS */}
      {tab === 'sheds' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div
              className="rounded-2xl border p-4 space-y-2.5"
              style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}
            >
              <div className="font-semibold text-sm">{bn ? 'নতুন শেড / ঘর যোগ করুন' : 'Add Shed'}</div>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={shedForm.name}
                  onChange={(e) => setShedForm({ ...shedForm, name: e.target.value })}
                  placeholder={bn ? 'শেডের নাম * (যেমন: ছাগল শেড-১)' : 'Shed Name *'}
                  className="rounded-xl border px-2.5 py-2 col-span-2"
                  style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
                />
                <input
                  type="text"
                  value={shedForm.speciesFocus}
                  onChange={(e) => setShedForm({ ...shedForm, speciesFocus: e.target.value })}
                  placeholder={bn ? 'প্রজাতি' : 'Species Focus'}
                  className="rounded-xl border px-2.5 py-2"
                  style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
                />
                <input
                  type="number"
                  value={shedForm.capacityAnimals}
                  onChange={(e) => setShedForm({ ...shedForm, capacityAnimals: Number(e.target.value) || 0 })}
                  placeholder={bn ? 'ধারণক্ষমতা (পশু)' : 'Capacity'}
                  className="rounded-xl border px-2.5 py-2"
                  style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
                />
                <input
                  type="number"
                  value={shedForm.totalSqFt}
                  onChange={(e) => setShedForm({ ...shedForm, totalSqFt: Number(e.target.value) || 0 })}
                  placeholder={bn ? 'আয়তন (বর্গফুট)' : 'Area (SqFt)'}
                  className="rounded-xl border px-2.5 py-2"
                  style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!shedForm.name.trim() || !onSaveShed) return;
                    onSaveShed({ ...shedForm, id: makeId('SHD'), farmId });
                    setShedForm({ ...shedForm, id: makeId('SHD'), name: '' });
                    setNotice(bn ? 'শেড সংরক্ষিত হয়েছে।' : 'Shed saved.');
                  }}
                  className="px-3 py-2 rounded-xl font-semibold cursor-pointer"
                  style={{ backgroundColor: 'var(--m3-primary)', color: 'var(--m3-on-primary)' }}
                >
                  {bn ? '+ শেড যোগ' : '+ Add Shed'}
                </button>
              </div>
            </div>

            <div
              className="rounded-2xl border p-4 space-y-2.5"
              style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}
            >
              <div className="font-semibold text-sm">{bn ? 'পেন / কক্ষ যোগ করুন' : 'Add Pen / Room'}</div>
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={penForm.shedId}
                  onChange={(e) => setPenForm({ ...penForm, shedId: e.target.value })}
                  className="rounded-xl border px-2.5 py-2"
                  style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
                >
                  <option value="">{bn ? 'শেড নির্বাচন' : 'Select Shed'}</option>
                  {sheds.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
                <select
                  value={penForm.purpose}
                  onChange={(e) => setPenForm({ ...penForm, purpose: e.target.value as PenRecord['purpose'] })}
                  className="rounded-xl border px-2.5 py-2"
                  style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
                >
                  <option value="general">{bn ? 'সাধারণ পেন' : 'General Pen'}</option>
                  <option value="sick">{bn ? 'অসুস্থ পেন' : 'Sick Pen'}</option>
                  <option value="quarantine">{bn ? 'কোয়ারেন্টাইন পেন' : 'Quarantine Pen'}</option>
                  <option value="pregnancy">{bn ? 'গর্ভবতী পেন' : 'Pregnancy Pen'}</option>
                  <option value="kid">{bn ? 'বাচ্চা পেন' : 'Kid / Calf Pen'}</option>
                  <option value="fattening">{bn ? 'মোটাতাজাকরণ পেন' : 'Fattening Pen'}</option>
                </select>
                <input
                  type="text"
                  value={penForm.name}
                  onChange={(e) => setPenForm({ ...penForm, name: e.target.value })}
                  placeholder={bn ? 'পেনের নাম *' : 'Pen Name *'}
                  className="rounded-xl border px-2.5 py-2"
                  style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
                />
                <input
                  type="number"
                  value={penForm.capacity}
                  onChange={(e) => setPenForm({ ...penForm, capacity: Number(e.target.value) || 0 })}
                  placeholder={bn ? 'ধারণক্ষমতা' : 'Capacity'}
                  className="rounded-xl border px-2.5 py-2"
                  style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!penForm.name.trim() || !onSavePen) return;
                    onSavePen({ ...penForm, id: makeId('PEN'), farmId });
                    setPenForm({ ...penForm, id: makeId('PEN'), name: '' });
                    setNotice(bn ? 'পেন সংরক্ষিত হয়েছে।' : 'Pen saved.');
                  }}
                  className="col-span-2 px-3 py-2 rounded-xl font-semibold cursor-pointer"
                  style={{ backgroundColor: 'var(--m3-primary)', color: 'var(--m3-on-primary)' }}
                >
                  {bn ? '+ পেন যোগ করুন' : '+ Add Pen'}
                </button>
              </div>
            </div>
          </div>

          {/* Animal Pen Transfer */}
          <div
            className="rounded-2xl border p-4 space-y-2.5"
            style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}
          >
            <div className="font-semibold text-sm inline-flex items-center gap-1.5">
              <ArrowRightLeft className="w-4 h-4" />
              {bn ? 'পশু পেন/শেড স্থানান্তর' : 'Transfer Animal Between Pens'}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
              <select
                value={transferForm.animalId}
                onChange={(e) => setTransferForm({ ...transferForm, animalId: e.target.value })}
                className="rounded-xl border px-2.5 py-2"
                style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
              >
                <option value="">{bn ? 'পশু নির্বাচন *' : 'Select Animal *'}</option>
                {activeAnimals.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name} ({a.id}) — {a.location || '-'}
                  </option>
                ))}
              </select>
              <input
                type="text"
                value={transferForm.toLocation}
                onChange={(e) => setTransferForm({ ...transferForm, toLocation: e.target.value })}
                placeholder={bn ? 'নতুন শেড/পেনের নাম *' : 'Destination Pen/Shed *'}
                list="pen-locations-list"
                className="rounded-xl border px-2.5 py-2"
                style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
              />
              <datalist id="pen-locations-list">
                {pens.map((p) => (
                  <option key={p.id} value={p.name} />
                ))}
                {sheds.map((s) => (
                  <option key={s.id} value={s.name} />
                ))}
              </datalist>
              <input
                type="text"
                value={transferForm.reason}
                onChange={(e) => setTransferForm({ ...transferForm, reason: e.target.value })}
                placeholder={bn ? 'কারণ (যেমন: গর্ভবতী/অসুস্থ)' : 'Reason'}
                className="rounded-xl border px-2.5 py-2"
                style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
              />
              <button
                type="button"
                onClick={() => {
                  const animal = activeAnimals.find((a) => a.id === transferForm.animalId);
                  if (!animal || !transferForm.toLocation.trim() || !onSavePenTransfer) return;
                  onSavePenTransfer({
                    id: makeId('PTR'),
                    farmId,
                    animalId: animal.id,
                    fromLocation: animal.location || '-',
                    toLocation: transferForm.toLocation.trim(),
                    date: todayDhaka(),
                    reason: transferForm.reason,
                  });
                  setTransferForm({ animalId: '', toLocation: '', reason: '' });
                  setNotice(bn ? 'পশু নতুন পেনে স্থানান্তর হয়েছে।' : 'Animal transferred to new pen.');
                }}
                className="px-4 py-2 rounded-xl font-semibold cursor-pointer"
                style={{ backgroundColor: 'var(--m3-primary)', color: 'var(--m3-on-primary)' }}
              >
                {bn ? 'স্থানান্তর করুন' : 'Transfer'}
              </button>
            </div>
          </div>

          {/* Sheds & Pens Overview */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {sheds.map((s) => {
              const shedPens = pens.filter((p) => p.shedId === s.id);
              const occ = activeAnimals.filter(
                (a) =>
                  a.location.toLowerCase().includes(s.name.toLowerCase()) ||
                  shedPens.some((p) => a.location.toLowerCase().includes(p.name.toLowerCase())),
              ).length;
              return (
                <div
                  key={s.id}
                  className="rounded-2xl border p-3.5 space-y-1.5"
                  style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}
                >
                  <div className="flex justify-between items-center">
                    <div className="font-bold text-sm">{s.name}</div>
                    {onDeleteShed && (
                      <button type="button" onClick={() => onDeleteShed(s)} className="cursor-pointer" style={{ color: 'var(--m3-error)' }}>
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                  <div className="text-[11px]" style={{ color: 'var(--m3-on-surface-variant)' }}>
                    {s.speciesFocus} · {s.totalSqFt} sq ft · {bn ? 'ধারণক্ষমতা:' : 'Cap:'} {s.capacityAnimals} ·{' '}
                    <b>{bn ? 'আছে:' : 'Occupied:'} {occ}</b> · {bn ? 'খালি:' : 'Free:'} {Math.max(0, s.capacityAnimals - occ)}
                  </div>
                </div>
              );
            })}
            {pens.map((p) => {
              const occ = activeAnimals.filter((a) => a.location.toLowerCase() === p.name.toLowerCase()).length;
              return (
                <div
                  key={p.id}
                  className="rounded-2xl border p-3.5 space-y-1"
                  style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}
                >
                  <div className="flex justify-between items-center">
                    <div className="font-bold">
                      {p.name} ({p.purpose})
                    </div>
                    {onDeletePen && (
                      <button type="button" onClick={() => onDeletePen(p)} className="cursor-pointer" style={{ color: 'var(--m3-error)' }}>
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                  <div className="text-[11px]" style={{ color: 'var(--m3-on-surface-variant)' }}>
                    {bn ? 'ক্ষমতা:' : 'Cap:'} {p.capacity} · {bn ? 'আছে:' : 'Occupied:'} {occ} ·{' '}
                    {bn ? 'খালি:' : 'Free:'} {Math.max(0, p.capacity - occ)}
                  </div>
                </div>
              );
            })}
          </div>

          {transfers.length > 0 && (
            <div className="space-y-1">
              <div className="font-semibold">{bn ? 'সাম্প্রতিক স্থানান্তর লগ:' : 'Recent Pen Transfers:'}</div>
              {transfers.slice(0, 10).map((t) => (
                <div key={t.id} className="rounded-xl border p-2.5" style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}>
                  {formatDateLocalized(t.date, state.language)} · <b>{t.animalId}</b>: {t.fromLocation} → <b>{t.toLocation}</b>{' '}
                  {t.reason ? `(${t.reason})` : ''}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 2. QUARANTINE */}
      {tab === 'quarantine' && (
        <div className="space-y-4">
          <div
            className="rounded-2xl border p-4 space-y-2.5"
            style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}
          >
            <div className="font-semibold text-sm">{bn ? 'নতুন কোয়ারেন্টাইন কেস যোগ করুন' : 'Start Quarantine Case'}</div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <select
                value={qForm.animalId}
                onChange={(e) => setQForm({ ...qForm, animalId: e.target.value })}
                className="rounded-xl border px-2.5 py-2"
                style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
              >
                <option value="">{bn ? 'পশু নির্বাচন *' : 'Select Animal *'}</option>
                {activeAnimals.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name} ({a.id})
                  </option>
                ))}
              </select>
              <input
                type="date"
                value={qForm.entryDate}
                onChange={(e) => setQForm({ ...qForm, entryDate: e.target.value })}
                className="rounded-xl border px-2.5 py-2"
                style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
              />
              <input
                type="number"
                value={qForm.expectedMinDays}
                onChange={(e) => setQForm({ ...qForm, expectedMinDays: Number(e.target.value) || 14 })}
                placeholder={bn ? 'ন্যূনতম দিন (১৪-২১)' : 'Min Days'}
                className="rounded-xl border px-2.5 py-2"
                style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
              />
              <input
                type="text"
                value={qForm.penLocation}
                onChange={(e) => setQForm({ ...qForm, penLocation: e.target.value })}
                placeholder={bn ? 'আইসোলেশন পেন' : 'Isolation Pen'}
                className="rounded-xl border px-2.5 py-2"
                style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
              />
              <input
                type="text"
                value={qForm.reason}
                onChange={(e) => setQForm({ ...qForm, reason: e.target.value })}
                placeholder={bn ? 'কারণ (যেমন: নতুন ক্রয় / জ্বর) *' : 'Reason *'}
                className="rounded-xl border px-2.5 py-2"
                style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
              />
              <button
                type="button"
                onClick={() => {
                  if (!qForm.animalId || !qForm.reason.trim() || !onSaveQuarantine) return;
                  onSaveQuarantine({ ...qForm, id: makeId('QRN'), farmId });
                  setQForm({ ...qForm, id: makeId('QRN'), animalId: '', reason: '' });
                  setNotice(bn ? 'পশু কোয়ারেন্টাইনে যুক্ত হয়েছে।' : 'Quarantine case started.');
                }}
                className="px-4 py-2 rounded-xl font-semibold cursor-pointer"
                style={{ backgroundColor: 'var(--m3-primary)', color: 'var(--m3-on-primary)' }}
              >
                {bn ? 'কোয়ারেন্টাইন শুরু' : 'Add to Quarantine'}
              </button>
            </div>
          </div>

          <div className="space-y-2">
            {quarantines.length === 0 ? (
              <div
                className="rounded-2xl border p-6 text-center"
                style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)', color: 'var(--m3-on-surface-variant)' }}
              >
                {bn ? 'বর্তমানে কোনো কোয়ারেন্টাইন কেস নেই।' : 'No quarantine cases recorded.'}
              </div>
            ) : (
              quarantines.map((q) => {
                const a = activeAnimals.find((x) => x.id === q.animalId) || state.animals.find((x) => x.id === q.animalId);
                const elapsed = Math.max(0, daysBetween(q.entryDate, todayDhaka()) || 0);
                return (
                  <div
                    key={q.id}
                    className="rounded-2xl border p-3.5 flex flex-wrap justify-between items-center gap-3"
                    style={{ backgroundColor: 'var(--m3-surface)', borderColor: q.status === 'active' ? '#d97706' : 'var(--m3-outline)' }}
                  >
                    <div>
                      <div className="font-bold text-sm">
                        {a?.name || q.animalId} ({q.animalId}) ·{' '}
                        <span style={{ color: q.status === 'active' ? '#b45309' : '#075E45' }}>
                          {q.status === 'active'
                            ? bn
                              ? `কোয়ারেন্টাইন চলমান (${elapsed}/${q.expectedMinDays} দিন)`
                              : `Active (${elapsed}/${q.expectedMinDays}d)`
                            : bn
                              ? `ডাক্তার-নিশ্চিত মুক্ত (${q.clearedByVetName || 'Vet'})`
                              : `Vet Cleared (${q.clearedByVetName || 'Vet'})`}
                        </span>
                      </div>
                      <div className="text-[11px]" style={{ color: 'var(--m3-on-surface-variant)' }}>
                        {formatDateLocalized(q.entryDate, state.language)} · {q.penLocation} · {q.reason}
                        {q.vetExamNote ? ` · ${q.vetExamNote}` : ''}
                      </div>
                    </div>
                    {q.status === 'active' && onClearQuarantine && (
                      <button
                        type="button"
                        onClick={() => {
                          setClearingCase(q);
                          setVetClearName('');
                          setVetClearNote('');
                        }}
                        className="px-3 py-1.5 rounded-xl font-semibold inline-flex items-center gap-1 cursor-pointer"
                        style={{ backgroundColor: 'var(--m3-primary)', color: 'var(--m3-on-primary)' }}
                      >
                        <ShieldCheck className="w-4 h-4" />
                        {bn ? 'ভেট পরীক্ষা ও মুক্তি' : 'Vet Clearance & Release'}
                      </button>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* 3. WATER MANAGEMENT */}
      {tab === 'water' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="rounded-2xl border p-3" style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}>
              <div style={{ color: 'var(--m3-on-surface-variant)' }}>{bn ? 'মোট দৈনিক পানির চাহিদা' : 'Daily Water Need'}</div>
              <div className="font-bold text-lg mt-1" style={{ color: 'var(--m3-primary)' }}>
                {dailyWaterReq.totalLitersPerDay} L/day
              </div>
            </div>
            <div className="rounded-2xl border p-3" style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}>
              <div style={{ color: 'var(--m3-on-surface-variant)' }}>{bn ? 'গবাদিপশুর চাহিদা' : 'Livestock'}</div>
              <div className="font-bold text-lg mt-1">{dailyWaterReq.livestockLiters} L</div>
            </div>
            <div className="rounded-2xl border p-3" style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}>
              <div style={{ color: 'var(--m3-on-surface-variant)' }}>{bn ? 'হাঁস-মুরগির চাহিদা' : 'Poultry'}</div>
              <div className="font-bold text-lg mt-1">{dailyWaterReq.poultryLiters} L</div>
            </div>
            <div className="rounded-2xl border p-3" style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}>
              <div style={{ color: 'var(--m3-on-surface-variant)' }}>{bn ? 'ট্যাঙ্ক মজুত' : 'Tank Reserve'}</div>
              <div className="font-bold text-lg mt-1">
                {waterTanks.reduce((s, t) => s + t.currentLevelLiters, 0)} L
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="rounded-2xl border p-4 space-y-2" style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}>
              <div className="font-semibold text-sm">{bn ? 'পানির ট্যাঙ্ক / উৎস কনফিগারেশন' : 'Add Water Tank'}</div>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={tankForm.tankName}
                  onChange={(e) => setTankForm({ ...tankForm, tankName: e.target.value })}
                  placeholder={bn ? 'ট্যাঙ্কের নাম *' : 'Tank Name *'}
                  className="rounded-xl border px-2.5 py-2"
                  style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
                />
                <select
                  value={tankForm.sourceType}
                  onChange={(e) => setTankForm({ ...tankForm, sourceType: e.target.value as WaterTankConfig['sourceType'] })}
                  className="rounded-xl border px-2.5 py-2"
                  style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
                >
                  <option value="tube_well">{bn ? 'টিউবওয়েল / বোরহোল' : 'Tube Well'}</option>
                  <option value="supply">{bn ? 'সাপ্লাই লাইন' : 'Supply'}</option>
                  <option value="pond">{bn ? 'পুকুর' : 'Pond'}</option>
                  <option value="rainwater">{bn ? 'বৃষ্টির পানি' : 'Rainwater'}</option>
                </select>
                <input
                  type="number"
                  value={tankForm.capacityLiters}
                  onChange={(e) => setTankForm({ ...tankForm, capacityLiters: Number(e.target.value) || 0 })}
                  placeholder={bn ? 'ধারণক্ষমতা (লিটার)' : 'Capacity (L)'}
                  className="rounded-xl border px-2.5 py-2"
                  style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
                />
                <input
                  type="number"
                  value={tankForm.currentLevelLiters}
                  onChange={(e) => setTankForm({ ...tankForm, currentLevelLiters: Number(e.target.value) || 0 })}
                  placeholder={bn ? 'বর্তমান পানি (লিটার)' : 'Current Level (L)'}
                  className="rounded-xl border px-2.5 py-2"
                  style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!tankForm.tankName.trim() || !onSaveWaterTank) return;
                    onSaveWaterTank({ ...tankForm, id: makeId('WTK'), farmId });
                    setTankForm({ ...tankForm, id: makeId('WTK'), tankName: '' });
                  }}
                  className="col-span-2 px-3 py-2 rounded-xl font-semibold cursor-pointer"
                  style={{ backgroundColor: 'var(--m3-primary)', color: 'var(--m3-on-primary)' }}
                >
                  {bn ? '+ ট্যাঙ্ক যোগ করুন' : '+ Save Tank'}
                </button>
              </div>
              {waterTanks.map((t) => (
                <div key={t.id} className="rounded-xl border p-2.5 flex justify-between items-center" style={{ borderColor: 'var(--m3-outline)' }}>
                  <span>
                    <b>{t.tankName}</b> ({t.currentLevelLiters}/{t.capacityLiters} L) · {bn ? 'শোধন:' : 'Sanitized:'}{' '}
                    {formatDateLocalized(t.lastSanitizedDate, state.language)}
                  </span>
                  {onDeleteWaterTank && (
                    <button type="button" onClick={() => onDeleteWaterTank(t)} style={{ color: 'var(--m3-error)' }} className="cursor-pointer">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              ))}
            </div>

            <div className="rounded-2xl border p-4 space-y-2" style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}>
              <div className="font-semibold text-sm">{bn ? 'দৈনিক পানি ও মান (pH / TDS) লগ' : 'Daily Water & Quality Log'}</div>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="date"
                  value={wLogForm.date}
                  onChange={(e) => setWLogForm({ ...wLogForm, date: e.target.value })}
                  className="rounded-xl border px-2.5 py-2"
                  style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
                />
                <input
                  type="number"
                  value={wLogForm.consumedLiters}
                  onChange={(e) => setWLogForm({ ...wLogForm, consumedLiters: Number(e.target.value) || 0 })}
                  placeholder={bn ? 'খরচ (লিটার)' : 'Consumed (L)'}
                  className="rounded-xl border px-2.5 py-2"
                  style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
                />
                <input
                  type="number"
                  step="0.1"
                  value={wLogForm.phLevel ?? 7.0}
                  onChange={(e) => setWLogForm({ ...wLogForm, phLevel: Number(e.target.value) || 7 })}
                  placeholder="pH (6.5-8.5)"
                  className="rounded-xl border px-2.5 py-2"
                  style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
                />
                <select
                  value={wLogForm.qualityStatus}
                  onChange={(e) => setWLogForm({ ...wLogForm, qualityStatus: e.target.value as WaterLog['qualityStatus'] })}
                  className="rounded-xl border px-2.5 py-2"
                  style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
                >
                  <option value="good">{bn ? 'পানির মান ভালো' : 'Good Quality'}</option>
                  <option value="attention">{bn ? 'পরীক্ষা প্রয়োজন' : 'Needs Check'}</option>
                  <option value="unsafe">{bn ? 'দূষিত / অনিরাপদ' : 'Unsafe'}</option>
                </select>
                <button
                  type="button"
                  onClick={() => {
                    if (!onSaveWaterLog) return;
                    onSaveWaterLog({ ...wLogForm, id: makeId('WLG'), farmId });
                  }}
                  className="col-span-2 px-3 py-2 rounded-xl font-semibold cursor-pointer"
                  style={{ backgroundColor: 'var(--m3-primary)', color: 'var(--m3-on-primary)' }}
                >
                  {bn ? 'পানি লগ সংরক্ষণ' : 'Save Water Log'}
                </button>
              </div>
              {waterLogs.map((l) => (
                <div key={l.id} className="rounded-xl border p-2.5 flex justify-between items-center" style={{ borderColor: 'var(--m3-outline)' }}>
                  <span>
                    {formatDateLocalized(l.date, state.language)} · <b>{l.consumedLiters} L</b> · pH {l.phLevel ?? '-'} · {l.qualityStatus}
                  </span>
                  {onDeleteWaterLog && (
                    <button type="button" onClick={() => onDeleteWaterLog(l)} style={{ color: 'var(--m3-error)' }} className="cursor-pointer">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 4. MANURE & VERMICOMPOST */}
      {tab === 'manure' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="rounded-2xl border p-3" style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}>
              <div style={{ color: 'var(--m3-on-surface-variant)' }}>{bn ? 'মোট সংগ্রহ' : 'Collected'}</div>
              <div className="font-bold text-lg mt-1">{manureTotals.producedKg} kg</div>
            </div>
            <div className="rounded-2xl border p-3" style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}>
              <div style={{ color: 'var(--m3-on-surface-variant)' }}>{bn ? 'বিক্রিত' : 'Sold'}</div>
              <div className="font-bold text-lg mt-1">{manureTotals.soldKg} kg</div>
            </div>
            <div className="rounded-2xl border p-3" style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}>
              <div style={{ color: 'var(--m3-on-surface-variant)' }}>{bn ? 'মজুত জৈব সার' : 'In Stock'}</div>
              <div className="font-bold text-lg mt-1">{Math.max(0, manureTotals.producedKg - manureTotals.soldKg)} kg</div>
            </div>
            <div className="rounded-2xl border p-3" style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}>
              <div style={{ color: 'var(--m3-on-surface-variant)' }}>{bn ? 'সার থেকে নিট আয়' : 'Net Manure Income'}</div>
              <div className="font-bold text-lg mt-1" style={{ color: 'var(--m3-primary)' }}>
                {formatBDT(manureTotals.revenue - manureTotals.cost)}
              </div>
            </div>
          </div>

          <div className="rounded-2xl border p-4 space-y-2.5" style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}>
            <div className="font-semibold text-sm">{bn ? 'গোবর, ভার্মিকম্পোস্ট ও বায়োগ্যাস স্লারি রেকর্ড' : 'Manure & Vermicompost Record'}</div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <select
                value={manureForm.kind}
                onChange={(e) => setManureForm({ ...manureForm, kind: e.target.value as ManureRecord['kind'] })}
                className="rounded-xl border px-2.5 py-2"
                style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
              >
                <option value="raw_dung">{bn ? 'কাঁচা গোবর / মল' : 'Raw Dung'}</option>
                <option value="vermicompost">{bn ? 'কেঁচো কম্পোস্ট / ভার্মিকম্পোস্ট' : 'Vermicompost'}</option>
                <option value="biogas_slurry">{bn ? 'বায়োগ্যাস স্লারি' : 'Biogas Slurry'}</option>
              </select>
              <input
                type="number"
                value={manureForm.quantityKg}
                onChange={(e) => setManureForm({ ...manureForm, quantityKg: Number(e.target.value) || 0 })}
                placeholder={bn ? 'উৎপাদন (কেজি)' : 'Produced (kg)'}
                className="rounded-xl border px-2.5 py-2"
                style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
              />
              <input
                type="number"
                value={manureForm.soldKg}
                onChange={(e) => setManureForm({ ...manureForm, soldKg: Number(e.target.value) || 0 })}
                placeholder={bn ? 'বিক্রি (কেজি)' : 'Sold (kg)'}
                className="rounded-xl border px-2.5 py-2"
                style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
              />
              <input
                type="number"
                value={manureForm.revenue}
                onChange={(e) => setManureForm({ ...manureForm, revenue: Number(e.target.value) || 0 })}
                placeholder={bn ? 'বিক্রি আয় (৳)' : 'Revenue (৳)'}
                className="rounded-xl border px-2.5 py-2"
                style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
              />
              <input
                type="text"
                value={manureForm.buyerName}
                onChange={(e) => setManureForm({ ...manureForm, buyerName: e.target.value })}
                placeholder={bn ? 'ক্রেতা / ঘাসের প্লট ব্যবহার' : 'Buyer / Fodder Use'}
                className="rounded-xl border px-2.5 py-2"
                style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
              />
              <button
                type="button"
                onClick={() => {
                  if (!onSaveManure || (manureForm.quantityKg <= 0 && manureForm.soldKg <= 0)) return;
                  onSaveManure({ ...manureForm, id: makeId('MNR'), farmId });
                  setManureForm({ ...manureForm, id: makeId('MNR'), quantityKg: 0, soldKg: 0, revenue: 0 });
                }}
                className="px-4 py-2 rounded-xl font-semibold cursor-pointer"
                style={{ backgroundColor: 'var(--m3-primary)', color: 'var(--m3-on-primary)' }}
              >
                {bn ? 'সার রেকর্ড যোগ' : 'Save Record'}
              </button>
            </div>
          </div>

          <div className="space-y-1.5">
            {manures.map((m) => (
              <div key={m.id} className="rounded-xl border p-2.5 flex justify-between items-center" style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}>
                <span>
                  {formatDateLocalized(m.date, state.language)} · <b>{m.kind}</b> · +{m.quantityKg} kg ·{' '}
                  {bn ? 'বিক্রি:' : 'Sold:'} {m.soldKg} kg · {formatBDT(m.revenue)}
                </span>
                {onDeleteManure && (
                  <button type="button" onClick={() => onDeleteManure(m)} style={{ color: 'var(--m3-error)' }} className="cursor-pointer">
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 5. ASSETS & DEPRECIATION */}
      {tab === 'assets' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="rounded-2xl border p-3" style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}>
              <div style={{ color: 'var(--m3-on-surface-variant)' }}>{bn ? 'মোট ক্রয়মূল্য' : 'Original Cost'}</div>
              <div className="font-bold text-lg mt-1">{formatBDT(assetTotals.cost)}</div>
            </div>
            <div className="rounded-2xl border p-3" style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}>
              <div style={{ color: 'var(--m3-on-surface-variant)' }}>{bn ? 'বর্তমান বুক ভ্যালু' : 'Current Book Value'}</div>
              <div className="font-bold text-lg mt-1" style={{ color: 'var(--m3-primary)' }}>{formatBDT(assetTotals.bookValue)}</div>
            </div>
            <div className="rounded-2xl border p-3" style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}>
              <div style={{ color: 'var(--m3-on-surface-variant)' }}>{bn ? 'বার্ষিক অবচয়' : 'Annual Depreciation'}</div>
              <div className="font-bold text-lg mt-1">{formatBDT(assetTotals.annualDep)}/yr</div>
            </div>
          </div>

          <div className="rounded-2xl border p-4 space-y-2.5" style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}>
            <div className="font-semibold text-sm">{bn ? 'যন্ত্রপাতি ও স্থায়ী সম্পদ যোগ করুন' : 'Add Equipment / Asset'}</div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <input
                type="text"
                value={assetForm.name}
                onChange={(e) => setAssetForm({ ...assetForm, name: e.target.value })}
                placeholder={bn ? 'সম্পদের নাম * (যেমন: চ্যাফ কাটার)' : 'Asset Name *'}
                className="rounded-xl border px-2.5 py-2"
                style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
              />
              <input
                type="number"
                value={assetForm.purchaseCost}
                onChange={(e) => setAssetForm({ ...assetForm, purchaseCost: Number(e.target.value) || 0 })}
                placeholder={bn ? 'ক্রয়মূল্য (৳) *' : 'Purchase Cost (৳) *'}
                className="rounded-xl border px-2.5 py-2"
                style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
              />
              <input
                type="number"
                value={assetForm.usefulLifeYears}
                onChange={(e) => setAssetForm({ ...assetForm, usefulLifeYears: Number(e.target.value) || 5 })}
                placeholder={bn ? 'ব্যবহারযোগ্য মেয়াদ (বছর)' : 'Useful Life (yrs)'}
                className="rounded-xl border px-2.5 py-2"
                style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
              />
              <input
                type="date"
                value={assetForm.purchaseDate}
                onChange={(e) => setAssetForm({ ...assetForm, purchaseDate: e.target.value })}
                className="rounded-xl border px-2.5 py-2"
                style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
              />
              <input
                type="date"
                value={assetForm.warrantyUntil}
                onChange={(e) => setAssetForm({ ...assetForm, warrantyUntil: e.target.value })}
                placeholder="Warranty Until"
                className="rounded-xl border px-2.5 py-2"
                style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
              />
              <button
                type="button"
                onClick={() => {
                  if (!assetForm.name.trim() || !onSaveAsset) return;
                  onSaveAsset({ ...assetForm, id: makeId('AST'), farmId });
                  setAssetForm({ ...assetForm, id: makeId('AST'), name: '', purchaseCost: 0 });
                }}
                className="px-4 py-2 rounded-xl font-semibold cursor-pointer"
                style={{ backgroundColor: 'var(--m3-primary)', color: 'var(--m3-on-primary)' }}
              >
                {bn ? 'সম্পদ সংরক্ষণ' : 'Save Asset'}
              </button>
            </div>
          </div>

          <div className="space-y-2">
            {assets.map((a) => {
              const dep = calcAssetDepreciation(a.purchaseCost, a.purchaseDate, a.usefulLifeYears, a.salvageValue);
              return (
                <div key={a.id} className="rounded-xl border p-3 flex flex-wrap justify-between items-center gap-2" style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}>
                  <div>
                    <div className="font-bold">
                      {a.name} ({a.category})
                    </div>
                    <div className="text-[11px]" style={{ color: 'var(--m3-on-surface-variant)' }}>
                      {bn ? 'ক্রয়:' : 'Cost:'} {formatBDT(a.purchaseCost)} · {bn ? 'বর্তমান মূল্য:' : 'Book Value:'}{' '}
                      <b style={{ color: 'var(--m3-primary)' }}>{formatBDT(dep.currentBookValue)}</b> ·{' '}
                      {bn ? 'বার্ষিক অবচয়:' : 'Dep/yr:'} {formatBDT(dep.annualDepreciation)}
                      {a.warrantyUntil ? ` · ${bn ? 'ওয়ারেন্টি:' : 'Warranty:'} ${formatDateLocalized(a.warrantyUntil, state.language)}` : ''}
                    </div>
                  </div>
                  {onDeleteAsset && (
                    <button type="button" onClick={() => onDeleteAsset(a)} style={{ color: 'var(--m3-error)' }} className="cursor-pointer">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 6. EMERGENCY & DISASTER MANAGEMENT */}
      {tab === 'emergency' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="rounded-2xl border p-4 space-y-2.5" style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}>
              <div className="font-semibold text-sm">{bn ? 'জরুরি ঘটনা / প্রাকৃতিক দুর্যোগ লগ' : 'Log Emergency Incident'}</div>
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={incForm.kind}
                  onChange={(e) => setIncForm({ ...incForm, kind: e.target.value as EmergencyIncident['kind'] })}
                  className="rounded-xl border px-2.5 py-2"
                  style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
                >
                  <option value="disease_outbreak">{bn ? 'মহামারি / রোগ প্রাদুর্ভাব' : 'Disease Outbreak'}</option>
                  <option value="flood_cyclone">{bn ? 'বন্যা / ঘূর্ণিঝড়' : 'Flood / Cyclone'}</option>
                  <option value="heatwave">{bn ? 'তাপদাহ' : 'Heatwave'}</option>
                  <option value="fire_power">{bn ? 'অগ্নিকাণ্ড / বিদ্যুৎ' : 'Fire / Power'}</option>
                  <option value="predator">{bn ? 'শিয়াল / বন্যপ্রাণী' : 'Predator'}</option>
                  <option value="other">{bn ? 'অন্যান্য' : 'Other'}</option>
                </select>
                <select
                  value={incForm.severity}
                  onChange={(e) => setIncForm({ ...incForm, severity: e.target.value as EmergencyIncident['severity'] })}
                  className="rounded-xl border px-2.5 py-2"
                  style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
                >
                  <option value="low">{bn ? 'স্বাভাবিক' : 'Low'}</option>
                  <option value="medium">{bn ? 'মাঝারি' : 'Medium'}</option>
                  <option value="high">{bn ? 'উচ্চ ঝুঁকি' : 'High'}</option>
                  <option value="critical">{bn ? 'অত্যন্ত জরুরি' : 'Critical'}</option>
                </select>
                <input
                  type="text"
                  value={incForm.title}
                  onChange={(e) => setIncForm({ ...incForm, title: e.target.value })}
                  placeholder={bn ? 'ঘটনার শিরোনাম *' : 'Incident Title *'}
                  className="rounded-xl border px-2.5 py-2 col-span-2"
                  style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
                />
                <input
                  type="text"
                  value={incForm.actionTaken}
                  onChange={(e) => setIncForm({ ...incForm, actionTaken: e.target.value })}
                  placeholder={bn ? 'গৃহীত পদক্ষেপ' : 'Action Taken'}
                  className="rounded-xl border px-2.5 py-2 col-span-2"
                  style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!incForm.title.trim() || !onSaveIncident) return;
                    onSaveIncident({ ...incForm, id: makeId('EMG'), farmId });
                    setIncForm({ ...incForm, id: makeId('EMG'), title: '', actionTaken: '' });
                  }}
                  className="col-span-2 px-3 py-2 rounded-xl font-semibold cursor-pointer"
                  style={{ backgroundColor: 'var(--m3-primary)', color: 'var(--m3-on-primary)' }}
                >
                  {bn ? 'ঘটনা রেকর্ড করুন' : 'Log Incident'}
                </button>
              </div>
              {incidents.map((i) => (
                <div key={i.id} className="rounded-xl border p-2.5 flex justify-between items-center" style={{ borderColor: 'var(--m3-outline)' }}>
                  <span>
                    <b>{i.title}</b> ({i.severity}) · {formatDateLocalized(i.date, state.language)} · {i.actionTaken}
                  </span>
                  {onDeleteIncident && (
                    <button type="button" onClick={() => onDeleteIncident(i)} style={{ color: 'var(--m3-error)' }} className="cursor-pointer">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              ))}
            </div>

            <div className="space-y-4">
              {/* Emergency Contacts */}
              <div className="rounded-2xl border p-4 space-y-2" style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}>
                <div className="font-semibold text-sm">{bn ? 'জরুরি যোগাযোগ তালিকা (১-ট্যাপ কল)' : 'Emergency Contacts'}</div>
                <div className="grid grid-cols-3 gap-2">
                  <input
                    type="text"
                    value={contactForm.name}
                    onChange={(e) => setContactForm({ ...contactForm, name: e.target.value })}
                    placeholder={bn ? 'নাম *' : 'Name *'}
                    className="rounded-xl border px-2 py-1.5"
                    style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
                  />
                  <input
                    type="text"
                    value={contactForm.phone}
                    onChange={(e) => setContactForm({ ...contactForm, phone: e.target.value })}
                    placeholder={bn ? 'ফোন *' : 'Phone *'}
                    className="rounded-xl border px-2 py-1.5"
                    style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!contactForm.name.trim() || !contactForm.phone.trim() || !onSaveContact) return;
                      onSaveContact({ ...contactForm, id: makeId('ECT'), farmId });
                      setContactForm({ ...contactForm, id: makeId('ECT'), name: '', phone: '' });
                    }}
                    className="px-3 py-1.5 rounded-xl font-semibold cursor-pointer"
                    style={{ backgroundColor: 'var(--m3-primary)', color: 'var(--m3-on-primary)' }}
                  >
                    {bn ? '+ যোগ' : '+ Add'}
                  </button>
                </div>
                {contacts.map((c) => (
                  <div key={c.id} className="rounded-xl border p-2.5 flex justify-between items-center" style={{ borderColor: 'var(--m3-outline)' }}>
                    <span>
                      <b>{c.name}</b> ({c.role}) — {c.phone}
                    </span>
                    <div className="flex items-center gap-2">
                      <a
                        href={`tel:${c.phone}`}
                        className="px-2.5 py-1 rounded-lg font-semibold inline-flex items-center gap-1"
                        style={{ backgroundColor: 'var(--m3-primary)', color: 'var(--m3-on-primary)' }}
                      >
                        <PhoneCall className="w-3 h-3" />
                        {bn ? 'কল' : 'Call'}
                      </a>
                      {onDeleteContact && (
                        <button type="button" onClick={() => onDeleteContact(c)} style={{ color: 'var(--m3-error)' }} className="cursor-pointer">
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              {/* Evacuation Checklist */}
              <div className="rounded-2xl border p-4 space-y-2" style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}>
                <div className="font-semibold text-sm">{bn ? 'দুর্যোগ ও জরুরি প্রস্তুতি চেকলিস্ট' : 'Evacuation & Disaster Checklist'}</div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={checkTitle}
                    onChange={(e) => setCheckTitle(e.target.value)}
                    placeholder={bn ? 'নতুন চেকলিস্ট আইটেম...' : 'New checklist item...'}
                    className="flex-1 rounded-xl border px-2.5 py-1.5"
                    style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!checkTitle.trim() || !onSaveChecklistItem) return;
                      onSaveChecklistItem({
                        id: makeId('CHK'),
                        farmId,
                        title: checkTitle.trim(),
                        category: 'vet_kit',
                        done: false,
                      });
                      setCheckTitle('');
                    }}
                    className="px-3 py-1.5 rounded-xl font-semibold cursor-pointer inline-flex items-center gap-1"
                    style={{ backgroundColor: 'var(--m3-primary)', color: 'var(--m3-on-primary)' }}
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
                {checklist.map((item) => (
                  <label key={item.id} className="flex items-center gap-2 cursor-pointer p-1.5 rounded-lg border" style={{ borderColor: 'var(--m3-outline)' }}>
                    <input
                      type="checkbox"
                      checked={item.done}
                      onChange={() => onToggleChecklist && onToggleChecklist(item.id)}
                      className="accent-[#075E45]"
                    />
                    <span className={item.done ? 'line-through opacity-60' : ''}>{item.title}</span>
                  </label>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Mandatory Vet Clearance Confirmation Modal for Quarantine Release */}
      {clearingCase && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div
            className="w-full max-w-md rounded-2xl border p-5 space-y-3 shadow-xl"
            style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}
          >
            <div className="font-bold text-base">
              {bn ? 'ভেট-নিশ্চিত কোয়ারেন্টাইন মুক্তি' : 'Vet-Confirmed Quarantine Clearance'}
            </div>
            <div className="text-xs" style={{ color: 'var(--m3-on-surface-variant)' }}>
              {bn
                ? `পশু ${clearingCase.animalId}-কে সাধারণ দলে ফেরানোর আগে পশুচিকিৎসকের নাম ও পর্যবেক্ষণ নোট নিশ্চিত করুন।`
                : `Enter attending Veterinarian name & clinical observation before clearing ${clearingCase.animalId}.`}
            </div>
            <input
              type="text"
              value={vetClearName}
              onChange={(e) => setVetClearName(e.target.value)}
              placeholder={bn ? 'পশুচিকিৎসকের নাম *' : 'Veterinarian Name *'}
              className="w-full rounded-xl border px-3 py-2"
              style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
            />
            <textarea
              rows={2}
              value={vetClearNote}
              onChange={(e) => setVetClearNote(e.target.value)}
              placeholder={bn ? 'স্বাস্থ্য ও ক্লিনিকাল পর্যবেক্ষণ নোট *' : 'Clinical exam note *'}
              className="w-full rounded-xl border px-3 py-2"
              style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
            />
            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setClearingCase(null)}
                className="px-4 py-2 rounded-xl border font-semibold cursor-pointer"
                style={{ borderColor: 'var(--m3-outline)' }}
              >
                {bn ? 'বাতিল' : 'Cancel'}
              </button>
              <button
                type="button"
                disabled={!vetClearName.trim() || !vetClearNote.trim()}
                onClick={() => {
                  if (!onClearQuarantine || !vetClearName.trim() || !vetClearNote.trim()) return;
                  onClearQuarantine(clearingCase.id, vetClearName.trim(), vetClearNote.trim());
                  setClearingCase(null);
                  setNotice(bn ? 'কোয়ারেন্টাইন ভেট-নিশ্চিতভাবে মুক্ত হয়েছে।' : 'Quarantine cleared by Vet.');
                }}
                className="px-4 py-2 rounded-xl font-semibold cursor-pointer disabled:opacity-50"
                style={{ backgroundColor: 'var(--m3-primary)', color: 'var(--m3-on-primary)' }}
              >
                {bn ? 'মুক্তি নিশ্চিত করুন' : 'Confirm Release'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
