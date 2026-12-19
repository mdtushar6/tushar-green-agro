import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bell,
  Bot,
  Building2,
  ChevronDown,
  Fingerprint,
  Home,
  Lock,
  Menu,
  PawPrint,
  Plus,
  Search,
  ShieldAlert,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import {
  TgaBrandLogo,
  TgaCheckmarkBadge,
  TgaDashboardSkeleton,
  TgaSplashScreen,
} from './components/TgaBrandSystem';
import { addDays, nowDhakaIso, todayDhaka } from './data/farmCalculators';
import {
  consumeProtectedToken,
  getSecurityStatusSnapshot,
  hasMasterPin,
  verifyBiometricAppUnlock,
  verifyMasterPin,
  type ProtectedMutationKind,
  type ProtectedMutationToken,
} from './data/farmSecurity';
import {
  appendAuditLog,
  applyVaccinationWithInventoryAndFinance,
  computeDeleteImpactSummary,
  createIndependentFarmCopy,
  createInitialSnapshot,
  createOffspringProfilesFromBreeding,
  flushScheduledFarmSave,
  generateFarmAlerts,
  generateNextAnimalIdentity,
  loadFarmState,
  makeId,
  moveCollectionItemToTrash,
  normalizeLoadedSnapshot,
  runMidnightRollover,
  saveFarmState,
  scheduleSaveFarmState,
  upsertLinkedFinanceTx,
} from './data/farmStore';
import { loadSnapshotFromIndexedDb } from './data/indexedDbStore';
import {
  NAV_ITEMS,
  type AnimalDocument,
  type AnimalMedia,
  type AnimalRecord,
  type AnimalStatus,
  type AppLanguage,
  type AuctionListing,
  type BiosecurityLog,
  type BreedingRecord,
  type BudgetItem,
  type CustomReminder,
  type CustomerProfile,
  type DairyLog,
  type DewormingRecord,
  type EggLog,
  type EmergencyContact,
  type EmergencyIncident,
  type EquipmentAsset,
  type EvacuationChecklistItem,
  type FarmDataCollections,
  type FarmProfile,
  type FarmStateSnapshot,
  type FarmTask,
  type FarmTemplate,
  type FeedFormula,
  type FeedLog,
  type FeedMixLog,
  type FeedRecipeVersion,
  type FinanceTx,
  type FodderOperation,
  type FodderPlot,
  type HealthRecord,
  type IncubatorBatch,
  type InventoryItem,
  type ManureRecord,
  type MarketPriceRecord,
  type NavSection,
  type PenRecord,
  type PenTransferLog,
  type PoultryBatch,
  type PoultryDailyLog,
  type QuarantineCase,
  type ReminderInboxEntry,
  type SaleRecord,
  type SecurityConfig,
  type ShedRecord,
  type SilageBatch,
  type SpeciesDefinition,
  type ThemeMode,
  type VaccinationRecord,
  type VaccineLotRecord,
  type WaterLog,
  type WaterTankConfig,
  type WeightRecord,
  type WorkerAttendance,
  type WorkerProfile,
} from './data/farmTypes';
import {
  SecurityPinModal,
  type DeleteImpactPreview,
} from './components/SecurityPinModal';
import { type AnimalProfileCallbacks } from './components/AnimalProfileModal';
import { QuickAddSheet, UnitConvertersModal } from './components/QuickAddSheet';
import { SetupWizardModal } from './components/SetupWizardModal';
import { OfflineIndicator, PWAInstallButton } from './components/PwaControls';
import { DashboardView } from './views/DashboardView';

const loadAnimalsView = () => import('./views/AnimalsView').then((m) => ({ default: m.AnimalsView }));
const loadPoultryView = () => import('./views/PoultryView').then((m) => ({ default: m.PoultryView }));
const loadHealthView = () => import('./views/HealthView').then((m) => ({ default: m.HealthView }));
const loadBreedingView = () => import('./views/BreedingView').then((m) => ({ default: m.BreedingView }));
const loadGrowthView = () => import('./views/GrowthView').then((m) => ({ default: m.GrowthView }));
const loadFeedView = () => import('./views/FeedView').then((m) => ({ default: m.FeedView }));
const loadFodderView = () => import('./views/FodderView').then((m) => ({ default: m.FodderView }));
const loadFinanceView = () => import('./views/FinanceView').then((m) => ({ default: m.FinanceView }));
const loadSalesMarketView = () => import('./views/SalesMarketView').then((m) => ({ default: m.SalesMarketView }));
const loadInventoryView = () => import('./views/InventoryView').then((m) => ({ default: m.InventoryView }));
const loadWorkersTasksView = () => import('./views/WorkersTasksView').then((m) => ({ default: m.WorkersTasksView }));
const loadDairyView = () => import('./views/DairyView').then((m) => ({ default: m.DairyView }));
const loadEggHatcheryView = () => import('./views/EggHatcheryView').then((m) => ({ default: m.EggHatcheryView }));
const loadAiAdvisorView = () => import('./views/AiAdvisorView').then((m) => ({ default: m.AiAdvisorView }));
const loadExpansionSimulatorView = () => import('./views/ExpansionSimulatorView').then((m) => ({ default: m.ExpansionSimulatorView }));
const loadReportsView = () => import('./views/ReportsView').then((m) => ({ default: m.ReportsView }));
const loadNotificationsView = () => import('./views/NotificationsView').then((m) => ({ default: m.NotificationsView }));
const loadFarmOperationsView = () => import('./views/FarmOperationsView').then((m) => ({ default: m.FarmOperationsView }));
const loadAutomationCenterView = () => import('./views/AutomationCenterView').then((m) => ({ default: m.AutomationCenterView }));
const loadShareCollaborationView = () => import('./views/ShareCollaborationView').then((m) => ({ default: m.ShareCollaborationView }));
const loadSecurityBackupView = () => import('./views/SecurityBackupView').then((m) => ({ default: m.SecurityBackupView }));
const loadSettingsView = () => import('./views/SettingsView').then((m) => ({ default: m.SettingsView }));

const AnimalsView = lazy(loadAnimalsView);
const PoultryView = lazy(loadPoultryView);
const HealthView = lazy(loadHealthView);
const BreedingView = lazy(loadBreedingView);
const GrowthView = lazy(loadGrowthView);
const FeedView = lazy(loadFeedView);
const FodderView = lazy(loadFodderView);
const FinanceView = lazy(loadFinanceView);
const SalesMarketView = lazy(loadSalesMarketView);
const InventoryView = lazy(loadInventoryView);
const WorkersTasksView = lazy(loadWorkersTasksView);
const DairyView = lazy(loadDairyView);
const EggHatcheryView = lazy(loadEggHatcheryView);
const AiAdvisorView = lazy(loadAiAdvisorView);
const ExpansionSimulatorView = lazy(loadExpansionSimulatorView);
const ReportsView = lazy(loadReportsView);
const NotificationsView = lazy(loadNotificationsView);
const FarmOperationsView = lazy(loadFarmOperationsView);
const AutomationCenterView = lazy(loadAutomationCenterView);
const ShareCollaborationView = lazy(loadShareCollaborationView);
const SecurityBackupView = lazy(loadSecurityBackupView);
const SettingsView = lazy(loadSettingsView);

function MobileViewSkeleton() {
  return <TgaDashboardSkeleton />;
}

function summarizeAnimalDiff(prevA: AnimalRecord | undefined, nextA: AnimalRecord): {
  oldValue: string;
  newValue: string;
} {
  if (!prevA) return { oldValue: '', newValue: `${nextA.name} (${nextA.id})` };
  const diffsOld: string[] = [];
  const diffsNew: string[] = [];
  const pairs: Array<[string, string, string]> = [
    ['নাম', prevA.name, nextA.name],
    ['জাত', prevA.breed, nextA.breed],
    ['প্রজাতি', prevA.speciesId, nextA.speciesId],
    ['অবস্থা', prevA.status, nextA.status],
    ['ওজন', `${prevA.currentWeightKg}kg`, `${nextA.currentWeightKg}kg`],
    ['মূল্য', `৳${prevA.estimatedMarketValue}`, `৳${nextA.estimatedMarketValue}`],
    ['অবস্থান', prevA.location, nextA.location],
    ['মালিক', prevA.owner, nextA.owner],
    ['নোট', prevA.notes, nextA.notes],
  ];
  for (const [label, o, n] of pairs) {
    if (o !== n) {
      diffsOld.push(`${label}:${o || '-'}`);
      diffsNew.push(`${label}:${n || '-'}`);
    }
  }
  return {
    oldValue: diffsOld.join(' | ') || `${prevA.name} (${prevA.status})`,
    newValue: diffsNew.join(' | ') || `${nextA.name} (${nextA.status})`,
  };
}

