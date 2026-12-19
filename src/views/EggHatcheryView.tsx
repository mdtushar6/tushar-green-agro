import { useState } from 'react';
import {
  addDays,
  calcEggSummary,
  calcHatchRatePct,
  formatBDT,
  todayDhaka,
} from '../data/farmCalculators';
import { makeId } from '../data/farmStore';
import type {
  EggLog,
  FarmStateSnapshot,
  IncubatorBatch,
} from '../data/farmTypes';

interface EggHatcheryViewProps {
  state: FarmStateSnapshot;
  onSaveEggLog: (log: EggLog) => void;
  onSaveIncubator: (inc: IncubatorBatch, isEdit: boolean) => void;
}

export function EggHatcheryView({
  state,
  onSaveEggLog,
  onSaveIncubator,
}: EggHatcheryViewProps) {
  const bn = state.language === 'bn';
  const farmId = state.activeFarmId;
  const batches = state.poultryBatches.filter((b) => b.farmId === farmId);
  const eggLogs = state.eggLogs.filter((e) => e.farmId === farmId);
  const incBatches = state.incubatorBatches.filter((i) => i.farmId === farmId);

  const eggSummary = calcEggSummary(eggLogs);

  const [eggForm, setEggForm] = useState<EggLog>({
    id: makeId('EGG'),
    farmId,
    batchId: '',
    date: todayDhaka(),
    goodEggs: 0,
    brokenEggs: 0,
    spoiledEggs: 0,
    soldEggs: 0,
    salePriceTotal: 0,
    productionCost: 0,
  });

  const [incForm, setIncForm] = useState<IncubatorBatch>({
    id: makeId('INC'),
    farmId,
    batchName: '',
    speciesId: 'chicken',
    setDate: todayDhaka(),
    eggCount: 100,
    expectedHatchDate: addDays(todayDhaka(), 21),
    tempC: 37.5,
    humidityPct: 55,
    hatchedCount: 0,
    chickSaleRevenue: 0,
    cost: 0,
    status: 'incubating',
  });
  const [incDrafts, setIncDrafts] = useState<
    Record<string, { hatchedCount: number; chickSaleRevenue: number }>
  >({});

  const handleIncSpeciesOrDate = (speciesId: string, setDate: string) => {
    const sp = state.speciesCatalog.find((s) => s.id === speciesId);
    const days = sp?.gestationOrIncubationDays || 21;
    setIncForm((prev) => ({
      ...prev,
      speciesId,
      setDate,
      expectedHatchDate: setDate ? addDays(setDate, days) : '',
    }));
  };

  return (
    <div className="space-y-4 text-xs">
      <h2 className="text-lg font-bold">
        {bn ? 'ডিম ও হ্যাচারি (ইনকিউবেটর) ব্যবস্থাপনা' : 'Egg & Hatchery Management'}
      </h2>

      {/* Egg Summary Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="rounded-2xl border p-3" style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}>
          <div style={{ color: 'var(--m3-on-surface-variant)' }}>
            {bn ? 'ভালো / ভাঙা / নষ্ট ডিম' : 'Good / Broken / Spoiled'}
          </div>
          <div className="font-bold text-sm mt-1">
            {eggSummary.totalGood} / {eggSummary.totalBroken} / {eggSummary.totalSpoiled}
          </div>
        </div>
        <div className="rounded-2xl border p-3" style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}>
          <div style={{ color: 'var(--m3-on-surface-variant)' }}>
            {bn ? 'বর্তমান ডিমের স্টক' : 'Current Egg Stock'}
          </div>
          <div className="font-bold text-xl mt-1">{eggSummary.currentStock}</div>
        </div>
        <div className="rounded-2xl border p-3" style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}>
          <div style={{ color: 'var(--m3-on-surface-variant)' }}>
            {bn ? 'প্রতি ডিম উৎপাদন খরচ' : 'Cost per Egg'}
          </div>
          <div className="font-bold text-lg mt-1">{formatBDT(eggSummary.costPerEgg)}</div>
        </div>
        <div className="rounded-2xl border p-3" style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}>
          <div style={{ color: 'var(--m3-on-surface-variant)' }}>
            {bn ? 'ডিম বিক্রি লাভ/ক্ষতি' : 'Egg Net Profit'}
          </div>
          <div className="font-bold text-lg mt-1">
            {formatBDT(eggSummary.totalRevenue - eggSummary.totalCost)}
          </div>
        </div>
      </div>

      {/* Daily Egg Log */}
      <div className="rounded-2xl border p-4 space-y-3" style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}>
        <div className="font-semibold text-sm">
          {bn ? 'দৈনিক ডিম উৎপাদন ও বিক্রি' : 'Daily Egg Collection & Sales'}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
          <select
            value={eggForm.batchId}
            onChange={(e) => setEggForm({ ...eggForm, batchId: e.target.value })}
            className="rounded-xl border px-2.5 py-2"
            style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
          >
            <option value="">{bn ? 'ব্যাচ (ঐচ্ছিক)' : 'Batch (opt)'}</option>
            {batches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.batchCode}
              </option>
            ))}
          </select>
          <input
            type="date"
            value={eggForm.date}
            onChange={(e) => setEggForm({ ...eggForm, date: e.target.value })}
            className="rounded-xl border px-2.5 py-2"
            style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
          />
          <input
            type="number"
            value={eggForm.goodEggs}
            onChange={(e) =>
              setEggForm({ ...eggForm, goodEggs: Number(e.target.value) || 0 })
            }
            placeholder={bn ? 'ভালো ডিম' : 'Good Eggs'}
            className="rounded-xl border px-2.5 py-2"
            style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
          />
          <input
            type="number"
            value={eggForm.brokenEggs}
            onChange={(e) =>
              setEggForm({ ...eggForm, brokenEggs: Number(e.target.value) || 0 })
            }
            placeholder={bn ? 'ভাঙা ডিম' : 'Broken'}
            className="rounded-xl border px-2.5 py-2"
            style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
          />
          <input
            type="number"
            value={eggForm.spoiledEggs}
            onChange={(e) =>
              setEggForm({ ...eggForm, spoiledEggs: Number(e.target.value) || 0 })
            }
            placeholder={bn ? 'নষ্ট ডিম' : 'Spoiled'}
            className="rounded-xl border px-2.5 py-2"
            style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
          />
          <input
            type="number"
            value={eggForm.soldEggs}
            onChange={(e) =>
              setEggForm({ ...eggForm, soldEggs: Number(e.target.value) || 0 })
            }
            placeholder={bn ? 'বিক্রিত ডিম' : 'Sold Eggs'}
            className="rounded-xl border px-2.5 py-2"
            style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
          />
          <input
            type="number"
            value={eggForm.salePriceTotal}
            onChange={(e) =>
              setEggForm({ ...eggForm, salePriceTotal: Number(e.target.value) || 0 })
            }
            placeholder={bn ? 'বিক্রয় আয় (৳)' : 'Sale Revenue (৳)'}
            className="rounded-xl border px-2.5 py-2"
            style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
          />
          <input
            type="number"
            value={eggForm.productionCost}
            onChange={(e) =>
              setEggForm({ ...eggForm, productionCost: Number(e.target.value) || 0 })
            }
            placeholder={bn ? 'খরচ (৳)' : 'Cost (৳)'}
            className="rounded-xl border px-2.5 py-2"
            style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
          />
        </div>
        <button
          type="button"
          onClick={() => {
            onSaveEggLog({ ...eggForm, id: makeId('EGG'), farmId });
            setEggForm({
              ...eggForm,
              id: makeId('EGG'),
              goodEggs: 0,
              brokenEggs: 0,
              spoiledEggs: 0,
              soldEggs: 0,
              salePriceTotal: 0,
              productionCost: 0,
            });
          }}
          className="px-4 py-2 rounded-xl font-semibold cursor-pointer"
          style={{ backgroundColor: 'var(--m3-primary)', color: 'var(--m3-on-primary)' }}
        >
          {bn ? 'ডিমের হিসাব সংরক্ষণ' : 'Save Egg Log'}
        </button>
      </div>

      {/* Incubator Management */}
      <div className="rounded-2xl border p-4 space-y-3" style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}>
        <div className="font-semibold text-sm">
          {bn ? 'ইনকিউবেটর ও হ্যাচারি ব্যাচ' : 'Incubator & Hatchery Management'}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
          <input
            type="text"
            value={incForm.batchName}
            onChange={(e) => setIncForm({ ...incForm, batchName: e.target.value })}
            placeholder={bn ? 'ব্যাচের নাম *' : 'Batch Name *'}
            className="rounded-xl border px-2.5 py-2"
            style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
          />
          <select
            value={incForm.speciesId}
            onChange={(e) => handleIncSpeciesOrDate(e.target.value, incForm.setDate)}
            className="rounded-xl border px-2.5 py-2"
            style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
          >
            {state.speciesCatalog
              .filter((s) => s.category === 'poultry')
              .map((s) => (
                <option key={s.id} value={s.id}>
                  {bn ? s.nameBn : s.nameEn} ({s.gestationOrIncubationDays}d)
                </option>
              ))}
          </select>
          <input
            type="date"
            value={incForm.setDate}
            onChange={(e) => handleIncSpeciesOrDate(incForm.speciesId, e.target.value)}
            className="rounded-xl border px-2.5 py-2"
            style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
          />
          <input
            type="date"
            value={incForm.expectedHatchDate}
            onChange={(e) =>
              setIncForm({ ...incForm, expectedHatchDate: e.target.value })
            }
            className="rounded-xl border px-2.5 py-2"
            style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
          />
          <input
            type="number"
            value={incForm.eggCount}
            onChange={(e) =>
              setIncForm({ ...incForm, eggCount: Number(e.target.value) || 0 })
            }
            placeholder={bn ? 'বসানো ডিমের সংখ্যা' : 'Eggs Set'}
            className="rounded-xl border px-2.5 py-2"
            style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
          />
          <input
            type="number"
            step="0.1"
            value={incForm.tempC}
            onChange={(e) =>
              setIncForm({ ...incForm, tempC: Number(e.target.value) || 0 })
            }
            placeholder={bn ? 'তাপমাত্রা (°C)' : 'Temp (°C)'}
            className="rounded-xl border px-2.5 py-2"
            style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
          />
          <input
            type="number"
            value={incForm.humidityPct}
            onChange={(e) =>
              setIncForm({ ...incForm, humidityPct: Number(e.target.value) || 0 })
            }
            placeholder={bn ? 'আর্দ্রতা (%)' : 'Humidity (%)'}
            className="rounded-xl border px-2.5 py-2"
            style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
          />
          <input
            type="number"
            value={incForm.cost}
            onChange={(e) =>
              setIncForm({ ...incForm, cost: Number(e.target.value) || 0 })
            }
            placeholder={bn ? 'খরচ (৳)' : 'Cost (৳)'}
            className="rounded-xl border px-2.5 py-2"
            style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
          />
        </div>
        <button
          type="button"
          onClick={() => {
            if (!incForm.batchName.trim()) return;
            onSaveIncubator({ ...incForm, id: makeId('INC'), farmId }, false);
            setIncForm({ ...incForm, id: makeId('INC'), batchName: '' });
          }}
          className="px-4 py-2 rounded-xl font-semibold cursor-pointer"
          style={{ backgroundColor: 'var(--m3-primary)', color: 'var(--m3-on-primary)' }}
        >
          {bn ? 'ইনকিউবেটর ব্যাচ যোগ' : 'Add Incubator Batch'}
        </button>

        <div className="space-y-2 pt-2">
          {incBatches.map((inc) => (
            <div
              key={inc.id}
              className="rounded-xl border p-3 flex flex-wrap items-center justify-between gap-2"
              style={{ borderColor: 'var(--m3-outline)' }}
            >
              <div>
                <div className="font-semibold">
                  {inc.batchName} ({inc.eggCount} {bn ? 'ডিম' : 'eggs'}) •{' '}
                  {inc.tempC}°C / {inc.humidityPct}%
                </div>
                <div style={{ color: 'var(--m3-on-surface-variant)' }}>
                  {bn ? 'বসানো:' : 'Set:'} {inc.setDate} |{' '}
                  {bn ? 'সম্ভাব্য হ্যাচিং:' : 'Expected:'} {inc.expectedHatchDate} |{' '}
                  <b>Hatch Rate: {calcHatchRatePct(inc).toFixed(1)}%</b>
                </div>
              </div>
              <div className="flex flex-wrap gap-2 items-center">
                {(() => {
                  const draft = incDrafts[inc.id] ?? {
                    hatchedCount: inc.hatchedCount,
                    chickSaleRevenue: inc.chickSaleRevenue,
                  };
                  const dirty =
                    draft.hatchedCount !== inc.hatchedCount ||
                    draft.chickSaleRevenue !== inc.chickSaleRevenue;
                  return (
                    <>
                      <input
                        type="number"
                        value={draft.hatchedCount}
                        onChange={(e) => {
                          const count = Number(e.target.value) || 0;
                          setIncDrafts((prev) => ({
                            ...prev,
                            [inc.id]: { ...draft, hatchedCount: count },
                          }));
                        }}
                        placeholder={bn ? 'ফোটা বাচ্চা' : 'Hatched'}
                        className="w-24 rounded-lg border px-2 py-1"
                        style={{ borderColor: 'var(--m3-outline)' }}
                      />
                      <input
                        type="number"
                        value={draft.chickSaleRevenue}
                        onChange={(e) => {
                          const rev = Number(e.target.value) || 0;
                          setIncDrafts((prev) => ({
                            ...prev,
                            [inc.id]: { ...draft, chickSaleRevenue: rev },
                          }));
                        }}
                        placeholder={bn ? 'বাচ্চা বিক্রি (৳)' : 'Chick Sales (৳)'}
                        className="w-28 rounded-lg border px-2 py-1"
                        style={{ borderColor: 'var(--m3-outline)' }}
                      />
                      {dirty && (
                        <button
                          type="button"
                          onClick={() => {
                            onSaveIncubator(
                              {
                                ...inc,
                                hatchedCount: draft.hatchedCount,
                                chickSaleRevenue: draft.chickSaleRevenue,
                                status: draft.hatchedCount > 0 ? 'hatched' : inc.status,
                              },
                              true,
                            );
                            setIncDrafts((prev) => {
                              const next = { ...prev };
                              delete next[inc.id];
                              return next;
                            });
                          }}
                          className="px-2.5 py-1 rounded-lg font-semibold cursor-pointer"
                          style={{ backgroundColor: 'var(--m3-primary)', color: 'var(--m3-on-primary)' }}
                        >
                          {bn ? 'সেভ (PIN)' : 'Save (PIN)'}
                        </button>
                      )}
                    </>
                  );
                })()}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
