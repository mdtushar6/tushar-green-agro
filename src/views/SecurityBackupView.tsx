import { useState } from 'react';
import { Archive, FileSpreadsheet, Fingerprint, KeyRound, Lock, ShieldCheck, Trash2 } from 'lucide-react';
import { nowDhakaIso, parseDelimitedImport, todayDhaka } from '../data/farmCalculators';
import {
  getSecurityStatusSnapshot,
  sanitizeSnapshotForExport,
  toggleBiometricAppLock,
} from '../data/farmSecurity';
import {
  exportEncryptedZipBackup,
  exportJsonFile,
  exportRowsToCsv,
  generateNextAnimalIdentity,
  getSpeciesCode,
  importZipBackup,
  makeId,
  normalizeLoadedSnapshot,
  readPreviousSnapshot,
} from '../data/farmStore';
import type {
  AnimalRecord,
  FarmProfile,
  FarmStateSnapshot,
  FinanceTx,
  SecurityConfig,
  UserRole,
} from '../data/farmTypes';
import { ChangeSecurityPinCard } from '../components/SecurityPinModal';
import { TgaProgressIndicator } from '../components/TgaBrandSystem';

interface SecurityBackupViewProps {
  state: FarmStateSnapshot;
  onSwitchFarm: (farmId: string) => void;
  onSaveFarm: (farm: FarmProfile, isEdit: boolean) => void;
  onUpdateSecurity: (sec: SecurityConfig) => void;
  onOpenCreatePin: () => void;
  onOpenRecoverPin: () => void;
  onRestoreTrashItem: (trashId: string) => void;
  onPurgeTrashItem: (trashId: string, label: string) => void;
  onManualBackup: () => void;
  onToggleAutoBackup: (enabled: boolean) => void;
  onRestoreFullSnapshot: (snap: FarmStateSnapshot, note: string) => void;
  onFactoryResetData: () => void;
  onImportAnimalsBulk?: (animals: AnimalRecord[], updatedCounters: Record<string, number>) => void;
  onImportFinanceBulk?: (txs: FinanceTx[]) => void;
}

