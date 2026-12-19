import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  History,
  Layers,
  Plus,
  Scale,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  GOAT_FATTENING_REFERENCE_FORMULA,
  calcDailyFeedRequirement,
  calcFeedDaysRemaining,
  calcFeedFormulaMetrics,
  calcFeedNutritionTotals,
  formatBDT,
  formatDateLocalized,
  scaleFeedFormulaBatch,
  todayDhaka,
  validateFeedFormulaTotals,
} from '../data/farmCalculators';
import { makeId } from '../data/farmStore';
import type {
  FarmStateSnapshot,
  FeedFormula,
  FeedFormulaIngredient,
  FeedLog,
  FeedMixLog,
  FeedRecipeVersion,
  NavSection,
} from '../data/farmTypes';

interface FeedViewProps {
  state: FarmStateSnapshot;
  onSaveFeedLog: (log: FeedLog) => void;
  onDeleteFeedLog: (log: FeedLog) => void;
  onSaveFormula: (f: FeedFormula) => void;
  onDeleteFormula?: (f: FeedFormula) => void;
  onSaveFeedMixLog?: (mix: FeedMixLog) => void;
  onSaveRecipeVersion?: (ver: FeedRecipeVersion) => void;
  onNavigate: (tab: NavSection) => void;
}

const BATCH_SIZES = [10, 25, 50, 100, 200, 500] as const;

