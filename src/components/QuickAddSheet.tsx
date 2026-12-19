import { useState } from 'react';
import { X } from 'lucide-react';
import type { NavSection } from '../data/farmTypes';

const QUICK_ACTIONS: Array<{
  id: string;
  section: NavSection;
  subAction?: string;
  bn: string;
  en: string;
  descBn: string;
  descEn: string;
}> = [
  { id: 'animal_new', section: 'animals', subAction: 'create', bn: 'নতুন পশু', en: 'New Animal', descBn: 'গরু/ছাগল/ভেড়া/মহিষ', descEn: 'Add livestock profile' },
  { id: 'new_birth', section: 'breeding', subAction: 'birth', bn: 'নতুন বাচ্চা / প্রসব', en: 'New Birth / Baby', descBn: 'বাচ্চা ও প্রসব প্রোফাইল', descEn: 'Log birth & auto-ID baby' },
  { id: 'health_tx', section: 'health', subAction: 'treatment', bn: 'ওষুধ / চিকিৎসা', en: 'Medicine / Treatment', descBn: 'রোগ, তাপমাত্রা ও ডোজ', descEn: 'Symptoms & treatment' },
  { id: 'vaccine', section: 'health', subAction: 'vaccine', bn: 'টিকা (Vaccine)', en: 'Vaccine', descBn: 'টিকার তারিখ ও পরবর্তী ডোজ', descEn: 'Vaccination schedule' },
  { id: 'deworm', section: 'health', subAction: 'deworm', bn: 'কৃমিনাশক', en: 'Deworming', descBn: 'কৃমি ওষুধ ও পরবর্তী ডোজ', descEn: 'Deworming dose' },
  { id: 'feed_log', section: 'feed', bn: 'দৈনিক খাবার', en: 'Feed Log', descBn: 'খাদ্য ও পুষ্টি লগ', descEn: 'Log daily feed' },
  { id: 'fodder_cut', section: 'fodder', bn: 'ঘাস সংগ্রহ ও সাইলেজ', en: 'Fodder Harvest', descBn: 'প্লট কাটা, সেচ ও সার', descEn: 'Harvest & silage' },
  { id: 'dairy_log', section: 'dairy', bn: 'দুধ সংগ্রহ', en: 'Milk Collection', descBn: 'সকাল/দুপুর/বিকেল ও বিক্রি', descEn: 'Daily milk & calf use' },
  { id: 'egg_hatch', section: 'egg_hatchery', bn: 'ডিম ও হ্যাচারি', en: 'Eggs & Hatchery', descBn: 'ডিম সংগ্রহ ও ইনকিউবেটর', descEn: 'Egg & incubator log' },
  { id: 'weight_log', section: 'growth', bn: 'ওজন মাপা', en: 'Weight Log', descBn: 'ADG ও বৃদ্ধি % হিসাব', descEn: 'Record animal weight' },
  { id: 'breeding_heat', section: 'breeding', subAction: 'heat', bn: 'প্রজনন / হিট', en: 'Breeding / Heat', descBn: 'প্রজনন ও সম্ভাব্য প্রসব', descEn: 'Breeding & pregnancy' },
  { id: 'fin_income', section: 'finance', subAction: 'income', bn: 'নতুন আয় (Income)', en: 'Income', descBn: 'বিক্রি বা খামার আয়', descEn: 'Record farm income' },
  { id: 'fin_expense', section: 'finance', subAction: 'expense', bn: 'নতুন ব্যয় (Expense)', en: 'Expense', descBn: 'খাদ্য, ওষুধ বা বিল খরচ', descEn: 'Record farm expense' },
  { id: 'worker_task', section: 'workers', bn: 'কাজ ও হাজিরা', en: 'Task & Attendance', descBn: 'কর্মচারীর কাজ যোগ', descEn: 'Assign farm task' },
  { id: 'reminder', section: 'notifications', bn: 'রিমাইন্ডার', en: 'Reminder', descBn: 'নিজস্ব সতর্কতা সেট', descEn: 'Create custom alert' },
  { id: 'inv_stock', section: 'inventory', bn: 'স্টক যোগ / খরচ', en: 'Inventory Stock', descBn: 'খাদ্য, ওষুধ ও যন্ত্রপাতি', descEn: 'Manage store stock' },
  { id: 'sale_inv', section: 'sales', bn: 'বিক্রি ও ইনভয়েস', en: 'Sale & Invoice', descBn: 'PDF রসিদ ও বিজ্ঞাপন', descEn: 'Record sale & ad' },
];

