import { useEffect, useMemo, useRef, useState } from 'react';
import {
  addDays,
  calcAgeLabel,
  formatBDT,
  formatDateLocalized,
  todayDhaka,
} from '../data/farmCalculators';
import { computeDobFromAge, type AgeUnit } from '../data/vaccinationScheduler';
import { Lock, Plus, ShieldCheck } from 'lucide-react';
import {
  generateNextAnimalIdentity,
  peekNextAnimalIdPreview,
  exportLinesToPdf,
  makeId,
} from '../data/farmStore';
import type {
  AnimalMedia,
  AnimalRecord,
  AnimalStatus,
  FarmStateSnapshot,
  SpeciesDefinition,
} from '../data/farmTypes';
import {
  QrCodeImage,
  UniversalCodeScannerModal,
  decodeCodeFromImageFile,
} from '../components/BarcodeSvg';
import { extractScanCandidates } from '../data/code128';
import {
  AnimalProfileModal,
  type AnimalProfileCallbacks,
} from '../components/AnimalProfileModal';

interface AnimalsViewProps {
  state: FarmStateSnapshot;
  initialSpeciesFilter?: string;
  initialStatusFilter?: string;
  onClearInitialStatusFilter?: () => void;
  initialOpenAnimalId?: string | null;
  onClearInitialOpenAnimal?: () => void;
  initialAction?: 'create' | 'scan' | null;
  onClearInitialAction?: () => void;
  onAddOrUpdateAnimal: (animal: AnimalRecord, isEdit: boolean) => void;
  onBatchAddAnimals: (animals: AnimalRecord[]) => void;
  onBatchUpdateStatus: (ids: string[], status: AnimalStatus, location?: string) => void;
  onDeleteAnimal: (animal: AnimalRecord) => void;
  onAddSpecies: (sp: SpeciesDefinition) => void;
  profileCallbacks: AnimalProfileCallbacks;
}

const STATUS_LABELS: Record<AnimalStatus, { bn: string; en: string }> = {
  active: { bn: 'সক্রিয় / সুস্থ', en: 'Active / Healthy' },
  sick: { bn: 'অসুস্থ', en: 'Sick' },
  quarantine: { bn: 'কোয়ারেন্টাইন', en: 'Quarantine' },
  pregnant: { bn: 'গর্ভবতী', en: 'Pregnant' },
  sold: { bn: 'বিক্রিত', en: 'Sold' },
  deceased: { bn: 'মৃত', en: 'Deceased' },
};