async function compressLogo(file: File): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('logo'));
      el.src = url;
    });
    const canvas = document.createElement('canvas');
    const max = 240;
    const scale = Math.min(1, max / Math.max(img.width, img.height));
    canvas.width = Math.round(img.width * scale);
    canvas.height = Math.round(img.height * scale);
    canvas.getContext('2d')?.drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/jpeg', 0.82);
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function SecurityBackupView({
  state,
  onSwitchFarm,
  onSaveFarm,
  onUpdateSecurity,
  onOpenCreatePin,
  onOpenRecoverPin,
  onRestoreTrashItem,
  onPurgeTrashItem,
  onManualBackup,
  onToggleAutoBackup,
  onRestoreFullSnapshot,
  onFactoryResetData,
  onImportAnimalsBulk,
  onImportFinanceBulk,
}: SecurityBackupViewProps) {
  const bn = state.language === 'bn';
  const activeFarm = state.farms.find((f) => f.id === state.activeFarmId);

  const [newFarmName, setNewFarmName] = useState('');
  const [newFarmAddress, setNewFarmAddress] = useState('');
  const [newFarmOwner, setNewFarmOwner] = useState('Tushar');
  const [editProfileName, setEditProfileName] = useState(activeFarm?.name || '');
  const [editProfileAddr, setEditProfileAddr] = useState(activeFarm?.address || '');
  const [refreshTick, setRefreshTick] = useState(0);

  const [pendingRestoreSnap, setPendingRestoreSnap] = useState<{
    snap: FarmStateSnapshot;
    note: string;
  } | null>(null);
  const [msg, setMsg] = useState('');
  const [csvTarget, setCsvTarget] = useState<'animals' | 'finance'>('animals');
  const [csvText, setCsvText] = useState('');
  const [csvSummary, setCsvSummary] = useState('');
  const [zipPassphrase, setZipPassphrase] = useState('');
  const [zipBusy, setZipBusy] = useState(false);
  const [restoreBusy, setRestoreBusy] = useState(false);
  const [pendingZipRestoreBuffer, setPendingZipRestoreBuffer] = useState<{
    buffer: ArrayBuffer;
    fileName: string;
    passphrase: string;
  } | null>(null);

  // Read isolated PBKDF2 PIN vault status safely without exposing secrets
  const pinStatus = getSecurityStatusSnapshot();
  void refreshTick;

  const exportFarmSpecificJson = (farmId: string, farmName: string) => {
    const pick = <T extends { farmId: string }>(arr: T[]) =>
      arr.filter((x) => x.farmId === farmId);
    const payload = {
      exportedAt: nowDhakaIso(),
      farm: state.farms.find((f) => f.id === farmId),
      animals: pick(state.animals),
      breeding: pick(state.breeding),
      health: pick(state.health),
      vaccinations: pick(state.vaccinations),
      deworming: pick(state.deworming),
      weights: pick(state.weights),
      documents: pick(state.documents),
      feedFormulas: pick(state.feedFormulas),
      feedLogs: pick(state.feedLogs),
      fodderPlots: pick(state.fodderPlots),
      fodderOperations: pick(state.fodderOperations),
      silage: pick(state.silage),
      poultryBatches: pick(state.poultryBatches),
      poultryDailyLogs: pick(state.poultryDailyLogs),
      eggLogs: pick(state.eggLogs),
      incubatorBatches: pick(state.incubatorBatches),
      dairyLogs: pick(state.dairyLogs),
      finance: pick(state.finance),
      budgets: pick(state.budgets),
      sales: pick(state.sales),
      inventory: pick(state.inventory),
      workers: pick(state.workers),
      tasks: pick(state.tasks),
      reminders: pick(state.reminders),
    };
    exportJsonFile(
      payload,
      `${farmName.replace(/\s+/g, '_')}_${todayDhaka()}.json`,
    );
  };

  const handleToggleBiometric = async () => {
    const nextEnabled = !pinStatus.biometricEnabled;
    const res = await toggleBiometricAppLock(nextEnabled);
    if (!res.ok) {
      setMsg(res.error || 'Biometric update failed');
      return;
    }
    setRefreshTick((t) => t + 1);
    onUpdateSecurity({ ...state.security, biometricEnabled: nextEnabled });
    setMsg(
      nextEnabled
        ? bn
          ? 'ফিঙ্গারপ্রিন্ট / বায়োমেট্রিক অ্যাপ লক সক্রিয় ✓ (Edit/Delete-এ এখনো PIN বাধ্যতামূলক)'
          : 'Biometric app unlock enabled ✓ (PIN still mandatory for Edit/Delete)'
        : bn
          ? 'বায়োমেট্রিক অ্যাপ লক বন্ধ করা হয়েছে।'
          : 'Biometric app unlock disabled.',
    );
  };

  return (
    <div className="space-y-4 text-xs">
      <h2 className="text-lg font-bold">
        {bn
          ? 'নিরাপত্তা ও প্রাইভেসি, মাল্টি-ফার্ম, Recycle Bin ও ব্যাকআপ'
          : 'Security & Privacy, Multi-Farm, Recycle Bin & Backup'}
      </h2>

      {msg && (
        <div
          className="rounded-xl px-3 py-2 border font-medium"
          style={{
            backgroundColor: 'var(--m3-primary-container)',
            color: 'var(--m3-on-primary-container)',
            borderColor: 'var(--m3-outline)',
          }}
        >
          {msg}
        </div>
      )}

      {/* Security & Privacy Control Center (Sections 7–15) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div
          className="rounded-2xl border p-5 space-y-3.5"
          style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}
        >
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div
                className="w-9 h-9 rounded-xl flex items-center justify-center"
                style={{
                  backgroundColor: 'var(--m3-primary-container)',
                  color: 'var(--m3-primary)',
                }}
              >
                <Lock className="w-5 h-5" />
              </div>
              <div>
                <div className="font-bold text-sm">
                  {bn ? 'মাস্টার Security PIN ও সুরক্ষা অবস্থা' : 'Master Security PIN & Privacy'}
                </div>
                <div className="text-[11px]" style={{ color: 'var(--m3-on-surface-variant)' }}>
                  PBKDF2-SHA256 (120,000 iterations) + Persistent Exponential Lockout
                </div>
              </div>
            </div>
            <span
              className="px-2.5 py-1 rounded-lg text-[11px] font-bold shrink-0"
              style={{
                backgroundColor: pinStatus.pinSet
                  ? 'var(--m3-primary-container)'
                  : 'var(--m3-error-container)',
                color: pinStatus.pinSet ? 'var(--m3-primary)' : 'var(--m3-error)',
              }}
            >
              {pinStatus.pinSet
                ? bn
                  ? 'PIN সেট করা আছে ✓'
                  : 'PIN Configured ✓'
                : bn
                  ? 'PIN সেট নেই'
                  : 'PIN Not Set'}
            </span>
          </div>

          {/* Mandatory Non-Disable Rule Banner */}
          <div
            className="rounded-xl border p-3 space-y-1 text-[11px]"
            style={{
              backgroundColor: 'var(--m3-background)',
              borderColor: 'var(--m3-outline)',
            }}
          >
            <div className="font-semibold flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 shrink-0" style={{ color: 'var(--m3-primary)' }} />
              {bn
                ? 'বাধ্যতামূলক Edit ও Delete PIN সুরক্ষা (বন্ধ করা যাবে না)'
                : 'Mandatory Edit & Delete PIN Protection (Cannot be Disabled)'}
            </div>
            <p style={{ color: 'var(--m3-on-surface-variant)' }}>
              {bn
                ? 'নতুন তথ্য যোগ করতে PIN লাগবে না। কিন্তু যেকোনো বিদ্যমান তথ্য Edit, Delete, Backup Restore, Data Reset বা সেটিংস পরিবর্তনে অবশ্যই Security PIN দিতে হবে। একবার PIN সেট হলে কোনো Toggle দিয়ে এটি বন্ধ করা যাবে না।'
                : 'Adding new records works freely. Modifying, deleting, restoring, or changing critical settings always enforces verified Master PIN with no bypass toggle.'}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2 tabular-nums">
            <div
              className="rounded-xl border p-2.5"
              style={{ borderColor: 'var(--m3-outline)', backgroundColor: 'var(--m3-background)' }}
            >
              <div style={{ color: 'var(--m3-on-surface-variant)' }}>
                {bn ? 'মোট ব্যর্থ PIN চেষ্টা' : 'Total Failed Attempts'}
              </div>
              <div className="text-base font-bold mt-0.5">{pinStatus.totalFailedCount}</div>
            </div>
            <div
              className="rounded-xl border p-2.5"
              style={{ borderColor: 'var(--m3-outline)', backgroundColor: 'var(--m3-background)' }}
            >
              <div style={{ color: 'var(--m3-on-surface-variant)' }}>
                {bn ? 'লকআউট অবস্থা' : 'Cooldown Status'}
              </div>
              <div className="text-base font-bold mt-0.5">
                {pinStatus.remainingLockSeconds > 0
                  ? `${pinStatus.remainingLockSeconds}s`
                  : bn
                    ? 'স্বাভাবিক'
                    : 'Normal'}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {!pinStatus.pinSet ? (
              <button
                type="button"
                onClick={onOpenCreatePin}
                className="px-4 py-2 rounded-xl font-semibold cursor-pointer"
                style={{ backgroundColor: 'var(--m3-primary)', color: 'var(--m3-on-primary)' }}
              >
                + Create Security PIN
              </button>
            ) : (
              <button
                type="button"
                onClick={onOpenRecoverPin}
                className="px-3.5 py-2 rounded-xl border font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                style={{ borderColor: 'var(--m3-outline)', color: 'var(--m3-primary)' }}
              >
                <KeyRound className="w-3.5 h-3.5" />
                {bn ? 'PIN ভুলে গেছেন? / Recover PIN' : 'Forgot / Recover PIN'}
              </button>
            )}
          </div>

          {/* App Startup Lock, Auto Lock & Optional Fingerprint App Unlock */}
          <div
            className="pt-2 border-t space-y-2.5"
            style={{ borderColor: 'var(--m3-outline)' }}
          >
            <label className="flex items-center justify-between gap-2 cursor-pointer">
              <div>
                <div className="font-semibold">
                  {bn ? 'App Startup Lock (অ্যাপ খোলার সময় PIN)' : 'App Startup Lock'}
                </div>
                <div className="text-[11px]" style={{ color: 'var(--m3-on-surface-variant)' }}>
                  {bn
                    ? 'অ্যাপ চালু হলে মাস্টার PIN ছাড়া খোলা যাবে না'
                    : 'Require Master PIN whenever opening the app'}
                </div>
              </div>
              <input
                type="checkbox"
                checked={state.security.appLockEnabled}
                onChange={(e) => {
                  if (!pinStatus.pinSet && e.target.checked) {
                    onOpenCreatePin();
                    return;
                  }
                  onUpdateSecurity({
                    ...state.security,
                    appLockEnabled: e.target.checked,
                  });
                }}
                className="w-4 h-4 accent-[#075E45]"
              />
            </label>

            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold">
                {bn ? 'স্বয়ংক্রিয় লক সময় (Auto Lock):' : 'Auto Lock Timeout:'}
              </span>
              <select
                value={state.security.autoLockMinutes}
                onChange={(e) =>
                  onUpdateSecurity({
                    ...state.security,
                    autoLockMinutes: Number(e.target.value),
                  })
                }
                className="rounded-xl border px-2.5 py-1.5"
                style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
              >
                <option value={0}>{bn ? 'বন্ধ' : 'Off'}</option>
                <option value={1}>1 min</option>
                <option value={5}>5 min</option>
                <option value={15}>15 min</option>
                <option value={30}>30 min</option>
              </select>
            </div>

            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <Fingerprint className="w-4 h-4" style={{ color: 'var(--m3-primary)' }} />
                <div>
                  <div className="font-semibold">
                    {bn ? 'ফিঙ্গারপ্রিন্ট অ্যাপ আনলক (ঐচ্ছিক)' : 'Fingerprint App Unlock (Optional)'}
                  </div>
                  <div className="text-[11px]" style={{ color: 'var(--m3-on-surface-variant)' }}>
                    {pinStatus.biometricSupported
                      ? bn
                        ? 'শুধু অ্যাপ আনলকে ব্যবহার হয়; Edit/Delete-এ PIN আবশ্যক'
                        : 'App unlock only; Edit/Delete still require PIN'
                      : bn
                        ? 'এই ব্রাউজারে বায়োমেট্রিক হার্ডওয়্যার পাওয়া যায়নি'
                        : 'Biometric hardware unavailable in this browser'}
                  </div>
                </div>
              </div>
              <button
                type="button"
                disabled={!pinStatus.biometricSupported}
                onClick={() => void handleToggleBiometric()}
                className="px-3 py-1 rounded-lg border font-semibold disabled:opacity-40 cursor-pointer"
                style={{
                  borderColor: 'var(--m3-outline)',
                  backgroundColor: pinStatus.biometricEnabled
                    ? 'var(--m3-primary-container)'
                    : 'transparent',
                  color: 'var(--m3-primary)',
                }}
              >
                {pinStatus.biometricEnabled ? 'On' : 'Enable'}
              </button>
            </div>
          </div>

          {/* Role Switch (PIN Protected) */}
          <div className="pt-2 border-t space-y-2" style={{ borderColor: 'var(--m3-outline)' }}>
            <div className="font-semibold">
              {bn ? 'ব্যবহারকারীর ভূমিকা (Role Access Control):' : 'Active Role Access:'}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {(
                [
                  ['admin', bn ? 'Admin (সম্পূর্ণ)' : 'Admin (Full)'],
                  ['manager', bn ? 'Manager (পরিচালনা)' : 'Manager'],
                  ['worker', bn ? 'Worker (এন্ট্রি)' : 'Worker'],
                ] as Array<[UserRole, string]>
              ).map(([role, label]) => (
                <label
                  key={role}
                  className="flex items-center gap-2 rounded-xl border p-2 cursor-pointer"
                  style={{
                    borderColor:
                      state.security.activeRole === role
                        ? 'var(--m3-primary)'
                        : 'var(--m3-outline)',
                  }}
                >
                  <input
                    type="radio"
                    name="activeRole"
                    checked={state.security.activeRole === role}
                    onChange={() =>
                      onUpdateSecurity({ ...state.security, activeRole: role })
                    }
                    className="accent-[#075E45]"
                  />
                  <span>{label}</span>
                </label>
              ))}
            </div>
          </div>
        </div>

        {/* Change Security PIN Card (Matches Screenshot 4) */}
        <ChangeSecurityPinCard
          bn={bn}
          onPinChanged={() => {
            setRefreshTick((t) => t + 1);
          }}
        />
      </div>

      {/* Security Activity History */}
      {pinStatus.securityActivity.length > 0 && (
        <div
          className="rounded-2xl border p-4 space-y-2"
          style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}
        >
          <div className="font-semibold text-sm">
            {bn
              ? `সিকিউরিটি অ্যাক্টিভিটি ইতিহাস (${pinStatus.securityActivity.length})`
              : `Security Activity History (${pinStatus.securityActivity.length})`}
          </div>
          <div className="space-y-1 max-h-40 overflow-y-auto text-[11px] tabular-nums">
            {pinStatus.securityActivity.slice(0, 20).map((s) => (
              <div
                key={s.id}
                className="border-b py-1 flex flex-wrap justify-between gap-2"
                style={{ borderColor: 'var(--m3-outline)' }}
              >
                <span>
                  <b>[{s.event}]</b> {s.detail}
                </span>
                <span style={{ color: 'var(--m3-on-surface-variant)' }}>
                  {s.timestamp.slice(0, 16)}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Multi-Farm Switcher & Management */}
      <div
        className="rounded-2xl border p-4 space-y-3"
        style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}
      >
        <div className="font-semibold text-sm">
          {bn
            ? `একাধিক খামার পরিচালনা (${state.farms.length})`
            : `Multi-Farm Management (${state.farms.length})`}
        </div>

        <div className="space-y-2">
          {state.farms.map((f) => {
            const isActive = f.id === state.activeFarmId;
            return (
              <div
                key={f.id}
                className="rounded-xl border p-2.5 flex flex-wrap items-center justify-between gap-2"
                style={{
                  borderColor: isActive ? 'var(--m3-primary)' : 'var(--m3-outline)',
                  backgroundColor: isActive
                    ? 'var(--m3-primary-container)'
                    : 'var(--m3-background)',
                }}
              >
                <div className="flex items-center gap-2.5">
                  {f.logoDataUrl && (
                    <img
                      src={f.logoDataUrl}
                      alt={f.name}
                      className="w-8 h-8 rounded-lg object-cover"
                    />
                  )}
                  <div>
                    <div className="font-bold">
                      {f.name} {isActive && (bn ? '(সক্রিয়)' : '(Active)')}
                    </div>
                    <div className="text-[11px]">
                      {f.address} | {bn ? 'মালিক:' : 'Owner:'} {f.ownerName}
                    </div>
                  </div>
                </div>
                <div className="flex gap-1.5">
                  {!isActive && (
                    <button
                      type="button"
                      onClick={() => {
                        onSwitchFarm(f.id);
                        setEditProfileName(f.name);
                        setEditProfileAddr(f.address);
                      }}
                      className="px-3 py-1 rounded-lg font-semibold cursor-pointer"
                      style={{
                        backgroundColor: 'var(--m3-primary)',
                        color: 'var(--m3-on-primary)',
                      }}
                    >
                      {bn ? 'চালু করুন' : 'Switch'}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => exportFarmSpecificJson(f.id, f.name)}
                    className="px-2.5 py-1 rounded-lg border bg-white text-black cursor-pointer"
                  >
                    {bn ? 'আলাদা ব্যাকআপ' : 'Farm JSON'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* Edit Active Farm (PIN-Protected) */}
        {activeFarm && state.security.activeRole === 'admin' && (
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-2 pt-2 border-t" style={{ borderColor: 'var(--m3-outline)' }}>
            <input
              type="text"
              value={editProfileName}
              onChange={(e) => setEditProfileName(e.target.value)}
              placeholder={bn ? 'খামারের নাম' : 'Farm Name'}
              className="rounded-xl border px-2.5 py-1.5"
              style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
            />
            <input
              type="text"
              value={editProfileAddr}
              onChange={(e) => setEditProfileAddr(e.target.value)}
              placeholder={bn ? 'ঠিকানা' : 'Address'}
              className="rounded-xl border px-2.5 py-1.5"
              style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
            />
            <label className="rounded-xl border px-2.5 py-1.5 text-center cursor-pointer" style={{ borderColor: 'var(--m3-outline)' }}>
              {bn ? 'খামারের লোগো আপলোড' : 'Upload Farm Logo'}
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  compressLogo(file)
                    .then((logoDataUrl) => {
                      onSaveFarm({ ...activeFarm, logoDataUrl }, true);
                      setMsg(bn ? 'PIN যাচাইয়ের পর লোগো আপডেট হবে' : 'Logo change awaiting PIN verification');
                    })
                    .catch(() => setMsg('Logo upload failed'));
                }}
              />
            </label>
            <button
              type="button"
              onClick={() => {
                onSaveFarm(
                  {
                    ...activeFarm,
                    name: editProfileName.trim() || activeFarm.name,
                    address: editProfileAddr.trim(),
                  },
                  true,
                );
              }}
              className="px-3 py-1.5 rounded-xl font-semibold cursor-pointer"
              style={{ backgroundColor: 'var(--m3-primary)', color: 'var(--m3-on-primary)' }}
            >
              {bn ? 'প্রোফাইল সংরক্ষণ (PIN)' : 'Save Profile (PIN)'}
            </button>
          </div>
        )}

        {/* Create New Farm (New Record -> No PIN needed) */}
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-2 pt-2 border-t" style={{ borderColor: 'var(--m3-outline)' }}>
          <input
            type="text"
            value={newFarmName}
            onChange={(e) => setNewFarmName(e.target.value)}
            placeholder={bn ? 'নতুন খামারের নাম *' : 'New Farm Name *'}
            className="rounded-xl border px-2.5 py-1.5"
            style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
          />
          <input
            type="text"
            value={newFarmAddress}
            onChange={(e) => setNewFarmAddress(e.target.value)}
            placeholder={bn ? 'ঠিকানা' : 'Address'}
            className="rounded-xl border px-2.5 py-1.5"
            style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
          />
          <input
            type="text"
            value={newFarmOwner}
            onChange={(e) => setNewFarmOwner(e.target.value)}
            placeholder={bn ? 'মালিক' : 'Owner'}
            className="rounded-xl border px-2.5 py-1.5"
            style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
          />
          <button
            type="button"
            onClick={() => {
              if (!newFarmName.trim()) return;
              const farm: FarmProfile = {
                id: makeId('FARM'),
                name: newFarmName.trim(),
                address: newFarmAddress.trim() || 'Bangladesh',
                ownerName: newFarmOwner.trim() || 'Tushar',
                createdAt: todayDhaka(),
              };
              onSaveFarm(farm, false);
              setNewFarmName('');
              setNewFarmAddress('');
              setMsg(bn ? 'নতুন খামার তৈরি হয়েছে ✓' : 'New farm created ✓');
            }}
            className="px-3 py-1.5 rounded-xl font-semibold cursor-pointer"
            style={{ backgroundColor: 'var(--m3-primary)', color: 'var(--m3-on-primary)' }}
          >
            {bn ? '+ নতুন খামার যোগ' : '+ Add Farm'}
          </button>
        </div>
      </div>

      {/* Backup, Recovery & Protected Reset (Zero PIN Leakage) */}
      <div
        className="rounded-2xl border p-4 space-y-3"
        style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}
      >
        <div className="font-semibold text-sm">
          {bn
            ? 'ব্যাকআপ, ডেটা পুনরুদ্ধার ও ডেটা রিসেট (PIN গোপনীয়তা রক্ষিত)'
            : 'Backup, Data Recovery & Protected Reset'}
        </div>
        <div className="text-[11px]" style={{ color: 'var(--m3-on-surface-variant)' }}>
          {bn ? 'সর্বশেষ ব্যাকআপ সময়:' : 'Last Backup:'}{' '}
          {state.lastBackupTime || (bn ? 'এখনও হয়নি' : 'Never')} ·{' '}
          {bn
            ? 'নিরাপত্তার জন্য ব্যাকআপ ফাইলে কোনো PIN বা সল্ট রপ্তানি করা হয় না।'
            : 'PIN hashes, salts, and recovery keys are never included in backups.'}
        </div>

        <label className="flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            checked={state.autoBackupEnabled}
            onChange={(e) => onToggleAutoBackup(e.target.checked)}
            className="accent-[#075E45]"
          />
          <span>{bn ? 'দৈনিক অটো লোকাল ব্যাকআপ চালু রাখুন' : 'Enable Automatic Daily Backup'}</span>
        </label>

        {/* Encrypted ZIP Backup with SHA-256 Checksum */}
        <div
          className="rounded-xl border p-3 space-y-2"
          style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
        >
          <div className="font-semibold flex items-center gap-1.5" style={{ color: '#075E45' }}>
            <Archive className="w-4 h-4" />
            <span>
              {bn
                ? 'এনক্রিপ্টেড ZIP ব্যাকআপ ও রিস্টোর (AES-256 + SHA-256)'
                : 'Encrypted ZIP Backup & Restore (AES-256 + SHA-256)'}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="password"
              value={zipPassphrase}
              onChange={(e) => setZipPassphrase(e.target.value)}
              placeholder={
                bn
                  ? 'ZIP পাসওয়ার্ড (খালি রাখলে সাধারণ ZIP + SHA-256)'
                  : 'Optional ZIP passphrase (blank = plain ZIP + SHA-256)'
              }
              className="flex-1 min-w-[200px] rounded-xl border px-3 py-1.5 text-xs"
              style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}
            />
            <button
              type="button"
              disabled={zipBusy || restoreBusy}
              onClick={() => {
                setZipBusy(true);
                void exportEncryptedZipBackup(state, zipPassphrase)
                  .then((res) => {
                    onManualBackup();
                    setMsg(
                      bn
                        ? `ZIP ব্যাকআপ সম্পন্ন (${res.encrypted ? 'AES-256 এনক্রিপ্টেড' : 'সাধারণ'}) · SHA-256: ${res.sha256.slice(0, 12)}...`
                        : `ZIP exported (${res.encrypted ? 'Encrypted' : 'Standard'}) · SHA-256: ${res.sha256.slice(0, 12)}...`,
                    );
                  })
                  .finally(() => setZipBusy(false));
              }}
              className="px-3.5 py-1.5 rounded-xl font-semibold cursor-pointer text-white inline-flex items-center gap-1.5 disabled:opacity-60"
              style={{ backgroundColor: '#075E45' }}
            >
              {zipBusy ? (
                <TgaProgressIndicator
                  variant="circular"
                  label={bn ? 'ব্যাকআপ তৈরি হচ্ছে...' : 'Creating ZIP...'}
                />
              ) : (
                <span>{bn ? 'ZIP ব্যাকআপ নিন' : 'Export ZIP'}</span>
              )}
            </button>
            <label
              className="px-3.5 py-1.5 rounded-xl border font-semibold cursor-pointer"
              style={{ borderColor: '#075E45', color: '#075E45' }}
            >
              {bn ? 'ZIP ফাইল রিস্টোর করুন' : 'Restore ZIP'}
              <input
                type="file"
                accept=".zip,application/zip"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  setRestoreBusy(true);
                  void file
                    .arrayBuffer()
                    .then(async (buf) => {
                      const res = await importZipBackup(buf, zipPassphrase);
                      if (res.ok && res.snapshot) {
                        setPendingRestoreSnap({
                          snap: res.snapshot,
                          note: `ZIP Restore (${file.name}, SHA-256 verified)`,
                        });
                        setPendingZipRestoreBuffer(null);
                        setMsg(
                          bn
                            ? `ZIP যাচাই সফল (SHA-256: ${res.sha256?.slice(0, 12)}...) — নিচে PIN দিয়ে নিশ্চিত করুন।`
                            : `ZIP verified (${res.sha256?.slice(0, 12)}...) — confirm with PIN below.`,
                        );
                      } else if (res.needsPassphrase) {
                        setPendingZipRestoreBuffer({
                          buffer: buf,
                          fileName: file.name,
                          passphrase: '',
                        });
                        setMsg(
                          bn
                            ? 'এই ZIP ব্যাকআপটি এনক্রিপ্টেড — পাসফ্রেজ দিন।'
                            : 'Encrypted ZIP detected — enter passphrase.',
                        );
                      } else {
                        setMsg(res.error || (bn ? 'ZIP রিস্টোর ব্যর্থ।' : 'ZIP restore failed.'));
                      }
                    })
                    .finally(() => setRestoreBusy(false));
                  e.target.value = '';
                }}
              />
            </label>
          </div>
          {restoreBusy && (
            <TgaProgressIndicator
              variant="bar"
              label={bn ? 'ব্যাকআপ ফাইল ডিক্রিপ্ট ও যাচাই চলছে...' : 'Decrypting & verifying backup...'}
            />
          )}
          {pendingZipRestoreBuffer && (
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <input
                type="password"
                value={pendingZipRestoreBuffer.passphrase}
                onChange={(e) =>
                  setPendingZipRestoreBuffer({
                    ...pendingZipRestoreBuffer,
                    passphrase: e.target.value,
                  })
                }
                placeholder={bn ? 'এনক্রিপ্টেড ZIP-এর পাসফ্রেজ লিখুন' : 'Enter encrypted ZIP passphrase'}
                className="flex-1 min-w-[200px] rounded-xl border px-3 py-1.5 text-xs"
                style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}
              />
              <button
                type="button"
                onClick={() => {
                  void importZipBackup(
                    pendingZipRestoreBuffer.buffer,
                    pendingZipRestoreBuffer.passphrase,
                  ).then((res) => {
                    if (res.ok && res.snapshot) {
                      setPendingRestoreSnap({
                        snap: res.snapshot,
                        note: `Encrypted ZIP Restore (${pendingZipRestoreBuffer.fileName})`,
                      });
                      setPendingZipRestoreBuffer(null);
                      setMsg(
                        bn
                          ? 'পাসফ্রেজ ও SHA-256 যাচাই সফল — নিচে PIN দিয়ে রিস্টোর নিশ্চিত করুন।'
                          : 'Decryption & SHA-256 verified — confirm restore with PIN below.',
                      );
                    } else {
                      setMsg(res.error || (bn ? 'ভুল পাসফ্রেজ।' : 'Invalid passphrase.'));
                    }
                  });
                }}
                className="px-3 py-1.5 rounded-xl font-semibold text-white cursor-pointer"
                style={{ backgroundColor: '#00695C' }}
              >
                {bn ? 'আনলক ও যাচাই করুন' : 'Decrypt & Verify'}
              </button>
              <button
                type="button"
                onClick={() => setPendingZipRestoreBuffer(null)}
                className="px-3 py-1.5 rounded-xl border cursor-pointer"
                style={{ borderColor: 'var(--m3-outline)' }}
              >
                {bn ? 'বাতিল' : 'Cancel'}
              </button>
            </div>
          )}
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              onManualBackup();
              exportJsonFile(
                sanitizeSnapshotForExport(state),
                `tushar_green_agro_full_backup_${todayDhaka()}.json`,
              );
              setMsg(bn ? 'স্যানিটাইজড JSON ব্যাকআপ ডাউনলোড ও সংরক্ষিত ✓' : 'Sanitized backup saved ✓');
            }}
            className="px-3.5 py-2 rounded-xl font-semibold cursor-pointer"
            style={{ backgroundColor: 'var(--m3-primary)', color: 'var(--m3-on-primary)' }}
          >
            {bn ? 'সম্পূর্ণ JSON ব্যাকআপ নিন' : 'Full JSON Backup'}
          </button>
          <button
            type="button"
            onClick={() => {
              exportRowsToCsv(
                state.animals as unknown as Array<Record<string, unknown>>,
                `animals_backup_${todayDhaka()}.csv`,
              );
              exportRowsToCsv(
                state.finance as unknown as Array<Record<string, unknown>>,
                `finance_backup_${todayDhaka()}.csv`,
              );
            }}
            className="px-3.5 py-2 rounded-xl border font-medium cursor-pointer"
            style={{ borderColor: 'var(--m3-outline)', color: 'var(--m3-primary)' }}
          >
            {bn ? 'CSV এক্সপোর্ট (পশু ও হিসাব)' : 'CSV Export'}
          </button>
          <button
            type="button"
            onClick={() => {
              const prev = readPreviousSnapshot();
              if (!prev) {
                setMsg(bn ? 'পূর্ববর্তী স্ন্যাপশট পাওয়া যায়নি।' : 'No previous snapshot found.');
                return;
              }
              setPendingRestoreSnap({
                snap: prev,
                note: bn ? 'পূর্ববর্তী স্ন্যাপশট রিস্টোর' : 'Previous Snapshot Restore',
              });
            }}
            className="px-3.5 py-2 rounded-xl border font-medium cursor-pointer"
            style={{ borderColor: 'var(--m3-outline)' }}
          >
            {bn ? 'পূর্ববর্তী স্ন্যাপশট পুনরুদ্ধার (PIN)' : 'Restore Previous (PIN)'}
          </button>
          <label
            className="px-3.5 py-2 rounded-xl border font-medium cursor-pointer"
            style={{ borderColor: 'var(--m3-outline)', color: 'var(--m3-primary)' }}
          >
            {bn ? 'ব্যাকআপ JSON ইম্পোর্ট / Restore (PIN)' : 'Restore JSON (PIN)'}
            <input
              type="file"
              accept="application/json"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                file.text().then((txt) => {
                  const parsed = JSON.parse(txt) as Partial<FarmStateSnapshot>;
                  if (!Array.isArray(parsed.farms) || !Array.isArray(parsed.animals)) {
                    setMsg(bn ? 'সঠিক সম্পূর্ণ ব্যাকআপ ফাইল নয়।' : 'Invalid backup format.');
                    return;
                  }
                  setPendingRestoreSnap({
                    snap: normalizeLoadedSnapshot(parsed),
                    note: `JSON File Restore (${file.name})`,
                  });
                }).catch(() => setMsg('Failed to parse JSON'));
                e.target.value = '';
              }}
            />
          </label>
          <button
            type="button"
            onClick={onFactoryResetData}
            className="px-3.5 py-2 rounded-xl border font-semibold inline-flex items-center gap-1 cursor-pointer"
            style={{ borderColor: 'var(--m3-error)', color: 'var(--m3-error)' }}
          >
            <Trash2 className="w-3.5 h-3.5" />
            {bn ? 'সব খামার ডেটা রিসেট (PIN)' : 'Reset All Farm Data (PIN)'}
          </button>
        </div>

        {pendingRestoreSnap && (
          <div
            className="rounded-xl border p-3 space-y-2"
            style={{
              backgroundColor: 'var(--m3-error-container)',
              borderColor: 'var(--m3-error)',
              color: 'var(--m3-error)',
            }}
          >
            <div className="font-bold">
              {bn
                ? `সতর্কতা: "${pendingRestoreSnap.note}" চালালে বর্তমান ডেটা প্রতিস্থাপিত হবে (মূল Animal ID ও QR সংরক্ষিত থাকবে এবং স্থানীয় PIN ভল্ট অক্ষত থাকবে)। PIN যাচাই করুন:`
                : `Confirm restore (${pendingRestoreSnap.note}) — original Animal IDs & local PIN Vault remain intact:`}
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  onRestoreFullSnapshot(pendingRestoreSnap.snap, pendingRestoreSnap.note);
                  setPendingRestoreSnap(null);
                }}
                className="px-3 py-1 rounded-lg font-semibold cursor-pointer"
                style={{ backgroundColor: 'var(--m3-error)', color: '#ffffff' }}
              >
                {bn ? 'PIN দিয়ে রিস্টোর করুন' : 'Verify PIN & Restore'}
              </button>
              <button
                type="button"
                onClick={() => setPendingRestoreSnap(null)}
                className="px-3 py-1 rounded-lg border bg-white text-black cursor-pointer"
              >
                {bn ? 'বাতিল' : 'Cancel'}
              </button>
            </div>
          </div>
        )}

        {state.backupHistory.length > 0 && (
          <div className="space-y-1 max-h-32 overflow-y-auto pt-1 tabular-nums">
            <div className="font-semibold">{bn ? 'ব্যাকআপ ইতিহাস:' : 'Backup Log:'}</div>
            {state.backupHistory.slice(0, 10).map((b) => (
              <div key={b.id} className="text-[11px]">
                {b.timestamp.slice(0, 16)} • [{b.type}] • {b.recordCount} records • {b.note}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Recycle Bin & Detailed Audit Log */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div
          className="rounded-2xl border p-4 space-y-2"
          style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}
        >
          <div className="font-semibold text-sm">
            {bn ? `Recycle Bin / ট্র্যাশ (${state.trash.length})` : `Recycle Bin (${state.trash.length})`}
          </div>
          {state.trash.length === 0 ? (
            <p style={{ color: 'var(--m3-on-surface-variant)' }}>
              {bn ? 'কোনো মুছে ফেলা রেকর্ড নেই।' : 'Trash is empty.'}
            </p>
          ) : (
            <div className="space-y-1.5 max-h-72 overflow-y-auto">
              {state.trash.map((t) => (
                <div
                  key={t.id}
                  className="flex justify-between items-center border-b py-1.5 gap-2"
                  style={{ borderColor: 'var(--m3-outline)' }}
                >
                  <div className="min-w-0">
                    <div className="font-bold truncate">{t.label}</div>
                    <div className="text-[11px]" style={{ color: 'var(--m3-on-surface-variant)' }}>
                      {String(t.collection)} • {t.deletedAt.slice(0, 16)}
                    </div>
                  </div>
                  <div className="flex gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => onRestoreTrashItem(t.id)}
                      className="px-2 py-1 rounded-lg border cursor-pointer"
                      style={{ borderColor: 'var(--m3-outline)', color: 'var(--m3-primary)' }}
                    >
                      {bn ? 'পুনরুদ্ধার (PIN)' : 'Restore'}
                    </button>
                    <button
                      type="button"
                      onClick={() => onPurgeTrashItem(t.id, t.label)}
                      className="px-2 py-1 rounded-lg border cursor-pointer"
                      style={{ borderColor: 'var(--m3-error)', color: 'var(--m3-error)' }}
                    >
                      {bn ? 'স্থায়ী মুছুন (PIN)' : 'Purge'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div
          className="rounded-2xl border p-4 space-y-2"
          style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}
        >
          <div className="font-semibold text-sm">
            {bn ? `অডিট লগ ও পরিবর্তন ইতিহাস (${state.auditLogs.length})` : `Audit Log (${state.auditLogs.length})`}
          </div>
          <div className="space-y-1.5 max-h-72 overflow-y-auto text-[11px] tabular-nums">
            {state.auditLogs.slice(0, 50).map((a) => (
              <div key={a.id} className="border-b py-1.5 space-y-0.5" style={{ borderColor: 'var(--m3-outline)' }}>
                <div className="flex flex-wrap items-center justify-between gap-1">
                  <span>
                    <b>[{a.actorRole.toUpperCase()}]</b> {a.action} • {a.module}
                    {a.pinVerified && ' • PIN✓'}
                  </span>
                  <span style={{ color: 'var(--m3-on-surface-variant)' }}>
                    {a.timestamp.slice(0, 16)}
                  </span>
                </div>
                <div>
                  {a.animalName || a.animalId ? (
                    <span className="font-semibold">
                      {a.animalName || ''} ({a.animalId || ''}) —{' '}
                    </span>
                  ) : null}
                  {a.summary}
                </div>
                {(a.oldValue || a.newValue) && (
                  <div style={{ color: 'var(--m3-on-surface-variant)' }}>
                    {a.oldValue && <span>Old: {a.oldValue}</span>}
                    {a.oldValue && a.newValue && <span> → </span>}
                    {a.newValue && <span>New: {a.newValue}</span>}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* CSV / TSV Bulk Data Import (§66) */}
      <div
        className="rounded-2xl border p-4 space-y-3"
        style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="font-semibold text-sm flex items-center gap-1.5">
            <FileSpreadsheet className="w-4 h-4" style={{ color: 'var(--m3-primary)' }} />
            <span>
              {bn
                ? 'CSV / Excel (TSV) বাল্ক ডেটা আমদানি (Bulk Import §66)'
                : 'CSV / TSV Bulk Data Import'}
            </span>
          </div>
          <select
            value={csvTarget}
            onChange={(e) => setCsvTarget(e.target.value as 'animals' | 'finance')}
            className="rounded-xl border px-2.5 py-1.5"
            style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
          >
            <option value="animals">{bn ? 'পশু-পাখির তালিকা' : 'Animals CSV'}</option>
            <option value="finance">{bn ? 'আয়/ব্যয় হিসাব' : 'Finance CSV'}</option>
          </select>
        </div>

        <p className="text-[11px]" style={{ color: 'var(--m3-on-surface-variant)' }}>
          {csvTarget === 'animals'
            ? bn
              ? 'কলাম ফরম্যাট: Name, Species (goat/cattle/buffalo/sheep/chicken/duck/pigeon/quail/rabbit/horse/turkey/goose), Breed, Gender (male/female), WeightKg, Price, Location'
              : 'Columns: Name, Species, Breed, Gender, WeightKg, Price, Location'
            : bn
              ? 'কলাম ফরম্যাট: Date (YYYY-MM-DD), Kind (income/expense), Category, Description, Amount, Party'
              : 'Columns: Date, Kind (income/expense), Category, Description, Amount, Party'}
        </p>

        <textarea
          rows={4}
          value={csvText}
          onChange={(e) => setCsvText(e.target.value)}
          placeholder={
            csvTarget === 'animals'
              ? 'Name,Species,Breed,Gender,WeightKg,Price,Location\nRaja,goat,Black Bengal,male,28,18000,Shed A'
              : 'Date,Kind,Category,Description,Amount,Party\n2026-12-13,income,দুধ বিক্রি,Morning Milk,1200,Customer'
          }
          className="w-full rounded-xl border p-2.5 font-mono text-[11px]"
          style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
        />

        <div className="flex flex-wrap items-center gap-2">
          <label
            className="px-3 py-1.5 rounded-xl border cursor-pointer font-medium"
            style={{ borderColor: 'var(--m3-outline)' }}
          >
            {bn ? 'CSV ফাইল লোড করুন' : 'Load .CSV File'}
            <input
              type="file"
              accept=".csv,.tsv,.txt"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (!f) return;
                void f.text().then(setCsvText);
                e.target.value = '';
              }}
            />
          </label>
          <button
            type="button"
            onClick={() => {
              const parsed = parseDelimitedImport(csvText);
              if (parsed.rows.length === 0) {
                setCsvSummary(bn ? 'কোনো বৈধ সারি পাওয়া যায়নি।' : 'No rows found.');
                return;
              }
              if (csvTarget === 'animals' && onImportAnimalsBulk) {
                const reserved: Record<string, number> = { ...state.animalIdCounters };
                const created: AnimalRecord[] = [];
                let skipped = 0;
                for (const r of parsed.rows) {
                  const name = (r[0] || '').trim();
                  if (!name) {
                    skipped++;
                    continue;
                  }
                  const spRaw = (r[1] || 'goat').trim().toLowerCase();
                  const speciesId =
                    state.speciesCatalog.find(
                      (s) => s.id === spRaw || s.nameEn.toLowerCase() === spRaw || s.nameBn === r[1],
                    )?.id || 'goat';
                  const identity = generateNextAnimalIdentity(state, speciesId, reserved);
                  const code = getSpeciesCode(speciesId, state.speciesCatalog);
                  reserved[code] = identity.seq;
                  const wt = Number(r[4]) || 0;
                  const pr = Number(r[5]) || 0;
                  created.push({
                    id: identity.id,
                    uuid: identity.uuid,
                    farmId: state.activeFarmId,
                    speciesId,
                    breed: r[2] || '',
                    name,
                    gender: (r[3] || '').toLowerCase().startsWith('f') ? 'female' : 'male',
                    color: '',
                    dob: todayDhaka(),
                    birthWeightKg: 0,
                    currentWeightKg: wt,
                    purchaseDate: todayDhaka(),
                    purchasePrice: pr,
                    estimatedMarketValue: pr,
                    motherId: '',
                    fatherId: '',
                    owner: activeFarm?.ownerName || 'Tushar',
                    location: r[6] || '',
                    status: 'active',
                    notes: 'CSV Bulk Import',
                    media: [],
                    transferHistory: [],
                    createdAt: todayDhaka(),
                  });
                }
                if (created.length > 0) {
                  onImportAnimalsBulk(created, reserved);
                }
                setCsvSummary(
                  bn
                    ? `আমদানি: ${created.length}টি পশু (${skipped}টি বাদ পড়েছে)`
                    : `Imported ${created.length} animals (${skipped} skipped)`,
                );
              } else if (csvTarget === 'finance' && onImportFinanceBulk) {
                const createdTx: FinanceTx[] = [];
                let skipped = 0;
                for (const r of parsed.rows) {
                  const amount = Number(r[4]) || 0;
                  if (amount <= 0) {
                    skipped++;
                    continue;
                  }
                  createdTx.push({
                    id: makeId('FIN'),
                    farmId: state.activeFarmId,
                    date: r[0] || todayDhaka(),
                    kind: (r[1] || '').toLowerCase() === 'income' ? 'income' : 'expense',
                    category: r[2] || 'অন্যান্য',
                    description: r[3] || 'CSV Import',
                    amount,
                    paidAmount: amount,
                    party: r[5] || '',
                    status: 'paid',
                  });
                }
                if (createdTx.length > 0) {
                  onImportFinanceBulk(createdTx);
                }
                setCsvSummary(
                  bn
                    ? `আমদানি: ${createdTx.length}টি লেনদেন (${skipped}টি বাদ পড়েছে)`
                    : `Imported ${createdTx.length} transactions (${skipped} skipped)`,
                );
              }
            }}
            className="px-4 py-1.5 rounded-xl font-semibold cursor-pointer"
            style={{ backgroundColor: 'var(--m3-primary)', color: 'var(--m3-on-primary)' }}
          >
            {bn ? 'ডেটা যাচাই ও আমদানি করুন' : 'Validate & Import CSV'}
          </button>
          {csvSummary && (
            <span className="font-semibold" style={{ color: 'var(--m3-primary)' }}>
              {csvSummary}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
