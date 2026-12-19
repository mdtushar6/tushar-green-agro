import { useState } from 'react';
import {
  calcPoultryBatchStats,
  formatBDT,
  todayDhaka,
} from '../data/farmCalculators';
import { exportLinesToPdf, makeId } from '../data/farmStore';
import type {
  FarmStateSnapshot,
  PoultryBatch,
  PoultryDailyLog,
} from '../data/farmTypes';

interface PoultryViewProps {
  state: FarmStateSnapshot;
  onSaveBatch: (b: PoultryBatch, isEdit: boolean) => void;
  onSaveDailyLog: (l: PoultryDailyLog) => void;
  onDeleteBatch: (b: PoultryBatch) => void;
}

export function PoultryView({
  state,
  onSaveBatch,
  onSaveDailyLog,
  onDeleteBatch,
}: PoultryViewProps) {
  const bn = state.language === 'bn';
  const farmId = state.activeFarmId;
  const batches = state.poultryBatches.filter((b) => b.farmId === farmId);
  const logs = state.poultryDailyLogs.filter((l) => l.farmId === farmId);
  const activeFarm = state.farms.find((f) => f.id === farmId);

  const [batchForm, setBatchForm] = useState<PoultryBatch>({
    id: makeId('PLT-B'),
    farmId,
    batchCode: '',
    speciesId: 'chicken',
    birdType: 'Broiler',
    breed: '',
    startDate: todayDhaka(),
    initialCount: 100,
    purchaseCost: 0,
    biosecurityNotes: '',
    status: 'active',
    saleRevenue: 0,
  });

  const [dailyForm, setDailyForm] = useState<PoultryDailyLog>({
    id: makeId('PLOG'),
    farmId,
    batchId: '',
    date: todayDhaka(),
    feedKg: 0,
    feedCost: 0,
    avgWeightKg: 0,
    mortalityCount: 0,
    tempC: 30,
    humidityPct: 65,
    medicineCost: 0,
    notes: '',
  });
  const [saleDrafts, setSaleDrafts] = useState<Record<string, string>>({});

  const biosecurityChecklistItems = [
    { key: 'Disinfection', bn: 'জীবাণুনাশক স্প্রে', en: 'Disinfection' },
    { key: 'Footbath', bn: 'ফুটবাথ সক্রিয়', en: 'Footbath' },
    { key: 'Ventilation', bn: 'বায়ু চলাচল', en: 'Ventilation' },
    { key: 'Litter Sanitation', bn: 'লিটার পরিষ্কার', en: 'Litter Sanitation' },
    { key: 'Visitor Log', bn: 'ভিজিটর নিয়ন্ত্রণ', en: 'Visitor Log' },
  ];

  const hasBioItem = (notes: string, key: string) => notes.includes(`[✓] ${key}`);
  const toggleBioItem = (notes: string, key: string) => {
    const tag = `[✓] ${key}`;
    if (notes.includes(tag)) {
      return notes
        .split('|')
        .map((s) => s.trim())
        .filter((s) => s && s !== tag)
        .join(' | ');
    }
    return notes.trim() ? `${notes.trim()} | ${tag}` : tag;
  };

  return (
    <div className="space-y-4 text-xs">
      <h2 className="text-lg font-bold">
        {bn ? 'পোলট্রি ও পাখি ব্যবস্থাপনা (FCR, Mortality, Biosecurity)' : 'Poultry & Bird Management'}
      </h2>

      {/* New Batch */}
      <div
        className="rounded-2xl border p-4 space-y-3"
        style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}
      >
        <div className="font-semibold text-sm">
          {bn ? 'নতুন পোলট্রি ব্যাচ তৈরি' : 'Create Poultry / Bird Batch'}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
          <input
            type="text"
            value={batchForm.batchCode}
            onChange={(e) => setBatchForm({ ...batchForm, batchCode: e.target.value })}
            placeholder={bn ? 'ব্যাচের নাম/নম্বর *' : 'Batch Code *'}
            className="rounded-xl border px-2.5 py-2"
            style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
          />
          <select
            value={batchForm.birdType}
            onChange={(e) => {
              const bt = e.target.value as PoultryBatch['birdType'];
              const sp =
                bt === 'Duck'
                  ? 'duck'
                  : bt === 'Pigeon'
                    ? 'pigeon'
                    : bt === 'Quail'
                      ? 'quail'
                      : 'chicken';
              setBatchForm({ ...batchForm, birdType: bt, speciesId: sp });
            }}
            className="rounded-xl border px-2.5 py-2"
            style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
          >
            <option value="Broiler">Broiler (ব্রয়লার)</option>
            <option value="Layer">Layer (লেয়ার)</option>
            <option value="Sonali">Sonali (সোনালি)</option>
            <option value="Desi">Desi Chicken (দেশি)</option>
            <option value="Duck">Duck (হাঁস)</option>
            <option value="Pigeon">Pigeon (কবুতর)</option>
            <option value="Quail">Quail (কোয়েল)</option>
            <option value="Custom">Custom (অন্যান্য)</option>
          </select>
          <input
            type="text"
            value={batchForm.breed}
            onChange={(e) => setBatchForm({ ...batchForm, breed: e.target.value })}
            placeholder={bn ? 'জাত' : 'Breed'}
            className="rounded-xl border px-2.5 py-2"
            style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
          />
          <input
            type="date"
            value={batchForm.startDate}
            onChange={(e) => setBatchForm({ ...batchForm, startDate: e.target.value })}
            className="rounded-xl border px-2.5 py-2"
            style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
          />
          <input
            type="number"
            value={batchForm.initialCount}
            onChange={(e) =>
              setBatchForm({ ...batchForm, initialCount: Number(e.target.value) || 0 })
            }
            placeholder={bn ? 'বাচ্চার সংখ্যা' : 'Initial Chicks'}
            className="rounded-xl border px-2.5 py-2"
            style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
          />
          <input
            type="number"
            value={batchForm.purchaseCost}
            onChange={(e) =>
              setBatchForm({ ...batchForm, purchaseCost: Number(e.target.value) || 0 })
            }
            placeholder={bn ? 'বাচ্চা ক্রয় খরচ (৳)' : 'Chick Cost (৳)'}
            className="rounded-xl border px-2.5 py-2"
            style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
          />
          <input
            type="text"
            value={batchForm.biosecurityNotes}
            onChange={(e) =>
              setBatchForm({ ...batchForm, biosecurityNotes: e.target.value })
            }
            placeholder={bn ? 'Biosecurity নোট (জীবাণুনাশক)' : 'Biosecurity Notes'}
            className="rounded-xl border px-2.5 py-2"
            style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
          />
          <button
            type="button"
            onClick={() => {
              if (!batchForm.batchCode.trim()) return;
              onSaveBatch({ ...batchForm, id: makeId('PLT-B'), farmId }, false);
              setBatchForm({ ...batchForm, id: makeId('PLT-B'), batchCode: '', purchaseCost: 0 });
            }}
            className="px-4 py-2 rounded-xl font-semibold cursor-pointer"
            style={{ backgroundColor: 'var(--m3-primary)', color: 'var(--m3-on-primary)' }}
          >
            {bn ? 'ব্যাচ তৈরি করুন' : 'Create Batch'}
          </button>
        </div>
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <span className="font-semibold" style={{ color: 'var(--m3-on-surface-variant)' }}>
            {bn ? 'বায়োসিকিউরিটি চেকলিস্ট:' : 'Biosecurity Checklist:'}
          </span>
          {biosecurityChecklistItems.map((item) => (
            <label key={item.key} className="inline-flex items-center gap-1 cursor-pointer px-2 py-1 rounded-lg border" style={{ borderColor: 'var(--m3-outline)' }}>
              <input
                type="checkbox"
                checked={hasBioItem(batchForm.biosecurityNotes, item.key)}
                onChange={() =>
                  setBatchForm({
                    ...batchForm,
                    biosecurityNotes: toggleBioItem(batchForm.biosecurityNotes, item.key),
                  })
                }
                className="accent-[#075E45]"
              />
              <span>{bn ? item.bn : item.en}</span>
            </label>
          ))}
        </div>
      </div>

      {/* Daily Poultry Log */}
      <div
        className="rounded-2xl border p-4 space-y-3"
        style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}
      >
        <div className="font-semibold text-sm">
          {bn ? 'দৈনিক পোলট্রি রেকর্ড (খাদ্য, ওজন, মৃত্যু, তাপমাত্রা, আর্দ্রতা)' : 'Daily Batch Log'}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
          <select
            value={dailyForm.batchId}
            onChange={(e) => setDailyForm({ ...dailyForm, batchId: e.target.value })}
            className="rounded-xl border px-2.5 py-2"
            style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
          >
            <option value="">{bn ? 'ব্যাচ নির্বাচন *' : 'Select Batch *'}</option>
            {batches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.batchCode} ({b.birdType})
              </option>
            ))}
          </select>
          <input
            type="date"
            value={dailyForm.date}
            onChange={(e) => setDailyForm({ ...dailyForm, date: e.target.value })}
            className="rounded-xl border px-2.5 py-2"
            style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
          />
          <input
            type="number"
            value={dailyForm.feedKg}
            onChange={(e) =>
              setDailyForm({ ...dailyForm, feedKg: Number(e.target.value) || 0 })
            }
            placeholder={bn ? 'খাদ্য (কেজি)' : 'Feed (kg)'}
            className="rounded-xl border px-2.5 py-2"
            style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
          />
          <input
            type="number"
            value={dailyForm.feedCost}
            onChange={(e) =>
              setDailyForm({ ...dailyForm, feedCost: Number(e.target.value) || 0 })
            }
            placeholder={bn ? 'খাদ্য খরচ (৳)' : 'Feed Cost (৳)'}
            className="rounded-xl border px-2.5 py-2"
            style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
          />
          <input
            type="number"
            step="0.01"
            value={dailyForm.avgWeightKg}
            onChange={(e) =>
              setDailyForm({ ...dailyForm, avgWeightKg: Number(e.target.value) || 0 })
            }
            placeholder={bn ? 'গড় ওজন (কেজি)' : 'Avg Weight (kg)'}
            className="rounded-xl border px-2.5 py-2"
            style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
          />
          <input
            type="number"
            value={dailyForm.mortalityCount}
            onChange={(e) =>
              setDailyForm({ ...dailyForm, mortalityCount: Number(e.target.value) || 0 })
            }
            placeholder={bn ? 'মৃত সংখ্যা' : 'Mortality'}
            className="rounded-xl border px-2.5 py-2"
            style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
          />
          <input
            type="number"
            value={dailyForm.tempC}
            onChange={(e) =>
              setDailyForm({ ...dailyForm, tempC: Number(e.target.value) || 0 })
            }
            placeholder={bn ? 'তাপমাত্রা (°C)' : 'Temp (°C)'}
            className="rounded-xl border px-2.5 py-2"
            style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
          />
          <input
            type="number"
            value={dailyForm.humidityPct}
            onChange={(e) =>
              setDailyForm({ ...dailyForm, humidityPct: Number(e.target.value) || 0 })
            }
            placeholder={bn ? 'আর্দ্রতা (%)' : 'Humidity (%)'}
            className="rounded-xl border px-2.5 py-2"
            style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
          />
          <input
            type="number"
            value={dailyForm.medicineCost}
            onChange={(e) =>
              setDailyForm({ ...dailyForm, medicineCost: Number(e.target.value) || 0 })
            }
            placeholder={bn ? 'ওষুধ/চিকিৎসা খরচ (৳)' : 'Med Cost (৳)'}
            className="rounded-xl border px-2.5 py-2"
            style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
          />
          <button
            type="button"
            onClick={() => {
              if (!dailyForm.batchId) return;
              onSaveDailyLog({ ...dailyForm, id: makeId('PLOG'), farmId });
              setDailyForm({
                ...dailyForm,
                id: makeId('PLOG'),
                feedKg: 0,
                feedCost: 0,
                mortalityCount: 0,
                medicineCost: 0,
              });
            }}
            className="px-4 py-2 rounded-xl font-semibold cursor-pointer"
            style={{ backgroundColor: 'var(--m3-primary)', color: 'var(--m3-on-primary)' }}
          >
            {bn ? 'দৈনিক লগ সংরক্ষণ' : 'Save Daily Log'}
          </button>
        </div>
      </div>

      {/* Batch Cards with FCR / Mortality / P&L */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {batches.map((b) => {
          const st = calcPoultryBatchStats(b, logs);
          const batchVacs = state.vaccinations.filter(
            (v) => v.farmId === farmId && v.targetId === b.id,
          );
          return (
            <div
              key={b.id}
              className="rounded-2xl border p-4 space-y-2"
              style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}
            >
              <div className="flex justify-between items-start">
                <div>
                  <div className="text-sm font-bold">
                    {b.batchCode} ({b.birdType})
                  </div>
                  <div style={{ color: 'var(--m3-on-surface-variant)' }}>
                    {bn ? 'শুরু:' : 'Start:'} {b.startDate} • {st.ageDays}{' '}
                    {bn ? 'দিন' : 'days'}
                  </div>
                </div>
                <span className="font-semibold">
                  {st.aliveCount} / {b.initialCount} {bn ? 'জীবিত' : 'alive'}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-1.5">
                <div><b>FCR:</b> {st.fcr.toFixed(2)}</div>
                <div><b>{bn ? 'মৃত্যুহার:' : 'Mortality:'}</b> {st.mortalityRatePct.toFixed(1)}%</div>
                <div><b>{bn ? 'মোট খাদ্য:' : 'Feed:'}</b> {st.totalFeedKg.toFixed(1)} kg</div>
                <div><b>{bn ? 'কেজি প্রতি খরচ:' : 'Cost/kg:'}</b> {formatBDT(st.costPerKgMeat)}</div>
                <div><b>{bn ? 'মোট খরচ:' : 'Total Cost:'}</b> {formatBDT(st.totalCost)}</div>
                <div><b>{bn ? 'লাভ/ক্ষতি:' : 'Net P&L:'}</b> {formatBDT(st.netProfit)}</div>
              </div>

              <div style={{ color: 'var(--m3-on-surface-variant)' }}>
                {bn ? 'টিকা:' : 'Vaccines:'} {batchVacs.length} | Biosecurity: {b.biosecurityNotes || '-'}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {biosecurityChecklistItems.map((item) => {
                  const checked = hasBioItem(b.biosecurityNotes, item.key);
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() =>
                        onSaveBatch(
                          {
                            ...b,
                            biosecurityNotes: toggleBioItem(b.biosecurityNotes, item.key),
                          },
                          true,
                        )
                      }
                      className="px-2 py-0.5 rounded-full border text-[11px] font-medium cursor-pointer"
                      style={{
                        borderColor: checked ? '#075E45' : 'var(--m3-outline)',
                        backgroundColor: checked ? '#E6F4EF' : 'transparent',
                        color: checked ? '#075E45' : 'var(--m3-on-surface-variant)',
                      }}
                    >
                      {checked ? '✓ ' : '+ '}
                      {bn ? item.bn : item.en}
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap gap-2 items-center pt-1">
                <input
                  type="number"
                  value={saleDrafts[b.id] ?? String(b.saleRevenue)}
                  onChange={(e) =>
                    setSaleDrafts((prev) => ({ ...prev, [b.id]: e.target.value }))
                  }
                  placeholder={bn ? 'বিক্রি আয় (৳)' : 'Sale Revenue (৳)'}
                  className="w-32 rounded-lg border px-2 py-1"
                  style={{ borderColor: 'var(--m3-outline)' }}
                />
                {saleDrafts[b.id] !== undefined && Number(saleDrafts[b.id] || 0) !== b.saleRevenue && (
                  <button
                    type="button"
                    onClick={() => {
                      onSaveBatch(
                        { ...b, saleRevenue: Number(saleDrafts[b.id]) || 0 },
                        true,
                      );
                      setSaleDrafts((prev) => {
                        const next = { ...prev };
                        delete next[b.id];
                        return next;
                      });
                    }}
                    className="px-2.5 py-1 rounded-lg font-semibold cursor-pointer"
                    style={{ backgroundColor: 'var(--m3-primary)', color: 'var(--m3-on-primary)' }}
                  >
                    {bn ? 'আয় সেভ (PIN)' : 'Save (PIN)'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() =>
                    exportLinesToPdf(
                      `Poultry Batch Report - ${b.batchCode}`,
                      [
                        `Farm: ${activeFarm?.name}`,
                        `Batch: ${b.batchCode} | Type: ${b.birdType} (${b.breed})`,
                        `Age: ${st.ageDays} days | Alive: ${st.aliveCount}/${b.initialCount}`,
                        `Mortality Rate: ${st.mortalityRatePct.toFixed(2)}%`,
                        `Total Feed: ${st.totalFeedKg.toFixed(2)} kg | Avg Wt: ${st.latestAvgWeightKg} kg`,
                        `FCR: ${st.fcr.toFixed(2)} | Cost/kg Meat: BDT ${st.costPerKgMeat.toFixed(2)}`,
                        `Total Cost: BDT ${st.totalCost} | Revenue: BDT ${b.saleRevenue} | Net: BDT ${st.netProfit}`,
                      ],
                      `poultry-${b.batchCode}.pdf`,
                      activeFarm?.logoDataUrl,
                    )
                  }
                  className="px-2.5 py-1 rounded-lg border cursor-pointer"
                  style={{ borderColor: 'var(--m3-outline)', color: 'var(--m3-primary)' }}
                >
                  {bn ? 'ব্যাচ রিপোর্ট PDF' : 'Batch PDF'}
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteBatch(b)}
                  className="font-semibold cursor-pointer"
                  style={{ color: 'var(--m3-error)' }}
                >
                  {bn ? 'মুছুন' : 'Delete'}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
