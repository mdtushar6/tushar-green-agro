import { useEffect, useState } from 'react';
import { nowDhakaIso, todayDhaka } from '../data/farmCalculators';
import { exportJsonFile, makeId } from '../data/farmStore';
import type {
  FarmProfile,
  FarmStateSnapshot,
  FarmTemplate,
} from '../data/farmTypes';
import { QrCodeImage } from '../components/BarcodeSvg';

interface ShareCollaborationViewProps {
  state: FarmStateSnapshot;
  onCreateIndependentCopy: (
    sourceFarmId: string,
    newFarmName: string,
    opts: {
      settingsOnly: boolean;
      includeAnimals: boolean;
      includeHealthAndBreeding: boolean;
      includeFeedAndFodder: boolean;
      includeFinance: boolean;
    },
  ) => void;
  onCreateLiveSyncCopy: (sourceFarmId: string, newFarmName: string) => void;
  onSaveTemplate: (tpl: FarmTemplate) => void;
  onApplyTemplate: (tpl: FarmTemplate) => void;
  onImportTemplate: (tpl: FarmTemplate) => void;
  onTransferOwnership: (farmId: string, newOwnerName: string) => void;
  onMergeSharedRecords: (
    collection: string,
    rows: Array<Record<string, unknown>>,
  ) => void;
}

const SHARE_SECTIONS = [
  { key: 'animals', bn: 'পশু তালিকা', en: 'Animals' },
  { key: 'health', bn: 'স্বাস্থ্য ও চিকিৎসা', en: 'Health' },
  { key: 'vaccinations', bn: 'টিকা', en: 'Vaccinations' },
  { key: 'breeding', bn: 'প্রজনন', en: 'Breeding' },
  { key: 'weights', bn: 'ওজন ও বৃদ্ধি', en: 'Weights' },
  { key: 'feedLogs', bn: 'খাদ্য লগ', en: 'Feed Logs' },
  { key: 'fodderPlots', bn: 'ঘাসের জমি', en: 'Fodder Plots' },
  { key: 'poultryBatches', bn: 'পোলট্রি ব্যাচ', en: 'Poultry Batches' },
  { key: 'eggLogs', bn: 'ডিম উৎপাদন', en: 'Egg Logs' },
  { key: 'dairyLogs', bn: 'দুধ উৎপাদন', en: 'Dairy Logs' },
  { key: 'inventory', bn: 'স্টক', en: 'Inventory' },
  { key: 'tasks', bn: 'কাজ', en: 'Tasks' },
  { key: 'finance', bn: 'আর্থিক হিসাব', en: 'Finance' },
  { key: 'sales', bn: 'বিক্রির হিসাব', en: 'Sales' },
] as const;

type ShareListRow = {
  code: string;
  farmName: string;
  permission: string;
  mode: string;
  sections: string[];
  excludeFinancials: boolean;
  expiresAt: string;
  pinProtected: boolean;
  revoked: boolean;
  createdAt: string;
  recipientLabel: string;
  accessLogs: Array<{ timestamp: string; actor: string; action: string }>;
};

