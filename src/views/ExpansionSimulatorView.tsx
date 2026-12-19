import { useMemo, useState } from 'react';
import {
  calcDailyFeedRequirement,
  calcWaterDailyRequirement,
  formatBDT,
  runExpansionSimulation,
  type ExpansionInputs,
} from '../data/farmCalculators';
import type { FarmStateSnapshot, NavSection } from '../data/farmTypes';
import { DualBarChart } from '../components/Charts';

const HERD_PRESETS = [10, 20, 50, 100, 200, 500] as const;

export function ExpansionSimulatorView({
  state,
  onNavigate,
}: {
  state: FarmStateSnapshot;
  onNavigate: (tab: NavSection) => void;
}) {
  const bn = state.language === 'bn';
  const farmId = state.activeFarmId;
  const activeAnimals = state.animals.filter(
    (a) => a.farmId === farmId && !a.archived && a.status !== 'sold' && a.status !== 'deceased',
  );
  const currentSheds = (state.sheds || []).filter((s) => s.farmId === farmId);
  const currentShedSqFt = currentSheds.reduce((s, x) => s + x.totalSqFt, 0);
  const currentFeedStockKg = state.inventory
    .filter((i) => i.farmId === farmId && i.category === 'feed')
    .reduce((s, i) => s + Math.max(0, i.quantity), 0);

  const [inputs, setInputs] = useState<ExpansionInputs>({
    newAnimalCount: 20,
    costPerAnimal: 15000,
    newPoultryCount: 500,
    costPerChick: 45,
    dailyFeedKgPerAnimal: 0.6,
    feedCostPerKg: 48,
    fodderKgPerAnimal: 3.5,
    housingSqFtPerAnimal: 15,
    extraWorkers: 1,
    salaryPerWorker: 12000,
    monthlyUtilitiesAndMisc: 6000,
    expectedMonthlyRevenueNormal: 65000,
    poultryCycleMonths: 2,
    poultryRevenuePerBird: 210,
    bestCaseMultiplier: 1.25,
    worstCaseMultiplier: 0.72,
  });

  const [scenarioFocus, setScenarioFocus] = useState<'all' | 'worst' | 'normal' | 'best'>('all');
  const [aiAdvice, setAiAdvice] = useState('');
  const [busy, setBusy] = useState(false);

  const result = useMemo(() => runExpansionSimulation(inputs), [inputs]);

  const currentReq = useMemo(
    () => calcDailyFeedRequirement(activeAnimals, state.speciesCatalog),
    [activeAnimals, state.speciesCatalog],
  );
  const currentWater = useMemo(
    () => calcWaterDailyRequirement(activeAnimals, state.speciesCatalog),
    [activeAnimals, state.speciesCatalog],
  );

  const addedDailyWaterLiters = inputs.newAnimalCount * 6 + inputs.newPoultryCount * 0.25;
  const totalDailyWaterLiters = currentWater.totalLitersPerDay + addedDailyWaterLiters;
  const monthlyVaccineAndVetBdt = inputs.newAnimalCount * 45 + inputs.newPoultryCount * 10;
  const totalCombinedFeedKgDay = currentReq.concentrateKg + result.dailyFeedKgTotal;
  const projectedFeedStockDays =
    totalCombinedFeedKgDay > 0 ? Math.floor(currentFeedStockKg / totalCombinedFeedKgDay) : 0;

  const visibleScenarios = useMemo(() => {
    if (scenarioFocus === 'all') return result.scenarios;
    return result.scenarios.filter((s) => s.name === scenarioFocus);
  }, [result.scenarios, scenarioFocus]);

  const chartData = result.scenarios.map((s) => ({
    label:
      s.name === 'best'
        ? bn
          ? 'আশাবাদী (১২ মাস)'
          : 'Optimistic (12m)'
        : s.name === 'normal'
          ? bn
            ? 'প্রত্যাশিত (১২ মাস)'
            : 'Expected (12m)'
          : bn
            ? 'রক্ষণশীল (১২ মাস)'
            : 'Conservative (12m)',
    primary: Math.round(s.month12Revenue),
    secondary: Math.round(s.month12Expense),
  }));

  const applyLivestockPreset = (count: number) => {
    setInputs((prev) => ({
      ...prev,
      newAnimalCount: count,
      extraWorkers: Math.max(1, Math.ceil(count / 25)),
      expectedMonthlyRevenueNormal: count * 3200,
    }));
  };

  const askAiExpansion = async () => {
    setBusy(true);
    try {
      const res = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          provider: state.aiProvider,
          model: state.aiModel,
          mode: 'expansion',
          language: state.language,
          prompt: `Evaluate this livestock/poultry expansion plan in BDT and give actionable risk & cash-flow advice:\nInputs: ${JSON.stringify(inputs)}\nSimulation Result: ${JSON.stringify(result)}\nWater L/day: ${totalDailyWaterLiters}\nMonthly Vaccine/Vet Est: ${monthlyVaccineAndVetBdt}`,
        }),
      });
      const rawText = await res.text();
      let data: { text?: string; error?: string } = {};
      try {
        data = rawText ? (JSON.parse(rawText) as { text?: string; error?: string }) : {};
      } catch {
        data = { error: `HTTP ${res.status}: Invalid server response` };
      }
      if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
      setAiAdvice(data.text || '');
    } catch (e) {
      setAiAdvice(
        bn
          ? `স্থানীয় বিশ্লেষণ (অফলাইন): ${inputs.newAnimalCount}টি নতুন পশুর জন্য দৈনিক ${totalDailyWaterLiters.toFixed(0)} লিটার পানি, মাসিক আনুমানিক টিকা/চিকিৎসা বাজেট ${formatBDT(monthlyVaccineAndVetBdt)}, এবং মূলধন ফেরত আসতে প্রায় ${result.breakEvenMonthsNormal || 'N/A'} মাস লাগবে। (${e instanceof Error ? e.message : ''})`
          : e instanceof Error
            ? e.message
            : 'AI unavailable',
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4 text-xs tabular-nums">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-bold">
            {bn
              ? 'খামার সম্প্রসারণ সিমুলেটর (১০–৫০০ পশু স্কেলিং)'
              : 'Farm Expansion Simulator (10–500 Scaling)'}
          </h2>
          <div className="text-[11px]" style={{ color: 'var(--m3-on-surface-variant)' }}>
            {bn
              ? 'পানি ও টিকার খরচ · স্টক পর্যাপ্ততা যাচাই · রক্ষণশীল/প্রত্যাশিত/আশাবাদী বিশ্লেষণ'
              : 'Water & vaccine costs · Current stock adequacy · Conservative/Expected/Optimistic scenarios'}
          </div>
        </div>
        <button
          type="button"
          disabled={busy}
          onClick={() => void askAiExpansion()}
          className="px-3.5 py-2 rounded-xl font-semibold cursor-pointer"
          style={{ backgroundColor: 'var(--m3-primary)', color: 'var(--m3-on-primary)' }}
        >
          {busy
            ? bn
              ? 'বিশ্লেষণ চলছে...'
              : 'Analyzing...'
            : bn
              ? 'AI সম্প্রসারণ পরামর্শ'
              : 'AI Expansion Advisor'}
        </button>
      </div>

      {/* Herd Size Presets */}
      <div
        className="rounded-2xl border p-3.5 flex flex-wrap items-center justify-between gap-2"
        style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}
      >
        <span className="font-semibold">
          {bn ? 'দ্রুত সম্প্রসারণ প্রিসেট (নতুন পশু):' : 'Quick Livestock Presets:'}
        </span>
        <div className="flex flex-wrap gap-1.5">
          {HERD_PRESETS.map((cnt) => (
            <button
              key={cnt}
              type="button"
              onClick={() => applyLivestockPreset(cnt)}
              className="px-3 py-1 rounded-xl border font-semibold cursor-pointer"
              style={{
                backgroundColor: inputs.newAnimalCount === cnt ? 'var(--m3-primary)' : 'var(--m3-background)',
                color: inputs.newAnimalCount === cnt ? 'var(--m3-on-primary)' : 'var(--m3-on-surface)',
                borderColor: inputs.newAnimalCount === cnt ? 'var(--m3-primary)' : 'var(--m3-outline)',
              }}
            >
              {cnt} {bn ? 'টি' : 'hd'}
            </button>
          ))}
        </div>
      </div>

      {/* Editable Assumptions */}
      <div
        className="rounded-2xl border p-4 space-y-3"
        style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}
      >
        <div className="font-semibold text-sm">
          {bn ? 'বিনিয়োগ ও খরচের অনুমান পরিবর্তন করুন' : 'Editable Planning Assumptions'}
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {(
            [
              ['newAnimalCount', bn ? 'নতুন গবাদিপশুর সংখ্যা' : 'New Livestock Count'],
              ['costPerAnimal', bn ? 'প্রতি পশুর দাম (৳)' : 'Cost/Animal (৳)'],
              ['newPoultryCount', bn ? 'নতুন পোলট্রি বাচ্চা' : 'New Poultry Count'],
              ['costPerChick', bn ? 'প্রতি বাচ্চার দাম (৳)' : 'Cost/Chick (৳)'],
              ['dailyFeedKgPerAnimal', bn ? 'দৈনিক দানাদার/পশু (kg)' : 'Daily Feed/Animal (kg)'],
              ['feedCostPerKg', bn ? 'খাদ্যের দাম (৳/kg)' : 'Feed Cost (৳/kg)'],
              ['fodderKgPerAnimal', bn ? 'দৈনিক ঘাস/পশু (kg)' : 'Daily Fodder/Animal (kg)'],
              ['housingSqFtPerAnimal', bn ? 'জায়গা/পশু (sq ft)' : 'Space/Animal (sq ft)'],
              ['extraWorkers', bn ? 'অতিরিক্ত শ্রমিক' : 'Extra Workers'],
              ['salaryPerWorker', bn ? 'শ্রমিকের বেতন (৳/মাস)' : 'Worker Salary (৳)'],
              ['monthlyUtilitiesAndMisc', bn ? 'বিদ্যুৎ ও অন্যান্য (৳/মাস)' : 'Utilities/Misc (৳)'],
              ['expectedMonthlyRevenueNormal', bn ? 'মাসিক গবাদি আয় (৳)' : 'Monthly Livestock Rev (৳)'],
              ['poultryCycleMonths', bn ? 'পোলট্রি সাইকেল (মাস)' : 'Poultry Cycle (mo)'],
              ['poultryRevenuePerBird', bn ? 'প্রতি পাখি বিক্রি (৳)' : 'Revenue/Bird (৳)'],
              ['bestCaseMultiplier', bn ? 'আশাবাদী গুণক' : 'Optimistic Multiplier'],
              ['worstCaseMultiplier', bn ? 'রক্ষণশীল গুণক' : 'Conservative Multiplier'],
            ] as const
          ).map(([key, label]) => (
            <label key={key} className="block space-y-1">
              <span style={{ color: 'var(--m3-on-surface-variant)' }}>{label}</span>
              <input
                type="number"
                step="0.05"
                value={inputs[key]}
                onChange={(e) => setInputs({ ...inputs, [key]: Number(e.target.value) || 0 })}
                className="w-full rounded-xl border px-2.5 py-1.5"
                style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
              />
            </label>
          ))}
        </div>
      </div>

      {/* Resource & Break-even Outputs */}
      <div className="grid grid-cols-2 sm:grid-cols-6 gap-2.5">
        <div className="rounded-2xl border p-3" style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}>
          <div style={{ color: 'var(--m3-on-surface-variant)' }}>{bn ? 'প্রাথমিক খরচ (Capex)' : 'Initial Capex'}</div>
          <div className="font-bold text-base mt-1">{formatBDT(result.initialCapex)}</div>
        </div>
        <div className="rounded-2xl border p-3" style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}>
          <div style={{ color: 'var(--m3-on-surface-variant)' }}>{bn ? 'মাসিক পরিচালন + টিকা' : 'Monthly Opex + Vac'}</div>
          <div className="font-bold text-base mt-1">{formatBDT(result.monthlyOpex + monthlyVaccineAndVetBdt)}</div>
        </div>
        <div className="rounded-2xl border p-3" style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}>
          <div style={{ color: 'var(--m3-on-surface-variant)' }}>{bn ? 'দৈনিক পানি (মোট)' : 'Total Water/Day'}</div>
          <div className="font-bold text-base mt-1">{totalDailyWaterLiters.toFixed(0)} L</div>
        </div>
        <div className="rounded-2xl border p-3" style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}>
          <div style={{ color: 'var(--m3-on-surface-variant)' }}>{bn ? 'ঘাসের জমি' : 'Fodder Land'}</div>
          <div className="font-bold text-base mt-1">{result.fodderLandDecimalNeeded} শতক</div>
        </div>
        <div className="rounded-2xl border p-3" style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}>
          <div style={{ color: 'var(--m3-on-surface-variant)' }}>{bn ? 'খাদ্য স্টক পর্যাপ্ততা' : 'Stock Adequacy'}</div>
          <div className="font-bold text-sm mt-1">
            {projectedFeedStockDays} {bn ? 'দিন' : 'days'} · {result.housingSqFtNeeded.toFixed(0)} sq ft
            {currentShedSqFt > 0 ? ` (শেড: ${currentShedSqFt})` : ''}
          </div>
        </div>
        <div className="rounded-2xl border p-3" style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}>
          <div style={{ color: 'var(--m3-on-surface-variant)' }}>{bn ? 'Break-even সময়' : 'Break-even'}</div>
          <div className="font-bold text-base mt-1" style={{ color: 'var(--m3-primary)' }}>
            {result.breakEvenMonthsNormal > 0
              ? `${result.breakEvenMonthsNormal} ${bn ? 'মাস' : 'months'}`
              : bn
                ? 'লাভজনক নয়'
                : 'Not profitable'}
          </div>
        </div>
      </div>

      {/* Scenario Filter & Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="rounded-2xl border p-4 space-y-2.5" style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="font-semibold text-sm">
              {bn ? 'রক্ষণশীল / প্রত্যাশিত / আশাবাদী তুলনা' : 'Conservative / Expected / Optimistic'}
            </div>
            <div className="flex gap-1">
              {(
                [
                  ['all', bn ? 'সব' : 'All'],
                  ['worst', bn ? 'রক্ষণশীল' : 'Conservative'],
                  ['normal', bn ? 'প্রত্যাশিত' : 'Expected'],
                  ['best', bn ? 'আশাবাদী' : 'Optimistic'],
                ] as const
              ).map(([k, lbl]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setScenarioFocus(k)}
                  className="px-2 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer"
                  style={{
                    backgroundColor: scenarioFocus === k ? 'var(--m3-primary)' : 'var(--m3-background)',
                    color: scenarioFocus === k ? 'var(--m3-on-primary)' : 'var(--m3-on-surface)',
                    borderColor: 'var(--m3-outline)',
                  }}
                >
                  {lbl}
                </button>
              ))}
            </div>
          </div>

          {visibleScenarios.map((s) => {
            const label =
              s.name === 'best'
                ? bn
                  ? 'আশাবাদী (Optimistic)'
                  : 'Optimistic'
                : s.name === 'normal'
                  ? bn
                    ? 'প্রত্যাশিত (Expected)'
                    : 'Expected'
                  : bn
                    ? 'রক্ষণশীল (Conservative)'
                    : 'Conservative';
            return (
              <div key={s.name} className="rounded-xl border p-3 space-y-1" style={{ borderColor: 'var(--m3-outline)' }}>
                <div className="font-bold">{label}</div>
                <div>
                  {bn ? '৬ মাস:' : '6m:'} {bn ? 'আয়' : 'Rev'} {formatBDT(s.month6Revenue)} · {bn ? 'ব্যয়' : 'Exp'}{' '}
                  {formatBDT(s.month6Expense)} · <b>{bn ? 'নিট:' : 'Net:'} {formatBDT(s.month6Net)}</b>
                </div>
                <div>
                  {bn ? '১২ মাস:' : '12m:'} {bn ? 'আয়' : 'Rev'} {formatBDT(s.month12Revenue)} · {bn ? 'ব্যয়' : 'Exp'}{' '}
                  {formatBDT(s.month12Expense)} · <b>{bn ? 'নিট:' : 'Net:'} {formatBDT(s.month12Net)}</b>
                </div>
                <div>
                  {bn ? 'বিনিয়োগ ফেরত (Payback):' : 'Payback:'}{' '}
                  {s.paybackMonths > 0 ? `${s.paybackMonths} ${bn ? 'মাস' : 'mo'}` : 'N/A'}
                </div>
              </div>
            );
          })}
        </div>

        <div className="rounded-2xl border p-4 space-y-3" style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}>
          <div className="font-semibold text-sm">
            {bn ? '১২ মাসের পরিস্থিতি গ্রাফ' : '12-Month Scenario Comparison'}
          </div>
          <DualBarChart
            data={chartData}
            primaryLabel={bn ? 'সম্ভাব্য আয় (৳)' : 'Revenue (৳)'}
            secondaryLabel={bn ? 'মোট ব্যয় (৳)' : 'Total Cost (৳)'}
          />
          <button
            type="button"
            onClick={() => onNavigate('ai_advisor')}
            className="px-3 py-1.5 rounded-xl border cursor-pointer"
            style={{ borderColor: 'var(--m3-outline)', color: 'var(--m3-primary)' }}
          >
            {bn ? 'বিস্তারিত AI উপদেষ্টায় যান' : 'Open Full AI Advisor'}
          </button>
        </div>
      </div>

      {aiAdvice && (
        <div
          className="rounded-2xl border p-4 whitespace-pre-wrap text-sm"
          style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}
        >
          {aiAdvice}
        </div>
      )}
    </div>
  );
}
