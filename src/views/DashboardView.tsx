import { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Baby,
  BarChart3,
  Bell,
  Egg,
  Heart,
  HeartPulse,
  Mic,
  Milk,
  PawPrint,
  Pill,
  Plus,
  QrCode,
  Search,
  Sprout,
  TrendingDown,
  TrendingUp,
  Wallet,
  Wheat,
} from 'lucide-react';
import farmHeroImg from '../assets/images/tushar_farm_hero_banner_1797082359488.jpg';
import {
  addDays,
  calcDailyFeedRequirement,
  calcDairySummary,
  calcEggSummary,
  calcFarmManagementScore,
  calcFinanceSummary,
  calcNonDoubleCountedPoultryTotal,
  formatBDT,
  formatBDTLocalized,
  todayDhaka,
  toBengaliDigits,
} from '../data/farmCalculators';
import {
  DEFAULT_DASHBOARD_CARD_ORDER,
  generateFarmAlerts,
  peekNextAnimalIdPreview,
} from '../data/farmStore';
import { buildDailyFarmAiSummary } from '../data/offlineAiEngine';
import type { DashboardWidgets, FarmStateSnapshot, NavSection } from '../data/farmTypes';
import { DonutChart, DualBarChart, SimpleLineChart } from '../components/Charts';
import { BANGLADESH_DISTRICTS, WeatherWidget } from '../components/WeatherWidget';

interface DashboardViewProps {
  state: FarmStateSnapshot;
  onUpdateWidgets: (w: DashboardWidgets) => void;
  onSwitchFarm?: (farmId: string) => void;
  onNavigate: (tab: NavSection) => void;
  onNavigateSick?: () => void;
  onNavigateNewborns?: () => void;
  onOpenSpecies?: (speciesId: string, category: 'livestock' | 'poultry') => void;
  onOpenQuickAdd?: () => void;
  onOpenCalculators?: () => void;
  onOpenAnimalProfile?: (animalId: string) => void;
  onOpenQrScanner?: () => void;
  onOpenAddAnimal?: () => void;
}

type DateRangePreset = 'today' | '7d' | 'month' | 'last_month' | 'year' | 'custom';

