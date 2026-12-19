import { useEffect, useState } from 'react';
import {
  BrainCircuit,
  Cloud,
  CloudSun,
  HardDrive,
  Lock,
  Map as MapIcon,
  Mic,
  Settings,
  Sparkles,
  Sun,
} from 'lucide-react';
import type {
  AppLanguage,
  FarmStateSnapshot,
  ThemeMode,
} from '../data/farmTypes';
import { NAV_ITEMS } from '../data/farmTypes';
import {
  getStorageDiagnostics,
  type StorageDiagnosticsSnapshot,
} from '../data/indexedDbStore';
import { sanitizeSnapshotForExport } from '../data/farmSecurity';
import { BANGLADESH_DISTRICTS } from '../components/WeatherWidget';
import { PWAInstallButton } from '../components/PwaControls';
import { TgaBrandLogo } from '../components/TgaBrandSystem';

interface CloudSession {
  uid: string;
  email: string;
  token: string;
}

const CLOUD_SESSION_KEY = 'tushar_agro_cloud_session_v2';

function loadCloudSession(): CloudSession | null {
  try {
    const raw = localStorage.getItem(CLOUD_SESSION_KEY);
    return raw ? (JSON.parse(raw) as CloudSession) : null;
  } catch {
    return null;
  }
}

interface SettingsViewProps {
  state: FarmStateSnapshot;
  onChangeLanguage: (lang: AppLanguage) => void;
  onChangeTheme: (theme: ThemeMode) => void;
  onChangeFontScale?: (scale: 'sm' | 'md' | 'lg') => void;
  onToggleBengaliDigits?: (useBn: boolean) => void;
  onToggleModule?: (moduleId: string, enabled: boolean) => void;
  onChangeAiConfig: (provider: 'gemini' | 'grok', model: string) => void;
  onChangeAiParams?: (
    temperature: number,
    maxTokens: number,
    fallbackEnabled: boolean,
  ) => void;
  onToggleAiEnabled?: (enabled: boolean) => void;
  onToggleAiExternalConsent?: (consent: boolean) => void;
  onChangeWeatherLocation?: (loc: { name: string; lat: number; lon: number }) => void;
  onChangeVoiceConfig?: (speed: number, pitch: number) => void;
  onReopenSetupWizard?: () => void;
  onToggleCloudSync: (enabled: boolean) => void;
  onApplyCloudPayload: (payload: FarmStateSnapshot) => void;
}

