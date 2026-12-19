import { useMemo, useState } from 'react';
import { AlertTriangle, TrendingUp } from 'lucide-react';
import {
  calcAnimalAdgAndProjection,
  formatBDT,
  formatDateLocalized,
  todayDhaka,
} from '../data/farmCalculators';
import { makeId } from '../data/farmStore';
import type { FarmStateSnapshot, WeightRecord } from '../data/farmTypes';
import { SimpleLineChart } from '../components/Charts';

interface GrowthViewProps {
  state: FarmStateSnapshot;
  onSaveWeight: (w: WeightRecord) => void;
  onDeleteWeight: (w: WeightRecord) => void;
}

export function GrowthView({
  state,
  onSaveWeight,
  onDeleteWeight,
}: GrowthViewProps) {
  const bn = state.language === 'bn';
  const farmId = state.activeFarmId;
  const animals = state.animals.filter((a) => a.farmId === farmId && !a.archived);
  const weights = state.weights.filter((w) => w.farmId === farmId);

  const [form, setForm] = useState<WeightRecord>({
    id: makeId('WGT'),
    farmId,
    animalId: '',
    date: todayDhaka(),
    weightKg: 0,
    feedUsedKg: 0,
    feedCost: 0,
    notes: '',
  });
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [compareQuery, setCompareQuery] = useState('');
  const [historyLimit, setHistoryLimit] = useState(50);
  const [targetSaleWeight, setTargetSaleWeight] = useState(40);

  const animalMap = useMemo(() => {
    const m = new Map<string, (typeof animals)[number]>();
    for (const a of animals) m.set(a.id, a);
    return m;
  }, [animals]);

  const weightsByAnimal = useMemo(() => {
    const m = new Map<string, WeightRecord[]>();
    for (const w of weights) {
      const arr = m.get(w.animalId);
      if (arr) arr.push(w);
      else m.set(w.animalId, [w]);
    }
    return m;
  }, [weights]);

  const selectedAnimal = form.animalId ? animalMap.get(form.animalId) : undefined;
  const selectedStats = useMemo(
    () =>
      calcAnimalAdgAndProjection(
        selectedAnimal,
        weightsByAnimal.get(form.animalId) || [],
      ),
    [selectedAnimal, weightsByAnimal, form.animalId],
  );

  const weightAlerts = useMemo(() => {
    return animals
      .filter((a) => a.status !== 'sold' && a.status !== 'deceased')
      .map((a) => ({
        animal: a,
        stats: calcAnimalAdgAndProjection(a, weightsByAnimal.get(a.id) || []),
      }))
      .filter((x) => x.stats.weightDropAlert);
  }, [animals, weightsByAnimal]);

  const breedComparison = useMemo(() => {
    const map = new Map<string, { count: number; totalWeight: number; adgSum: number; adgCount: number }>();
    for (const a of animals) {
      if (a.status === 'sold' || a.status === 'deceased') continue;
      const key = `${a.speciesId} · ${a.breed || (bn ? 'সাধারণ' : 'Standard')}`;
      const st = calcAnimalAdgAndProjection(a, weightsByAnimal.get(a.id) || []);
      const cur = map.get(key) ?? { count: 0, totalWeight: 0, adgSum: 0, adgCount: 0 };
      cur.count += 1;
      cur.totalWeight += a.currentWeightKg || 0;
      if (st.hasEnoughData) {
        cur.adgSum += st.adgGramsPerDay;
        cur.adgCount += 1;
      }
      map.set(key, cur);
    }
    return Array.from(map.entries()).map(([breedLabel, v]) => ({
      breedLabel,
      count: v.count,
      avgWeightKg: v.count > 0 ? v.totalWeight / v.count : 0,
      avgAdgG: v.adgCount > 0 ? v.adgSum / v.adgCount : null,
    }));
  }, [animals, weightsByAnimal, bn]);

  const chartSeries = useMemo(() => {
    const ids =
      compareIds.length > 0
        ? compareIds
        : form.animalId
          ? [form.animalId]
          : animals.slice(0, 3).map((a) => a.id);
    const palette = ['#075E45', '#00695C', '#d97706', '#dc2626'];
    return ids.map((id, idx) => {
      const a = animalMap.get(id);
      const pts = [...(weightsByAnimal.get(id) || [])]
        .sort((x, y) => x.date.localeCompare(y.date))
        .map((w) => ({ label: formatDateLocalized(w.date, state.language), value: w.weightKg }));
      return {
        name: a?.name || id,
        color: palette[idx % palette.length],
        points: pts,
      };
    });
  }, [compareIds, form.animalId, animals, animalMap, weightsByAnimal, state.language]);

  const filteredCompareAnimals = useMemo(() => {
    const q = compareQuery.trim().toLowerCase();
    if (!q) return animals.slice(0, 30);
    return animals
      .filter((a) => a.name.toLowerCase().includes(q) || a.id.toLowerCase().includes(q))
      .slice(0, 30);
  }, [animals, compareQuery]);

  const daysToTarget =
    selectedStats.hasEnoughData && selectedStats.adgGramsPerDay > 0 && selectedAnimal
      ? Math.max(
          0,
          Math.ceil(
            ((targetSaleWeight - selectedAnimal.currentWeightKg) * 1000) /
              selectedStats.adgGramsPerDay,
          ),
        )
      : null;

  return (
    <div className="space-y-4 text-xs tabular-nums">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-bold inline-flex items-center gap-2">
          <TrendingUp className="w-5 h-5" style={{ color: 'var(--m3-primary)' }} />
          {bn ? 'ওজন ও বৃদ্ধি বিশ্লেষণ (Growth & ADG)' : 'Growth & ADG Management'}
        </h2>
      </div>

      {/* Herd-wide Weight Drop Alert Banner */}
      {weightAlerts.length > 0 && (
        <div
          className="rounded-2xl border p-3 space-y-1"
          style={{
            backgroundColor: 'rgba(217, 119, 6, 0.08)',
            borderColor: '#d97706',
            color: '#92400e',
          }}
        >
          <div className="font-bold flex items-center gap-1.5">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            {bn
              ? `ওজন হ্রাস সতর্কতা (${weightAlerts.length}টি পশু): দ্রুত স্বাস্থ্য ও কৃমিনাশক পরীক্ষা করুন`
              : `Weight Drop Alert (${weightAlerts.length} animals): Inspect health & deworming`}
          </div>
          <div className="text-[11px]">
            {weightAlerts
              .map(
                (x) =>
                  `${x.animal.name} (${x.animal.id}): ${x.stats.weightDeltaLatestKg.toFixed(1)} kg`,
              )
              .join(' · ')}
          </div>
        </div>
      )}

      {/* Log Weight */}
      <div
        className="rounded-2xl border p-4 space-y-3"
        style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}
      >
        <div className="font-semibold text-sm">
          {bn ? 'নিয়মিত ওজন মাপার রেকর্ড' : 'Log Weight Measurement'}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <select
            value={form.animalId}
            onChange={(e) => setForm({ ...form, animalId: e.target.value })}
            className="rounded-xl border px-2.5 py-2"
            style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
          >
            <option value="">{bn ? 'পশু নির্বাচন *' : 'Select Animal *'}</option>
            {animals.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name} ({a.id}) — {a.currentWeightKg} kg
              </option>
            ))}
          </select>
          <input
            type="date"
            value={form.date}
            onChange={(e) => setForm({ ...form, date: e.target.value })}
            className="rounded-xl border px-2.5 py-2"
            style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
          />
          <input
            type="number"
            value={form.weightKg}
            onChange={(e) => setForm({ ...form, weightKg: Number(e.target.value) || 0 })}
            placeholder={bn ? 'ওজন (কেজি) *' : 'Weight (kg) *'}
            className="rounded-xl border px-2.5 py-2"
            style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
          />
          <input
            type="number"
            value={form.feedUsedKg}
            onChange={(e) => setForm({ ...form, feedUsedKg: Number(e.target.value) || 0 })}
            placeholder={bn ? 'খাদ্য ব্যবহার (কেজি)' : 'Feed Used (kg)'}
            className="rounded-xl border px-2.5 py-2"
            style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
          />
          <input
            type="number"
            value={form.feedCost}
            onChange={(e) => setForm({ ...form, feedCost: Number(e.target.value) || 0 })}
            placeholder={bn ? 'খাদ্য খরচ (৳)' : 'Feed Cost (৳)'}
            className="rounded-xl border px-2.5 py-2"
            style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
          />
          <button
            type="button"
            onClick={() => {
              if (!form.animalId || form.weightKg <= 0) return;
              onSaveWeight({ ...form, id: makeId('WGT'), farmId });
              setForm({
                ...form,
                id: makeId('WGT'),
                weightKg: 0,
                feedUsedKg: 0,
                feedCost: 0,
                notes: '',
              });
            }}
            className="px-4 py-2 rounded-xl font-semibold cursor-pointer"
            style={{ backgroundColor: 'var(--m3-primary)', color: 'var(--m3-on-primary)' }}
          >
            {bn ? 'ওজন সংরক্ষণ' : 'Save Weight'}
          </button>
        </div>
      </div>

      {/* ADG & Projection Calculator with Insufficient Data Guard */}
      {selectedAnimal && (
        <div
          className="rounded-2xl border p-4 space-y-2.5"
          style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}
        >
          <div className="font-semibold text-sm">
            {bn ? 'ADG ও ভবিষ্যৎ ওজন বিশ্লেষণ:' : 'ADG & Projection:'} {selectedAnimal.name}
          </div>
          {!selectedStats.hasEnoughData && (
            <div
              className="rounded-xl border px-3 py-2 text-[11px]"
              style={{
                backgroundColor: 'var(--m3-background)',
                borderColor: 'var(--m3-outline)',
                color: 'var(--m3-on-surface-variant)',
              }}
            >
              {bn
                ? `পূর্বাভাসের জন্য কমপক্ষে ২টি ভিন্ন তারিখের ওজন রেকর্ড প্রয়োজন (বর্তমান তথ্য পয়েন্ট: ${selectedStats.dataPointsCount})।`
                : `At least 2 weight records on different dates are required for projections (current points: ${selectedStats.dataPointsCount}).`}
            </div>
          )}
          {selectedStats.weightDropAlert && (
            <div
              className="rounded-xl border px-3 py-2 text-[11px] font-semibold"
              style={{
                backgroundColor: 'rgba(217, 119, 6, 0.08)',
                borderColor: '#d97706',
                color: '#b45309',
              }}
            >
              {bn
                ? `সতর্কতা: সর্বশেষ পরিমাপে ওজন ${Math.abs(selectedStats.weightDeltaLatestKg).toFixed(1)} কেজি কমেছে!`
                : `Alert: Weight dropped by ${Math.abs(selectedStats.weightDeltaLatestKg).toFixed(1)} kg in latest log!`}
            </div>
          )}
          <div className="grid grid-cols-2 sm:grid-cols-6 gap-2">
            <div>
              <b>ADG:</b> {selectedStats.adgGramsPerDay.toFixed(1)} g/day
            </div>
            <div>
              <b>{bn ? 'মোট বৃদ্ধি:' : 'Total Gain:'}</b> {selectedStats.totalGainKg.toFixed(2)} kg
            </div>
            <div>
              <b>{bn ? 'বৃদ্ধির হার:' : 'Gain %:'}</b> {selectedStats.weightGainPct.toFixed(1)}%
            </div>
            <div>
              <b>{bn ? 'প্রতি কেজি খরচ:' : 'Cost/kg Gain:'}</b> {formatBDT(selectedStats.costPerKgGain)}
            </div>
            <div>
              <b>{bn ? '৩০ / ৬০ দিন:' : '30d / 60d:'}</b>{' '}
              {selectedStats.projected30dWeightKg != null && selectedStats.projected60dWeightKg != null
                ? `${selectedStats.projected30dWeightKg.toFixed(1)} / ${selectedStats.projected60dWeightKg.toFixed(1)} kg`
                : bn
                  ? 'অপর্যাপ্ত'
                  : 'N/A'}
            </div>
            <div>
              <b>{bn ? '৯০ দিন:' : '90d:'}</b>{' '}
              {selectedStats.projected90dWeightKg != null
                ? `${selectedStats.projected90dWeightKg.toFixed(1)} kg`
                : bn
                  ? 'অপর্যাপ্ত'
                  : 'N/A'}
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <span>{bn ? 'বিক্রির লক্ষ্য ওজন (কেজি):' : 'Target Sale Weight (kg):'}</span>
            <input
              type="number"
              value={targetSaleWeight}
              onChange={(e) => setTargetSaleWeight(Number(e.target.value) || 0)}
              className="w-24 rounded-lg border px-2 py-1"
              style={{ borderColor: 'var(--m3-outline)', backgroundColor: 'var(--m3-background)' }}
            />
            <span>
              {daysToTarget !== null
                ? `${bn ? 'বিক্রির সম্ভাব্য সময়:' : 'Est. Days to Target:'} ${daysToTarget} ${bn ? 'দিন' : 'days'}`
                : bn
                  ? 'সঠিক পূর্বাভাসের জন্য ২+ তারিখের ওজন রেকর্ড দিন'
                  : 'Add 2+ dated weight logs to estimate'}
            </span>
          </div>
        </div>
      )}

      {/* Breed Comparison */}
      {breedComparison.length > 0 && (
        <div
          className="rounded-2xl border p-4 space-y-2"
          style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}
        >
          <div className="font-semibold text-sm">
            {bn ? 'জাত অনুযায়ী ওজন ও ADG তুলনা' : 'Breed-Wise Weight & ADG Comparison'}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {breedComparison.map((b) => (
              <div
                key={b.breedLabel}
                className="rounded-xl border p-2.5"
                style={{ borderColor: 'var(--m3-outline)', backgroundColor: 'var(--m3-background)' }}
              >
                <div className="font-bold">{b.breedLabel}</div>
                <div className="text-[11px]" style={{ color: 'var(--m3-on-surface-variant)' }}>
                  {bn ? 'সংখ্যা:' : 'Count:'} {b.count} · {bn ? 'গড় ওজন:' : 'Avg Wt:'}{' '}
                  {b.avgWeightKg.toFixed(1)} kg · ADG:{' '}
                  {b.avgAdgG != null ? `${b.avgAdgG.toFixed(1)} g/d` : bn ? 'তথ্য কম' : 'N/A'}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Multi-Animal Comparison Chart */}
      <div
        className="rounded-2xl border p-4 space-y-3"
        style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="font-semibold text-sm">
            {bn ? 'ওজন বৃদ্ধির গ্রাফ ও একাধিক পশু তুলনা' : 'Weight Growth & Comparison'}
          </div>
          {animals.length > 10 && (
            <input
              type="text"
              value={compareQuery}
              onChange={(e) => setCompareQuery(e.target.value)}
              placeholder={bn ? 'পশু খুঁজুন (নাম / ID)...' : 'Filter animals...'}
              className="rounded-lg border px-2.5 py-1 text-xs"
              style={{ borderColor: 'var(--m3-outline)', backgroundColor: 'var(--m3-background)' }}
            />
          )}
          <div className="flex flex-wrap gap-2 w-full">
            {filteredCompareAnimals.map((a) => (
              <label key={a.id} className="flex items-center gap-1 cursor-pointer">
                <input
                  type="checkbox"
                  checked={compareIds.includes(a.id)}
                  onChange={(e) =>
                    setCompareIds((prev) =>
                      e.target.checked ? [...prev, a.id] : prev.filter((id) => id !== a.id),
                    )
                  }
                  className="accent-[#075E45]"
                />
                <span>{a.name}</span>
              </label>
            ))}
          </div>
        </div>
        <SimpleLineChart series={chartSeries} unit="kg" />
      </div>

      {/* History */}
      <div className="space-y-1.5">
        {weights.slice(0, historyLimit).map((w) => (
          <div
            key={w.id}
            className="rounded-xl border p-2.5 flex justify-between items-center gap-2"
            style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}
          >
            <span>
              <b>{animalMap.get(w.animalId)?.name || w.animalId}</b> ·{' '}
              {formatDateLocalized(w.date, state.language)} · <b>{w.weightKg} kg</b> ·{' '}
              {bn ? 'খাদ্য:' : 'Feed:'} {w.feedUsedKg} kg ({formatBDT(w.feedCost)})
            </span>
            <button
              type="button"
              onClick={() => onDeleteWeight(w)}
              className="font-semibold cursor-pointer"
              style={{ color: 'var(--m3-error)' }}
            >
              {bn ? 'মুছুন' : 'Delete'}
            </button>
          </div>
        ))}
        {weights.length > historyLimit && (
          <button
            type="button"
            onClick={() => setHistoryLimit((n) => n + 50)}
            className="w-full py-2 rounded-xl border font-semibold cursor-pointer"
            style={{ borderColor: 'var(--m3-outline)', color: 'var(--m3-primary)' }}
          >
            {bn ? `আরও দেখুন (${weights.length - historyLimit}টি বাকি)` : `Show More (${weights.length - historyLimit} remaining)`}
          </button>
        )}
      </div>
    </div>
  );
}
