import { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  BookOpen,
  Brain,
  CalendarDays,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  FileEdit,
  PackageCheck,
  Play,
  QrCode,
  RefreshCw,
  ShieldAlert,
  TrendingUp,
} from 'lucide-react';
import {
  buildMorningBriefingAndNightReport,
  detectDiseaseClusters,
  estimateAgeFromDentalPairs,
  evaluateCustomAutomationRule,
  parseBengaliSmartEntry,
  predictCashShortage,
  runDataQualityAudit,
} from '../data/centralFarmBrain';
import {
  DEFAULT_LINKED_HEALTH_SETTINGS,
  generateLinkedHealthSchedule,
  type LinkedHealthReminderSettings,
} from '../data/linkedHealthEngine';
import {
  appendSmartCorrectionIdempotent,
  buildAutomationHealthSnapshot,
  buildMissedReminderRecoverySummary,
  buildShiftHandoffList,
  createSmartCorrection,
  evaluatePredictionAccuracy,
  evaluateSaleWithdrawalSafety,
  previewRuleChange30Days,
  reserveStockFefo,
  verifyQrTaskScan,
  type AutomationPreviewResult,
  type SmartCorrectionRecord,
} from '../data/advancedAutomations';
import { nowDhakaIso, todayDhaka } from '../data/farmCalculators';
import {
  DENTAL_AGE_TABLE,
  LACTATION_FEED_TABLE,
  WAVE_DISEASE_REFERENCES,
  WAVE_FEED_FORMULAS,
  WAVE_KNOWLEDGE_BASE,
  WAVE_SOURCE_TITLE,
} from '../data/knowledgeBase';
import type { FarmStateSnapshot, NavSection } from '../data/farmTypes';
import { generateFarmAlerts } from '../data/farmStore';

interface AutomationCenterViewProps {
  state: FarmStateSnapshot;
  onUpdateState: (updater: (prev: FarmStateSnapshot) => FarmStateSnapshot) => void;
  onNavigate: (section: NavSection) => void;
  onNotify: (message: string) => void;
  onRequestProtectedPin?: (summary: string, onOk: () => void) => void;
}

type AutoTab =
  | 'monitor'
  | 'linked_health'
  | 'brain_voice'
  | 'preview'
  | 'corrections'
  | 'stock_wd'
  | 'qr_handoff'
  | 'accuracy'
  | 'knowledge';