export function SettingsView({
  state,
  onChangeLanguage,
  onChangeTheme,
  onChangeFontScale,
  onToggleBengaliDigits,
  onToggleModule,
  onChangeAiConfig,
  onChangeAiParams,
  onToggleAiEnabled,
  onToggleAiExternalConsent,
  onChangeWeatherLocation,
  onChangeVoiceConfig,
  onReopenSetupWizard,
  onToggleCloudSync,
  onApplyCloudPayload,
}: SettingsViewProps) {
  const bn = state.language === 'bn';

  const [aiStatus, setAiStatus] = useState<{
    gemini?: { configured: boolean; defaultModel: string; models: string[] };
    grok?: { configured: boolean; defaultModel: string; models: string[] };
    weather?: { openMeteo: boolean; openWeatherConfigured: boolean };
  }>({});
  const [geminiModel, setGeminiModel] = useState(
    state.aiProvider === 'gemini' ? state.aiModel : 'gemini-4-hydrogen',
  );
  const [grokModel, setGrokModel] = useState(
    state.aiProvider === 'grok' ? state.aiModel : 'grok-3-mini',
  );
  const [cardMessage, setCardMessage] = useState<Record<string, string>>({});
  const [speakingTest, setSpeakingTest] = useState(false);

  // Cloud Auth & Sync state
  const [session, setSession] = useState<CloudSession | null>(() => loadCloudSession());
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [cloudFarmId, setCloudFarmId] = useState(state.activeFarmId);
  const [memberUid, setMemberUid] = useState('');
  const [memberRole, setMemberRole] = useState<'manager' | 'employee'>('manager');
  const [cloudStatus, setCloudStatus] = useState('');
  const [busy, setBusy] = useState(false);
  const [diag, setDiag] = useState<StorageDiagnosticsSnapshot | null>(null);

  useEffect(() => {
    fetch('/api/ai/status')
      .then((r) => (r.ok ? r.json() : {}))
      .then(setAiStatus)
      .catch(() => setAiStatus({}));
    void getStorageDiagnostics().then(setDiag).catch(() => {});
  }, []);

  const setMsg = (card: string, text: string) =>
    setCardMessage((prev) => ({ ...prev, [card]: text }));

  const readJsonSafe = async <T,>(res: Response): Promise<T> => {
    const raw = await res.text();
    try {
      return (raw ? JSON.parse(raw) : {}) as T;
    } catch {
      return { error: `HTTP ${res.status}: Invalid server response` } as T;
    }
  };

  const testProviderConnection = async (provider: 'gemini' | 'grok', model: string) => {
    setBusy(true);
    setMsg(provider, '');
    try {
      const res = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          provider,
          model,
          language: state.language,
          mode: 'advisor',
          temperature: state.aiTemperature ?? 0.4,
          maxTokens: state.aiMaxTokens ?? 1024,
          fallbackEnabled: state.aiFallbackEnabled !== false,
          prompt: bn
            ? 'সংক্ষেপে বলুন আপনি খামার পরিচালনায় সাহায্য করতে প্রস্তুত কি না।'
            : 'Confirm briefly that you are ready to assist with farm management.',
        }),
      });
      const json = await readJsonSafe<{ text?: string; error?: string }>(res);
      setMsg(provider, res.ok ? `✓ ${json.text || 'Connected'}` : json.error || `HTTP ${res.status}`);
    } catch {
      setMsg(provider, bn ? 'সার্ভারের সাথে সংযোগ নেই।' : 'Server unreachable.');
    } finally {
      setBusy(false);
    }
  };

  const testWeatherConnection = async (cardKey: string) => {
    const loc = state.weatherLocation || BANGLADESH_DISTRICTS[0];
    setBusy(true);
    try {
      const res = await fetch(
        `/api/weather?lat=${encodeURIComponent(loc.lat)}&lon=${encodeURIComponent(loc.lon)}`,
      );
      const json = await readJsonSafe<{
        tempC?: number;
        provider?: string;
        source?: string;
        error?: string;
      }>(res);
      if (res.ok && json.tempC !== undefined) {
        setMsg(
          cardKey,
          `✓ ${loc.name}: ${json.tempC}°C (${json.provider || json.source || 'Open-Meteo'})`,
        );
      } else {
        setMsg(cardKey, json.error || 'Weather service unavailable');
      }
    } catch {
      setMsg(cardKey, bn ? 'আবহাওয়া সংযোগ ব্যর্থ।' : 'Weather connection failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleCloudAuth = async (register: boolean) => {
    setBusy(true);
    setCloudStatus('');
    try {
      const res = await fetch('/api/cloud/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password, register }),
      });
      const json = await readJsonSafe<CloudSession & { error?: string }>(res);
      if (!res.ok || !json.token) {
        setCloudStatus(json.error || `Auth failed (HTTP ${res.status})`);
        return;
      }
      const sess: CloudSession = { uid: json.uid, email: json.email, token: json.token };
      try {
        localStorage.setItem(CLOUD_SESSION_KEY, JSON.stringify(sess));
      } catch {
        // Ignore storage write failure
      }
      setSession(sess);
      setCloudStatus(bn ? 'ক্লাউড অ্যাকাউন্ট সংযুক্ত ✓' : 'Cloud account connected ✓');
    } catch {
      setCloudStatus(bn ? 'ক্লাউড সার্ভারে সংযোগ পাওয়া যায়নি।' : 'Cloud server unreachable.');
    } finally {
      setBusy(false);
    }
  };

  const callCloudApi = async (
    path: string,
    method: 'GET' | 'POST',
    body?: unknown,
  ) => {
    if (!session) return null;
    setBusy(true);
    setCloudStatus('');
    try {
      const res = await fetch(path, {
        method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.token}`,
        },
        body: body ? JSON.stringify(body) : undefined,
      });
      const json = await readJsonSafe<Record<string, unknown>>(res);
      if (!res.ok) {
        setCloudStatus(String(json.error || `HTTP ${res.status}`));
        return null;
      }
      return json;
    } catch {
      setCloudStatus(bn ? 'অফলাইন বা সার্ভার সংযোগ বিচ্ছিন্ন।' : 'Offline or server unreachable.');
      return null;
    } finally {
      setBusy(false);
    }
  };

  const testVoicePlayback = () => {
    if (!('speechSynthesis' in window)) {
      setMsg('voice', bn ? 'এই ব্রাউজারে Voice TTS সাপোর্ট নেই।' : 'SpeechSynthesis unsupported.');
      return;
    }
    window.speechSynthesis.cancel();
    if (speakingTest) {
      setSpeakingTest(false);
      return;
    }
    const utter = new SpeechSynthesisUtterance(
      bn
        ? 'তুষার গ্রিন এগ্রোতে স্বাগতম। স্মার্ট পশুপালন, সমৃদ্ধ খামার।'
        : 'Welcome to Tushar Green Agro. Smart Livestock & Farm Management.',
    );
    utter.lang = bn ? 'bn-BD' : 'en-US';
    utter.rate = state.voiceSpeed ?? 1;
    utter.pitch = state.voicePitch ?? 1;
    utter.onend = () => setSpeakingTest(false);
    utter.onerror = () => setSpeakingTest(false);
    setSpeakingTest(true);
    window.speechSynthesis.speak(utter);
    setMsg('voice', bn ? '✓ ভয়েস প্লেব্যাক চালু হয়েছে' : '✓ Voice playback active');
  };

  const currentLoc = state.weatherLocation || BANGLADESH_DISTRICTS[0];
  const speed = state.voiceSpeed ?? 1;
  const pitch = state.voicePitch ?? 1;

  return (
    <div className="space-y-4 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Settings className="w-5 h-5" style={{ color: 'var(--m3-primary)' }} />
          <div>
            <h2 className="text-lg font-bold">
              {bn ? 'API & ইন্টিগ্রেশন এবং সেটিংস' : 'API & Integrations & Settings'}
            </h2>
            <p className="text-[11px]" style={{ color: 'var(--m3-on-surface-variant)' }}>
              {bn
                ? 'ভাষা, থিম, AI মডেল, ক্লাউড সিঙ্ক ও আবহাওয়া সংযোগ পরিচালনা করুন'
                : 'Manage language, theme, server-secured AI models, cloud sync & weather'}
            </p>
          </div>
        </div>
        {onReopenSetupWizard && (
          <button
            type="button"
            onClick={onReopenSetupWizard}
            className="px-3 py-1.5 rounded-xl border font-medium cursor-pointer"
            style={{ borderColor: 'var(--m3-outline)', color: 'var(--m3-primary)' }}
          >
            {bn ? 'খামার সেটআপ উইজার্ড' : 'Open Setup Wizard'}
          </button>
        )}
      </div>

      {/* Mobile App (PWA) Installation & Offline Readiness */}
      <div
        className="rounded-2xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}
      >
        <div className="space-y-0.5 min-w-0">
          <div className="font-bold text-sm">
            {bn ? 'মোবাইল অ্যাপ ইনস্টল ও অফলাইন মোড (PWA)' : 'Mobile App Install & Offline Mode'}
          </div>
          <p className="text-[11px]" style={{ color: 'var(--m3-on-surface-variant)' }}>
            {bn
              ? 'ফোনের হোম স্ক্রিনে ইনস্টল করলে ফুল-স্ক্রিন নেটিভ অ্যাপের মতো দ্রুত চলবে এবং ইন্টারনেট ছাড়াও কাজ করবে।'
              : 'Install to your phone home screen for instant full-screen mobile launch and offline access.'}
          </p>
        </div>
        <div className="shrink-0 sm:w-52">
          <PWAInstallButton bn={bn} showFallbackInfo />
        </div>
      </div>

      {/* Language & Theme */}
      <div
        className="rounded-2xl border p-4 grid grid-cols-1 md:grid-cols-2 gap-4"
        style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}
      >
        <div className="space-y-2">
          <div className="font-semibold text-sm">
            {bn ? 'অ্যাপের ভাষা (Bengali & English)' : 'App Language'}
          </div>
          <div className="flex gap-4">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="radio"
                name="settingsLang"
                checked={state.language === 'bn'}
                onChange={() => onChangeLanguage('bn')}
                className="accent-[#075E45]"
              />
              <span>বাংলা (Bangladesh)</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="radio"
                name="settingsLang"
                checked={state.language === 'en'}
                onChange={() => onChangeLanguage('en')}
                className="accent-[#075E45]"
              />
              <span>English</span>
            </label>
          </div>
          <div className="text-[11px]" style={{ color: 'var(--m3-on-surface-variant)' }}>
            {bn
              ? 'মুদ্রা: বাংলাদেশি টাকা (BDT/৳) · সময় অঞ্চল: Asia/Dhaka (UTC+6)'
              : 'Currency: BDT (৳) · Timezone: Asia/Dhaka (UTC+6)'}
          </div>
        </div>

        <div className="space-y-2">
          <div className="font-semibold text-sm">
            {bn ? 'থিম (Light / Dark / System)' : 'Theme Appearance'}
          </div>
          <div className="flex flex-wrap gap-4">
            {(
              [
                ['system', bn ? 'সিস্টেম থিম' : 'System'],
                ['light', bn ? 'লাইট মোড' : 'Light'],
                ['dark', bn ? 'ডার্ক মোড' : 'Dark'],
              ] as const
            ).map(([k, lbl]) => (
              <label key={k} className="flex items-center gap-2 cursor-pointer">
                <input
                  type="radio"
                  name="settingsTheme"
                  checked={state.theme === k}
                  onChange={() => onChangeTheme(k)}
                  className="accent-[#075E45]"
                />
                <span>{lbl}</span>
              </label>
            ))}
          </div>
        </div>

        {/* Font Size & Bengali Digits (§67) */}
        <div className="space-y-2 md:col-span-2 pt-3 border-t" style={{ borderColor: 'var(--m3-outline)' }}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-semibold text-sm mr-1">
                {bn ? 'লেখার আকার (Font Size):' : 'Font Size:'}
              </span>
              {(
                [
                  ['sm', bn ? 'ছোট' : 'Small'],
                  ['md', bn ? 'স্বাভাবিক' : 'Medium'],
                  ['lg', bn ? 'বড়' : 'Large'],
                ] as const
              ).map(([sc, lbl]) => (
                <button
                  key={sc}
                  type="button"
                  onClick={() => onChangeFontScale?.(sc)}
                  className="px-2.5 py-1 rounded-xl border text-xs font-medium cursor-pointer"
                  style={{
                    backgroundColor:
                      (state.fontScale || 'md') === sc ? 'var(--m3-primary-container)' : 'transparent',
                    borderColor: 'var(--m3-outline)',
                    color:
                      (state.fontScale || 'md') === sc
                        ? 'var(--m3-on-primary-container)'
                        : 'var(--m3-on-surface)',
                  }}
                >
                  {lbl}
                </button>
              ))}
            </div>

            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={state.useBengaliDigits !== false}
                onChange={(e) => onToggleBengaliDigits?.(e.target.checked)}
                className="accent-[#075E45] w-4 h-4"
              />
              <span>{bn ? 'বাংলা সংখ্যা ব্যবহার করুন (১২৩)' : 'Bengali Digits (১২৩)'}</span>
            </label>
          </div>
        </div>
      </div>

      {/* Module Enable / Disable Manager (§68) */}
      <div
        className="rounded-2xl border p-4 space-y-2.5"
        style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}
      >
        <div className="font-semibold text-sm">
          {bn
            ? 'মডিউল ম্যানেজার (অপ্রয়োজনীয় মডিউল চালু/বন্ধ করুন §68)'
            : 'Module Manager (Show / Hide Navigation Modules)'}
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
          {NAV_ITEMS.filter((n) => n.id !== 'dashboard' && n.id !== 'settings').map((item) => {
            const enabled = state.enabledModules?.[item.id] !== false;
            return (
              <label
                key={item.id}
                className="flex items-center gap-2 rounded-xl border px-2.5 py-1.5 cursor-pointer"
                style={{
                  backgroundColor: enabled ? 'var(--m3-background)' : 'transparent',
                  borderColor: 'var(--m3-outline)',
                  opacity: enabled ? 1 : 0.65,
                }}
              >
                <input
                  type="checkbox"
                  checked={enabled}
                  onChange={(e) => onToggleModule?.(item.id, e.target.checked)}
                  className="accent-[#075E45]"
                />
                <span className="truncate">{bn ? item.bn : item.en}</span>
              </label>
            );
          })}
        </div>
      </div>

      {/* Screenshots 2 & 3 Style Vertical Integration Cards Stack */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 font-bold text-base">
            <Settings className="w-4 h-4" style={{ color: 'var(--m3-primary)' }} />
            <span>API &amp; Integrations</span>
          </div>
          <span
            className="inline-flex items-center gap-1 text-[11px] font-medium"
            style={{ color: 'var(--m3-on-surface-variant)' }}
          >
            <Lock className="w-3.5 h-3.5 text-[#075E45]" />
            {bn
              ? 'Web API Keys সার্ভার Secrets-এ সুরক্ষিত (ব্রাউজারে ইনপুট নেই)'
              : 'Web API Secrets stored server-side only (zero browser key inputs)'}
          </span>
        </div>

        <div className="space-y-3 max-w-3xl">
          {/* Card 1: Google Gemini */}
          <IntegrationCard
            icon={<Sparkles className="w-5 h-5 text-[#075E45]" />}
            title="Google Gemini"
            subtitle={
              bn
                ? 'AI চ্যাট, স্বাস্থ্য ও ছবি বিশ্লেষণ'
                : 'AI Chat, Health & Image Analysis'
            }
            status={
              aiStatus.gemini?.configured
                ? bn
                  ? 'সংযুক্ত (Server ✓)'
                  : 'Connected ✓'
                : bn
                  ? 'Secret Required'
                  : 'Secret Required'
            }
            configured={Boolean(aiStatus.gemini?.configured)}
            portalUrl="https://aistudio.google.com/apikey"
            portalLabel={bn ? 'Get API Configuration' : 'Get API Configuration'}
            removeLabel={bn ? 'রিসেট' : 'Reset'}
            saveLabel="Save"
            testLabel="Test Connection"
            busy={busy}
            message={cardMessage.gemini}
            onSave={() => {
              onChangeAiConfig('gemini', geminiModel);
            }}
            onTest={() => void testProviderConnection('gemini', geminiModel)}
            onRemove={() => {
              setGeminiModel('gemini-4-hydrogen');
              onChangeAiConfig('gemini', 'gemini-4-hydrogen');
            }}
          >
            <div
              className="rounded-xl border px-3 py-2.5 flex items-center justify-between gap-2"
              style={{ borderColor: 'var(--m3-outline)', backgroundColor: 'var(--m3-background)' }}
            >
              <span style={{ color: 'var(--m3-on-surface-variant)' }}>
                {bn ? 'সার্ভার কী (GEMINI_API_KEY)' : 'Server Secret (GEMINI_API_KEY)'}
              </span>
              <span className="font-mono font-semibold text-[#075E45]">
                {aiStatus.gemini?.configured ? '•••• Server Env' : 'Configure in Secrets'}
              </span>
            </div>
            <select
              aria-label="Gemini Model"
              value={geminiModel}
              onChange={(e) => setGeminiModel(e.target.value)}
              className="w-full rounded-xl border px-3 py-2.5"
              style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
            >
              <option value="gemini-4-hydrogen">gemini-4-hydrogen</option>
              <option value="gemini-3.5-flash-lite">gemini-3.5-flash-lite</option>
            </select>
          </IntegrationCard>

          {/* Card 2: Grok AI */}
          <IntegrationCard
            icon={<BrainCircuit className="w-5 h-5 text-[#075E45]" />}
            title="Grok AI"
            subtitle={
              bn
                ? 'AI খামার পরামর্শক ও বিশ্লেষণ'
                : 'AI Farm Advisor & Analytics'
            }
            status={
              aiStatus.grok?.configured
                ? bn
                  ? 'সংযুক্ত ✓'
                  : 'Connected ✓'
                : bn
                  ? 'Not configured'
                  : 'Not configured'
            }
            configured={Boolean(aiStatus.grok?.configured)}
            portalUrl="https://console.x.ai/"
            portalLabel="Get API Configuration"
            removeLabel={bn ? 'রিসেট' : 'Reset'}
            saveLabel="Save"
            testLabel="Test Connection"
            busy={busy}
            message={cardMessage.grok}
            onSave={() => onChangeAiConfig('grok', grokModel)}
            onTest={() => void testProviderConnection('grok', grokModel)}
            onRemove={() => {
              setGrokModel('grok-3-mini');
              onChangeAiConfig('gemini', geminiModel);
            }}
          >
            <div
              className="rounded-xl border px-3 py-2.5 flex items-center justify-between gap-2"
              style={{ borderColor: 'var(--m3-outline)', backgroundColor: 'var(--m3-background)' }}
            >
              <span style={{ color: 'var(--m3-on-surface-variant)' }}>
                {bn ? 'সার্ভার কী (XAI_API_KEY)' : 'Server Secret (XAI_API_KEY)'}
              </span>
              <span className="font-mono font-semibold">
                {aiStatus.grok?.configured ? '•••• Server Env' : 'Add in Server Secrets'}
              </span>
            </div>
            <select
              aria-label="Grok Model"
              value={grokModel}
              onChange={(e) => setGrokModel(e.target.value)}
              className="w-full rounded-xl border px-3 py-2.5"
              style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
            >
              <option value="grok-3-mini">grok-3-mini</option>
              <option value="grok-3">grok-3</option>
            </select>
          </IntegrationCard>

          {/* AI Tuning Sub-Panel */}
          <div
            className="rounded-2xl border p-4 grid grid-cols-1 sm:grid-cols-3 gap-3 tabular-nums"
            style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}
          >
            <label className="space-y-1">
              <span>
                {bn
                  ? `সৃজনশীলতা (Temp): ${(state.aiTemperature ?? 0.4).toFixed(1)}`
                  : `Temperature: ${(state.aiTemperature ?? 0.4).toFixed(1)}`}
              </span>
              <input
                type="range"
                min={0.1}
                max={1.2}
                step={0.1}
                value={state.aiTemperature ?? 0.4}
                onChange={(e) =>
                  onChangeAiParams?.(
                    Number(e.target.value),
                    state.aiMaxTokens ?? 1024,
                    state.aiFallbackEnabled !== false,
                  )
                }
                className="w-full accent-[#075E45]"
              />
            </label>
            <label className="space-y-1">
              <span>{bn ? 'সর্বোচ্চ উত্তর দৈর্ঘ্য' : 'Max Output Tokens'}</span>
              <select
                value={state.aiMaxTokens ?? 1024}
                onChange={(e) =>
                  onChangeAiParams?.(
                    state.aiTemperature ?? 0.4,
                    Number(e.target.value),
                    state.aiFallbackEnabled !== false,
                  )
                }
                className="w-full rounded-xl border px-2.5 py-1.5"
                style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
              >
                <option value={512}>512 (Compact)</option>
                <option value={1024}>1024 (Balanced)</option>
                <option value={2048}>2048 (Detailed)</option>
                <option value={4096}>4096 (Full Report)</option>
              </select>
            </label>
            <label className="flex items-center gap-2 cursor-pointer self-end pb-1.5">
              <input
                type="checkbox"
                checked={state.aiFallbackEnabled !== false}
                onChange={(e) =>
                  onChangeAiParams?.(
                    state.aiTemperature ?? 0.4,
                    state.aiMaxTokens ?? 1024,
                    e.target.checked,
                  )
                }
                className="accent-[#075E45] w-4 h-4"
              />
              <span>{bn ? 'স্বয়ংক্রিয় ব্যাকআপ AI ফলব্যাক' : 'Auto Backup AI Fallback'}</span>
            </label>
          </div>

          {/* AI Master Enable, External Consent & Usage Stats */}
          <div
            className="rounded-2xl border p-4 space-y-3 tabular-nums"
            style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="font-semibold text-sm">
                {bn ? 'AI সহকারী নিয়ন্ত্রণ ও গোপনীয়তা' : 'AI Assistant Controls & Privacy'}
              </div>
              <span className="text-[11px]" style={{ color: 'var(--m3-on-surface-variant)' }}>
                {bn
                  ? `অফলাইন প্রশ্ন: ${state.aiUsageStats?.offlineQueries ?? 0} · অনলাইন কল: ${state.aiUsageStats?.onlineQueries ?? 0}`
                  : `Offline: ${state.aiUsageStats?.offlineQueries ?? 0} · Online: ${state.aiUsageStats?.onlineQueries ?? 0}`}
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={state.aiEnabled !== false}
                  onChange={(e) => onToggleAiEnabled?.(e.target.checked)}
                  className="accent-[#075E45] w-4 h-4"
                />
                <span>
                  {bn ? 'অফলাইন ও অনলাইন AI সহকারী চালু রাখুন' : 'Enable AI Farm Assistant'}
                </span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(state.aiExternalConsent)}
                  onChange={(e) => onToggleAiExternalConsent?.(e.target.checked)}
                  className="accent-[#075E45] w-4 h-4"
                />
                <span>
                  {bn
                    ? 'অনলাইন AI-তে খামার প্রসঙ্গ পাঠানোর সম্মতি'
                    : 'Allow External Cloud AI Context'}
                </span>
              </label>
            </div>
          </div>

          {/* Card 3: Firebase Cloud */}
          <IntegrationCard
            icon={<Cloud className="w-5 h-5 text-[#075E45]" />}
            title="Firebase Cloud"
            subtitle={
              bn
                ? 'ক্লাউড ব্যাকআপ, সিঙ্ক ও শেয়ারিং'
                : 'Cloud Backup, Sync & Sharing'
            }
            status={session ? (bn ? 'Connected ✓' : 'Connected ✓') : 'Not configured'}
            configured={Boolean(session)}
            portalUrl="https://console.firebase.google.com/"
            portalLabel="Get API Configuration"
            removeLabel={bn ? 'বিচ্ছিন্ন' : 'Remove'}
            saveLabel="Save"
            testLabel="Test Connection"
            busy={busy}
            message={cloudStatus || cardMessage.cloud}
            onSave={() => {
              onToggleCloudSync(Boolean(session));
              setMsg(
                'cloud',
                session
                  ? bn
                    ? 'ক্লাউড সিঙ্ক সক্রিয় ✓'
                    : 'Cloud Sync Enabled ✓'
                  : bn
                    ? 'নিচের ক্লাউড ফর্ম থেকে সাইন ইন করুন'
                    : 'Sign in below to enable cloud sync',
              );
            }}
            onTest={async () => {
              if (!session) {
                setMsg('cloud', bn ? 'প্রথমে নিচের ফর্মে সাইন ইন করুন।' : 'Please sign in below first.');
                return;
              }
              const res = await callCloudApi(
                `/api/cloud/records/${encodeURIComponent(cloudFarmId)}`,
                'GET',
              );
              if (res) {
                setMsg('cloud', bn ? '✓ ক্লাউড সার্ভার সংযোগ সফল' : '✓ Cloud Server Connected');
              }
            }}
            onRemove={() => {
              localStorage.removeItem(CLOUD_SESSION_KEY);
              setSession(null);
              onToggleCloudSync(false);
              setMsg('cloud', bn ? 'সাইন আউট সম্পন্ন' : 'Disconnected');
            }}
          >
            <div
              className="rounded-xl border px-3 py-2.5 flex items-center justify-between"
              style={{ borderColor: 'var(--m3-outline)', backgroundColor: 'var(--m3-background)' }}
            >
              <span>
                {session
                  ? `${session.email} (${cloudFarmId})`
                  : bn
                    ? 'অফলাইন ফার্স্ট · ঐচ্ছিক ক্লাউড অ্যাকাউন্ট'
                    : 'Offline-first · Optional Cloud Account'}
              </span>
              <span className="font-mono text-[11px]" style={{ color: 'var(--m3-primary)' }}>
                {state.cloudSyncEnabled ? 'SYNC ON' : 'LOCAL'}
              </span>
            </div>
          </IntegrationCard>

          {/* Card 4: Google Drive */}
          <IntegrationCard
            icon={<HardDrive className="w-5 h-5 text-[#075E45]" />}
            title="Google Drive"
            subtitle={
              bn
                ? 'স্বয়ংক্রিয় অনলাইন ও লোকাল ব্যাকআপ'
                : 'Automatic Online Backup'
            }
            status={
              state.autoBackupEnabled
                ? bn
                  ? 'সক্রিয় ✓'
                  : 'Connected ✓'
                : 'Not configured'
            }
            configured={state.autoBackupEnabled}
            portalUrl="https://console.cloud.google.com/"
            portalLabel="Get API Configuration"
            removeLabel="Remove"
            saveLabel="Save"
            testLabel="Test Connection"
            busy={busy}
            message={cardMessage.drive}
            onSave={() => {
              setMsg(
                'drive',
                bn
                  ? 'সিকিউরিটি ও ব্যাকআপ ট্যাব থেকে JSON/ZIP ব্যাকআপ ও রিস্টোর করুন।'
                  : 'Use Security & Backup tab for encrypted JSON/ZIP backup & restore.',
              );
            }}
            onTest={() =>
              setMsg(
                'drive',
                state.lastBackupTime
                  ? `✓ Last backup: ${state.lastBackupTime}`
                  : bn
                    ? '✓ অফলাইন ব্যাকআপ এক্সপোর্ট প্রস্তুত'
                    : '✓ Local export backup ready',
              )
            }
            onRemove={() => setMsg('drive', bn ? 'ড্রাইভ সংযোগ বিচ্ছিন্ন' : 'Cleared')}
          />

          {/* Card 5: Google Maps / Farm District Coordinates */}
          <IntegrationCard
            icon={<MapIcon className="w-5 h-5 text-[#075E45]" />}
            title="Google Maps & Farm Coordinates"
            subtitle={
              bn
                ? 'খামারের অবস্থান ও ঘাসের প্লট ম্যাপিং'
                : 'Farm Location & Plot Mapping'
            }
            status={`${currentLoc.name} ✓`}
            configured
            portalUrl="https://console.cloud.google.com/google/maps-apis"
            portalLabel="Get API Configuration"
            removeLabel="Reset"
            saveLabel="Save"
            testLabel="Test Connection"
            busy={busy}
            message={cardMessage.maps}
            onSave={() =>
              setMsg(
                'maps',
                `✓ ${currentLoc.name} (${currentLoc.lat.toFixed(2)}, ${currentLoc.lon.toFixed(2)})`,
              )
            }
            onTest={() =>
              setMsg(
                'maps',
                `✓ Coordinates: ${currentLoc.lat.toFixed(4)}, ${currentLoc.lon.toFixed(4)}`,
              )
            }
            onRemove={() => {
              onChangeWeatherLocation?.(BANGLADESH_DISTRICTS[0]);
              setMsg('maps', `Reset -> ${BANGLADESH_DISTRICTS[0].name}`);
            }}
          >
            <select
              aria-label={bn ? 'খামারের জেলা' : 'Farm District'}
              value={currentLoc.name}
              onChange={(e) => {
                const found = BANGLADESH_DISTRICTS.find((d) => d.name === e.target.value);
                if (found) onChangeWeatherLocation?.(found);
              }}
              className="w-full rounded-xl border px-3 py-2.5"
              style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
            >
              {BANGLADESH_DISTRICTS.map((d) => (
                <option key={d.name} value={d.name}>
                  {d.name} ({d.lat.toFixed(2)}, {d.lon.toFixed(2)})
                </option>
              ))}
            </select>
          </IntegrationCard>

          {/* Card 6: Open-Meteo Weather */}
          <IntegrationCard
            icon={<CloudSun className="w-5 h-5 text-[#075E45]" />}
            title="Open-Meteo Weather"
            subtitle={
              bn
                ? 'কোনো API Key ছাড়াই লাইভ আবহাওয়া ও তাপপ্রবাহ সতর্কতা'
                : 'Keyless Live Farm Weather & Heat Stress Forecast'
            }
            status={bn ? 'সক্রিয় (Free ✓)' : 'Connected ✓'}
            configured
            portalUrl="https://open-meteo.com/"
            portalLabel="Get API Configuration"
            removeLabel="Reset"
            saveLabel="Save"
            testLabel="Test Connection"
            busy={busy}
            message={cardMessage.openmeteo}
            onSave={() => setMsg('openmeteo', `✓ Active for ${currentLoc.name}`)}
            onTest={() => void testWeatherConnection('openmeteo')}
            onRemove={() => setMsg('openmeteo', '')}
          />

          {/* Card 7: OpenWeatherMap (Optional Server Secret) */}
          <IntegrationCard
            icon={<Sun className="w-5 h-5 text-[#075E45]" />}
            title="OpenWeatherMap (Optional)"
            subtitle={
              bn
                ? 'ঐচ্ছিক ব্যাকআপ আবহাওয়া সার্ভার ইন্টিগ্রেশন'
                : 'Optional Backup Weather Source'
            }
            status={
              aiStatus.weather?.openWeatherConfigured
                ? bn
                  ? 'Connected ✓'
                  : 'Connected ✓'
                : 'Secret Required'
            }
            configured={Boolean(aiStatus.weather?.openWeatherConfigured)}
            portalUrl="https://openweathermap.org/api"
            portalLabel="Get API Configuration"
            removeLabel="Reset"
            saveLabel="Save"
            testLabel="Test Connection"
            busy={busy}
            message={cardMessage.owm}
            onSave={() =>
              setMsg(
                'owm',
                aiStatus.weather?.openWeatherConfigured
                  ? '✓ OPENWEATHERMAP_API_KEY configured on server'
                  : bn
                    ? 'OPENWEATHERMAP_API_KEY সার্ভার Secrets-এ যোগ করুন'
                    : 'Add OPENWEATHERMAP_API_KEY in server Secrets',
              )
            }
            onTest={() => void testWeatherConnection('owm')}
            onRemove={() => setMsg('owm', '')}
          />

          {/* Card 8: Voice STT & TTS */}
          <IntegrationCard
            icon={<Mic className="w-5 h-5 text-[#075E45]" />}
            title="Voice STT & TTS"
            subtitle={
              bn
                ? 'বাংলা ও ইংরেজি ভয়েস কমান্ড ও পড়ে শোনানো'
                : 'Bengali & English Speech Input & Readout'
            }
            status={
              typeof window !== 'undefined' && 'speechSynthesis' in window
                ? 'Connected ✓'
                : 'Browser Dependent'
            }
            configured={typeof window !== 'undefined' && 'speechSynthesis' in window}
            portalUrl="https://developer.mozilla.org/docs/Web/API/Web_Speech_API"
            portalLabel="Get API Configuration"
            removeLabel="Reset"
            saveLabel="Save"
            testLabel={speakingTest ? (bn ? 'থামান' : 'Stop') : 'Test Connection'}
            busy={busy}
            message={cardMessage.voice}
            onSave={() => {
              onChangeVoiceConfig?.(speed, pitch);
              setMsg('voice', `✓ Speed ${speed.toFixed(1)}x · Pitch ${pitch.toFixed(1)}`);
            }}
            onTest={testVoicePlayback}
            onRemove={() => {
              onChangeVoiceConfig?.(1, 1);
              setMsg('voice', 'Reset 1.0x / 1.0');
            }}
          >
            <div className="grid grid-cols-2 gap-3 tabular-nums">
              <label className="space-y-1">
                <span>{bn ? `গতি (Speed): ${speed.toFixed(1)}x` : `Speed: ${speed.toFixed(1)}x`}</span>
                <input
                  type="range"
                  min={0.6}
                  max={1.6}
                  step={0.1}
                  value={speed}
                  onChange={(e) => onChangeVoiceConfig?.(Number(e.target.value), pitch)}
                  className="w-full accent-[#075E45]"
                />
              </label>
              <label className="space-y-1">
                <span>{bn ? `সুর (Pitch): ${pitch.toFixed(1)}` : `Pitch: ${pitch.toFixed(1)}`}</span>
                <input
                  type="range"
                  min={0.7}
                  max={1.4}
                  step={0.1}
                  value={pitch}
                  onChange={(e) => onChangeVoiceConfig?.(speed, Number(e.target.value))}
                  className="w-full accent-[#075E45]"
                />
              </label>
            </div>
          </IntegrationCard>
        </div>
      </div>

      {/* Optional Authentication & Cloud Sync Controls */}
      <div
        className="rounded-2xl border p-4 space-y-3"
        style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}
      >
        <div className="font-semibold text-sm">
          {bn
            ? 'ঐচ্ছিক ক্লাউড লগইন ও অনলাইন সিঙ্ক (বাধ্যতামূলক নয়)'
            : 'Optional Authentication & Cloud Sync'}
        </div>
        <p style={{ color: 'var(--m3-on-surface-variant)' }}>
          {bn
            ? 'অ্যাপ সম্পূর্ণ অফলাইনে লগইন ছাড়াই চলে। একাধিক ডিভাইসে ডেটা সিঙ্ক বা শেয়ার করতে চাইলে নিচের ঐচ্ছিক অ্যাকাউন্ট ব্যবহার করুন।'
            : 'Offline-first with zero mandatory login. Sign in optionally for cross-device backup sync.'}
        </p>

        {!session ? (
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={bn ? 'ইমেইল' : 'Email'}
              className="rounded-xl border px-2.5 py-2"
              style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
            />
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={bn ? 'পাসওয়ার্ড (৬+)' : 'Password (6+)'}
              className="rounded-xl border px-2.5 py-2"
              style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
            />
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleCloudAuth(false)}
              className="px-3 py-2 rounded-xl font-semibold cursor-pointer"
              style={{ backgroundColor: 'var(--m3-primary)', color: 'var(--m3-on-primary)' }}
            >
              {bn ? 'সাইন ইন' : 'Sign In'}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleCloudAuth(true)}
              className="px-3 py-2 rounded-xl border font-semibold cursor-pointer"
              style={{ borderColor: 'var(--m3-outline)', color: 'var(--m3-primary)' }}
            >
              {bn ? 'নতুন অ্যাকাউন্ট' : 'Register'}
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="flex flex-wrap justify-between items-center gap-2">
              <div>
                <b>{session.email}</b> (UID: <span className="font-mono">{session.uid}</span>)
              </div>
              <button
                type="button"
                onClick={() => {
                  localStorage.removeItem(CLOUD_SESSION_KEY);
                  setSession(null);
                  setCloudStatus('');
                }}
                className="px-3 py-1 rounded-lg border cursor-pointer"
                style={{ borderColor: 'var(--m3-error)', color: 'var(--m3-error)' }}
              >
                {bn ? 'সাইন আউট' : 'Sign Out'}
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
              <input
                type="text"
                value={cloudFarmId}
                onChange={(e) => setCloudFarmId(e.target.value)}
                placeholder="Cloud Farm ID"
                className="rounded-xl border px-2.5 py-1.5 font-mono"
                style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
              />
              <button
                type="button"
                disabled={busy}
                onClick={async () => {
                  const res = await callCloudApi('/api/cloud/farms', 'POST', {
                    farmId: cloudFarmId,
                  });
                  if (res) {
                    setCloudStatus(bn ? 'অনলাইন খামার প্রস্তুত ✓' : 'Cloud farm ready ✓');
                  }
                }}
                className="px-3 py-1.5 rounded-xl border font-medium cursor-pointer"
                style={{ borderColor: 'var(--m3-outline)', color: 'var(--m3-primary)' }}
              >
                {bn ? 'ক্লাউড খামার তৈরি/সংযুক্ত' : 'Init Cloud Farm'}
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={async () => {
                  await callCloudApi('/api/cloud/farms', 'POST', {
                    farmId: cloudFarmId,
                  });
                  const res = await callCloudApi('/api/cloud/records/upload', 'POST', {
                    farmId: cloudFarmId,
                    payload: sanitizeSnapshotForExport(state),
                  });
                  if (res) {
                    onToggleCloudSync(true);
                    setCloudStatus(bn ? 'ক্লাউডে সম্পূর্ণ ডেটা আপলোড হয়েছে ✓' : 'Uploaded to Cloud ✓');
                  }
                }}
                className="px-3 py-1.5 rounded-xl font-semibold cursor-pointer"
                style={{ backgroundColor: 'var(--m3-primary)', color: 'var(--m3-on-primary)' }}
              >
                {bn ? 'ক্লাউডে সিঙ্ক / আপলোড' : 'Upload Sync'}
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={async () => {
                  const res = await callCloudApi(
                    `/api/cloud/records/${encodeURIComponent(cloudFarmId)}`,
                    'GET',
                  );
                  if (res?.payload && typeof res.payload === 'object') {
                    const p = res.payload as FarmStateSnapshot;
                    if (Array.isArray(p.farms)) {
                      onApplyCloudPayload(p);
                      setCloudStatus(bn ? 'ক্লাউড থেকে ডেটা ডাউনলোড ও রিস্টোর হয়েছে ✓' : 'Downloaded from Cloud ✓');
                    } else {
                      setCloudStatus(bn ? 'ক্লাউডে খামার ডেটা খালি রয়েছে।' : 'Cloud farm has no data yet.');
                    }
                  }
                }}
                className="px-3 py-1.5 rounded-xl border font-semibold cursor-pointer"
                style={{ borderColor: 'var(--m3-outline)', color: 'var(--m3-primary)' }}
              >
                {bn ? 'ক্লাউড থেকে আনুন' : 'Download Sync'}
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <input
                type="text"
                value={memberUid}
                onChange={(e) => setMemberUid(e.target.value)}
                placeholder={bn ? 'সদস্যের UID' : 'Member UID'}
                className="rounded-xl border px-2.5 py-1.5"
                style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
              />
              <select
                value={memberRole}
                onChange={(e) =>
                  setMemberRole(e.target.value as 'manager' | 'employee')
                }
                className="rounded-xl border px-2.5 py-1.5"
                style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}
              >
                <option value="manager">Manager</option>
                <option value="employee">Worker / Employee</option>
              </select>
              <button
                type="button"
                disabled={busy}
                onClick={async () => {
                  const res = await callCloudApi('/api/cloud/members', 'POST', {
                    farmId: cloudFarmId,
                    memberUid,
                    role: memberRole,
                  });
                  if (res) {
                    setMemberUid('');
                    setCloudStatus(bn ? 'সদস্যের অনুমতি দেওয়া হয়েছে ✓' : 'Member added ✓');
                  }
                }}
                className="px-3 py-1.5 rounded-xl border font-medium cursor-pointer"
                style={{ borderColor: 'var(--m3-outline)' }}
              >
                {bn ? 'সদস্য যোগ করুন' : 'Assign Member Role'}
              </button>
            </div>
          </div>
        )}

        {cloudStatus && (
          <div
            className="rounded-xl px-3 py-2 border"
            style={{
              backgroundColor: 'var(--m3-primary-container)',
              color: 'var(--m3-on-primary-container)',
              borderColor: 'var(--m3-outline)',
            }}
          >
            {cloudStatus}
          </div>
        )}
      </div>

      {/* System Health & Storage Diagnostics (§82) */}
      <div
        className="rounded-2xl border p-4 space-y-3"
        style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="font-semibold text-sm flex items-center gap-1.5">
            <HardDrive className="w-4 h-4" style={{ color: 'var(--m3-primary)' }} />
            <span>
              {bn
                ? 'সিস্টেম স্বাস্থ্য ও ডায়াগনস্টিকস (System Health & Storage)'
                : 'System Health & Storage Diagnostics'}
            </span>
          </div>
          <span className="text-[11px] font-mono" style={{ color: 'var(--m3-on-surface-variant)' }}>
            v2.1.0 · {navigator.onLine ? 'Online' : 'Offline'}
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 tabular-nums">
          <div className="rounded-xl border p-2.5" style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}>
            <div className="text-[10px]" style={{ color: 'var(--m3-on-surface-variant)' }}>
              {bn ? 'IndexedDB ইঞ্জিন' : 'IndexedDB Engine'}
            </div>
            <div className="font-bold mt-0.5">
              {diag?.indexedDbConnected ? 'Connected ✓' : diag?.indexedDbSupported ? 'Ready' : 'Local Only'}
            </div>
          </div>
          <div className="rounded-xl border p-2.5" style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}>
            <div className="text-[10px]" style={{ color: 'var(--m3-on-surface-variant)' }}>
              {bn ? 'লোকাল স্টোরেজ সাইজ' : 'LocalStorage Size'}
            </div>
            <div className="font-bold mt-0.5">{diag ? `${diag.localStorageUsedKB} KB` : '-'}</div>
          </div>
          <div className="rounded-xl border p-2.5" style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}>
            <div className="text-[10px]" style={{ color: 'var(--m3-on-surface-variant)' }}>
              {bn ? 'অপেক্ষমাণ সিঙ্ক' : 'Pending Offline Sync'}
            </div>
            <div className="font-bold mt-0.5">{diag ? diag.pendingSyncCount : 0}</div>
          </div>
          <div className="rounded-xl border p-2.5" style={{ backgroundColor: 'var(--m3-background)', borderColor: 'var(--m3-outline)' }}>
            <div className="text-[10px]" style={{ color: 'var(--m3-on-surface-variant)' }}>
              {bn ? 'সার্ভিস ওয়ার্কার' : 'Service Worker'}
            </div>
            <div className="font-bold mt-0.5">
              {'serviceWorker' in navigator ? 'Supported ✓' : 'Unavailable'}
            </div>
          </div>
        </div>

        <ul className="list-disc pl-5 space-y-1 text-[11px]" style={{ color: 'var(--m3-on-surface-variant)' }}>
          <li>
            {bn
              ? 'স্টোরেজ ইঞ্জিন: তাৎক্ষণিক localStorage + নন-ব্লকিং IndexedDB ব্যাকআপ (ডাবল সেফটি)।'
              : 'Storage Engine: Dual localStorage + non-blocking IndexedDB persistent snapshot engine.'}
          </li>
          <li>
            {bn
              ? `Gemini AI: ${aiStatus.gemini?.configured ? 'Configured ✓' : 'Not configured (GEMINI_API_KEY প্রয়োজন)'} | Grok AI: ${aiStatus.grok?.configured ? 'Configured ✓' : 'Not configured (XAI_API_KEY প্রয়োজন)'}`
              : `Gemini AI: ${aiStatus.gemini?.configured ? 'Configured ✓' : 'Not configured'} | Grok AI: ${aiStatus.grok?.configured ? 'Configured ✓' : 'Not configured'}`}
          </li>
        </ul>
      </div>

      {/* Brand Identity, Official Vector/PNG Assets & Android Readiness */}
      <div
        className="rounded-2xl border p-4 space-y-3"
        style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}
      >
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <h3 className="font-semibold text-sm">
            {bn ? 'ব্র্যান্ড লোগো ও প্রোডাকশন অ্যাসেট' : 'Brand Logo & Official Production Assets'}
          </h3>
          <span className="text-[11px]" style={{ color: 'var(--m3-on-surface-variant)' }}>
            com.goatfarm.manager · v2.1.0
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {(
            [
              { label: bn ? 'মাস্টার ব্যাজ' : 'Master Badge', variant: 'badge', bg: '#F5F8F7', fg: '#064E3B' },
              { label: bn ? 'ট্রান্সপারেন্ট' : 'Transparent', variant: 'transparent', bg: '#FFFFFF', fg: '#064E3B' },
              { label: bn ? 'ডার্ক এডিশন' : 'Dark Edition', variant: 'dark', bg: '#0B1924', fg: '#FFFFFF' },
              { label: bn ? 'মনোক্রোম' : 'Monochrome', variant: 'monochrome', bg: '#064E3B', fg: '#FFFFFF' },
            ] as const
          ).map((item) => (
            <div
              key={item.variant}
              className="rounded-xl border p-3 flex flex-col items-center gap-2 text-center"
              style={{ borderColor: 'var(--m3-outline)', backgroundColor: item.bg, color: item.fg }}
            >
              <TgaBrandLogo size={48} variant={item.variant} />
              <span className="text-[11px] font-semibold">{item.label}</span>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap gap-2 pt-1 text-[11px]">
          <a
            href="/brand/Tushar-Green-Agro-Logo.png"
            download="Tushar-Green-Agro-Logo.png"
            className="px-3 py-1.5 rounded-xl font-semibold text-white"
            style={{ backgroundColor: '#064E3B' }}
          >
            {bn ? 'Master PNG (1024×1024)' : 'Master PNG (1024×1024)'}
          </a>
          <a
            href="/brand/Tushar-Green-Agro-PlayStore-512.png"
            download="Tushar-Green-Agro-PlayStore-512.png"
            className="px-3 py-1.5 rounded-xl border font-semibold"
            style={{ borderColor: 'var(--m3-outline)', color: 'var(--m3-primary)' }}
          >
            Play Store PNG (512×512)
          </a>
          <a
            href="/brand/Tushar-Green-Agro-Logo.svg"
            download="Tushar-Green-Agro-Logo.svg"
            className="px-3 py-1.5 rounded-xl border font-semibold"
            style={{ borderColor: 'var(--m3-outline)', color: 'var(--m3-primary)' }}
          >
            Master SVG
          </a>
          <a
            href="/brand/Tushar-Green-Agro-Logo-Transparent.svg"
            download="Tushar-Green-Agro-Logo-Transparent.svg"
            className="px-3 py-1.5 rounded-xl border font-semibold"
            style={{ borderColor: 'var(--m3-outline)', color: 'var(--m3-primary)' }}
          >
            Transparent SVG
          </a>
          <a
            href="/brand/Tushar-Green-Agro-Animation.json"
            download="Tushar-Green-Agro-Animation.json"
            className="px-3 py-1.5 rounded-xl border font-semibold"
            style={{ borderColor: 'var(--m3-outline)', color: 'var(--m3-primary)' }}
          >
            Splash Lottie JSON
          </a>
        </div>
      </div>
    </div>
  );
}

function IntegrationCard({
  icon,
  title,
  subtitle,
  status,
  configured,
  portalUrl,
  portalLabel,
  saveLabel,
  testLabel,
  removeLabel,
  busy,
  message,
  onSave,
  onTest,
  onRemove,
  children,
}: {
  icon: React.ReactNode;
  title: string;
  subtitle: string;
  status: string;
  configured?: boolean;
  portalUrl: string;
  portalLabel: string;
  saveLabel: string;
  testLabel: string;
  removeLabel: string;
  busy?: boolean;
  message?: string;
  onSave: () => void;
  onTest: () => void;
  onRemove: () => void;
  children?: React.ReactNode;
}) {
  return (
    <div
      className="rounded-2xl border p-4 sm:p-5 space-y-3.5 shadow-[0_1px_2px_rgba(0,0,0,0.03)]"
      style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0">
          <div className="w-11 h-11 rounded-xl bg-[#dcfce7] flex items-center justify-center shrink-0">
            {icon}
          </div>
          <div className="min-w-0">
            <h3 className="text-sm sm:text-base font-bold leading-snug">{title}</h3>
            <p className="text-xs mt-0.5" style={{ color: 'var(--m3-on-surface-variant)' }}>
              {subtitle}
            </p>
          </div>
        </div>
        <span
          className="text-xs font-medium shrink-0 pt-0.5"
          style={{
            color: configured ? '#075E45' : 'var(--m3-on-surface-variant)',
          }}
        >
          {status}
        </span>
      </div>

      {children && <div className="space-y-2.5">{children}</div>}

      <div className="grid grid-cols-2 gap-2.5">
        <button
          type="button"
          disabled={busy}
          onClick={onSave}
          className="py-2.5 px-4 rounded-xl font-semibold text-white cursor-pointer disabled:opacity-60"
          style={{ backgroundColor: '#075E45' }}
        >
          {saveLabel}
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={onTest}
          className="py-2.5 px-4 rounded-xl border font-semibold cursor-pointer disabled:opacity-60"
          style={{ borderColor: 'var(--m3-outline)', color: 'var(--m3-on-surface)' }}
        >
          {testLabel}
        </button>
      </div>

      {message && (
        <div
          className="rounded-xl border px-3 py-2 text-[11px]"
          style={{ borderColor: 'var(--m3-outline)', backgroundColor: 'var(--m3-background)' }}
        >
          {message}
        </div>
      )}

      <div className="flex items-center justify-between pt-0.5 text-xs">
        <a
          href={portalUrl}
          target="_blank"
          rel="noreferrer"
          className="font-medium hover:underline"
          style={{ color: 'var(--m3-on-surface-variant)' }}
        >
          {portalLabel}
        </a>
        <button
          type="button"
          onClick={onRemove}
          className="font-semibold cursor-pointer"
          style={{ color: 'var(--m3-error)' }}
        >
          {removeLabel}
        </button>
      </div>
    </div>
  );
}