export function QuickAddSheet({
  open,
  bn,
  onSelect,
  onOpenCalculators,
  onClose,
}: {
  open: boolean;
  bn: boolean;
  onSelect: (section: NavSection, subAction?: string) => void;
  onOpenCalculators: () => void;
  onClose: () => void;
}) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 p-0 sm:p-4">
      <div className="fixed inset-0" onClick={onClose} />
      <div
        className="relative z-10 w-full sm:max-w-2xl rounded-t-3xl sm:rounded-2xl border p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] sm:p-5 space-y-3 max-h-[85dvh] overflow-y-auto overscroll-contain scroll-touch shadow-xl"
        style={{
          backgroundColor: 'var(--m3-surface)',
          borderColor: 'var(--m3-outline)',
          color: 'var(--m3-on-surface)',
        }}
      >
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-base font-bold">
              {bn ? 'দ্রুত যোগ করুন (Quick Add · ১৭টি অপশন)' : 'Quick Add Record (17 Actions)'}
            </h3>
            <p className="text-xs" style={{ color: 'var(--m3-on-surface-variant)' }}>
              {bn
                ? 'যে কোনো মডিউলে সরাসরি নতুন এন্ট্রি করতে নির্বাচন করুন'
                : 'Jump directly to add a record in any farm module'}
            </p>
          </div>
          <button
            type="button"
            aria-label="Close"
            onClick={onClose}
            className="p-2 rounded-xl border cursor-pointer"
            style={{ borderColor: 'var(--m3-outline)' }}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
          {QUICK_ACTIONS.map((a) => (
            <button
              key={a.id}
              type="button"
              onClick={() => {
                onSelect(a.section, a.subAction);
                onClose();
              }}
              className="text-left rounded-xl border p-3 hover:opacity-90 cursor-pointer transition-opacity"
              style={{
                backgroundColor: 'var(--m3-background)',
                borderColor: 'var(--m3-outline)',
              }}
            >
              <div className="font-semibold">{bn ? a.bn : a.en}</div>
              <div
                className="text-[11px] mt-0.5"
                style={{ color: 'var(--m3-on-surface-variant)' }}
              >
                {bn ? a.descBn : a.descEn}
              </div>
            </button>
          ))}
        </div>

        <div className="pt-2 border-t flex justify-end" style={{ borderColor: 'var(--m3-outline)' }}>
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenCalculators();
            }}
            className="px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer"
            style={{
              backgroundColor: 'var(--m3-primary-container)',
              color: 'var(--m3-on-primary-container)',
            }}
          >
            {bn ? 'অফলাইন জমি ও ওজন কনভার্টার খুলুন' : 'Open Land & Weight Unit Converters'}
          </button>
        </div>
      </div>
    </div>
  );
}

