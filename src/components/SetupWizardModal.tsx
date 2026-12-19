import { useState } from 'react';
import { todayDhaka } from '../data/farmCalculators';
import type {
  AppLanguage,
  FarmProfile,
  FarmStateSnapshot,
  ThemeMode,
} from '../data/farmTypes';

const FARM_TYPES = [
  'Mixed Farm',
  'Goat Farm',
  'Cattle Farm',
  'Dairy Farm',
  'Sheep Farm',
  'Buffalo Farm',
  'Poultry Farm',
  'Duck Farm',
  'Custom Farm',
];

async function compressLogoFile(file: File): Promise<string> {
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
    return canvas.toDataURL('image/jpeg', 0.85);
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function SetupWizardModal({
  state,
  onComplete,
  onSkip,
}: {
  state: FarmStateSnapshot;
  onComplete: (patch: {
    farm: FarmProfile;
    language: AppLanguage;
    theme: ThemeMode;
  }) => void;
  onSkip: () => void;
}) {
  const activeFarm = state.farms.find((f) => f.id === state.activeFarmId);
  const [language, setLanguage] = useState<AppLanguage>(state.language);
  const [theme, setTheme] = useState<ThemeMode>(state.theme);
  const [name, setName] = useState(activeFarm?.name || 'Tushar Green Agro');
  const [ownerName, setOwnerName] = useState(activeFarm?.ownerName || 'Tushar');
  const [phone, setPhone] = useState(activeFarm?.phone || '');
  const [address, setAddress] = useState(activeFarm?.address || 'Bangladesh');
  const [farmType, setFarmType] = useState(activeFarm?.farmType || 'Mixed Farm');
  const [landArea, setLandArea] = useState(String(activeFarm?.landArea || 33));
  const [landUnit, setLandUnit] = useState(activeFarm?.landUnit || 'শতক');
  const [logoDataUrl, setLogoDataUrl] = useState(activeFarm?.logoDataUrl || '');

  const bn = language === 'bn';

  return (
    <div
      data-setup-wizard
      className="fixed inset-0 z-50 flex items-start sm:items-center justify-center bg-black/55 p-3 sm:p-4 overflow-y-auto scroll-touch"
    >
      <div
        className="w-full max-w-lg rounded-2xl border p-4 sm:p-6 space-y-4 shadow-xl my-auto max-h-[92dvh] overflow-y-auto scroll-touch"
        style={{
          backgroundColor: 'var(--m3-surface)',
          borderColor: 'var(--m3-outline)',
          color: 'var(--m3-on-surface)',
        }}
      >
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold">
              {bn
                ? 'খামার সেটআপ উইজার্ড (Tushar Green Agro)'
                : 'First-Time Farm Setup Wizard'}
            </h2>
            <p className="text-xs" style={{ color: 'var(--m3-on-surface-variant)' }}>
              {bn
                ? 'কোনো লগইন বা API Key ছাড়াই খামার শুরু করুন। যেকোনো সময় Settings থেকে পরিবর্তন করা যাবে।'
                : 'Start completely offline without login or API keys. Editable anytime in Settings.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onSkip}
            className="text-xs font-medium px-2.5 py-1 rounded-lg border cursor-pointer shrink-0"
            style={{
              borderColor: 'var(--m3-outline)',
              color: 'var(--m3-on-surface-variant)',
            }}
          >
            {bn ? 'Skip / এড়িয়ে যান' : 'Skip'}
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <label className="space-y-1">
            <span className="font-medium">{bn ? 'খামারের নাম' : 'Farm Name'}</span>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-xl border px-3 py-2"
              style={{
                backgroundColor: 'var(--m3-background)',
                borderColor: 'var(--m3-outline)',
              }}
            />
          </label>
          <label className="space-y-1">
            <span className="font-medium">{bn ? 'মালিকের নাম' : 'Owner Name'}</span>
            <input
              type="text"
              value={ownerName}
              onChange={(e) => setOwnerName(e.target.value)}
              className="w-full rounded-xl border px-3 py-2"
              style={{
                backgroundColor: 'var(--m3-background)',
                borderColor: 'var(--m3-outline)',
              }}
            />
          </label>
          <label className="space-y-1">
            <span className="font-medium">{bn ? 'ফোন নম্বর (ঐচ্ছিক)' : 'Phone (Optional)'}</span>
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+8801..."
              className="w-full rounded-xl border px-3 py-2"
              style={{
                backgroundColor: 'var(--m3-background)',
                borderColor: 'var(--m3-outline)',
              }}
            />
          </label>
          <label className="space-y-1">
            <span className="font-medium">{bn ? 'ঠিকানা' : 'Address'}</span>
            <input
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              className="w-full rounded-xl border px-3 py-2"
              style={{
                backgroundColor: 'var(--m3-background)',
                borderColor: 'var(--m3-outline)',
              }}
            />
          </label>
          <label className="space-y-1">
            <span className="font-medium">{bn ? 'খামারের ধরন' : 'Farm Type'}</span>
            <select
              value={farmType}
              onChange={(e) => setFarmType(e.target.value)}
              className="w-full rounded-xl border px-3 py-2"
              style={{
                backgroundColor: 'var(--m3-background)',
                borderColor: 'var(--m3-outline)',
              }}
            >
              {FARM_TYPES.map((ft) => (
                <option key={ft} value={ft}>
                  {ft}
                </option>
              ))}
            </select>
          </label>
          <div className="space-y-1">
            <span className="font-medium block">
              {bn ? 'জমির পরিমাণ ও একক' : 'Land Area & Unit'}
            </span>
            <div className="flex gap-2">
              <input
                type="number"
                value={landArea}
                onChange={(e) => setLandArea(e.target.value)}
                className="w-1/2 rounded-xl border px-3 py-2"
                style={{
                  backgroundColor: 'var(--m3-background)',
                  borderColor: 'var(--m3-outline)',
                }}
              />
              <select
                value={landUnit}
                onChange={(e) => setLandUnit(e.target.value)}
                className="w-1/2 rounded-xl border px-2 py-2"
                style={{
                  backgroundColor: 'var(--m3-background)',
                  borderColor: 'var(--m3-outline)',
                }}
              >
                <option value="শতক">শতক (Decimal)</option>
                <option value="বিঘা">বিঘা (Bigha)</option>
                <option value="একর">একর (Acre)</option>
                <option value="হেক্টর">হেক্টর (Hectare)</option>
              </select>
            </div>
          </div>
          <label className="space-y-1">
            <span className="font-medium">{bn ? 'ভাষা / Language' : 'Language'}</span>
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value as AppLanguage)}
              className="w-full rounded-xl border px-3 py-2"
              style={{
                backgroundColor: 'var(--m3-background)',
                borderColor: 'var(--m3-outline)',
              }}
            >
              <option value="bn">বাংলা (BDT ৳ · Asia/Dhaka)</option>
              <option value="en">English (BDT ৳ · Asia/Dhaka)</option>
            </select>
          </label>
          <label className="space-y-1">
            <span className="font-medium">{bn ? 'থিম / Theme' : 'Theme'}</span>
            <select
              value={theme}
              onChange={(e) => setTheme(e.target.value as ThemeMode)}
              className="w-full rounded-xl border px-3 py-2"
              style={{
                backgroundColor: 'var(--m3-background)',
                borderColor: 'var(--m3-outline)',
              }}
            >
              <option value="system">{bn ? 'সিস্টেম থিম' : 'System'}</option>
              <option value="light">{bn ? 'লাইট মোড' : 'Light Mode'}</option>
              <option value="dark">{bn ? 'ডার্ক মোড' : 'Dark Mode'}</option>
            </select>
          </label>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1 text-xs">
          <label
            className="px-3 py-2 rounded-xl border cursor-pointer"
            style={{ borderColor: 'var(--m3-outline)' }}
          >
            {logoDataUrl
              ? bn
                ? 'লোগো নির্বাচিত ✓'
                : 'Logo Selected ✓'
              : bn
                ? 'খামারের লোগো আপলোড (ঐচ্ছিক)'
                : 'Upload Farm Logo (Optional)'}
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                compressLogoFile(file).then(setLogoDataUrl).catch(() => {});
              }}
            />
          </label>

          <button
            type="button"
            onClick={() =>
              onComplete({
                farm: {
                  id: activeFarm?.id || 'FARM-MAIN',
                  name: name.trim() || 'Tushar Green Agro',
                  ownerName: ownerName.trim() || 'Tushar',
                  phone: phone.trim(),
                  address: address.trim() || 'Bangladesh',
                  farmType,
                  landArea: Number(landArea) || 0,
                  landUnit,
                  logoDataUrl: logoDataUrl || activeFarm?.logoDataUrl,
                  createdAt: activeFarm?.createdAt || todayDhaka(),
                },
                language,
                theme,
              })
            }
            className="px-5 py-2.5 rounded-xl font-semibold cursor-pointer"
            style={{
              backgroundColor: 'var(--m3-primary)',
              color: 'var(--m3-on-primary)',
            }}
          >
            {bn ? 'খামার শুরু করুন →' : 'Launch Farm →'}
          </button>
        </div>
      </div>
    </div>
  );
}
