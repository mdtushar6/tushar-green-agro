import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bot,
  Camera,
  Cpu,
  Mic,
  Send,
  Sparkles,
  Volume2,
  VolumeX,
  WifiOff,
} from 'lucide-react';
import {
  calcDailyFeedRequirement,
  calcFinanceSummary,
  todayDhaka,
} from '../data/farmCalculators';
import { makeId } from '../data/farmStore';
import {
  OFFLINE_QUICK_QUESTIONS_BN,
  OFFLINE_QUICK_QUESTIONS_EN,
  answerOfflineFarmQuery,
  buildDailyFarmAiSummary,
} from '../data/offlineAiEngine';
import type { CustomReminder, FarmStateSnapshot, FarmTask } from '../data/farmTypes';
import { TgaAiThinkingDots } from '../components/TgaBrandSystem';

interface AiAdvisorViewProps {
  state: FarmStateSnapshot;
  onUpdateAiConfig: (provider: 'gemini' | 'grok', model: string) => void;
  onSaveAiHistory: (entry: {
    id: string;
    timestamp: string;
    provider: string;
    model: string;
    prompt: string;
    answer: string;
  }) => void;
  onClearAiHistory: () => void;
  onCreateTaskFromAi: (task: FarmTask) => void;
  onCreateReminderFromAi: (rem: CustomReminder) => void;
  onRecordAiUsage?: (mode: 'offline' | 'online') => void;
}