export function UnitConvertersModal({
  open,
  bn,
  onClose,
}: {
  open: boolean;
  bn: boolean;
  onClose: () => void;
}) {
  const [landValue, setLandValue] = useState(33);
  const [landFrom, setLandFrom] = useState<'decimal' | 'bigha' | 'acre' | 'hectare'>('decimal');
  const [weightValue, setWeightValue] = useState(50);
  const [weightFrom, setWeightFrom] = useState<'gram' | 'kg' | 'ton'>('kg');

  if (!open) return null;

  // Bangladesh standard: 1 Bigha = 33 Decimal (Shotok), 1 Acre = 100 Decimal, 1 Hectare = 247.105 Decimal
  const toDecimal =
    landFrom === 'decimal'
      ? landValue
      : landFrom === 'bigha'
        ? landValue * 33
        : landFrom === 'acre'
          ? landValue * 100
          : landValue * 247.105;

  const toKg =
    weightFrom === 'kg'
      ? weightValue
      : weightFrom === 'gram'
        ? weightValue / 1000
        : weightValue * 1000;

  return (
    <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center bg-black/55 p-3 sm:p-4 overflow-y-auto scroll-touch">
      <div className="fixed inset-0" onClick={onClose} />
      <div
        className="relative z-10 w-full max-w-md rounded-2xl border p-4 sm:p-5 space-y-4 shadow-xl text-xs my-auto max-h-[90dvh] overflow-y-auto scroll-touch"
        style={{
          backgroundColor: 'var(--m3-surface)',
          borderColor: 'var(--m3-outline)',
          color: 'var(--m3-on-surface)',
        }}
      >
        <div className="flex items-center justify-between">
          <h3 className="text-base font-bold">
            {bn
              ? 'অফলাইন জমি ও ওজন একক কনভার্টার'
              : 'Offline Land & Weight Converters'}
          </h3>
          <button
            type="button"
            aria-label="Close"
            onClick={onClose}
            className="p-1.5 rounded-xl border cursor-pointer"
            style={{ borderColor: 'var(--m3-outline)' }}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Land Area Converter */}
        <div
          className="rounded-xl border p-3.5 space-y-2"
          style={{ borderColor: 'var(--m3-outline)' }}
        >
          <div className="font-semibold">
            {bn ? 'জমির পরিমাণ রূপান্তর (শতক / বিঘা / একর / হেক্টর)' : 'Land Area Converter'}
          </div>
          <div className="flex gap-2">
            <input
              type="number"
              value={landValue}
              onChange={(e) => setLandValue(Number(e.target.value) || 0)}
              className="w-1/2 rounded-xl border px-2.5 py-2 tabular-nums"
              style={{
                backgroundColor: 'var(--m3-background)',
                borderColor: 'var(--m3-outline)',
              }}
            />
            <select
              value={landFrom}
              onChange={(e) =>
                setLandFrom(
                  e.target.value as 'decimal' | 'bigha' | 'acre' | 'hectare',
                )
              }
              className="w-1/2 rounded-xl border px-2.5 py-2"
              style={{
                backgroundColor: 'var(--m3-background)',
                borderColor: 'var(--m3-outline)',
              }}
            >
              <option value="decimal">{bn ? 'শতক (Decimal)' : 'Decimal'}</option>
              <option value="bigha">{bn ? 'বিঘা (৩৩ শতক)' : 'Bigha (33 dec)'}</option>
              <option value="acre">{bn ? 'একর (১০০ শতক)' : 'Acre (100 dec)'}</option>
              <option value="hectare">{bn ? 'হেক্টর (২৪৭.১ শতক)' : 'Hectare'}</option>
            </select>
          </div>
          <div className="grid grid-cols-2 gap-1.5 pt-1 tabular-nums">
            <div>শতক (Decimal): <b>{toDecimal.toFixed(2)}</b></div>
            <div>বিঘা (Bigha): <b>{(toDecimal / 33).toFixed(3)}</b></div>
            <div>একর (Acre): <b>{(toDecimal / 100).toFixed(3)}</b></div>
            <div>হেক্টর (Hectare): <b>{(toDecimal / 247.105).toFixed(4)}</b></div>
          </div>
        </div>

        {/* Weight Converter */}
        <div
          className="rounded-xl border p-3.5 space-y-2"
          style={{ borderColor: 'var(--m3-outline)' }}
        >
          <div className="font-semibold">
            {bn ? 'ওজন রূপান্তর (গ্রাম / কেজি / টন)' : 'Weight Unit Converter'}
          </div>
          <div className="flex gap-2">
            <input
              type="number"
              value={weightValue}
              onChange={(e) => setWeightValue(Number(e.target.value) || 0)}
              className="w-1/2 rounded-xl border px-2.5 py-2 tabular-nums"
              style={{
                backgroundColor: 'var(--m3-background)',
                borderColor: 'var(--m3-outline)',
              }}
            />
            <select
              value={weightFrom}
              onChange={(e) =>
                setWeightFrom(e.target.value as 'gram' | 'kg' | 'ton')
              }
              className="w-1/2 rounded-xl border px-2.5 py-2"
              style={{
                backgroundColor: 'var(--m3-background)',
                borderColor: 'var(--m3-outline)',
              }}
            >
              <option value="gram">{bn ? 'গ্রাম (g)' : 'Gram (g)'}</option>
              <option value="kg">{bn ? 'কেজি (kg)' : 'Kilogram (kg)'}</option>
              <option value="ton">{bn ? 'টন (Metric Ton)' : 'Metric Ton'}</option>
            </select>
          </div>
          <div className="grid grid-cols-3 gap-1.5 pt-1 tabular-nums">
            <div>গ্রাম: <b>{(toKg * 1000).toLocaleString()}</b></div>
            <div>কেজি: <b>{toKg.toFixed(3)}</b></div>
            <div>টন: <b>{(toKg / 1000).toFixed(4)}</b></div>
          </div>
        </div>
      </div>
    </div>
  );
}
