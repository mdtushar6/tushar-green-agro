import { useMemo, useState } from 'react';
import {
  addDays,
  calcDailyFeedRequirement,
  calcFodderLandNeededDecimal,
  calcNextFodderCutDate,
  daysBetween,
  formatBDT,
  todayDhaka,
} from '../data/farmCalculators';
import { makeId } from '../data/farmStore';
import type {
  FarmStateSnapshot,
  FodderOperation,
  FodderPlot,
  NavSection,
  SilageBatch,
} from '../data/farmTypes';
import { BANGLADESH_DISTRICTS, WeatherWidget } from '../components/WeatherWidget';

interface FodderViewProps {
  state: FarmStateSnapshot;
  onSavePlot: (plot: FodderPlot) => void;
  onSaveOperation: (op: FodderOperation) => void;
  onSaveSilage: (s: SilageBatch) => void;
  onNavigate: (tab: NavSection) => void;
}

export function FodderView({
  state,
  onSavePlot,
  onSaveOperation,
  onSaveSilage,
  onNavigate,
}: FodderViewProps) {
  const bn = state.language === 'bn';
  const farmId = state.activeFarmId;
  const plots = state.fodderPlots.filter((p) => p.farmId === farmId);
  const ops = state.fodderOperations.filter((o) => o.farmId === farmId);
  const silage = state.silage.filter((s) => s.farmId === farmId);
  const animals = state.animals.filter(
    (a) => a.farmId === farmId && a.status !== 'sold' && a.status !== 'deceased',
  );

  const [plotForm, setPlotForm] = useState<FodderPlot>({
    id: makeId('PLT'),
    farmId,
    plotName: '',
    areaDecimal: 10,
    grassVariety: 'পাকচং / Pakchong',
    plantingDate: todayDhaka(),
    seedOrCuttingQty: '',
    rotationDays: 55,
    lastHarvestDate: '',
    nextHarvestDate: addDays(todayDhaka(), 55),
    notes: '',
  });

  const [opForm, setOpForm] = useState<FodderOperation>({
    id: makeId('FOP'),
    farmId,
    plotId: '',
    type: 'harvest',
    date: todayDhaka(),
    quantityKg: 0,
    details: '',
    cost: 0,
    revenue: 0,
    nextDueDate: '',
  });

  const [silForm, setSilForm] = useState<SilageBatch>({
    id: makeId('SIL'),
    farmId,
    batchName: '',
    date: todayDhaka(),
    quantityKg: 0,
    expiryDate: addDays(todayDhaka(), 180),
    cost: 0,
    notes: '',
  });

  const dailyReq = useMemo(
    () => calcDailyFeedRequirement(animals, state.speciesCatalog),
    [animals, state.speciesCatalog],
  );
  const totalLandDecimal = plots.reduce((s, p) => s + p.areaDecimal, 0);
  const neededLandDecimal = calcFodderLandNeededDecimal(dailyReq.fodderKg);
  const totalHarvestKg = ops
    .filter((o) => o.type === 'harvest')
    .reduce((s, o) => s + o.quantityKg, 0);
  const totalSoldKg = ops
    .filter((o) => o.type === 'sale')
    .reduce((s, o) => s + o.quantityKg, 0);
  const totalFodderStock = Math.max(0, totalHarvestKg - totalSoldKg);
  const today = todayDhaka();

  return (
    <div className="space-y-4 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-bold">
          {bn ? 'ঘাস চাষ, রোটেশন ও সাইলেজ' : 'Fodder Farm & Silage Manager'}
        </h2>
        <button
          type="button"
          onClick={() => onNavigate('ai_advisor')}
          className="px-3.5 py-1.5 rounded-xl font-semibold cursor-pointer"
          style={{
            backgroundColor: 'var(--m3-primary)',
            color: 'var(--m3-on-primary)',
          }}
        >
          {bn ? 'AI ঘাস জমি ও চাহিদা বিশ্লেষণ' : 'AI Fodder Calculator'}
        </button>
      </div>

      <WeatherWidget
        bn={bn}
        location={state.weatherLocation || BANGLADESH_DISTRICTS[0]}
      />

      {/* KPIs */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div
          className="rounded-2xl border p-3"
          style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}
        >
          <div style={{ color: 'var(--m3-on-surface-variant)' }}>
            {bn ? 'মোট জমি (শতক)' : 'Total Plot Land'}
          </div>
          <div className="text-xl font-bold mt-1">{totalLandDecimal} শতক</div>
        </div>
        <div
          className="rounded-2xl border p-3"
          style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}
        >
          <div style={{ color: 'var(--m3-on-surface-variant)' }}>
            {bn ? 'পশুর জন্য প্রয়োজনীয় জমি' : 'Recommended Land Needed'}
          </div>
          <div className="text-xl font-bold mt-1">{neededLandDecimal} শতক</div>
        </div>
        <div
          className="rounded-2xl border p-3"
          style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}
        >
          <div style={{ color: 'var(--m3-on-surface-variant)' }}>
            {bn ? 'মোট সংগ্রহ / মজুত' : 'Harvested / Current Stock'}
          </div>
          <div className="text-base font-bold mt-1">
            {totalHarvestKg} kg / {totalFodderStock} kg
          </div>
        </div>
        <div
          className="rounded-2xl border p-3"
          style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}
        >
          <div style={{ color: 'var(--m3-on-surface-variant)' }}>
            {bn ? 'জমির উৎপাদন ক্ষমতা' : 'Land Productivity'}
          </div>
          <div className="text-base font-bold mt-1">
            {totalLandDecimal > 0
              ? `${(totalHarvestKg / totalLandDecimal).toFixed(1)} kg/শতক`
              : '0 kg/শতক'}
          </div>
        </div>
      </div>

      {/* Digital Plot Map */}
      <div
        className="rounded-2xl border p-4 space-y-3"
        style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="font-semibold text-sm">
            {bn ? 'ডিজিটাল প্লট ম্যাপ (৫০–৬০ দিনের রোটেশন)' : 'Digital Plot Map (Rotation Schedule)'}
          </div>
          <div className="flex items-center gap-2 text-[11px]">
            <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-medium">
              {bn ? 'সবুজ (>৭ দিন)' : '>7d Ready'}
            </span>
            <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 font-medium">
              {bn ? 'হলুদ (১–৭ দিন)' : '1-7d Soon'}
            </span>
            <span className="px-2 py-0.5 rounded-full bg-red-100 text-red-800 font-medium">
              {bn ? 'লাল (কাটার সময়/মেয়াদোত্তীর্ণ)' : 'Overdue/Cut'}
            </span>
          </div>
        </div>
        {plots.length === 0 ? (
          <p style={{ color: 'var(--m3-on-surface-variant)' }}>
            {bn ? 'এখনো কোনো ঘাসের প্লট যোগ করা হয়নি।' : 'No fodder plots added yet.'}
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {plots.map((p) => {
              const nextCut = p.nextHarvestDate || calcNextFodderCutDate(p);
              const daysLeft = nextCut ? daysBetween(today, nextCut) : null;
              const isOverdueOrCut = daysLeft !== null && daysLeft <= 0;
              const isSoon = daysLeft !== null && daysLeft > 0 && daysLeft <= 7;
              const statusPalette = isOverdueOrCut
                ? { border: '#dc2626', bg: '#fef2f2', text: '#991b1b', badgeBg: '#fee2e2' }
                : isSoon
                  ? { border: '#d97706', bg: '#fffbeb', text: '#92400e', badgeBg: '#fef3c7' }
                  : { border: '#16a34a', bg: '#f0fdf4', text: '#075E45', badgeBg: '#dcfce7' };

              const plotHarvests = ops
                .filter((o) => o.plotId === p.id && o.type === 'harvest')
                .sort((a, b) => b.date.localeCompare(a.date));
              const plotProd = plotHarvests.reduce((s, o) => s + o.quantityKg, 0);
              return (
                <div
                  key={p.id}
                  className="rounded-xl border p-3 space-y-1.5"
                  style={{
                    borderColor: statusPalette.border,
                    backgroundColor: statusPalette.bg,
                    color: statusPalette.text,
                  }}
                >
                  <div className="flex items-start justify-between gap-1">
                    <div className="font-bold text-sm">
                      {p.plotName} ({p.areaDecimal} শতক)
                    </div>
                    <span
                      className="px-2 py-0.5 rounded-full text-[10px] font-bold"
                      style={{ backgroundColor: statusPalette.badgeBg }}
                    >
                      {isOverdueOrCut
                        ? bn
                          ? 'কাটার সময়'
                          : 'Due/Cut'
                        : isSoon
                          ? `${daysLeft}d`
                          : `${daysLeft ?? '-'}d`}
                    </span>
                  </div>
                  <div>{p.grassVariety} | {p.rotationDays}d Cycle</div>
                  <div>
                    {bn ? 'মোট উৎপাদন:' : 'Total Yield:'} <b>{plotProd} kg</b>
                  </div>
                  <div className="font-semibold">
                    {isOverdueOrCut
                      ? bn
                        ? '✂ কাটার উপযুক্ত / দ্রুত কাটুন!'
                        : '✂ Ready to Harvest / Overdue!'
                      : `${bn ? 'পরবর্তী কাটা:' : 'Next Cut:'} ${nextCut} (${daysLeft ?? '-'}d)`}
                  </div>
                  {plotHarvests.length > 0 && (
                    <div className="border-t pt-1.5 mt-1 text-[11px] space-y-0.5" style={{ borderColor: `${statusPalette.border}40` }}>
                      <div className="font-semibold">
                        {bn ? 'কাটার লগ (সর্বশেষ):' : 'Harvest Cut Log:'}
                      </div>
                      {plotHarvests.slice(0, 3).map((h) => (
                        <div key={h.id} className="flex justify-between">
                          <span>{h.date}</span>
                          <span>{h.quantityKg} kg</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Add Plot */}
      <div
        className="rounded-2xl border p-4 space-y-3"
        style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}
      >
        <div className="font-semibold text-sm">
          {bn ? 'নতুন ঘাস চাষের প্লট যোগ' : 'Add Fodder Plot'}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <input
            type="text"
            value={plotForm.plotName}
            onChange={(e) => setPlotForm({ ...plotForm, plotName: e.target.value })}
            placeholder={bn ? 'প্লটের নাম *' : 'Plot Name *'}
            className="rounded-xl border px-2.5 py-2"
            style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
          />
          <input
            type="text"
            value={plotForm.grassVariety}
            onChange={(e) => setPlotForm({ ...plotForm, grassVariety: e.target.value })}
            placeholder={bn ? 'ঘাসের জাত (পাকচং/নেপিয়ার)' : 'Grass Variety'}
            className="rounded-xl border px-2.5 py-2"
            style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
          />
          <input
            type="number"
            value={plotForm.areaDecimal}
            onChange={(e) =>
              setPlotForm({ ...plotForm, areaDecimal: Number(e.target.value) || 0 })
            }
            placeholder={bn ? 'জমি (শতক)' : 'Area (Decimal)'}
            className="rounded-xl border px-2.5 py-2"
            style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
          />
          <input
            type="date"
            value={plotForm.plantingDate}
            onChange={(e) =>
              setPlotForm({
                ...plotForm,
                plantingDate: e.target.value,
                nextHarvestDate: addDays(e.target.value, plotForm.rotationDays),
              })
            }
            className="rounded-xl border px-2.5 py-2"
            style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
          />
          <input
            type="text"
            value={plotForm.seedOrCuttingQty}
            onChange={(e) =>
              setPlotForm({ ...plotForm, seedOrCuttingQty: e.target.value })
            }
            placeholder={bn ? 'বীজ / কাটিং সংখ্যা' : 'Seeds / Cuttings'}
            className="rounded-xl border px-2.5 py-2"
            style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
          />
          <input
            type="number"
            value={plotForm.rotationDays}
            onChange={(e) => {
              const rot = Number(e.target.value) || 55;
              setPlotForm({
                ...plotForm,
                rotationDays: rot,
                nextHarvestDate: addDays(
                  plotForm.lastHarvestDate || plotForm.plantingDate,
                  rot,
                ),
              });
            }}
            placeholder={bn ? 'রোটেশন দিন (৫০-৬০)' : 'Rotation Days (50-60)'}
            className="rounded-xl border px-2.5 py-2"
            style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
          />
        </div>
        <button
          type="button"
          onClick={() => {
            if (!plotForm.plotName.trim()) return;
            onSavePlot({ ...plotForm, id: makeId('PLT'), farmId });
            setPlotForm({
              ...plotForm,
              id: makeId('PLT'),
              plotName: '',
              seedOrCuttingQty: '',
            });
          }}
          className="px-4 py-2 rounded-xl font-semibold cursor-pointer"
          style={{ backgroundColor: 'var(--m3-primary)', color: 'var(--m3-on-primary)' }}
        >
          {bn ? 'প্লট সংরক্ষণ' : 'Save Plot'}
        </button>
      </div>

      {/* Harvest / Irrigation / Fertilizer / Sale Operations */}
      <div
        className="rounded-2xl border p-4 space-y-3"
        style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}
      >
        <div className="font-semibold text-sm">
          {bn ? 'ঘাস সংগ্রহ, সেচ, সার ও বিক্রি' : 'Harvest, Irrigation, Fertilizer & Fodder Sale'}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
          <select
            value={opForm.type}
            onChange={(e) =>
              setOpForm({ ...opForm, type: e.target.value as FodderOperation['type'] })
            }
            className="rounded-xl border px-2.5 py-2"
            style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
          >
            <option value="harvest">{bn ? 'ঘাস সংগ্রহ' : 'Harvest'}</option>
            <option value="irrigation">{bn ? 'সেচ ব্যবস্থাপনা' : 'Irrigation'}</option>
            <option value="fertilizer">{bn ? 'সার প্রয়োগ' : 'Fertilizer'}</option>
            <option value="sale">{bn ? 'ঘাস বিক্রি' : 'Fodder Sale'}</option>
          </select>
          <select
            value={opForm.plotId}
            onChange={(e) => setOpForm({ ...opForm, plotId: e.target.value })}
            className="rounded-xl border px-2.5 py-2"
            style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
          >
            <option value="">{bn ? 'প্লট নির্বাচন' : 'Select Plot'}</option>
            {plots.map((p) => (
              <option key={p.id} value={p.id}>
                {p.plotName}
              </option>
            ))}
          </select>
          <input
            type="date"
            value={opForm.date}
            onChange={(e) => setOpForm({ ...opForm, date: e.target.value })}
            className="rounded-xl border px-2.5 py-2"
            style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
          />
          <input
            type="number"
            value={opForm.quantityKg}
            onChange={(e) =>
              setOpForm({ ...opForm, quantityKg: Number(e.target.value) || 0 })
            }
            placeholder={bn ? 'পরিমাণ (কেজি)' : 'Quantity (kg)'}
            className="rounded-xl border px-2.5 py-2"
            style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
          />
          <input
            type="text"
            value={opForm.details}
            onChange={(e) => setOpForm({ ...opForm, details: e.target.value })}
            placeholder={bn ? 'বিবরণ (সার/সেচ/ক্রেতা)' : 'Details'}
            className="rounded-xl border px-2.5 py-2"
            style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
          />
          <input
            type="number"
            value={opForm.cost}
            onChange={(e) => setOpForm({ ...opForm, cost: Number(e.target.value) || 0 })}
            placeholder={bn ? 'খরচ (৳)' : 'Cost (৳)'}
            className="rounded-xl border px-2.5 py-2"
            style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
          />
          <input
            type="number"
            value={opForm.revenue}
            onChange={(e) =>
              setOpForm({ ...opForm, revenue: Number(e.target.value) || 0 })
            }
            placeholder={bn ? 'বিক্রয় আয় (৳)' : 'Revenue (৳)'}
            className="rounded-xl border px-2.5 py-2"
            style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
          />
          <input
            type="date"
            value={opForm.nextDueDate || ''}
            onChange={(e) => setOpForm({ ...opForm, nextDueDate: e.target.value })}
            title={bn ? 'পরবর্তী রিমাইন্ডার তারিখ' : 'Next Due Date'}
            className="rounded-xl border px-2.5 py-2"
            style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
          />
        </div>
        <button
          type="button"
          onClick={() => {
            onSaveOperation({ ...opForm, id: makeId('FOP'), farmId });
            setOpForm({
              ...opForm,
              id: makeId('FOP'),
              quantityKg: 0,
              details: '',
              cost: 0,
              revenue: 0,
            });
          }}
          className="px-4 py-2 rounded-xl font-semibold cursor-pointer"
          style={{ backgroundColor: 'var(--m3-primary)', color: 'var(--m3-on-primary)' }}
        >
          {bn ? 'কার্যক্রম সংরক্ষণ' : 'Save Operation'}
        </button>
      </div>

      {/* Silage Batches */}
      <div
        className="rounded-2xl border p-4 space-y-3"
        style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="font-semibold text-sm">
            {bn ? 'সাইলেজ তৈরি ও সংরক্ষণ' : 'Silage Batches & Expiry'}
          </div>
          <span
            className="px-2.5 py-1 rounded-full text-[11px] font-semibold"
            style={{ backgroundColor: 'var(--m3-primary-container)', color: 'var(--m3-on-primary-container)' }}
          >
            {bn ? 'মোট সাইলেজ:' : 'Total Silage:'}{' '}
            {silage.reduce((sum, s) => sum + s.quantityKg, 0)} kg
          </span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-5 gap-2">
          <input
            type="text"
            value={silForm.batchName}
            onChange={(e) => setSilForm({ ...silForm, batchName: e.target.value })}
            placeholder={bn ? 'সাইলেজ ব্যাচ *' : 'Silage Batch *'}
            className="rounded-xl border px-2.5 py-2"
            style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
          />
          <input
            type="number"
            value={silForm.quantityKg}
            onChange={(e) =>
              setSilForm({ ...silForm, quantityKg: Number(e.target.value) || 0 })
            }
            placeholder={bn ? 'পরিমাণ (কেজি)' : 'Qty (kg)'}
            className="rounded-xl border px-2.5 py-2"
            style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
          />
          <input
            type="date"
            value={silForm.expiryDate}
            onChange={(e) => setSilForm({ ...silForm, expiryDate: e.target.value })}
            className="rounded-xl border px-2.5 py-2"
            style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
          />
          <input
            type="number"
            value={silForm.cost}
            onChange={(e) => setSilForm({ ...silForm, cost: Number(e.target.value) || 0 })}
            placeholder={bn ? 'খরচ (৳)' : 'Cost (৳)'}
            className="rounded-xl border px-2.5 py-2"
            style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
          />
          <button
            type="button"
            onClick={() => {
              if (!silForm.batchName.trim()) return;
              onSaveSilage({ ...silForm, id: makeId('SIL'), farmId });
              setSilForm({ ...silForm, id: makeId('SIL'), batchName: '', quantityKg: 0, cost: 0 });
            }}
            className="px-4 py-2 rounded-xl font-semibold cursor-pointer"
            style={{ backgroundColor: 'var(--m3-primary)', color: 'var(--m3-on-primary)' }}
          >
            {bn ? 'সাইলেজ যোগ' : 'Add Silage'}
          </button>
        </div>
        {silage.map((s) => {
          const daysToExp = (s.expiryDate ? daysBetween(today, s.expiryDate) : null) ?? 999;
          const freshBadge =
            daysToExp <= 0
              ? { bg: '#fee2e2', fg: '#991b1b', label: bn ? 'মেয়াদোত্তীর্ণ' : 'Expired' }
              : daysToExp <= 14
                ? { bg: '#fef3c7', fg: '#92400e', label: bn ? `সতর্কতা (${daysToExp}d)` : `Expiring (${daysToExp}d)` }
                : { bg: '#dcfce7', fg: '#075E45', label: bn ? 'তাজা ও ভালো' : 'Fresh' };
          return (
            <div key={s.id} className="flex flex-wrap justify-between items-center gap-2 border-t pt-1.5" style={{ borderColor: 'var(--m3-outline)' }}>
              <span className="font-medium">
                {s.batchName} ({s.quantityKg} kg)
              </span>
              <span className="flex items-center gap-2">
                <span
                  className="px-2 py-0.5 rounded-full text-[10px] font-bold"
                  style={{ backgroundColor: freshBadge.bg, color: freshBadge.fg }}
                >
                  {freshBadge.label}
                </span>
                <span>
                  {bn ? 'মেয়াদ:' : 'Exp:'} {s.expiryDate} | {formatBDT(s.cost)}
                </span>
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