export function AiAdvisorView({
  state,
  onUpdateAiConfig,
  onSaveAiHistory,
  onClearAiHistory,
  onCreateTaskFromAi,
  onCreateReminderFromAi,
  onRecordAiUsage,
}: AiAdvisorViewProps) {
  const bn = state.language === 'bn';
  const farmId = state.activeFarmId;
  const activeFarm = state.farms.find((f) => f.id === farmId);
  const animals = state.animals.filter((a) => a.farmId === farmId);

  const aiEnabled = state.aiEnabled !== false;
  const [engineMode, setEngineMode] = useState<'offline' | 'online'>('offline');
  const [mode, setMode] = useState<'health' | 'advisor' | 'feed' | 'fodder' | 'expansion'>('health');
  const [prompt, setPrompt] = useState('');
  const [answer, setAnswer] = useState('');
  const [selectedAnimalId, setSelectedAnimalId] = useState('');
  const [includeFarmContext, setIncludeFarmContext] = useState(true);
  const [consentGranted, setConsentGranted] = useState(Boolean(state.aiExternalConsent));
  const [imageData, setImageData] = useState<{
    base64: string;
    mimeType: string;
    name: string;
  } | null>(null);
  const [busy, setBusy] = useState(false);
  const [aiStatus, setAiStatus] = useState<{
    gemini: { configured: boolean; models: string[] };
    grok: { configured: boolean; models: string[] };
  } | null>(null);

  const [taskTitle, setTaskTitle] = useState('');
  const [taskDate, setTaskDate] = useState(todayDhaka());
  const [speaking, setSpeaking] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const dailySummary = useMemo(
    () => buildDailyFarmAiSummary(state, farmId, state.language),
    [state, farmId],
  );

  const quickQuestions = bn ? OFFLINE_QUICK_QUESTIONS_BN : OFFLINE_QUICK_QUESTIONS_EN;

  const toggleReadAloud = (textToSpeak: string) => {
    if (!('speechSynthesis' in window) || !textToSpeak.trim()) return;
    window.speechSynthesis.cancel();
    if (speaking) {
      setSpeaking(false);
      return;
    }
    const utter = new SpeechSynthesisUtterance(textToSpeak);
    utter.lang = bn ? 'bn-BD' : 'en-US';
    utter.rate = state.voiceSpeed ?? 1;
    utter.pitch = state.voicePitch ?? 1;
    utter.onend = () => setSpeaking(false);
    utter.onerror = () => setSpeaking(false);
    setSpeaking(true);
    window.speechSynthesis.speak(utter);
  };

  useEffect(() => {
    fetch('/api/ai/status')
      .then((r) => (r.ok ? r.json() : null))
      .then(setAiStatus)
      .catch(() => setAiStatus(null));
  }, []);

  const buildConsentedContext = (): string => {
    if (!includeFarmContext || !consentGranted) return '';
    const fin = calcFinanceSummary(
      state.finance.filter((f) => f.farmId === farmId),
      animals,
      state.inventory.filter((i) => i.farmId === farmId),
    );
    const feedReq = calcDailyFeedRequirement(animals, state.speciesCatalog);
    const selectedAnimal = animals.find((a) => a.id === selectedAnimalId);
    const selectedHealth = selectedAnimal
      ? state.health.filter((h) => h.animalId === selectedAnimal.id)
      : state.health.filter((h) => h.farmId === farmId && !h.recoveryDate);

    return JSON.stringify(
      {
        farmName: activeFarm?.name || 'Tushar Green Agro',
        totalActiveAnimals: animals.filter(
          (a) => !a.archived && a.status !== 'sold' && a.status !== 'deceased',
        ).length,
        dailyFeedNeed: feedReq,
        financeSummaryBDT: {
          income: fin.totalIncome,
          expense: fin.totalExpense,
          netProfit: fin.netProfit,
          assets: fin.totalFarmAssets,
        },
        selectedAnimal: selectedAnimal
          ? {
              id: selectedAnimal.id,
              species: selectedAnimal.speciesId,
              breed: selectedAnimal.breed,
              weightKg: selectedAnimal.currentWeightKg,
              status: selectedAnimal.status,
            }
          : undefined,
        healthRecords: selectedHealth.slice(0, 10).map((h) => ({
          animalId: h.animalId,
          disease: h.diseaseName,
          symptoms: h.symptoms,
          startDate: h.startDate,
          medicine: h.medicineName,
        })),
      },
      null,
      2,
    );
  };

  const handleOfflineAsk = (customPrompt?: string) => {
    if (!aiEnabled) {
      setAnswer(
        bn
          ? 'সেটিংস থেকে AI সহকারী বর্তমানে বন্ধ করা আছে। সেটিংস -> AI নিয়ন্ত্রণ থেকে চালু করুন।'
          : 'AI Assistant is currently disabled in Settings.',
      );
      return;
    }
    const rawQ = (customPrompt ?? prompt).trim();
    if (!rawQ) return;
    if (customPrompt) setPrompt(customPrompt);
    const res = answerOfflineFarmQuery(state, farmId, rawQ, state.language);
    setAnswer(res.answer);
    onRecordAiUsage?.('offline');
    onSaveAiHistory({
      id: makeId('AI'),
      timestamp: new Date().toISOString(),
      provider: 'offline-engine',
      model: 'local-farm-db',
      prompt: rawQ,
      answer: res.answer,
    });
  };

  const handleSend = async (customPrompt?: string) => {
    if (!aiEnabled) {
      setAnswer(
        bn
          ? 'সেটিংস থেকে AI সহকারী বর্তমানে বন্ধ করা আছে।'
          : 'AI Assistant is currently disabled in Settings.',
      );
      return;
    }
    const rawQ = (customPrompt ?? prompt).trim();
    if (!rawQ) return;

    if (engineMode === 'offline' && !imageData) {
      handleOfflineAsk(rawQ);
      return;
    }

    if (!consentGranted && !(state.aiExternalConsent)) {
      setAnswer(
        bn
          ? 'অনলাইন Gemini/Grok AI ব্যবহারের আগে নিচের সম্মতি চেকবক্সে টিক দিন অথবা অফলাইন AI মোড ব্যবহার করুন।'
          : 'Please check the external AI consent box below before sending online requests, or use Offline AI mode.',
      );
      return;
    }

    const ctx = buildConsentedContext();
    const finalPrompt = ctx ? `${rawQ}\n\n[Consented Farm Context]:\n${ctx}` : rawQ;

    setBusy(true);
    try {
      const res = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          provider: state.aiProvider,
          model: state.aiModel,
          mode,
          language: state.language,
          temperature: state.aiTemperature ?? 0.4,
          maxTokens: state.aiMaxTokens ?? 1024,
          fallbackEnabled: state.aiFallbackEnabled !== false,
          prompt: finalPrompt,
          imageBase64: imageData?.base64,
          imageMimeType: imageData?.mimeType,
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
      const reply = data.text || '';
      setAnswer(reply);
      onRecordAiUsage?.('online');
      onSaveAiHistory({
        id: makeId('AI'),
        timestamp: new Date().toISOString(),
        provider: state.aiProvider,
        model: state.aiModel,
        prompt: rawQ,
        answer: reply,
      });
    } catch (e) {
      const offlineFallback = answerOfflineFarmQuery(state, farmId, rawQ, state.language);
      setAnswer(
        `${bn ? 'অনলাইন AI সংযোগ পাওয়া যায়নি — অফলাইন খামার ডেটা বিশ্লেষণ:' : 'Online AI unavailable — Offline Farm DB Answer:'}\n\n${offlineFallback.answer}\n\n(${
          e instanceof Error ? e.message : 'Offline'
        })`,
      );
      onRecordAiUsage?.('offline');
    } finally {
      setBusy(false);
    }
  };

  const handleVoice = () => {
    const win = window as unknown as {
      SpeechRecognition?: new () => {
        lang: string;
        onresult: (ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
        onerror: () => void;
        start: () => void;
      };
      webkitSpeechRecognition?: new () => {
        lang: string;
        onresult: (ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
        onerror: () => void;
        start: () => void;
      };
    };
    const Rec = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!Rec) {
      setAnswer(bn ? 'এই ব্রাউজারে ভয়েস ইনপুট সমর্থিত নয়।' : 'Voice recognition unavailable.');
      return;
    }
    const rec = new Rec();
    rec.lang = bn ? 'bn-BD' : 'en-US';
    rec.onresult = (ev) => {
      const t = ev.results?.[0]?.[0]?.transcript;
      if (t) setPrompt((prev) => (prev ? `${prev} ${t}` : t));
    };
    rec.onerror = () => setAnswer(bn ? 'ভয়েস শোনা যায়নি।' : 'Voice capture failed.');
    rec.start();
  };

  const handleImagePick = async (file: File) => {
    const url = URL.createObjectURL(file);
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error('image'));
        el.src = url;
      });
      const scale = Math.min(1, 1400 / Math.max(img.width, img.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(img.width * scale));
      canvas.height = Math.max(1, Math.round(img.height * scale));
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      const dataUrl = canvas.toDataURL('image/jpeg', 0.8);
      setImageData({
        base64: dataUrl.split(',')[1] || '',
        mimeType: 'image/jpeg',
        name: file.name,
      });
      setEngineMode('online');
    } finally {
      URL.revokeObjectURL(url);
    }
  };

  const modelsForProvider =
    state.aiProvider === 'grok'
      ? ['grok-3-mini', 'grok-3']
      : ['gemini-4-hydrogen', 'gemini-3.5-flash-lite'];

  return (
    <div className="space-y-4 text-xs tabular-nums">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Bot className="w-5 h-5" style={{ color: 'var(--m3-primary)' }} />
          <div>
            <h2 className="text-lg font-bold">
              {bn ? 'AI খামার সহকারী (অফলাইন + অনলাইন Gemini)' : 'AI Farm & Veterinary Advisor'}
            </h2>
            <div className="text-[11px]" style={{ color: 'var(--m3-on-surface-variant)' }}>
              {bn
                ? `অফলাইন প্রশ্ন: ${state.aiUsageStats?.offlineQueries ?? 0} · অনলাইন AI: ${state.aiUsageStats?.onlineQueries ?? 0}`
                : `Offline queries: ${state.aiUsageStats?.offlineQueries ?? 0} · Online AI: ${state.aiUsageStats?.onlineQueries ?? 0}`}
            </div>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setEngineMode('offline')}
            className="px-3 py-1.5 rounded-xl border font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            style={{
              backgroundColor: engineMode === 'offline' ? 'var(--m3-primary)' : 'var(--m3-surface)',
              color: engineMode === 'offline' ? 'var(--m3-on-primary)' : 'var(--m3-on-surface)',
              borderColor: engineMode === 'offline' ? 'var(--m3-primary)' : 'var(--m3-outline)',
            }}
          >
            <WifiOff className="w-3.5 h-3.5" />
            {bn ? 'অফলাইন খামার AI (১০০% ফ্রি)' : 'Offline Farm AI'}
          </button>
          <button
            type="button"
            onClick={() => setEngineMode('online')}
            className="px-3 py-1.5 rounded-xl border font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            style={{
              backgroundColor: engineMode === 'online' ? 'var(--m3-primary)' : 'var(--m3-surface)',
              color: engineMode === 'online' ? 'var(--m3-on-primary)' : 'var(--m3-on-surface)',
              borderColor: engineMode === 'online' ? 'var(--m3-primary)' : 'var(--m3-outline)',
            }}
          >
            <Sparkles className="w-3.5 h-3.5" />
            {bn
              ? `অনলাইন AI (${aiStatus?.gemini.configured ? 'Gemini প্রস্তুত' : 'সার্ভার নির্ভর'})`
              : `Online AI (${aiStatus?.gemini.configured ? 'Ready' : 'Server'})`}
          </button>
        </div>
      </div>

      {!aiEnabled && (
        <div
          className="rounded-2xl border p-3 font-semibold"
          style={{
            backgroundColor: 'rgba(217, 119, 6, 0.1)',
            borderColor: '#d97706',
            color: '#92400e',
          }}
        >
          {bn
            ? 'AI সহকারী বর্তমানে সেটিংস থেকে বন্ধ রাখা আছে। প্রশ্ন করতে চাইলে সেটিংস -> AI নিয়ন্ত্রণ থেকে চালু করুন।'
            : 'AI Assistant is turned off in Settings -> AI Controls.'}
        </div>
      )}

      {/* Daily Farm AI Summary Banner */}
      <div
        className="rounded-2xl border p-4 space-y-2"
        style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}
      >
        <div className="flex items-center gap-1.5 font-bold text-sm" style={{ color: 'var(--m3-primary)' }}>
          <Cpu className="w-4 h-4" />
          {dailySummary.headline}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[11px]">
          {dailySummary.highlights.map((h, i) => (
            <div key={i} className="rounded-xl border px-2.5 py-1.5" style={{ borderColor: 'var(--m3-outline)', backgroundColor: 'var(--m3-background)' }}>
              {h}
            </div>
          ))}
        </div>
      </div>

      {/* Veterinary Disclaimer */}
      <div
        className="rounded-2xl border p-3 font-medium"
        style={{
          backgroundColor: 'var(--m3-error-container)',
          borderColor: 'var(--m3-error)',
          color: 'var(--m3-error)',
        }}
      >
        {bn
          ? 'সতর্কতা: AI কখনো নিবন্ধিত পশুচিকিৎসকের বিকল্প নয়। অনিশ্চিত রোগ নির্ণয় বা ওষুধের ডোজকে চূড়ান্ত চিকিৎসা হিসেবে ব্যবহার করবেন না।'
          : 'Disclaimer: AI is NOT a substitute for a licensed veterinarian. Never treat AI suggestions as definitive clinical prescriptions.'}
      </div>

      {/* Offline Quick-Tap Questions */}
      <div
        className="rounded-2xl border p-4 space-y-2.5"
        style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}
      >
        <div className="font-semibold text-sm">
          {bn
            ? 'এক-ট্যাপে তাৎক্ষণিক খামার উত্তর (ইন্টারনেট ছাড়াই আপনার লাইভ ডেটা থেকে)'
            : 'Instant Offline Farm Questions (Evaluated Locally)'}
        </div>
        <div className="flex flex-wrap gap-1.5">
          {quickQuestions.map((qText, i) => (
            <button
              key={i}
              type="button"
              onClick={() => handleOfflineAsk(qText)}
              className="px-2.5 py-1.5 rounded-xl border text-left font-medium cursor-pointer"
              style={{
                borderColor: 'var(--m3-outline)',
                backgroundColor: 'var(--m3-background)',
                color: 'var(--m3-primary)',
              }}
            >
              {qText}
            </button>
          ))}
        </div>
      </div>

      {/* Provider, Model & Prompt Box */}
      <div
        className="rounded-2xl border p-4 space-y-3"
        style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}
      >
        {engineMode === 'online' && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <label className="block space-y-1">
              <span>AI Provider</span>
              <select
                value={state.aiProvider}
                onChange={(e) => {
                  const p = e.target.value as 'gemini' | 'grok';
                  onUpdateAiConfig(p, p === 'grok' ? 'grok-3-mini' : 'gemini-4-hydrogen');
                }}
                className="w-full rounded-xl border px-2.5 py-2"
                style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
              >
                <option value="gemini">Google Gemini</option>
                <option value="grok">xAI Grok</option>
              </select>
            </label>

            <label className="block space-y-1">
              <span>AI Model</span>
              <select
                value={state.aiModel}
                onChange={(e) => onUpdateAiConfig(state.aiProvider, e.target.value)}
                className="w-full rounded-xl border px-2.5 py-2"
                style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
              >
                {modelsForProvider.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </label>

            <label className="block space-y-1">
              <span>{bn ? 'বিশ্লেষণের মোড' : 'Analysis Mode'}</span>
              <select
                value={mode}
                onChange={(e) => setMode(e.target.value as typeof mode)}
                className="w-full rounded-xl border px-2.5 py-2"
                style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
              >
                <option value="health">{bn ? 'স্বাস্থ্য ও লক্ষণ বিশ্লেষণ' : 'Health & Symptom'}</option>
                <option value="feed">{bn ? 'খাদ্য ও পুষ্টি ক্যালকুলেটর' : 'Feed Requirement'}</option>
                <option value="fodder">{bn ? 'ঘাস চাষ ও জমি বিশ্লেষণ' : 'Fodder Land'}</option>
                <option value="advisor">{bn ? 'খামার ও লাভ-লোকসান পরামর্শ' : 'Farm Profit Advisor'}</option>
                <option value="expansion">{bn ? 'ব্যবসা সম্প্রসারণ পরামর্শ' : 'Expansion Advisor'}</option>
              </select>
            </label>
          </div>
        )}

        {engineMode === 'online' && (
          <div
            className="rounded-xl border p-3 space-y-2"
            style={{ borderColor: 'var(--m3-outline)', backgroundColor: 'var(--m3-background)' }}
          >
            <div className="flex flex-wrap items-center gap-3">
              <label className="flex items-center gap-2 cursor-pointer font-medium">
                <input
                  type="checkbox"
                  checked={includeFarmContext}
                  onChange={(e) => setIncludeFarmContext(e.target.checked)}
                  className="accent-[#075E45] h-4 w-4"
                />
                <span>
                  {bn ? 'খামারের বাস্তব তথ্য ও স্বাস্থ্য রেকর্ড সংযুক্ত করুন' : 'Attach live farm context'}
                </span>
              </label>
              {includeFarmContext && (
                <select
                  value={selectedAnimalId}
                  onChange={(e) => setSelectedAnimalId(e.target.value)}
                  className="rounded-lg border px-2 py-1"
                  style={{ borderColor: 'var(--m3-outline)', backgroundColor: 'var(--m3-surface)' }}
                >
                  <option value="">{bn ? 'খামার সামগ্রিক' : 'Whole Farm'}</option>
                  {animals.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name} ({a.id})
                    </option>
                  ))}
                </select>
              )}
            </div>
            <label className="flex items-center gap-2 cursor-pointer" style={{ color: 'var(--m3-primary)' }}>
              <input
                type="checkbox"
                checked={consentGranted}
                onChange={(e) => setConsentGranted(e.target.checked)}
                className="accent-[#075E45] h-4 w-4"
              />
              <span>
                {bn
                  ? 'অনলাইন ক্লাউড AI (Gemini/Grok)-তে প্রম্পট ও নির্বাচিত খামার তথ্য পাঠানোর সম্মতি দিচ্ছি।'
                  : 'I consent to sending my query and selected farm context to external cloud AI.'}
              </span>
            </label>
          </div>
        )}

        <textarea
          rows={3}
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          placeholder={
            bn
              ? 'যেকোনো প্রশ্ন লিখুন (যেমন: পশুর আইডি TAF-GT-000001 বা "আজ কোন টিকা বাকি") অথবা ভয়েস ব্যবহার করুন...'
              : 'Ask anything (e.g. animal ID TAF-GT-000001 or "due today") or use Voice...'
          }
          className="w-full rounded-xl border px-3 py-2 text-sm outline-none"
          style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
        />

        <div className="flex flex-wrap gap-2 items-center">
          <button
            type="button"
            disabled={busy || !prompt.trim() || !aiEnabled}
            onClick={() => void handleSend()}
            className="px-4 py-2 rounded-xl font-semibold inline-flex items-center gap-1.5 disabled:opacity-40 cursor-pointer"
            style={{ backgroundColor: 'var(--m3-primary)', color: 'var(--m3-on-primary)' }}
          >
            <Send className="w-3.5 h-3.5" />
            {busy
              ? bn
                ? 'বিশ্লেষণ চলছে...'
                : 'Analyzing...'
              : engineMode === 'offline'
                ? bn
                  ? 'অফলাইনে উত্তর পান'
                  : 'Answer Offline'
                : bn
                  ? 'অনলাইন AI-তে পাঠান'
                  : 'Ask Online AI'}
          </button>
          {busy && (
            <TgaAiThinkingDots
              label={bn ? 'খামার ডেটা বিশ্লেষণ হচ্ছে...' : 'Analyzing farm records...'}
            />
          )}
          <button
            type="button"
            onClick={handleVoice}
            className="px-3 py-2 rounded-xl border font-medium inline-flex items-center gap-1.5 cursor-pointer"
            style={{ borderColor: 'var(--m3-outline)', color: 'var(--m3-primary)' }}
          >
            <Mic className="w-3.5 h-3.5" />
            {bn ? 'ভয়েস ইনপুট' : 'Voice'}
          </button>
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="px-3 py-2 rounded-xl border font-medium inline-flex items-center gap-1.5 cursor-pointer"
            style={{ borderColor: 'var(--m3-outline)', color: 'var(--m3-primary)' }}
          >
            <Camera className="w-3.5 h-3.5" />
            {bn ? 'ছবি বিশ্লেষণ (অনলাইন)' : 'Attach Photo'}
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void handleImagePick(f);
              e.target.value = '';
            }}
          />
          {imageData && (
            <button
              type="button"
              onClick={() => setImageData(null)}
              className="px-2 py-1 cursor-pointer"
              style={{ color: 'var(--m3-error)' }}
            >
              × {imageData.name}
            </button>
          )}
        </div>
      </div>

      {/* AI Answer & Actionable Task/Reminder Creation */}
      {answer && (
        <div
          className="rounded-2xl border p-4 space-y-3"
          style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="font-semibold text-sm">{bn ? 'AI উত্তর / রিপোর্ট' : 'AI Response'}</span>
            <button
              type="button"
              onClick={() => toggleReadAloud(answer)}
              className="px-3 py-1 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
              style={{
                borderColor: 'var(--m3-outline)',
                backgroundColor: speaking ? 'var(--m3-primary-container)' : 'transparent',
                color: speaking ? 'var(--m3-on-primary-container)' : 'var(--m3-primary)',
              }}
            >
              {speaking ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
              {speaking ? (bn ? 'পড়া থামান' : 'Stop') : bn ? 'পড়ে শোনান' : 'Read Aloud'}
            </button>
          </div>
          <div className="whitespace-pre-wrap text-sm leading-relaxed">{answer}</div>
          <div className="border-t pt-3 flex flex-wrap items-center gap-2" style={{ borderColor: 'var(--m3-outline)' }}>
            <input
              type="text"
              value={taskTitle}
              onChange={(e) => setTaskTitle(e.target.value)}
              placeholder={bn ? 'AI পরামর্শ থেকে কাজ/রিমাইন্ডার শিরোনাম...' : 'Task/Reminder title...'}
              className="flex-1 min-w-0 w-full sm:w-auto sm:min-w-[200px] rounded-xl border px-2.5 py-1.5"
              style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
            />
            <input
              type="date"
              value={taskDate}
              onChange={(e) => setTaskDate(e.target.value)}
              className="rounded-xl border px-2.5 py-1.5"
              style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
            />
            <button
              type="button"
              onClick={() => {
                const title = taskTitle.trim() || answer.split('\n')[0].slice(0, 60);
                onCreateTaskFromAi({
                  id: makeId('TSK'),
                  farmId,
                  title,
                  category: mode === 'health' ? 'health' : 'other',
                  assignedWorkerId: '',
                  dueDate: taskDate,
                  priority: 'high',
                  status: 'pending',
                  notes: answer.slice(0, 300),
                });
                setTaskTitle('');
              }}
              className="px-3 py-1.5 rounded-xl font-semibold cursor-pointer"
              style={{ backgroundColor: 'var(--m3-primary)', color: 'var(--m3-on-primary)' }}
            >
              {bn ? '+ কাজ তৈরি' : '+ Create Task'}
            </button>
            <button
              type="button"
              onClick={() => {
                const title = taskTitle.trim() || answer.split('\n')[0].slice(0, 60);
                onCreateReminderFromAi({
                  id: makeId('REM'),
                  farmId,
                  title,
                  dueDate: taskDate,
                  category: mode,
                  notes: answer.slice(0, 300),
                  done: false,
                });
                setTaskTitle('');
              }}
              className="px-3 py-1.5 rounded-xl border font-medium cursor-pointer"
              style={{ borderColor: 'var(--m3-outline)', color: 'var(--m3-primary)' }}
            >
              {bn ? '+ রিমাইন্ডার' : '+ Reminder'}
            </button>
          </div>
        </div>
      )}

      {/* Conversation History */}
      <div
        className="rounded-2xl border p-4 space-y-2"
        style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}
      >
        <div className="flex justify-between items-center">
          <span className="font-semibold text-sm">
            {bn ? 'AI কথোপকথনের ইতিহাস' : 'Conversation History'} ({state.aiHistory.length})
          </span>
          {state.aiHistory.length > 0 && (
            <button
              type="button"
              onClick={onClearAiHistory}
              className="cursor-pointer"
              style={{ color: 'var(--m3-error)' }}
            >
              {bn ? 'ইতিহাস মুছুন' : 'Clear History'}
            </button>
          )}
        </div>
        {state.aiHistory.slice(0, 10).map((h) => (
          <div key={h.id} className="rounded-xl border p-2.5 space-y-1" style={{ borderColor: 'var(--m3-outline)' }}>
            <div style={{ color: 'var(--m3-on-surface-variant)' }}>
              {h.provider.toUpperCase()} ({h.model}) · {h.timestamp.slice(0, 16)}
            </div>
            <div className="font-semibold">Q: {h.prompt}</div>
            <div className="whitespace-pre-wrap">{h.answer}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