export function AutomationCenterView({
  state,
  onUpdateState,
  onNavigate,
  onNotify,
  onRequestProtectedPin,
}: AutomationCenterViewProps) {
  const bn = state.language === 'bn';
  const farmId = state.activeFarmId;
  const todayIso = todayDhaka();

  const [tab, setTab] = useState<AutoTab>('monitor');
  const [shiftDays, setShiftDays] = useState<number>(3);
  const [leadDays, setLeadDays] = useState<number>(30);
  const [previewResult, setPreviewResult] = useState<AutomationPreviewResult | null>(null);

  // Stock reservation form (134)
  const [resGroupKey, setResGroupKey] = useState('VAC-GROUP-NEXT');
  const [resItemName, setResItemName] = useState('PPR');
  const [resQty, setResQty] = useState(5);

  // Withdrawal checker (135)
  const farmAnimals = useMemo(
    () => state.animals.filter((a) => a.farmId === farmId && !a.archived),
    [state.animals, farmId],
  );
  const [wdAnimalId, setWdAnimalId] = useState(farmAnimals[0]?.id || '');
  const [wdSaleType, setWdSaleType] = useState<'meat' | 'milk' | 'egg' | 'live_animal'>('meat');

  // QR verifier (136)
  const [qrInput, setQrInput] = useState(farmAnimals[0]?.id || '');
  const [expectedId, setExpectedId] = useState('');

  // Smart Correction form (132)
  const [corrModule, setCorrModule] = useState<SmartCorrectionRecord['module']>('feed');
  const [corrRecordId, setCorrRecordId] = useState('');
  const [corrReason, setCorrReason] = useState('');
  const [corrStockDelta, setCorrStockDelta] = useState(0);
  const [corrCostDelta, setCorrCostDelta] = useState(0);

  // Prediction accuracy form (137)
  const [predMetric, setPredMetric] = useState<'weight' | 'feed' | 'cost'>('weight');
  const [predVal, setPredVal] = useState(20);
  const [actualVal, setActualVal] = useState(19);

  // Knowledge search
  const [kbQuery, setKbQuery] = useState('');

  // Part T (113–130) configurable settings
  const [linkedCfg, setLinkedCfg] = useState<LinkedHealthReminderSettings>(
    DEFAULT_LINKED_HEALTH_SETTINGS,
  );

  // Central Brain & Bengali Smart Voice/Text Entry (3, 13, 36, 73, 82, 84–88)
  const [voiceInput, setVoiceInput] = useState('আজ রানীর ওজন ২২ কেজি ৫০০ গ্রাম হয়েছে');
  const [dentalPairs, setDentalPairs] = useState<0 | 1 | 2 | 3 | 4>(1);
  const [ruleThreshold, setRuleThreshold] = useState(7);

  const notifPerm: 'granted' | 'denied' | 'default' | 'unsupported' =
    typeof window !== 'undefined' && 'Notification' in window
      ? Notification.permission
      : 'unsupported';

  const alerts = useMemo(() => generateFarmAlerts(state, farmId, todayIso), [state, farmId, todayIso]);

  const recovery = useMemo(
    () =>
      buildMissedReminderRecoverySummary({
        lastSuccessfulRunAt: state.lastAutomationRunAt || `${todayIso}T09:00:00`,
        candidateAlerts: alerts.map((a) => ({
          key: a.key,
          title: bn ? a.titleBn : a.titleEn,
          dueDate: a.dueDate,
          category: a.category,
        })),
        notificationPermission: notifPerm,
      }),
    [state.lastAutomationRunAt, alerts, bn, notifPerm, todayIso],
  );

  const reservations = state.stockReservations || [];
  const corrections = (state.smartCorrections || []) as SmartCorrectionRecord[];
  const samples = state.predictionSamples || [];

  const healthSnap = useMemo(
    () =>
      buildAutomationHealthSnapshot({
        lastSuccessfulRunAt: state.lastAutomationRunAt || `${todayIso}T09:00:00`,
        corrections,
        failedRulesCount: state.failedAutomationRulesCount || 0,
        stockConflictCount: reservations.filter((r) => r.status === 'reserved' && r.reservedQty <= 0).length,
        notificationPermission: notifPerm,
        lastVerifiedBackupAt: state.lastBackupTime || '',
      }),
    [state.lastAutomationRunAt, state.failedAutomationRulesCount, state.lastBackupTime, corrections, reservations, notifPerm, todayIso],
  );

  const wdEval = useMemo(
    () =>
      wdAnimalId
        ? evaluateSaleWithdrawalSafety({
            animalId: wdAnimalId,
            targetSaleType: wdSaleType,
            healthRecords: state.health,
            vaccinations: state.vaccinations,
            refDate: todayIso,
          })
        : null,
    [wdAnimalId, wdSaleType, state.health, state.vaccinations, todayIso],
  );

  const qrEval = useMemo(
    () =>
      qrInput.trim()
        ? verifyQrTaskScan({
            scannedQrText: qrInput,
            expectedAnimalId: expectedId.trim() || undefined,
            state,
            farmId,
            todayIso,
          })
        : null,
    [qrInput, expectedId, state, farmId, todayIso],
  );

  const shiftHandoff = useMemo(
    () => buildShiftHandoffList(state, farmId, todayIso),
    [state, farmId, todayIso],
  );

  const accReport = useMemo(
    () => evaluatePredictionAccuracy(predMetric, samples),
    [predMetric, samples],
  );

  const filteredKb = useMemo(() => {
    const q = kbQuery.trim().toLowerCase();
    if (!q) return WAVE_KNOWLEDGE_BASE;
    return WAVE_KNOWLEDGE_BASE.filter(
      (k) =>
        k.titleBn.toLowerCase().includes(q) ||
        k.titleEn.toLowerCase().includes(q) ||
        k.summaryBn.toLowerCase().includes(q) ||
        k.summaryEn.toLowerCase().includes(q),
    );
  }, [kbQuery]);

  const filteredDiseases = useMemo(() => {
    const q = kbQuery.trim().toLowerCase();
    if (!q) return WAVE_DISEASE_REFERENCES;
    return WAVE_DISEASE_REFERENCES.filter(
      (d) => d.nameBn.toLowerCase().includes(q) || d.nameEn.toLowerCase().includes(q),
    );
  }, [kbQuery]);

  const linkedSchedule = useMemo(
    () => generateLinkedHealthSchedule(state, farmId, linkedCfg, todayIso),
    [state, farmId, linkedCfg, todayIso],
  );

  const parsedVoice = useMemo(
    () =>
      parseBengaliSmartEntry(
        voiceInput,
        farmAnimals.map((a) => a.name).filter(Boolean),
        todayIso,
      ),
    [voiceInput, farmAnimals, todayIso],
  );

  const dentalEst = useMemo(
    () => estimateAgeFromDentalPairs(dentalPairs, todayIso),
    [dentalPairs, todayIso],
  );

  const dqIssues = useMemo(
    () => runDataQualityAudit(state, farmId, todayIso),
    [state, farmId, todayIso],
  );

  const clusters24 = useMemo(
    () => detectDiseaseClusters(state.health.filter((h) => h.farmId === farmId), farmAnimals, 24, 2, todayIso),
    [state.health, farmId, farmAnimals, todayIso],
  );

  const cash7 = useMemo(
    () => predictCashShortage(state, farmId, 7, todayIso),
    [state, farmId, todayIso],
  );

  const cash30 = useMemo(
    () => predictCashShortage(state, farmId, 30, todayIso),
    [state, farmId, todayIso],
  );

  const briefing = useMemo(
    () => buildMorningBriefingAndNightReport(state, farmId, todayIso),
    [state, farmId, todayIso],
  );

  const customRuleEval = useMemo(
    () =>
      evaluateCustomAutomationRule(
        {
          id: 'RULE-STOCK-LOW',
          titleBn: 'খাদ্যের স্টক সতর্কতা',
          titleEn: 'Feed stock alert',
          trigger: 'stock_days_below',
          threshold: ruleThreshold,
          enabled: true,
          actionSummaryBn: 'Shopping List আপডেট',
          actionSummaryEn: 'Update Shopping List',
          safetyLocked: true,
        },
        state,
        farmId,
        todayIso,
      ),
    [ruleThreshold, state, farmId, todayIso],
  );

  const tabItems: Array<{ id: AutoTab; bn: string; en: string; Icon: typeof Activity }> = [
    { id: 'monitor', bn: '১৩৮ মনিটরিং', en: '138 Monitor', Icon: Activity },
    { id: 'linked_health', bn: '১১৩–১৩০ টিকা ও কৃমি', en: '113–130 Linked Health', Icon: CalendarDays },
    { id: 'brain_voice', bn: 'ব্রেইন ও ভয়েস', en: 'Brain & Voice', Icon: Brain },
    { id: 'preview', bn: '১৩১ প্রিভিউ', en: '131 Preview', Icon: Play },
    { id: 'corrections', bn: '১৩২ সংশোধন', en: '132 Correction', Icon: FileEdit },
    { id: 'stock_wd', bn: '১৩৪-১৩৫ স্টক ও WD', en: '134-135 Stock/WD', Icon: PackageCheck },
    { id: 'qr_handoff', bn: '১৩৬ QR ও হ্যান্ডঅফ', en: '136 QR/Handoff', Icon: QrCode },
    { id: 'accuracy', bn: '১৩৭ নির্ভুলতা', en: '137 Accuracy', Icon: TrendingUp },
    { id: 'knowledge', bn: 'জ্ঞানভাণ্ডার ২০২১', en: 'Wave 2021 KB', Icon: BookOpen },
  ];

  const handleRunRecovery = () => {
    onUpdateState((prev) => ({
      ...prev,
      lastAutomationRunAt: nowDhakaIso(),
    }));
    onNotify(bn ? 'রিকভারি ও মনিটরিং চেক সম্পন্ন (Idempotent)' : 'Recovery check completed (idempotent)');
  };

  const handleReserveStock = () => {
    const result = reserveStockFefo({
      groupKey: resGroupKey.trim() || 'GROUP-1',
      itemName: resItemName.trim(),
      requestedQty: resQty,
      inventory: state.inventory.filter((i) => i.farmId === farmId),
      existingReservations: reservations,
      todayIso,
    });
    if (result.allocations.length > 0) {
      onUpdateState((prev) => ({
        ...prev,
        stockReservations: [...result.allocations, ...(prev.stockReservations || [])],
      }));
    }
    onNotify(
      result.shortageQty > 0
        ? bn
          ? `রিজার্ভ: ${result.reservedQty}টি | ঘাটতি: ${result.shortageQty}টি`
          : `Reserved: ${result.reservedQty} | Shortage: ${result.shortageQty}`
        : result.allocations.length > 0
          ? bn
            ? `FEFO অনুযায়ী ${result.reservedQty}টি ডোজ রিজার্ভ হয়েছে`
            : `Reserved ${result.reservedQty} unit(s) via FEFO`
          : bn
            ? 'ডুপ্লিকেট বা পর্যাপ্ত নতুন লট নেই'
            : 'Already reserved or no matching unexpired lot',
    );
  };

  const handleSubmitCorrection = () => {
    if (!corrRecordId.trim() || !corrReason.trim()) {
      onNotify(bn ? 'রেকর্ড ID ও সংশোধনের কারণ লিখুন' : 'Enter record ID and correction reason');
      return;
    }
    const exec = () => {
      const entry = createSmartCorrection({
        farmId,
        module: corrModule,
        originalRecordId: corrRecordId.trim(),
        originalSnapshot: { note: 'immutable_original_ref' },
        correctedFields: { stockDeltaQty: corrStockDelta, costDeltaBdt: corrCostDelta },
        reason: corrReason.trim(),
        stockDeltaQty: corrStockDelta,
        costDeltaBdt: corrCostDelta,
        pinVerified: true,
        createdByRole: state.security.activeRole,
      });
      onUpdateState((prev) => {
        const res = appendSmartCorrectionIdempotent(
          (prev.smartCorrections || []) as SmartCorrectionRecord[],
          entry,
        );
        return res.applied ? { ...prev, smartCorrections: res.list } : prev;
      });
      setCorrReason('');
      setCorrRecordId('');
      onNotify(
        entry.requiresApproval
          ? bn
            ? 'সংশোধন যুক্ত হয়েছে (ভেট/অ্যাডমিন অনুমোদন প্রয়োজন)'
            : 'Amendment logged (pending approval)'
          : bn
            ? 'সংশোধন যুক্ত হয়েছে ও মূল রেকর্ড অপরিবর্তিত আছে'
            : 'Amendment saved (original immutable)',
      );
    };
    if (onRequestProtectedPin) {
      onRequestProtectedPin(bn ? 'স্মার্ট সংশোধন সংরক্ষণ (PIN যাচাই)' : 'Save Smart Correction', exec);
    } else {
      exec();
    }
  };

  const handleAddSample = () => {
    onUpdateState((prev) => ({
      ...prev,
      predictionSamples: [
        {
          id: `PRED-${Date.now().toString(36)}`,
          metric: predMetric,
          predicted: Number(predVal) || 0,
          actual: Number(actualVal) || 0,
          date: todayIso,
        },
        ...(prev.predictionSamples || []),
      ].slice(0, 120),
    }));
    onNotify(bn ? 'তুলনামূলক স্যাম্পল সংরক্ষিত হয়েছে' : 'Comparison sample saved');
  };

  return (
    <div className="space-y-4">
      <div
        className="rounded-2xl border p-4"
        style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h1 className="text-lg font-bold">
              {bn ? 'স্মার্ট অটোমেশন কন্ট্রোল ও জ্ঞানভাণ্ডার' : 'Smart Automation Control & Knowledge Base'}
            </h1>
            <p className="text-xs mt-0.5" style={{ color: 'var(--m3-on-surface-variant)' }}>
              {bn
                ? 'সেকশন ১৩১–১৩৮ · Wave Foundation ২০২১ রেফারেন্স লাইব্রেরি (অটো-প্রেসক্রিপশন বন্ধ)'
                : 'Sections 131–138 · Wave Foundation 2021 Reference Library (no auto-prescription)'}
            </p>
          </div>
          <span
            className="text-xs font-semibold px-2.5 py-1 rounded-full"
            style={{
              backgroundColor:
                healthSnap.overallStatus === 'healthy'
                  ? '#DCFCE7'
                  : healthSnap.overallStatus === 'attention'
                    ? '#FEF3C7'
                    : 'var(--m3-error-container)',
              color:
                healthSnap.overallStatus === 'healthy'
                  ? '#166534'
                  : healthSnap.overallStatus === 'attention'
                    ? '#92400E'
                    : 'var(--m3-error)',
            }}
          >
            {healthSnap.overallStatus.toUpperCase()}
          </span>
        </div>

        <div className="flex flex-wrap gap-1.5 mt-3">
          {tabItems.map(({ id, bn: lbn, en: len, Icon }) => {
            const active = tab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border cursor-pointer"
                style={{
                  backgroundColor: active ? 'var(--m3-primary)' : 'var(--m3-background)',
                  color: active ? 'var(--m3-on-primary)' : 'var(--m3-on-surface)',
                  borderColor: active ? 'var(--m3-primary)' : 'var(--m3-outline)',
                }}
              >
                <Icon className="w-3.5 h-3.5" />
                {bn ? lbn : len}
              </button>
            );
          })}
        </div>
      </div>

      {/* 138 Monitoring + 133 Missed Reminder Recovery */}
      {tab === 'monitor' && (
        <div className="space-y-4">
          <div
            className="rounded-2xl border p-4 space-y-3"
            style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-bold text-sm flex items-center gap-1.5">
                <Clock className="w-4 h-4" />
                {bn ? '১৩৩. মিসড রিমাইন্ডার রিকভারি সারসংক্ষেপ' : '133. Missed Reminder Recovery Summary'}
              </h2>
              <button
                type="button"
                onClick={handleRunRecovery}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer"
                style={{ backgroundColor: 'var(--m3-primary)', color: 'var(--m3-on-primary)' }}
              >
                <RefreshCw className="w-3.5 h-3.5" />
                {bn ? 'পুনরায় চালান' : 'Re-run Now'}
              </button>
            </div>
            <p className="text-xs">{bn ? recovery.bannerTextBn : recovery.bannerTextEn}</p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
              <div className="rounded-xl border p-2.5" style={{ borderColor: 'var(--m3-outline)' }}>
                <div style={{ color: 'var(--m3-on-surface-variant)' }}>{bn ? 'সর্বশেষ সফল রান' : 'Last Run'}</div>
                <div className="font-semibold mt-0.5">{healthSnap.lastSuccessfulRunAt.slice(0, 16)}</div>
              </div>
              <div className="rounded-xl border p-2.5" style={{ borderColor: 'var(--m3-outline)' }}>
                <div style={{ color: 'var(--m3-on-surface-variant)' }}>{bn ? 'অনুমোদন বাকি' : 'Pending Approvals'}</div>
                <div className="font-semibold mt-0.5">{healthSnap.pendingApprovalsCount}</div>
              </div>
              <div className="rounded-xl border p-2.5" style={{ borderColor: 'var(--m3-outline)' }}>
                <div style={{ color: 'var(--m3-on-surface-variant)' }}>{bn ? 'নোটিফিকেশন অনুমতি' : 'Notifications'}</div>
                <div className="font-semibold mt-0.5">{healthSnap.notificationPermission}</div>
              </div>
              <div className="rounded-xl border p-2.5" style={{ borderColor: 'var(--m3-outline)' }}>
                <div style={{ color: 'var(--m3-on-surface-variant)' }}>{bn ? 'সর্বশেষ ব্যাকআপ' : 'Last Backup'}</div>
                <div className="font-semibold mt-0.5">
                  {healthSnap.lastVerifiedBackupAt ? healthSnap.lastVerifiedBackupAt.slice(0, 16) : bn ? 'নেই' : 'None'}
                </div>
              </div>
            </div>
            {healthSnap.directFixes.length > 0 && (
              <div className="space-y-1.5">
                <div className="text-xs font-semibold">{bn ? 'সরাসরি সমাধান লিংক' : 'Direct Fix Links'}</div>
                <div className="flex flex-wrap gap-2">
                  {healthSnap.directFixes.map((fix, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => onNavigate(fix.targetSection as NavSection)}
                      className="text-xs px-3 py-1.5 rounded-xl border cursor-pointer"
                      style={{ borderColor: 'var(--m3-outline)' }}
                    >
                      {bn ? fix.labelBn : fix.labelEn} →
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Part T (113–130) Linked Vaccination & Deworming System */}
      {tab === 'linked_health' && (
        <div className="space-y-4">
          <div
            className="rounded-2xl border p-4 space-y-3"
            style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}
          >
            <h2 className="font-bold text-sm">
              {bn ? '১১৩–১৩০. সংযুক্ত টিকা ও কৃমিনাশক সময়সূচি সেটিংস' : '113–130. Linked Vaccination & Deworming Settings'}
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
              <label className="space-y-1">
                <span>{bn ? 'টিকার আগাম স্মরণ (দিন)' : 'Vaccine Lead (d)'}</span>
                <input
                  type="number"
                  value={linkedCfg.vaccineLeadDays}
                  onChange={(e) => setLinkedCfg({ ...linkedCfg, vaccineLeadDays: Math.max(1, Number(e.target.value) || 30) })}
                  className="w-full rounded-xl border px-2.5 py-1.5"
                  style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
                />
              </label>
              <label className="space-y-1">
                <span>{bn ? 'টিকার আগে কৃমি পর্যালোচনা (দিন)' : 'Pre-Vac Review (d)'}</span>
                <input
                  type="number"
                  value={linkedCfg.preVaccineDewormReviewDays}
                  onChange={(e) => setLinkedCfg({ ...linkedCfg, preVaccineDewormReviewDays: Math.max(1, Number(e.target.value) || 15) })}
                  className="w-full rounded-xl border px-2.5 py-1.5"
                  style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
                />
              </label>
              <label className="space-y-1">
                <span>{bn ? 'বাচ্চা ছাগল (মাস)' : 'Kid Interval (mo)'}</span>
                <input
                  type="number"
                  value={linkedCfg.kidDewormReviewMonths}
                  onChange={(e) => setLinkedCfg({ ...linkedCfg, kidDewormReviewMonths: Math.max(1, Number(e.target.value) || 1) })}
                  className="w-full rounded-xl border px-2.5 py-1.5"
                  style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
                />
              </label>
              <label className="space-y-1">
                <span>{bn ? 'প্রাপ্তবয়স্ক (মাস)' : 'Adult Interval (mo)'}</span>
                <input
                  type="number"
                  value={linkedCfg.adultDewormReviewMonths}
                  onChange={(e) => setLinkedCfg({ ...linkedCfg, adultDewormReviewMonths: Math.max(1, Number(e.target.value) || 2) })}
                  className="w-full rounded-xl border px-2.5 py-1.5"
                  style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
                />
              </label>
            </div>
            <div className="text-xs flex flex-wrap gap-3" style={{ color: 'var(--m3-on-surface-variant)' }}>
              <span>{bn ? 'মোট সক্রিয় কাজ' : 'Active Tasks'}: <strong>{linkedSchedule.tasks.length}</strong></span>
              <span>{bn ? 'গ্রুপ রিমাইন্ডার' : 'Groups'}: <strong>{linkedSchedule.groups.length}</strong></span>
              <span>{bn ? 'ডুপ্লিকেট একত্রিত' : 'Duplicates Merged'}: <strong>{linkedSchedule.duplicatesMergedCount}</strong></span>
              <span>{bn ? 'দৈনিক সময়' : 'Daily Target'}: <strong>12:00 PM Asia/Dhaka</strong></span>
            </div>
          </div>

          <div
            className="rounded-2xl border p-4 space-y-2 text-xs"
            style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}
          >
            <h3 className="font-bold text-sm">{bn ? '১২৩. সম্মিলিত স্বাস্থ্য ক্যালেন্ডার (সংযুক্ত টিকা ও কৃমি)' : '123. Unified Health Calendar'}</h3>
            {linkedSchedule.tasks.length === 0 ? (
              <div style={{ color: 'var(--m3-on-surface-variant)' }}>
                {bn ? 'কোনো সক্রিয় পশুর নির্ধারিত টিকা বা কৃমিনাশক পর্যালোচনা নেই।' : 'No pending linked vaccination or deworming review tasks.'}
              </div>
            ) : (
              linkedSchedule.tasks.slice(0, 15).map((t) => (
                <div key={t.key} className="rounded-xl border p-2.5 flex flex-wrap justify-between gap-2" style={{ borderColor: 'var(--m3-outline)' }}>
                  <div>
                    <div className="font-semibold">
                      {t.animalName} ({t.animalId}) · {t.taskKind === 'vaccination' ? '💉' : '🟣'} {bn ? t.noteBn : t.noteEn}
                    </div>
                    <div style={{ color: 'var(--m3-on-surface-variant)' }}>
                      {bn ? 'তারিখ' : 'Due'}: {t.dueDate} · {t.requiresVetReview ? 'Veterinary Review Required' : t.status}
                    </div>
                  </div>
                  <span className="font-semibold">{t.status.toUpperCase()}</span>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* Central Farm Brain: Voice Parser, Dental Age, Data Quality, Clusters, Cash Shortage, Custom Rule */}
      {tab === 'brain_voice' && (
        <div className="space-y-4">
          <div
            className="rounded-2xl border p-4 space-y-2 text-xs"
            style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}
          >
            <h2 className="font-bold text-sm">{bn ? '৮৪–৮৫. দৈনিক সকাল/রাতের ব্রিফিং (বাস্তব ডেটা)' : '84–85. Daily Morning & Night Briefing'}</h2>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <div className="rounded-xl border p-2" style={{ borderColor: 'var(--m3-outline)' }}>{bn ? 'মোট সক্রিয়' : 'Active'}: <strong>{briefing.totalActive}</strong></div>
              <div className="rounded-xl border p-2" style={{ borderColor: 'var(--m3-outline)' }}>{bn ? 'গর্ভবতী' : 'Pregnant'}: <strong>{briefing.pregnantCount}</strong></div>
              <div className="rounded-xl border p-2" style={{ borderColor: 'var(--m3-outline)' }}>{bn ? 'অসুস্থ/কোয়ারেন্টাইন' : 'Sick/Quar.'}: <strong>{briefing.sickCount}</strong></div>
              <div className="rounded-xl border p-2" style={{ borderColor: 'var(--m3-outline)' }}>{bn ? 'নবজাতক' : 'Newborn'}: <strong>{briefing.newbornCount}</strong></div>
            </div>
            <div style={{ color: 'var(--m3-on-surface-variant)' }}>
              {bn ? 'আজকের আয়' : 'Income Today'}: ৳{briefing.incomeTodayBdt} · {bn ? 'ব্যয়' : 'Expense'}: ৳{briefing.expenseTodayBdt} · {bn ? 'কাজ সম্পন্ন/বাকি' : 'Tasks Done/Pending'}: {briefing.completedTasksToday}/{briefing.pendingTasksToday}
            </div>
          </div>

          <div
            className="rounded-2xl border p-4 space-y-2 text-xs"
            style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}
          >
            <h2 className="font-bold text-sm">{bn ? '৮২. বাংলা স্মার্ট ভয়েস / টেক্সট এন্ট্রি পার্সার (A08, A46)' : '82. Bengali Smart Voice/Text Entry Parser'}</h2>
            <input
              value={voiceInput}
              onChange={(e) => setVoiceInput(e.target.value)}
              className="w-full rounded-xl border px-3 py-2"
              style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
            />
            <div className="flex flex-wrap gap-1.5">
              {[
                'আজ রানীর ওজন ২২ কেজি ৫০০ গ্রাম হয়েছে',
                'আজ ৩ হাজার টাকা দিয়ে ৫০ কেজি ভুট্টা কিনেছি',
                'আজ সোনা দুইটা বাচ্চা দিয়েছে, একটা ছেলে একটা মেয়ে',
              ].map((sample) => (
                <button
                  key={sample}
                  type="button"
                  onClick={() => setVoiceInput(sample)}
                  className="px-2.5 py-1 rounded-lg border cursor-pointer"
                  style={{ borderColor: 'var(--m3-outline)' }}
                >
                  {sample}
                </button>
              ))}
            </div>
            <pre className="rounded-xl border p-2.5 overflow-x-auto text-[11px]" style={{ borderColor: 'var(--m3-outline)' }}>
              {JSON.stringify(parsedVoice, null, 2)}
            </pre>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div className="rounded-2xl border p-4 space-y-2" style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}>
              <h3 className="font-bold text-sm">{bn ? '১৩. দাঁত থেকে বয়স অনুমান (Wave পৃ.১৫)' : '13. Dental Age Estimator'}</h3>
              <select
                value={dentalPairs}
                onChange={(e) => setDentalPairs(Number(e.target.value) as 0 | 1 | 2 | 3 | 4)}
                className="w-full rounded-xl border px-3 py-2"
                style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
              >
                <option value={0}>0 pairs (milk teeth)</option>
                <option value={1}>1st pair (14–16 mo)</option>
                <option value={2}>2nd pair (18–21 mo)</option>
                <option value={3}>3rd pair (26–28 mo)</option>
                <option value={4}>4th pair (~3 yrs)</option>
              </select>
              <div>{dentalEst.ageMinMonths}–{dentalEst.ageMaxMonths} mo · {dentalEst.weightRefKg}</div>
              <div style={{ color: 'var(--m3-on-surface-variant)' }}>{bn ? dentalEst.uncertaintyNoteBn : dentalEst.uncertaintyNoteEn}</div>
            </div>

            <div className="rounded-2xl border p-4 space-y-2" style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}>
              <h3 className="font-bold text-sm">{bn ? '৭৩. নগদ ঘাটতির পূর্বাভাস (৭/৩০ দিন)' : '73. Cash Shortage Forecast'}</h3>
              <div>7d: ৳{cash7.projectedBalanceBdt} {cash7.isShortageRisk ? `(Shortage ৳${cash7.shortageBdt})` : '(OK)'}</div>
              <div>30d: ৳{cash30.projectedBalanceBdt} {cash30.isShortageRisk ? `(Shortage ৳${cash30.shortageBdt})` : '(OK)'}</div>
              <h4 className="font-bold pt-1">{bn ? '৮৮. কাস্টম রুল টেস্ট' : '88. Custom Rule Tester'}</h4>
              <div className="flex items-center gap-2">
                <span>{bn ? 'খাদ্য সীমা (দিন):' : 'Min days:'}</span>
                <input
                  type="number"
                  value={ruleThreshold}
                  onChange={(e) => setRuleThreshold(Math.max(1, Number(e.target.value) || 7))}
                  className="w-20 rounded-lg border px-2 py-1"
                  style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
                />
              </div>
              <div>{bn ? customRuleEval.detailBn : customRuleEval.detailEn}</div>
            </div>
          </div>

          <div
            className="rounded-2xl border p-4 space-y-2 text-xs"
            style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}
          >
            <h3 className="font-bold text-sm">{bn ? '৮৬–৮৭ ও ৩৬. তথ্যের মান ও রোগের ক্লাস্টার' : '86–87 & 36. Data Quality & Disease Clusters'}</h3>
            <div>{bn ? 'শনাক্তকৃত ডেটা সমস্যা' : 'Data quality issues'}: <strong>{dqIssues.length}</strong> · {bn ? '২৪ ঘণ্টায় রোগের ক্লাস্টার' : '24h disease clusters'}: <strong>{clusters24.length}</strong></div>
            {dqIssues.slice(0, 6).map((issue) => (
              <div key={issue.id} className="rounded-lg border px-2.5 py-1.5" style={{ borderColor: 'var(--m3-outline)' }}>
                [{issue.severity.toUpperCase()}] {bn ? issue.messageBn : issue.messageEn}
              </div>
            ))}
            {clusters24.map((cl, i) => (
              <div key={i} className="rounded-lg border border-amber-400 px-2.5 py-1.5 text-amber-800">
                {bn ? cl.noteBn : cl.noteEn}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 131 Rule Change Dry-Run Preview */}
      {tab === 'preview' && (
        <div
          className="rounded-2xl border p-4 space-y-3"
          style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}
        >
          <h2 className="font-bold text-sm">
            {bn ? '১৩১. ৩০ দিনের অটোমেশন প্রিভিউ (Dry-Run Copy)' : '131. 30-Day Rule Change Dry-Run Preview'}
          </h2>
          <p className="text-xs" style={{ color: 'var(--m3-on-surface-variant)' }}>
            {bn
              ? 'লাইভ ডেটায় কোনো পরিবর্তন না করেই পরবর্তী ৩০ দিনের সম্ভাব্য প্রভাব দেখুন।'
              : 'Simulate next 30-day task shifts, conflicts, and budget without touching live records.'}
          </p>
          <div className="grid grid-cols-2 gap-3 text-xs">
            <label className="space-y-1 block">
              <span>{bn ? 'তারিখ পরিবর্তন (দিন)' : 'Shift Interval (days)'}</span>
              <input
                type="number"
                value={shiftDays}
                onChange={(e) => setShiftDays(Number(e.target.value) || 0)}
                className="w-full rounded-xl border px-3 py-2"
                style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
              />
            </label>
            <label className="space-y-1 block">
              <span>{bn ? 'লিড উইন্ডো (দিন)' : 'Lead Window (days)'}</span>
              <input
                type="number"
                value={leadDays}
                onChange={(e) => setLeadDays(Number(e.target.value) || 30)}
                className="w-full rounded-xl border px-3 py-2"
                style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
              />
            </label>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() =>
                setPreviewResult(
                  previewRuleChange30Days(
                    state,
                    farmId,
                    {
                      id: `PROP-${Date.now()}`,
                      ruleNameBn: 'টিকা রিমাইন্ডার প্রিভিউ',
                      ruleNameEn: 'Vaccine Reminder Preview',
                      intervalDaysAdjustment: shiftDays,
                      leadDaysOverride: leadDays,
                    },
                    todayIso,
                  ),
                )
              }
              className="px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer"
              style={{ backgroundColor: 'var(--m3-primary)', color: 'var(--m3-on-primary)' }}
            >
              {bn ? 'ড্রাই-রান প্রিভিউ দেখুন' : 'Run Dry-Run Preview'}
            </button>
            {previewResult && (
              <button
                type="button"
                onClick={() => {
                  setPreviewResult(null);
                  onNotify(bn ? 'বাতিল হয়েছে — লাইভ ডেটা অপরিবর্তিত' : 'Canceled — live data untouched');
                }}
                className="px-4 py-2 rounded-xl text-xs font-semibold border cursor-pointer"
                style={{ borderColor: 'var(--m3-outline)' }}
              >
                {bn ? 'বাতিল করুন' : 'Cancel Preview'}
              </button>
            )}
          </div>
          {previewResult && (
            <div className="rounded-xl border p-3 text-xs space-y-1.5" style={{ borderColor: 'var(--m3-outline)' }}>
              <div className="font-semibold">
                {bn ? 'ফলাফল (লাইভ ডেটায় প্রয়োগ হয়নি)' : 'Preview Output (appliedToLiveData = false)'}
              </div>
              <div>
                {bn ? 'নতুন টাস্ক' : 'Created'}: {previewResult.createdTasks.length} ·{' '}
                {bn ? 'পরিবর্তিত' : 'Changed'}: {previewResult.changedTasks.length} ·{' '}
                {bn ? 'বাতিল' : 'Canceled'}: {previewResult.canceledTasks.length}
              </div>
              <div>
                {bn ? 'প্রভাবিত পশু' : 'Affected animals'}: {previewResult.affectedAnimalIds.length} ·{' '}
                {bn ? 'সম্ভাব্য বাজেট' : 'Est. budget'}: ৳{previewResult.estimatedBudgetBdt}
              </div>
              {previewResult.conflictNotes.map((c, i) => (
                <div key={i} className="text-amber-700 flex items-center gap-1">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                  <span>{c}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 132 Smart Correction */}
      {tab === 'corrections' && (
        <div
          className="rounded-2xl border p-4 space-y-3"
          style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}
        >
          <h2 className="font-bold text-sm">
            {bn ? '১৩২. স্মার্ট সংশোধন (মূল রেকর্ড অক্ষুণ্ণ রেখে)' : '132. Smart Correction (Immutable Original)'}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
            <select
              value={corrModule}
              onChange={(e) => setCorrModule(e.target.value as SmartCorrectionRecord['module'])}
              className="rounded-xl border px-3 py-2"
              style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
            >
              <option value="feed">Feed</option>
              <option value="inventory">Inventory</option>
              <option value="finance">Finance</option>
              <option value="health">Health (Approval Required)</option>
              <option value="vaccination">Vaccination (Approval Required)</option>
              <option value="weight">Weight</option>
            </select>
            <input
              value={corrRecordId}
              onChange={(e) => setCorrRecordId(e.target.value)}
              placeholder={bn ? 'মূল রেকর্ড ID' : 'Original Record ID'}
              className="rounded-xl border px-3 py-2"
              style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
            />
            <input
              type="number"
              value={corrStockDelta}
              onChange={(e) => setCorrStockDelta(Number(e.target.value) || 0)}
              placeholder="Stock delta (+/-)"
              className="rounded-xl border px-3 py-2"
              style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
            />
            <input
              type="number"
              value={corrCostDelta}
              onChange={(e) => setCorrCostDelta(Number(e.target.value) || 0)}
              placeholder="Cost delta BDT (+/-)"
              className="rounded-xl border px-3 py-2"
              style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
            />
          </div>
          <input
            value={corrReason}
            onChange={(e) => setCorrReason(e.target.value)}
            placeholder={bn ? 'সংশোধনের কারণ (আবশ্যক)' : 'Reason for correction (required)'}
            className="w-full rounded-xl border px-3 py-2 text-xs"
            style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
          />
          <button
            type="button"
            onClick={handleSubmitCorrection}
            className="px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer"
            style={{ backgroundColor: 'var(--m3-primary)', color: 'var(--m3-on-primary)' }}
          >
            {bn ? 'সংশোধন এন্ট্রি যোগ করুন' : 'Log Amendment Entry'}
          </button>
          <div className="space-y-1.5 text-xs">
            {corrections.slice(0, 8).map((c) => (
              <div key={c.id} className="rounded-xl border p-2.5 flex justify-between gap-2" style={{ borderColor: 'var(--m3-outline)' }}>
                <div>
                  <div className="font-semibold">
                    [{c.module}] {c.originalRecordId} — {c.reason}
                  </div>
                  <div style={{ color: 'var(--m3-on-surface-variant)' }}>
                    Stock Δ: {c.stockDeltaQty} · Cost Δ: ৳{c.costDeltaBdt} · {c.createdAt.slice(0, 16)}
                  </div>
                </div>
                <span className="font-semibold">{c.approvalStatus}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 134 FEFO Stock Reservation & 135 Withdrawal Safety */}
      {tab === 'stock_wd' && (
        <div className="space-y-4">
          <div
            className="rounded-2xl border p-4 space-y-3"
            style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}
          >
            <h2 className="font-bold text-sm">
              {bn ? '১৩৪. অটো স্টক রিজার্ভেশন (FEFO — আগে মেয়াদ আগে ব্যবহার)' : '134. Automatic FEFO Stock Reservation'}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
              <input
                value={resGroupKey}
                onChange={(e) => setResGroupKey(e.target.value)}
                placeholder="Group Key"
                className="rounded-xl border px-3 py-2"
                style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
              />
              <input
                value={resItemName}
                onChange={(e) => setResItemName(e.target.value)}
                placeholder={bn ? 'টিকা/ওষুধের নাম' : 'Item Name'}
                className="rounded-xl border px-3 py-2"
                style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
              />
              <input
                type="number"
                value={resQty}
                onChange={(e) => setResQty(Math.max(0, Number(e.target.value) || 0))}
                className="rounded-xl border px-3 py-2"
                style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
              />
            </div>
            <button
              type="button"
              onClick={handleReserveStock}
              className="px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer"
              style={{ backgroundColor: 'var(--m3-primary)', color: 'var(--m3-on-primary)' }}
            >
              {bn ? 'FEFO ডোজ রিজার্ভ করুন' : 'Reserve via FEFO'}
            </button>
            <div className="space-y-1.5 text-xs">
              {reservations.slice(0, 8).map((r) => (
                <div key={r.id} className="rounded-xl border p-2.5 flex justify-between" style={{ borderColor: 'var(--m3-outline)' }}>
                  <span>
                    {r.groupKey} · {r.itemName} (Exp: {r.expiryDate})
                  </span>
                  <span className="font-semibold">
                    {r.reservedQty} {r.status}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div
            className="rounded-2xl border p-4 space-y-3"
            style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}
          >
            <h2 className="font-bold text-sm flex items-center gap-1.5">
              <ShieldAlert className="w-4 h-4" />
              {bn ? '১৩৫. উইথড্রয়াল পিরিয়ড বিক্রয় নিরাপত্তা চেকার' : '135. Withdrawal Period Sale Safety Guard'}
            </h2>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <select
                value={wdAnimalId}
                onChange={(e) => setWdAnimalId(e.target.value)}
                className="rounded-xl border px-3 py-2"
                style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
              >
                <option value="">{bn ? 'পশু নির্বাচন করুন' : 'Select Animal'}</option>
                {farmAnimals.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name} ({a.id})
                  </option>
                ))}
              </select>
              <select
                value={wdSaleType}
                onChange={(e) => setWdSaleType(e.target.value as 'meat' | 'milk' | 'egg' | 'live_animal')}
                className="rounded-xl border px-3 py-2"
                style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
              >
                <option value="meat">{bn ? 'মাংস / বিক্রি' : 'Meat / Sale'}</option>
                <option value="milk">{bn ? 'দুধ' : 'Milk'}</option>
                <option value="egg">{bn ? 'ডিম' : 'Egg'}</option>
                <option value="live_animal">{bn ? 'জীবন্ত পশু' : 'Live Animal'}</option>
              </select>
            </div>
            {wdEval && (
              <div
                className="rounded-xl border p-3 text-xs space-y-1"
                style={{
                  borderColor:
                    wdEval.status === 'safe' ? '#16A34A' : wdEval.status === 'review_unknown_withdrawal' ? '#D97706' : 'var(--m3-error)',
                }}
              >
                <div className="font-semibold flex items-center gap-1.5">
                  {wdEval.status === 'safe' ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  ) : (
                    <AlertTriangle className="w-4 h-4 text-amber-600" />
                  )}
                  {bn ? wdEval.summaryBn : wdEval.summaryEn}
                </div>
                {wdEval.blockingItems.map((b, i) => (
                  <div key={i}>
                    • {b.productName} ({b.lastAdministeredDate}) —{' '}
                    {b.reason === 'unknown_withdrawal'
                      ? bn
                        ? 'অজানা (শূন্য ধরা হয়নি)'
                        : 'Unknown (never 0)'
                      : `${b.daysRemaining}d left (safe after ${b.safeAfterDate})`}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* 136 QR Verification & Shift Handoff */}
      {tab === 'qr_handoff' && (
        <div
          className="rounded-2xl border p-4 space-y-3"
          style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}
        >
          <h2 className="font-bold text-sm flex items-center gap-1.5">
            <ClipboardCheck className="w-4 h-4" />
            {bn ? '১৩৬. Read-Only QR টাস্ক যাচাই ও শিফট হ্যান্ডঅফ' : '136. Read-Only QR Verification & Shift Handoff'}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
            <input
              value={qrInput}
              onChange={(e) => setQrInput(e.target.value)}
              placeholder={bn ? 'স্ক্যানকৃত QR / পশুর ID (যেমন TAF-GT-000001)' : 'Scanned QR / Animal ID'}
              className="rounded-xl border px-3 py-2"
              style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
            />
            <input
              value={expectedId}
              onChange={(e) => setExpectedId(e.target.value)}
              placeholder={bn ? 'প্রত্যাশিত ID (ঐচ্ছিক যাচাই)' : 'Expected ID (optional)'}
              className="rounded-xl border px-3 py-2"
              style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
            />
          </div>
          {qrEval && (
            <div className="rounded-xl border p-3 text-xs space-y-1" style={{ borderColor: 'var(--m3-outline)' }}>
              <div className="font-semibold">{bn ? qrEval.warningBn : qrEval.warningEn}</div>
              <div>
                {bn ? 'পশু' : 'Animal'}: {qrEval.matchedAnimalName || '-'} ({qrEval.matchedAnimalId || '-'}) ·{' '}
                {qrEval.lastRecordSummary}
              </div>
              <div>{bn ? 'আজকের কাজ' : "Today's Tasks"}: {qrEval.todayTasks.length} · mutatedTaskState = false</div>
            </div>
          )}
          <div className="rounded-xl border p-3 text-xs space-y-1.5" style={{ borderColor: 'var(--m3-outline)' }}>
            <div className="font-semibold">
              {bn ? 'শিফট হ্যান্ডঅফ তালিকা' : 'End-of-Shift Handoff'} ({shiftHandoff.pendingCount} {bn ? 'বাকি' : 'pending'} /{' '}
              {shiftHandoff.completedCount} {bn ? 'সম্পন্ন' : 'done'})
            </div>
            {shiftHandoff.handoffItems.length === 0 ? (
              <div style={{ color: 'var(--m3-on-surface-variant)' }}>
                {bn ? 'আজকের কোনো অসম্পূর্ণ কাজ বাকি নেই।' : 'No pending handoff tasks for today.'}
              </div>
            ) : (
              shiftHandoff.handoffItems.map((it) => (
                <div key={it.id}>
                  • [{it.priority}] {it.title} ({it.status})
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* 137 Prediction Accuracy */}
      {tab === 'accuracy' && (
        <div
          className="rounded-2xl border p-4 space-y-3"
          style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}
        >
          <h2 className="font-bold text-sm">
            {bn ? '১৩৭. পূর্বাভাসের নির্ভুলতা ও অটো-প্ল্যান গার্ড' : '137. Prediction Accuracy & Auto-Plan Guard'}
          </h2>
          <div className="grid grid-cols-3 gap-2 text-xs">
            <select
              value={predMetric}
              onChange={(e) => setPredMetric(e.target.value as 'weight' | 'feed' | 'cost')}
              className="rounded-xl border px-3 py-2"
              style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
            >
              <option value="weight">Weight</option>
              <option value="feed">Feed</option>
              <option value="cost">Cost</option>
            </select>
            <input
              type="number"
              value={predVal}
              onChange={(e) => setPredVal(Number(e.target.value) || 0)}
              placeholder="Predicted"
              className="rounded-xl border px-3 py-2"
              style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
            />
            <input
              type="number"
              value={actualVal}
              onChange={(e) => setActualVal(Number(e.target.value) || 0)}
              placeholder="Actual"
              className="rounded-xl border px-3 py-2"
              style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
            />
          </div>
          <button
            type="button"
            onClick={handleAddSample}
            className="px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer"
            style={{ backgroundColor: 'var(--m3-primary)', color: 'var(--m3-on-primary)' }}
          >
            {bn ? 'তুলনামূলক স্যাম্পল যোগ করুন' : 'Record Actual vs Predicted'}
          </button>
          <div className="rounded-xl border p-3 text-xs space-y-1" style={{ borderColor: 'var(--m3-outline)' }}>
            <div className="font-semibold">
              {accReport.reliability.toUpperCase()} · MAPE: {accReport.mapePct}% · MAE: {accReport.mae} · n={accReport.sampleCount}
            </div>
            <div>{bn ? accReport.reasonBn : accReport.reasonEn}</div>
            <div>Auto-Plan Allowed: {accReport.autoPlanAllowed ? 'YES' : 'BLOCKED'}</div>
          </div>
        </div>
      )}

      {/* Wave Foundation 2021 Offline Knowledge Base */}
      {tab === 'knowledge' && (
        <div className="space-y-4">
          <div
            className="rounded-2xl border p-4 space-y-3"
            style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-bold text-sm">{WAVE_SOURCE_TITLE}</h2>
              <input
                value={kbQuery}
                onChange={(e) => setKbQuery(e.target.value)}
                placeholder={bn ? 'রোগ, খাদ্য বা দাঁত খুঁজুন...' : 'Search disease, feed, dental...'}
                className="rounded-xl border px-3 py-1.5 text-xs"
                style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
              />
            </div>
            <div className="space-y-2 text-xs">
              {filteredKb.map((k) => (
                <div key={k.id} className="rounded-xl border p-3 space-y-1" style={{ borderColor: 'var(--m3-outline)' }}>
                  <div className="flex flex-wrap items-center justify-between gap-1">
                    <span className="font-semibold">{bn ? k.titleBn : k.titleEn}</span>
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-amber-100 text-amber-900">
                      {k.verificationStatus}
                    </span>
                  </div>
                  <p>{bn ? k.summaryBn : k.summaryEn}</p>
                  <div className="text-[11px]" style={{ color: 'var(--m3-on-surface-variant)' }}>
                    {k.sourcePage} · automationAllowed: false
                  </div>
                  {(k.conflictNoteBn || k.conflictNoteEn) && (
                    <div className="text-amber-700 font-medium">{bn ? k.conflictNoteBn : k.conflictNoteEn}</div>
                  )}
                </div>
              ))}
            </div>
          </div>

          <div
            className="rounded-2xl border p-4 space-y-2 text-xs"
            style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}
          >
            <h3 className="font-bold text-sm">{bn ? 'দাঁত দেখে বয়স নির্ণয় (পৃ.১৫)' : 'Dental Age Reference (p.15)'}</h3>
            {DENTAL_AGE_TABLE.map((row, idx) => (
              <div key={idx} className="flex justify-between border-b py-1" style={{ borderColor: 'var(--m3-outline)' }}>
                <span>{bn ? row.pairBn : row.pairEn}</span>
                <span>
                  {bn ? row.ageRangeBn : row.ageRangeEn} · {row.weightRangeKg}
                </span>
              </div>
            ))}
          </div>

          <div
            className="rounded-2xl border p-4 space-y-2 text-xs"
            style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}
          >
            <h3 className="font-bold text-sm">{bn ? 'দুগ্ধবতী ছাগীর খাদ্য তালিকা (পৃ.১৫)' : 'Lactating Goat Feed Reference (p.15)'}</h3>
            {LACTATION_FEED_TABLE.map((row, idx) => (
              <div key={idx} className="flex flex-wrap justify-between border-b py-1 gap-2" style={{ borderColor: 'var(--m3-outline)' }}>
                <span className="font-semibold">
                  {bn ? row.breedBn : row.breedEn} ({row.weightKg} kg)
                </span>
                <span>
                  Milk: {row.milkOutput} · Grass: {row.greenGrassKg} · Conc: {row.concentrateG}
                </span>
              </div>
            ))}
          </div>

          <div
            className="rounded-2xl border p-4 space-y-2 text-xs"
            style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}
          >
            <h3 className="font-bold text-sm">{bn ? 'রেফারেন্স খাদ্য সূত্র (F1/F2/F3/Milk Replacer/UMS)' : 'Reference Feed Formulas (Non-Automated)'}</h3>
            {WAVE_FEED_FORMULAS.map((f) => (
              <div key={f.id} className="rounded-xl border p-2.5 space-y-1" style={{ borderColor: 'var(--m3-outline)' }}>
                <div className="flex flex-wrap justify-between gap-1 font-semibold">
                  <span>{bn ? f.titleBn : f.titleEn}</span>
                  <span className="text-[10px] text-amber-800">{f.verificationStatus}</span>
                </div>
                {(f.warningBn || f.warningEn) && (
                  <div className="text-red-700 font-medium">{bn ? f.warningBn : f.warningEn}</div>
                )}
                <div style={{ color: 'var(--m3-on-surface-variant)' }}>
                  {f.rows.map((r) => `${bn ? r.ingredientBn : r.ingredientEn}: ${r.valueLabel}`).join(' · ')}
                </div>
              </div>
            ))}
          </div>

          <div
            className="rounded-2xl border p-4 space-y-2 text-xs"
            style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}
          >
            <h3 className="font-bold text-sm">{bn ? 'রোগ ও পরজীবী রেফারেন্স কার্ড (অটো-প্রেসক্রিপশন নিষিদ্ধ)' : 'Disease & Parasite Reference Cards (No Auto-Dosage)'}</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {filteredDiseases.map((d) => (
                <div key={d.id} className="rounded-xl border p-2.5 space-y-0.5" style={{ borderColor: 'var(--m3-outline)' }}>
                  <div className="font-semibold">
                    {bn ? d.nameBn : d.nameEn} <span className="text-[10px] opacity-70">({d.sourcePage})</span>
                  </div>
                  <div>{bn ? d.keySymptomsBn : d.keySymptomsEn}</div>
                  <div style={{ color: 'var(--m3-on-surface-variant)' }}>{bn ? d.preventionBn : d.preventionEn}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