export function DashboardView({
  state,
  onUpdateWidgets,
  onSwitchFarm,
  onNavigate,
  onNavigateSick,
  onNavigateNewborns,
  onOpenSpecies,
  onOpenQuickAdd,
  onOpenCalculators,
  onOpenAnimalProfile,
  onOpenQrScanner,
  onOpenAddAnimal,
}: DashboardViewProps) {
  const [consolidated, setConsolidated] = useState(false);
  const [showWidgetConfig, setShowWidgetConfig] = useState(false);
  const [rangePreset, setRangePreset] = useState<DateRangePreset>('month');
  const today = todayDhaka();
  const [customFrom, setCustomFrom] = useState(() => addDays(today, -30));
  const [customTo, setCustomTo] = useState(today);
  const [lookupQuery, setLookupQuery] = useState('');
  const [lookupFeedback, setLookupFeedback] = useState('');
  const [voiceListening, setVoiceListening] = useState(false);
  const [showScoreDetails, setShowScoreDetails] = useState(false);

  const bn = state.language === 'bn';
  const fmtInt = (n: number) => (bn ? toBengaliDigits(Math.round(n)) : String(Math.round(n)));
  const fmtDec = (n: number, d = 1) => {
    const val = n.toFixed(d);
    return bn ? toBengaliDigits(val) : val;
  };
  const farmId = state.activeFarmId;
  const activeFarm = state.farms.find((f) => f.id === farmId);

  const scopeFilter = <T extends { farmId: string }>(rows: T[]) =>
    consolidated ? rows : rows.filter((r) => r.farmId === farmId);

  const animals = scopeFilter(state.animals);
  const activeAnimals = animals.filter(
    (a) => a.status !== 'sold' && a.status !== 'deceased' && !a.archived,
  );
  const nextIdPreview = useMemo(
    () => peekNextAnimalIdPreview(state, 'goat'),
    [state],
  );
  const lookupMatches = useMemo(() => {
    const q = lookupQuery.trim().toLowerCase();
    if (!q) return [];
    return state.animals
      .filter(
        (a) =>
          a.id.toLowerCase().includes(q) ||
          a.uuid.toLowerCase().includes(q) ||
          a.name.toLowerCase().includes(q) ||
          a.breed.toLowerCase().includes(q),
      )
      .slice(0, 5);
  }, [lookupQuery, state.animals]);

  const handleFindAnimalProfile = () => {
    const q = lookupQuery.trim().toLowerCase();
    if (!q) {
      onNavigate('animals');
      return;
    }
    const exact = state.animals.find(
      (a) => a.id.toLowerCase() === q || a.uuid.toLowerCase() === q,
    );
    const target = exact || lookupMatches[0];
    if (target) {
      setLookupFeedback('');
      if (onOpenAnimalProfile) onOpenAnimalProfile(target.id);
      else onNavigate('animals');
      return;
    }
    setLookupFeedback(
      bn
        ? `"${lookupQuery.trim()}" আইডি বা নামের কোনো পশু পাওয়া যায়নি।`
        : `No animal found matching "${lookupQuery.trim()}".`,
    );
  };

  const handleVoiceLookup = () => {
    const SpeechRec =
      (
        window as unknown as {
          SpeechRecognition?: new () => unknown;
          webkitSpeechRecognition?: new () => unknown;
        }
      ).SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => unknown })
        .webkitSpeechRecognition;
    if (!SpeechRec) {
      setLookupFeedback(
        bn
          ? 'এই ব্রাউজারে ভয়েস অনুসন্ধান সমর্থিত নয়।'
          : 'Voice search unsupported in this browser.',
      );
      return;
    }
    try {
      const rec = new SpeechRec() as {
        lang: string;
        interimResults: boolean;
        onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
        onerror: () => void;
        onend: () => void;
        start: () => void;
      };
      rec.lang = bn ? 'bn-BD' : 'en-US';
      rec.interimResults = false;
      rec.onresult = (e) => {
        const text = e.results[0]?.[0]?.transcript || '';
        setLookupQuery(text.trim());
        setVoiceListening(false);
      };
      rec.onerror = () => setVoiceListening(false);
      rec.onend = () => setVoiceListening(false);
      setVoiceListening(true);
      rec.start();
    } catch {
      setVoiceListening(false);
    }
  };

  const poultryBatches = scopeFilter(state.poultryBatches).filter(
    (b) => b.status === 'active',
  );
  const poultryLogs = scopeFilter(state.poultryDailyLogs);
  const poultryCount = useMemo(
    () =>
      calcNonDoubleCountedPoultryTotal(
        activeAnimals,
        scopeFilter(state.poultryBatches),
        poultryLogs,
      ),
    [activeAnimals, state.poultryBatches, poultryLogs, consolidated, farmId],
  );

  // Livestock + non-batched poultry count so standalone animals & batched poultry never double-count
  const poultrySpeciesIds = useMemo(
    () =>
      new Set(
        state.speciesCatalog
          .filter((s) => s.category === 'poultry')
          .map((s) => s.id),
      ),
    [state.speciesCatalog],
  );
  const nonPoultryActiveCount = activeAnimals.filter(
    (a) => !poultrySpeciesIds.has(a.speciesId),
  ).length;
  const totalAnimalsAndBirds = nonPoultryActiveCount + poultryCount;

  const { rangeFrom, rangeTo } = useMemo(() => {
    if (rangePreset === 'today') return { rangeFrom: today, rangeTo: today };
    if (rangePreset === '7d') return { rangeFrom: addDays(today, -6), rangeTo: today };
    if (rangePreset === 'month') return { rangeFrom: `${today.slice(0, 7)}-01`, rangeTo: today };
    if (rangePreset === 'last_month') {
      const [yStr, mStr] = today.split('-');
      const d = new Date(Number(yStr), Number(mStr) - 2, 1);
      const ym = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const lastDay = new Date(Number(yStr), Number(mStr) - 1, 0).getDate();
      return {
        rangeFrom: `${ym}-01`,
        rangeTo: `${ym}-${String(lastDay).padStart(2, '0')}`,
      };
    }
    if (rangePreset === 'year') return { rangeFrom: `${today.slice(0, 4)}-01-01`, rangeTo: today };
    return { rangeFrom: customFrom || '2000-01-01', rangeTo: customTo || today };
  }, [rangePreset, customFrom, customTo, today]);

  const scopedFinance = scopeFilter(state.finance);
  const financeSummary = useMemo(
    () => calcFinanceSummary(scopedFinance, animals, scopeFilter(state.inventory)),
    [scopedFinance, state.inventory, animals, consolidated, farmId],
  );

  const rangeMetrics = useMemo(() => {
    let income = 0;
    let expense = 0;
    for (const tx of scopedFinance) {
      if (tx.date < rangeFrom || tx.date > rangeTo) continue;
      if (tx.kind === 'income') income += tx.amount;
      else if (tx.kind === 'expense') expense += tx.amount;
    }
    return { income, expense, net: income - expense };
  }, [scopedFinance, rangeFrom, rangeTo]);

  const feedReq = useMemo(
    () => calcDailyFeedRequirement(activeAnimals, state.speciesCatalog),
    [activeAnimals, state.speciesCatalog],
  );

  const sickCount = activeAnimals.filter(
    (a) => a.status === 'sick' || a.status === 'quarantine',
  ).length;
  const cutoff30 = addDays(today, -30);
  const newbornCount = activeAnimals.filter(
    (a) => Boolean(a.dob) && a.dob >= cutoff30,
  ).length;
  const pregnantList = scopeFilter(state.breeding).filter(
    (b) => b.isPregnant && b.outcome === 'ongoing',
  );
  const upcomingDeliveries = [...pregnantList]
    .filter((b) => b.expectedDeliveryDate)
    .sort((a, b) => a.expectedDeliveryDate.localeCompare(b.expectedDeliveryDate));

  const tasksToday = scopeFilter(state.tasks).filter(
    (t) => t.status !== 'completed' && t.dueDate <= today,
  );
  const alerts = useMemo(() => {
    if (!consolidated) return generateFarmAlerts(state, farmId);
    return state.farms.flatMap((f) => generateFarmAlerts(state, f.id));
  }, [state, consolidated, farmId]);

  const scopedDairy = scopeFilter(state.dairyLogs);
  const scopedEggs = scopeFilter(state.eggLogs);
  const dairySummary = calcDairySummary(scopedDairy);
  const eggSummary = calcEggSummary(scopedEggs);

  const milkTodayLiters = scopedDairy
    .filter((l) => l.date === today)
    .reduce((s, l) => s + l.morningLiters + (l.noonLiters || 0) + l.eveningLiters, 0);
  const milkMetricLiters = milkTodayLiters > 0 ? milkTodayLiters : dairySummary.totalLiters;
  const eggsTodayCount = scopedEggs
    .filter((l) => l.date === today)
    .reduce((s, l) => s + l.goodEggs, 0);
  const eggMetricCount = eggsTodayCount > 0 ? eggsTodayCount : eggSummary.totalGood;

  const inventoryItems = scopeFilter(state.inventory);
  const feedStockTotal = inventoryItems
    .filter((i) => i.category === 'feed')
    .reduce((s, i) => s + Math.max(0, i.quantity), 0);
  const medStockCount = inventoryItems.filter(
    (i) => i.category === 'medicine' || i.category === 'vaccine',
  ).length;

  // Chart 1 & 2: Monthly Income vs Expense & Monthly Profit Trend
  const monthlyChart = useMemo(() => {
    const map = new Map<string, { inc: number; exp: number }>();
    for (const tx of scopedFinance) {
      if (tx.kind !== 'income' && tx.kind !== 'expense') continue;
      if (rangePreset === 'custom' && (tx.date < rangeFrom || tx.date > rangeTo)) continue;
      const m = tx.date.slice(0, 7) || 'N/A';
      const cur = map.get(m) ?? { inc: 0, exp: 0 };
      if (tx.kind === 'income') cur.inc += tx.amount;
      else cur.exp += tx.amount;
      map.set(m, cur);
    }
    return Array.from(map.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .slice(-6)
      .map(([label, v]) => ({
        label,
        primary: v.inc,
        secondary: v.exp,
        profit: v.inc - v.exp,
      }));
  }, [scopedFinance, rangePreset, rangeFrom, rangeTo]);

  // Chart 3: Weight Growth Curve
  const weightCurveSeries = useMemo(() => {
    const pts = scopeFilter(state.weights)
      .filter((w) => w.weightKg > 0 && w.date)
      .sort((a, b) => a.date.localeCompare(b.date))
      .slice(-8)
      .map((w) => ({ label: w.date, value: w.weightKg }));
    return [
      {
        name: bn ? 'ওজন (কেজি)' : 'Weight (kg)',
        color: '#075E45',
        points: pts,
      },
    ];
  }, [state.weights, bn, consolidated, farmId]);

  // Chart 4: Daily Feed Usage (last 7 logged days)
  const feedChartData = useMemo(() => {
    const map = new Map<string, { kg: number; cost: number }>();
    for (const f of scopeFilter(state.feedLogs)) {
      const cur = map.get(f.date) ?? { kg: 0, cost: 0 };
      cur.kg += f.quantityKg;
      cur.cost += f.cost;
      map.set(f.date, cur);
    }
    return Array.from(map.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .slice(-7)
      .map(([dt, v]) => ({
        label: dt.slice(5),
        primary: v.kg,
        secondary: v.cost,
      }));
  }, [state.feedLogs, consolidated, farmId]);

  // Chart 5: Milk Production Trend
  const milkTrendSeries = useMemo(() => {
    const map = new Map<string, number>();
    for (const d of scopedDairy) {
      map.set(
        d.date,
        (map.get(d.date) || 0) + d.morningLiters + (d.noonLiters || 0) + d.eveningLiters,
      );
    }
    const pts = Array.from(map.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .slice(-7)
      .map(([dt, val]) => ({ label: dt, value: val }));
    return [
      {
        name: bn ? 'দুধ (লিটার)' : 'Milk (L)',
        color: '#0D9488',
        points: pts,
      },
    ];
  }, [scopedDairy, bn]);

  // Chart 6: Egg Production Trend
  const eggTrendSeries = useMemo(() => {
    const map = new Map<string, number>();
    for (const e of scopedEggs) {
      map.set(e.date, (map.get(e.date) || 0) + e.goodEggs);
    }
    const pts = Array.from(map.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .slice(-7)
      .map(([dt, val]) => ({ label: dt, value: val }));
    return [
      {
        name: bn ? 'ভালো ডিম' : 'Good Eggs',
        color: '#CA8A04',
        points: pts,
      },
    ];
  }, [scopedEggs, bn]);

  // Chart 7: Expense Category Breakdown
  const expenseSegments = useMemo(() => {
    const palette = ['#075E45', '#D97706', '#DC2626', '#0284C7', '#0D9488', '#7C3AED'];
    const map = new Map<string, number>();
    for (const tx of scopedFinance) {
      if (tx.kind !== 'expense') continue;
      map.set(tx.category, (map.get(tx.category) || 0) + tx.amount);
    }
    return Array.from(map.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)
      .map(([label, value], idx) => ({
        label,
        value,
        color: palette[idx % palette.length],
      }));
  }, [scopedFinance]);

  const speciesCounts = state.speciesCatalog.map((sp) => {
    const spAnimals = activeAnimals.filter((a) => a.speciesId === sp.id);
    const spSick = spAnimals.filter(
      (a) => a.status === 'sick' || a.status === 'quarantine',
    ).length;
    const spMale = spAnimals.filter((a) => a.gender === 'male').length;
    const spFemale = spAnimals.filter((a) => a.gender === 'female').length;
    const batchBirds = poultryBatches
      .filter((b) => b.speciesId === sp.id)
      .reduce((sum, b) => {
        const dead = poultryLogs
          .filter((l) => l.batchId === b.id)
          .reduce((d, l) => d + l.mortalityCount, 0);
        return sum + Math.max(0, b.initialCount - dead);
      }, 0);
    return {
      sp,
      count: spAnimals.length + batchBirds,
      healthy: Math.max(0, spAnimals.length - spSick + batchBirds),
      sick: spSick,
      male: spMale,
      female: spFemale,
    };
  });

  const todayProfit = financeSummary.todayIncome - financeSummary.todayExpense;
  const monthProfit = financeSummary.monthIncome - financeSummary.monthExpense;

  const kpiCardsMap = {
    totalAnimals: {
      id: 'totalAnimals',
      Icon: PawPrint,
      color: '#075E45',
      value: fmtInt(totalAnimalsAndBirds),
      label: bn ? 'মোট পশু-পাখি' : 'Total Animals',
      onClick: () => onNavigate('animals'),
    },
    todayIncome: {
      id: 'todayIncome',
      Icon: TrendingUp,
      color: '#16A34A',
      value: formatBDTLocalized(financeSummary.todayIncome, state.language),
      label: bn ? 'আজকের আয়' : "Today's Income",
      onClick: () => onNavigate('finance'),
    },
    todayExpense: {
      id: 'todayExpense',
      Icon: TrendingDown,
      color: '#DC2626',
      value: formatBDTLocalized(financeSummary.todayExpense, state.language),
      label: bn ? 'আজকের ব্যয়' : "Today's Expense",
      onClick: () => onNavigate('finance'),
    },
    todayProfit: {
      id: 'todayProfit',
      Icon: Wallet,
      color: todayProfit >= 0 ? '#16A34A' : '#DC2626',
      value: formatBDTLocalized(todayProfit, state.language),
      label: bn ? 'আজকের লাভ' : "Today's Profit",
      onClick: () => onNavigate('finance'),
    },
    sickAnimals: {
      id: 'sickAnimals',
      Icon: HeartPulse,
      color: sickCount > 0 ? '#DC2626' : '#16A34A',
      value: fmtInt(sickCount),
      label: bn ? 'অসুস্থ পশু' : 'Sick Animals',
      onClick: () => (onNavigateSick ? onNavigateSick() : onNavigate('health')),
    },
    pregnantAnimals: {
      id: 'pregnantAnimals',
      Icon: Heart,
      color: '#D97706',
      value: fmtInt(pregnantList.length),
      label: bn ? 'গর্ভবতী পশু' : 'Pregnant',
      onClick: () => onNavigate('breeding'),
    },
    newborns: {
      id: 'newborns',
      Icon: Baby,
      color: '#0284C7',
      value: fmtInt(newbornCount),
      label: bn ? 'নতুন বাচ্চা' : 'New Babies',
      onClick: () => (onNavigateNewborns ? onNavigateNewborns() : onNavigate('animals')),
    },
    dairyToday: {
      id: 'dairyToday',
      Icon: Milk,
      color: '#0D9488',
      value: `${fmtDec(milkMetricLiters)} ${bn ? 'লি.' : 'L'}`,
      label: bn ? 'দুধ উৎপাদন' : 'Milk Output',
      onClick: () => onNavigate('dairy'),
    },
    eggsToday: {
      id: 'eggsToday',
      Icon: Egg,
      color: '#CA8A04',
      value: `${fmtInt(eggMetricCount)} ${bn ? 'টি' : 'pcs'}`,
      label: bn ? 'ডিম উৎপাদন' : 'Egg Output',
      onClick: () => onNavigate('egg_hatchery'),
    },
    feedStock: {
      id: 'feedStock',
      Icon: Wheat,
      color: '#15803D',
      value: `${fmtDec(feedStockTotal)} ${bn ? 'কেজি' : 'kg'}`,
      label: bn ? 'খাদ্যের স্টক' : 'Feed Stock',
      onClick: () => onNavigate('feed'),
    },
    medStock: {
      id: 'medStock',
      Icon: Pill,
      color: '#059669',
      value: `${fmtInt(medStockCount)} ${bn ? 'টি' : 'items'}`,
      label: bn ? 'ওষুধের স্টক' : 'Medicine Stock',
      onClick: () => onNavigate('inventory'),
    },
    monthlyProfit: {
      id: 'monthlyProfit',
      Icon: BarChart3,
      color: monthProfit >= 0 ? '#075E45' : '#DC2626',
      value: formatBDTLocalized(monthProfit, state.language),
      label: bn ? 'মাসিক লাভ' : 'Monthly Profit',
      onClick: () => onNavigate('finance'),
    },
  } as const;

  const w = state.widgets;
  const orderedCardIds = useMemo(() => {
    const saved = w.cardOrder?.length ? w.cardOrder : DEFAULT_DASHBOARD_CARD_ORDER;
    const valid = saved.filter((id) => id in kpiCardsMap);
    const missing = DEFAULT_DASHBOARD_CARD_ORDER.filter((id) => !valid.includes(id));
    return [...valid, ...missing];
  }, [w.cardOrder]);

  const moveCardOrder = (id: string, delta: -1 | 1) => {
    const idx = orderedCardIds.indexOf(id);
    const target = idx + delta;
    if (idx < 0 || target < 0 || target >= orderedCardIds.length) return;
    const copy = [...orderedCardIds];
    const [picked] = copy.splice(idx, 1);
    copy.splice(target, 0, picked);
    onUpdateWidgets({ ...w, cardOrder: copy });
  };

  const dailyAiSummary = useMemo(
    () => buildDailyFarmAiSummary(state, farmId, state.language),
    [state, farmId],
  );

  return (
    <div className="space-y-4">
      {/* Deep Green (#075E45 -> #00695C) Hero Card */}
      <section
        className="rounded-3xl p-4 sm:p-6 text-white shadow-sm space-y-3.5 sm:space-y-4 overflow-hidden"
        style={{ background: 'linear-gradient(135deg, #075E45 0%, #00695C 100%)' }}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-0.5 min-w-0">
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight truncate">
              Tushar Green Agro
            </h1>
            <p className="text-xs text-emerald-100/90 truncate">
              {bn ? 'স্মার্ট খামার ব্যবস্থাপনা ও পশু কল্যাণ' : 'Smart Livestock & Poultry Management'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('notifications')}
            aria-label={bn ? 'নোটিফিকেশন' : 'Notifications'}
            className="relative p-2 rounded-full hover:bg-white/10 transition cursor-pointer shrink-0"
          >
            <Bell className="w-5 h-5 text-white" />
            {alerts.length > 0 && (
              <span className="absolute -top-0.5 -right-0.5 px-1.5 min-w-[18px] h-[18px] rounded-full bg-red-600 text-white text-[10px] font-bold flex items-center justify-center">
                {alerts.length}
              </span>
            )}
          </button>
        </div>

        {/* Inline Farm Switcher */}
        <div className="flex flex-wrap items-center gap-2 text-sm font-medium text-emerald-50 min-w-0">
          <Sprout className="w-4 h-4 text-emerald-200 shrink-0" />
          <select
            aria-label={bn ? 'খামার পরিবর্তন' : 'Switch Farm'}
            value={state.activeFarmId}
            onChange={(e) => onSwitchFarm?.(e.target.value)}
            className="bg-transparent text-white font-semibold text-sm outline-none cursor-pointer pr-2 max-w-full truncate"
          >
            {state.farms.map((f) => (
              <option key={f.id} value={f.id} className="text-neutral-900 bg-white">
                {f.name}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1 pt-0.5 min-w-0">
          <div className="text-sm font-medium text-emerald-50/95 truncate">
            {bn
              ? `স্বাগতম, ${activeFarm?.ownerName || 'Tushar'}`
              : `Welcome, ${activeFarm?.ownerName || 'Tushar'}`}
          </div>
          <div className="text-xs text-emerald-100/85">
            {bn ? 'খামারের মোট সম্পদমূল্য' : 'Total Farm Asset Value'}
          </div>
          <div className="text-2xl sm:text-4xl font-extrabold tracking-tight tabular-nums pt-0.5 break-words">
            {formatBDTLocalized(financeSummary.totalFarmAssets, state.language)}
          </div>
        </div>
      </section>

      {/* Screenshot 1: 2-column mobile (4-column desktop) Clean White KPI Cards Grid */}
      {w.kpis && (
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3 tabular-nums">
          {orderedCardIds.map((id) => {
            const card = kpiCardsMap[id as keyof typeof kpiCardsMap];
            if (!card) return null;
            const { Icon, color, value, label, onClick } = card;
            return (
              <button
                key={id}
                type="button"
                onClick={onClick}
                className="min-w-0 rounded-2xl border p-3.5 sm:p-4 text-left transition-transform active:scale-[0.98] cursor-pointer shadow-[0_1px_2px_rgba(0,0,0,0.03)]"
                style={{
                  backgroundColor: 'var(--m3-surface)',
                  borderColor: 'var(--m3-outline)',
                }}
              >
                <Icon className="w-5 h-5" style={{ color }} />
                <div
                  className="text-base sm:text-xl font-extrabold mt-2 sm:mt-2.5 truncate"
                  style={{ color }}
                >
                  {value}
                </div>
                <div
                  className="text-[11px] sm:text-xs mt-0.5 truncate"
                  style={{ color: 'var(--m3-on-surface-variant)' }}
                >
                  {label}
                </div>
              </button>
            );
          })}
        </section>
      )}

      {/* Farm Management Score (0-100 Audit §76) */}
      {(() => {
        const mgmtScore = calcFarmManagementScore(state, farmId);
        return (
          <section
            className="rounded-2xl border p-3.5 sm:p-4 space-y-2.5"
            style={{
              backgroundColor: 'var(--m3-surface)',
              borderColor: 'var(--m3-outline)',
            }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <span
                  className="px-2.5 py-1 rounded-xl font-extrabold text-sm tabular-nums shrink-0"
                  style={{
                    backgroundColor:
                      mgmtScore.totalScore >= 75
                        ? 'var(--m3-primary-container)'
                        : mgmtScore.totalScore >= 45
                          ? '#FEF3C7'
                          : 'var(--m3-error-container)',
                    color:
                      mgmtScore.totalScore >= 75
                        ? 'var(--m3-on-primary-container)'
                        : mgmtScore.totalScore >= 45
                          ? '#92400E'
                          : 'var(--m3-error)',
                  }}
                >
                  {fmtInt(mgmtScore.totalScore)} / 100
                </span>
                <div className="min-w-0">
                  <div className="font-bold text-xs sm:text-sm truncate">
                    {bn ? 'খামার ব্যবস্থাপনা স্কোর (Management Score)' : 'Farm Management Score'}
                  </div>
                  <div className="text-[11px] truncate" style={{ color: 'var(--m3-on-surface-variant)' }}>
                    {bn
                      ? 'প্রোফাইল · টিকা · স্টক · কাজ/বায়োসিকিউরিটি · হিসাব/ব্যাকআপ'
                      : 'Profiles · Vaccines · Stock · Tasks/Bio · Finance/Backup'}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowScoreDetails((s) => !s)}
                className="px-3 py-1.5 rounded-xl border text-xs font-semibold cursor-pointer"
                style={{ borderColor: 'var(--m3-outline)', color: 'var(--m3-primary)' }}
              >
                {showScoreDetails
                  ? bn
                    ? 'সংক্ষিপ্ত করুন'
                    : 'Hide Details'
                  : bn
                    ? 'বিশ্লেষণ ও পরামর্শ'
                    : 'View Breakdown'}
              </button>
            </div>
            {showScoreDetails && (
              <div className="pt-2 border-t space-y-2 text-xs" style={{ borderColor: 'var(--m3-outline)' }}>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 tabular-nums">
                  {mgmtScore.breakdown.map((b) => (
                    <div
                      key={b.key}
                      className="rounded-xl border px-2.5 py-1.5"
                      style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
                    >
                      <div className="text-[10px]" style={{ color: 'var(--m3-on-surface-variant)' }}>
                        {bn ? b.labelBn : b.labelEn}
                      </div>
                      <div className="font-bold">
                        {b.score}/{b.maxScore}
                      </div>
                    </div>
                  ))}
                </div>
                <div className="space-y-1">
                  {(bn ? mgmtScore.recommendationsBn : mgmtScore.recommendationsEn).map((rec, idx) => (
                    <div key={idx} className="text-[11px]" style={{ color: 'var(--m3-on-surface-variant)' }}>
                      • {rec}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>
        );
      })()}

      {/* Smart Animal ID Lookup + Atmospheric Farm Banner */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        <div
          className="lg:col-span-5 rounded-2xl border p-4 flex flex-col justify-between gap-3"
          style={{
            backgroundColor: 'var(--m3-surface)',
            borderColor: 'var(--m3-outline)',
          }}
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-bold">
              {bn ? 'পশু ID স্মার্ট অনুসন্ধান' : 'Smart Animal ID Lookup'}
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('animals')}
              className="text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
              style={{ color: 'var(--m3-primary)' }}
            >
              {bn ? 'ফিল্টার ও সব পশু' : 'Filter & All Animals'}
            </button>
          </div>

          <div
            className="flex items-center gap-2 rounded-xl border px-3 py-2"
            style={{
              backgroundColor: 'var(--m3-background)',
              borderColor: 'var(--m3-outline)',
            }}
          >
            <Search className="w-4 h-4 shrink-0 opacity-60" />
            <input
              type="text"
              value={lookupQuery}
              onChange={(e) => {
                setLookupQuery(e.target.value);
                setLookupFeedback('');
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleFindAnimalProfile();
              }}
              placeholder={
                bn
                  ? `যেমন ${nextIdPreview} বা নাম লিখে খুঁজুন`
                  : `Search e.g. ${nextIdPreview} or name`
              }
              className="flex-1 bg-transparent text-xs outline-none min-w-0"
            />
            <button
              type="button"
              onClick={handleVoiceLookup}
              title={bn ? 'ভয়েস দিয়ে খুঁজুন' : 'Voice Search'}
              className="p-1.5 rounded-lg cursor-pointer shrink-0"
              style={{
                color: voiceListening ? 'var(--m3-error)' : 'var(--m3-on-surface-variant)',
              }}
            >
              <Mic className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => (onOpenQrScanner ? onOpenQrScanner() : onNavigate('animals'))}
              title={bn ? 'QR কোড স্ক্যান' : 'Scan QR Code'}
              className="p-1.5 rounded-lg cursor-pointer shrink-0"
              style={{ color: 'var(--m3-primary)' }}
            >
              <QrCode className="w-4 h-4" />
            </button>
          </div>

          {lookupMatches.length > 0 && (
            <div className="space-y-1 max-h-28 overflow-y-auto">
              {lookupMatches.map((a) => (
                <button
                  key={a.id}
                  type="button"
                  onClick={() =>
                    onOpenAnimalProfile ? onOpenAnimalProfile(a.id) : onNavigate('animals')
                  }
                  className="w-full text-left rounded-lg border px-2.5 py-1.5 text-xs flex items-center justify-between cursor-pointer hover:opacity-90"
                  style={{ borderColor: 'var(--m3-outline)' }}
                >
                  <span className="font-semibold truncate">{a.name}</span>
                  <span className="font-mono text-[11px] shrink-0" style={{ color: 'var(--m3-primary)' }}>
                    {a.id}
                  </span>
                </button>
              ))}
            </div>
          )}

          {lookupFeedback && (
            <p className="text-xs" style={{ color: 'var(--m3-error)' }}>
              {lookupFeedback}
            </p>
          )}

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleFindAnimalProfile}
              className="flex-1 min-w-[140px] min-h-[42px] px-3 sm:px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
              style={{
                backgroundColor: '#075E45',
                color: '#FFFFFF',
              }}
            >
              <Search className="w-4 h-4 shrink-0" />
              {bn ? 'প্রোফাইল খুঁজুন' : 'Find Profile'}
            </button>
            <button
              type="button"
              onClick={() => (onOpenQrScanner ? onOpenQrScanner() : onNavigate('animals'))}
              className="min-h-[42px] px-3.5 sm:px-4 py-2 rounded-xl border text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
              style={{
                borderColor: 'var(--m3-outline)',
                color: 'var(--m3-primary)',
              }}
            >
              <QrCode className="w-4 h-4 shrink-0" />
              QR
            </button>
          </div>
        </div>

        <div
          className="lg:col-span-7 relative rounded-2xl overflow-hidden border p-5 flex flex-col justify-between min-h-[200px] text-white"
          style={{
            backgroundColor: '#075E45',
            borderColor: 'var(--m3-outline)',
          }}
        >
          <img
            src={farmHeroImg}
            alt="Tushar Green Agro pasture"
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover"
          />
          <div
            className="absolute inset-0"
            style={{
              background:
                'linear-gradient(135deg, rgba(7, 94, 69, 0.90) 0%, rgba(0, 105, 92, 0.80) 55%, rgba(7, 94, 69, 0.88) 100%)',
            }}
          />

          <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-black/30 border border-white/15 font-mono tabular-nums">
              <QrCode className="w-3.5 h-3.5 text-amber-300" />
              {bn ? `পরবর্তী স্থায়ী আইডি: ${nextIdPreview}` : `Next ID: ${nextIdPreview}`}
            </span>
            <span className="font-semibold text-emerald-100 tabular-nums">
              {bn
                ? `দৈনিক খাবার: ${feedReq.concentrateKg.toFixed(1)}kg দানাদার + ${feedReq.fodderKg.toFixed(1)}kg ঘাস`
                : `Daily Feed: ${feedReq.concentrateKg.toFixed(1)}kg conc + ${feedReq.fodderKg.toFixed(1)}kg fodder`}
            </span>
          </div>

          <div className="relative z-10 space-y-1 my-2">
            <h2 className="text-lg sm:text-xl font-bold leading-snug">
              {bn
                ? 'স্থায়ী আইডি ও কিউআর ভিত্তিক স্মার্ট খামার পরিচালনা'
                : 'Permanent ID & QR Smart Farm Management'}
            </h2>
            <p className="text-xs text-emerald-50/90 max-w-xl">
              {bn
                ? 'প্রতিটি পশুর স্বয়ংক্রিয় ইউনিক আইডি, স্বাস্থ্য, প্রজনন, খাদ্য ও হিসাব সম্পূর্ণ অফলাইনে সংরক্ষিত থাকে।'
                : 'Every animal receives an immutable Unique ID, QR/Barcode, health, breeding, feed, and P&L ledger offline.'}
            </p>
          </div>

          <div className="relative z-10 flex flex-wrap items-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => onNavigate('animals')}
              className="min-h-[40px] px-3 sm:px-4 py-2 rounded-xl text-[11px] sm:text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              style={{ backgroundColor: '#D4A534', color: '#052E16' }}
            >
              <PawPrint className="w-4 h-4 shrink-0" />
              {bn ? 'পশু ব্যবস্থাপনা' : 'Animal Management'}
            </button>
            <button
              type="button"
              onClick={() => (onOpenAddAnimal ? onOpenAddAnimal() : onOpenQuickAdd?.())}
              className="min-h-[40px] px-3 sm:px-4 py-2 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 text-[11px] sm:text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4 shrink-0" />
              {bn ? 'নতুন পশু যোগ' : 'Add Animal'}
            </button>
            <button
              type="button"
              onClick={() => (onOpenQrScanner ? onOpenQrScanner() : onNavigate('animals'))}
              className="min-h-[40px] px-3 sm:px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-[11px] sm:text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <QrCode className="w-4 h-4 shrink-0" />
              {bn ? 'কিউআর' : 'Scan QR'}
            </button>
          </div>
        </div>
      </div>

      {/* Controls & Date Range Filter Bar */}
      <div
        className="rounded-2xl border p-4 space-y-3"
        style={{
          backgroundColor: 'var(--m3-surface)',
          borderColor: 'var(--m3-outline)',
        }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-xs tabular-nums" style={{ color: 'var(--m3-on-surface-variant)' }}>
            {consolidated
              ? bn
                ? 'সকল খামারের সম্মিলিত ড্যাশবোর্ড'
                : 'Consolidated Multi-Farm View'
              : `${activeFarm?.name || 'Tushar Green Agro'} · Asia/Dhaka: ${today}`}
            {activeFarm?.landArea ? ` · ${activeFarm.landArea} ${activeFarm.landUnit || 'শতক'}` : ''}
          </div>

          <div className="flex flex-wrap gap-2">
            {onOpenQuickAdd && (
              <button
                type="button"
                onClick={onOpenQuickAdd}
                className="px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer"
                style={{
                  backgroundColor: 'var(--m3-primary)',
                  color: 'var(--m3-on-primary)',
                }}
              >
                + {bn ? 'দ্রুত যোগ (১৭)' : 'Quick Add'}
              </button>
            )}
            {onOpenCalculators && (
              <button
                type="button"
                onClick={onOpenCalculators}
                className="px-3 py-1.5 rounded-xl border text-xs font-medium cursor-pointer"
                style={{
                  borderColor: 'var(--m3-outline)',
                  color: 'var(--m3-primary)',
                }}
              >
                {bn ? 'জমি ও ওজন কনভার্টার' : 'Unit Converters'}
              </button>
            )}
            {state.farms.length > 1 && (
              <button
                type="button"
                onClick={() => setConsolidated((v) => !v)}
                className="px-3 py-1.5 rounded-xl border text-xs font-medium cursor-pointer"
                style={{
                  borderColor: 'var(--m3-outline)',
                  backgroundColor: consolidated
                    ? 'var(--m3-primary-container)'
                    : 'var(--m3-background)',
                  color: consolidated
                    ? 'var(--m3-on-primary-container)'
                    : 'var(--m3-primary)',
                }}
              >
                {consolidated
                  ? bn
                    ? 'বর্তমান খামার'
                    : 'Active Farm'
                  : bn
                    ? 'সব খামার সম্মিলিত'
                    : 'All Farms Consolidated'}
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowWidgetConfig((v) => !v)}
              className="px-3 py-1.5 rounded-xl border text-xs font-medium cursor-pointer"
              style={{
                borderColor: 'var(--m3-outline)',
                color: 'var(--m3-primary)',
              }}
            >
              {bn ? 'কার্ড ও উইজেট কাস্টমাইজ' : 'Customize Cards'}
            </button>
          </div>
        </div>

        <div
          className="pt-2.5 border-t flex flex-wrap items-center justify-between gap-2 text-xs"
          style={{ borderColor: 'var(--m3-outline)' }}
        >
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                ['today', bn ? 'আজ' : 'Today'],
                ['7d', bn ? '৭ দিন' : 'Last 7 Days'],
                ['month', bn ? 'এই মাস' : 'This Month'],
                ['last_month', bn ? 'গত মাস' : 'Last Month'],
                ['year', bn ? 'এই বছর' : 'This Year'],
                ['custom', bn ? 'কাস্টম' : 'Custom'],
              ] as const
            ).map(([k, lbl]) => {
              const active = rangePreset === k;
              return (
                <button
                  key={k}
                  type="button"
                  onClick={() => setRangePreset(k)}
                  className="px-2.5 py-1 rounded-lg border font-medium cursor-pointer"
                  style={{
                    borderColor: active ? 'var(--m3-primary)' : 'var(--m3-outline)',
                    backgroundColor: active
                      ? 'var(--m3-primary-container)'
                      : 'transparent',
                    color: active
                      ? 'var(--m3-on-primary-container)'
                      : 'var(--m3-on-surface-variant)',
                  }}
                >
                  {lbl}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2 tabular-nums">
            {rangePreset === 'custom' && (
              <>
                <input
                  type="date"
                  value={customFrom}
                  onChange={(e) => setCustomFrom(e.target.value)}
                  className="rounded-lg border px-2 py-1 text-xs"
                  style={{
                    backgroundColor: 'var(--m3-background)',
                    borderColor: 'var(--m3-outline)',
                  }}
                />
                <span>–</span>
                <input
                  type="date"
                  value={customTo}
                  onChange={(e) => setCustomTo(e.target.value)}
                  className="rounded-lg border px-2 py-1 text-xs"
                  style={{
                    backgroundColor: 'var(--m3-background)',
                    borderColor: 'var(--m3-outline)',
                  }}
                />
              </>
            )}
            <span className="font-semibold" style={{ color: 'var(--m3-success)' }}>
              +{formatBDTLocalized(rangeMetrics.income, state.language)}
            </span>
            <span>·</span>
            <span className="font-semibold" style={{ color: 'var(--m3-error)' }}>
              -{formatBDTLocalized(rangeMetrics.expense, state.language)}
            </span>
            <span>·</span>
            <span className="font-bold">
              {bn ? 'নিট:' : 'Net:'} {formatBDTLocalized(rangeMetrics.net, state.language)}
            </span>
          </div>
        </div>
      </div>

      {/* Widget Visibility & Card Reordering Customizer */}
      {showWidgetConfig && (
        <div
          className="rounded-2xl border p-4 space-y-3 text-xs"
          style={{
            backgroundColor: 'var(--m3-surface)',
            borderColor: 'var(--m3-outline)',
          }}
        >
          <div className="font-semibold text-sm">
            {bn ? 'উইজেট দৃশ্যমানতা' : 'Dashboard Widget Visibility'}
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {(
              [
                ['kpis', bn ? 'মূল পরিসংখ্যান (KPI)' : 'Core KPIs'],
                ['speciesBreakdown', bn ? 'প্রজাতিভিত্তিক সংখ্যা' : 'Species Counts'],
                ['financeChart', bn ? '৭টি চার্ট ও গ্রাফ' : 'All 7 Analytics Charts'],
                ['alertsAndTasks', bn ? 'কাজ ও সতর্কতা' : 'Alerts & Tasks'],
                ['stockSummary', bn ? 'খাদ্য ও ওষুধ স্টক' : 'Feed & Med Stock'],
                ['dairyAndEggs', bn ? 'দুধ ও ডিম উৎপাদন' : 'Dairy & Eggs'],
                ['multiFarmComparison', bn ? 'খামার তুলনা' : 'Multi-Farm Report'],
              ] as const
            ).map(([key, label]) => (
              <label key={key} className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={w[key]}
                  onChange={(e) =>
                    onUpdateWidgets({ ...w, [key]: e.target.checked })
                  }
                  className="accent-[#075E45]"
                />
                <span>{label}</span>
              </label>
            ))}
          </div>

          <div className="pt-2 border-t space-y-2" style={{ borderColor: 'var(--m3-outline)' }}>
            <div className="font-semibold text-sm">
              {bn ? 'KPI কার্ডের ক্রম সাজান (উপরে/নিচে)' : 'Reorder KPI Cards'}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
              {orderedCardIds.map((id, idx) => {
                const c = kpiCardsMap[id as keyof typeof kpiCardsMap];
                if (!c) return null;
                return (
                  <div
                    key={id}
                    className="rounded-xl border px-3 py-1.5 flex items-center justify-between gap-2"
                    style={{ borderColor: 'var(--m3-outline)' }}
                  >
                    <span className="truncate font-medium">
                      {idx + 1}. {c.label}
                    </span>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => moveCardOrder(id, -1)}
                        aria-label={`Move ${c.label} up`}
                        className="p-1 rounded-lg border disabled:opacity-35 cursor-pointer"
                        style={{ borderColor: 'var(--m3-outline)' }}
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === orderedCardIds.length - 1}
                        onClick={() => moveCardOrder(id, 1)}
                        aria-label={`Move ${c.label} down`}
                        className="p-1 rounded-lg border disabled:opacity-35 cursor-pointer"
                        style={{ borderColor: 'var(--m3-outline)' }}
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Daily Offline AI Farm Brief & Quick Operations Jump */}
      {state.aiEnabled !== false && (
        <section
          className="rounded-2xl border p-4 space-y-2.5"
          style={{
            backgroundColor: 'var(--m3-surface)',
            borderColor: 'var(--m3-outline)',
          }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="font-bold text-sm" style={{ color: '#075E45' }}>
              {bn ? 'আজকের খামার AI সারাংশ (অফলাইন ইঞ্জিন)' : 'Daily AI Farm Brief (Offline Engine)'}
            </div>
            <div className="flex flex-wrap gap-1.5 text-xs">
              <button
                type="button"
                onClick={() => onNavigate('notifications')}
                className="px-2.5 py-1 rounded-lg border font-semibold cursor-pointer"
                style={{ borderColor: 'var(--m3-outline)', color: '#075E45' }}
              >
                {bn ? 'রিমাইন্ডার ইনবক্স' : 'Reminder Inbox'}
              </button>
              <button
                type="button"
                onClick={() => onNavigate('operations')}
                className="px-2.5 py-1 rounded-lg border font-semibold cursor-pointer"
                style={{ borderColor: 'var(--m3-outline)', color: '#00695C' }}
              >
                {bn ? 'শেড ও অপারেশনস' : 'Farm Operations'}
              </button>
              <button
                type="button"
                onClick={() => onNavigate('ai_advisor')}
                className="px-2.5 py-1 rounded-lg font-semibold cursor-pointer"
                style={{ backgroundColor: '#075E45', color: '#FFFFFF' }}
              >
                {bn ? 'AI পরামর্শক' : 'AI Advisor'}
              </button>
            </div>
          </div>
          <div className="text-xs space-y-1 leading-relaxed" style={{ color: 'var(--m3-on-surface-variant)' }}>
            <div className="font-semibold" style={{ color: 'var(--m3-on-surface)' }}>
              {dailyAiSummary.headline}
            </div>
            <div className="whitespace-pre-line">
              {dailyAiSummary.highlights.slice(0, 4).join('\n')}
            </div>
          </div>
        </section>
      )}

      {/* Live Farm Weather Widget */}
      <WeatherWidget
        bn={bn}
        location={state.weatherLocation || BANGLADESH_DISTRICTS[0]}
      />

      {/* Interactive Species Breakdown */}
      {w.speciesBreakdown && (
        <div
          className="rounded-2xl border p-4 space-y-3"
          style={{
            backgroundColor: 'var(--m3-surface)',
            borderColor: 'var(--m3-outline)',
          }}
        >
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold">
              {bn ? 'প্রজাতিভিত্তিক সংখ্যা (ক্লিক করে দেখুন)' : 'Species Breakdown (Tap to Open)'}
            </h3>
            <span className="text-[11px]" style={{ color: 'var(--m3-on-surface-variant)' }}>
              {bn ? 'সুস্থ · অসুস্থ · মর্দা/মাদি' : 'Healthy · Sick · M/F'}
            </span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 tabular-nums">
            {speciesCounts.map(({ sp, count, healthy, sick, male, female }) => (
              <button
                key={sp.id}
                type="button"
                onClick={() => {
                  if (onOpenSpecies) onOpenSpecies(sp.id, sp.category);
                  else onNavigate(sp.category === 'poultry' ? 'poultry' : 'animals');
                }}
                className="rounded-xl border px-3 py-2.5 text-left space-y-1 cursor-pointer hover:opacity-90 transition-opacity"
                style={{
                  borderColor: 'var(--m3-outline)',
                  backgroundColor: 'var(--m3-background)',
                }}
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold">
                    {bn ? sp.nameBn : sp.nameEn}
                  </span>
                  <span className="font-bold text-sm" style={{ color: 'var(--m3-primary)' }}>
                    {fmtInt(count)}
                  </span>
                </div>
                <div className="text-[11px]" style={{ color: 'var(--m3-on-surface-variant)' }}>
                  {fmtInt(healthy)} ·{' '}
                  {sick > 0 ? `${fmtInt(sick)} ${bn ? 'অসুস্থ' : 'sick'}` : bn ? 'সব সুস্থ' : 'healthy'}
                  {sp.category === 'livestock' ? ` · ${male}M/${female}F` : ''}
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* All 7 Dashboard Analytics Charts */}
      {w.financeChart && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Chart 1: Monthly Income vs Expense */}
          <div
            className="rounded-2xl border p-4 space-y-3"
            style={{
              backgroundColor: 'var(--m3-surface)',
              borderColor: 'var(--m3-outline)',
            }}
          >
            <h3 className="text-sm font-semibold">
              {bn ? '১. মাসিক আয়-ব্যয়ের গ্রাফ' : '1. Monthly Income vs Expense'}
            </h3>
            <DualBarChart
              data={monthlyChart.map((m) => ({
                label: m.label,
                primary: m.primary,
                secondary: m.secondary,
              }))}
              primaryLabel={bn ? 'আয় (৳)' : 'Income (৳)'}
              secondaryLabel={bn ? 'ব্যয় (৳)' : 'Expense (৳)'}
            />
          </div>

          {/* Chart 2: Monthly Profit Trend */}
          <div
            className="rounded-2xl border p-4 space-y-3"
            style={{
              backgroundColor: 'var(--m3-surface)',
              borderColor: 'var(--m3-outline)',
            }}
          >
            <h3 className="text-sm font-semibold">
              {bn ? '২. মাসিক লাভ-ক্ষতি প্রবণতা' : '2. Monthly Profit Trend'}
            </h3>
            <SimpleLineChart
              series={[
                {
                  name: bn ? 'নিট লাভ (৳)' : 'Net Profit (৳)',
                  color: '#075E45',
                  points: monthlyChart.map((m) => ({ label: m.label, value: m.profit })),
                },
              ]}
            />
          </div>

          {/* Chart 3: Weight Growth Curve */}
          <div
            className="rounded-2xl border p-4 space-y-3"
            style={{
              backgroundColor: 'var(--m3-surface)',
              borderColor: 'var(--m3-outline)',
            }}
          >
            <h3 className="text-sm font-semibold">
              {bn ? '৩. পশুর ওজন বৃদ্ধির গ্রাফ' : '3. Animal Weight Growth Curve'}
            </h3>
            <SimpleLineChart series={weightCurveSeries} unit="kg" />
          </div>

          {/* Chart 4: Daily Feed Usage */}
          <div
            className="rounded-2xl border p-4 space-y-3"
            style={{
              backgroundColor: 'var(--m3-surface)',
              borderColor: 'var(--m3-outline)',
            }}
          >
            <h3 className="text-sm font-semibold">
              {bn ? '৪. দৈনিক খাদ্য ব্যবহার (কেজি ও খরচ)' : '4. Daily Feed Usage'}
            </h3>
            <DualBarChart
              data={feedChartData}
              primaryLabel={bn ? 'খাদ্য (কেজি)' : 'Feed (kg)'}
              secondaryLabel={bn ? 'খরচ (৳)' : 'Cost (৳)'}
            />
          </div>

          {/* Chart 5: Milk Production Trend */}
          <div
            className="rounded-2xl border p-4 space-y-3"
            style={{
              backgroundColor: 'var(--m3-surface)',
              borderColor: 'var(--m3-outline)',
            }}
          >
            <h3 className="text-sm font-semibold">
              {bn ? '৫. দৈনিক দুধ উৎপাদন গ্রাফ' : '5. Milk Production Trend'}
            </h3>
            <SimpleLineChart series={milkTrendSeries} unit="L" />
          </div>

          {/* Chart 6: Egg Production Trend */}
          <div
            className="rounded-2xl border p-4 space-y-3"
            style={{
              backgroundColor: 'var(--m3-surface)',
              borderColor: 'var(--m3-outline)',
            }}
          >
            <h3 className="text-sm font-semibold">
              {bn ? '৬. দৈনিক ডিম উৎপাদন গ্রাফ' : '6. Egg Production Trend'}
            </h3>
            <SimpleLineChart series={eggTrendSeries} />
          </div>

          {/* Chart 7: Expense Category Breakdown */}
          <div
            className="lg:col-span-2 rounded-2xl border p-4 space-y-3"
            style={{
              backgroundColor: 'var(--m3-surface)',
              borderColor: 'var(--m3-outline)',
            }}
          >
            <h3 className="text-sm font-semibold">
              {bn ? '৭. খাতভিত্তিক খরচের বিভাজন (Donut)' : '7. Expense Category Breakdown'}
            </h3>
            <DonutChart
              segments={expenseSegments}
              totalLabel={bn ? 'মোট ব্যয়' : 'Total Expense'}
              formatValue={(v) => formatBDTLocalized(v, state.language)}
            />
          </div>
        </div>
      )}

      {/* Alerts & Tasks + Stock + Dairy/Eggs */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {w.alertsAndTasks && (
          <div
            className="rounded-2xl border p-4 space-y-3"
            style={{
              backgroundColor: 'var(--m3-surface)',
              borderColor: 'var(--m3-outline)',
            }}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold">
                {bn
                  ? `জরুরি সতর্কতা (${fmtInt(alerts.length)}) ও কাজ (${fmtInt(tasksToday.length)})`
                  : `Alerts (${alerts.length}) & Tasks (${tasksToday.length})`}
              </h3>
              <button
                type="button"
                onClick={() => onNavigate('notifications')}
                className="text-xs font-medium cursor-pointer"
                style={{ color: 'var(--m3-primary)' }}
              >
                {bn ? 'সব দেখুন' : 'View All'}
              </button>
            </div>
            {upcomingDeliveries[0] && (
              <div className="text-xs font-medium" style={{ color: 'var(--m3-warning)' }}>
                {bn ? 'আসন্ন প্রসব:' : 'Next Delivery:'} {upcomingDeliveries[0].damId} (
                {upcomingDeliveries[0].expectedDeliveryDate})
              </div>
            )}
            {alerts.length === 0 && tasksToday.length === 0 ? (
              <p
                className="text-xs"
                style={{ color: 'var(--m3-on-surface-variant)' }}
              >
                {bn
                  ? 'কোনো জরুরি সতর্কতা বা বকেয়া কাজ নেই।'
                  : 'No urgent alerts or overdue tasks.'}
              </p>
            ) : (
              <div className="space-y-1.5 max-h-48 overflow-y-auto">
                {alerts.slice(0, 5).map((a) => (
                  <div
                    key={a.key}
                    className="rounded-xl px-3 py-2 text-xs"
                    style={{
                      backgroundColor:
                        a.severity === 'urgent'
                          ? 'var(--m3-error-container)'
                          : 'var(--m3-primary-container)',
                      color:
                        a.severity === 'urgent'
                          ? 'var(--m3-error)'
                          : 'var(--m3-on-primary-container)',
                    }}
                  >
                    <div className="font-semibold">
                      {bn ? a.titleBn : a.titleEn}
                    </div>
                    <div>{bn ? a.detailBn : a.detailEn}</div>
                  </div>
                ))}
                {tasksToday.slice(0, 3).map((t) => (
                  <div
                    key={t.id}
                    className="rounded-xl border px-3 py-2 text-xs"
                    style={{ borderColor: 'var(--m3-outline)' }}
                  >
                    {t.title} ({t.dueDate})
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {w.stockSummary && (
          <div
            className="rounded-2xl border p-4 space-y-2 text-sm"
            style={{
              backgroundColor: 'var(--m3-surface)',
              borderColor: 'var(--m3-outline)',
            }}
          >
            <div className="flex items-center justify-between">
              <h3 className="font-semibold">
                {bn ? 'খাদ্য ও ওষুধের স্টক' : 'Feed & Medicine Stock'}
              </h3>
              <button
                type="button"
                onClick={() => onNavigate('inventory')}
                className="text-xs cursor-pointer"
                style={{ color: 'var(--m3-primary)' }}
              >
                {bn ? 'ইনভেন্টরি' : 'Inventory'}
              </button>
            </div>
            <div className="text-xs">
              {bn ? 'মোট খাদ্য স্টক:' : 'Total Feed Stock:'} {fmtDec(feedStockTotal)} kg
            </div>
            <div className="text-xs">
              {bn ? 'ওষুধ ও টিকা আইটেম:' : 'Medicine & Vaccine Items:'} {fmtInt(medStockCount)}
            </div>
            <div className="text-xs">
              {bn ? 'মোট স্টক মূল্য:' : 'Stock Asset Value:'}{' '}
              {formatBDTLocalized(financeSummary.inventoryAssetValue, state.language)}
            </div>
            <div className="text-xs pt-1" style={{ color: 'var(--m3-on-surface-variant)' }}>
              {bn ? 'মোট বিনিয়োগ:' : 'Total Investment:'}{' '}
              {formatBDTLocalized(financeSummary.totalInvestment, state.language)}
            </div>
          </div>
        )}

        {w.dairyAndEggs && (
          <div
            className="rounded-2xl border p-4 space-y-2 text-sm"
            style={{
              backgroundColor: 'var(--m3-surface)',
              borderColor: 'var(--m3-outline)',
            }}
          >
            <h3 className="font-semibold">
              {bn ? 'দুধ ও ডিম উৎপাদন' : 'Milk & Egg Production'}
            </h3>
            <div className="text-xs">
              {bn ? 'মোট দুধ:' : 'Total Milk:'} {fmtDec(dairySummary.totalLiters)} L |{' '}
              {bn ? 'আয়:' : 'Revenue:'} {formatBDTLocalized(dairySummary.totalRevenue, state.language)}
            </div>
            <div className="text-xs">
              {bn ? 'ভালো ডিম:' : 'Good Eggs:'} {fmtInt(eggSummary.totalGood)} |{' '}
              {bn ? 'স্টক:' : 'Stock:'} {fmtInt(eggSummary.currentStock)} |{' '}
              {bn ? 'আয়:' : 'Revenue:'} {formatBDTLocalized(eggSummary.totalRevenue, state.language)}
            </div>
          </div>
        )}
      </div>

      {/* Multi-Farm Comparison */}
      {w.multiFarmComparison && state.farms.length > 1 && (
        <div
          className="rounded-2xl border p-4 space-y-2 text-xs"
          style={{
            backgroundColor: 'var(--m3-surface)',
            borderColor: 'var(--m3-outline)',
          }}
        >
          <h3 className="text-sm font-semibold">
            {bn ? 'একাধিক খামারের তুলনামূলক রিপোর্ট' : 'Multi-Farm Combined Summary'}
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b" style={{ borderColor: 'var(--m3-outline)' }}>
                  <th className="py-1.5 pr-3">{bn ? 'খামার' : 'Farm'}</th>
                  <th className="py-1.5 pr-3">{bn ? 'পশু' : 'Animals'}</th>
                  <th className="py-1.5 pr-3">{bn ? 'আয়' : 'Income'}</th>
                  <th className="py-1.5 pr-3">{bn ? 'ব্যয়' : 'Expense'}</th>
                  <th className="py-1.5">{bn ? 'লাভ/ক্ষতি' : 'Net'}</th>
                </tr>
              </thead>
              <tbody>
                {state.farms.map((f) => {
                  const fAnimals = state.animals.filter(
                    (a) => a.farmId === f.id && a.status !== 'sold' && a.status !== 'deceased',
                  ).length;
                  const fFin = calcFinanceSummary(
                    state.finance.filter((tx) => tx.farmId === f.id),
                    state.animals.filter((a) => a.farmId === f.id),
                    state.inventory.filter((i) => i.farmId === f.id),
                  );
                  return (
                    <tr
                      key={f.id}
                      className="border-b"
                      style={{ borderColor: 'var(--m3-outline)' }}
                    >
                      <td className="py-1.5 pr-3 font-medium">{f.name}</td>
                      <td className="py-1.5 pr-3">{fAnimals}</td>
                      <td className="py-1.5 pr-3">{formatBDT(fFin.totalIncome)}</td>
                      <td className="py-1.5 pr-3">{formatBDT(fFin.totalExpense)}</td>
                      <td className="py-1.5 font-semibold">
                        {formatBDT(fFin.netProfit)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