export default function App() {
  const [state, setState] = useState<FarmStateSnapshot>(() =>
    runMidnightRollover(loadFarmState(), todayDhaka()),
  );
  const skipAutoWizard = useMemo(
    () => new URLSearchParams(window.location.search).get('autostart') === '1',
    [],
  );
  const [showSplash, setShowSplash] = useState(
    () => new URLSearchParams(window.location.search).get('autostart') !== '1',
  );
  const [nav, setNav] = useState<NavSection>(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('animal')) return 'animals';
    return params.get('share') ? 'sharing' : 'dashboard';
  });
  const [initialOpenAnimalId, setInitialOpenAnimalId] = useState<string | null>(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('animal');
  });
  const [initialAnimalAction, setInitialAnimalAction] = useState<'create' | 'scan' | null>(null);
  const [initialStatusFilter, setInitialStatusFilter] = useState<string>('all');
  const [healthSubTab, setHealthSubTab] = useState<
    'treatment' | 'vaccine' | 'deworm' | 'biosecurity' | 'passport' | null
  >(null);
  const [breedingSubAction, setBreedingSubAction] = useState<string | null>(null);
  const [financeKindFilter, setFinanceKindFilter] = useState<
    'all' | 'income' | 'expense' | null
  >(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [calculatorsOpen, setCalculatorsOpen] = useState(false);
  const [forceWizardOpen, setForceWizardOpen] = useState(false);
  const [selectedSpeciesFilter, setSelectedSpeciesFilter] = useState<string>('all');
  const [globalQuery, setGlobalQuery] = useState('');
  const [isOnline, setIsOnline] = useState(() => navigator.onLine);
  const [toast, setToast] = useState('');

  // App Lock state (uses PBKDF2 isolated vault + optional WebAuthn biometrics)
  const [unlocked, setUnlocked] = useState(
    () => !state.security.appLockEnabled || !hasMasterPin(),
  );
  const [lockPin, setLockPin] = useState('');
  const [lockErr, setLockErr] = useState('');
  const [lockRemainingSec, setLockRemainingSec] = useState(
    () => getSecurityStatusSnapshot().remainingLockSeconds,
  );

  // Centralized Mandatory PIN Security Gate (Create / Verify / Recover / Delete Impact)
  const [secModal, setSecModal] = useState<{
    open: boolean;
    initialMode: 'create' | 'verify' | 'recover';
    actionKind: ProtectedMutationKind;
    actionScope: string;
    actionSummary: string;
    deleteImpact?: DeleteImpactPreview;
    execute: ((token: ProtectedMutationToken) => void) | null;
  }>({
    open: false,
    initialMode: 'verify',
    actionKind: 'edit',
    actionScope: '',
    actionSummary: '',
    execute: null,
  });

  const lastActivityRef = useRef<number>(Date.now());
  const bn = state.language === 'bn';
  const activeFarm = state.farms.find((f) => f.id === state.activeFarmId);

  const mountedPersistRef = useRef(false);
  const persist = useCallback(
    (updater: (prev: FarmStateSnapshot) => FarmStateSnapshot) => {
      setState((prev) => updater(prev));
    },
    [],
  );

  // Debounced non-blocking persistence (localStorage + IndexedDB)
  useEffect(() => {
    if (!mountedPersistRef.current) {
      mountedPersistRef.current = true;
      return;
    }
    scheduleSaveFarmState(state);
  }, [state]);

  // Recover from IndexedDB if localStorage was cleared & run Dhaka midnight rollover
  useEffect(() => {
    let active = true;
    void loadSnapshotFromIndexedDb().then((idbSnap) => {
      if (!active || !idbSnap?.payload) return;
      const idbPayload = idbSnap.payload;
      setState((curr) => {
        if (
          curr.animals.length === 0 &&
          curr.finance.length === 0 &&
          (idbPayload.animals?.length || 0) + (idbPayload.finance?.length || 0) > 0
        ) {
          const normalized = runMidnightRollover(normalizeLoadedSnapshot(idbPayload), todayDhaka());
          saveFarmState(normalized);
          return normalized;
        }
        return curr;
      });
    });
    const handleFlush = () => flushScheduledFarmSave();
    const checkMidnight = () => {
      const today = todayDhaka();
      setState((curr) =>
        curr.lastRolloverDate !== today ? runMidnightRollover(curr, today) : curr,
      );
    };
    const rolloverTimer = setInterval(checkMidnight, 60_000);
    window.addEventListener('focus', checkMidnight);
    window.addEventListener('beforeunload', handleFlush);
    document.addEventListener('visibilitychange', handleFlush);
    return () => {
      active = false;
      clearInterval(rolloverTimer);
      window.removeEventListener('focus', checkMidnight);
      window.removeEventListener('beforeunload', handleFlush);
      document.removeEventListener('visibilitychange', handleFlush);
    };
  }, []);

  // Sync user font scale preference cleanly to root CSS variable
  useEffect(() => {
    const px =
      state.fontScale === 'sm' ? '13.5px' : state.fontScale === 'lg' ? '16.5px' : '15px';
    document.documentElement.style.setProperty('--taf-font-size', px);
  }, [state.fontScale]);

  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const showToast = useCallback((text: string) => {
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
    }
    setToast(text);
    toastTimerRef.current = setTimeout(() => {
      setToast('');
      toastTimerRef.current = null;
    }, 3500);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  // Idle Chunk Preloading during Splash Screen
  useEffect(() => {
    const preload = () => {
      void loadAnimalsView();
      void loadAiAdvisorView();
      void loadSettingsView();
      void loadFinanceView();
      void loadHealthView();
    };
    const w = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    let idleHandle: number | undefined;
    let fallbackTimer: ReturnType<typeof setTimeout> | undefined;
    if (typeof w.requestIdleCallback === 'function') {
      idleHandle = w.requestIdleCallback(preload, { timeout: 1200 });
    } else {
      fallbackTimer = setTimeout(preload, 500);
    }
    return () => {
      if (idleHandle !== undefined && typeof w.cancelIdleCallback === 'function') {
        w.cancelIdleCallback(idleHandle);
      }
      if (fallbackTimer !== undefined) {
        clearTimeout(fallbackTimer);
      }
    };
  }, []);

  // Theme application (Light / Dark / System)
  useEffect(() => {
    const root = document.documentElement;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const apply = () => {
      const dark =
        state.theme === 'dark' || (state.theme === 'system' && mq.matches);
      root.classList.toggle('dark', dark);
    };
    apply();
    mq.addEventListener('change', apply);
    return () => mq.removeEventListener('change', apply);
  }, [state.theme]);

  // Online / Offline detector
  useEffect(() => {
    const on = () => setIsOnline(true);
    const off = () => setIsOnline(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
    };
  }, []);

  // App Lock live lockout countdown tick
  useEffect(() => {
    if (unlocked || lockRemainingSec <= 0) return;
    const t = setInterval(() => {
      setLockRemainingSec(getSecurityStatusSnapshot().remainingLockSeconds);
    }, 1000);
    return () => clearInterval(t);
  }, [unlocked, lockRemainingSec]);

  // Auto-Lock Inactivity Timer
  useEffect(() => {
    const bump = () => {
      lastActivityRef.current = Date.now();
    };
    window.addEventListener('pointerdown', bump);
    window.addEventListener('keydown', bump);
    const interval = setInterval(() => {
      const mins = state.security.autoLockMinutes;
      if (
        mins > 0 &&
        state.security.appLockEnabled &&
        hasMasterPin() &&
        unlocked &&
        Date.now() - lastActivityRef.current > mins * 60_000
      ) {
        setUnlocked(false);
      }
    }, 15_000);
    return () => {
      window.removeEventListener('pointerdown', bump);
      window.removeEventListener('keydown', bump);
      clearInterval(interval);
    };
  }, [
    state.security.autoLockMinutes,
    state.security.appLockEnabled,
    unlocked,
  ]);

  // Protected persist helper requiring valid single-use PIN authorization token
  const persistProtected = useCallback(
    (
      token: ProtectedMutationToken,
      expectedKind: ProtectedMutationKind,
      updater: (prev: FarmStateSnapshot) => FarmStateSnapshot,
    ) => {
      consumeProtectedToken(token, expectedKind);
      persist(updater);
    },
    [persist],
  );

  // Centralized Mandatory PIN Security Gate (No bypass possible)
  const requestProtectedAction = useCallback(
    (params: {
      kind: ProtectedMutationKind;
      scope: string;
      summary: string;
      requiresAdmin?: boolean;
      deleteImpact?: DeleteImpactPreview;
      execute: (token: ProtectedMutationToken) => void;
    }) => {
      if (
        (params.kind === 'delete' || params.requiresAdmin) &&
        state.security.activeRole === 'worker'
      ) {
        showToast(
          bn
            ? 'Worker ভূমিকায় ডিলিট বা অ্যাডমিন পরিবর্তনের অনুমতি নেই।'
            : 'Workers do not have delete or admin privileges.',
        );
        return;
      }
      if (params.requiresAdmin && state.security.activeRole !== 'admin') {
        showToast(
          bn
            ? 'এই কাজের জন্য Admin ভূমিকা প্রয়োজন।'
            : 'Admin role is required for this action.',
        );
        return;
      }
      setSecModal({
        open: true,
        initialMode: hasMasterPin() ? 'verify' : 'create',
        actionKind: params.kind,
        actionScope: params.scope,
        actionSummary: params.summary,
        deleteImpact: params.deleteImpact,
        execute: params.execute,
      });
    },
    [bn, showToast, state.security.activeRole],
  );

  const activeAlerts = useMemo(
    () => generateFarmAlerts(state, state.activeFarmId),
    [state],
  );

  // Sync top notifications to history cleanly when count changes
  useEffect(() => {
    if (activeAlerts.length === 0) return;
    setState((prev) => {
      const existingIds = new Set(prev.notificationHistory.map((n) => n.id));
      const fresh = activeAlerts
        .filter((a) => !existingIds.has(`${a.key}-${a.dueDate}`))
        .slice(0, 5)
        .map((a) => ({
          id: `${a.key}-${a.dueDate}`,
          farmId: prev.activeFarmId,
          title: prev.language === 'bn' ? a.titleBn : a.titleEn,
          detail: prev.language === 'bn' ? a.detailBn : a.detailEn,
          severity: a.severity,
          dueDate: a.dueDate,
          timestamp: nowDhakaIso(),
          read: false,
        }));
      if (fresh.length === 0) return prev;
      const next = {
        ...prev,
        notificationHistory: [...fresh, ...prev.notificationHistory].slice(0, 80),
      };
      saveFarmState(next);
      return next;
    });
  }, [activeAlerts]);

  // Global daily Asia/Dhaka notification attempt (by 12:00 PM / once per day across any tab)
  useEffect(() => {
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    if (Notification.permission !== 'granted' || activeAlerts.length === 0) return;
    const today = todayDhaka();
    const timePart = nowDhakaIso().slice(11, 16);
    if (timePart < '09:00') return;
    try {
      const notifKey = 'taf_web_notif_last_date_v1';
      if (localStorage.getItem(notifKey) === today) return;
      const top = activeAlerts[0];
      new Notification(`${activeFarm?.name || 'Tushar Green Agro'} · ${bn ? top.titleBn : top.titleEn}`, {
        body: bn ? top.detailBn : top.detailEn,
      });
      localStorage.setItem(notifKey, today);
    } catch {
      // Ignore in restricted environments
    }
  }, [activeAlerts, activeFarm?.name, bn]);

  // Keyboard Escape dismisses open overlays; browser Back navigates to dashboard cleanly
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (calculatorsOpen) setCalculatorsOpen(false);
      else if (quickAddOpen) setQuickAddOpen(false);
      else if (searchOpen) setSearchOpen(false);
      else if (drawerOpen) setDrawerOpen(false);
      else if (forceWizardOpen) setForceWizardOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [calculatorsOpen, quickAddOpen, searchOpen, drawerOpen, forceWizardOpen]);

  useEffect(() => {
    if (nav !== 'dashboard') {
      try {
        const curState = window.history.state as { section?: string } | null;
        if (!curState || curState.section !== nav) {
          window.history.pushState({ section: nav }, '');
        }
      } catch {
        // Ignore history push failures in restricted frames
      }
    }
  }, [nav]);

  useEffect(() => {
    const onPopState = () => {
      if (calculatorsOpen) setCalculatorsOpen(false);
      else if (quickAddOpen) setQuickAddOpen(false);
      else if (searchOpen) setSearchOpen(false);
      else if (drawerOpen) setDrawerOpen(false);
      else if (nav !== 'dashboard') setNav('dashboard');
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [calculatorsOpen, quickAddOpen, searchOpen, drawerOpen, nav]);

  // Global Search Results
  const searchResults = useMemo(() => {
    const q = globalQuery.trim().toLowerCase();
    if (!q) return [];
    const farmId = state.activeFarmId;
    const rows: Array<{ section: NavSection; title: string; subtitle: string; animalId?: string }> = [];

    for (const a of state.animals.filter((x) => x.farmId === farmId)) {
      if (
        a.id.toLowerCase().includes(q) ||
        a.name.toLowerCase().includes(q) ||
        a.breed.toLowerCase().includes(q)
      ) {
        rows.push({
          section: 'animals',
          title: `${a.name} (${a.id})`,
          subtitle: `${a.breed} • ${a.status}`,
          animalId: a.id,
        });
      }
    }
    for (const b of state.poultryBatches.filter((x) => x.farmId === farmId)) {
      if (
        b.batchCode.toLowerCase().includes(q) ||
        b.breed.toLowerCase().includes(q)
      ) {
        rows.push({
          section: 'poultry',
          title: `${b.batchCode} (${b.birdType})`,
          subtitle: `${b.breed} • ${b.initialCount}`,
        });
      }
    }
    for (const inv of state.inventory.filter((x) => x.farmId === farmId)) {
      if (
        inv.name.toLowerCase().includes(q) ||
        inv.barcode.toLowerCase().includes(q)
      ) {
        rows.push({
          section: 'inventory',
          title: `${inv.name} (${inv.barcode})`,
          subtitle: `${inv.quantity} ${inv.unit}`,
        });
      }
    }
    for (const h of state.health.filter((x) => x.farmId === farmId)) {
      if (
        h.diseaseName.toLowerCase().includes(q) ||
        h.animalId.toLowerCase().includes(q)
      ) {
        rows.push({
          section: 'health',
          title: `${h.diseaseName} (${h.animalId})`,
          subtitle: h.startDate,
        });
      }
    }
    for (const w of state.workers.filter((x) => x.farmId === farmId)) {
      if (w.name.toLowerCase().includes(q) || w.phone.includes(q)) {
        rows.push({
          section: 'workers',
          title: w.name,
          subtitle: w.roleTitle,
        });
      }
    }
    return rows.slice(0, 20);
  }, [globalQuery, state]);

  // -------------------------------------------------------------------------
  // Render Splash (2-Second 4-Stage Leaf -> Brand Animation)
  // -------------------------------------------------------------------------
  if (showSplash) {
    return (
      <TgaSplashScreen
        language={state.language}
        onComplete={() => setShowSplash(false)}
      />
    );
  }

  // -------------------------------------------------------------------------
  // Render App Lock Screen (PBKDF2 Verified + Persistent Lockout + Biometric)
  // -------------------------------------------------------------------------
  if (!unlocked) {
    const vaultSnap = getSecurityStatusSnapshot();
    const isLockedOut = lockRemainingSec > 0;

    const verifyAppLock = async () => {
      if (isLockedOut) return;
      const res = await verifyMasterPin(lockPin.trim());
      if (res.ok) {
        setUnlocked(true);
        setLockPin('');
        setLockErr('');
        setLockRemainingSec(0);
        lastActivityRef.current = Date.now();
      } else if (res.locked) {
        setLockRemainingSec(res.remainingSeconds || 30);
        setLockErr(
          bn
            ? `অনেকবার ভুল PIN! ${res.remainingSeconds || 30} সেকেন্ড অপেক্ষা করুন।`
            : `Locked for ${res.remainingSeconds || 30}s after failed attempts.`,
        );
      } else {
        setLockErr(
          bn
            ? `ভুল PIN! (বাকি চেষ্টা: ${res.attemptsLeft ?? 0} বার)`
            : `Incorrect PIN! (${res.attemptsLeft ?? 0} attempts left)`,
        );
      }
    };

    const tryBiometric = async () => {
      const ok = await verifyBiometricAppUnlock();
      if (ok) {
        setUnlocked(true);
        setLockPin('');
        setLockErr('');
        lastActivityRef.current = Date.now();
      } else {
        setLockErr(bn ? 'ফিঙ্গারপ্রিন্ট যাচাই ব্যর্থ।' : 'Biometric unlock failed.');
      }
    };

    return (
      <div
        className="min-h-[100dvh] flex items-center justify-center p-4"
        style={{
          backgroundColor: 'var(--m3-background)',
          color: 'var(--m3-on-surface)',
        }}
      >
        <div
          className="w-full max-w-xs rounded-2xl border p-6 space-y-4 text-center shadow-lg"
          style={{
            backgroundColor: 'var(--m3-surface)',
            borderColor: 'var(--m3-outline)',
          }}
        >
          <div className="flex justify-center">
            <TgaBrandLogo size={52} />
          </div>
          <h2 className="text-lg font-bold">Tushar Green Agro</h2>
          <p className="text-xs" style={{ color: 'var(--m3-on-surface-variant)' }}>
            {bn ? 'খামার খুলতে Security PIN দিন' : 'Enter Security PIN to unlock'}
          </p>
          {isLockedOut && (
            <div
              className="rounded-xl p-2.5 text-xs font-semibold flex items-center justify-center gap-1.5 tga-error-nudge"
              style={{
                backgroundColor: 'var(--m3-error-container)',
                color: 'var(--m3-error)',
              }}
            >
              <ShieldAlert className="w-4 h-4" />
              {bn
                ? `সতর্কতা: ${lockRemainingSec} সেকেন্ড অপেক্ষা করুন`
                : `Wait ${lockRemainingSec}s`}
            </div>
          )}
          <input
            type="password"
            inputMode="numeric"
            maxLength={6}
            disabled={isLockedOut}
            value={lockPin}
            onChange={(e) => setLockPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
            onKeyDown={(e) => {
              if (e.key === 'Enter') void verifyAppLock();
            }}
            placeholder="••••••"
            className="w-full rounded-xl border px-3 py-2 text-sm text-center font-mono tracking-widest outline-none"
            style={{
              backgroundColor: 'var(--m3-background)',
              borderColor: 'var(--m3-outline)',
            }}
          />
          {lockErr && (
            <p className="text-xs tga-error-nudge" style={{ color: 'var(--m3-error)' }}>
              {lockErr}
            </p>
          )}
          <button
            type="button"
            disabled={isLockedOut}
            onClick={() => void verifyAppLock()}
            className="w-full py-2.5 rounded-xl text-sm font-semibold disabled:opacity-50 cursor-pointer"
            style={{
              backgroundColor: 'var(--m3-primary)',
              color: 'var(--m3-on-primary)',
            }}
          >
            {bn ? 'আনলক করুন' : 'Unlock'}
          </button>

          {vaultSnap.biometricEnabled && vaultSnap.biometricSupported && (
            <button
              type="button"
              onClick={() => void tryBiometric()}
              className="w-full py-2 rounded-xl border text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
              style={{ borderColor: 'var(--m3-outline)', color: 'var(--m3-primary)' }}
            >
              <Fingerprint className="w-4 h-4" />
              {bn ? 'ফিঙ্গারপ্রিন্ট / বায়োমেট্রিক আনলক' : 'Fingerprint Unlock'}
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div
      className="min-h-[100dvh] w-full max-w-full overflow-x-clip flex flex-col pb-[calc(5.25rem+env(safe-area-inset-bottom))] lg:pb-6"
      style={{
        backgroundColor: 'var(--m3-background)',
        color: 'var(--m3-on-surface)',
      }}
    >
      {/* Top App Bar */}
      <header
        className="sticky top-0 z-30 border-b px-3 sm:px-5 pb-2.5 pt-[max(0.625rem,env(safe-area-inset-top))]"
        style={{
          backgroundColor: 'var(--m3-surface)',
          borderColor: 'var(--m3-outline)',
        }}
      >
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open Navigation"
              className="p-2 rounded-xl border cursor-pointer lg:hidden"
              style={{ borderColor: 'var(--m3-outline)' }}
            >
              <Menu className="w-4 h-4" />
            </button>

            {activeFarm?.logoDataUrl ? (
              <img
                src={activeFarm.logoDataUrl}
                alt={activeFarm.name}
                className="w-8 h-8 rounded-lg object-cover shrink-0"
              />
            ) : (
              <TgaBrandLogo size={34} />
            )}

            <div className="min-w-0">
              <div className="font-bold text-sm sm:text-base truncate">
                {activeFarm?.name || 'Tushar Green Agro'}
              </div>
              <div
                className="text-[11px] truncate flex items-center gap-2"
                style={{ color: 'var(--m3-on-surface-variant)' }}
              >
                <span>{state.security.activeRole.toUpperCase()}</span>
                <span>•</span>
                <span className="inline-flex items-center gap-1">
                  {isOnline ? (
                    <Wifi className="w-3 h-3" />
                  ) : (
                    <WifiOff className="w-3 h-3" />
                  )}
                  {isOnline ? 'Online' : 'Offline Mode'}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2">
            {/* Quick Farm Switcher */}
            {state.farms.length > 1 && (
              <div className="relative hidden sm:flex items-center">
                <select
                  value={state.activeFarmId}
                  onChange={(e) =>
                    persist((prev) => ({
                      ...prev,
                      activeFarmId: e.target.value,
                    }))
                  }
                  className="rounded-xl border pl-2.5 pr-6 py-1.5 text-xs appearance-none cursor-pointer"
                  style={{
                    backgroundColor: 'var(--m3-background)',
                    borderColor: 'var(--m3-outline)',
                  }}
                >
                  {state.farms.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.name}
                    </option>
                  ))}
                </select>
                <ChevronDown className="w-3 h-3 -ml-5 pointer-events-none" />
              </div>
            )}

            {/* Global Search Button */}
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              aria-label="Search"
              className="p-2 rounded-xl border cursor-pointer"
              style={{ borderColor: 'var(--m3-outline)' }}
            >
              <Search className="w-4 h-4" />
            </button>

            {/* AI Shortcut */}
            <button
              type="button"
              onClick={() => setNav('ai_advisor')}
              aria-label="AI Advisor"
              title="AI Advisor"
              className="p-2 rounded-xl border cursor-pointer inline-flex"
              style={{ borderColor: 'var(--m3-outline)', color: 'var(--m3-primary)' }}
            >
              <Bot className="w-4 h-4" />
            </button>

            {/* Notifications Bell */}
            <button
              type="button"
              onClick={() => setNav('notifications')}
              aria-label="Notifications"
              className="relative p-2 rounded-xl border cursor-pointer"
              style={{ borderColor: 'var(--m3-outline)' }}
            >
              <Bell className="w-4 h-4" />
              {activeAlerts.length > 0 && (
                <span
                  className="absolute -top-1 -right-1 px-1.5 rounded-full text-[10px] font-bold"
                  style={{
                    backgroundColor: 'var(--m3-error)',
                    color: '#ffffff',
                  }}
                >
                  {activeAlerts.length}
                </span>
              )}
            </button>

            {/* Quick Lock Button */}
            {state.security.appLockEnabled && (
              <button
                type="button"
                onClick={() => setUnlocked(false)}
                aria-label="Lock App"
                className="p-2 rounded-xl border cursor-pointer"
                style={{ borderColor: 'var(--m3-outline)' }}
              >
                <Lock className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Toast Notification */}
      {toast && (
        <div
          className="fixed bottom-[calc(5.25rem+env(safe-area-inset-bottom))] left-3 right-3 sm:left-auto sm:bottom-auto sm:top-16 sm:right-4 z-50 sm:max-w-sm rounded-xl px-4 py-2.5 text-xs font-medium shadow-lg border flex items-center justify-center sm:justify-start gap-2 tga-slide-fade"
          style={{
            backgroundColor: 'var(--m3-surface)',
            color: 'var(--m3-on-surface)',
            borderColor: '#10B981',
          }}
        >
          {!toast.includes('ব্যর্থ') && !toast.includes('ভুল') && <TgaCheckmarkBadge size={18} />}
          <span>{toast}</span>
        </div>
      )}

      {/* Body with Persistent Desktop Sidebar + Main Content */}
      <div className="flex-1 w-full max-w-7xl mx-auto flex gap-4 px-3 sm:px-5 py-4">
        <aside className="hidden lg:block w-60 shrink-0">
          <nav
            aria-label="Desktop navigation"
            className="sticky top-20 rounded-2xl border p-2 space-y-0.5 max-h-[calc(100vh-6rem)] overflow-y-auto"
            style={{
              backgroundColor: 'var(--m3-surface)',
              borderColor: 'var(--m3-outline)',
            }}
          >
            {NAV_ITEMS.filter(
              (item) =>
                item.id === 'dashboard' ||
                item.id === 'settings' ||
                state.enabledModules?.[item.id] !== false,
            ).map((item) => {
              const active = nav === item.id;
              return (
                <button
                  key={`${item.id}-${item.bn}`}
                  type="button"
                  onClick={() => setNav(item.id)}
                  className="w-full text-left px-3 py-2 rounded-xl text-xs font-medium cursor-pointer transition-colors"
                  style={{
                    backgroundColor: active
                      ? 'var(--m3-primary-container)'
                      : 'transparent',
                    color: active
                      ? 'var(--m3-on-primary-container)'
                      : 'var(--m3-on-surface)',
                  }}
                >
                  {bn ? item.bn : item.en}
                </button>
              );
            })}
          </nav>
        </aside>

        <main className="flex-1 min-w-0">
          <Suspense fallback={<MobileViewSkeleton />}>
          <div key={nav} className="tga-slide-fade">
          {nav === 'dashboard' && (
            <DashboardView
              state={state}
              onUpdateWidgets={(widgets) =>
                persist((prev) => ({ ...prev, widgets }))
              }
              onSwitchFarm={(activeFarmId) =>
                persist((prev) => ({ ...prev, activeFarmId }))
              }
              onNavigate={setNav}
              onNavigateSick={() => {
                setInitialStatusFilter('sick');
                setSelectedSpeciesFilter('all');
                setNav('animals');
              }}
              onNavigateNewborns={() => {
                setInitialStatusFilter('newborn');
                setSelectedSpeciesFilter('all');
                setNav('animals');
              }}
              onOpenQuickAdd={() => setQuickAddOpen(true)}
              onOpenCalculators={() => setCalculatorsOpen(true)}
              onOpenAnimalProfile={(animalId) => {
                setInitialOpenAnimalId(animalId);
                setNav('animals');
              }}
              onOpenQrScanner={() => {
                setInitialAnimalAction('scan');
                setNav('animals');
              }}
              onOpenAddAnimal={() => {
                setInitialAnimalAction('create');
                setNav('animals');
              }}
              onOpenSpecies={(speciesId, category) => {
                if (category === 'poultry') {
                  setNav('poultry');
                } else {
                  setSelectedSpeciesFilter(speciesId);
                  setNav('animals');
                }
              }}
            />
          )}

          {nav === 'animals' && (
            <AnimalsView
              state={state}
              initialSpeciesFilter={selectedSpeciesFilter}
              initialStatusFilter={initialStatusFilter}
              onClearInitialStatusFilter={() => setInitialStatusFilter('all')}
              initialOpenAnimalId={initialOpenAnimalId}
              onClearInitialOpenAnimal={() => setInitialOpenAnimalId(null)}
              initialAction={initialAnimalAction}
              onClearInitialAction={() => setInitialAnimalAction(null)}
              onAddOrUpdateAnimal={(animal: AnimalRecord, isEdit: boolean) => {
                const applyAnimalSave = (
                  prev: FarmStateSnapshot,
                  pinVerified: boolean,
                ): FarmStateSnapshot => {
                  const existing = prev.animals.find((a) => a.id === animal.id);
                  const identity = existing
                    ? { id: existing.id, uuid: existing.uuid, code: '', seq: 0 }
                    : prev.animals.some((a) => a.id === animal.id)
                      ? generateNextAnimalIdentity(prev, animal.speciesId)
                      : {
                          id: animal.id,
                          uuid: animal.uuid || crypto.randomUUID(),
                          code: '',
                          seq: 0,
                        };
                  const parsedCounter = /^TAF-([A-Z]{2,})-(\d+)$/.exec(identity.id);
                  const nextCounters = { ...(prev.animalIdCounters || {}) };
                  if (parsedCounter) {
                    nextCounters[parsedCounter[1]] = Math.max(
                      nextCounters[parsedCounter[1]] || 0,
                      Number.parseInt(parsedCounter[2], 10) || 0,
                    );
                  }
                  const safeAnimal: AnimalRecord = existing
                    ? {
                        ...animal,
                        id: existing.id,
                        uuid: existing.uuid,
                        createdAt: existing.createdAt,
                      }
                    : { ...animal, id: identity.id, uuid: identity.uuid };

                  const animals = existing
                    ? prev.animals.map((a) => (a.id === safeAnimal.id ? safeAnimal : a))
                    : [...prev.animals, safeAnimal];
                  let finance = prev.finance;
                  if (safeAnimal.purchasePrice > 0) {
                    finance = upsertLinkedFinanceTx(finance, {
                      farmId: safeAnimal.farmId,
                      kind: 'expense',
                      category: 'পশু ক্রয়',
                      description: `${safeAnimal.name} (${safeAnimal.id})`,
                      amount: safeAnimal.purchasePrice,
                      paidAmount: safeAnimal.purchasePrice,
                      date: safeAnimal.purchaseDate || safeAnimal.createdAt || todayDhaka(),
                      party: safeAnimal.owner || '',
                      linkedAnimalId: safeAnimal.id,
                      status: 'paid',
                      sourceModule: 'animals',
                      sourceRecordId: safeAnimal.id,
                    });
                  }
                  if (safeAnimal.status === 'sold' && (safeAnimal.salePrice || 0) > 0) {
                    finance = upsertLinkedFinanceTx(finance, {
                      farmId: safeAnimal.farmId,
                      kind: 'income',
                      category: 'পশু বিক্রি',
                      description: `${safeAnimal.name} (${safeAnimal.id})`,
                      amount: safeAnimal.salePrice || 0,
                      paidAmount: safeAnimal.salePrice || 0,
                      date: safeAnimal.saleDate || todayDhaka(),
                      party: safeAnimal.buyerName || '',
                      linkedAnimalId: safeAnimal.id,
                      status: 'paid',
                      sourceModule: 'animal_sale',
                      sourceRecordId: safeAnimal.id,
                    });
                  }
                  const diff = summarizeAnimalDiff(existing, safeAnimal);
                  return {
                    ...prev,
                    animalIdCounters: nextCounters,
                    animals,
                    finance,
                    auditLogs: appendAuditLog(
                      prev,
                      isEdit ? 'update' : 'create',
                      'animals',
                      `${safeAnimal.name} (${safeAnimal.id})`,
                      {
                        animalId: safeAnimal.id,
                        animalName: safeAnimal.name,
                        oldValue: diff.oldValue,
                        newValue: diff.newValue,
                        pinVerified,
                      },
                    ),
                  };
                };

                if (isEdit) {
                  requestProtectedAction({
                    kind: 'edit',
                    scope: `animal.edit.${animal.id}`,
                    summary: bn
                      ? `পশুর প্রোফাইল পরিবর্তন: ${animal.name} (${animal.id})`
                      : `Update animal profile: ${animal.name} (${animal.id})`,
                    execute: (token) => {
                      persistProtected(token, 'edit', (prev) =>
                        applyAnimalSave(prev, true),
                      );
                      showToast(bn ? 'পশুর তথ্য আপডেট হয়েছে ✓' : 'Animal profile updated ✓');
                    },
                  });
                } else {
                  persist((prev) => applyAnimalSave(prev, false));
                  showToast(
                    `${bn ? 'নতুন পশুর প্রোফাইল তৈরি' : 'New animal created'}: ${animal.id}`,
                  );
                }
              }}
              onBatchAddAnimals={(newList: AnimalRecord[]) => {
                persist((prev) => {
                  const nextCounters = { ...(prev.animalIdCounters || {}) };
                  const reserved: Record<string, number> = { ...nextCounters };
                  const seenIds = new Set(prev.animals.map((a) => a.id));
                  const normalizedList = newList.map((animal) => {
                    let finalId = animal.id;
                    let finalUuid = animal.uuid || crypto.randomUUID();
                    if (!finalId || seenIds.has(finalId)) {
                      const identity = generateNextAnimalIdentity(
                        prev,
                        animal.speciesId,
                        reserved,
                      );
                      finalId = identity.id;
                      finalUuid = identity.uuid;
                    }
                    seenIds.add(finalId);
                    const m = /^TAF-([A-Z]{2,})-(\d+)$/.exec(finalId);
                    if (m) {
                      nextCounters[m[1]] = Math.max(
                        nextCounters[m[1]] || 0,
                        Number.parseInt(m[2], 10) || 0,
                      );
                    }
                    return { ...animal, id: finalId, uuid: finalUuid };
                  });

                  let finance = prev.finance;
                  for (const animal of normalizedList) {
                    if (animal.purchasePrice > 0) {
                      finance = upsertLinkedFinanceTx(finance, {
                        farmId: animal.farmId,
                        kind: 'expense',
                        category: 'পশু ক্রয়',
                        description: `${animal.name} (${animal.id})`,
                        amount: animal.purchasePrice,
                        paidAmount: animal.purchasePrice,
                        date: animal.purchaseDate || todayDhaka(),
                        party: '',
                        linkedAnimalId: animal.id,
                        status: 'paid',
                        sourceModule: 'animals',
                        sourceRecordId: animal.id,
                      });
                    }
                  }
                  return {
                    ...prev,
                    animalIdCounters: nextCounters,
                    animals: [...prev.animals, ...normalizedList],
                    finance,
                    auditLogs: appendAuditLog(
                      prev,
                      'create',
                      'animals_batch',
                      `Added ${normalizedList.length} animals`,
                    ),
                  };
                });
              }}
              onBatchUpdateStatus={(
                ids: string[],
                status: AnimalStatus,
                location?: string,
              ) => {
                requestProtectedAction({
                  kind: 'bulk',
                  scope: 'animals.batch_update',
                  summary: bn
                    ? `${ids.length}টি পশুর অবস্থান/অবস্থা পরিবর্তন (${status})`
                    : `Bulk update ${ids.length} animals -> ${status}`,
                  execute: (token) => {
                    persistProtected(token, 'bulk', (prev) => ({
                      ...prev,
                      animals: prev.animals.map((a) =>
                        ids.includes(a.id)
                          ? {
                              ...a,
                              status,
                              location: location ? location : a.location,
                            }
                          : a,
                      ),
                      auditLogs: appendAuditLog(
                        prev,
                        'update',
                        'animals_batch',
                        `Updated ${ids.length} animals -> ${status}`,
                        {
                          oldValue: `${ids.length} records`,
                          newValue: `${status}${location ? ` @ ${location}` : ''}`,
                          pinVerified: true,
                        },
                      ),
                    }));
                    showToast(
                      bn
                        ? `${ids.length}টি পশুর তথ্য আপডেট সম্পন্ন হয়েছে`
                        : `Updated ${ids.length} animals`,
                    );
                  },
                });
              }}
              onDeleteAnimal={(animal: AnimalRecord) => {
                requestProtectedAction({
                  kind: 'delete',
                  scope: `animal.delete.${animal.id}`,
                  summary: bn
                    ? `${animal.name} (${animal.id}) ডিলিট করে Recycle Bin-এ সরান`
                    : `Delete ${animal.name} (${animal.id}) to Recycle Bin`,
                  deleteImpact: {
                    title: `${animal.name} (${animal.id})`,
                    linkedCounts: computeDeleteImpactSummary(
                      state,
                      'animals',
                      animal.id,
                    ),
                  },
                  execute: (token) => {
                    persistProtected(token, 'delete', (prev) =>
                      moveCollectionItemToTrash(
                        prev,
                        'animals',
                        animal.id,
                        `${animal.name} (${animal.id})`,
                        {
                          animalId: animal.id,
                          animalName: animal.name,
                          oldValue: `${animal.name} (${animal.status})`,
                          pinVerified: true,
                        },
                      ),
                    );
                    showToast(
                      bn
                        ? `${animal.name} Recycle Bin-এ সরানো হয়েছে`
                        : `${animal.name} moved to Recycle Bin`,
                    );
                  },
                });
              }}
              onAddSpecies={(sp: SpeciesDefinition) => {
                persist((prev) => ({
                  ...prev,
                  speciesCatalog: [...prev.speciesCatalog, sp],
                  auditLogs: appendAuditLog(
                    prev,
                    'create',
                    'species',
                    `${sp.nameBn} (${sp.nameEn})`,
                  ),
                }));
              }}
              profileCallbacks={
                ({
                  onEditAnimalRequest: () => {},
                  onShareAnimal: () => {},
                  onTransferAnimal: (animalId, toFarmId, note) => {
                    requestProtectedAction({
                      kind: 'edit',
                      scope: `animal.transfer.${animalId}`,
                      summary: bn
                        ? `${animalId} অন্য খামারে স্থানান্তর (স্থায়ী ID ও QR অপরিবর্তিত থাকবে)`
                        : `Transfer animal ${animalId} to another farm (keeps ID & QR)`,
                      execute: (token) => {
                        persistProtected(token, 'edit', (prev) => {
                          const fromName =
                            prev.farms.find((f) => f.id === prev.activeFarmId)?.name ||
                            prev.activeFarmId;
                          const toName =
                            prev.farms.find((f) => f.id === toFarmId)?.name || toFarmId;
                          const targetAnimal = prev.animals.find((a) => a.id === animalId);
                          return {
                            ...prev,
                            animals: prev.animals.map((a) =>
                              a.id === animalId
                                ? {
                                    ...a,
                                    farmId: toFarmId,
                                    transferHistory: [
                                      ...a.transferHistory,
                                      {
                                        date: todayDhaka(),
                                        from: fromName,
                                        to: toName,
                                        note,
                                      },
                                    ],
                                  }
                                : a,
                            ),
                            auditLogs: appendAuditLog(
                              prev,
                              'transfer',
                              'animals',
                              `Transferred ${animalId}: ${fromName} -> ${toName}`,
                              {
                                animalId,
                                animalName: targetAnimal?.name,
                                oldValue: fromName,
                                newValue: toName,
                                pinVerified: true,
                              },
                            ),
                          };
                        });
                      },
                    });
                  },
                  onSaveHealth: (rec: HealthRecord, isEdit: boolean) => {
                    const saveHealthState = (
                      prev: FarmStateSnapshot,
                      pinVerified: boolean,
                    ): FarmStateSnapshot => {
                      const prevRec = prev.health.find((h) => h.id === rec.id);
                      const health = isEdit
                        ? prev.health.map((h) => (h.id === rec.id ? rec : h))
                        : [...prev.health, rec];
                      let animals = prev.animals;
                      if (rec.animalId) {
                        animals = animals.map((a) => {
                          if (a.id !== rec.animalId || a.status === 'sold' || a.status === 'deceased') {
                            return a;
                          }
                          if (rec.recoveryDate) return { ...a, status: 'active' };
                          if (rec.quarantine) return { ...a, status: 'quarantine' };
                          return { ...a, status: 'sick' };
                        });
                      }
                      const totalHealthCost =
                        rec.cost || (rec.medicineCost || 0) + (rec.treatmentCost || 0);
                      const finance =
                        totalHealthCost > 0
                          ? upsertLinkedFinanceTx(prev.finance, {
                              farmId: rec.farmId,
                              kind: 'expense',
                              category: 'ওষুধ ও চিকিৎসা',
                              description: `${rec.diseaseName} (${rec.animalId})`,
                              amount: totalHealthCost,
                              paidAmount: totalHealthCost,
                              date: rec.startDate,
                              party: rec.vetName,
                              linkedAnimalId: rec.animalId,
                              status: 'paid',
                              sourceModule: 'health',
                              sourceRecordId: rec.id,
                            })
                          : prev.finance;
                      return {
                        ...prev,
                        health,
                        animals,
                        finance,
                        auditLogs: appendAuditLog(
                          prev,
                          isEdit ? 'update' : 'create',
                          'health',
                          `${rec.diseaseName} (${rec.animalId})`,
                          {
                            animalId: rec.animalId,
                            oldValue: prevRec
                              ? `${prevRec.diseaseName} / ${prevRec.medicineName} (৳${prevRec.cost})`
                              : undefined,
                            newValue: `${rec.diseaseName} / ${rec.medicineName} (৳${totalHealthCost})`,
                            pinVerified,
                          },
                        ),
                      };
                    };
                    if (isEdit) {
                      requestProtectedAction({
                        kind: 'edit',
                        scope: `health.edit.${rec.id}`,
                        summary: bn
                          ? `চিকিৎসা রেকর্ড সম্পাদনা (${rec.animalId}): ${rec.diseaseName}`
                          : `Edit health record (${rec.animalId}): ${rec.diseaseName}`,
                        execute: (token) =>
                          persistProtected(token, 'edit', (prev) =>
                            saveHealthState(prev, true),
                          ),
                      });
                    } else {
                      persist((prev) => saveHealthState(prev, false));
                    }
                  },
                  onDeleteHealth: (rec: HealthRecord) => {
                    requestProtectedAction({
                      kind: 'delete',
                      scope: `health.delete.${rec.id}`,
                      summary: bn
                        ? `চিকিৎসা রেকর্ড ডিলিট (${rec.animalId}): ${rec.diseaseName}`
                        : `Delete health record (${rec.animalId}): ${rec.diseaseName}`,
                      deleteImpact: {
                        title: `${rec.diseaseName} (${rec.animalId})`,
                        linkedCounts: [],
                      },
                      execute: (token) =>
                        persistProtected(token, 'delete', (prev) =>
                          moveCollectionItemToTrash(
                            prev,
                            'health',
                            rec.id,
                            `${rec.diseaseName} (${rec.animalId})`,
                            { animalId: rec.animalId, pinVerified: true },
                          ),
                        ),
                    });
                  },
                  onSaveFinanceTx: (tx: FinanceTx, isEdit: boolean) => {
                    const applyTx = (
                      prev: FarmStateSnapshot,
                      pinVerified: boolean,
                    ): FarmStateSnapshot => {
                      const prevTx = prev.finance.find((f) => f.id === tx.id);
                      return {
                        ...prev,
                        finance: isEdit
                          ? prev.finance.map((f) => (f.id === tx.id ? tx : f))
                          : [...prev.finance, tx],
                        auditLogs: appendAuditLog(
                          prev,
                          isEdit ? 'update' : 'create',
                          'finance',
                          `${tx.kind}: ${tx.category} ৳${tx.amount}`,
                          {
                            animalId: tx.linkedAnimalId,
                            oldValue: prevTx
                              ? `${prevTx.category} ৳${prevTx.amount}`
                              : undefined,
                            newValue: `${tx.category} ৳${tx.amount}`,
                            pinVerified,
                          },
                        ),
                      };
                    };
                    if (isEdit) {
                      requestProtectedAction({
                        kind: 'edit',
                        scope: `finance.edit.${tx.id}`,
                        summary: bn
                          ? `আর্থিক লেনদেন সম্পাদনা (${tx.category}: ৳${tx.amount})`
                          : `Edit finance record (${tx.category}: ৳${tx.amount})`,
                        execute: (token) =>
                          persistProtected(token, 'edit', (prev) =>
                            applyTx(prev, true),
                          ),
                      });
                    } else {
                      persist((prev) => applyTx(prev, false));
                    }
                  },
                  onDeleteFinanceTx: (tx: FinanceTx) => {
                    requestProtectedAction({
                      kind: 'delete',
                      scope: `finance.delete.${tx.id}`,
                      summary: bn
                        ? `আর্থিক লেনদেন ডিলিট (${tx.category}: ৳${tx.amount})`
                        : `Delete transaction (${tx.category}: ৳${tx.amount})`,
                      deleteImpact: {
                        title: `${tx.category} (৳${tx.amount})`,
                        linkedCounts: [],
                      },
                      execute: (token) =>
                        persistProtected(token, 'delete', (prev) =>
                          moveCollectionItemToTrash(
                            prev,
                            'finance',
                            tx.id,
                            `${tx.category} (৳${tx.amount})`,
                            { animalId: tx.linkedAnimalId, pinVerified: true },
                          ),
                        ),
                    });
                  },
                  onSaveFeedLog: (log: FeedLog) => {
                    persist((prev) => {
                      let inventory = prev.inventory;
                      let stockMovements = prev.stockMovements;
                      if (log.inventoryId && log.quantityKg > 0) {
                        const invItem = inventory.find((i) => i.id === log.inventoryId);
                        if (invItem) {
                          inventory = inventory.map((i) =>
                            i.id === invItem.id
                              ? { ...i, quantity: Math.max(0, i.quantity - log.quantityKg) }
                              : i,
                          );
                          stockMovements = [
                            ...stockMovements,
                            {
                              id: makeId('MOV'),
                              farmId: log.farmId,
                              inventoryId: invItem.id,
                              itemName: invItem.name,
                              direction: 'out',
                              quantity: log.quantityKg,
                              date: log.date,
                              reason: `Feed (${log.animalId})`,
                              totalCost: log.cost,
                            },
                          ];
                        }
                      }
                      const finance =
                        log.cost > 0
                          ? upsertLinkedFinanceTx(prev.finance, {
                              farmId: log.farmId,
                              kind: 'expense',
                              category: 'খাদ্য খরচ',
                              description: `${log.feedName} (${log.quantityKg} kg)`,
                              amount: log.cost,
                              paidAmount: log.cost,
                              date: log.date,
                              party: '',
                              linkedAnimalId:
                                log.animalId !== 'ALL' ? log.animalId : undefined,
                              status: 'paid',
                              sourceModule: 'feed',
                              sourceRecordId: log.id,
                            })
                          : prev.finance;
                      return {
                        ...prev,
                        feedLogs: [...prev.feedLogs, log],
                        inventory,
                        stockMovements,
                        finance,
                      };
                    });
                  },
                  onDeleteFeedLog: (log: FeedLog) => {
                    requestProtectedAction({
                      kind: 'delete',
                      scope: `feed.delete.${log.id}`,
                      summary: bn
                        ? `খাদ্য লগ ডিলিট (${log.feedName})`
                        : `Delete feed log (${log.feedName})`,
                      deleteImpact: {
                        title: `${log.feedName} (${log.quantityKg}kg)`,
                        linkedCounts: [],
                      },
                      execute: (token) =>
                        persistProtected(token, 'delete', (prev) =>
                          moveCollectionItemToTrash(
                            prev,
                            'feedLogs',
                            log.id,
                            `${log.feedName} (${log.quantityKg}kg)`,
                            { animalId: log.animalId, pinVerified: true },
                          ),
                        ),
                    });
                  },
                  onSaveWeight: (w: WeightRecord) => {
                    persist((prev) => ({
                      ...prev,
                      weights: [...prev.weights, w],
                      animals: prev.animals.map((a) =>
                        a.id === w.animalId && w.weightKg > 0
                          ? { ...a, currentWeightKg: w.weightKg }
                          : a,
                      ),
                    }));
                  },
                  onDeleteWeight: (w: WeightRecord) => {
                    requestProtectedAction({
                      kind: 'delete',
                      scope: `weight.delete.${w.id}`,
                      summary: bn
                        ? `ওজন রেকর্ড ডিলিট (${w.weightKg} kg)`
                        : `Delete weight record (${w.weightKg} kg)`,
                      deleteImpact: {
                        title: `Weight ${w.weightKg}kg (${w.date})`,
                        linkedCounts: [],
                      },
                      execute: (token) =>
                        persistProtected(token, 'delete', (prev) =>
                          moveCollectionItemToTrash(
                            prev,
                            'weights',
                            w.id,
                            `Weight ${w.animalId} (${w.weightKg}kg)`,
                            { animalId: w.animalId, pinVerified: true },
                          ),
                        ),
                    });
                  },
                  onSaveBreeding: (rec: BreedingRecord, isEdit: boolean) => {
                    const applyBreeding = (
                      prev: FarmStateSnapshot,
                      pinVerified: boolean,
                    ): FarmStateSnapshot => ({
                      ...prev,
                      breeding: isEdit
                        ? prev.breeding.map((b) => (b.id === rec.id ? rec : b))
                        : [...prev.breeding, rec],
                      animals: prev.animals.map((a) => {
                        if (a.id !== rec.damId) return a;
                        if (rec.isPregnant && rec.outcome === 'ongoing') {
                          return { ...a, status: 'pregnant' as AnimalStatus };
                        }
                        if (
                          (rec.outcome === 'success' || rec.outcome === 'failed') &&
                          a.status === 'pregnant'
                        ) {
                          return { ...a, status: 'active' as AnimalStatus };
                        }
                        return a;
                      }),
                      auditLogs: appendAuditLog(
                        prev,
                        isEdit ? 'update' : 'create',
                        'breeding',
                        `Dam ${rec.damId} x Sire ${rec.sireId}`,
                        { animalId: rec.damId, pinVerified },
                      ),
                    });
                    if (isEdit) {
                      requestProtectedAction({
                        kind: 'edit',
                        scope: `breeding.edit.${rec.id}`,
                        summary: bn
                          ? `প্রজনন রেকর্ড সম্পাদনা (${rec.damId})`
                          : `Edit breeding record (${rec.damId})`,
                        execute: (token) =>
                          persistProtected(token, 'edit', (prev) =>
                            applyBreeding(prev, true),
                          ),
                      });
                    } else {
                      persist((prev) => applyBreeding(prev, false));
                    }
                  },
                  onDeleteBreeding: (rec: BreedingRecord) => {
                    requestProtectedAction({
                      kind: 'delete',
                      scope: `breeding.delete.${rec.id}`,
                      summary: bn
                        ? `প্রজনন রেকর্ড ডিলিট (${rec.damId})`
                        : `Delete breeding record (${rec.damId})`,
                      deleteImpact: {
                        title: `Breeding ${rec.damId} (${rec.breedingDate})`,
                        linkedCounts: [],
                      },
                      execute: (token) =>
                        persistProtected(token, 'delete', (prev) =>
                          moveCollectionItemToTrash(
                            prev,
                            'breeding',
                            rec.id,
                            `Breeding ${rec.damId} (${rec.breedingDate})`,
                            { animalId: rec.damId, pinVerified: true },
                          ),
                        ),
                    });
                  },
                  onSaveDairyLog: (log: DairyLog) => {
                    persist((prev) => {
                      const rev = log.soldLiters * log.pricePerLiter;
                      let finance = prev.finance;
                      if (rev > 0) {
                        finance = upsertLinkedFinanceTx(finance, {
                          farmId: log.farmId,
                          kind: 'income',
                          category: 'দুধ বিক্রি',
                          description: `দুধ (${log.soldLiters} L)`,
                          amount: rev,
                          paidAmount: log.paidAmount,
                          date: log.date,
                          party: log.buyerName,
                          linkedAnimalId: log.animalId || undefined,
                          status:
                            log.paidAmount >= rev
                              ? 'paid'
                              : log.paidAmount > 0
                                ? 'partial'
                                : 'pending',
                          sourceModule: 'dairy_sale',
                          sourceRecordId: log.id,
                        });
                      }
                      return {
                        ...prev,
                        dairyLogs: [...prev.dairyLogs, log],
                        finance,
                      };
                    });
                  },
                  onDeleteDairyLog: (log: DairyLog) => {
                    requestProtectedAction({
                      kind: 'delete',
                      scope: `dairy.delete.${log.id}`,
                      summary: bn
                        ? `দুধের রেকর্ড ডিলিট (${log.date})`
                        : `Delete dairy log (${log.date})`,
                      deleteImpact: {
                        title: `Milk ${log.morningLiters + log.eveningLiters}L (${log.date})`,
                        linkedCounts: [],
                      },
                      execute: (token) =>
                        persistProtected(token, 'delete', (prev) =>
                          moveCollectionItemToTrash(
                            prev,
                            'dairyLogs',
                            log.id,
                            `Milk ${log.morningLiters + log.eveningLiters}L (${log.date})`,
                            { animalId: log.animalId, pinVerified: true },
                          ),
                        ),
                    });
                  },
                  onSaveVaccination: (rec: VaccinationRecord) => {
                    persist((prev) => applyVaccinationWithInventoryAndFinance(prev, rec));
                  },
                  onDeleteVaccination: (v: VaccinationRecord) => {
                    requestProtectedAction({
                      kind: 'delete',
                      scope: `vaccination.delete.${v.id}`,
                      summary: bn
                        ? `টিকার রেকর্ড ডিলিট (${v.vaccineName})`
                        : `Delete vaccination (${v.vaccineName})`,
                      deleteImpact: {
                        title: `${v.vaccineName} (${v.date})`,
                        linkedCounts: [],
                      },
                      execute: (token) =>
                        persistProtected(token, 'delete', (prev) =>
                          moveCollectionItemToTrash(
                            prev,
                            'vaccinations',
                            v.id,
                            `${v.vaccineName} (${v.targetId})`,
                            { animalId: v.targetId, pinVerified: true },
                          ),
                        ),
                    });
                  },
                  onSaveDeworming: (rec: DewormingRecord) => {
                    persist((prev) => {
                      const finance =
                        rec.cost > 0
                          ? upsertLinkedFinanceTx(prev.finance, {
                              farmId: rec.farmId,
                              kind: 'expense',
                              category: 'ওষুধ ও চিকিৎসা',
                              description: `কৃমিনাশক: ${rec.medicineName} (${rec.animalId})`,
                              amount: rec.cost,
                              paidAmount: rec.cost,
                              date: rec.date,
                              party: '',
                              linkedAnimalId: rec.animalId,
                              status: 'paid',
                              sourceModule: 'deworming',
                              sourceRecordId: rec.id,
                            })
                          : prev.finance;
                      return {
                        ...prev,
                        deworming: [...prev.deworming, rec],
                        finance,
                      };
                    });
                  },
                  onDeleteDeworming: (d: DewormingRecord) => {
                    requestProtectedAction({
                      kind: 'delete',
                      scope: `deworming.delete.${d.id}`,
                      summary: bn
                        ? `কৃমিনাশক রেকর্ড ডিলিট (${d.medicineName})`
                        : `Delete deworming (${d.medicineName})`,
                      deleteImpact: {
                        title: `${d.medicineName} (${d.date})`,
                        linkedCounts: [],
                      },
                      execute: (token) =>
                        persistProtected(token, 'delete', (prev) =>
                          moveCollectionItemToTrash(
                            prev,
                            'deworming',
                            d.id,
                            `${d.medicineName} (${d.animalId})`,
                            { animalId: d.animalId, pinVerified: true },
                          ),
                        ),
                    });
                  },
                  onAddAnimalMedia: (animalId: string, media: AnimalMedia) => {
                    persist((prev) => ({
                      ...prev,
                      animals: prev.animals.map((a) =>
                        a.id === animalId
                          ? { ...a, media: [...a.media, media] }
                          : a,
                      ),
                    }));
                  },
                  onDeleteAnimalMedia: (animalId: string, mediaId: string) => {
                    requestProtectedAction({
                      kind: 'delete',
                      scope: `media.delete.${animalId}.${mediaId}`,
                      summary: bn
                        ? `পশুর ছবি/ভিডিও ডিলিট (${animalId})`
                        : `Delete animal media (${animalId})`,
                      deleteImpact: {
                        title: `Media File (${animalId})`,
                        linkedCounts: [],
                      },
                      execute: (token) =>
                        persistProtected(token, 'delete', (prev) => ({
                          ...prev,
                          animals: prev.animals.map((a) =>
                            a.id === animalId
                              ? {
                                  ...a,
                                  media: a.media.filter((m) => m.id !== mediaId),
                                }
                              : a,
                          ),
                          auditLogs: appendAuditLog(
                            prev,
                            'delete',
                            'media',
                            `Deleted media ${mediaId}`,
                            { animalId, pinVerified: true },
                          ),
                        })),
                    });
                  },
                  onSaveDocument: (doc: AnimalDocument) => {
                    persist((prev) => ({
                      ...prev,
                      documents: [...prev.documents, doc],
                    }));
                  },
                  onDeleteDocument: (doc: AnimalDocument) => {
                    requestProtectedAction({
                      kind: 'delete',
                      scope: `document.delete.${doc.id}`,
                      summary: bn
                        ? `ডকুমেন্ট ডিলিট: ${doc.title}`
                        : `Delete document: ${doc.title}`,
                      deleteImpact: {
                        title: doc.title,
                        linkedCounts: [],
                      },
                      execute: (token) =>
                        persistProtected(token, 'delete', (prev) =>
                          moveCollectionItemToTrash(
                            prev,
                            'documents',
                            doc.id,
                            `${doc.title} (${doc.animalId})`,
                            { animalId: doc.animalId, pinVerified: true },
                          ),
                        ),
                    });
                  },
                  onSaveReminder: (rem: CustomReminder) => {
                    persist((prev) => ({
                      ...prev,
                      reminders: [...prev.reminders, rem],
                    }));
                  },
                  onToggleReminder: (remId: string) => {
                    persist((prev) => ({
                      ...prev,
                      reminders: prev.reminders.map((r) =>
                        r.id === remId ? { ...r, done: !r.done } : r,
                      ),
                    }));
                  },
                  onDeleteReminder: (rem: CustomReminder) => {
                    requestProtectedAction({
                      kind: 'delete',
                      scope: `reminder.delete.${rem.id}`,
                      summary: bn
                        ? `রিমাইন্ডার ডিলিট: ${rem.title}`
                        : `Delete reminder: ${rem.title}`,
                      deleteImpact: {
                        title: rem.title,
                        linkedCounts: [],
                      },
                      execute: (token) =>
                        persistProtected(token, 'delete', (prev) =>
                          moveCollectionItemToTrash(
                            prev,
                            'reminders',
                            rem.id,
                            rem.title,
                            { animalId: rem.animalId, pinVerified: true },
                          ),
                        ),
                    });
                  },
                }) satisfies AnimalProfileCallbacks
              }
            />
          )}

          {nav === 'poultry' && (
            <PoultryView
              state={state}
              onSaveBatch={(b: PoultryBatch, isEdit: boolean) => {
                const applyBatch = (
                  prev: FarmStateSnapshot,
                  pinVerified: boolean,
                ): FarmStateSnapshot => {
                  const poultryBatches = isEdit
                    ? prev.poultryBatches.map((x) => (x.id === b.id ? b : x))
                    : [...prev.poultryBatches, b];
                  let finance = prev.finance;
                  if (b.purchaseCost > 0) {
                    finance = upsertLinkedFinanceTx(finance, {
                      farmId: b.farmId,
                      kind: 'expense',
                      category: 'পশু ক্রয়',
                      description: `পোলট্রি ব্যাচ ${b.batchCode} (${b.birdType})`,
                      amount: b.purchaseCost,
                      paidAmount: b.purchaseCost,
                      date: b.startDate,
                      party: '',
                      linkedBatchId: b.id,
                      status: 'paid',
                      sourceModule: 'poultry_batch_buy',
                      sourceRecordId: b.id,
                    });
                  }
                  if (b.saleRevenue > 0) {
                    finance = upsertLinkedFinanceTx(finance, {
                      farmId: b.farmId,
                      kind: 'income',
                      category: 'পোলট্রি বিক্রি',
                      description: `পোলট্রি ব্যাচ ${b.batchCode}`,
                      amount: b.saleRevenue,
                      paidAmount: b.saleRevenue,
                      date: todayDhaka(),
                      party: '',
                      linkedBatchId: b.id,
                      status: 'paid',
                      sourceModule: 'poultry_batch_sale',
                      sourceRecordId: b.id,
                    });
                  }
                  return {
                    ...prev,
                    poultryBatches,
                    finance,
                    auditLogs: appendAuditLog(
                      prev,
                      isEdit ? 'update' : 'create',
                      'poultryBatches',
                      b.batchCode,
                      { pinVerified },
                    ),
                  };
                };
                if (isEdit) {
                  requestProtectedAction({
                    kind: 'edit',
                    scope: `poultry.edit.${b.id}`,
                    summary: bn
                      ? `পোলট্রি ব্যাচ সম্পাদনা: ${b.batchCode}`
                      : `Edit poultry batch: ${b.batchCode}`,
                    execute: (token) =>
                      persistProtected(token, 'edit', (prev) =>
                        applyBatch(prev, true),
                      ),
                  });
                } else {
                  persist((prev) => applyBatch(prev, false));
                }
              }}
              onSaveDailyLog={(l: PoultryDailyLog) => {
                persist((prev) => {
                  let finance = prev.finance;
                  const totalCost = l.feedCost + l.medicineCost;
                  if (totalCost > 0) {
                    finance = upsertLinkedFinanceTx(finance, {
                      farmId: l.farmId,
                      kind: 'expense',
                      category: 'খাদ্য খরচ',
                      description: `পোলট্রি দৈনিক খরচ (${l.batchId})`,
                      amount: totalCost,
                      paidAmount: totalCost,
                      date: l.date,
                      party: '',
                      linkedBatchId: l.batchId,
                      status: 'paid',
                      sourceModule: 'poultry_daily',
                      sourceRecordId: l.id,
                    });
                  }
                  return {
                    ...prev,
                    poultryDailyLogs: [...prev.poultryDailyLogs, l],
                    finance,
                  };
                });
              }}
              onDeleteBatch={(b: PoultryBatch) => {
                requestProtectedAction({
                  kind: 'delete',
                  scope: `poultry.delete.${b.id}`,
                  summary: bn
                    ? `পোলট্রি ব্যাচ ডিলিট: ${b.batchCode}`
                    : `Delete poultry batch: ${b.batchCode}`,
                  deleteImpact: {
                    title: `${b.batchCode} (${b.birdType})`,
                    linkedCounts: [],
                  },
                  execute: (token) =>
                    persistProtected(token, 'delete', (prev) =>
                      moveCollectionItemToTrash(
                        prev,
                        'poultryBatches',
                        b.id,
                        `${b.batchCode} (${b.birdType})`,
                        { pinVerified: true },
                      ),
                    ),
                });
              }}
            />
          )}

          {nav === 'health' && (
            <HealthView
              state={state}
              initialSubTab={healthSubTab}
              onClearInitialSubTab={() => setHealthSubTab(null)}
              onSaveHealth={(rec: HealthRecord, isEdit: boolean) => {
                const applyHealth = (
                  prev: FarmStateSnapshot,
                  pinVerified: boolean,
                ): FarmStateSnapshot => {
                  const health = isEdit
                    ? prev.health.map((h) => (h.id === rec.id ? rec : h))
                    : [...prev.health, rec];
                  let animals = prev.animals;
                  if (rec.animalId) {
                    animals = animals.map((a) => {
                      if (a.id !== rec.animalId || a.status === 'sold' || a.status === 'deceased') {
                        return a;
                      }
                      if (rec.recoveryDate) return { ...a, status: 'active' };
                      if (rec.quarantine) return { ...a, status: 'quarantine' };
                      return { ...a, status: 'sick' };
                    });
                  }
                  let inventory = prev.inventory;
                  let stockMovements = prev.stockMovements;
                  if (
                    !isEdit &&
                    rec.medicineInventoryId &&
                    (rec.medicineQtyUsed || 0) > 0
                  ) {
                    const used = rec.medicineQtyUsed || 0;
                    const invItem = inventory.find(
                      (i) => i.id === rec.medicineInventoryId,
                    );
                    if (invItem) {
                      inventory = inventory.map((i) =>
                        i.id === invItem.id
                          ? { ...i, quantity: Math.max(0, i.quantity - used) }
                          : i,
                      );
                      stockMovements = [
                        ...stockMovements,
                        {
                          id: makeId('MOV'),
                          farmId: rec.farmId,
                          inventoryId: invItem.id,
                          itemName: invItem.name,
                          direction: 'out',
                          quantity: used,
                          date: rec.startDate,
                          reason: `Treatment (${rec.animalId})`,
                          totalCost: used * invItem.unitCost,
                        },
                      ];
                    }
                  }
                  const finance =
                    rec.cost > 0
                      ? upsertLinkedFinanceTx(prev.finance, {
                          farmId: rec.farmId,
                          kind: 'expense',
                          category: 'ওষুধ ও চিকিৎসা',
                          description: `${rec.diseaseName} (${rec.animalId})`,
                          amount: rec.cost,
                          paidAmount: rec.cost,
                          date: rec.startDate,
                          party: rec.vetName,
                          linkedAnimalId: rec.animalId,
                          status: 'paid',
                          sourceModule: 'health',
                          sourceRecordId: rec.id,
                        })
                      : prev.finance;
                  return {
                    ...prev,
                    health,
                    animals,
                    inventory,
                    stockMovements,
                    finance,
                    auditLogs: appendAuditLog(
                      prev,
                      isEdit ? 'update' : 'create',
                      'health',
                      `${rec.diseaseName} (${rec.animalId})`,
                      { animalId: rec.animalId, pinVerified },
                    ),
                  };
                };
                if (isEdit) {
                  requestProtectedAction({
                    kind: 'edit',
                    scope: `health.edit.${rec.id}`,
                    summary: bn
                      ? `স্বাস্থ্য রেকর্ড সম্পাদনা (${rec.animalId}): ${rec.diseaseName}`
                      : `Edit health record: ${rec.diseaseName}`,
                    execute: (token) =>
                      persistProtected(token, 'edit', (prev) =>
                        applyHealth(prev, true),
                      ),
                  });
                } else {
                  persist((prev) => applyHealth(prev, false));
                }
              }}
              onDeleteHealth={(rec: HealthRecord) => {
                requestProtectedAction({
                  kind: 'delete',
                  scope: `health.delete.${rec.id}`,
                  summary: bn
                    ? `স্বাস্থ্য রেকর্ড ডিলিট: ${rec.diseaseName} (${rec.animalId})`
                    : `Delete health record: ${rec.diseaseName}`,
                  deleteImpact: {
                    title: `${rec.diseaseName} (${rec.animalId})`,
                    linkedCounts: [],
                  },
                  execute: (token) =>
                    persistProtected(token, 'delete', (prev) =>
                      moveCollectionItemToTrash(
                        prev,
                        'health',
                        rec.id,
                        `${rec.diseaseName} (${rec.animalId})`,
                        { animalId: rec.animalId, pinVerified: true },
                      ),
                    ),
                });
              }}
              onSaveVaccination={(rec: VaccinationRecord) => {
                persist((prev) => {
                  const next = applyVaccinationWithInventoryAndFinance(prev, rec);
                  return {
                    ...next,
                    auditLogs: appendAuditLog(
                      next,
                      'create',
                      'vaccinations',
                      `${rec.vaccineName} (${rec.targetId})`,
                    ),
                  };
                });
              }}
              onUpdateVaccination={(rec: VaccinationRecord) => {
                requestProtectedAction({
                  kind: 'edit',
                  scope: `vaccination.edit.${rec.id}`,
                  summary: bn
                    ? `টিকার রেকর্ড সম্পাদনা: ${rec.vaccineName}`
                    : `Edit vaccination: ${rec.vaccineName}`,
                  execute: (token) =>
                    persistProtected(token, 'edit', (prev) => ({
                      ...prev,
                      vaccinations: prev.vaccinations.map((v) =>
                        v.id === rec.id ? rec : v,
                      ),
                      auditLogs: appendAuditLog(
                        prev,
                        'update',
                        'vaccinations',
                        `${rec.vaccineName} (${rec.targetId})`,
                        { animalId: rec.targetId, pinVerified: true },
                      ),
                    })),
                });
              }}
              onDeleteVaccination={(v: VaccinationRecord) => {
                requestProtectedAction({
                  kind: 'delete',
                  scope: `vaccination.delete.${v.id}`,
                  summary: bn
                    ? `টিকার রেকর্ড ডিলিট (${v.vaccineName})`
                    : `Delete vaccination (${v.vaccineName})`,
                  deleteImpact: {
                    title: `${v.vaccineName} (${v.date})`,
                    linkedCounts: [],
                  },
                  execute: (token) =>
                    persistProtected(token, 'delete', (prev) =>
                      moveCollectionItemToTrash(
                        prev,
                        'vaccinations',
                        v.id,
                        `${v.vaccineName} (${v.targetId})`,
                        { animalId: v.targetId, pinVerified: true },
                      ),
                    ),
                });
              }}
              onSaveDeworming={(rec: DewormingRecord) => {
                persist((prev) => {
                  const finance =
                    rec.cost > 0
                      ? upsertLinkedFinanceTx(prev.finance, {
                          farmId: rec.farmId,
                          kind: 'expense',
                          category: 'ওষুধ ও চিকিৎসা',
                          description: `কৃমিনাশক: ${rec.medicineName} (${rec.animalId})`,
                          amount: rec.cost,
                          paidAmount: rec.cost,
                          date: rec.date,
                          party: '',
                          linkedAnimalId: rec.animalId,
                          status: 'paid',
                          sourceModule: 'deworming',
                          sourceRecordId: rec.id,
                        })
                      : prev.finance;
                  return {
                    ...prev,
                    deworming: [...prev.deworming, rec],
                    finance,
                  };
                });
              }}
              onUpdateDeworming={(rec: DewormingRecord) => {
                requestProtectedAction({
                  kind: 'edit',
                  scope: `deworming.edit.${rec.id}`,
                  summary: bn
                    ? `কৃমিনাশক রেকর্ড সম্পাদনা: ${rec.medicineName}`
                    : `Edit deworming: ${rec.medicineName}`,
                  execute: (token) =>
                    persistProtected(token, 'edit', (prev) => ({
                      ...prev,
                      deworming: prev.deworming.map((d) =>
                        d.id === rec.id ? rec : d,
                      ),
                      auditLogs: appendAuditLog(
                        prev,
                        'update',
                        'deworming',
                        `${rec.medicineName} (${rec.animalId})`,
                        { animalId: rec.animalId, pinVerified: true },
                      ),
                    })),
                });
              }}
              onDeleteDeworming={(d: DewormingRecord) => {
                requestProtectedAction({
                  kind: 'delete',
                  scope: `deworming.delete.${d.id}`,
                  summary: bn
                    ? `কৃমিনাশক রেকর্ড ডিলিট (${d.medicineName})`
                    : `Delete deworming (${d.medicineName})`,
                  deleteImpact: {
                    title: `${d.medicineName} (${d.date})`,
                    linkedCounts: [],
                  },
                  execute: (token) =>
                    persistProtected(token, 'delete', (prev) =>
                      moveCollectionItemToTrash(
                        prev,
                        'deworming',
                        d.id,
                        `${d.medicineName} (${d.animalId})`,
                        { animalId: d.animalId, pinVerified: true },
                      ),
                    ),
                });
              }}
              onSaveBiosecurity={(rec: BiosecurityLog) => {
                persist((prev) => ({
                  ...prev,
                  biosecurityLogs: [rec, ...(prev.biosecurityLogs || [])],
                  auditLogs: appendAuditLog(
                    prev,
                    'create',
                    'biosecurity',
                    `${rec.kind}: ${rec.shedOrZone} (${rec.agentOrVisitor})`,
                  ),
                }));
              }}
              onDeleteBiosecurity={(rec: BiosecurityLog) => {
                requestProtectedAction({
                  kind: 'delete',
                  scope: `biosecurity.delete.${rec.id}`,
                  summary: bn
                    ? `বায়োসিকিউরিটি লগ ডিলিট (${rec.shedOrZone})`
                    : `Delete biosecurity log (${rec.shedOrZone})`,
                  deleteImpact: {
                    title: `${rec.kind} - ${rec.shedOrZone}`,
                    isPermanent: true,
                    linkedCounts: [],
                  },
                  execute: (token) =>
                    persistProtected(token, 'delete', (prev) => ({
                      ...prev,
                      biosecurityLogs: (prev.biosecurityLogs || []).filter(
                        (b) => b.id !== rec.id,
                      ),
                      auditLogs: appendAuditLog(
                        prev,
                        'delete',
                        'biosecurity',
                        `${rec.kind}: ${rec.shedOrZone}`,
                        { pinVerified: true },
                      ),
                    })),
                });
              }}
              onSaveVaccineLot={(lot: VaccineLotRecord) => {
                persist((prev) => ({
                  ...prev,
                  vaccineLots: (prev.vaccineLots || []).some((l) => l.id === lot.id)
                    ? (prev.vaccineLots || []).map((l) => (l.id === lot.id ? lot : l))
                    : [lot, ...(prev.vaccineLots || [])],
                }));
              }}
              onDeleteVaccineLot={(lot: VaccineLotRecord) => {
                requestProtectedAction({
                  kind: 'delete',
                  scope: `vaccine_lot.delete.${lot.id}`,
                  summary: bn
                    ? `ভ্যাকসিন ব্যাচ ডিলিট: ${lot.vaccineName} (${lot.batchLot})`
                    : `Delete vaccine lot: ${lot.vaccineName} (${lot.batchLot})`,
                  deleteImpact: {
                    title: `${lot.vaccineName} (${lot.batchLot})`,
                    isPermanent: true,
                    linkedCounts: [],
                  },
                  execute: (token) =>
                    persistProtected(token, 'delete', (prev) => ({
                      ...prev,
                      vaccineLots: (prev.vaccineLots || []).filter((l) => l.id !== lot.id),
                      auditLogs: appendAuditLog(
                        prev,
                        'delete',
                        'vaccineLots',
                        `${lot.vaccineName} (${lot.batchLot})`,
                        { pinVerified: true },
                      ),
                    })),
                });
              }}
            />
          )}

          {nav === 'breeding' && (
            <BreedingView
              state={state}
              initialSubAction={breedingSubAction}
              onClearInitialSubAction={() => setBreedingSubAction(null)}
              onCreateOffspring={(breedingId, babies) => {
                persist((prev) => {
                  const res = createOffspringProfilesFromBreeding(prev, breedingId, babies);
                  return res.nextState;
                });
                showToast(
                  bn
                    ? `${babies.length}টি বাচ্চার স্থায়ী প্রোফাইল ও ID তৈরি হয়েছে ✓`
                    : `Created ${babies.length} offspring profile(s) ✓`,
                );
              }}
              onSaveBreeding={(rec: BreedingRecord, isEdit: boolean) => {
                const applyBreeding = (
                  prev: FarmStateSnapshot,
                  pinVerified: boolean,
                ): FarmStateSnapshot => ({
                  ...prev,
                  breeding: isEdit
                    ? prev.breeding.map((b) => (b.id === rec.id ? rec : b))
                    : [...prev.breeding, rec],
                  animals: prev.animals.map((a) => {
                    if (a.id !== rec.damId) return a;
                    if (rec.isPregnant && rec.outcome === 'ongoing') {
                      return { ...a, status: 'pregnant' as AnimalStatus };
                    }
                    if (
                      (rec.outcome === 'success' || rec.outcome === 'failed') &&
                      a.status === 'pregnant'
                    ) {
                      return { ...a, status: 'active' as AnimalStatus };
                    }
                    return a;
                  }),
                  auditLogs: appendAuditLog(
                    prev,
                    isEdit ? 'update' : 'create',
                    'breeding',
                    `Dam ${rec.damId} x Sire ${rec.sireId}`,
                    { animalId: rec.damId, pinVerified },
                  ),
                });
                if (isEdit) {
                  requestProtectedAction({
                    kind: 'edit',
                    scope: `breeding.edit.${rec.id}`,
                    summary: bn
                      ? `প্রজনন রেকর্ড সম্পাদনা (${rec.damId})`
                      : `Edit breeding record (${rec.damId})`,
                    execute: (token) =>
                      persistProtected(token, 'edit', (prev) =>
                        applyBreeding(prev, true),
                      ),
                  });
                } else {
                  persist((prev) => applyBreeding(prev, false));
                }
              }}
              onDeleteBreeding={(rec: BreedingRecord) => {
                requestProtectedAction({
                  kind: 'delete',
                  scope: `breeding.delete.${rec.id}`,
                  summary: bn
                    ? `প্রজনন রেকর্ড ডিলিট (${rec.damId})`
                    : `Delete breeding (${rec.damId})`,
                  deleteImpact: {
                    title: `Breeding ${rec.damId} (${rec.breedingDate})`,
                    linkedCounts: [],
                  },
                  execute: (token) =>
                    persistProtected(token, 'delete', (prev) =>
                      moveCollectionItemToTrash(
                        prev,
                        'breeding',
                        rec.id,
                        `Breeding ${rec.damId} (${rec.breedingDate})`,
                        { animalId: rec.damId, pinVerified: true },
                      ),
                    ),
                });
              }}
            />
          )}

          {nav === 'growth' && (
            <GrowthView
              state={state}
              onSaveWeight={(w: WeightRecord) => {
                persist((prev) => ({
                  ...prev,
                  weights: [...prev.weights, w],
                  animals: prev.animals.map((a) =>
                    a.id === w.animalId && w.weightKg > 0
                      ? { ...a, currentWeightKg: w.weightKg }
                      : a,
                  ),
                }));
              }}
              onDeleteWeight={(w: WeightRecord) => {
                requestProtectedAction({
                  kind: 'delete',
                  scope: `weight.delete.${w.id}`,
                  summary: bn
                    ? `ওজন রেকর্ড ডিলিট: ${w.animalId} (${w.weightKg} kg)`
                    : `Delete weight record: ${w.animalId}`,
                  deleteImpact: {
                    title: `Weight ${w.animalId} (${w.weightKg}kg)`,
                    linkedCounts: [],
                  },
                  execute: (token) =>
                    persistProtected(token, 'delete', (prev) =>
                      moveCollectionItemToTrash(
                        prev,
                        'weights',
                        w.id,
                        `Weight ${w.animalId} (${w.weightKg}kg)`,
                        { animalId: w.animalId, pinVerified: true },
                      ),
                    ),
                });
              }}
            />
          )}

          {nav === 'feed' && (
            <FeedView
              state={state}
              onSaveFeedLog={(log: FeedLog) => {
                persist((prev) => {
                  let inventory = prev.inventory;
                  let stockMovements = prev.stockMovements;
                  if (log.inventoryId && log.quantityKg > 0) {
                    const invItem = inventory.find((i) => i.id === log.inventoryId);
                    if (invItem) {
                      inventory = inventory.map((i) =>
                        i.id === invItem.id
                          ? { ...i, quantity: Math.max(0, i.quantity - log.quantityKg) }
                          : i,
                      );
                      stockMovements = [
                        ...stockMovements,
                        {
                          id: makeId('MOV'),
                          farmId: log.farmId,
                          inventoryId: invItem.id,
                          itemName: invItem.name,
                          direction: 'out',
                          quantity: log.quantityKg,
                          date: log.date,
                          reason: `Feed (${log.animalId})`,
                          totalCost: log.cost,
                        },
                      ];
                    }
                  }
                  const finance =
                    log.cost > 0
                      ? upsertLinkedFinanceTx(prev.finance, {
                          farmId: log.farmId,
                          kind: 'expense',
                          category: 'খাদ্য খরচ',
                          description: `${log.feedName} (${log.quantityKg} kg)`,
                          amount: log.cost,
                          paidAmount: log.cost,
                          date: log.date,
                          party: '',
                          linkedAnimalId:
                            log.animalId !== 'ALL' ? log.animalId : undefined,
                          status: 'paid',
                          sourceModule: 'feed',
                          sourceRecordId: log.id,
                        })
                      : prev.finance;
                  return {
                    ...prev,
                    feedLogs: [...prev.feedLogs, log],
                    inventory,
                    stockMovements,
                    finance,
                  };
                });
              }}
              onDeleteFeedLog={(log: FeedLog) => {
                requestProtectedAction({
                  kind: 'delete',
                  scope: `feed.delete.${log.id}`,
                  summary: bn
                    ? `খাদ্য লগ ডিলিট: ${log.feedName}`
                    : `Delete feed log: ${log.feedName}`,
                  deleteImpact: {
                    title: `${log.feedName} (${log.quantityKg}kg)`,
                    linkedCounts: [],
                  },
                  execute: (token) =>
                    persistProtected(token, 'delete', (prev) =>
                      moveCollectionItemToTrash(
                        prev,
                        'feedLogs',
                        log.id,
                        `${log.feedName} (${log.quantityKg}kg)`,
                        { animalId: log.animalId, pinVerified: true },
                      ),
                    ),
                });
              }}
              onSaveFormula={(f: FeedFormula) => {
                persist((prev) => ({
                  ...prev,
                  feedFormulas: [...prev.feedFormulas, f],
                }));
              }}
              onDeleteFormula={(f: FeedFormula) => {
                requestProtectedAction({
                  kind: 'delete',
                  scope: `formula.delete.${f.id}`,
                  summary: bn
                    ? `ফিড ফর্মুলা ডিলিট: ${f.name}`
                    : `Delete feed formula: ${f.name}`,
                  deleteImpact: {
                    title: f.name,
                    linkedCounts: [],
                  },
                  execute: (token) =>
                    persistProtected(token, 'delete', (prev) =>
                      moveCollectionItemToTrash(
                        prev,
                        'feedFormulas',
                        f.id,
                        f.name,
                        { pinVerified: true },
                      ),
                    ),
                });
              }}
              onSaveFeedMixLog={(mix: FeedMixLog) => {
                persist((prev) => {
                  let inventory = prev.inventory;
                  let stockMovements = prev.stockMovements;
                  if (mix.deductedFromStock && mix.batchKg > 0) {
                    let remainingToDeduct = mix.batchKg;
                    const newMovements = [...stockMovements];
                    inventory = prev.inventory.map((inv) => {
                      if (
                        remainingToDeduct <= 0 ||
                        inv.farmId !== mix.farmId ||
                        inv.category !== 'feed' ||
                        inv.quantity <= 0
                      ) {
                        return inv;
                      }
                      const used = Math.min(inv.quantity, remainingToDeduct);
                      remainingToDeduct = Math.round((remainingToDeduct - used) * 100) / 100;
                      newMovements.push({
                        id: makeId('MOV'),
                        farmId: mix.farmId,
                        inventoryId: inv.id,
                        itemName: inv.name,
                        direction: 'out',
                        quantity: used,
                        date: mix.date,
                        reason: `Feed Mix: ${mix.formulaName} (${mix.batchKg} kg)`,
                        totalCost: Math.round(used * (inv.unitCost || 0) * 100) / 100,
                      });
                      return {
                        ...inv,
                        quantity: Math.max(0, Math.round((inv.quantity - used) * 100) / 100),
                      };
                    });
                    stockMovements = newMovements;
                  }
                  const finance =
                    mix.totalCost > 0
                      ? upsertLinkedFinanceTx(prev.finance, {
                          id: makeId('FIN'),
                          farmId: mix.farmId,
                          kind: 'expense',
                          category: 'খাদ্য খরচ',
                          description: `${mix.formulaName} (${mix.batchKg} kg)`,
                          amount: mix.totalCost,
                          paidAmount: mix.totalCost,
                          date: mix.date,
                          party: 'Feed Mix Batch',
                          status: 'paid',
                          accountType: 'cash',
                          sourceModule: 'feed_mix',
                          sourceRecordId: mix.id,
                        })
                      : prev.finance;
                  return {
                    ...prev,
                    inventory,
                    stockMovements,
                    finance,
                    feedMixLogs: [mix, ...(prev.feedMixLogs || [])],
                    auditLogs: appendAuditLog(
                      prev,
                      'create',
                      'feed_mix',
                      `Mixed ${mix.batchKg}kg (${mix.formulaName})`,
                    ),
                  };
                });
              }}
              onSaveRecipeVersion={(ver: FeedRecipeVersion) => {
                persist((prev) => ({
                  ...prev,
                  feedRecipeVersions: [ver, ...(prev.feedRecipeVersions || [])],
                }));
              }}
              onNavigate={setNav}
            />
          )}

          {nav === 'fodder' && (
            <FodderView
              state={state}
              onSavePlot={(plot: FodderPlot) => {
                persist((prev) => ({
                  ...prev,
                  fodderPlots: [...prev.fodderPlots, plot],
                }));
              }}
              onSaveOperation={(op: FodderOperation) => {
                persist((prev) => {
                  let fodderPlots = prev.fodderPlots;
                  if (op.type === 'harvest' && op.plotId) {
                    fodderPlots = fodderPlots.map((p) =>
                      p.id === op.plotId
                        ? {
                            ...p,
                            lastHarvestDate: op.date,
                            nextHarvestDate: addDays(op.date, p.rotationDays || 55),
                          }
                        : p,
                    );
                  }
                  let finance = prev.finance;
                  if (op.cost > 0) {
                    finance = upsertLinkedFinanceTx(finance, {
                      farmId: op.farmId,
                      kind: 'expense',
                      category: 'ঘাস চাষ',
                      description: `${op.type}: ${op.details}`,
                      amount: op.cost,
                      paidAmount: op.cost,
                      date: op.date,
                      party: '',
                      status: 'paid',
                      sourceModule: 'fodder_op_cost',
                      sourceRecordId: op.id,
                    });
                  }
                  if (op.revenue > 0) {
                    finance = upsertLinkedFinanceTx(finance, {
                      farmId: op.farmId,
                      kind: 'income',
                      category: 'ঘাস বিক্রি',
                      description: `ঘাস বিক্রি (${op.quantityKg} kg)`,
                      amount: op.revenue,
                      paidAmount: op.revenue,
                      date: op.date,
                      party: '',
                      status: 'paid',
                      sourceModule: 'fodder_op_rev',
                      sourceRecordId: op.id,
                    });
                  }
                  return {
                    ...prev,
                    fodderPlots,
                    fodderOperations: [...prev.fodderOperations, op],
                    finance,
                  };
                });
              }}
              onSaveSilage={(s: SilageBatch) => {
                persist((prev) => ({
                  ...prev,
                  silage: [...prev.silage, s],
                  finance:
                    s.cost > 0
                      ? upsertLinkedFinanceTx(prev.finance, {
                          farmId: s.farmId,
                          kind: 'expense',
                          category: 'ঘাস চাষ',
                          description: `সাইলেজ: ${s.batchName}`,
                          amount: s.cost,
                          paidAmount: s.cost,
                          date: s.date,
                          party: '',
                          status: 'paid',
                          sourceModule: 'silage',
                          sourceRecordId: s.id,
                        })
                      : prev.finance,
                }));
              }}
              onNavigate={setNav}
            />
          )}

          {nav === 'finance' && (
            <FinanceView
              state={state}
              initialKindFilter={financeKindFilter}
              onClearInitialKindFilter={() => setFinanceKindFilter(null)}
              onSaveTx={(tx: FinanceTx, isEdit: boolean) => {
                const applyTx = (
                  prev: FarmStateSnapshot,
                  pinVerified: boolean,
                ): FarmStateSnapshot => ({
                  ...prev,
                  finance: isEdit
                    ? prev.finance.map((f) => (f.id === tx.id ? tx : f))
                    : [...prev.finance, tx],
                  auditLogs: appendAuditLog(
                    prev,
                    isEdit ? 'update' : 'create',
                    'finance',
                    `${tx.kind}: ${tx.category} ৳${tx.amount}`,
                    { animalId: tx.linkedAnimalId, pinVerified },
                  ),
                });
                if (isEdit) {
                  requestProtectedAction({
                    kind: 'edit',
                    scope: `finance.edit.${tx.id}`,
                    summary: bn
                      ? `আর্থিক লেনদেন সম্পাদনা (${tx.category}: ৳${tx.amount})`
                      : `Edit transaction (${tx.category}: ৳${tx.amount})`,
                    execute: (token) =>
                      persistProtected(token, 'edit', (prev) =>
                        applyTx(prev, true),
                      ),
                  });
                } else {
                  persist((prev) => applyTx(prev, false));
                }
              }}
              onDeleteTx={(tx: FinanceTx) => {
                requestProtectedAction({
                  kind: 'delete',
                  scope: `finance.delete.${tx.id}`,
                  summary: bn
                    ? `আর্থিক লেনদেন ডিলিট (${tx.category}: ৳${tx.amount})`
                    : `Delete transaction (${tx.category})`,
                  deleteImpact: {
                    title: `${tx.category} (৳${tx.amount})`,
                    linkedCounts: [],
                  },
                  execute: (token) =>
                    persistProtected(token, 'delete', (prev) =>
                      moveCollectionItemToTrash(
                        prev,
                        'finance',
                        tx.id,
                        `${tx.category} (৳${tx.amount})`,
                        { animalId: tx.linkedAnimalId, pinVerified: true },
                      ),
                    ),
                });
              }}
              onSaveBudget={(b: BudgetItem) => {
                persist((prev) => ({
                  ...prev,
                  budgets: [...prev.budgets, b],
                }));
              }}
            />
          )}

          {nav === 'sales' && (
            <SalesMarketView
              state={state}
              onSaveSale={(sale: SaleRecord) => {
                persist((prev) => {
                  let animals = prev.animals;
                  if (sale.itemType === 'animal' && sale.linkedId) {
                    animals = animals.map((a) =>
                      a.id === sale.linkedId
                        ? {
                            ...a,
                            status: 'sold',
                            saleDate: sale.date,
                            salePrice: sale.price,
                            buyerName: sale.buyerName,
                          }
                        : a,
                    );
                  }
                  const finance = upsertLinkedFinanceTx(prev.finance, {
                    farmId: sale.farmId,
                    kind: 'income',
                    category:
                      sale.itemType === 'animal'
                        ? 'পশু বিক্রি'
                        : sale.itemType === 'milk'
                          ? 'দুধ বিক্রি'
                          : sale.itemType === 'egg'
                            ? 'ডিম বিক্রি'
                            : 'অন্যান্য আয়',
                    description: `${sale.title} -> ${sale.buyerName}`,
                    amount: sale.price,
                    paidAmount: sale.paidAmount,
                    date: sale.date,
                    party: sale.buyerName,
                    linkedAnimalId:
                      sale.itemType === 'animal' ? sale.linkedId : undefined,
                    status:
                      sale.paidAmount >= sale.price
                        ? 'paid'
                        : sale.paidAmount > 0
                          ? 'partial'
                          : 'pending',
                    sourceModule: 'sales',
                    sourceRecordId: sale.id,
                  });
                  return {
                    ...prev,
                    sales: [...prev.sales, sale],
                    animals,
                    finance,
                    auditLogs: appendAuditLog(
                      prev,
                      'create',
                      'sales',
                      `${sale.title} ৳${sale.price}`,
                    ),
                  };
                });
              }}
              onSaveMarketPrice={(mp: MarketPriceRecord) => {
                persist((prev) => ({
                  ...prev,
                  marketPrices: [...prev.marketPrices, mp],
                }));
              }}
              onToggleQurbani={(animalId: string, ready: boolean) => {
                persist((prev) => ({
                  ...prev,
                  animals: prev.animals.map((a) =>
                    a.id === animalId ? { ...a, isQurbaniReady: ready } : a,
                  ),
                }));
              }}
              onSaveCustomer={(customer: CustomerProfile) => {
                persist((prev) => ({
                  ...prev,
                  customers: (prev.customers || []).some((c) => c.id === customer.id)
                    ? (prev.customers || []).map((c) => (c.id === customer.id ? customer : c))
                    : [customer, ...(prev.customers || [])],
                }));
              }}
              onDeleteCustomer={(customer: CustomerProfile) => {
                requestProtectedAction({
                  kind: 'delete',
                  scope: `customer.delete.${customer.id}`,
                  summary: bn
                    ? `ক্রেতা প্রোফাইল ডিলিট: ${customer.name}`
                    : `Delete customer: ${customer.name}`,
                  deleteImpact: { title: customer.name, isPermanent: true, linkedCounts: [] },
                  execute: (token) =>
                    persistProtected(token, 'delete', (prev) => ({
                      ...prev,
                      customers: (prev.customers || []).filter((c) => c.id !== customer.id),
                    })),
                });
              }}
              onSaveAuction={(auction: AuctionListing) => {
                persist((prev) => ({
                  ...prev,
                  auctions: (prev.auctions || []).some((a) => a.id === auction.id)
                    ? (prev.auctions || []).map((a) => (a.id === auction.id ? auction : a))
                    : [auction, ...(prev.auctions || [])],
                }));
              }}
              onDeleteAuction={(auction: AuctionListing) => {
                requestProtectedAction({
                  kind: 'delete',
                  scope: `auction.delete.${auction.id}`,
                  summary: bn
                    ? `নিলাম তালিকা ডিলিট: ${auction.title}`
                    : `Delete auction: ${auction.title}`,
                  deleteImpact: { title: auction.title, isPermanent: true, linkedCounts: [] },
                  execute: (token) =>
                    persistProtected(token, 'delete', (prev) => ({
                      ...prev,
                      auctions: (prev.auctions || []).filter((a) => a.id !== auction.id),
                    })),
                });
              }}
            />
          )}

          {nav === 'inventory' && (
            <InventoryView
              state={state}
              onSaveItem={(item: InventoryItem, isEdit: boolean) => {
                const applyItem = (
                  prev: FarmStateSnapshot,
                  pinVerified: boolean,
                ): FarmStateSnapshot => {
                  const existing = prev.inventory.find((i) => i.id === item.id);
                  const safeItem: InventoryItem = existing
                    ? {
                        ...item,
                        id: existing.id,
                        barcode: existing.barcode || item.barcode,
                      }
                    : {
                        ...item,
                        barcode: (item.barcode || '').trim() || makeId('BC'),
                      };
                  return {
                    ...prev,
                    inventory: existing
                      ? prev.inventory.map((i) => (i.id === existing.id ? safeItem : i))
                      : [...prev.inventory, safeItem],
                    auditLogs: appendAuditLog(
                      prev,
                      existing ? 'update' : 'create',
                      'inventory',
                      safeItem.name,
                      { pinVerified },
                    ),
                  };
                };
                if (isEdit) {
                  requestProtectedAction({
                    kind: 'edit',
                    scope: `inventory.edit.${item.id}`,
                    summary: bn
                      ? `স্টক আইটেম সম্পাদনা: ${item.name}`
                      : `Edit inventory item: ${item.name}`,
                    execute: (token) =>
                      persistProtected(token, 'edit', (prev) =>
                        applyItem(prev, true),
                      ),
                  });
                } else {
                  persist((prev) => applyItem(prev, false));
                }
              }}
              onStockMove={(
                item: InventoryItem,
                direction: 'in' | 'out',
                qty: number,
                reason: string,
                cost: number,
              ) => {
                persist((prev) => {
                  const movId = makeId('MOV');
                  const nextQty =
                    direction === 'in'
                      ? item.quantity + qty
                      : Math.max(0, item.quantity - qty);
                  const finance =
                    direction === 'in' && cost > 0
                      ? upsertLinkedFinanceTx(prev.finance, {
                          farmId: item.farmId,
                          kind: 'expense',
                          category:
                            item.category === 'feed'
                              ? 'খাদ্য খরচ'
                              : item.category === 'equipment'
                                ? 'যন্ত্রপাতি'
                                : 'ওষুধ ও চিকিৎসা',
                          description: `Stock In: ${item.name} (${qty} ${item.unit})`,
                          amount: cost,
                          paidAmount: cost,
                          date: todayDhaka(),
                          party: item.supplierName,
                          status: 'paid',
                          sourceModule: 'inventory_in',
                          sourceRecordId: movId,
                        })
                      : prev.finance;
                  return {
                    ...prev,
                    inventory: prev.inventory.map((i) =>
                      i.id === item.id ? { ...i, quantity: nextQty } : i,
                    ),
                    stockMovements: [
                      ...prev.stockMovements,
                      {
                        id: movId,
                        farmId: item.farmId,
                        inventoryId: item.id,
                        itemName: item.name,
                        direction,
                        quantity: qty,
                        date: todayDhaka(),
                        reason,
                        totalCost: cost,
                      },
                    ],
                    finance,
                  };
                });
              }}
              onDeleteItem={(item: InventoryItem) => {
                requestProtectedAction({
                  kind: 'delete',
                  scope: `inventory.delete.${item.id}`,
                  summary: bn
                    ? `স্টক আইটেম ডিলিট: ${item.name}`
                    : `Delete stock item: ${item.name}`,
                  deleteImpact: {
                    title: `${item.name} (${item.quantity} ${item.unit})`,
                    linkedCounts: [],
                  },
                  execute: (token) =>
                    persistProtected(token, 'delete', (prev) =>
                      moveCollectionItemToTrash(
                        prev,
                        'inventory',
                        item.id,
                        item.name,
                        { pinVerified: true },
                      ),
                    ),
                });
              }}
            />
          )}

          {nav === 'workers' && (
            <WorkersTasksView
              state={state}
              onSaveWorker={(w: WorkerProfile, isEdit: boolean) => {
                const applyWorker = (
                  prev: FarmStateSnapshot,
                  pinVerified: boolean,
                ): FarmStateSnapshot => {
                  const finance =
                    w.paidSalary > 0
                      ? upsertLinkedFinanceTx(prev.finance, {
                          farmId: w.farmId,
                          kind: 'expense',
                          category: 'কর্মচারীর বেতন',
                          description: `বেতন: ${w.name}`,
                          amount: w.paidSalary,
                          paidAmount: w.paidSalary,
                          date: todayDhaka(),
                          party: w.name,
                          status: 'paid',
                          sourceModule: 'worker_salary',
                          sourceRecordId: `${w.id}-${todayDhaka().slice(0, 7)}`,
                        })
                      : prev.finance;
                  return {
                    ...prev,
                    workers: isEdit
                      ? prev.workers.map((x) => (x.id === w.id ? w : x))
                      : [...prev.workers, w],
                    finance,
                    auditLogs: appendAuditLog(
                      prev,
                      isEdit ? 'update' : 'create',
                      'workers',
                      w.name,
                      { pinVerified },
                    ),
                  };
                };
                if (isEdit) {
                  requestProtectedAction({
                    kind: 'edit',
                    scope: `worker.edit.${w.id}`,
                    summary: bn
                      ? `কর্মচারীর প্রোফাইল/বেতন সম্পাদনা: ${w.name}`
                      : `Edit worker: ${w.name}`,
                    execute: (token) =>
                      persistProtected(token, 'edit', (prev) =>
                        applyWorker(prev, true),
                      ),
                  });
                } else {
                  persist((prev) => applyWorker(prev, false));
                }
              }}
              onSaveAttendance={(a: WorkerAttendance) => {
                persist((prev) => ({
                  ...prev,
                  attendance: [...prev.attendance, a],
                }));
              }}
              onSaveTask={(t: FarmTask, isEdit: boolean) => {
                if (isEdit) {
                  requestProtectedAction({
                    kind: 'edit',
                    scope: `task.edit.${t.id}`,
                    summary: bn ? `কাজ সম্পাদনা: ${t.title}` : `Update task: ${t.title}`,
                    execute: (token) =>
                      persistProtected(token, 'edit', (prev) => ({
                        ...prev,
                        tasks: prev.tasks.map((x) => (x.id === t.id ? t : x)),
                        auditLogs: appendAuditLog(prev, 'update', 'tasks', t.title, {
                          pinVerified: true,
                        }),
                      })),
                  });
                } else {
                  persist((prev) => ({
                    ...prev,
                    tasks: [...prev.tasks, t],
                  }));
                }
              }}
              onDeleteWorker={(w: WorkerProfile) => {
                requestProtectedAction({
                  kind: 'delete',
                  scope: `worker.delete.${w.id}`,
                  summary: bn
                    ? `কর্মচারী ডিলিট: ${w.name}`
                    : `Delete worker: ${w.name}`,
                  deleteImpact: {
                    title: `${w.name} (${w.roleTitle})`,
                    linkedCounts: [],
                  },
                  execute: (token) =>
                    persistProtected(token, 'delete', (prev) =>
                      moveCollectionItemToTrash(
                        prev,
                        'workers',
                        w.id,
                        w.name,
                        { pinVerified: true },
                      ),
                    ),
                });
              }}
              onDeleteTask={(t: FarmTask) => {
                requestProtectedAction({
                  kind: 'delete',
                  scope: `task.delete.${t.id}`,
                  summary: bn ? `কাজ ডিলিট: ${t.title}` : `Delete task: ${t.title}`,
                  deleteImpact: {
                    title: t.title,
                    linkedCounts: [],
                  },
                  execute: (token) =>
                    persistProtected(token, 'delete', (prev) =>
                      moveCollectionItemToTrash(
                        prev,
                        'tasks',
                        t.id,
                        t.title,
                        { pinVerified: true },
                      ),
                    ),
                });
              }}
            />
          )}

          {nav === 'dairy' && (
            <DairyView
              state={state}
              onSaveDairy={(log: DairyLog) => {
                persist((prev) => {
                  const rev = log.soldLiters * log.pricePerLiter;
                  let finance = prev.finance;
                  if (rev > 0) {
                    finance = upsertLinkedFinanceTx(finance, {
                      farmId: log.farmId,
                      kind: 'income',
                      category: 'দুধ বিক্রি',
                      description: `দুধ (${log.soldLiters} L)`,
                      amount: rev,
                      paidAmount: log.paidAmount,
                      date: log.date,
                      party: log.buyerName,
                      linkedAnimalId: log.animalId || undefined,
                      status:
                        log.paidAmount >= rev
                          ? 'paid'
                          : log.paidAmount > 0
                            ? 'partial'
                            : 'pending',
                      sourceModule: 'dairy_sale',
                      sourceRecordId: log.id,
                    });
                  }
                  if (log.productionCost > 0) {
                    finance = upsertLinkedFinanceTx(finance, {
                      farmId: log.farmId,
                      kind: 'expense',
                      category: 'অন্যান্য খরচ',
                      description: `দুধ উৎপাদন খরচ (${log.date})`,
                      amount: log.productionCost,
                      paidAmount: log.productionCost,
                      date: log.date,
                      party: '',
                      status: 'paid',
                      sourceModule: 'dairy_cost',
                      sourceRecordId: log.id,
                    });
                  }
                  return {
                    ...prev,
                    dairyLogs: [...prev.dairyLogs, log],
                    finance,
                  };
                });
              }}
              onDeleteDairy={(log: DairyLog) => {
                requestProtectedAction({
                  kind: 'delete',
                  scope: `dairy.delete.${log.id}`,
                  summary: bn
                    ? `দুধের লগ ডিলিট (${log.date})`
                    : `Delete dairy log (${log.date})`,
                  deleteImpact: {
                    title: `Milk ${log.morningLiters + log.eveningLiters}L (${log.date})`,
                    linkedCounts: [],
                  },
                  execute: (token) =>
                    persistProtected(token, 'delete', (prev) =>
                      moveCollectionItemToTrash(
                        prev,
                        'dairyLogs',
                        log.id,
                        `Milk ${log.morningLiters + log.eveningLiters}L (${log.date})`,
                        { animalId: log.animalId, pinVerified: true },
                      ),
                    ),
                });
              }}
            />
          )}

          {nav === 'egg_hatchery' && (
            <EggHatcheryView
              state={state}
              onSaveEggLog={(log: EggLog) => {
                persist((prev) => {
                  let finance = prev.finance;
                  if (log.salePriceTotal > 0) {
                    finance = upsertLinkedFinanceTx(finance, {
                      farmId: log.farmId,
                      kind: 'income',
                      category: 'ডিম বিক্রি',
                      description: `ডিম বিক্রি (${log.soldEggs}টি)`,
                      amount: log.salePriceTotal,
                      paidAmount: log.salePriceTotal,
                      date: log.date,
                      party: '',
                      linkedBatchId: log.batchId || undefined,
                      status: 'paid',
                      sourceModule: 'egg_sale',
                      sourceRecordId: log.id,
                    });
                  }
                  if (log.productionCost > 0) {
                    finance = upsertLinkedFinanceTx(finance, {
                      farmId: log.farmId,
                      kind: 'expense',
                      category: 'অন্যান্য খরচ',
                      description: `ডিম উৎপাদন খরচ (${log.date})`,
                      amount: log.productionCost,
                      paidAmount: log.productionCost,
                      date: log.date,
                      party: '',
                      status: 'paid',
                      sourceModule: 'egg_cost',
                      sourceRecordId: log.id,
                    });
                  }
                  return {
                    ...prev,
                    eggLogs: [...prev.eggLogs, log],
                    finance,
                  };
                });
              }}
              onSaveIncubator={(inc: IncubatorBatch, isEdit: boolean) => {
                const applyInc = (
                  prev: FarmStateSnapshot,
                  pinVerified: boolean,
                ): FarmStateSnapshot => {
                  let finance = prev.finance;
                  if (inc.cost > 0) {
                    finance = upsertLinkedFinanceTx(finance, {
                      farmId: inc.farmId,
                      kind: 'expense',
                      category: 'অন্যান্য খরচ',
                      description: `ইনকিউবেটর: ${inc.batchName}`,
                      amount: inc.cost,
                      paidAmount: inc.cost,
                      date: inc.setDate,
                      party: '',
                      status: 'paid',
                      sourceModule: 'incubator_cost',
                      sourceRecordId: inc.id,
                    });
                  }
                  if (inc.chickSaleRevenue > 0) {
                    finance = upsertLinkedFinanceTx(finance, {
                      farmId: inc.farmId,
                      kind: 'income',
                      category: 'পোলট্রি বিক্রি',
                      description: `বাচ্চা বিক্রি: ${inc.batchName}`,
                      amount: inc.chickSaleRevenue,
                      paidAmount: inc.chickSaleRevenue,
                      date: todayDhaka(),
                      party: '',
                      status: 'paid',
                      sourceModule: 'incubator_sale',
                      sourceRecordId: inc.id,
                    });
                  }
                  return {
                    ...prev,
                    incubatorBatches: isEdit
                      ? prev.incubatorBatches.map((i) =>
                          i.id === inc.id ? inc : i,
                        )
                      : [...prev.incubatorBatches, inc],
                    finance,
                    auditLogs: appendAuditLog(
                      prev,
                      isEdit ? 'update' : 'create',
                      'incubator',
                      inc.batchName,
                      { pinVerified },
                    ),
                  };
                };
                if (isEdit) {
                  requestProtectedAction({
                    kind: 'edit',
                    scope: `incubator.edit.${inc.id}`,
                    summary: bn
                      ? `ইনকিউবেটর ব্যাচ সম্পাদনা: ${inc.batchName}`
                      : `Edit incubator batch: ${inc.batchName}`,
                    execute: (token) =>
                      persistProtected(token, 'edit', (prev) =>
                        applyInc(prev, true),
                      ),
                  });
                } else {
                  persist((prev) => applyInc(prev, false));
                }
              }}
            />
          )}

          {nav === 'ai_advisor' && (
            <AiAdvisorView
              state={state}
              onUpdateAiConfig={(aiProvider, aiModel) =>
                persist((prev) => ({ ...prev, aiProvider, aiModel }))
              }
              onSaveAiHistory={(entry) =>
                persist((prev) => ({
                  ...prev,
                  aiHistory: [entry, ...prev.aiHistory].slice(0, 60),
                }))
              }
              onClearAiHistory={() =>
                requestProtectedAction({
                  kind: 'delete',
                  scope: 'ai.history.clear',
                  summary: bn
                    ? 'AI পরামর্শ ইতিহাস মুছে ফেলুন'
                    : 'Clear AI consultation history',
                  deleteImpact: {
                    title: `${state.aiHistory.length} AI History Entries`,
                    isPermanent: true,
                    linkedCounts: [],
                  },
                  execute: (token) =>
                    persistProtected(token, 'delete', (prev) => ({
                      ...prev,
                      aiHistory: [],
                      auditLogs: appendAuditLog(
                        prev,
                        'delete',
                        'aiHistory',
                        'Cleared AI history',
                        { pinVerified: true },
                      ),
                    })),
                })
              }
              onCreateTaskFromAi={(task) =>
                persist((prev) => ({ ...prev, tasks: [...prev.tasks, task] }))
              }
              onCreateReminderFromAi={(rem) =>
                persist((prev) => ({
                  ...prev,
                  reminders: [...prev.reminders, rem],
                }))
              }
              onRecordAiUsage={(mode) =>
                persist((prev) => ({
                  ...prev,
                  aiUsageStats: {
                    offlineQueries:
                      (prev.aiUsageStats?.offlineQueries || 0) + (mode === 'offline' ? 1 : 0),
                    onlineQueries:
                      (prev.aiUsageStats?.onlineQueries || 0) + (mode === 'online' ? 1 : 0),
                    lastQueryAt: nowDhakaIso(),
                  },
                }))
              }
            />
          )}

          {nav === 'simulator' && (
            <ExpansionSimulatorView state={state} onNavigate={setNav} />
          )}

          {nav === 'reports' && <ReportsView state={state} />}

          {nav === 'notifications' && (
            <NotificationsView
              state={state}
              onSaveReminder={(r: CustomReminder) =>
                persist((prev) => ({
                  ...prev,
                  reminders: [...prev.reminders, r],
                }))
              }
              onToggleReminder={(id: string) =>
                persist((prev) => ({
                  ...prev,
                  reminders: prev.reminders.map((r) =>
                    r.id === id ? { ...r, done: !r.done } : r,
                  ),
                }))
              }
              onSnoozeAlert={(key: string, untilDate: string) =>
                persist((prev) => ({
                  ...prev,
                  snoozedAlerts: { ...prev.snoozedAlerts, [key]: untilDate },
                }))
              }
              onSaveVaccination={(rec: VaccinationRecord) =>
                persist((prev) => applyVaccinationWithInventoryAndFinance(prev, rec))
              }
              onUpdateReminderState={(entry: ReminderInboxEntry) =>
                persist((prev) => ({
                  ...prev,
                  reminderStates: {
                    ...(prev.reminderStates || {}),
                    [entry.key]: entry,
                  },
                }))
              }
              onClearHistory={() =>
                requestProtectedAction({
                  kind: 'delete',
                  scope: 'notifications.clear',
                  summary: bn
                    ? 'নোটিফিকেশন ইতিহাস মুছে ফেলুন'
                    : 'Clear notification history',
                  deleteImpact: {
                    title: `${state.notificationHistory.length} Notification Logs`,
                    isPermanent: true,
                    linkedCounts: [],
                  },
                  execute: (token) =>
                    persistProtected(token, 'delete', (prev) => ({
                      ...prev,
                      notificationHistory: [],
                      auditLogs: appendAuditLog(
                        prev,
                        'delete',
                        'notifications',
                        'Cleared notification history',
                        { pinVerified: true },
                      ),
                    })),
                })
              }
            />
          )}

          {nav === 'operations' && (
            <FarmOperationsView
              state={state}
              onSaveShed={(shed: ShedRecord) =>
                persist((prev) => ({
                  ...prev,
                  sheds: (prev.sheds || []).some((s) => s.id === shed.id)
                    ? (prev.sheds || []).map((s) => (s.id === shed.id ? shed : s))
                    : [shed, ...(prev.sheds || [])],
                }))
              }
              onDeleteShed={(shed: ShedRecord) =>
                requestProtectedAction({
                  kind: 'delete',
                  scope: `shed.delete.${shed.id}`,
                  summary: bn ? `শেড ডিলিট: ${shed.name}` : `Delete shed: ${shed.name}`,
                  deleteImpact: { title: shed.name, isPermanent: true, linkedCounts: [] },
                  execute: (token) =>
                    persistProtected(token, 'delete', (prev) => ({
                      ...prev,
                      sheds: (prev.sheds || []).filter((s) => s.id !== shed.id),
                    })),
                })
              }
              onSavePen={(pen: PenRecord) =>
                persist((prev) => ({
                  ...prev,
                  pens: (prev.pens || []).some((p) => p.id === pen.id)
                    ? (prev.pens || []).map((p) => (p.id === pen.id ? pen : p))
                    : [pen, ...(prev.pens || [])],
                }))
              }
              onDeletePen={(pen: PenRecord) =>
                requestProtectedAction({
                  kind: 'delete',
                  scope: `pen.delete.${pen.id}`,
                  summary: bn ? `পেন ডিলিট: ${pen.name}` : `Delete pen: ${pen.name}`,
                  deleteImpact: { title: pen.name, isPermanent: true, linkedCounts: [] },
                  execute: (token) =>
                    persistProtected(token, 'delete', (prev) => ({
                      ...prev,
                      pens: (prev.pens || []).filter((p) => p.id !== pen.id),
                    })),
                })
              }
              onSavePenTransfer={(transfer: PenTransferLog) =>
                persist((prev) => ({
                  ...prev,
                  penTransfers: [transfer, ...(prev.penTransfers || [])],
                  animals: prev.animals.map((a) =>
                    a.id === transfer.animalId
                      ? { ...a, location: transfer.toLocation }
                      : a,
                  ),
                }))
              }
              onSaveQuarantine={(q: QuarantineCase) =>
                persist((prev) => ({
                  ...prev,
                  quarantineCases: [q, ...(prev.quarantineCases || [])],
                  animals: prev.animals.map((a) =>
                    a.id === q.animalId ? { ...a, status: 'quarantine' as AnimalStatus } : a,
                  ),
                }))
              }
              onClearQuarantine={(caseId: string, vetName: string, note: string) =>
                persist((prev) => {
                  const target = (prev.quarantineCases || []).find((c) => c.id === caseId);
                  return {
                    ...prev,
                    quarantineCases: (prev.quarantineCases || []).map((c) =>
                      c.id === caseId
                        ? {
                            ...c,
                            status: 'cleared' as const,
                            clearanceDate: todayDhaka(),
                            clearanceConfirmedByVet: true,
                            vetClearanceName: vetName,
                            clearanceNote: note,
                          }
                        : c,
                    ),
                    animals: target
                      ? prev.animals.map((a) =>
                          a.id === target.animalId && a.status === 'quarantine'
                            ? { ...a, status: 'active' as AnimalStatus }
                            : a,
                        )
                      : prev.animals,
                  };
                })
              }
              onSaveWaterTank={(tank: WaterTankConfig) =>
                persist((prev) => ({
                  ...prev,
                  waterConfigs: (prev.waterConfigs || []).some((t) => t.id === tank.id)
                    ? (prev.waterConfigs || []).map((t) => (t.id === tank.id ? tank : t))
                    : [tank, ...(prev.waterConfigs || [])],
                }))
              }
              onDeleteWaterTank={(tank: WaterTankConfig) =>
                persist((prev) => ({
                  ...prev,
                  waterConfigs: (prev.waterConfigs || []).filter((t) => t.id !== tank.id),
                }))
              }
              onSaveWaterLog={(log: WaterLog) =>
                persist((prev) => ({
                  ...prev,
                  waterLogs: [log, ...(prev.waterLogs || [])],
                }))
              }
              onDeleteWaterLog={(log: WaterLog) =>
                persist((prev) => ({
                  ...prev,
                  waterLogs: (prev.waterLogs || []).filter((w) => w.id !== log.id),
                }))
              }
              onSaveManure={(rec: ManureRecord) =>
                persist((prev) => {
                  let finance = prev.finance;
                  if (rec.revenue > 0) {
                    finance = upsertLinkedFinanceTx(finance, {
                      farmId: rec.farmId,
                      kind: 'income',
                      category: 'অন্যান্য আয়',
                      description: `গোবর/কম্পোস্ট (${rec.quantityKg} kg)`,
                      amount: rec.revenue,
                      paidAmount: rec.revenue,
                      date: rec.date,
                      party: rec.buyerName || '',
                      status: 'paid',
                      sourceModule: 'manure',
                      sourceRecordId: rec.id,
                    });
                  }
                  return {
                    ...prev,
                    manureRecords: [rec, ...(prev.manureRecords || [])],
                    finance,
                  };
                })
              }
              onDeleteManure={(rec: ManureRecord) =>
                persist((prev) => ({
                  ...prev,
                  manureRecords: (prev.manureRecords || []).filter((m) => m.id !== rec.id),
                }))
              }
              onSaveAsset={(asset: EquipmentAsset) =>
                persist((prev) => ({
                  ...prev,
                  assets: (prev.assets || []).some((a) => a.id === asset.id)
                    ? (prev.assets || []).map((a) => (a.id === asset.id ? asset : a))
                    : [asset, ...(prev.assets || [])],
                }))
              }
              onDeleteAsset={(asset: EquipmentAsset) =>
                requestProtectedAction({
                  kind: 'delete',
                  scope: `asset.delete.${asset.id}`,
                  summary: bn ? `সম্পদ ডিলিট: ${asset.name}` : `Delete asset: ${asset.name}`,
                  deleteImpact: { title: asset.name, isPermanent: true, linkedCounts: [] },
                  execute: (token) =>
                    persistProtected(token, 'delete', (prev) => ({
                      ...prev,
                      assets: (prev.assets || []).filter((a) => a.id !== asset.id),
                    })),
                })
              }
              onSaveIncident={(inc: EmergencyIncident) =>
                persist((prev) => ({
                  ...prev,
                  emergencyIncidents: (prev.emergencyIncidents || []).some((i) => i.id === inc.id)
                    ? (prev.emergencyIncidents || []).map((i) => (i.id === inc.id ? inc : i))
                    : [inc, ...(prev.emergencyIncidents || [])],
                }))
              }
              onDeleteIncident={(inc: EmergencyIncident) =>
                persist((prev) => ({
                  ...prev,
                  emergencyIncidents: (prev.emergencyIncidents || []).filter((i) => i.id !== inc.id),
                }))
              }
              onSaveContact={(c: EmergencyContact) =>
                persist((prev) => ({
                  ...prev,
                  emergencyContacts: (prev.emergencyContacts || []).some((x) => x.id === c.id)
                    ? (prev.emergencyContacts || []).map((x) => (x.id === c.id ? c : x))
                    : [c, ...(prev.emergencyContacts || [])],
                }))
              }
              onDeleteContact={(c: EmergencyContact) =>
                persist((prev) => ({
                  ...prev,
                  emergencyContacts: (prev.emergencyContacts || []).filter((x) => x.id !== c.id),
                }))
              }
              onToggleChecklist={(id: string) =>
                persist((prev) => ({
                  ...prev,
                  evacuationChecklist: (prev.evacuationChecklist || []).map((item) =>
                    item.id === id ? { ...item, done: !item.done } : item,
                  ),
                }))
              }
              onSaveChecklistItem={(item: EvacuationChecklistItem) =>
                persist((prev) => ({
                  ...prev,
                  evacuationChecklist: [...(prev.evacuationChecklist || []), item],
                }))
              }
            />
          )}

          {nav === 'sharing' && (
            <ShareCollaborationView
              state={state}
              onCreateIndependentCopy={(sourceFarmId, newFarmName, opts) => {
                persist((prev) => {
                  const { nextState, newFarm } = createIndependentFarmCopy(
                    prev,
                    sourceFarmId,
                    newFarmName,
                    opts,
                  );
                  return { ...nextState, activeFarmId: newFarm.id };
                });
              }}
              onCreateLiveSyncCopy={(sourceFarmId, newFarmName) => {
                persist((prev) => {
                  const { nextState, newFarm } = createIndependentFarmCopy(
                    prev,
                    sourceFarmId,
                    newFarmName,
                    {
                      settingsOnly: false,
                      includeAnimals: true,
                      includeHealthAndBreeding: true,
                      includeFeedAndFodder: true,
                      includeFinance: true,
                    },
                  );
                  const updatedFarms = nextState.farms.map((f) =>
                    f.id === newFarm.id
                      ? { ...f, copyMode: 'live_sync' as const }
                      : f,
                  );
                  return {
                    ...nextState,
                    farms: updatedFarms,
                    activeFarmId: newFarm.id,
                  };
                });
              }}
              onSaveTemplate={(tpl: FarmTemplate) =>
                persist((prev) => ({
                  ...prev,
                  templates: [tpl, ...prev.templates],
                }))
              }
              onApplyTemplate={(tpl: FarmTemplate) => {
                persist((prev) => {
                  const existingSpecies = new Set(
                    prev.speciesCatalog.map((s) => s.id),
                  );
                  const newSpecies = tpl.species.filter(
                    (s) => !existingSpecies.has(s.id),
                  );
                  return {
                    ...prev,
                    speciesCatalog: [...prev.speciesCatalog, ...newSpecies],
                    feedFormulas: [
                      ...prev.feedFormulas,
                      ...tpl.feedFormulas.map((f) => ({
                        ...f,
                        id: makeId('FF'),
                        farmId: prev.activeFarmId,
                      })),
                    ],
                    budgets: [
                      ...prev.budgets,
                      ...tpl.budgets.map((b) => ({
                        ...b,
                        id: makeId('BDG'),
                        farmId: prev.activeFarmId,
                      })),
                    ],
                  };
                });
              }}
              onImportTemplate={(tpl: FarmTemplate) =>
                persist((prev) => ({
                  ...prev,
                  templates: [tpl, ...prev.templates],
                }))
              }
              onTransferOwnership={(farmId: string, newOwnerName: string) => {
                requestProtectedAction({
                  kind: 'security',
                  scope: `farm.ownership.${farmId}`,
                  summary: bn
                    ? `খামারের মালিকানা হস্তান্তর -> ${newOwnerName}`
                    : `Transfer farm ownership -> ${newOwnerName}`,
                  requiresAdmin: true,
                  execute: (token) =>
                    persistProtected(token, 'security', (prev) => ({
                      ...prev,
                      farms: prev.farms.map((f) =>
                        f.id === farmId ? { ...f, ownerName: newOwnerName } : f,
                      ),
                      auditLogs: appendAuditLog(
                        prev,
                        'transfer',
                        'ownership',
                        `Farm ${farmId} -> ${newOwnerName}`,
                        { newValue: newOwnerName, pinVerified: true },
                      ),
                    })),
                });
              }}
              onMergeSharedRecords={(collection, rows) => {
                persist((prev) => {
                  const colKey = collection as keyof FarmDataCollections;
                  const currentList = prev[colKey];
                  if (!Array.isArray(currentList)) return prev;
                  const merged = [
                    ...currentList,
                    ...rows.map((r) => ({
                      ...r,
                      id: makeId('IMP'),
                      farmId: prev.activeFarmId,
                    })),
                  ];
                  return {
                    ...prev,
                    [colKey]: merged,
                  };
                });
              }}
            />
          )}

          {nav === 'security_backup' && (
            <SecurityBackupView
              state={state}
              onSwitchFarm={(activeFarmId) =>
                persist((prev) => ({ ...prev, activeFarmId }))
              }
              onSaveFarm={(farm: FarmProfile, isEdit: boolean) => {
                if (isEdit) {
                  requestProtectedAction({
                    kind: 'edit',
                    scope: `farm.edit.${farm.id}`,
                    summary: bn
                      ? `খামারের প্রোফাইল/নাম/লোগো পরিবর্তন: ${farm.name}`
                      : `Update farm profile: ${farm.name}`,
                    execute: (token) =>
                      persistProtected(token, 'edit', (prev) => ({
                        ...prev,
                        farms: prev.farms.map((f) => (f.id === farm.id ? farm : f)),
                        activeFarmId: farm.id,
                        auditLogs: appendAuditLog(prev, 'update', 'farms', farm.name, {
                          newValue: `${farm.name} (${farm.address})`,
                          pinVerified: true,
                        }),
                      })),
                  });
                } else {
                  persist((prev) => ({
                    ...prev,
                    farms: [...prev.farms, farm],
                    activeFarmId: farm.id,
                    auditLogs: appendAuditLog(prev, 'create', 'farms', farm.name),
                  }));
                }
              }}
              onUpdateSecurity={(security: SecurityConfig) => {
                requestProtectedAction({
                  kind: 'security',
                  scope: 'security.config',
                  summary: bn
                    ? `নিরাপত্তা সেটিংস পরিবর্তন (Role=${security.activeRole}, AppLock=${security.appLockEnabled})`
                    : `Change security settings (Role=${security.activeRole}, AppLock=${security.appLockEnabled})`,
                  requiresAdmin: security.activeRole !== state.security.activeRole,
                  execute: (token) =>
                    persistProtected(token, 'security', (prev) => ({
                      ...prev,
                      security: {
                        ...security,
                        pinConfigured: hasMasterPin(),
                      },
                      auditLogs: appendAuditLog(
                        prev,
                        'security',
                        'security',
                        `Role=${security.activeRole}, AppLock=${security.appLockEnabled}`,
                        {
                          oldValue: `Role=${prev.security.activeRole}, Lock=${prev.security.appLockEnabled}`,
                          newValue: `Role=${security.activeRole}, Lock=${security.appLockEnabled}`,
                          pinVerified: true,
                        },
                      ),
                    })),
                });
              }}
              onOpenCreatePin={() =>
                setSecModal({
                  open: true,
                  initialMode: hasMasterPin() ? 'verify' : 'create',
                  actionKind: 'security',
                  actionScope: 'security.pin.setup',
                  actionSummary: bn
                    ? 'মাস্টার Security PIN তৈরি করুন'
                    : 'Create Master Security PIN',
                  execute: (token) => {
                    consumeProtectedToken(token, 'security');
                    persist((prev) => ({
                      ...prev,
                      security: { ...prev.security, pinConfigured: true },
                    }));
                    showToast(bn ? 'Security PIN সংরক্ষিত হয়েছে ✓' : 'Security PIN configured ✓');
                  },
                })
              }
              onOpenRecoverPin={() =>
                setSecModal({
                  open: true,
                  initialMode: 'recover',
                  actionKind: 'security',
                  actionScope: 'security.pin.recover',
                  actionSummary: bn
                    ? 'ভুলে যাওয়া Security PIN পুনরুদ্ধার করুন'
                    : 'Recover forgotten Security PIN',
                  execute: (token) => {
                    consumeProtectedToken(token, 'security');
                    persist((prev) => ({
                      ...prev,
                      security: { ...prev.security, pinConfigured: true },
                      auditLogs: appendAuditLog(
                        prev,
                        'security',
                        'pin_recovery',
                        'Master Security PIN recovered & rotated',
                        { pinVerified: true },
                      ),
                    }));
                    showToast(bn ? 'নতুন Security PIN সেট হয়েছে ✓' : 'New Security PIN set ✓');
                  },
                })
              }
              onRestoreTrashItem={(trashId: string) => {
                const target = state.trash.find((x) => x.id === trashId);
                requestProtectedAction({
                  kind: 'restore',
                  scope: `trash.restore.${trashId}`,
                  summary: bn
                    ? `Recycle Bin থেকে পুনরুদ্ধার: ${target?.label || trashId}`
                    : `Restore from Recycle Bin: ${target?.label || trashId}`,
                  execute: (token) =>
                    persistProtected(token, 'restore', (prev) => {
                      const t = prev.trash.find((x) => x.id === trashId);
                      if (!t) return prev;
                      const list = prev[t.collection];
                      if (!Array.isArray(list)) return prev;
                      return {
                        ...prev,
                        [t.collection]: [...list, t.payload],
                        trash: prev.trash.filter((x) => x.id !== trashId),
                        auditLogs: appendAuditLog(
                          prev,
                          'restore',
                          String(t.collection),
                          t.label,
                          { pinVerified: true },
                        ),
                      };
                    }),
                });
              }}
              onPurgeTrashItem={(trashId: string, label: string) => {
                requestProtectedAction({
                  kind: 'delete',
                  scope: `trash.purge.${trashId}`,
                  summary: bn
                    ? `স্থায়ীভাবে মুছে ফেলুন (আর ফিরিয়ে আনা যাবে না): ${label}`
                    : `Permanently purge item: ${label}`,
                  deleteImpact: {
                    title: label,
                    isPermanent: true,
                    linkedCounts: [],
                  },
                  execute: (token) =>
                    persistProtected(token, 'delete', (prev) => ({
                      ...prev,
                      trash: prev.trash.filter((x) => x.id !== trashId),
                      auditLogs: appendAuditLog(
                        prev,
                        'delete',
                        'trash_purge',
                        label,
                        { oldValue: label, newValue: 'Permanently Purged', pinVerified: true },
                      ),
                    })),
                });
              }}
              onManualBackup={() => {
                persist((prev) => {
                  const total =
                    prev.animals.length +
                    prev.finance.length +
                    prev.health.length +
                    prev.poultryBatches.length;
                  const ts = nowDhakaIso();
                  return {
                    ...prev,
                    lastBackupTime: ts,
                    backupHistory: [
                      {
                        id: makeId('BKP'),
                        timestamp: ts,
                        type: 'manual' as const,
                        recordCount: total,
                        note: 'Full Sanitized JSON Export',
                      },
                      ...prev.backupHistory,
                    ].slice(0, 50),
                  };
                });
              }}
              onToggleAutoBackup={(autoBackupEnabled: boolean) =>
                requestProtectedAction({
                  kind: 'security',
                  scope: 'backup.auto_toggle',
                  summary: bn
                    ? `স্বয়ংক্রিয় ব্যাকআপ পরিবর্তন (${autoBackupEnabled ? 'চালু' : 'বন্ধ'})`
                    : `Toggle auto backup -> ${autoBackupEnabled}`,
                  execute: (token) =>
                    persistProtected(token, 'security', (prev) => ({
                      ...prev,
                      autoBackupEnabled,
                    })),
                })
              }
              onRestoreFullSnapshot={(snap: FarmStateSnapshot, note: string) => {
                requestProtectedAction({
                  kind: 'restore',
                  scope: 'backup.restore_snapshot',
                  summary: bn
                    ? `ব্যাকআপ থেকে খামারের ডেটা রিস্টোর: ${note}`
                    : `Restore full backup snapshot: ${note}`,
                  requiresAdmin: true,
                  execute: (token) =>
                    persistProtected(token, 'restore', (prev) => {
                      const normalized = normalizeLoadedSnapshot(snap);
                      return {
                        ...normalized,
                        backupHistory: [
                          {
                            id: makeId('BKP'),
                            timestamp: nowDhakaIso(),
                            type: 'restore' as const,
                            recordCount:
                              normalized.animals.length + normalized.finance.length,
                            note,
                          },
                          ...(prev.backupHistory || []),
                        ].slice(0, 50),
                        auditLogs: appendAuditLog(prev, 'restore', 'backup', note, {
                          pinVerified: true,
                        }),
                      };
                    }),
                });
              }}
              onFactoryResetData={() => {
                requestProtectedAction({
                  kind: 'reset',
                  scope: 'factory.reset',
                  summary: bn
                    ? 'সতর্কতা! খামারের সব পশু, স্বাস্থ্য ও আর্থিক তথ্য রিসেট করুন'
                    : 'Factory Reset all farm animals, health, and financial data',
                  requiresAdmin: true,
                  deleteImpact: {
                    title: bn
                      ? 'সমস্ত খামারের ডেটা স্থায়ীভাবে রিসেট হবে'
                      : 'All Farm Data Will Be Permanently Reset',
                    isPermanent: true,
                    linkedCounts: [
                      { labelBn: 'পশু-পাখি', labelEn: 'Animals', count: state.animals.length },
                      { labelBn: 'স্বাস্থ্য রেকর্ড', labelEn: 'Health', count: state.health.length },
                      { labelBn: 'আর্থিক লেনদেন', labelEn: 'Finance', count: state.finance.length },
                    ].filter((r) => r.count > 0),
                  },
                  execute: (token) => {
                    persistProtected(token, 'reset', () => {
                      const fresh = createInitialSnapshot();
                      return {
                        ...fresh,
                        security: {
                          ...fresh.security,
                          pinConfigured: hasMasterPin(),
                        },
                        setupCompleted: true,
                        auditLogs: [
                          {
                            id: makeId('AUD'),
                            farmId: fresh.activeFarmId,
                            timestamp: nowDhakaIso(),
                            actorRole: state.security.activeRole,
                            action: 'delete',
                            module: 'factory_reset',
                            summary: 'Factory Data Reset executed with PIN verification',
                            pinVerified: true,
                          },
                        ],
                      };
                    });
                    showToast(bn ? 'ডেটা রিসেট সম্পন্ন হয়েছে' : 'Factory reset complete');
                  },
                });
              }}
              onImportAnimalsBulk={(imported: AnimalRecord[], updatedCounters: Record<string, number>) => {
                persist((prev) => ({
                  ...prev,
                  animals: [...prev.animals, ...imported],
                  animalIdCounters: { ...prev.animalIdCounters, ...updatedCounters },
                  auditLogs: appendAuditLog(
                    prev,
                    'create',
                    'animals_import',
                    `CSV imported ${imported.length} animals`,
                  ),
                }));
                showToast(
                  bn
                    ? `${imported.length}টি পশু CSV থেকে আমদানি সম্পন্ন ✓`
                    : `Imported ${imported.length} animals from CSV ✓`,
                );
              }}
              onImportFinanceBulk={(importedTx: FinanceTx[]) => {
                persist((prev) => ({
                  ...prev,
                  finance: [...prev.finance, ...importedTx],
                  auditLogs: appendAuditLog(
                    prev,
                    'create',
                    'finance_import',
                    `CSV imported ${importedTx.length} transactions`,
                  ),
                }));
                showToast(
                  bn
                    ? `${importedTx.length}টি হিসাব CSV থেকে আমদানি সম্পন্ন ✓`
                    : `Imported ${importedTx.length} finance rows ✓`,
                );
              }}
            />
          )}

          {nav === 'automation' && (
            <AutomationCenterView
              state={state}
              onUpdateState={persist}
              onNavigate={setNav}
              onNotify={showToast}
              onRequestProtectedPin={(summary, onOk) =>
                requestProtectedAction({
                  kind: 'edit',
                  scope: 'automation.correction',
                  summary,
                  execute: (token) => {
                    consumeProtectedToken(token, 'edit');
                    onOk();
                  },
                })
              }
            />
          )}

          {nav === 'settings' && (
            <SettingsView
              state={state}
              onChangeLanguage={(language: AppLanguage) =>
                persist((prev) => ({ ...prev, language }))
              }
              onChangeTheme={(theme: ThemeMode) =>
                persist((prev) => ({ ...prev, theme }))
              }
              onChangeFontScale={(fontScale: 'sm' | 'md' | 'lg') =>
                persist((prev) => ({ ...prev, fontScale }))
              }
              onToggleBengaliDigits={(useBengaliDigits: boolean) =>
                persist((prev) => ({ ...prev, useBengaliDigits }))
              }
              onToggleModule={(moduleId: string, enabled: boolean) =>
                persist((prev) => ({
                  ...prev,
                  enabledModules: { ...(prev.enabledModules || {}), [moduleId]: enabled },
                }))
              }
              onChangeAiConfig={(aiProvider, aiModel) =>
                requestProtectedAction({
                  kind: 'security',
                  scope: 'settings.ai_config',
                  summary: bn
                    ? `AI মডেল পরিবর্তন: ${aiProvider} / ${aiModel}`
                    : `Change AI configuration: ${aiProvider} / ${aiModel}`,
                  execute: (token) =>
                    persistProtected(token, 'security', (prev) => ({
                      ...prev,
                      aiProvider,
                      aiModel,
                      auditLogs: appendAuditLog(
                        prev,
                        'security',
                        'ai_config',
                        `${aiProvider}:${aiModel}`,
                        { pinVerified: true },
                      ),
                    })),
                })
              }
              onChangeAiParams={(aiTemperature, aiMaxTokens, aiFallbackEnabled) =>
                requestProtectedAction({
                  kind: 'security',
                  scope: 'settings.ai_params',
                  summary: bn
                    ? `AI প্যারামিটার পরিবর্তন (Temp=${aiTemperature}, MaxTokens=${aiMaxTokens})`
                    : `Update AI tuning (Temp=${aiTemperature}, MaxTokens=${aiMaxTokens})`,
                  execute: (token) =>
                    persistProtected(token, 'security', (prev) => ({
                      ...prev,
                      aiTemperature,
                      aiMaxTokens,
                      aiFallbackEnabled,
                      auditLogs: appendAuditLog(
                        prev,
                        'security',
                        'ai_params',
                        `temp=${aiTemperature},tokens=${aiMaxTokens},fallback=${aiFallbackEnabled}`,
                        { pinVerified: true },
                      ),
                    })),
                })
              }
              onToggleAiEnabled={(aiEnabled: boolean) =>
                persist((prev) => ({ ...prev, aiEnabled }))
              }
              onToggleAiExternalConsent={(aiExternalConsent: boolean) =>
                persist((prev) => ({ ...prev, aiExternalConsent }))
              }
              onChangeWeatherLocation={(weatherLocation) =>
                persist((prev) => ({ ...prev, weatherLocation }))
              }
              onChangeVoiceConfig={(voiceSpeed, voicePitch) =>
                persist((prev) => ({ ...prev, voiceSpeed, voicePitch }))
              }
              onReopenSetupWizard={() => setForceWizardOpen(true)}
              onToggleCloudSync={(cloudSyncEnabled: boolean) =>
                persist((prev) => ({ ...prev, cloudSyncEnabled }))
              }
              onApplyCloudPayload={(payload: FarmStateSnapshot) =>
                requestProtectedAction({
                  kind: 'restore',
                  scope: 'cloud.restore_payload',
                  summary: bn
                    ? 'ক্লাউড থেকে নামানো ব্যাকআপ দিয়ে বর্তমান ডেটা প্রতিস্থাপন করুন'
                    : 'Overwrite local farm data with downloaded cloud payload',
                  requiresAdmin: true,
                  execute: (token) =>
                    persistProtected(token, 'restore', () =>
                      normalizeLoadedSnapshot(payload),
                    ),
                })
              }
            />
          )}
          </div>
          </Suspense>
        </main>
      </div>

      {/* Mobile Drawer Overlay (All 21 Sections) */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-black/50"
            onClick={() => setDrawerOpen(false)}
          />
          <div
            className="relative z-10 w-72 max-w-[84vw] h-full overflow-y-auto scroll-touch overscroll-contain px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-[calc(1rem+env(safe-area-inset-bottom))] space-y-2 border-r"
            style={{
              backgroundColor: 'var(--m3-surface)',
              borderColor: 'var(--m3-outline)',
            }}
          >
            <div className="flex items-center justify-between pb-2 border-b" style={{ borderColor: 'var(--m3-outline)' }}>
              <div className="flex items-center gap-2 min-w-0">
                <TgaBrandLogo size={30} />
                <span className="font-bold text-sm truncate">Tushar Green Agro</span>
              </div>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Close Menu"
                className="p-2 rounded-xl cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <PWAInstallButton bn={bn} showFallbackInfo />

            {state.farms.length > 1 && (
              <select
                value={state.activeFarmId}
                onChange={(e) =>
                  persist((prev) => ({ ...prev, activeFarmId: e.target.value }))
                }
                className="w-full rounded-xl border px-2.5 py-1.5 text-xs"
                style={{
                  backgroundColor: 'var(--m3-background)',
                  borderColor: 'var(--m3-outline)',
                }}
              >
                {state.farms.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name}
                  </option>
                ))}
              </select>
            )}

            <div className="space-y-0.5">
              {NAV_ITEMS.filter(
                (item) =>
                  item.id === 'dashboard' ||
                  item.id === 'settings' ||
                  state.enabledModules?.[item.id] !== false,
              ).map((item) => {
                const active = nav === item.id;
                return (
                  <button
                    key={`${item.id}-${item.bn}`}
                    type="button"
                    onClick={() => {
                      setNav(item.id);
                      setDrawerOpen(false);
                    }}
                    className="w-full text-left px-3 py-2 rounded-xl text-xs font-medium cursor-pointer"
                    style={{
                      backgroundColor: active
                        ? 'var(--m3-primary-container)'
                        : 'transparent',
                      color: active
                        ? 'var(--m3-on-primary-container)'
                        : 'var(--m3-on-surface)',
                    }}
                  >
                    {bn ? item.bn : item.en}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Global Search Modal */}
      {searchOpen && (
        <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/55 p-4 pt-16 overflow-y-auto scroll-touch">
          <div
            className="w-full max-w-lg rounded-2xl border p-4 space-y-3 shadow-xl"
            style={{
              backgroundColor: 'var(--m3-surface)',
              borderColor: 'var(--m3-outline)',
            }}
          >
            <div className="flex items-center gap-2">
              <Search className="w-4 h-4" />
              <input
                type="text"
                autoFocus
                value={globalQuery}
                onChange={(e) => setGlobalQuery(e.target.value)}
                placeholder={
                  bn
                    ? 'পশু আইডি, নাম, রোগ, স্টক বা কর্মচারী খুঁজুন...'
                    : 'Search animal ID, name, disease, stock, worker...'
                }
                className="flex-1 text-sm outline-none bg-transparent"
              />
              <button
                type="button"
                onClick={() => setSearchOpen(false)}
                className="p-1 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="max-h-72 overflow-y-auto scroll-touch space-y-1 text-xs">
              {globalQuery.trim() && searchResults.length === 0 && (
                <p style={{ color: 'var(--m3-on-surface-variant)' }}>
                  {bn ? 'কিছু পাওয়া যায়নি।' : 'No matches found.'}
                </p>
              )}
              {searchResults.map((r, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => {
                    if (r.animalId) {
                      setInitialOpenAnimalId(r.animalId);
                    }
                    setNav(r.section);
                    setSearchOpen(false);
                  }}
                  className="w-full text-left rounded-xl border px-3 py-2 cursor-pointer hover:opacity-90"
                  style={{ borderColor: 'var(--m3-outline)' }}
                >
                  <div className="font-semibold">{r.title}</div>
                  <div style={{ color: 'var(--m3-on-surface-variant)' }}>
                    [{r.section}] • {r.subtitle}
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Mobile Bottom Bar: Home | Animals | + Quick Add | Farm Ops | More */}
      <nav
        aria-label="Mobile navigation"
        className="fixed bottom-0 inset-x-0 z-30 border-t lg:hidden pb-[env(safe-area-inset-bottom)]"
        style={{
          backgroundColor: 'var(--m3-surface)',
          borderColor: 'var(--m3-outline)',
        }}
      >
        <div className="grid grid-cols-5 items-center min-h-[58px]">
          {(
            [
              {
                id: 'dashboard',
                label: bn ? 'হোম' : 'Home',
                Icon: Home,
                onClick: () => setNav('dashboard'),
                onPreload: undefined,
                isQuickAdd: false,
                badge: 0,
              },
              {
                id: 'animals',
                label: bn ? 'পশু-পাখি' : 'Animals',
                Icon: PawPrint,
                onClick: () => setNav('animals'),
                onPreload: () => void loadAnimalsView(),
                isQuickAdd: false,
                badge: 0,
              },
              {
                id: 'quick_add',
                label: bn ? 'যোগ' : 'Add',
                Icon: Plus,
                onClick: () => setQuickAddOpen(true),
                onPreload: undefined,
                isQuickAdd: true,
                badge: 0,
              },
              {
                id: 'operations',
                label: bn ? 'খামার' : 'Farm',
                Icon: Building2,
                onClick: () => setNav('operations'),
                onPreload: () => void loadFarmOperationsView(),
                isQuickAdd: false,
                badge: 0,
              },
              {
                id: 'menu',
                label: bn ? 'আরও' : 'More',
                Icon: Menu,
                onClick: () => setDrawerOpen(true),
                onPreload: () => void loadSettingsView(),
                isQuickAdd: false,
                badge: activeAlerts.length,
              },
            ] as const
          ).map(({ id, label, Icon, onClick, onPreload, isQuickAdd, badge }) => {
            const active = !isQuickAdd && nav === id;
            return (
              <button
                key={id}
                type="button"
                onClick={onClick}
                onPointerDown={onPreload}
                aria-label={isQuickAdd ? (bn ? 'দ্রুত যোগ করুন' : 'Quick Add') : label}
                className="relative flex flex-col items-center justify-center py-1.5 gap-0.5 cursor-pointer active:scale-95 transition-transform"
              >
                <span
                  className={isQuickAdd ? 'relative px-3.5 py-1 rounded-full shadow-sm' : 'relative px-3 py-0.5 rounded-full'}
                  style={{
                    backgroundColor: isQuickAdd
                      ? 'var(--m3-primary)'
                      : active
                        ? 'var(--m3-primary-container)'
                        : 'transparent',
                    color: isQuickAdd
                      ? '#FFFFFF'
                      : active
                        ? 'var(--m3-on-primary-container)'
                        : 'var(--m3-on-surface-variant)',
                  }}
                >
                  <Icon className={isQuickAdd ? 'w-5 h-5 stroke-[2.5]' : 'w-4 h-4'} />
                  {badge > 0 && (
                    <span
                      className="absolute -top-1 -right-0.5 px-1 min-w-[16px] h-[16px] rounded-full text-[9px] font-bold flex items-center justify-center tabular-nums"
                      style={{
                        backgroundColor: 'var(--m3-error)',
                        color: '#FFFFFF',
                      }}
                    >
                      {badge > 99 ? '99+' : badge}
                    </span>
                  )}
                </span>
                <span className="text-[10px] font-semibold leading-tight">{label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      <OfflineIndicator bn={bn} />

      {/* Quick Add Sheet & Unit Converters */}
      <QuickAddSheet
        open={quickAddOpen}
        bn={bn}
        onSelect={(section, subAction) => {
          if (section === 'animals' && subAction === 'create') {
            setInitialAnimalAction('create');
          } else if (
            section === 'health' &&
            (subAction === 'treatment' ||
              subAction === 'vaccine' ||
              subAction === 'deworm')
          ) {
            setHealthSubTab(subAction);
          } else if (section === 'breeding' && subAction) {
            setBreedingSubAction(subAction);
          } else if (
            section === 'finance' &&
            (subAction === 'income' || subAction === 'expense')
          ) {
            setFinanceKindFilter(subAction);
          }
          setNav(section);
        }}
        onOpenCalculators={() => setCalculatorsOpen(true)}
        onClose={() => setQuickAddOpen(false)}
      />
      <UnitConvertersModal
        open={calculatorsOpen}
        bn={bn}
        onClose={() => setCalculatorsOpen(false)}
      />

      {/* First-Time Skippable Setup Wizard */}
      {((!state.setupCompleted &&
        state.security.activeRole === 'admin' &&
        !skipAutoWizard) ||
        forceWizardOpen) && (
        <SetupWizardModal
          state={state}
          onSkip={() => {
            setForceWizardOpen(false);
            persist((prev) => ({ ...prev, setupCompleted: true }));
          }}
          onComplete={({ farm, language, theme }) => {
            setForceWizardOpen(false);
            persist((prev) => ({
              ...prev,
              language,
              theme,
              setupCompleted: true,
              farms: prev.farms.some((f) => f.id === farm.id)
                ? prev.farms.map((f) => (f.id === farm.id ? farm : f))
                : [...prev.farms, farm],
            }));
            showToast(bn ? 'খামার সেটআপ সংরক্ষিত হয়েছে' : 'Farm setup saved');
          }}
        />
      )}

      {/* Mandatory Master Security PIN Modal (Create / Verify / Recover / Delete Impact) */}
      <SecurityPinModal
        open={secModal.open}
        bn={bn}
        initialMode={secModal.initialMode}
        actionKind={secModal.actionKind}
        actionScope={secModal.actionScope}
        actionSummary={secModal.actionSummary}
        deleteImpact={secModal.deleteImpact}
        onAuthorized={(token) => {
          const fn = secModal.execute;
          setSecModal((prev) => ({ ...prev, open: false, execute: null }));
          fn?.(token);
        }}
        onPinConfigured={() => {
          persist((prev) => ({
            ...prev,
            security: { ...prev.security, pinConfigured: true },
            auditLogs: appendAuditLog(
              prev,
              'security',
              'security_pin',
              'Master Security PIN initialized on device',
              { pinVerified: true },
            ),
          }));
        }}
        onCancel={() =>
          setSecModal((prev) => ({ ...prev, open: false, execute: null }))
        }
      />
    </div>
  );
}
