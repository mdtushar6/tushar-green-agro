import { useMemo, useState } from 'react';
import {
  calcDairySummary,
  formatBDT,
  todayDhaka,
} from '../data/farmCalculators';
import { makeId } from '../data/farmStore';
import type { DairyLog, FarmStateSnapshot } from '../data/farmTypes';
import { DualBarChart } from '../components/Charts';

interface DairyViewProps {
  state: FarmStateSnapshot;
  onSaveDairy: (log: DairyLog) => void;
  onDeleteDairy: (log: DairyLog) => void;
}

export function DairyView({
  state,
  onSaveDairy,
  onDeleteDairy,
}: DairyViewProps) {
  const bn = state.language === 'bn';
  const farmId = state.activeFarmId;
  const animals = state.animals.filter(
    (a) => a.farmId === farmId && a.gender === 'female',
  );
  const logs = state.dairyLogs.filter((d) => d.farmId === farmId);
  const summary = calcDairySummary(logs);

  const [form, setForm] = useState<DairyLog>({
    id: makeId('DRY'),
    farmId,
    animalId: '',
    date: todayDhaka(),
    morningLiters: 0,
    noonLiters: 0,
    eveningLiters: 0,
    calfConsumedLiters: 0,
    familyConsumedLiters: 0,
    spoiledLiters: 0,
    soldLiters: 0,
    pricePerLiter: 80,
    productionCost: 0,
    buyerName: '',
    paidAmount: 0,
    lactationStage: 'Mid Lactation',
  });

  const [logLimit, setLogLimit] = useState(50);
  const animalMap = useMemo(() => {
    const m = new Map<string, string>();
    for (const a of animals) m.set(a.id, a.name);
    return m;
  }, [animals]);

  const today = todayDhaka();
  const month = today.slice(0, 7);
  const year = today.slice(0, 4);
  const rowTotal = (l: DairyLog) => l.morningLiters + (l.noonLiters || 0) + l.eveningLiters;
  const dailyTotal = logs
    .filter((l) => l.date === today)
    .reduce((s, l) => s + rowTotal(l), 0);
  const monthlyTotal = logs
    .filter((l) => l.date.startsWith(month))
    .reduce((s, l) => s + rowTotal(l), 0);
  const annualTotal = logs
    .filter((l) => l.date.startsWith(year))
    .reduce((s, l) => s + rowTotal(l), 0);

  // Feed vs Milk comparison by date (O(D + F))
  const feedVsMilk = useMemo(() => {
    const milkMap = new Map<string, number>();
    for (const l of logs) {
      milkMap.set(l.date, (milkMap.get(l.date) || 0) + rowTotal(l));
    }
    const feedMap = new Map<string, number>();
    for (const f of state.feedLogs) {
      if (f.farmId === farmId) {
        feedMap.set(f.date, (feedMap.get(f.date) || 0) + f.quantityKg);
      }
    }
    return Array.from(milkMap.keys())
      .sort()
      .slice(-7)
      .map((dt) => ({
        label: dt.slice(5),
        primary: milkMap.get(dt) || 0,
        secondary: feedMap.get(dt) || 0,
      }));
  }, [logs, state.feedLogs, farmId]);

  // Buyer dues
  const buyerDues = useMemo(() => {
    const map = new Map<string, { billed: number; paid: number }>();
    for (const l of logs) {
      if (!l.buyerName.trim()) continue;
      const cur = map.get(l.buyerName) ?? { billed: 0, paid: 0 };
      cur.billed += l.soldLiters * l.pricePerLiter;
      cur.paid += l.paidAmount;
      map.set(l.buyerName, cur);
    }
    return Array.from(map.entries());
  }, [logs]);

  return (
    <div className="space-y-4 text-xs">
      <h2 className="text-lg font-bold">
        {bn ? 'দুগ্ধ উৎপাদন ব্যবস্থাপনা (Dairy)' : 'Dairy Management'}
      </h2>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="rounded-2xl border p-3" style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}>
          <div style={{ color: 'var(--m3-on-surface-variant)' }}>
            {bn ? 'দৈনিক / মাসিক / বার্ষিক (লিটার)' : 'Daily / Monthly / Annual (L)'}
          </div>
          <div className="font-bold text-sm mt-1">
            {dailyTotal.toFixed(1)} / {monthlyTotal.toFixed(1)} / {annualTotal.toFixed(1)} L
          </div>
        </div>
        <div className="rounded-2xl border p-3" style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}>
          <div style={{ color: 'var(--m3-on-surface-variant)' }}>
            {bn ? 'প্রতি লিটার উৎপাদন খরচ' : 'Cost per Liter'}
          </div>
          <div className="font-bold text-lg mt-1">{formatBDT(summary.costPerLiter)}</div>
        </div>
        <div className="rounded-2xl border p-3" style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}>
          <div style={{ color: 'var(--m3-on-surface-variant)' }}>
            {bn ? 'মোট দুধ বিক্রি আয়' : 'Milk Revenue'}
          </div>
          <div className="font-bold text-lg mt-1">{formatBDT(summary.totalRevenue)}</div>
        </div>
        <div className="rounded-2xl border p-3" style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}>
          <div style={{ color: 'var(--m3-on-surface-variant)' }}>
            {bn ? 'ক্রেতার বকেয়া' : 'Buyer Due'}
          </div>
          <div className="font-bold text-lg mt-1" style={{ color: summary.totalDue > 0 ? 'var(--m3-error)' : 'var(--m3-primary)' }}>
            {formatBDT(summary.totalDue)}
          </div>
        </div>
      </div>

      {/* Add Dairy Log */}
      <div className="rounded-2xl border p-4 space-y-3" style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}>
        <div className="font-semibold text-sm">
          {bn ? 'সকাল, দুপুর ও বিকেলের দুধ এবং ব্যবহার/বিক্রি' : 'Log Morning / Noon / Evening Milk & Usage'}
        </div>
        <div className="text-[11px]" style={{ color: 'var(--m3-on-surface-variant)' }}>
          {bn
            ? `বাছুর পান: ${summary.calfConsumedLiters.toFixed(1)}L | পরিবার: ${summary.familyConsumedLiters.toFixed(1)}L | নষ্ট: ${summary.spoiledLiters.toFixed(1)}L`
            : `Calf: ${summary.calfConsumedLiters.toFixed(1)}L | Family: ${summary.familyConsumedLiters.toFixed(1)}L | Spoiled: ${summary.spoiledLiters.toFixed(1)}L`}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
          <select
            value={form.animalId}
            onChange={(e) => setForm({ ...form, animalId: e.target.value })}
            className="rounded-xl border px-2.5 py-2"
            style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
          >
            <option value="">{bn ? 'মাদি পশু নির্বাচন *' : 'Select Animal *'}</option>
            {animals.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name} ({a.id})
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
            step="0.1"
            value={form.morningLiters}
            onChange={(e) =>
              setForm({ ...form, morningLiters: Number(e.target.value) || 0 })
            }
            placeholder={bn ? 'সকালের দুধ (লি.)' : 'Morning (L)'}
            className="rounded-xl border px-2.5 py-2"
            style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
          />
          <input
            type="number"
            step="0.1"
            value={form.noonLiters || 0}
            onChange={(e) =>
              setForm({ ...form, noonLiters: Number(e.target.value) || 0 })
            }
            placeholder={bn ? 'দুপুরের দুধ (লি.)' : 'Noon (L)'}
            className="rounded-xl border px-2.5 py-2"
            style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
          />
          <input
            type="number"
            step="0.1"
            value={form.eveningLiters}
            onChange={(e) =>
              setForm({ ...form, eveningLiters: Number(e.target.value) || 0 })
            }
            placeholder={bn ? 'বিকেলের দুধ (লি.)' : 'Evening (L)'}
            className="rounded-xl border px-2.5 py-2"
            style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
          />
          <input
            type="number"
            step="0.1"
            value={form.calfConsumedLiters || 0}
            onChange={(e) =>
              setForm({ ...form, calfConsumedLiters: Number(e.target.value) || 0 })
            }
            placeholder={bn ? 'বাছুর পান (লি.)' : 'Calf Fed (L)'}
            className="rounded-xl border px-2.5 py-2"
            style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
          />
          <input
            type="number"
            step="0.1"
            value={form.familyConsumedLiters || 0}
            onChange={(e) =>
              setForm({ ...form, familyConsumedLiters: Number(e.target.value) || 0 })
            }
            placeholder={bn ? 'পরিবার ব্যবহার (লি.)' : 'Family Use (L)'}
            className="rounded-xl border px-2.5 py-2"
            style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
          />
          <input
            type="number"
            step="0.1"
            value={form.spoiledLiters || 0}
            onChange={(e) =>
              setForm({ ...form, spoiledLiters: Number(e.target.value) || 0 })
            }
            placeholder={bn ? 'নষ্ট দুধ (লি.)' : 'Spoiled (L)'}
            className="rounded-xl border px-2.5 py-2"
            style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
          />
          <input
            type="number"
            step="0.1"
            value={form.soldLiters}
            onChange={(e) =>
              setForm({ ...form, soldLiters: Number(e.target.value) || 0 })
            }
            placeholder={bn ? 'বিক্রিত লিটার' : 'Sold (L)'}
            className="rounded-xl border px-2.5 py-2"
            style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
          />
          <input
            type="number"
            value={form.pricePerLiter}
            onChange={(e) =>
              setForm({ ...form, pricePerLiter: Number(e.target.value) || 0 })
            }
            placeholder={bn ? 'মূল্য (৳/লিটার)' : 'Price/L (৳)'}
            className="rounded-xl border px-2.5 py-2"
            style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
          />
          <input
            type="text"
            value={form.buyerName}
            onChange={(e) => setForm({ ...form, buyerName: e.target.value })}
            placeholder={bn ? 'ক্রেতার নাম' : 'Buyer Name'}
            className="rounded-xl border px-2.5 py-2"
            style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
          />
          <input
            type="number"
            value={form.paidAmount}
            onChange={(e) =>
              setForm({ ...form, paidAmount: Number(e.target.value) || 0 })
            }
            placeholder={bn ? 'পরিশোধিত টাকা (৳)' : 'Paid Amount (৳)'}
            className="rounded-xl border px-2.5 py-2"
            style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
          />
          <input
            type="number"
            value={form.productionCost}
            onChange={(e) =>
              setForm({ ...form, productionCost: Number(e.target.value) || 0 })
            }
            placeholder={bn ? 'উৎপাদন খরচ (৳)' : 'Cost (৳)'}
            className="rounded-xl border px-2.5 py-2"
            style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
          />
          <input
            type="text"
            value={form.lactationStage}
            onChange={(e) =>
              setForm({ ...form, lactationStage: e.target.value })
            }
            placeholder={bn ? 'Lactation ধাপ' : 'Lactation Stage'}
            className="rounded-xl border px-2.5 py-2"
            style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
          />
        </div>
        <button
          type="button"
          onClick={() => {
            if (!form.animalId) return;
            onSaveDairy({ ...form, id: makeId('DRY'), farmId });
            setForm({
              ...form,
              id: makeId('DRY'),
              morningLiters: 0,
              noonLiters: 0,
              eveningLiters: 0,
              calfConsumedLiters: 0,
              familyConsumedLiters: 0,
              spoiledLiters: 0,
              soldLiters: 0,
              paidAmount: 0,
              productionCost: 0,
            });
          }}
          className="px-4 py-2 rounded-xl font-semibold cursor-pointer"
          style={{ backgroundColor: 'var(--m3-primary)', color: 'var(--m3-on-primary)' }}
        >
          {bn ? 'দুধের হিসাব সংরক্ষণ' : 'Save Dairy Log'}
        </button>
      </div>

      {/* Feed vs Milk Chart & Buyer Dues */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="rounded-2xl border p-4 space-y-2" style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}>
          <div className="font-semibold text-sm">
            {bn ? 'দুধ উৎপাদন বনাম খাদ্য ব্যবহার গ্রাফ' : 'Milk (L) vs Feed (kg) Chart'}
          </div>
          <DualBarChart
            data={feedVsMilk}
            primaryLabel={bn ? 'দুধ (লিটার)' : 'Milk (L)'}
            secondaryLabel={bn ? 'খাদ্য (কেজি)' : 'Feed (kg)'}
          />
        </div>

        <div className="rounded-2xl border p-4 space-y-2" style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}>
          <div className="font-semibold text-sm">
            {bn ? 'দুধের ক্রেতা ও বকেয়া হিসাব' : 'Dairy Buyers & Due Balances'}
          </div>
          {buyerDues.length === 0 ? (
            <p style={{ color: 'var(--m3-on-surface-variant)' }}>
              {bn ? 'কোনো ক্রেতার হিসাব নেই' : 'No buyer records yet'}
            </p>
          ) : (
            buyerDues.map(([buyer, st]) => (
              <div key={buyer} className="flex justify-between border-b py-1" style={{ borderColor: 'var(--m3-outline)' }}>
                <span>{buyer}</span>
                <span>
                  {bn ? 'বিল:' : 'Billed:'} {formatBDT(st.billed)} |{' '}
                  <b>{bn ? 'বাকি:' : 'Due:'} {formatBDT(Math.max(0, st.billed - st.paid))}</b>
                </span>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Log List */}
      <div className="space-y-1.5">
        {logs.slice(0, logLimit).map((l) => (
          <div
            key={l.id}
            className="rounded-xl border p-2.5 flex justify-between items-center"
            style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}
          >
            <span>
              {l.date} | {animalMap.get(l.animalId) || l.animalId} |{' '}
              <b>{rowTotal(l).toFixed(1)} L</b> ({l.lactationStage})
              {(l.calfConsumedLiters || 0) > 0 ? ` · বাছুর ${l.calfConsumedLiters}L` : ''}
            </span>
            <button
              type="button"
              onClick={() => onDeleteDairy(l)}
              className="font-semibold cursor-pointer"
              style={{ color: 'var(--m3-error)' }}
            >
              {bn ? 'মুছুন' : 'Delete'}
            </button>
          </div>
        ))}
        {logs.length > logLimit && (
          <button
            type="button"
            onClick={() => setLogLimit((n) => n + 50)}
            className="w-full py-2 rounded-xl border font-semibold cursor-pointer"
            style={{ borderColor: 'var(--m3-outline)', color: 'var(--m3-primary)' }}
          >
            {bn ? `আরও দেখুন (${logs.length - logLimit}টি বাকি)` : `Show More (${logs.length - logLimit} remaining)`}
          </button>
        )}
      </div>
    </div>
  );
}