export function ShareCollaborationView({
  state,
  onCreateIndependentCopy,
  onCreateLiveSyncCopy,
  onSaveTemplate,
  onApplyTemplate,
  onImportTemplate,
  onTransferOwnership,
  onMergeSharedRecords,
}: ShareCollaborationViewProps) {
  const bn = state.language === 'bn';
  const farmId = state.activeFarmId;
  const activeFarm: FarmProfile | undefined = state.farms.find(
    (f) => f.id === farmId,
  );
  const animals = state.animals.filter((a) => a.farmId === farmId);

  const [tab, setTab] = useState<'share' | 'access' | 'copy'>('share');
  const [recipientLabel, setRecipientLabel] = useState('Veterinarian / Partner');
  const [permission, setPermission] = useState<
    'view' | 'add' | 'view_add' | 'edit' | 'full'
  >('view');
  const [mode, setMode] = useState<'snapshot' | 'live'>('snapshot');
  const [selectedSections, setSelectedSections] = useState<string[]>([
    'animals',
    'health',
    'vaccinations',
    'breeding',
  ]);
  const [selectedAnimalIds, setSelectedAnimalIds] = useState<string[]>([]);
  const [animalPickerQuery, setAnimalPickerQuery] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [excludeFinancials, setExcludeFinancials] = useState(true);
  const [expiryDays, setExpiryDays] = useState(7);
  const [sharePin, setSharePin] = useState('');
  const [sharesList, setSharesList] = useState<ShareListRow[]>([]);
  const [createdShareCode, setCreatedShareCode] = useState('');
  const [statusMsg, setStatusMsg] = useState('');
  const [busy, setBusy] = useState(false);

  // Collaborator portal state
  const [joinCode, setJoinCode] = useState('');
  const [joinPin, setJoinPin] = useState('');
  const [actorName, setActorName] = useState('Partner');
  const [joinedData, setJoinedData] = useState<{
    code: string;
    farmName: string;
    permission: string;
    mode: string;
    sections: string[];
    excludeFinancials: boolean;
    data: Record<string, unknown>;
  } | null>(null);
  const [submitCollection, setSubmitCollection] = useState('health');
  const [submitTitle, setSubmitTitle] = useState('');
  const [submitDetail, setSubmitDetail] = useState('');

  // Copy & Template state
  const [copyName, setCopyName] = useState(
    `${activeFarm?.name || 'Farm'} Branch 2`,
  );
  const [copyType, setCopyType] = useState<
    'independent' | 'live_sync' | 'settings_only'
  >('independent');
  const [includeAnimals, setIncludeAnimals] = useState(true);
  const [includeHealthAndBreeding, setIncludeHealthAndBreeding] = useState(true);
  const [includeFeedAndFodder, setIncludeFeedAndFodder] = useState(true);
  const [includeFinance, setIncludeFinance] = useState(false);

  const [tplName, setTplName] = useState('Standard Mixed Farm');
  const [tplDesc, setTplDesc] = useState('');
  const [newOwnerName, setNewOwnerName] = useState('');

  const readShareOwnerTokens = (): Record<string, string> => {
    try {
      const raw = localStorage.getItem('taf_share_owner_tokens_v1');
      return raw ? (JSON.parse(raw) as Record<string, string>) : {};
    } catch {
      return {};
    }
  };

  const saveShareOwnerToken = (code: string, ownerToken: string) => {
    try {
      const cur = readShareOwnerTokens();
      cur[code.toUpperCase()] = ownerToken;
      localStorage.setItem('taf_share_owner_tokens_v1', JSON.stringify(cur));
    } catch {
      // Ignore storage error
    }
  };

  const loadFarmShares = async () => {
    try {
      const tokens = Object.values(readShareOwnerTokens()).filter(Boolean).join(',');
      const res = await fetch(`/api/shares/by-farm/${encodeURIComponent(farmId)}`, {
        headers: tokens ? { 'x-share-owner-tokens': tokens } : undefined,
      });
      if (res.ok) {
        const json = (await res.json()) as { shares?: ShareListRow[] };
        setSharesList(json.shares || []);
      }
    } catch {
      // Offline mode
    }
  };

  useEffect(() => {
    void loadFarmShares();
  }, [farmId]);

  const buildSanitizedSnapshot = () => {
    const out: Record<string, unknown> = {};
    const effectiveSections = excludeFinancials
      ? selectedSections.filter((s) => s !== 'finance' && s !== 'sales')
      : selectedSections;

    const filterRow = (row: Record<string, unknown>): Record<string, unknown> | null => {
      if (row.farmId !== farmId) return null;
      if (selectedAnimalIds.length > 0) {
        const aId = String(row.animalId || row.damId || row.targetId || row.id || '');
        if (!selectedAnimalIds.includes(aId)) return null;
      }
      const d = String(row.date || row.startDate || row.breedingDate || row.createdAt || '');
      if (dateFrom && d && d < dateFrom) return null;
      if (dateTo && d && d > dateTo) return null;
      if (excludeFinancials) {
        const clone = { ...row };
        delete clone.purchasePrice;
        delete clone.estimatedMarketValue;
        delete clone.salePrice;
        delete clone.cost;
        delete clone.price;
        delete clone.paidAmount;
        return clone;
      }
      return row;
    };

    for (const sec of effectiveSections) {
      const rawArr = (state as unknown as Record<string, unknown>)[sec];
      if (!Array.isArray(rawArr)) continue;
      out[sec] = (rawArr as Array<Record<string, unknown>>)
        .map(filterRow)
        .filter(Boolean);
    }
    return out;
  };

  const createShare = async () => {
    setBusy(true);
    setStatusMsg('');
    try {
      const expiresAt =
        expiryDays > 0
          ? new Date(Date.now() + expiryDays * 86_400_000).toISOString()
          : '';
      const res = await fetch('/api/shares', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          farmId,
          farmName: activeFarm?.name || 'Tushar Green Agro',
          ownerUid: activeFarm?.ownerName || 'Owner',
          permission,
          mode,
          sections: selectedSections,
          animalIds: selectedAnimalIds,
          dateFrom,
          dateTo,
          excludeFinancials,
          expiresAt,
          pin: sharePin.trim() || undefined,
          recipientLabel: recipientLabel.trim() || 'Collaborator',
          snapshotData: buildSanitizedSnapshot(),
        }),
      });
      const rawCreate = await res.text();
      let json: { code?: string; ownerToken?: string; error?: string } = {};
      try {
        json = rawCreate ? (JSON.parse(rawCreate) as { code?: string; ownerToken?: string; error?: string }) : {};
      } catch {
        json = { error: `HTTP ${res.status}` };
      }
      if (!res.ok || !json.code) {
        setStatusMsg(json.error || 'Failed to create share.');
        return;
      }
      if (json.ownerToken) {
        saveShareOwnerToken(json.code, json.ownerToken);
      }
      setCreatedShareCode(json.code);
      setStatusMsg(
        bn
          ? `ইনভাইট শেয়ার কোড তৈরি হয়েছে: ${json.code}`
          : `Invite share code created: ${json.code}`,
      );
      await loadFarmShares();
    } catch {
      setStatusMsg(
        bn
          ? 'সার্ভারের সাথে সংযোগ পাওয়া যায়নি (অফলাইন)।'
          : 'Cannot reach share server offline.',
      );
    } finally {
      setBusy(false);
    }
  };

  const revokeShare = async (code: string) => {
    try {
      const ownerToken = readShareOwnerTokens()[code.toUpperCase()] || '';
      const res = await fetch(`/api/shares/${encodeURIComponent(code)}/revoke`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(ownerToken ? { 'x-share-owner-token': ownerToken } : {}),
        },
        body: JSON.stringify({ ownerToken: ownerToken || undefined }),
      });
      if (res.ok) {
        setStatusMsg(
          bn ? `শেয়ার কোড ${code} বাতিল করা হয়েছে।` : `Share ${code} revoked.`,
        );
        await loadFarmShares();
      } else {
        setStatusMsg(bn ? 'শেয়ার বাতিলের অনুমতি মেলেনি।' : 'Not authorized to revoke this share.');
      }
    } catch {
      setStatusMsg(bn ? 'বাতিল করতে সমস্যা হয়েছে।' : 'Revoke failed.');
    }
  };

  const accessSharedFarm = async () => {
    if (!joinCode.trim()) return;
    setBusy(true);
    setStatusMsg('');
    try {
      const res = await fetch(
        `/api/shares/${encodeURIComponent(joinCode.trim().toUpperCase())}/access`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            pin: joinPin.trim() || undefined,
            actor: actorName.trim() || 'Partner',
          }),
        },
      );
      const rawAccess = await res.text();
      let json: {
        code?: string;
        farmName?: string;
        permission?: string;
        mode?: string;
        sections?: string[];
        excludeFinancials?: boolean;
        data?: Record<string, unknown>;
        error?: string;
      } = {};
      try {
        json = rawAccess ? (JSON.parse(rawAccess) as typeof json) : {};
      } catch {
        json = { error: `HTTP ${res.status}` };
      }
      if (!res.ok || !json.code) {
        setJoinedData(null);
        setStatusMsg(json.error || 'Access denied.');
        return;
      }
      setJoinedData({
        code: json.code,
        farmName: json.farmName || 'Shared Farm',
        permission: json.permission || 'view',
        mode: json.mode || 'snapshot',
        sections: json.sections || [],
        excludeFinancials: Boolean(json.excludeFinancials),
        data: json.data || {},
      });
      setStatusMsg(
        bn ? 'শেয়ার্ড খামারের তথ্য লোড হয়েছে ✓' : 'Shared farm accessed ✓',
      );
    } catch {
      setStatusMsg(bn ? 'সংযোগ ব্যর্থ হয়েছে।' : 'Connection failed.');
    } finally {
      setBusy(false);
    }
  };

  const submitToSharedFarm = async () => {
    if (!joinedData || !submitTitle.trim()) return;
    setBusy(true);
    try {
      const res = await fetch(
        `/api/shares/${encodeURIComponent(joinedData.code)}/submit`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            pin: joinPin.trim() || undefined,
            actor: actorName.trim() || 'Partner',
            actionType: joinedData.permission === 'edit' || joinedData.permission === 'full' ? 'edit' : 'add',
            collection: submitCollection,
            item: {
              id: makeId('SHR'),
              farmId,
              date: todayDhaka(),
              title: submitTitle,
              diseaseName: submitTitle,
              name: submitTitle,
              details: submitDetail,
              notes: submitDetail,
              status: 'pending',
            },
          }),
        },
      );
      const rawSubmit = await res.text();
      let json: { ok?: boolean; error?: string } = {};
      try {
        json = rawSubmit ? (JSON.parse(rawSubmit) as { ok?: boolean; error?: string }) : {};
      } catch {
        json = { error: `HTTP ${res.status}` };
      }
      if (!res.ok) {
        setStatusMsg(json.error || 'Submit failed.');
        return;
      }
      setSubmitTitle('');
      setSubmitDetail('');
      setStatusMsg(bn ? 'তথ্য জমা হয়েছে ✓' : 'Submitted to shared farm ✓');
      await accessSharedFarm();
    } catch {
      setStatusMsg(bn ? 'অফলাইন বা সার্ভারে সংযোগ ব্যর্থ হয়েছে।' : 'Offline or server unreachable.');
    } finally {
      setBusy(false);
    }
  };

  const toggleSection = (sec: string) => {
    setSelectedSections((prev) =>
      prev.includes(sec) ? prev.filter((s) => s !== sec) : [...prev, sec],
    );
  };

  const shareInviteUrl = createdShareCode
    ? `${window.location.origin}/?share=${createdShareCode}`
    : '';

  return (
    <div className="space-y-4 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-bold">
          {bn
            ? 'ফার্ম শেয়ারিং, কপি ও সহযোগিতা'
            : 'Farm Sharing, Copy & Collaboration'}
        </h2>
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              ['share', bn ? 'ইনভাইট শেয়ার তৈরি' : 'Create Invite Share'],
              ['access', bn ? 'শেয়ার কোড খুলুন' : 'Open Shared Code'],
              ['copy', bn ? 'ফার্ম কপি ও টেমপ্লেট' : 'Farm Copy & Templates'],
            ] as const
          ).map(([k, lbl]) => (
            <button
              key={k}
              type="button"
              onClick={() => setTab(k)}
              className="px-3 py-1.5 rounded-xl font-medium cursor-pointer"
              style={{
                backgroundColor:
                  tab === k ? 'var(--m3-primary)' : 'var(--m3-surface-variant)',
                color: tab === k ? 'var(--m3-on-primary)' : 'var(--m3-on-surface)',
              }}
            >
              {lbl}
            </button>
          ))}
        </div>
      </div>

      {statusMsg && (
        <div
          className="rounded-xl px-3 py-2 border"
          style={{
            backgroundColor: 'var(--m3-primary-container)',
            color: 'var(--m3-on-primary-container)',
            borderColor: 'var(--m3-outline)',
          }}
        >
          {statusMsg}
        </div>
      )}

      {tab === 'share' && (
        <div className="space-y-4">
          <div
            className="rounded-2xl border p-4 space-y-3"
            style={{
              backgroundColor: 'var(--m3-surface)',
              borderColor: 'var(--m3-outline)',
            }}
          >
            <div className="font-semibold text-sm">
              {bn
                ? 'সার্ভার-যাচাইকৃত ইনভাইট শেয়ার লিংক ও QR তৈরি করুন'
                : 'Create Server-Verified Invite Share'}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
              <input
                type="text"
                value={recipientLabel}
                onChange={(e) => setRecipientLabel(e.target.value)}
                placeholder={bn ? 'প্রাপকের নাম/পদবি' : 'Recipient label'}
                className="rounded-xl border px-2.5 py-2"
                style={{
                  backgroundColor: 'var(--m3-background)',
                  borderColor: 'var(--m3-outline)',
                }}
              />
              <select
                value={permission}
                onChange={(e) =>
                  setPermission(
                    e.target.value as 'view' | 'add' | 'view_add' | 'edit' | 'full',
                  )
                }
                className="rounded-xl border px-2.5 py-2"
                style={{
                  backgroundColor: 'var(--m3-background)',
                  borderColor: 'var(--m3-outline)',
                }}
              >
                <option value="view">View Only (শুধু দেখা)</option>
                <option value="add">Add Only (শুধু নতুন যোগ)</option>
                <option value="view_add">View & Add (দেখা ও যোগ)</option>
                <option value="edit">Edit Access (সম্পাদনা)</option>
                <option value="full">Full Access (সম্পূর্ণ নিয়ন্ত্রণ)</option>
              </select>
              <select
                value={mode}
                onChange={(e) => setMode(e.target.value as 'snapshot' | 'live')}
                className="rounded-xl border px-2.5 py-2"
                style={{
                  backgroundColor: 'var(--m3-background)',
                  borderColor: 'var(--m3-outline)',
                }}
              >
                <option value="snapshot">
                  {bn ? 'Snapshot (স্থির কপি)' : 'Snapshot Share'}
                </option>
                <option value="live">
                  {bn ? 'Live Share (লাইভ কলাবোরেশন)' : 'Live Share'}
                </option>
              </select>
              <input
                type="password"
                value={sharePin}
                onChange={(e) => setSharePin(e.target.value)}
                placeholder={bn ? 'ঐচ্ছিক শেয়ার PIN' : 'Optional Share PIN'}
                className="rounded-xl border px-2.5 py-2"
                style={{
                  backgroundColor: 'var(--m3-background)',
                  borderColor: 'var(--m3-outline)',
                }}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <label className="space-y-1">
                <span>{bn ? 'তারিখ থেকে (ঐচ্ছিক)' : 'Date From'}</span>
                <input
                  type="date"
                  value={dateFrom}
                  onChange={(e) => setDateFrom(e.target.value)}
                  className="w-full rounded-xl border px-2.5 py-1.5"
                  style={{
                    backgroundColor: 'var(--m3-background)',
                    borderColor: 'var(--m3-outline)',
                  }}
                />
              </label>
              <label className="space-y-1">
                <span>{bn ? 'তারিখ পর্যন্ত' : 'Date To'}</span>
                <input
                  type="date"
                  value={dateTo}
                  onChange={(e) => setDateTo(e.target.value)}
                  className="w-full rounded-xl border px-2.5 py-1.5"
                  style={{
                    backgroundColor: 'var(--m3-background)',
                    borderColor: 'var(--m3-outline)',
                  }}
                />
              </label>
              <label className="space-y-1">
                <span>{bn ? 'মেয়াদ (দিন, ০ = সীমাহীন)' : 'Expiry (days)'}</span>
                <input
                  type="number"
                  value={expiryDays}
                  onChange={(e) => setExpiryDays(Number(e.target.value))}
                  className="w-full rounded-xl border px-2.5 py-1.5"
                  style={{
                    backgroundColor: 'var(--m3-background)',
                    borderColor: 'var(--m3-outline)',
                  }}
                />
              </label>
            </div>

            <div>
              <div className="font-medium mb-1">
                {bn ? 'শেয়ার করার সেকশন নির্বাচন করুন:' : 'Select Sections to Share:'}
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                {SHARE_SECTIONS.map((s) => (
                  <label key={s.key} className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={selectedSections.includes(s.key)}
                      onChange={() => toggleSection(s.key)}
                      className="accent-[#075E45]"
                    />
                    <span>{bn ? s.bn : s.en}</span>
                  </label>
                ))}
              </div>
            </div>

            {animals.length > 0 && (
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="font-medium">
                    {bn
                      ? 'নির্দিষ্ট পশু বাছাই (খালি রাখলে সব পশু শেয়ার হবে):'
                      : 'Specific Animals (leave empty for all):'}
                  </div>
                  {animals.length > 10 && (
                    <input
                      type="text"
                      value={animalPickerQuery}
                      onChange={(e) => setAnimalPickerQuery(e.target.value)}
                      placeholder={bn ? 'পশু খুঁজুন...' : 'Search animal...'}
                      className="rounded-lg border px-2 py-1 text-xs"
                      style={{
                        backgroundColor: 'var(--m3-background)',
                        borderColor: 'var(--m3-outline)',
                      }}
                    />
                  )}
                </div>
                <div className="flex flex-wrap gap-2 max-h-24 overflow-y-auto">
                  {animals
                    .filter((a) => {
                      const q = animalPickerQuery.trim().toLowerCase();
                      return !q || a.name.toLowerCase().includes(q) || a.id.toLowerCase().includes(q);
                    })
                    .slice(0, 40)
                    .map((a) => (
                      <label key={a.id} className="flex items-center gap-1 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={selectedAnimalIds.includes(a.id)}
                          onChange={(e) =>
                            setSelectedAnimalIds((prev) =>
                              e.target.checked
                                ? [...prev, a.id]
                                : prev.filter((x) => x !== a.id),
                            )
                          }
                          className="accent-[#075E45]"
                        />
                        <span>
                          {a.name} ({a.id})
                        </span>
                      </label>
                    ))}
                </div>
              </div>
            )}

            <label className="flex items-center gap-2 cursor-pointer font-medium">
              <input
                type="checkbox"
                checked={excludeFinancials}
                onChange={(e) => setExcludeFinancials(e.target.checked)}
                className="accent-[#075E45]"
              />
              <span>
                {bn
                  ? 'আর্থিক ও সংবেদনশীল মূল্য তথ্য বাদ দিয়ে শেয়ার করুন (Hide Financial Data)'
                  : 'Exclude Financial & Sensitive Price Data'}
              </span>
            </label>

            <button
              type="button"
              disabled={busy}
              onClick={() => void createShare()}
              className="px-4 py-2 rounded-xl font-semibold cursor-pointer disabled:opacity-50"
              style={{
                backgroundColor: 'var(--m3-primary)',
                color: 'var(--m3-on-primary)',
              }}
            >
              {busy
                ? bn
                  ? 'তৈরি হচ্ছে...'
                  : 'Creating...'
                : bn
                  ? 'সুরক্ষিত শেয়ার কোড ও QR তৈরি করুন'
                  : 'Generate Invite Share & QR'}
            </button>

            {createdShareCode && (
              <div
                className="rounded-xl border p-3 flex flex-wrap items-center gap-4"
                style={{ borderColor: 'var(--m3-outline)' }}
              >
                <QrCodeImage value={shareInviteUrl} size={130} />
                <div className="space-y-1">
                  <div className="font-bold text-sm">
                    {bn ? 'শেয়ার কোড:' : 'Share Code:'}{' '}
                    <span className="font-mono">{createdShareCode}</span>
                  </div>
                  <div className="text-[11px] break-all">{shareInviteUrl}</div>
                  <button
                    type="button"
                    onClick={() =>
                      void navigator.clipboard?.writeText(createdShareCode)
                    }
                    className="px-3 py-1 rounded-lg border cursor-pointer"
                    style={{
                      borderColor: 'var(--m3-outline)',
                      color: 'var(--m3-primary)',
                    }}
                  >
                    {bn ? 'কোড কপি করুন' : 'Copy Code'}
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Share History & Access Logs */}
          <div
            className="rounded-2xl border p-4 space-y-2"
            style={{
              backgroundColor: 'var(--m3-surface)',
              borderColor: 'var(--m3-outline)',
            }}
          >
            <div className="flex justify-between items-center">
              <span className="font-semibold text-sm">
                {bn
                  ? `শেয়ার ইতিহাস ও অ্যাক্সেস লগ (${sharesList.length})`
                  : `Share History & Access Logs (${sharesList.length})`}
              </span>
              <button
                type="button"
                onClick={() => void loadFarmShares()}
                className="cursor-pointer"
                style={{ color: 'var(--m3-primary)' }}
              >
                {bn ? 'রিফ্রেশ' : 'Refresh'}
              </button>
            </div>
            {sharesList.map((s) => (
              <div
                key={s.code}
                className="rounded-xl border p-2.5 space-y-1"
                style={{ borderColor: 'var(--m3-outline)' }}
              >
                <div className="flex flex-wrap justify-between items-center gap-2">
                  <div>
                    <b className="font-mono">{s.code}</b> — {s.recipientLabel} ({s.permission} | {s.mode})
                    {s.pinProtected && ' [PIN]'}
                    {s.revoked && (
                      <span className="ml-2 font-bold" style={{ color: 'var(--m3-error)' }}>
                        [REVOKED]
                      </span>
                    )}
                  </div>
                  {!s.revoked && (
                    <button
                      type="button"
                      onClick={() => void revokeShare(s.code)}
                      className="px-2.5 py-1 rounded-lg border cursor-pointer"
                      style={{ borderColor: 'var(--m3-error)', color: 'var(--m3-error)' }}
                    >
                      {bn ? 'বাতিল (Revoke)' : 'Revoke Access'}
                    </button>
                  )}
                </div>
                {s.accessLogs.length > 0 && (
                  <div className="text-[11px]" style={{ color: 'var(--m3-on-surface-variant)' }}>
                    {bn ? 'সর্বশেষ অ্যাক্সেস:' : 'Latest access:'}{' '}
                    {s.accessLogs
                      .slice(0, 3)
                      .map((l) => `${l.actor} (${l.action} @ ${l.timestamp.slice(0, 16)})`)
                      .join(' • ')}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'access' && (
        <div
          className="rounded-2xl border p-4 space-y-3"
          style={{
            backgroundColor: 'var(--m3-surface)',
            borderColor: 'var(--m3-outline)',
          }}
        >
          <div className="font-semibold text-sm">
            {bn
              ? 'ইনভাইট কোড দিয়ে অন্যের খামার দেখুন বা তথ্য যোগ করুন'
              : 'Access Shared Farm by Invite Code'}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
            <input
              type="text"
              value={joinCode}
              onChange={(e) => setJoinCode(e.target.value)}
              placeholder={bn ? 'শেয়ার কোড (যেমন A1B2C3D4E5)' : 'Share Code'}
              className="rounded-xl border px-2.5 py-2 font-mono uppercase"
              style={{
                backgroundColor: 'var(--m3-background)',
                borderColor: 'var(--m3-outline)',
              }}
            />
            <input
              type="password"
              value={joinPin}
              onChange={(e) => setJoinPin(e.target.value)}
              placeholder={bn ? 'শেয়ার PIN (থাকলে)' : 'Share PIN (if any)'}
              className="rounded-xl border px-2.5 py-2"
              style={{
                backgroundColor: 'var(--m3-background)',
                borderColor: 'var(--m3-outline)',
              }}
            />
            <input
              type="text"
              value={actorName}
              onChange={(e) => setActorName(e.target.value)}
              placeholder={bn ? 'আপনার নাম' : 'Your name'}
              className="rounded-xl border px-2.5 py-2"
              style={{
                backgroundColor: 'var(--m3-background)',
                borderColor: 'var(--m3-outline)',
              }}
            />
            <button
              type="button"
              disabled={busy}
              onClick={() => void accessSharedFarm()}
              className="px-4 py-2 rounded-xl font-semibold cursor-pointer"
              style={{
                backgroundColor: 'var(--m3-primary)',
                color: 'var(--m3-on-primary)',
              }}
            >
              {bn ? 'প্রবেশ করুন' : 'Open Shared Farm'}
            </button>
          </div>

          {joinedData && (
            <div className="space-y-3 pt-2 border-t" style={{ borderColor: 'var(--m3-outline)' }}>
              <div className="font-bold text-sm">
                {joinedData.farmName} — Permission: {joinedData.permission} ({joinedData.mode})
              </div>

              {joinedData.permission !== 'view' && (
                <div className="rounded-xl border p-3 space-y-2" style={{ borderColor: 'var(--m3-outline)' }}>
                  <div className="font-semibold">
                    {bn ? 'সহযোগী হিসেবে রেকর্ড যোগ/আপডেট করুন' : 'Submit Record to Shared Farm'}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                    <select
                      value={submitCollection}
                      onChange={(e) => setSubmitCollection(e.target.value)}
                      className="rounded-xl border px-2 py-1.5"
                      style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
                    >
                      {(joinedData.sections.length > 0
                        ? joinedData.sections
                        : ['health', 'tasks', 'animals']
                      ).map((sec) => (
                        <option key={sec} value={sec}>
                          {sec}
                        </option>
                      ))}
                    </select>
                    <input
                      type="text"
                      value={submitTitle}
                      onChange={(e) => setSubmitTitle(e.target.value)}
                      placeholder={bn ? 'শিরোনাম / নাম *' : 'Title / Name *'}
                      className="rounded-xl border px-2 py-1.5"
                      style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
                    />
                    <input
                      type="text"
                      value={submitDetail}
                      onChange={(e) => setSubmitDetail(e.target.value)}
                      placeholder={bn ? 'নোট / বিবরণ' : 'Details'}
                      className="rounded-xl border px-2 py-1.5"
                      style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
                    />
                    <button
                      type="button"
                      onClick={() => void submitToSharedFarm()}
                      className="px-3 py-1.5 rounded-xl font-semibold cursor-pointer"
                      style={{ backgroundColor: 'var(--m3-primary)', color: 'var(--m3-on-primary)' }}
                    >
                      {bn ? 'সার্ভারে জমা দিন' : 'Submit'}
                    </button>
                  </div>
                </div>
              )}

              {joinedData.permission === 'add' ? (
                <p style={{ color: 'var(--m3-on-surface-variant)' }}>
                  {bn
                    ? 'Add-Only অনুমতি থাকায় বিদ্যমান খামার তথ্য প্রদর্শন করা হচ্ছে না।'
                    : 'View hidden because this invite has Add-Only permission.'}
                </p>
              ) : (
                <div className="space-y-2">
                  {Object.entries(joinedData.data).map(([col, rows]) => {
                    const arr = Array.isArray(rows)
                      ? (rows as Array<Record<string, unknown>>)
                      : [];
                    return (
                      <div
                        key={col}
                        className="rounded-xl border p-2.5 space-y-1"
                        style={{ borderColor: 'var(--m3-outline)' }}
                      >
                        <div className="flex justify-between items-center">
                          <span className="font-semibold">
                            {col} ({arr.length})
                          </span>
                          {arr.length > 0 && (
                            <button
                              type="button"
                              onClick={() => {
                                onMergeSharedRecords(col, arr);
                                setStatusMsg(
                                  bn
                                    ? `${col} থেকে ${arr.length}টি রেকর্ড বর্তমান খামারে আমদানি করা হয়েছে।`
                                    : `Imported ${arr.length} rows from ${col}.`,
                                );
                              }}
                              className="px-2.5 py-1 rounded-lg border cursor-pointer"
                              style={{ borderColor: 'var(--m3-outline)', color: 'var(--m3-primary)' }}
                            >
                              {bn ? 'নিজ খামারে ইম্পোর্ট করুন' : 'Import to My Farm'}
                            </button>
                          )}
                        </div>
                        <pre className="text-[10px] max-h-28 overflow-auto whitespace-pre-wrap">
                          {JSON.stringify(arr.slice(0, 5), null, 2)}
                        </pre>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {tab === 'copy' && (
        <div className="space-y-4">
          {/* Editable Farm Copy */}
          <div
            className="rounded-2xl border p-4 space-y-3"
            style={{
              backgroundColor: 'var(--m3-surface)',
              borderColor: 'var(--m3-outline)',
            }}
          >
            <div className="font-semibold text-sm">
              {bn
                ? 'Editable Farm Copy (আলাদা/লাইভ/সেটিংস কপি)'
                : 'Editable Farm Copy & Cloning'}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <input
                type="text"
                value={copyName}
                onChange={(e) => setCopyName(e.target.value)}
                placeholder={bn ? 'নতুন খামারের নাম' : 'New Farm Name'}
                className="rounded-xl border px-2.5 py-2"
                style={{
                  backgroundColor: 'var(--m3-background)',
                  borderColor: 'var(--m3-outline)',
                }}
              />
              <select
                value={copyType}
                onChange={(e) =>
                  setCopyType(
                    e.target.value as 'independent' | 'live_sync' | 'settings_only',
                  )
                }
                className="rounded-xl border px-2.5 py-2"
                style={{
                  backgroundColor: 'var(--m3-background)',
                  borderColor: 'var(--m3-outline)',
                }}
              >
                <option value="independent">
                  {bn
                    ? 'Independent Copy (মূল খামারে প্রভাব ফেলবে না)'
                    : 'Independent Copy'}
                </option>
                <option value="live_sync">
                  {bn ? 'Live Sync Copy (মূল খামারের সাথে সংযুক্ত)' : 'Live Sync Copy'}
                </option>
                <option value="settings_only">
                  {bn
                    ? 'Settings-Only Copy (শুধু খাদ্য সূত্র ও কাঠামো)'
                    : 'Settings-Only Copy'}
                </option>
              </select>
            </div>
            {copyType !== 'settings_only' && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <label className="flex items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={includeAnimals}
                    onChange={(e) => setIncludeAnimals(e.target.checked)}
                    className="accent-[#075E45]"
                  />
                  <span>{bn ? 'পশু ও ওজন' : 'Animals & Weights'}</span>
                </label>
                <label className="flex items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={includeHealthAndBreeding}
                    onChange={(e) => setIncludeHealthAndBreeding(e.target.checked)}
                    className="accent-[#075E45]"
                  />
                  <span>{bn ? 'স্বাস্থ্য ও প্রজনন' : 'Health & Breeding'}</span>
                </label>
                <label className="flex items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={includeFeedAndFodder}
                    onChange={(e) => setIncludeFeedAndFodder(e.target.checked)}
                    className="accent-[#075E45]"
                  />
                  <span>{bn ? 'খাদ্য ও সূত্র' : 'Feed & Formulas'}</span>
                </label>
                <label className="flex items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={includeFinance}
                    onChange={(e) => setIncludeFinance(e.target.checked)}
                    className="accent-[#075E45]"
                  />
                  <span>{bn ? 'আর্থিক হিসাব' : 'Finance'}</span>
                </label>
              </div>
            )}
            <button
              type="button"
              onClick={() => {
                if (!copyName.trim()) return;
                if (copyType === 'live_sync') {
                  onCreateLiveSyncCopy(farmId, copyName.trim());
                } else {
                  onCreateIndependentCopy(farmId, copyName.trim(), {
                    settingsOnly: copyType === 'settings_only',
                    includeAnimals,
                    includeHealthAndBreeding,
                    includeFeedAndFodder,
                    includeFinance,
                  });
                }
                setStatusMsg(
                  bn
                    ? `নতুন খামার কপি "${copyName.trim()}" তৈরি ও সক্রিয় করা হয়েছে ✓`
                    : `Created & activated farm copy "${copyName.trim()}" ✓`,
                );
              }}
              className="px-4 py-2 rounded-xl font-semibold cursor-pointer"
              style={{
                backgroundColor: 'var(--m3-primary)',
                color: 'var(--m3-on-primary)',
              }}
            >
              {bn ? 'খামার কপি তৈরি করুন' : 'Create Farm Copy'}
            </button>
          </div>

          {/* Farm Templates */}
          <div
            className="rounded-2xl border p-4 space-y-3"
            style={{
              backgroundColor: 'var(--m3-surface)',
              borderColor: 'var(--m3-outline)',
            }}
          >
            <div className="font-semibold text-sm">
              {bn
                ? 'ফার্ম টেমপ্লেট (সংরক্ষণ, প্রয়োগ, Export / Import)'
                : 'Farm Templates (Save, Apply, Export & Import)'}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <input
                type="text"
                value={tplName}
                onChange={(e) => setTplName(e.target.value)}
                placeholder={bn ? 'টেমপ্লেটের নাম' : 'Template Name'}
                className="rounded-xl border px-2.5 py-2"
                style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
              />
              <input
                type="text"
                value={tplDesc}
                onChange={(e) => setTplDesc(e.target.value)}
                placeholder={bn ? 'বিবরণ' : 'Description'}
                className="rounded-xl border px-2.5 py-2"
                style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
              />
              <button
                type="button"
                onClick={() => {
                  if (!tplName.trim()) return;
                  onSaveTemplate({
                    id: makeId('TPL'),
                    name: tplName.trim(),
                    description: tplDesc,
                    createdAt: nowDhakaIso(),
                    species: state.speciesCatalog.filter((s) => s.isCustom),
                    feedFormulas: state.feedFormulas.filter((f) => f.farmId === farmId),
                    budgets: state.budgets.filter((b) => b.farmId === farmId),
                  });
                  setStatusMsg(bn ? 'টেমপ্লেট সংরক্ষিত ✓' : 'Template saved ✓');
                }}
                className="px-4 py-2 rounded-xl font-semibold cursor-pointer"
                style={{ backgroundColor: 'var(--m3-primary)', color: 'var(--m3-on-primary)' }}
              >
                {bn ? 'বর্তমান সেটআপ টেমপ্লেট হিসেবে রাখুন' : 'Save Current as Template'}
              </button>
            </div>

            <label className="inline-block px-3 py-1.5 rounded-xl border cursor-pointer" style={{ borderColor: 'var(--m3-outline)', color: 'var(--m3-primary)' }}>
              {bn ? 'টেমপ্লেট JSON ইম্পোর্ট করুন' : 'Import Template JSON'}
              <input
                type="file"
                accept="application/json"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  file.text().then((txt) => {
                    const parsed = JSON.parse(txt) as FarmTemplate;
                    if (parsed.name) {
                      onImportTemplate({ ...parsed, id: makeId('TPL') });
                      setStatusMsg(bn ? 'টেমপ্লেট ইম্পোর্ট সফল ✓' : 'Template imported ✓');
                    }
                  }).catch(() => setStatusMsg('Invalid template JSON'));
                }}
              />
            </label>

            {state.templates.map((t) => (
              <div
                key={t.id}
                className="flex flex-wrap justify-between items-center border-t pt-2 gap-2"
                style={{ borderColor: 'var(--m3-outline)' }}
              >
                <div>
                  <b>{t.name}</b> — {t.feedFormulas.length} formulas, {t.budgets.length} budgets
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onApplyTemplate(t);
                      setStatusMsg(bn ? 'টেমপ্লেট প্রয়োগ হয়েছে ✓' : 'Template applied ✓');
                    }}
                    className="px-2.5 py-1 rounded-lg border cursor-pointer"
                    style={{ borderColor: 'var(--m3-outline)', color: 'var(--m3-primary)' }}
                  >
                    {bn ? 'প্রয়োগ' : 'Apply'}
                  </button>
                  <button
                    type="button"
                    onClick={() => exportJsonFile(t, `${t.name.replace(/\s+/g, '_')}_template.json`)}
                    className="px-2.5 py-1 rounded-lg border cursor-pointer"
                    style={{ borderColor: 'var(--m3-outline)' }}
                  >
                    JSON
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* Ownership Transfer */}
          <div
            className="rounded-2xl border p-4 space-y-2"
            style={{
              backgroundColor: 'var(--m3-surface)',
              borderColor: 'var(--m3-outline)',
            }}
          >
            <div className="font-semibold text-sm">
              {bn ? 'মালিকানা হস্তান্তর (Ownership Transfer)' : 'Farm Ownership Transfer'}
            </div>
            <p style={{ color: 'var(--m3-on-surface-variant)' }}>
              {bn ? 'বর্তমান মালিক:' : 'Current Owner:'}{' '}
              <b>{activeFarm?.ownerName || 'Tushar'}</b>
            </p>
            <div className="flex flex-wrap gap-2">
              <input
                type="text"
                value={newOwnerName}
                onChange={(e) => setNewOwnerName(e.target.value)}
                placeholder={bn ? 'নতুন মালিকের নাম' : 'New Owner Name'}
                className="flex-1 min-w-0 w-full sm:w-auto sm:min-w-[200px] rounded-xl border px-2.5 py-2"
                style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
              />
              <button
                type="button"
                disabled={state.security.activeRole !== 'admin'}
                onClick={() => {
                  if (!newOwnerName.trim()) return;
                  onTransferOwnership(farmId, newOwnerName.trim());
                  setNewOwnerName('');
                  setStatusMsg(bn ? 'মালিকানা হস্তান্তর সম্পন্ন ✓' : 'Ownership transferred ✓');
                }}
                className="px-4 py-2 rounded-xl font-semibold cursor-pointer disabled:opacity-40"
                style={{ backgroundColor: 'var(--m3-error)', color: '#ffffff' }}
              >
                {bn ? 'মালিকানা হস্তান্তর (Admin Only)' : 'Transfer Ownership'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