async function readMediaFile(file: File): Promise<AnimalMedia> {
  if (file.type.startsWith('video/')) {
    if (file.size > 4_000_000) {
      throw new Error('Video max 4MB for offline browser storage');
    }
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error('read'));
      reader.readAsDataURL(file);
    });
    return {
      id: makeId('VID'),
      type: 'video',
      dataUrl,
      caption: file.name,
      addedAt: todayDhaka(),
    };
  }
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
    return {
      id: makeId('IMG'),
      type: 'image',
      dataUrl: canvas.toDataURL('image/jpeg', 0.82),
      caption: file.name,
      addedAt: todayDhaka(),
    };
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function AnimalsView({
  state,
  initialSpeciesFilter,
  initialStatusFilter,
  onClearInitialStatusFilter,
  initialOpenAnimalId,
  onClearInitialOpenAnimal,
  initialAction,
  onClearInitialAction,
  onAddOrUpdateAnimal,
  onBatchAddAnimals,
  onBatchUpdateStatus,
  onDeleteAnimal,
  onAddSpecies,
  profileCallbacks,
}: AnimalsViewProps) {
  const bn = state.language === 'bn';
  const farmAnimals = state.animals.filter(
    (a) => a.farmId === state.activeFarmId,
  );
  const activeFarm = state.farms.find((f) => f.id === state.activeFarmId);

  const [search, setSearch] = useState('');
  const [speciesFilter, setSpeciesFilter] = useState(initialSpeciesFilter || 'all');
  const [statusFilter, setStatusFilter] = useState(initialStatusFilter || 'all');
  const [sortBy, setSortBy] = useState<'name' | 'weight' | 'value' | 'newest'>('newest');
  const [visibleCount, setVisibleCount] = useState(40);
  const [notice, setNotice] = useState('');

  useEffect(() => {
    setVisibleCount(40);
  }, [search, speciesFilter, statusFilter, sortBy, state.activeFarmId]);

  useEffect(() => {
    if (initialSpeciesFilter) setSpeciesFilter(initialSpeciesFilter);
  }, [initialSpeciesFilter]);

  useEffect(() => {
    if (initialStatusFilter) {
      setStatusFilter(initialStatusFilter);
    }
  }, [initialStatusFilter]);

  // Selection for batch edit
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [batchStatus, setBatchStatus] = useState<AnimalStatus>('active');
  const [batchLocation, setBatchLocation] = useState('');

  // Modals
  const [scannerOpen, setScannerOpen] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<AnimalRecord | null>(null);
  const [profileAnimalId, setProfileAnimalId] = useState<string | null>(null);
  const [batchAddOpen, setBatchAddOpen] = useState(false);
  const [speciesModalOpen, setSpeciesModalOpen] = useState(false);
  const [shareAnimal, setShareAnimal] = useState<AnimalRecord | null>(null);
  const [qrSheetOpen, setQrSheetOpen] = useState(false);

  useEffect(() => {
    if (initialOpenAnimalId) {
      const target = state.animals.find(
        (a) =>
          a.id.toLowerCase() === initialOpenAnimalId.toLowerCase() ||
          a.uuid.toLowerCase() === initialOpenAnimalId.toLowerCase(),
      );
      if (target) {
        setProfileAnimalId(target.id);
      }
      onClearInitialOpenAnimal?.();
    }
  }, [initialOpenAnimalId, state.animals, onClearInitialOpenAnimal]);

  useEffect(() => {
    if (!initialAction) return;
    if (initialAction === 'create') {
      setEditing(null);
      setForm(emptyAnimalForm(state));
      setAgeAmount('');
      setAgeUnit('months');
      setFormOpen(true);
    } else if (initialAction === 'scan') {
      setScannerOpen(true);
    }
    onClearInitialAction?.();
  }, [initialAction, state, onClearInitialAction]);

  const profileAnimal = useMemo(
    () => (profileAnimalId ? state.animals.find((a) => a.id === profileAnimalId) || null : null),
    [state.animals, profileAnimalId],
  );

  // Share fields selector
  const [shareOpts, setShareOpts] = useState({
    photo: true,
    qrLink: true,
    basic: true,
    health: true,
    breeding: true,
    saleAd: false,
  });

  // Form fields
  const [form, setForm] = useState<AnimalRecord>(() => emptyAnimalForm(state));
  const [ageAmount, setAgeAmount] = useState('');
  const [ageUnit, setAgeUnit] = useState<AgeUnit>('months');
  const [batchCount, setBatchCount] = useState(5);
  const [batchPrefix, setBatchPrefix] = useState('Batch');
  const [batchSpeciesId, setBatchSpeciesId] = useState('goat');
  const [batchBreed, setBatchBreed] = useState('');
  const [batchLocationNew, setBatchLocationNew] = useState('Shed A');

  // New Species fields
  const [newSp, setNewSp] = useState({
    nameBn: '',
    nameEn: '',
    category: 'livestock' as 'livestock' | 'poultry',
    gestation: 150,
    feedKg: 0.5,
    fodderKg: 3,
    breedsCsv: '',
  });

  const scanFileRef = useRef<HTMLInputElement | null>(null);
  const mediaFileRef = useRef<HTMLInputElement | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const cutoff30 = addDays(todayDhaka(), -30);
    const list = farmAnimals.filter((a) => {
      if (speciesFilter !== 'all' && a.speciesId !== speciesFilter) return false;
      if (statusFilter === 'newborn') {
        if (a.status === 'sold' || a.status === 'deceased' || !a.dob || a.dob < cutoff30) {
          return false;
        }
      } else if (statusFilter === 'sick') {
        if (a.status !== 'sick' && a.status !== 'quarantine') return false;
      } else if (statusFilter !== 'all' && a.status !== statusFilter) {
        return false;
      }
      if (!q) return true;
      return (
        a.id.toLowerCase().includes(q) ||
        a.name.toLowerCase().includes(q) ||
        a.breed.toLowerCase().includes(q) ||
        a.location.toLowerCase().includes(q) ||
        a.notes.toLowerCase().includes(q)
      );
    });
    return [...list].sort((a, b) => {
      if (sortBy === 'name') return a.name.localeCompare(b.name);
      if (sortBy === 'weight') return b.currentWeightKg - a.currentWeightKg;
      if (sortBy === 'value') return b.estimatedMarketValue - a.estimatedMarketValue;
      return b.createdAt.localeCompare(a.createdAt);
    });
  }, [farmAnimals, search, speciesFilter, statusFilter, sortBy]);

  const speciesLabel = (id: string) => {
    const sp = state.speciesCatalog.find((s) => s.id === id);
    return sp ? (bn ? sp.nameBn : sp.nameEn) : id;
  };

  const openCreate = () => {
    setEditing(null);
    setForm(emptyAnimalForm(state));
    setAgeAmount('');
    setAgeUnit('months');
    setFormOpen(true);
  };

  const openEdit = (a: AnimalRecord) => {
    setEditing(a);
    setForm(a);
    setAgeAmount('');
    setAgeUnit('months');
    setFormOpen(true);
  };

  const resolveScannedCode = (rawCode: string) => {
    const candidates = extractScanCandidates(rawCode);
    const lowerSet = new Set(candidates.map((c) => c.toLowerCase()));
    const found = state.animals.find(
      (a) =>
        lowerSet.has(a.id.toLowerCase()) ||
        lowerSet.has(a.uuid.toLowerCase()),
    );
    const displayCode = candidates[candidates.length - 1] || rawCode.trim();
    if (found) {
      setProfileAnimalId(found.id);
      setNotice(`${bn ? 'প্রোফাইল খোলা হয়েছে' : 'Opened Profile'}: ${found.name} (${found.id})`);
    } else {
      setSearch(displayCode);
      setNotice(`${bn ? 'স্ক্যান সফল' : 'Scanned'}: ${displayCode}`);
    }
  };

  const handleSaveForm = () => {
    if (!form.name.trim()) {
      setNotice(bn ? 'পশুর নাম লিখুন' : 'Animal name is required');
      return;
    }
    const isEdit = Boolean(editing);
    const identity = isEdit
      ? { id: editing!.id, uuid: editing!.uuid || crypto.randomUUID() }
      : generateNextAnimalIdentity(state, form.speciesId);

    const next: AnimalRecord = {
      ...form,
      id: identity.id,
      uuid: identity.uuid,
      farmId: editing ? editing.farmId : state.activeFarmId,
      createdAt: editing ? editing.createdAt : form.createdAt || todayDhaka(),
      saleDate: form.status === 'sold' ? form.saleDate || todayDhaka() : form.saleDate,
      deathDate: form.status === 'deceased' ? form.deathDate || todayDhaka() : form.deathDate,
    };
    onAddOrUpdateAnimal(next, isEdit);
    setFormOpen(false);
    if (!isEdit) {
      setProfileAnimalId(next.id);
      setNotice(`${bn ? 'স্থায়ী প্রোফাইল তৈরি হয়েছে' : 'Profile created'}: ${next.id}`);
    } else {
      setNotice(bn ? 'PIN যাচাইয়ের জন্য অনুরোধ পাঠানো হয়েছে' : 'Verification required to save changes');
    }
  };

  const handleBatchAdd = () => {
    const count = Math.min(100, Math.max(1, batchCount));
    const list: AnimalRecord[] = [];
    const reserved: Record<string, number> = { ...(state.animalIdCounters || {}) };
    for (let i = 1; i <= count; i++) {
      const identity = generateNextAnimalIdentity(state, batchSpeciesId, reserved);
      list.push({
        ...emptyAnimalForm(state),
        id: identity.id,
        uuid: identity.uuid,
        speciesId: batchSpeciesId,
        breed: batchBreed,
        name: `${batchPrefix || 'Animal'} #${i}`,
        location: batchLocationNew,
      });
    }
    onBatchAddAnimals(list);
    setBatchAddOpen(false);
    setNotice(`${count} ${bn ? 'টি পশু যোগ করা হয়েছে' : 'animals added'}`);
  };

  const buildShareText = (a: AnimalRecord) => {
    const lines: string[] = [
      `${activeFarm?.name || 'Tushar Green Agro'} — ${bn ? 'ডিজিটাল পশুর প্রোফাইল' : 'Digital Animal Profile'}`,
    ];
    if (shareOpts.basic) {
      lines.push(
        `ID: ${a.id}`,
        `${bn ? 'নাম' : 'Name'}: ${a.name}`,
        `${bn ? 'প্রজাতি / জাত' : 'Species / Breed'}: ${speciesLabel(a.speciesId)} (${a.breed || '-'})`,
        `${bn ? 'বয়স' : 'Age'}: ${calcAgeLabel(a.dob, state.language)} | ${bn ? 'ওজন' : 'Weight'}: ${a.currentWeightKg} kg`,
        `${bn ? 'লিঙ্গ / রং' : 'Gender / Color'}: ${a.gender} / ${a.color || '-'}`,
      );
    }
    if (shareOpts.health) {
      const vacs = state.vaccinations.filter((v) => v.targetId === a.id);
      const hlts = state.health.filter((h) => h.animalId === a.id);
      lines.push(
        `${bn ? 'স্বাস্থ্য অবস্থা' : 'Health Status'}: ${STATUS_LABELS[a.status][state.language]}`,
        `${bn ? 'টিকা' : 'Vaccines'}: ${vacs.map((v) => `${v.vaccineName} (${v.date})`).join(', ') || 'None'}`,
        `${bn ? 'চিকিৎসা ইতিহাস' : 'Treatments'}: ${hlts.map((h) => h.diseaseName).join(', ') || 'None'}`,
      );
    }
    if (shareOpts.breeding) {
      const brs = state.breeding.filter((b) => b.damId === a.id || b.sireId === a.id);
      lines.push(
        `${bn ? 'বংশ ও প্রজনন' : 'Lineage & Breeding'}: মা=${a.motherId || '-'}, বাবা=${a.fatherId || '-'} | রেকর্ড=${brs.length}`,
      );
    }
    if (shareOpts.saleAd) {
      lines.push(
        `📢 ${bn ? 'বিক্রয়ের জন্য উপলব্ধ!' : 'Available for Sale!'}`,
        `${bn ? 'আনুমানিক মূল্য' : 'Asking Price'}: ${formatBDT(a.estimatedMarketValue || a.purchasePrice)}`,
        `${bn ? 'খামার' : 'Farm'}: ${activeFarm?.name || ''} (${activeFarm?.address || ''})`,
      );
    }
    if (shareOpts.qrLink) {
      lines.push(`Profile Ref: ${window.location.origin}/?animal=${encodeURIComponent(a.id)}`);
    }
    return lines.join('\n');
  };

  return (
    <div className="space-y-4">
      {/* Action Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-bold">
          {bn ? 'পশু-পাখি ব্যবস্থাপনা' : 'Animal Management'} ({filtered.length})
        </h2>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={openCreate}
            className="px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer"
            style={{
              backgroundColor: 'var(--m3-primary)',
              color: 'var(--m3-on-primary)',
            }}
          >
            + {bn ? 'নতুন পশু-পাখি' : 'Add Animal'}
          </button>
          <button
            type="button"
            onClick={() => setBatchAddOpen(true)}
            className="px-3 py-2 rounded-xl border text-xs font-medium cursor-pointer"
            style={{ borderColor: 'var(--m3-outline)', color: 'var(--m3-primary)' }}
          >
            {bn ? 'একসঙ্গে একাধিক যোগ' : 'Batch Add'}
          </button>
          <button
            type="button"
            onClick={() => setSpeciesModalOpen(true)}
            className="px-3 py-2 rounded-xl border text-xs font-medium cursor-pointer"
            style={{ borderColor: 'var(--m3-outline)', color: 'var(--m3-primary)' }}
          >
            {bn ? '+ নতুন প্রজাতি' : '+ Custom Species'}
          </button>
          <button
            type="button"
            onClick={() => setScannerOpen(true)}
            className="px-3 py-2 rounded-xl border text-xs font-medium cursor-pointer"
            style={{ borderColor: 'var(--m3-outline)', color: 'var(--m3-primary)' }}
          >
            {bn ? 'ক্যামেরা QR/Barcode' : 'Camera Scan'}
          </button>
          <button
            type="button"
            onClick={() => scanFileRef.current?.click()}
            className="px-3 py-2 rounded-xl border text-xs font-medium cursor-pointer"
            style={{ borderColor: 'var(--m3-outline)', color: 'var(--m3-primary)' }}
          >
            {bn ? 'ছবি থেকে স্ক্যান' : 'Scan Image'}
          </button>
          <button
            type="button"
            onClick={() => setQrSheetOpen(true)}
            className="px-3 py-2 rounded-xl border text-xs font-medium cursor-pointer"
            style={{ borderColor: 'var(--m3-outline)', color: 'var(--m3-primary)' }}
          >
            {bn ? 'QR ট্যাগ শিট' : 'QR Tag Sheet'}
          </button>
          <input
            ref={scanFileRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) {
                decodeCodeFromImageFile(f)
                  .then((code) => {
                    resolveScannedCode(code);
                  })
                  .catch(() =>
                    setNotice(bn ? 'QR/Barcode পড়া যায়নি' : 'Could not decode'),
                  );
              }
              e.target.value = '';
            }}
          />
        </div>
      </div>

      {/* Filters */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={bn ? 'ID, নাম, জাত বা অবস্থান খুঁজুন...' : 'Search ID, name, breed...'}
          className="rounded-xl border px-3 py-2 text-xs outline-none"
          style={{
            backgroundColor: 'var(--m3-surface)',
            borderColor: 'var(--m3-outline)',
          }}
        />
        <select
          value={speciesFilter}
          onChange={(e) => setSpeciesFilter(e.target.value)}
          className="rounded-xl border px-3 py-2 text-xs outline-none"
          style={{
            backgroundColor: 'var(--m3-surface)',
            borderColor: 'var(--m3-outline)',
          }}
        >
          <option value="all">{bn ? 'সব প্রজাতি' : 'All Species'}</option>
          {state.speciesCatalog.map((sp) => (
            <option key={sp.id} value={sp.id}>
              {bn ? sp.nameBn : sp.nameEn}
            </option>
          ))}
        </select>
        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            onClearInitialStatusFilter?.();
          }}
          className="rounded-xl border px-3 py-2 text-xs outline-none"
          style={{
            backgroundColor: 'var(--m3-surface)',
            borderColor: 'var(--m3-outline)',
          }}
        >
          <option value="all">{bn ? 'সব অবস্থা' : 'All Statuses'}</option>
          <option value="newborn">{bn ? 'নতুন বাচ্চা (৩০ দিন)' : 'Newborn (30d)'}</option>
          {(Object.keys(STATUS_LABELS) as AnimalStatus[]).map((st) => (
            <option key={st} value={st}>
              {STATUS_LABELS[st][state.language]}
            </option>
          ))}
        </select>
        <select
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
          className="rounded-xl border px-3 py-2 text-xs outline-none"
          style={{
            backgroundColor: 'var(--m3-surface)',
            borderColor: 'var(--m3-outline)',
          }}
        >
          <option value="newest">{bn ? 'নতুন আগে' : 'Newest'}</option>
          <option value="name">{bn ? 'নাম অনুযায়ী' : 'Name'}</option>
          <option value="weight">{bn ? 'বেশি ওজন' : 'Heaviest'}</option>
          <option value="value">{bn ? 'বেশি বাজারমূল্য' : 'Highest Value'}</option>
        </select>
      </div>

      {/* Batch Update Toolbar */}
      {selectedIds.length > 0 && (
        <div
          className="rounded-xl border p-3 flex flex-wrap items-center gap-2 text-xs"
          style={{
            backgroundColor: 'var(--m3-primary-container)',
            borderColor: 'var(--m3-outline)',
            color: 'var(--m3-on-primary-container)',
          }}
        >
          <span className="font-semibold">
            {selectedIds.length} {bn ? 'টি নির্বাচিত' : 'selected'}
          </span>
          <select
            value={batchStatus}
            onChange={(e) => setBatchStatus(e.target.value as AnimalStatus)}
            className="rounded-lg border px-2 py-1 bg-white text-black"
          >
            {(Object.keys(STATUS_LABELS) as AnimalStatus[]).map((st) => (
              <option key={st} value={st}>
                {STATUS_LABELS[st][state.language]}
              </option>
            ))}
          </select>
          <input
            type="text"
            value={batchLocation}
            onChange={(e) => setBatchLocation(e.target.value)}
            placeholder={bn ? 'নতুন অবস্থান (ঐচ্ছিক)' : 'New location (optional)'}
            className="rounded-lg border px-2 py-1 bg-white text-black"
          />
          <button
            type="button"
            onClick={() => {
              onBatchUpdateStatus(
                selectedIds,
                batchStatus,
                batchLocation.trim() || undefined,
              );
              setSelectedIds([]);
              setBatchLocation('');
              setNotice('');
            }}
            className="px-3 py-1 rounded-lg font-semibold cursor-pointer"
            style={{
              backgroundColor: 'var(--m3-primary)',
              color: 'var(--m3-on-primary)',
            }}
          >
            {bn ? 'আপডেট করুন' : 'Apply'}
          </button>
          <button
            type="button"
            onClick={() => setQrSheetOpen(true)}
            className="px-3 py-1 rounded-lg border font-semibold cursor-pointer"
            style={{ borderColor: 'var(--m3-outline)', backgroundColor: 'var(--m3-surface)', color: 'var(--m3-primary)' }}
          >
            {bn ? 'নির্বাচিত QR শিট' : 'Print QR Tags'}
          </button>
          <button
            type="button"
            onClick={() => setSelectedIds([])}
            className="px-2 py-1 cursor-pointer"
          >
            {bn ? 'বাতিল' : 'Clear'}
          </button>
        </div>
      )}

      {notice && (
        <div
          className="rounded-xl px-3 py-2 text-xs font-medium"
          style={{
            backgroundColor: 'var(--m3-primary-container)',
            color: 'var(--m3-on-primary-container)',
          }}
        >
          {notice}
        </div>
      )}

      {/* Animal Cards */}
      {filtered.length === 0 ? (
        <div
          className="rounded-2xl border p-8 text-center text-sm"
          style={{
            backgroundColor: 'var(--m3-surface)',
            borderColor: 'var(--m3-outline)',
            color: 'var(--m3-on-surface-variant)',
          }}
        >
          {bn
            ? 'এই খামারে এখনো কোনো পশু-পাখির রেকর্ড নেই। "+ নতুন পশু-পাখি" দিয়ে শুরু করুন।'
            : 'No animal records yet in this farm.'}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {filtered.slice(0, visibleCount).map((a) => {
            const checked = selectedIds.includes(a.id);
            const firstImg = a.media.find((m) => m.type === 'image');
            return (
              <div
                key={a.id}
                className="perf-card rounded-2xl border p-4 space-y-3 text-xs"
                style={{
                  backgroundColor: 'var(--m3-surface)',
                  borderColor: 'var(--m3-outline)',
                }}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={(e) =>
                        setSelectedIds((prev) =>
                          e.target.checked
                            ? [...prev, a.id]
                            : prev.filter((id) => id !== a.id),
                        )
                      }
                      className="accent-[#075E45] h-4 w-4"
                    />
                    {firstImg && (
                      <img
                        src={firstImg.dataUrl}
                        alt={a.name}
                        className="w-12 h-12 rounded-xl object-cover border"
                        style={{ borderColor: 'var(--m3-outline)' }}
                      />
                    )}
                    <div>
                      <div className="text-sm font-bold">{a.name}</div>
                      <div style={{ color: 'var(--m3-on-surface-variant)' }}>
                        {a.id} • {speciesLabel(a.speciesId)} ({a.breed || '-'})
                      </div>
                    </div>
                  </div>
                  <span
                    className="px-2 py-0.5 rounded-lg text-[11px] font-semibold"
                    style={{
                      backgroundColor:
                        a.status === 'sick' || a.status === 'quarantine'
                          ? 'var(--m3-error-container)'
                          : 'var(--m3-primary-container)',
                      color:
                        a.status === 'sick' || a.status === 'quarantine'
                          ? 'var(--m3-error)'
                          : 'var(--m3-on-primary-container)',
                    }}
                  >
                    {STATUS_LABELS[a.status][state.language]}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-1.5 tabular-nums">
                  <div>
                    {bn ? 'বয়স:' : 'Age:'} {calcAgeLabel(a.dob, state.language)}
                  </div>
                  <div>
                    {bn ? 'ওজন:' : 'Weight:'} {a.currentWeightKg} kg
                  </div>
                  <div>
                    {bn ? 'অবস্থান:' : 'Location:'} {a.location || '-'}
                  </div>
                  <div>
                    {bn ? 'মূল্য:' : 'Value:'} {formatBDT(a.estimatedMarketValue)}
                  </div>
                </div>
                {(a.originType === 'purchased' || a.priorVacHistoryStatus === 'unknown') && (
                  <div className="text-[11px] font-medium" style={{ color: '#B45309' }}>
                    {bn
                      ? 'উৎস: ক্রয়কৃত · পূর্বের টিকার তথ্য অজানা — ভেট যাচাই প্রয়োজন'
                      : 'Purchased · Prior vaccine status unknown — vet review needed'}
                  </div>
                )}

                <div className="flex flex-wrap gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setProfileAnimalId(a.id)}
                    className="px-2.5 py-1 rounded-lg font-semibold cursor-pointer"
                    style={{
                      backgroundColor: 'var(--m3-primary)',
                      color: 'var(--m3-on-primary)',
                    }}
                  >
                    {bn ? 'সম্পূর্ণ প্রোফাইল ও QR' : 'Digital Profile & QR'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShareAnimal(a)}
                    className="px-2.5 py-1 rounded-lg border cursor-pointer"
                    style={{
                      borderColor: 'var(--m3-outline)',
                      color: 'var(--m3-primary)',
                    }}
                  >
                    {bn ? 'শেয়ার' : 'Share'}
                  </button>
                  <button
                    type="button"
                    onClick={() => openEdit(a)}
                    className="px-2.5 py-1 rounded-lg border inline-flex items-center gap-1 cursor-pointer"
                    style={{
                      borderColor: 'var(--m3-outline)',
                      color: 'var(--m3-primary)',
                    }}
                  >
                    <Lock className="w-3 h-3" />
                    {bn ? 'সম্পাদনা' : 'Edit'}
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteAnimal(a)}
                    className="px-2.5 py-1 rounded-lg inline-flex items-center gap-1 cursor-pointer"
                    style={{ color: 'var(--m3-error)' }}
                  >
                    <ShieldCheck className="w-3 h-3" />
                    {bn ? 'মুছুন' : 'Delete'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {filtered.length > visibleCount && (
        <div className="flex justify-center pt-1">
          <button
            type="button"
            onClick={() => setVisibleCount((prev) => prev + 50)}
            className="px-4 py-2 rounded-xl border text-xs font-semibold cursor-pointer"
            style={{
              backgroundColor: 'var(--m3-surface)',
              borderColor: 'var(--m3-outline)',
              color: 'var(--m3-primary)',
            }}
          >
            {bn
              ? `আরো ৫০টি দেখুন (${filtered.length - visibleCount} বাকি)`
              : `Load 50 More (${filtered.length - visibleCount} remaining)`}
          </button>
        </div>
      )}

      {/* Bottom Accessible (+) Add New Animal Button Bar */}
      <div
        className="rounded-2xl border p-3.5 flex flex-wrap items-center justify-between gap-3"
        style={{
          backgroundColor: 'var(--m3-surface)',
          borderColor: 'var(--m3-outline)',
        }}
      >
        <div className="text-xs" style={{ color: 'var(--m3-on-surface-variant)' }}>
          {bn
            ? 'নতুন পশু যোগ করলে স্থায়ী Unique ID, QR Code, Barcode ও আলাদা ১৬-ট্যাব প্রোফাইল স্বয়ংক্রিয়ভাবে তৈরি হবে (অফলাইনেও কার্যকর)।'
            : 'Adding a new animal automatically assigns a permanent ID, QR code, barcode, and isolated 16-tab profile offline.'}
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="px-4 py-2.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 shadow-sm cursor-pointer"
          style={{
            backgroundColor: 'var(--m3-primary)',
            color: 'var(--m3-on-primary)',
          }}
        >
          <Plus className="w-4 h-4" />
          {bn ? 'নতুন পশু যোগ করুন (+)' : 'Add New Animal (+)'}
        </button>
      </div>

      {/* Full 16-Tab Individual Digital Animal Profile */}
      {profileAnimal && (
        <AnimalProfileModal
          animal={profileAnimal}
          state={state}
          callbacks={{
            ...profileCallbacks,
            onEditAnimalRequest: (a) => openEdit(a),
            onShareAnimal: (a) => setShareAnimal(a),
          }}
          onSelectAnimal={(id) => setProfileAnimalId(id)}
          onClose={() => setProfileAnimalId(null)}
        />
      )}

      {/* Individual Animal Share Preview Modal (Section 22) */}
      {shareAnimal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4">
          <div
            className="w-full max-w-md rounded-2xl border p-5 space-y-3 text-xs max-h-[90dvh] overflow-y-auto scroll-touch"
            style={{
              backgroundColor: 'var(--m3-surface)',
              borderColor: 'var(--m3-outline)',
            }}
          >
            <h3 className="text-base font-bold">
              {bn ? 'পশুর প্রোফাইল শেয়ার ও প্রিভিউ' : 'Share Animal Profile & Preview'}
            </h3>
            <div className="grid grid-cols-2 gap-1.5">
              {(
                [
                  ['photo', bn ? 'ছবি ও QR প্রিভিউ' : 'Photo & QR Preview'],
                  ['basic', bn ? 'জাত, বয়স ও ওজন' : 'Breed, Age & Weight'],
                  ['health', bn ? 'স্বাস্থ্য ও টিকার ইতিহাস' : 'Health & Vaccines'],
                  ['breeding', bn ? 'প্রজনন ও বংশতালিকা' : 'Breeding & Lineage'],
                  ['saleAd', bn ? 'বিক্রির মূল্য / বিজ্ঞাপন' : 'Asking Price / Sale Ad'],
                  ['qrLink', bn ? 'প্রোফাইল লিংক' : 'Profile Link'],
                ] as const
              ).map(([k, lbl]) => (
                <label key={k} className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={shareOpts[k]}
                    onChange={(e) =>
                      setShareOpts((prev) => ({ ...prev, [k]: e.target.checked }))
                    }
                    className="accent-[#075E45]"
                  />
                  <span>{lbl}</span>
                </label>
              ))}
            </div>

            {shareOpts.photo && (
              <div className="flex items-center gap-3">
                {shareAnimal.media.find((m) => m.type === 'image') && (
                  <img
                    src={shareAnimal.media.find((m) => m.type === 'image')?.dataUrl}
                    alt={shareAnimal.name}
                    className="w-16 h-16 rounded-xl object-cover border"
                    style={{ borderColor: 'var(--m3-outline)' }}
                  />
                )}
                <QrCodeImage value={shareAnimal.id} size={64} />
              </div>
            )}

            <pre
              className="rounded-xl border p-3 whitespace-pre-wrap text-[11px]"
              style={{
                backgroundColor: 'var(--m3-background)',
                borderColor: 'var(--m3-outline)',
              }}
            >
              {buildShareText(shareAnimal)}
            </pre>

            <div className="flex flex-wrap gap-2">
              <a
                href={`https://wa.me/?text=${encodeURIComponent(buildShareText(shareAnimal))}`}
                target="_blank"
                rel="noreferrer"
                className="px-3 py-1.5 rounded-xl font-semibold text-white bg-emerald-600"
              >
                WhatsApp
              </a>
              <button
                type="button"
                onClick={() =>
                  exportLinesToPdf(
                    `${activeFarm?.name || 'Tushar Green Agro'} - ${shareAnimal.name} (${shareAnimal.id})`,
                    buildShareText(shareAnimal).split('\n'),
                    `animal-${shareAnimal.id}.pdf`,
                    activeFarm?.logoDataUrl,
                  )
                }
                className="px-3 py-1.5 rounded-xl border font-medium cursor-pointer"
                style={{ borderColor: 'var(--m3-outline)', color: 'var(--m3-primary)' }}
              >
                {bn ? 'PDF কার্ড' : 'PDF Card'}
              </button>
              <button
                type="button"
                onClick={async () => {
                  const text = buildShareText(shareAnimal);
                  if (navigator.share) {
                    try {
                      await navigator.share({ title: shareAnimal.name, text });
                      return;
                    } catch {
                      // fallback
                    }
                  }
                  await navigator.clipboard.writeText(text);
                  setNotice(bn ? 'প্রোফাইল কপি হয়েছে' : 'Copied to clipboard');
                }}
                className="px-3 py-1.5 rounded-xl font-semibold cursor-pointer"
                style={{
                  backgroundColor: 'var(--m3-primary)',
                  color: 'var(--m3-on-primary)',
                }}
              >
                {bn ? 'শেয়ার / কপি' : 'Share / Copy'}
              </button>
              <button
                type="button"
                onClick={() => setShareAnimal(null)}
                className="px-3 py-1.5 rounded-xl border cursor-pointer"
                style={{ borderColor: 'var(--m3-outline)' }}
              >
                {bn ? 'বন্ধ' : 'Close'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add/Edit Animal Form Modal */}
      {formOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4">
          <div
            className="w-full max-w-2xl rounded-2xl border p-5 space-y-3 max-h-[90dvh] overflow-y-auto scroll-touch text-xs"
            style={{
              backgroundColor: 'var(--m3-surface)',
              borderColor: 'var(--m3-outline)',
            }}
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-base font-bold">
                {editing
                  ? bn
                    ? `পশুর তথ্য সম্পাদনা (PIN সুরক্ষিত)`
                    : `Edit Animal (PIN Protected)`
                  : bn
                    ? `নতুন পশু-পাখি যোগ (${form.id})`
                    : `New Animal (${form.id})`}
              </h3>
              {editing && (
                <span
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold"
                  style={{
                    backgroundColor: 'var(--m3-primary-container)',
                    color: 'var(--m3-on-primary-container)',
                  }}
                >
                  <Lock className="w-3 h-3" />
                  {bn ? 'ID অপরিবর্তনযোগ্য' : 'ID Locked'}
                </span>
              )}
            </div>

            {/* Strictly Read-Only Permanent Identity Section */}
            <div
              className="rounded-xl border p-3 grid grid-cols-1 sm:grid-cols-2 gap-2"
              style={{
                backgroundColor: 'var(--m3-background)',
                borderColor: 'var(--m3-outline)',
              }}
            >
              <div>
                <div className="text-[10px]" style={{ color: 'var(--m3-on-surface-variant)' }}>
                  {bn ? 'স্থায়ী Unique Animal ID (Read-only)' : 'Permanent Animal ID (Read-only)'}
                </div>
                <input
                  type="text"
                  readOnly
                  value={form.id}
                  className="w-full font-mono font-bold text-xs bg-transparent outline-none mt-0.5"
                />
              </div>
              <div>
                <div className="text-[10px]" style={{ color: 'var(--m3-on-surface-variant)' }}>
                  {bn ? 'গ্লোবাল UUID (Read-only)' : 'Global UUID (Read-only)'}
                </div>
                <input
                  type="text"
                  readOnly
                  value={form.uuid}
                  className="w-full font-mono text-[11px] bg-transparent outline-none mt-0.5"
                  style={{ color: 'var(--m3-on-surface-variant)' }}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <FieldInput
                label={bn ? 'নাম *' : 'Name *'}
                value={form.name}
                onChange={(v) => setForm({ ...form, name: v })}
              />
              <label className="block space-y-1">
                <span style={{ color: 'var(--m3-on-surface-variant)' }}>
                  {bn ? 'প্রজাতি' : 'Species'}
                </span>
                <select
                  value={form.speciesId}
                  onChange={(e) => {
                    const nextSp = e.target.value;
                    setForm({
                      ...form,
                      speciesId: nextSp,
                      id: editing ? form.id : peekNextAnimalIdPreview(state, nextSp),
                    });
                  }}
                  className="w-full rounded-xl border px-3 py-2 text-xs"
                  style={{
                    backgroundColor: 'var(--m3-background)',
                    borderColor: 'var(--m3-outline)',
                  }}
                >
                  {state.speciesCatalog.map((sp) => (
                    <option key={sp.id} value={sp.id}>
                      {bn ? sp.nameBn : sp.nameEn}
                    </option>
                  ))}
                </select>
              </label>
              <FieldInput
                label={bn ? 'জাত' : 'Breed'}
                value={form.breed}
                onChange={(v) => setForm({ ...form, breed: v })}
              />
              <label className="block space-y-1">
                <span style={{ color: 'var(--m3-on-surface-variant)' }}>
                  {bn ? 'লিঙ্গ' : 'Gender'}
                </span>
                <select
                  value={form.gender}
                  onChange={(e) =>
                    setForm({ ...form, gender: e.target.value as 'male' | 'female' })
                  }
                  className="w-full rounded-xl border px-3 py-2 text-xs"
                  style={{
                    backgroundColor: 'var(--m3-background)',
                    borderColor: 'var(--m3-outline)',
                  }}
                >
                  <option value="female">{bn ? 'স্ত্রী / মাদি' : 'Female'}</option>
                  <option value="male">{bn ? 'পুরুষ / মর্দা' : 'Male'}</option>
                </select>
              </label>
              <FieldInput
                label={bn ? 'রং' : 'Color'}
                value={form.color}
                onChange={(v) => setForm({ ...form, color: v })}
              />
              <label className="block space-y-1">
                <span style={{ color: 'var(--m3-on-surface-variant)' }}>
                  {bn ? 'উৎস (খামারে জন্ম / ক্রয় / স্থানান্তর)' : 'Origin (Farm Birth / Purchased / Transfer)'}
                </span>
                <select
                  value={form.originType || (form.birthPlace === 'purchased' ? 'purchased' : 'farm_born')}
                  onChange={(e) => {
                    const orig = e.target.value as 'farm_born' | 'purchased' | 'transfer';
                    const isPur = orig === 'purchased';
                    setForm({
                      ...form,
                      originType: orig,
                      birthPlace: isPur ? 'purchased' : orig === 'transfer' ? 'transfer' : 'farm',
                      priorVacHistoryStatus: isPur ? form.priorVacHistoryStatus || 'unknown' : 'known',
                      purchaseDate: isPur ? form.purchaseDate || todayDhaka() : form.purchaseDate,
                      status: isPur && !editing && form.status === 'active' ? 'quarantine' : form.status,
                    });
                  }}
                  className="w-full rounded-xl border px-3 py-2 text-xs"
                  style={{
                    backgroundColor: 'var(--m3-background)',
                    borderColor: 'var(--m3-outline)',
                  }}
                >
                  <option value="farm_born">{bn ? 'খামারে জন্ম / নিজস্ব বাচ্চা' : 'Farm Born'}</option>
                  <option value="purchased">{bn ? 'কেনা পশু (ক্রয়)' : 'Purchased Animal'}</option>
                  <option value="transfer">{bn ? 'অন্য খামার থেকে স্থানান্তর' : 'Farm Transfer'}</option>
                </select>
              </label>
              <label className="block space-y-1">
                <span style={{ color: 'var(--m3-on-surface-variant)' }}>
                  {bn ? 'পূর্বের টিকার ইতিহাস' : 'Prior Vaccination History'}
                </span>
                <select
                  value={form.priorVacHistoryStatus || 'known'}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      priorVacHistoryStatus: e.target.value as 'known' | 'partial' | 'unknown',
                    })
                  }
                  className="w-full rounded-xl border px-3 py-2 text-xs"
                  style={{
                    backgroundColor: 'var(--m3-background)',
                    borderColor: 'var(--m3-outline)',
                  }}
                >
                  <option value="known">{bn ? 'জানা আছে (পূর্ণ তথ্য)' : 'Known (Complete)'}</option>
                  <option value="partial">{bn ? 'আংশিক জানা' : 'Partial History'}</option>
                  <option value="unknown">{bn ? 'অজানা — ভেট যাচাই প্রয়োজন' : 'Unknown — Vet Review Needed'}</option>
                </select>
              </label>
              <div className="space-y-1">
                <label htmlFor="animal-age-input" style={{ color: 'var(--m3-on-surface-variant)' }}>
                  {bn ? 'বয়স (লিখলে জন্ম তারিখ নিজে থেকেই বসবে)' : 'Age (auto-fills DOB)'}
                </label>
                <div className="flex gap-1.5">
                  <input
                    id="animal-age-input"
                    type="number"
                    min={0}
                    max={360}
                    value={ageAmount}
                    placeholder={bn ? 'যেমন: ৬' : 'e.g. 6'}
                    onChange={(e) => {
                      const raw = e.target.value;
                      setAgeAmount(raw);
                      const num = Number(raw);
                      if (raw !== '' && Number.isFinite(num) && num >= 0) {
                        setForm({
                          ...form,
                          dob: computeDobFromAge(todayDhaka(), num, ageUnit),
                          isApproxDob: true,
                        });
                      }
                    }}
                    className="w-full rounded-xl border px-3 py-2 text-xs outline-none"
                    style={{
                      backgroundColor: 'var(--m3-background)',
                      borderColor: 'var(--m3-outline)',
                    }}
                  />
                  <select
                    aria-label={bn ? 'বয়সের একক' : 'Age unit'}
                    value={ageUnit}
                    onChange={(e) => {
                      const nextUnit = e.target.value as AgeUnit;
                      setAgeUnit(nextUnit);
                      const num = Number(ageAmount);
                      if (ageAmount !== '' && Number.isFinite(num) && num >= 0) {
                        setForm({
                          ...form,
                          dob: computeDobFromAge(todayDhaka(), num, nextUnit),
                          isApproxDob: true,
                        });
                      }
                    }}
                    className="rounded-xl border px-2.5 py-2 text-xs"
                    style={{
                      backgroundColor: 'var(--m3-background)',
                      borderColor: 'var(--m3-outline)',
                    }}
                  >
                    <option value="days">{bn ? 'দিন' : 'Days'}</option>
                    <option value="months">{bn ? 'মাস' : 'Months'}</option>
                    <option value="years">{bn ? 'বছর' : 'Years'}</option>
                  </select>
                </div>
              </div>
              <div className="space-y-1">
                <FieldInput
                  label={bn ? 'জন্ম তারিখ' : 'Date of Birth'}
                  type="date"
                  value={form.dob}
                  onChange={(v) => {
                    setAgeAmount('');
                    setForm({ ...form, dob: v, isApproxDob: false });
                  }}
                />
                {form.dob && (
                  <div className="text-[10px]" style={{ color: 'var(--m3-primary)' }}>
                    {bn ? `হিসাবকৃত বয়স: ${calcAgeLabel(form.dob, 'bn')}` : `Age: ${calcAgeLabel(form.dob, 'en')}`}
                  </div>
                )}
              </div>
              <FieldInput
                label={bn ? 'জন্মকালীন ওজন (কেজি)' : 'Birth Weight (kg)'}
                type="number"
                value={String(form.birthWeightKg)}
                onChange={(v) => setForm({ ...form, birthWeightKg: Number(v) || 0 })}
              />
              <FieldInput
                label={bn ? 'বর্তমান ওজন (কেজি)' : 'Current Weight (kg)'}
                type="number"
                value={String(form.currentWeightKg)}
                onChange={(v) =>
                  setForm({ ...form, currentWeightKg: Number(v) || 0 })
                }
              />
              <FieldInput
                label={bn ? 'উচ্চতা (সেমি)' : 'Height (cm)'}
                type="number"
                value={String(form.heightCm || 0)}
                onChange={(v) => setForm({ ...form, heightCm: Number(v) || 0 })}
              />
              <FieldInput
                label={bn ? 'ক্রয়ের তারিখ' : 'Purchase Date'}
                type="date"
                value={form.purchaseDate}
                onChange={(v) => setForm({ ...form, purchaseDate: v })}
              />
              <FieldInput
                label={bn ? 'ক্রয়মূল্য (৳)' : 'Purchase Price (৳)'}
                type="number"
                value={String(form.purchasePrice)}
                onChange={(v) => setForm({ ...form, purchasePrice: Number(v) || 0 })}
              />
              <FieldInput
                label={bn ? 'বিক্রেতা / উৎস তথ্য' : 'Seller / Source Info'}
                value={form.sellerInfo || ''}
                onChange={(v) => setForm({ ...form, sellerInfo: v })}
              />
              <FieldInput
                label={bn ? 'বর্তমান আনুমানিক বাজারমূল্য (৳)' : 'Est. Market Value (৳)'}
                type="number"
                value={String(form.estimatedMarketValue)}
                onChange={(v) =>
                  setForm({ ...form, estimatedMarketValue: Number(v) || 0 })
                }
              />
              <FieldInput
                label={bn ? 'মায়ের ID' : 'Mother ID'}
                value={form.motherId}
                onChange={(v) => setForm({ ...form, motherId: v })}
              />
              <FieldInput
                label={bn ? 'বাবার ID' : 'Father ID'}
                value={form.fatherId}
                onChange={(v) => setForm({ ...form, fatherId: v })}
              />
              <FieldInput
                label={bn ? 'মালিক' : 'Owner'}
                value={form.owner}
                onChange={(v) => setForm({ ...form, owner: v })}
              />
              <FieldInput
                label={bn ? 'অবস্থান / শেড' : 'Location / Pen'}
                value={form.location}
                onChange={(v) => setForm({ ...form, location: v })}
              />
              <label className="block space-y-1">
                <span style={{ color: 'var(--m3-on-surface-variant)' }}>
                  {bn ? 'বর্তমান অবস্থা' : 'Status'}
                </span>
                <select
                  value={form.status}
                  onChange={(e) =>
                    setForm({ ...form, status: e.target.value as AnimalStatus })
                  }
                  className="w-full rounded-xl border px-3 py-2 text-xs"
                  style={{
                    backgroundColor: 'var(--m3-background)',
                    borderColor: 'var(--m3-outline)',
                  }}
                >
                  {(Object.keys(STATUS_LABELS) as AnimalStatus[]).map((st) => (
                    <option key={st} value={st}>
                      {STATUS_LABELS[st][state.language]}
                    </option>
                  ))}
                </select>
              </label>

              {form.status === 'sold' && (
                <>
                  <FieldInput
                    label={bn ? 'বিক্রির তারিখ' : 'Sale Date'}
                    type="date"
                    value={form.saleDate || ''}
                    onChange={(v) => setForm({ ...form, saleDate: v })}
                  />
                  <FieldInput
                    label={bn ? 'বিক্রি মূল্য (৳)' : 'Sale Price (৳)'}
                    type="number"
                    value={String(form.salePrice || 0)}
                    onChange={(v) =>
                      setForm({ ...form, salePrice: Number(v) || 0 })
                    }
                  />
                  <FieldInput
                    label={bn ? 'ক্রেতা' : 'Buyer Name'}
                    value={form.buyerName || ''}
                    onChange={(v) => setForm({ ...form, buyerName: v })}
                  />
                </>
              )}

              <FieldInput
                label={bn ? 'বডি কন্ডিশন স্কোর (BCS 1-5)' : 'Body Condition Score (1-5)'}
                type="number"
                value={String(form.bcs ?? 3)}
                onChange={(v) =>
                  setForm({
                    ...form,
                    bcs: Math.max(1, Math.min(5, Number(v) || 3)),
                  })
                }
              />
              <FieldInput
                label={bn ? 'জন্মস্থান' : 'Birth Place'}
                value={form.birthPlace || ''}
                onChange={(v) => setForm({ ...form, birthPlace: v })}
              />
              <FieldInput
                label={bn ? 'বিশেষ শনাক্তকরণ চিহ্ন' : 'Special Identification Marks'}
                value={form.specialMarks || ''}
                onChange={(v) => setForm({ ...form, specialMarks: v })}
              />
              <FieldInput
                label={bn ? 'পূর্বের রোগের ইতিহাস (যদি থাকে)' : 'Prior Disease History'}
                value={form.priorDiseaseHistory || ''}
                onChange={(v) => setForm({ ...form, priorDiseaseHistory: v })}
              />
              <FieldInput
                label={bn ? 'পূর্বের চিকিৎসার বিবরণ' : 'Prior Treatment History'}
                value={form.priorTreatmentHistory || ''}
                onChange={(v) => setForm({ ...form, priorTreatmentHistory: v })}
              />
              <div className="flex flex-wrap items-center gap-4 sm:col-span-2 pt-1">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(form.isApproxDob)}
                    onChange={(e) => setForm({ ...form, isApproxDob: e.target.checked })}
                    className="accent-[#075E45] w-4 h-4"
                  />
                  <span>{bn ? 'আনুমানিক জন্মতারিখ' : 'Approximate DOB'}</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(form.isQurbaniReady)}
                    onChange={(e) => setForm({ ...form, isQurbaniReady: e.target.checked })}
                    className="accent-[#075E45] w-4 h-4"
                  />
                  <span>{bn ? 'কুরবানির জন্য প্রস্তুত' : 'Ready for Qurbani'}</span>
                </label>
              </div>
              {form.status === 'deceased' && (
                <>
                  <FieldInput
                    label={bn ? 'মৃত্যুর তারিখ' : 'Death Date'}
                    type="date"
                    value={form.deathDate || ''}
                    onChange={(v) => setForm({ ...form, deathDate: v })}
                  />
                  <FieldInput
                    label={bn ? 'মৃত্যুর কারণ' : 'Cause of Death'}
                    value={form.deathCause || ''}
                    onChange={(v) => setForm({ ...form, deathCause: v })}
                  />
                </>
              )}
            </div>

            {/* Multiple Photos & Videos */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-semibold">
                  {bn ? 'ছবি ও ভিডিও যোগ করুন' : 'Photos & Videos'} ({form.media.length})
                </span>
                <button
                  type="button"
                  onClick={() => mediaFileRef.current?.click()}
                  className="px-3 py-1 rounded-lg border cursor-pointer"
                  style={{ borderColor: 'var(--m3-outline)', color: 'var(--m3-primary)' }}
                >
                  + {bn ? 'ফাইল নির্বাচন' : 'Add Photo/Video'}
                </button>
                <input
                  ref={mediaFileRef}
                  type="file"
                  accept="image/*,video/*"
                  multiple
                  className="hidden"
                  onChange={async (e) => {
                    const files = Array.from(e.target.files || []);
                    for (const f of files) {
                      try {
                        const m = await readMediaFile(f);
                        setForm((prev) => ({
                          ...prev,
                          media: [...prev.media, m],
                        }));
                      } catch (err) {
                        setNotice(
                          err instanceof Error ? err.message : 'Media error',
                        );
                      }
                    }
                    e.target.value = '';
                  }}
                />
              </div>
              {form.media.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {form.media.map((m) => (
                    <div key={m.id} className="relative">
                      {m.type === 'image' ? (
                        <img
                          src={m.dataUrl}
                          alt={m.caption || 'media'}
                          className="h-16 w-16 rounded-lg object-cover border"
                        />
                      ) : (
                        <div className="h-16 w-20 rounded-lg border flex items-center justify-center text-[10px]">
                          🎬 Video
                        </div>
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          setForm((prev) => ({
                            ...prev,
                            media: prev.media.filter((x) => x.id !== m.id),
                          }))
                        }
                        className="absolute -top-1 -right-1 bg-red-600 text-white rounded-full w-4 h-4 text-[10px] cursor-pointer"
                      >
                        ×
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <FieldInput
              label={bn ? 'নোট' : 'Notes'}
              value={form.notes}
              onChange={(v) => setForm({ ...form, notes: v })}
            />

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="px-4 py-2 rounded-xl cursor-pointer"
              >
                {bn ? 'বাতিল' : 'Cancel'}
              </button>
              <button
                type="button"
                onClick={handleSaveForm}
                className="px-4 py-2 rounded-xl font-semibold cursor-pointer"
                style={{
                  backgroundColor: 'var(--m3-primary)',
                  color: 'var(--m3-on-primary)',
                }}
              >
                {bn ? 'সংরক্ষণ' : 'Save'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Batch Add Modal */}
      {batchAddOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4">
          <div
            className="w-full max-w-sm rounded-2xl border p-5 space-y-3 text-xs max-h-[90dvh] overflow-y-auto scroll-touch"
            style={{
              backgroundColor: 'var(--m3-surface)',
              borderColor: 'var(--m3-outline)',
            }}
          >
            <h3 className="text-base font-bold">
              {bn ? 'একসঙ্গে একাধিক পশু যোগ' : 'Batch Add Animals'}
            </h3>
            <FieldInput
              label={bn ? 'সংখ্যা (১-১০০)' : 'Count (1-100)'}
              type="number"
              value={String(batchCount)}
              onChange={(v) => setBatchCount(Number(v) || 1)}
            />
            <FieldInput
              label={bn ? 'নামের শুরু (Prefix)' : 'Name Prefix'}
              value={batchPrefix}
              onChange={setBatchPrefix}
            />
            <label className="block space-y-1">
              <span>{bn ? 'প্রজাতি' : 'Species'}</span>
              <select
                value={batchSpeciesId}
                onChange={(e) => setBatchSpeciesId(e.target.value)}
                className="w-full rounded-xl border px-3 py-2"
                style={{
                  backgroundColor: 'var(--m3-background)',
                  borderColor: 'var(--m3-outline)',
                }}
              >
                {state.speciesCatalog.map((sp) => (
                  <option key={sp.id} value={sp.id}>
                    {bn ? sp.nameBn : sp.nameEn}
                  </option>
                ))}
              </select>
            </label>
            <FieldInput
              label={bn ? 'জাত' : 'Breed'}
              value={batchBreed}
              onChange={setBatchBreed}
            />
            <FieldInput
              label={bn ? 'অবস্থান' : 'Location'}
              value={batchLocationNew}
              onChange={setBatchLocationNew}
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setBatchAddOpen(false)}
                className="px-3 py-1.5 cursor-pointer"
              >
                {bn ? 'বাতিল' : 'Cancel'}
              </button>
              <button
                type="button"
                onClick={handleBatchAdd}
                className="px-4 py-1.5 rounded-xl font-semibold cursor-pointer"
                style={{
                  backgroundColor: 'var(--m3-primary)',
                  color: 'var(--m3-on-primary)',
                }}
              >
                {bn ? 'যোগ করুন' : 'Create All'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Custom Species Modal */}
      {speciesModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4">
          <div
            className="w-full max-w-sm rounded-2xl border p-5 space-y-3 text-xs max-h-[90dvh] overflow-y-auto scroll-touch"
            style={{
              backgroundColor: 'var(--m3-surface)',
              borderColor: 'var(--m3-outline)',
            }}
          >
            <h3 className="text-base font-bold">
              {bn ? 'নতুন প্রজাতি ও জাত তৈরি' : 'Add Custom Species'}
            </h3>
            <FieldInput
              label={bn ? 'বাংলা নাম *' : 'Bengali Name *'}
              value={newSp.nameBn}
              onChange={(v) => setNewSp({ ...newSp, nameBn: v })}
            />
            <FieldInput
              label={bn ? 'ইংরেজি নাম *' : 'English Name *'}
              value={newSp.nameEn}
              onChange={(v) => setNewSp({ ...newSp, nameEn: v })}
            />
            <label className="block space-y-1">
              <span>{bn ? 'ধরন' : 'Category'}</span>
              <select
                value={newSp.category}
                onChange={(e) =>
                  setNewSp({
                    ...newSp,
                    category: e.target.value as 'livestock' | 'poultry',
                  })
                }
                className="w-full rounded-xl border px-3 py-2"
                style={{
                  backgroundColor: 'var(--m3-background)',
                  borderColor: 'var(--m3-outline)',
                }}
              >
                <option value="livestock">Livestock (গবাদিপশু)</option>
                <option value="poultry">Poultry / Bird (পাখি)</option>
              </select>
            </label>
            <FieldInput
              label={bn ? 'গর্ভকাল / ডিম ফোটার দিন' : 'Gestation / Incubation Days'}
              type="number"
              value={String(newSp.gestation)}
              onChange={(v) => setNewSp({ ...newSp, gestation: Number(v) || 30 })}
            />
            <FieldInput
              label={bn ? 'দৈনিক দানাদার খাদ্য (কেজি)' : 'Daily Feed (kg)'}
              type="number"
              value={String(newSp.feedKg)}
              onChange={(v) => setNewSp({ ...newSp, feedKg: Number(v) || 0 })}
            />
            <FieldInput
              label={bn ? 'জাত সমূহ (কমা দিয়ে)' : 'Breeds (comma separated)'}
              value={newSp.breedsCsv}
              onChange={(v) => setNewSp({ ...newSp, breedsCsv: v })}
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setSpeciesModalOpen(false)}
                className="px-3 py-1.5 cursor-pointer"
              >
                {bn ? 'বাতিল' : 'Cancel'}
              </button>
              <button
                type="button"
                onClick={() => {
                  if (!newSp.nameBn.trim() && !newSp.nameEn.trim()) return;
                  onAddSpecies({
                    id: `custom-${Date.now().toString(36)}`,
                    nameBn: newSp.nameBn.trim() || newSp.nameEn.trim(),
                    nameEn: newSp.nameEn.trim() || newSp.nameBn.trim(),
                    category: newSp.category,
                    gestationOrIncubationDays: newSp.gestation,
                    dailyFeedKgPerAnimal: newSp.feedKg,
                    dailyFodderKgPerAnimal: newSp.fodderKg,
                    sqFtPerAnimal: newSp.category === 'poultry' ? 2 : 20,
                    breeds: newSp.breedsCsv
                      .split(',')
                      .map((s) => s.trim())
                      .filter(Boolean),
                    isCustom: true,
                  });
                  setSpeciesModalOpen(false);
                  setNewSp({
                    nameBn: '',
                    nameEn: '',
                    category: 'livestock',
                    gestation: 150,
                    feedKg: 0.5,
                    fodderKg: 3,
                    breedsCsv: '',
                  });
                }}
                className="px-4 py-1.5 rounded-xl font-semibold cursor-pointer"
                style={{
                  backgroundColor: 'var(--m3-primary)',
                  color: 'var(--m3-on-primary)',
                }}
              >
                {bn ? 'সংরক্ষণ' : 'Save'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Batch Multi-Animal QR Tag Print / PDF Sheet */}
      {qrSheetOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div
            className="w-full max-w-4xl rounded-3xl border p-5 space-y-4 max-h-[90dvh] overflow-y-auto scroll-touch text-xs"
            style={{
              backgroundColor: 'var(--m3-surface)',
              borderColor: 'var(--m3-outline)',
            }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-bold">
                  {bn
                    ? 'ব্যাচ QR ও কানের ট্যাগ প্রিন্ট শিট'
                    : 'Batch QR & Ear Tag Print Sheet'}
                </h3>
                <p className="text-[11px]" style={{ color: 'var(--m3-on-surface-variant)' }}>
                  {selectedIds.length > 0
                    ? `${selectedIds.length} ${bn ? 'টি নির্বাচিত পশুর ট্যাগ' : 'selected animal tags'}`
                    : `${filtered.length} ${bn ? 'টি প্রদর্শিত পশুর ট্যাগ' : 'filtered animal tags'}`}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const list =
                      selectedIds.length > 0
                        ? filtered.filter((a) => selectedIds.includes(a.id))
                        : filtered;
                    exportLinesToPdf(
                      `${activeFarm?.name || 'Tushar Green Agro'} - Animal QR Tag Roster`,
                      list.map(
                        (a) =>
                          `${a.id} | ${a.name} | ${speciesLabel(a.speciesId)} (${a.breed || '-'}) | ${a.location}`,
                      ),
                      `animal-qr-tags-${todayDhaka()}.pdf`,
                      activeFarm?.logoDataUrl,
                    );
                  }}
                  className="px-3 py-2 rounded-xl border font-semibold cursor-pointer"
                  style={{ borderColor: 'var(--m3-outline)', color: 'var(--m3-primary)' }}
                >
                  {bn ? 'PDF তালিকা' : 'PDF Roster'}
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-3.5 py-2 rounded-xl font-semibold cursor-pointer"
                  style={{
                    backgroundColor: 'var(--m3-primary)',
                    color: 'var(--m3-on-primary)',
                  }}
                >
                  {bn ? 'প্রিন্ট করুন' : 'Print Tags'}
                </button>
                <button
                  type="button"
                  onClick={() => setQrSheetOpen(false)}
                  className="px-3 py-2 rounded-xl border cursor-pointer"
                  style={{ borderColor: 'var(--m3-outline)' }}
                >
                  {bn ? 'বন্ধ' : 'Close'}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
              {(selectedIds.length > 0
                ? filtered.filter((a) => selectedIds.includes(a.id))
                : filtered
              ).map((a) => (
                <div
                  key={a.id}
                  className="rounded-2xl border p-3 flex flex-col items-center text-center gap-1.5 bg-white text-neutral-900"
                  style={{ borderColor: 'var(--m3-outline)' }}
                >
                  <div className="text-[10px] font-bold uppercase tracking-wide text-emerald-800 truncate w-full">
                    {activeFarm?.name || 'Tushar Green Agro'}
                  </div>
                  <QrCodeImage value={a.id} size={96} />
                  <div className="font-mono text-xs font-extrabold">{a.id}</div>
                  <div className="font-bold text-xs truncate w-full">{a.name}</div>
                  <div className="text-[10px] text-neutral-600 truncate w-full">
                    {speciesLabel(a.speciesId)} · {a.breed || '-'}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      <UniversalCodeScannerModal
        open={scannerOpen}
        title={bn ? 'ক্যামেরায় QR / Barcode স্ক্যান' : 'Scan QR / Barcode'}
        onDetected={(code) => {
          setScannerOpen(false);
          resolveScannedCode(code);
        }}
        onClose={() => setScannerOpen(false)}
      />
    </div>
  );
}

function emptyAnimalForm(state: FarmStateSnapshot): AnimalRecord {
  const farm = state.farms.find((f) => f.id === state.activeFarmId);
  const defaultSpecies = state.speciesCatalog[0]?.id || 'goat';
  return {
    id: peekNextAnimalIdPreview(state, defaultSpecies),
    uuid: crypto.randomUUID(),
    farmId: state.activeFarmId,
    speciesId: defaultSpecies,
    breed: '',
    name: '',
    gender: 'female',
    color: '',
    dob: '',
    birthWeightKg: 0,
    currentWeightKg: 0,
    heightCm: 0,
    bcs: 3,
    originType: 'farm_born',
    priorVacHistoryStatus: 'known',
    priorDiseaseHistory: '',
    priorTreatmentHistory: '',
    birthPlace: '',
    specialMarks: '',
    isApproxDob: false,
    isQurbaniReady: false,
    purchaseDate: '',
    purchasePrice: 0,
    sellerInfo: '',
    estimatedMarketValue: 0,
    motherId: '',
    fatherId: '',
    owner: farm?.ownerName || 'Tushar',
    location: 'Shed A',
    status: 'active',
    notes: '',
    media: [],
    transferHistory: [],
    createdAt: todayDhaka(),
  };
}

function FieldInput({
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
          color: 'var(--m3-on-surface)',
        }}
      />
    </label>
  );
}