export function FeedView({
  state,
  onSaveFeedLog,
  onDeleteFeedLog,
  onSaveFormula,
  onDeleteFormula,
  onSaveFeedMixLog,
  onSaveRecipeVersion,
  onNavigate,
}: FeedViewProps) {
  const bn = state.language === 'bn';
  const farmId = state.activeFarmId;
  const animals = state.animals.filter(
    (a) => a.farmId === farmId && !a.archived && a.status !== 'sold' && a.status !== 'deceased',
  );
  const feedLogs = state.feedLogs.filter((f) => f.farmId === farmId);
  const formulas = state.feedFormulas.filter((f) => f.farmId === farmId);
  const mixLogs = (state.feedMixLogs || []).filter((m) => m.farmId === farmId);
  const recipeVersions = (state.feedRecipeVersions || []).filter((v) => v.farmId === farmId);
  const feedStockItems = state.inventory.filter(
    (i) => i.farmId === farmId && i.category === 'feed',
  );

  const [activeTab, setActiveTab] = useState<'daily' | 'reference' | 'builder' | 'mix_history'>('daily');
  const [refBatchKg, setRefBatchKg] = useState<number>(100);
  const [builderBatchKg, setBuilderBatchKg] = useState<number>(100);
  const [mixWastageKg, setMixWastageKg] = useState<number>(0);
  const [mixDeductStock, setMixDeductStock] = useState<boolean>(true);
  const [notice, setNotice] = useState<string>('');

  const [log, setLog] = useState<FeedLog>({
    id: makeId('FL'),
    farmId,
    animalId: 'ALL',
    category: 'concentrate',
    feedName: '',
    quantityKg: 0,
    proteinPct: 16,
    energyKcalPerKg: 2600,
    cost: 0,
    wasteKg: 0,
    date: todayDhaka(),
    notes: '',
  });

  const [formulaName, setFormulaName] = useState('');
  const [formulaTarget, setFormulaTarget] = useState('Goat / ছাগল');
  const [ingredients, setIngredients] = useState<FeedFormulaIngredient[]>([
    {
      name: 'ভুট্টা ভাঙা / Maize',
      percent: 40,
      proteinPct: 9.5,
      energyKcalPerKg: 3300,
      costPerKg: 38,
      dryMatterPct: 88,
      fibrePct: 2.8,
      calciumPct: 0.04,
      phosphorusPct: 0.28,
    },
    {
      name: 'গমের ভুসি / Wheat Bran',
      percent: 35,
      proteinPct: 14.5,
      energyKcalPerKg: 2350,
      costPerKg: 34,
      dryMatterPct: 89,
      fibrePct: 10.5,
      calciumPct: 0.12,
      phosphorusPct: 1.05,
    },
    {
      name: 'সয়াবিন খৈল / Soybean Meal',
      percent: 25,
      proteinPct: 42,
      energyKcalPerKg: 2650,
      costPerKg: 66,
      dryMatterPct: 90,
      fibrePct: 7.0,
      calciumPct: 0.3,
      phosphorusPct: 0.65,
    },
  ]);

  const today = todayDhaka();
  const expiredFeedStock = feedStockItems.filter(
    (i) => Boolean(i.expiryDate) && i.expiryDate <= today,
  );
  const dailyReq = useMemo(
    () => calcDailyFeedRequirement(animals, state.speciesCatalog),
    [animals, state.speciesCatalog],
  );
  const totalDailyKg = dailyReq.concentrateKg + dailyReq.fodderKg;
  const daysRemaining = calcFeedDaysRemaining(feedStockItems, dailyReq.concentrateKg);
  const nutritionTotals = useMemo(
    () => calcFeedNutritionTotals(feedLogs),
    [feedLogs],
  );

  const formulaTotals = useMemo(
    () => calcFeedFormulaMetrics(ingredients),
    [ingredients],
  );
  const formulaValidation = useMemo(
    () => validateFeedFormulaTotals(ingredients, 100),
    [ingredients],
  );
  const builderScaledRows = useMemo(
    () => scaleFeedFormulaBatch(ingredients, builderBatchKg),
    [ingredients, builderBatchKg],
  );

  const refIngredientsForCalc = useMemo(
    () =>
      GOAT_FATTENING_REFERENCE_FORMULA.ingredients.map((i) => ({
        name: bn ? i.nameBn : i.nameEn,
        percent: i.kgForBatch,
        proteinPct: i.proteinPct,
        energyKcalPerKg: i.energyKcalPerKg,
        costPerKg: i.costPerKg,
        dryMatterPct: i.dryMatterPct,
        fibrePct: i.fibrePct,
        calciumPct: i.calciumPct,
        phosphorusPct: i.phosphorusPct,
        roleNote: i.roleBn,
      })),
    [bn],
  );

  const refValidation = useMemo(
    () =>
      validateFeedFormulaTotals(
        refIngredientsForCalc,
        GOAT_FATTENING_REFERENCE_FORMULA.claimedTotalKg,
      ),
    [refIngredientsForCalc],
  );

  const refMetrics = useMemo(
    () => calcFeedFormulaMetrics(refIngredientsForCalc),
    [refIngredientsForCalc],
  );

  const refScaledRows = useMemo(
    () => scaleFeedFormulaBatch(refIngredientsForCalc, refBatchKg),
    [refIngredientsForCalc, refBatchKg],
  );

  const refBatchTotalCost = refScaledRows.reduce((s, r) => s + r.estimatedCost, 0);

  const handleLoadRefIntoBuilder = () => {
    setFormulaName(
      bn
        ? 'ছাগল মোটাতাজাকরণ রেফারেন্স (৯৭ কেজি — সমন্বয় প্রয়োজন)'
        : 'Goat Fattening Reference (97 kg — Needs Adjustment)',
    );
    setFormulaTarget('Goat / ছাগল');
    setIngredients(
      GOAT_FATTENING_REFERENCE_FORMULA.ingredients.map((i) => ({
        name: bn ? i.nameBn : i.nameEn,
        percent: i.kgForBatch,
        proteinPct: i.proteinPct,
        energyKcalPerKg: i.energyKcalPerKg,
        costPerKg: i.costPerKg,
        dryMatterPct: i.dryMatterPct,
        fibrePct: i.fibrePct,
        calciumPct: i.calciumPct,
        phosphorusPct: i.phosphorusPct,
        roleNote: i.roleBn,
      })),
    );
    setActiveTab('builder');
    setNotice(
      bn
        ? 'রেফারেন্স ফর্মুলার ৯৭ কেজি উপাদান বিল্ডারে লোড করা হয়েছে (৩ কেজি ঘাটতি দেখানো হচ্ছে)।'
        : 'Loaded 97 kg reference ingredients into builder (3 kg discrepancy preserved).',
    );
  };

  const handleMixReferenceBatch = () => {
    if (onSaveFeedMixLog) {
      onSaveFeedMixLog({
        id: makeId('MIX'),
        farmId,
        formulaId: GOAT_FATTENING_REFERENCE_FORMULA.id,
        formulaName: bn
          ? GOAT_FATTENING_REFERENCE_FORMULA.nameBn
          : GOAT_FATTENING_REFERENCE_FORMULA.nameEn,
        date: todayDhaka(),
        batchKg: refBatchKg,
        actualIngredientSumKg: refScaledRows.reduce((s, r) => s + r.scaledKg, 0),
        wastageKg: mixWastageKg,
        totalCost: Math.round(refBatchTotalCost),
        deductedFromStock: mixDeductStock,
        notes: bn
          ? `রেফারেন্স রেসিপি (${refValidation.sum}/${refValidation.expectedTotal} কেজি স্কেলড টু ${refBatchKg} কেজি)`
          : `Reference recipe scaled to ${refBatchKg} kg`,
      });
      setNotice(
        bn
          ? `${refBatchKg} কেজি ব্যাচ মিক্স লগ সংরক্ষিত হয়েছে${mixDeductStock ? ' ও খাদ্য স্টক থেকে কমানো হয়েছে' : ''}।`
          : `${refBatchKg} kg batch mix log saved${mixDeductStock ? ' and deducted from feed stock' : ''}.`,
      );
    } else {
      onSaveFeedLog({
        id: makeId('FL'),
        farmId,
        animalId: 'ALL',
        category: 'concentrate',
        feedName: bn
          ? `${GOAT_FATTENING_REFERENCE_FORMULA.nameBn} (${refBatchKg} kg)`
          : `${GOAT_FATTENING_REFERENCE_FORMULA.nameEn} (${refBatchKg} kg)`,
        quantityKg: refBatchKg,
        proteinPct: Math.round(refMetrics.protein * 10) / 10,
        energyKcalPerKg: Math.round(refMetrics.energy),
        cost: Math.round(refBatchTotalCost),
        wasteKg: mixWastageKg,
        date: todayDhaka(),
        notes: bn ? 'ব্যাচ মিক্স লগ' : 'Batch mix log',
      });
      setNotice(bn ? 'ব্যাচ খাদ্য লগ সংরক্ষিত হয়েছে।' : 'Batch feed log saved.');
    }
  };

  return (
    <div className="space-y-4 text-xs tabular-nums">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-bold">
            {bn ? 'স্মার্ট খাদ্য, রেসিপি ভ্যালিডেশন ও পুষ্টি' : 'Smart Feed, Recipe Validation & Nutrition'}
          </h2>
          <div className="text-[11px]" style={{ color: 'var(--m3-on-surface-variant)' }}>
            {bn
              ? 'দৈনিক রেশন · ৯৭ কেজি রেফারেন্স যাচাই · ব্যাচ স্কেলার · প্রোটিন/শক্তি/ফাইবার/Ca/P বিশ্লেষণ'
              : 'Daily ration · 97 kg reference validation · Batch scaler · CP/ME/Fibre/Ca/P'}
          </div>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('ai_advisor')}
          className="px-3.5 py-2 rounded-xl font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          style={{
            backgroundColor: 'var(--m3-primary)',
            color: 'var(--m3-on-primary)',
          }}
        >
          <Sparkles className="w-4 h-4" />
          {bn ? 'AI খাদ্য পরামর্শ' : 'AI Feed Advisor'}
        </button>
      </div>

      {notice && (
        <div
          className="rounded-xl border px-3 py-2 font-medium flex items-center justify-between gap-2"
          style={{
            backgroundColor: 'var(--m3-primary-container)',
            borderColor: 'var(--m3-primary)',
            color: 'var(--m3-on-primary-container)',
          }}
        >
          <span>{notice}</span>
          <button type="button" onClick={() => setNotice('')} className="font-bold cursor-pointer">
            ×
          </button>
        </div>
      )}

      {/* KPI Summary */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div
          className="rounded-2xl border p-3"
          style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}
        >
          <div style={{ color: 'var(--m3-on-surface-variant)' }}>
            {bn ? 'দৈনিক / মাসিক / বার্ষিক চাহিদা' : 'Daily / Monthly / Annual Need'}
          </div>
          <div className="font-bold text-sm mt-1">
            {totalDailyKg.toFixed(1)} kg · {(totalDailyKg * 30).toFixed(0)} kg · {(totalDailyKg * 365).toFixed(0)} kg
          </div>
        </div>
        <div
          className="rounded-2xl border p-3"
          style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}
        >
          <div style={{ color: 'var(--m3-on-surface-variant)' }}>
            {bn ? 'মজুত চলবে (দিন)' : 'Stock Days Remaining'}
          </div>
          <div
            className="font-bold text-xl mt-1"
            style={{ color: daysRemaining <= 7 ? 'var(--m3-error)' : 'var(--m3-primary)' }}
          >
            {daysRemaining} {bn ? 'দিন' : 'days'}
          </div>
        </div>
        <div
          className="rounded-2xl border p-3"
          style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}
        >
          <div style={{ color: 'var(--m3-on-surface-variant)' }}>
            {bn ? 'মোট প্রোটিন ও শক্তি' : 'Total Protein & Energy'}
          </div>
          <div className="font-bold text-sm mt-1">
            {nutritionTotals.proteinKg.toFixed(1)} kg · {(nutritionTotals.energyKcal / 1000).toFixed(1)} Mcal
          </div>
        </div>
        <div
          className="rounded-2xl border p-3"
          style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}
        >
          <div style={{ color: 'var(--m3-on-surface-variant)' }}>
            {bn ? 'মোট খরচ ও অপচয়' : 'Total Cost & Waste'}
          </div>
          <div className="font-bold text-sm mt-1">
            {formatBDT(nutritionTotals.totalCost)} · {nutritionTotals.totalWasteKg.toFixed(1)} kg
          </div>
        </div>
      </div>

      {/* Sub-navigation tabs */}
      <div className="flex flex-wrap gap-1.5 border-b pb-2" style={{ borderColor: 'var(--m3-outline)' }}>
        {(
          [
            { id: 'daily', bn: 'দৈনিক খাদ্য লগ', en: 'Daily Feed Log', icon: Scale },
            { id: 'reference', bn: 'রেফারেন্স ফর্মুলা (৯৭ কেজি যাচাই)', en: 'Reference Formula (97 kg Check)', icon: AlertTriangle },
            { id: 'builder', bn: 'ফর্মুলা বিল্ডার ও স্কেলার', en: 'Formula Builder & Scaler', icon: Layers },
            { id: 'mix_history', bn: `মিক্স লগ ও সংস্করণ (${mixLogs.length})`, en: `Mix Logs & Versions (${mixLogs.length})`, icon: History },
          ] as const
        ).map((t) => {
          const Icon = t.icon;
          const active = activeTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className="px-3 py-1.5 rounded-xl font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              style={{
                backgroundColor: active ? 'var(--m3-primary)' : 'var(--m3-surface)',
                color: active ? 'var(--m3-on-primary)' : 'var(--m3-on-surface)',
                border: `1px solid ${active ? 'var(--m3-primary)' : 'var(--m3-outline)'}`,
              }}
            >
              <Icon className="w-3.5 h-3.5" />
              {bn ? t.bn : t.en}
            </button>
          );
        })}
      </div>

      {expiredFeedStock.length > 0 && (
        <div
          className="rounded-xl border px-3 py-2 font-semibold"
          style={{
            backgroundColor: 'var(--m3-error-container)',
            borderColor: 'var(--m3-error)',
            color: 'var(--m3-error)',
          }}
        >
          {bn ? 'সতর্কতা — মেয়াদোত্তীর্ণ খাদ্য স্টক:' : 'Warning — Expired Feed Stock:'}{' '}
          {expiredFeedStock.map((f) => `${f.name} (${formatDateLocalized(f.expiryDate, state.language)})`).join(' · ')}
        </div>
      )}

      {/* TAB 1: Daily Feed Intake Log */}
      {activeTab === 'daily' && (
        <div className="space-y-4">
          <div
            className="rounded-2xl border p-4 space-y-3"
            style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}
          >
            <div className="font-semibold text-sm">
              {bn
                ? 'দৈনিক খাদ্য গ্রহণ লগ (ইনভেন্টরি স্টক থেকে স্বয়ংক্রিয়ভাবে কমবে)'
                : 'Daily Feed Intake Log (Auto-deducts Inventory)'}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
              <select
                value={log.animalId}
                onChange={(e) => setLog({ ...log, animalId: e.target.value })}
                className="rounded-xl border px-2.5 py-2"
                style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
              >
                <option value="ALL">{bn ? 'সব পশু (দলগত)' : 'All Herd'}</option>
                {animals.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name} ({a.id})
                  </option>
                ))}
              </select>
              <select
                value={log.category}
                onChange={(e) => setLog({ ...log, category: e.target.value as FeedLog['category'] })}
                className="rounded-xl border px-2.5 py-2"
                style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
              >
                <option value="concentrate">{bn ? 'দানাদার' : 'Concentrate'}</option>
                <option value="grass">{bn ? 'সবুজ ঘাস' : 'Green Grass'}</option>
                <option value="straw">{bn ? 'খড়' : 'Straw'}</option>
                <option value="other">{bn ? 'অন্যান্য' : 'Other'}</option>
              </select>
              <select
                value={log.inventoryId || ''}
                onChange={(e) => {
                  const inv = feedStockItems.find((i) => i.id === e.target.value);
                  setLog({
                    ...log,
                    inventoryId: e.target.value || undefined,
                    feedName: inv ? inv.name : log.feedName,
                    cost: inv ? inv.unitCost * log.quantityKg : log.cost,
                  });
                }}
                className="rounded-xl border px-2.5 py-2"
                style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
              >
                <option value="">{bn ? 'স্টক থেকে নিন (ঐচ্ছিক)' : 'From Stock (opt)'}</option>
                {feedStockItems.map((i) => {
                  const isExp = Boolean(i.expiryDate) && i.expiryDate <= today;
                  return (
                    <option key={i.id} value={i.id} disabled={isExp}>
                      {i.name} ({i.quantity} {i.unit})
                      {isExp ? (bn ? ' [মেয়াদ শেষ]' : ' [EXPIRED]') : ''}
                    </option>
                  );
                })}
              </select>
              <input
                type="text"
                value={log.feedName}
                onChange={(e) => setLog({ ...log, feedName: e.target.value })}
                placeholder={bn ? 'খাদ্যের নাম *' : 'Feed Name *'}
                className="rounded-xl border px-2.5 py-2"
                style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
              />
              <input
                type="number"
                value={log.quantityKg}
                onChange={(e) => {
                  const qty = Number(e.target.value) || 0;
                  const inv = feedStockItems.find((i) => i.id === log.inventoryId);
                  setLog({
                    ...log,
                    quantityKg: qty,
                    cost: inv ? inv.unitCost * qty : log.cost,
                  });
                }}
                placeholder={bn ? 'পরিমাণ (কেজি) *' : 'Quantity (kg)'}
                className="rounded-xl border px-2.5 py-2"
                style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
              />
              <input
                type="number"
                value={log.proteinPct}
                onChange={(e) => setLog({ ...log, proteinPct: Number(e.target.value) || 0 })}
                placeholder={bn ? 'প্রোটিন (%)' : 'Protein (%)'}
                className="rounded-xl border px-2.5 py-2"
                style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
              />
              <input
                type="number"
                value={log.energyKcalPerKg}
                onChange={(e) => setLog({ ...log, energyKcalPerKg: Number(e.target.value) || 0 })}
                placeholder={bn ? 'শক্তি (kcal/kg)' : 'Energy (kcal/kg)'}
                className="rounded-xl border px-2.5 py-2"
                style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
              />
              <input
                type="number"
                value={log.wasteKg}
                onChange={(e) => setLog({ ...log, wasteKg: Number(e.target.value) || 0 })}
                placeholder={bn ? 'অপচয় (কেজি)' : 'Waste (kg)'}
                className="rounded-xl border px-2.5 py-2"
                style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
              />
              <input
                type="number"
                value={log.cost}
                onChange={(e) => setLog({ ...log, cost: Number(e.target.value) || 0 })}
                placeholder={bn ? 'খরচ (৳)' : 'Cost (৳)'}
                className="rounded-xl border px-2.5 py-2"
                style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
              />
              <input
                type="date"
                value={log.date}
                onChange={(e) => setLog({ ...log, date: e.target.value })}
                className="rounded-xl border px-2.5 py-2"
                style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
              />
              <button
                type="button"
                onClick={() => {
                  if (!log.feedName.trim() || log.quantityKg <= 0) return;
                  onSaveFeedLog({ ...log, id: makeId('FL'), farmId });
                  setLog({
                    ...log,
                    id: makeId('FL'),
                    quantityKg: 0,
                    wasteKg: 0,
                    cost: 0,
                  });
                  setNotice(bn ? 'দৈনিক খাদ্য লগ সংরক্ষিত হয়েছে।' : 'Feed log saved.');
                }}
                className="px-4 py-2 rounded-xl font-semibold cursor-pointer"
                style={{ backgroundColor: 'var(--m3-primary)', color: 'var(--m3-on-primary)' }}
              >
                {bn ? 'সংরক্ষণ' : 'Save Log'}
              </button>
            </div>
          </div>

          <div className="space-y-1.5">
            {feedLogs.length === 0 ? (
              <div
                className="rounded-xl border p-4 text-center"
                style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)', color: 'var(--m3-on-surface-variant)' }}
              >
                {bn ? 'এখনো কোনো খাদ্য লগ সংরক্ষণ করা হয়নি।' : 'No feed logs recorded yet.'}
              </div>
            ) : (
              feedLogs.map((l) => (
                <div
                  key={l.id}
                  className="rounded-xl border p-2.5 flex justify-between items-center gap-2"
                  style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}
                >
                  <span>
                    {formatDateLocalized(l.date, state.language)} · <b>{l.feedName}</b> ({l.quantityKg} kg
                    {l.wasteKg > 0 ? `, ${bn ? 'অপচয়' : 'waste'}: ${l.wasteKg} kg` : ''}) · {l.animalId} ·{' '}
                    <b>{formatBDT(l.cost)}</b>
                  </span>
                  <button
                    type="button"
                    onClick={() => onDeleteFeedLog(l)}
                    className="font-semibold cursor-pointer"
                    style={{ color: 'var(--m3-error)' }}
                  >
                    {bn ? 'মুছুন' : 'Delete'}
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* TAB 2: Goat Fattening Reference Recipe (97 kg vs 100 kg Validation) */}
      {activeTab === 'reference' && (
        <div
          className="rounded-2xl border p-4 space-y-4"
          style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}
        >
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <div className="text-sm font-bold">
                {bn ? GOAT_FATTENING_REFERENCE_FORMULA.nameBn : GOAT_FATTENING_REFERENCE_FORMULA.nameEn}
              </div>
              <div className="text-[11px] mt-0.5" style={{ color: 'var(--m3-on-surface-variant)' }}>
                {GOAT_FATTENING_REFERENCE_FORMULA.sourceLabelBn} ·{' '}
                {bn
                  ? GOAT_FATTENING_REFERENCE_FORMULA.claimedCpLabelBn
                  : GOAT_FATTENING_REFERENCE_FORMULA.claimedCpLabelEn}
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleLoadRefIntoBuilder}
                className="px-3 py-1.5 rounded-xl border font-semibold cursor-pointer"
                style={{ borderColor: 'var(--m3-primary)', color: 'var(--m3-primary)' }}
              >
                {bn ? 'বিল্ডারে লোড ও সম্পাদনা করুন' : 'Load into Builder'}
              </button>
            </div>
          </div>

          {/* Explicit 97 kg vs 100 kg Validation Warning — NEVER auto-pads the 3 kg */}
          <div
            className="rounded-xl border p-3 space-y-1"
            style={{
              backgroundColor: 'rgba(217, 119, 6, 0.09)',
              borderColor: '#d97706',
              color: '#92400e',
            }}
          >
            <div className="font-bold flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              {bn
                ? `রেসিপি যাচাইকরণ সতর্কতা: প্রকৃত যোগফল ${refValidation.sum} কেজি vs শিরোনাম ${refValidation.expectedTotal} কেজি (${refValidation.discrepancy} কেজি পার্থক্য)`
                : `Validation Mismatch: Actual sum ${refValidation.sum} kg vs Header ${refValidation.expectedTotal} kg (${refValidation.discrepancy} kg shortfall)`}
            </div>
            <div className="text-[11px] leading-relaxed">
              {bn
                ? GOAT_FATTENING_REFERENCE_FORMULA.validationWarningBn
                : GOAT_FATTENING_REFERENCE_FORMULA.validationWarningEn}
            </div>
          </div>

          {/* Calculated Nutrient Profile from the actual 97 kg ingredients */}
          <div className="grid grid-cols-2 sm:grid-cols-6 gap-2">
            <div className="rounded-xl border p-2.5" style={{ borderColor: 'var(--m3-outline)', backgroundColor: 'var(--m3-background)' }}>
              <div className="text-[10px]" style={{ color: 'var(--m3-on-surface-variant)' }}>
                {bn ? 'তালিকাভুক্ত যোগফল' : 'Listed Sum'}
              </div>
              <div className="font-bold text-sm text-amber-700">
                {refValidation.sum} / {refValidation.expectedTotal} kg
              </div>
            </div>
            <div className="rounded-xl border p-2.5" style={{ borderColor: 'var(--m3-outline)', backgroundColor: 'var(--m3-background)' }}>
              <div className="text-[10px]" style={{ color: 'var(--m3-on-surface-variant)' }}>
                {bn ? 'হিসাবকৃত প্রোটিন (CP)' : 'Calc. CP'}
              </div>
              <div className="font-bold text-sm">{refMetrics.protein.toFixed(1)}%</div>
            </div>
            <div className="rounded-xl border p-2.5" style={{ borderColor: 'var(--m3-outline)', backgroundColor: 'var(--m3-background)' }}>
              <div className="text-[10px]" style={{ color: 'var(--m3-on-surface-variant)' }}>
                {bn ? 'শক্তি (ME)' : 'Energy (ME)'}
              </div>
              <div className="font-bold text-sm">{refMetrics.energy.toFixed(0)} kcal/kg</div>
            </div>
            <div className="rounded-xl border p-2.5" style={{ borderColor: 'var(--m3-outline)', backgroundColor: 'var(--m3-background)' }}>
              <div className="text-[10px]" style={{ color: 'var(--m3-on-surface-variant)' }}>
                {bn ? 'আঁশ / DM' : 'Fibre / DM'}
              </div>
              <div className="font-bold text-sm">
                {refMetrics.fibrePct.toFixed(1)}% / {refMetrics.dryMatterPct.toFixed(1)}%
              </div>
            </div>
            <div className="rounded-xl border p-2.5" style={{ borderColor: 'var(--m3-outline)', backgroundColor: 'var(--m3-background)' }}>
              <div className="text-[10px]" style={{ color: 'var(--m3-on-surface-variant)' }}>
                {bn ? 'Ca / P' : 'Ca / P'}
              </div>
              <div className="font-bold text-sm">
                {refMetrics.calciumPct.toFixed(2)}% / {refMetrics.phosphorusPct.toFixed(2)}%
              </div>
            </div>
            <div className="rounded-xl border p-2.5" style={{ borderColor: 'var(--m3-outline)', backgroundColor: 'var(--m3-background)' }}>
              <div className="text-[10px]" style={{ color: 'var(--m3-on-surface-variant)' }}>
                {bn ? 'আনুমানিক কেজি দর' : 'Est. Cost/kg'}
              </div>
              <div className="font-bold text-sm">{formatBDT(refMetrics.costPerKg)}/kg</div>
            </div>
          </div>

          {/* Batch Scaler */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <div className="font-semibold">
              {bn ? 'ব্যাচ পরিমাণ নির্বাচন করুন (স্কেলার):' : 'Select Batch Size to Scale:'}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {BATCH_SIZES.map((sz) => (
                <button
                  key={sz}
                  type="button"
                  onClick={() => setRefBatchKg(sz)}
                  className="px-2.5 py-1 rounded-lg border font-semibold cursor-pointer"
                  style={{
                    backgroundColor: refBatchKg === sz ? 'var(--m3-primary)' : 'var(--m3-background)',
                    color: refBatchKg === sz ? 'var(--m3-on-primary)' : 'var(--m3-on-surface)',
                    borderColor: refBatchKg === sz ? 'var(--m3-primary)' : 'var(--m3-outline)',
                  }}
                >
                  {sz} kg
                </button>
              ))}
            </div>
          </div>

          {/* Scaled Ingredients Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b" style={{ borderColor: 'var(--m3-outline)', color: 'var(--m3-on-surface-variant)' }}>
                  <th className="py-2 pr-2">{bn ? 'উপাদান' : 'Ingredient'}</th>
                  <th className="py-2 px-2">{bn ? 'মূল (৯৭ কেজি)' : 'Listed (97 kg)'}</th>
                  <th className="py-2 px-2">{bn ? `${refBatchKg} কেজি ব্যাচে` : `For ${refBatchKg} kg`}</th>
                  <th className="py-2 px-2">{bn ? 'অনুপাত (%)' : 'Ratio %'}</th>
                  <th className="py-2 px-2">{bn ? 'খরচ' : 'Cost'}</th>
                  <th className="py-2 pl-2">{bn ? 'ভূমিকা' : 'Role'}</th>
                </tr>
              </thead>
              <tbody>
                {GOAT_FATTENING_REFERENCE_FORMULA.ingredients.map((item, idx) => {
                  const scaled = refScaledRows[idx];
                  return (
                    <tr key={item.nameEn} className="border-b" style={{ borderColor: 'var(--m3-outline)' }}>
                      <td className="py-2 pr-2 font-semibold">{bn ? item.nameBn : item.nameEn}</td>
                      <td className="py-2 px-2">{item.kgForBatch} kg</td>
                      <td className="py-2 px-2 font-bold" style={{ color: 'var(--m3-primary)' }}>
                        {scaled?.scaledKg ?? 0} kg
                      </td>
                      <td className="py-2 px-2">{scaled?.ratioPct ?? 0}%</td>
                      <td className="py-2 px-2">{formatBDT(scaled?.estimatedCost ?? 0)}</td>
                      <td className="py-2 pl-2" style={{ color: 'var(--m3-on-surface-variant)' }}>
                        {item.roleBn}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mix Batch Action */}
          <div
            className="rounded-xl border p-3 flex flex-wrap items-center justify-between gap-3"
            style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
          >
            <div className="flex flex-wrap items-center gap-3">
              <label className="flex items-center gap-1.5">
                <span>{bn ? 'অপচয় (কেজি):' : 'Wastage (kg):'}</span>
                <input
                  type="number"
                  value={mixWastageKg}
                  onChange={(e) => setMixWastageKg(Math.max(0, Number(e.target.value) || 0))}
                  className="w-20 rounded-lg border px-2 py-1"
                  style={{ borderColor: 'var(--m3-outline)', backgroundColor: 'var(--m3-surface)' }}
                />
              </label>
              <label className="flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={mixDeductStock}
                  onChange={(e) => setMixDeductStock(e.target.checked)}
                  className="accent-[#075E45]"
                />
                <span>{bn ? 'স্টক ও লগে যুক্ত করুন' : 'Log & Track Stock'}</span>
              </label>
              <span className="font-bold">
                {bn ? 'মোট ব্যাচ খরচ:' : 'Total Batch Cost:'} {formatBDT(refBatchTotalCost)}
              </span>
            </div>
            <button
              type="button"
              onClick={handleMixReferenceBatch}
              className="px-4 py-2 rounded-xl font-semibold cursor-pointer"
              style={{ backgroundColor: 'var(--m3-primary)', color: 'var(--m3-on-primary)' }}
            >
              {bn ? `${refBatchKg} কেজি ব্যাচ মিক্স লগ করুন` : `Log ${refBatchKg} kg Batch Mix`}
            </button>
          </div>
        </div>
      )}

      {/* TAB 3: Custom Feed Formula Builder & Scaler */}
      {activeTab === 'builder' && (
        <div
          className="rounded-2xl border p-4 space-y-3"
          style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="font-semibold text-sm">
              {bn ? 'নিজস্ব Feed Formula ও পুষ্টি ক্যালকুলেটর' : 'Custom Feed Formula & Nutrient Validator'}
            </div>
            <div className="flex items-center gap-1.5 font-semibold">
              {formulaValidation.isValid ? (
                <span className="inline-flex items-center gap-1 text-emerald-700">
                  <CheckCircle2 className="w-4 h-4" />
                  {bn ? 'মোট ১০০% সঠিক' : 'Sum 100% Valid'}
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-amber-700">
                  <AlertTriangle className="w-4 h-4" />
                  {bn
                    ? `মোট ${formulaValidation.sum}% (১০০% হতে ${formulaValidation.discrepancy > 0 ? `${formulaValidation.discrepancy}% কম` : `${Math.abs(formulaValidation.discrepancy)}% বেশি`})`
                    : `Sum ${formulaValidation.sum}% (${formulaValidation.discrepancy} difference vs 100%)`}
                </span>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <input
              type="text"
              value={formulaName}
              onChange={(e) => setFormulaName(e.target.value)}
              placeholder={bn ? 'ফর্মুলার নাম *' : 'Formula Name *'}
              className="rounded-xl border px-2.5 py-2"
              style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
            />
            <input
              type="text"
              value={formulaTarget}
              onChange={(e) => setFormulaTarget(e.target.value)}
              placeholder={bn ? 'লক্ষ্য প্রজাতি' : 'Target Species'}
              className="rounded-xl border px-2.5 py-2"
              style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
            />
          </div>

          <div className="space-y-2">
            <div className="hidden sm:grid grid-cols-9 gap-1.5 text-[10px] font-semibold px-1" style={{ color: 'var(--m3-on-surface-variant)' }}>
              <span className="col-span-2">{bn ? 'উপাদান' : 'Ingredient'}</span>
              <span>{bn ? 'কেজি/%' : 'kg/%'}</span>
              <span>CP %</span>
              <span>kcal/kg</span>
              <span>Fibre %</span>
              <span>Ca %</span>
              <span>DM %</span>
              <span>৳/kg</span>
            </div>
            {ingredients.map((ing, idx) => (
              <div key={idx} className="grid grid-cols-2 sm:grid-cols-9 gap-1.5 items-center">
                <input
                  type="text"
                  value={ing.name}
                  onChange={(e) =>
                    setIngredients((prev) =>
                      prev.map((x, i) => (i === idx ? { ...x, name: e.target.value } : x)),
                    )
                  }
                  className="sm:col-span-2 rounded-lg border px-2 py-1.5"
                  style={{ borderColor: 'var(--m3-outline)', backgroundColor: 'var(--m3-background)' }}
                />
                <input
                  type="number"
                  value={ing.percent}
                  onChange={(e) =>
                    setIngredients((prev) =>
                      prev.map((x, i) => (i === idx ? { ...x, percent: Number(e.target.value) || 0 } : x)),
                    )
                  }
                  placeholder="kg/%"
                  className="rounded-lg border px-2 py-1.5"
                  style={{ borderColor: 'var(--m3-outline)', backgroundColor: 'var(--m3-background)' }}
                />
                <input
                  type="number"
                  value={ing.proteinPct}
                  onChange={(e) =>
                    setIngredients((prev) =>
                      prev.map((x, i) => (i === idx ? { ...x, proteinPct: Number(e.target.value) || 0 } : x)),
                    )
                  }
                  placeholder="CP %"
                  className="rounded-lg border px-2 py-1.5"
                  style={{ borderColor: 'var(--m3-outline)', backgroundColor: 'var(--m3-background)' }}
                />
                <input
                  type="number"
                  value={ing.energyKcalPerKg}
                  onChange={(e) =>
                    setIngredients((prev) =>
                      prev.map((x, i) => (i === idx ? { ...x, energyKcalPerKg: Number(e.target.value) || 0 } : x)),
                    )
                  }
                  placeholder="kcal"
                  className="rounded-lg border px-2 py-1.5"
                  style={{ borderColor: 'var(--m3-outline)', backgroundColor: 'var(--m3-background)' }}
                />
                <input
                  type="number"
                  value={ing.fibrePct ?? 6}
                  onChange={(e) =>
                    setIngredients((prev) =>
                      prev.map((x, i) => (i === idx ? { ...x, fibrePct: Number(e.target.value) || 0 } : x)),
                    )
                  }
                  placeholder="Fibre %"
                  className="rounded-lg border px-2 py-1.5"
                  style={{ borderColor: 'var(--m3-outline)', backgroundColor: 'var(--m3-background)' }}
                />
                <input
                  type="number"
                  value={ing.calciumPct ?? 0.2}
                  onChange={(e) =>
                    setIngredients((prev) =>
                      prev.map((x, i) => (i === idx ? { ...x, calciumPct: Number(e.target.value) || 0 } : x)),
                    )
                  }
                  placeholder="Ca %"
                  className="rounded-lg border px-2 py-1.5"
                  style={{ borderColor: 'var(--m3-outline)', backgroundColor: 'var(--m3-background)' }}
                />
                <input
                  type="number"
                  value={ing.dryMatterPct ?? 88}
                  onChange={(e) =>
                    setIngredients((prev) =>
                      prev.map((x, i) => (i === idx ? { ...x, dryMatterPct: Number(e.target.value) || 0 } : x)),
                    )
                  }
                  placeholder="DM %"
                  className="rounded-lg border px-2 py-1.5"
                  style={{ borderColor: 'var(--m3-outline)', backgroundColor: 'var(--m3-background)' }}
                />
                <div className="flex items-center gap-1">
                  <input
                    type="number"
                    value={ing.costPerKg}
                    onChange={(e) =>
                      setIngredients((prev) =>
                        prev.map((x, i) => (i === idx ? { ...x, costPerKg: Number(e.target.value) || 0 } : x)),
                      )
                    }
                    placeholder="৳/kg"
                    className="w-full rounded-lg border px-2 py-1.5"
                    style={{ borderColor: 'var(--m3-outline)', backgroundColor: 'var(--m3-background)' }}
                  />
                  {ingredients.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setIngredients((prev) => prev.filter((_, i) => i !== idx))}
                      className="p-1 cursor-pointer"
                      style={{ color: 'var(--m3-error)' }}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>

          <div
            className="rounded-xl border p-3 flex flex-wrap items-center justify-between gap-2"
            style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
          >
            <div className="font-semibold">
              {bn ? 'মোট:' : 'Sum:'} {formulaTotals.pctSum.toFixed(1)}% · CP: {formulaTotals.protein.toFixed(1)}% · ME:{' '}
              {formulaTotals.energy.toFixed(0)} kcal/kg · Fibre: {formulaTotals.fibrePct.toFixed(1)}% · Ca:{' '}
              {formulaTotals.calciumPct.toFixed(2)}% · P: {formulaTotals.phosphorusPct.toFixed(2)}% · DM:{' '}
              {formulaTotals.dryMatterPct.toFixed(1)}% · {formatBDT(formulaTotals.costPerKg)}/kg
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() =>
                  setIngredients((prev) => [
                    ...prev,
                    {
                      name: bn ? 'খনিজ প্রিমিক্স' : 'Mineral Premix',
                      percent: 0,
                      proteinPct: 0,
                      energyKcalPerKg: 0,
                      costPerKg: 120,
                      dryMatterPct: 96,
                      fibrePct: 0,
                      calciumPct: 18,
                      phosphorusPct: 8,
                    },
                  ])
                }
                className="px-3 py-1.5 rounded-xl border inline-flex items-center gap-1 cursor-pointer"
                style={{ borderColor: 'var(--m3-outline)' }}
              >
                <Plus className="w-3.5 h-3.5" />
                {bn ? 'উপাদান' : 'Ingredient'}
              </button>
              <button
                type="button"
                onClick={() => {
                  if (!formulaName.trim()) return;
                  const newFormulaId = makeId('FF');
                  const existing = formulas.find((f) => f.name.toLowerCase() === formulaName.trim().toLowerCase());
                  const formulaId = existing?.id || newFormulaId;
                  onSaveFormula({
                    id: formulaId,
                    farmId,
                    name: formulaName.trim(),
                    targetSpecies: formulaTarget,
                    ingredients,
                    verificationStatus: formulaValidation.isValid ? 'verified' : 'unverified_reference',
                    expectedTotalKg: 100,
                    validationWarningBn: formulaValidation.isValid
                      ? ''
                      : `উপাদানের যোগফল ${formulaValidation.sum}% (১০০% নয়)।`,
                    notes: '',
                  });
                  if (onSaveRecipeVersion) {
                    const prevVersions = recipeVersions.filter((v) => v.formulaId === formulaId);
                    onSaveRecipeVersion({
                      id: makeId('FRV'),
                      farmId,
                      formulaId,
                      version: prevVersions.length + 1,
                      savedAt: todayDhaka(),
                      summary: `CP ${formulaTotals.protein.toFixed(1)}% · ${formatBDT(formulaTotals.costPerKg)}/kg`,
                      ingredients: [...ingredients],
                    });
                  }
                  setNotice(bn ? 'ফর্মুলা ও সংস্করণ সংরক্ষিত হয়েছে।' : 'Formula & version saved.');
                  setFormulaName('');
                }}
                className="px-4 py-1.5 rounded-xl font-semibold cursor-pointer"
                style={{ backgroundColor: 'var(--m3-primary)', color: 'var(--m3-on-primary)' }}
              >
                {bn ? 'ফর্মুলা সংরক্ষণ' : 'Save Formula'}
              </button>
            </div>
          </div>

          {/* Live Scaler for Custom Builder */}
          <div className="pt-2 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-semibold">
                {bn ? 'ব্যাচ পরিমাণ অনুযায়ী স্কেল করা তালিকা:' : 'Batch Scaled Quantities:'}
              </span>
              <div className="flex flex-wrap gap-1.5">
                {BATCH_SIZES.map((sz) => (
                  <button
                    key={sz}
                    type="button"
                    onClick={() => setBuilderBatchKg(sz)}
                    className="px-2.5 py-1 rounded-lg border font-semibold cursor-pointer"
                    style={{
                      backgroundColor: builderBatchKg === sz ? 'var(--m3-primary)' : 'var(--m3-background)',
                      color: builderBatchKg === sz ? 'var(--m3-on-primary)' : 'var(--m3-on-surface)',
                      borderColor: builderBatchKg === sz ? 'var(--m3-primary)' : 'var(--m3-outline)',
                    }}
                  >
                    {sz} kg
                  </button>
                ))}
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {builderScaledRows.map((row) => (
                <div
                  key={row.name}
                  className="rounded-xl border px-3 py-2 flex justify-between items-center"
                  style={{ borderColor: 'var(--m3-outline)', backgroundColor: 'var(--m3-background)' }}
                >
                  <span className="truncate pr-2">{row.name}</span>
                  <span className="font-bold shrink-0">
                    {row.scaledKg} kg ({formatBDT(row.estimatedCost)})
                  </span>
                </div>
              ))}
            </div>
          </div>

          {formulas.length > 0 && (
            <div className="pt-2 space-y-1.5">
              <div className="font-semibold">{bn ? 'সংরক্ষিত ফর্মুলাসমূহ:' : 'Saved Formulas:'}</div>
              {formulas.map((f) => (
                <div
                  key={f.id}
                  className="rounded-xl border px-3 py-2 flex flex-wrap items-center justify-between gap-2"
                  style={{ borderColor: 'var(--m3-outline)' }}
                >
                  <span>
                    <b>{f.name}</b> ({f.targetSpecies}) · {f.ingredients.length}{' '}
                    {bn ? 'উপাদান' : 'ingredients'}
                    {f.validationWarningBn ? ` · ⚠ ${f.validationWarningBn}` : ''}
                  </span>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setFormulaName(f.name);
                        setFormulaTarget(f.targetSpecies);
                        setIngredients(
                          f.ingredients.map((ing) => ({
                            ...ing,
                            dryMatterPct: ing.dryMatterPct ?? 88,
                            fibrePct: ing.fibrePct ?? 6,
                            calciumPct: ing.calciumPct ?? 0.2,
                            phosphorusPct: ing.phosphorusPct ?? 0.4,
                          })),
                        );
                      }}
                      className="font-semibold cursor-pointer"
                      style={{ color: 'var(--m3-primary)' }}
                    >
                      {bn ? 'লোড করুন' : 'Load'}
                    </button>
                    {onDeleteFormula && (
                      <button
                        type="button"
                        onClick={() => onDeleteFormula(f)}
                        className="font-semibold cursor-pointer"
                        style={{ color: 'var(--m3-error)' }}
                      >
                        {bn ? 'মুছুন (PIN)' : 'Delete (PIN)'}
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 4: Mix Logs & Recipe Versions */}
      {activeTab === 'mix_history' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div
            className="rounded-2xl border p-4 space-y-2"
            style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}
          >
            <div className="font-semibold text-sm">{bn ? 'খাদ্য মিক্সিং লগ' : 'Feed Mix Logs'}</div>
            {mixLogs.length === 0 ? (
              <div style={{ color: 'var(--m3-on-surface-variant)' }}>
                {bn ? 'এখনো কোনো মিক্স লগ নেই।' : 'No feed mix logs yet.'}
              </div>
            ) : (
              mixLogs.map((m) => (
                <div key={m.id} className="rounded-xl border p-2.5" style={{ borderColor: 'var(--m3-outline)' }}>
                  <div className="font-bold">
                    {m.formulaName} — {m.batchKg} kg
                  </div>
                  <div className="text-[11px]" style={{ color: 'var(--m3-on-surface-variant)' }}>
                    {formatDateLocalized(m.date, state.language)} · {bn ? 'খরচ:' : 'Cost:'} {formatBDT(m.totalCost)} ·{' '}
                    {bn ? 'অপচয়:' : 'Wastage:'} {m.wastageKg} kg
                  </div>
                </div>
              ))
            )}
          </div>
          <div
            className="rounded-2xl border p-4 space-y-2"
            style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}
          >
            <div className="font-semibold text-sm">{bn ? 'রেসিপি সংস্করণ ইতিহাস' : 'Recipe Version History'}</div>
            {recipeVersions.length === 0 ? (
              <div style={{ color: 'var(--m3-on-surface-variant)' }}>
                {bn ? 'ফর্মুলা সংরক্ষণ করলে সংস্করণ ইতিহাস দেখাবে।' : 'Save formulas to track versions here.'}
              </div>
            ) : (
              recipeVersions.map((v) => (
                <div key={v.id} className="rounded-xl border p-2.5" style={{ borderColor: 'var(--m3-outline)' }}>
                  <div className="font-bold">
                    v{v.version} · {formatDateLocalized(v.savedAt, state.language)}
                  </div>
                  <div className="text-[11px]" style={{ color: 'var(--m3-on-surface-variant)' }}>
                    {v.summary} · {v.ingredients.length} {bn ? 'উপাদান' : 'ingredients'}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
