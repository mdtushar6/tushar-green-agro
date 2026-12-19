import { useEffect, useState } from 'react';
import { CloudRain, RefreshCw, Sun, Thermometer } from 'lucide-react';

export interface WeatherSnapshot {
  provider: string;
  tempC: number;
  humidityPct: number;
  rainProbPct: number;
  windKmh: number;
  daily: Array<{ date: string; maxC: number; minC: number; rainProbPct: number }>;
  fetchedAt: string;
}

const WEATHER_CACHE_KEY = 'tushar_agro_weather_cache_v1';

export const BANGLADESH_DISTRICTS: Array<{ name: string; lat: number; lon: number }> = [
  { name: 'Dhaka, Bangladesh', lat: 23.8103, lon: 90.4125 },
  { name: 'Chattogram, Bangladesh', lat: 22.3569, lon: 91.7832 },
  { name: 'Rajshahi, Bangladesh', lat: 24.3745, lon: 88.6042 },
  { name: 'Khulna, Bangladesh', lat: 22.8456, lon: 89.5403 },
  { name: 'Sylhet, Bangladesh', lat: 24.8949, lon: 91.8687 },
  { name: 'Rangpur, Bangladesh', lat: 25.7439, lon: 89.2752 },
  { name: 'Mymensingh, Bangladesh', lat: 24.7471, lon: 90.4203 },
  { name: 'Barishal, Bangladesh', lat: 22.701, lon: 90.3535 },
];

export function WeatherWidget({
  bn,
  location,
}: {
  bn: boolean;
  location: { name: string; lat: number; lon: number };
}) {
  const [data, setData] = useState<WeatherSnapshot | null>(() => {
    try {
      const raw = localStorage.getItem(WEATHER_CACHE_KEY);
      return raw ? (JSON.parse(raw) as WeatherSnapshot) : null;
    } catch {
      return null;
    }
  });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const refresh = async (signal?: AbortSignal) => {
    setBusy(true);
    setErr('');
    try {
      const res = await fetch(
        `/api/weather?lat=${encodeURIComponent(location.lat)}&lon=${encodeURIComponent(location.lon)}`,
        { signal },
      );
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const rawText = await res.text();
      const json = JSON.parse(rawText) as WeatherSnapshot;
      if (signal?.aborted) return;
      setData(json);
      try {
        localStorage.setItem(WEATHER_CACHE_KEY, JSON.stringify(json));
      } catch {
        // Ignore cache write errors under tight storage quota
      }
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') return;
      if (signal?.aborted) return;
      setErr(
        bn
          ? 'লাইভ আবহাওয়া আপডেট করা যায়নি (সংরক্ষিত ডেটা দেখানো হচ্ছে)।'
          : 'Unable to refresh live weather (showing cached forecast if available).',
      );
    } finally {
      if (!signal?.aborted) {
        setBusy(false);
      }
    }
  };

  useEffect(() => {
    const controller = new AbortController();
    void refresh(controller.signal);
    return () => controller.abort();
  }, [location.lat, location.lon]);

  const heatStress = data ? data.tempC >= 33 : false;
  const coldStress = data ? data.tempC <= 13 : false;
  const highRain = data ? data.rainProbPct >= 60 : false;

  return (
    <div
      className="rounded-2xl border p-4 space-y-2.5 text-xs"
      style={{
        backgroundColor: 'var(--m3-surface)',
        borderColor: 'var(--m3-outline)',
      }}
    >
      <div className="flex items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold">
            {bn ? 'খামারের আবহাওয়া ও সতর্কতা (Open-Meteo)' : 'Farm Weather & Advisories'}
          </h3>
          <div style={{ color: 'var(--m3-on-surface-variant)' }}>
            {location.name}
            {data?.fetchedAt
              ? ` · ${bn ? 'সর্বশেষ আপডেট:' : 'Updated:'} ${new Date(
                  data.fetchedAt,
                ).toLocaleTimeString()}`
              : ''}
          </div>
        </div>
        <button
          type="button"
          onClick={() => void refresh()}
          disabled={busy}
          className="px-3 py-1.5 rounded-xl border inline-flex items-center gap-1.5 cursor-pointer"
          style={{
            borderColor: 'var(--m3-outline)',
            color: 'var(--m3-primary)',
          }}
        >
          <RefreshCw className={`w-3.5 h-3.5 ${busy ? 'animate-spin' : ''}`} />
          <span>{bn ? 'আপডেট' : 'Refresh'}</span>
        </button>
      </div>

      {err && (
        <div className="text-[11px]" style={{ color: 'var(--m3-warning)' }}>
          {err}
        </div>
      )}

      {data && (
        <>
          <div className="grid grid-cols-3 gap-2 tabular-nums">
            <div
              className="rounded-xl border p-2.5 flex items-center gap-2"
              style={{ borderColor: 'var(--m3-outline)' }}
            >
              <Thermometer className="w-4 h-4 shrink-0" style={{ color: 'var(--m3-primary)' }} />
              <div>
                <div className="text-[11px]" style={{ color: 'var(--m3-on-surface-variant)' }}>
                  {bn ? 'তাপমাত্রা' : 'Temp'}
                </div>
                <div className="font-bold text-sm">{data.tempC.toFixed(1)}°C</div>
              </div>
            </div>
            <div
              className="rounded-xl border p-2.5 flex items-center gap-2"
              style={{ borderColor: 'var(--m3-outline)' }}
            >
              <Sun className="w-4 h-4 shrink-0" style={{ color: 'var(--m3-warning)' }} />
              <div>
                <div className="text-[11px]" style={{ color: 'var(--m3-on-surface-variant)' }}>
                  {bn ? 'আর্দ্রতা' : 'Humidity'}
                </div>
                <div className="font-bold text-sm">{data.humidityPct}%</div>
              </div>
            </div>
            <div
              className="rounded-xl border p-2.5 flex items-center gap-2"
              style={{ borderColor: 'var(--m3-outline)' }}
            >
              <CloudRain className="w-4 h-4 shrink-0" style={{ color: 'var(--m3-info)' }} />
              <div>
                <div className="text-[11px]" style={{ color: 'var(--m3-on-surface-variant)' }}>
                  {bn ? 'বৃষ্টির সম্ভাবনা' : 'Rain Prob'}
                </div>
                <div className="font-bold text-sm">{data.rainProbPct}%</div>
              </div>
            </div>
          </div>

          {/* Advisories */}
          <div className="flex flex-wrap gap-2 text-[11px]">
            {heatStress && (
              <span
                className="px-2.5 py-1 rounded-lg font-medium"
                style={{
                  backgroundColor: 'var(--m3-error-container)',
                  color: 'var(--m3-error)',
                }}
              >
                {bn
                  ? 'অতিরিক্ত গরম সতর্কতা: পোলট্রি ও পশুকে স্যালাইন/ঠান্ডা পানি দিন এবং ফ্যান চালান।'
                  : 'Heat Stress Alert: Increase ventilation & cold electrolytes for poultry/livestock.'}
              </span>
            )}
            {coldStress && (
              <span
                className="px-2.5 py-1 rounded-lg font-medium"
                style={{
                  backgroundColor: 'var(--m3-primary-container)',
                  color: 'var(--m3-on-primary-container)',
                }}
              >
                {bn
                  ? 'শীত সতর্কতা: বাচ্চা ও মুরগির ব্রুডার/পর্দা ঠিক রাখুন।'
                  : 'Cold Alert: Check brooder curtains & bedding.'}
              </span>
            )}
            {highRain && (
              <span
                className="px-2.5 py-1 rounded-lg font-medium"
                style={{
                  backgroundColor: 'var(--m3-primary-container)',
                  color: 'var(--m3-on-primary-container)',
                }}
              >
                {bn
                  ? 'বৃষ্টির সম্ভাবনা বেশি: আজ ঘাস কাটা বা সাইলেজ খোলা এড়িয়ে চলুন, সেচ লাগবে না।'
                  : 'High rain likelihood: Avoid fodder cutting/silage opening today; irrigation unnecessary.'}
              </span>
            )}
          </div>

          {data.daily.length > 0 && (
            <div className="grid grid-cols-3 gap-2 pt-1 tabular-nums text-[11px]">
              {data.daily.map((d) => (
                <div
                  key={d.date}
                  className="rounded-lg border px-2 py-1.5"
                  style={{ borderColor: 'var(--m3-outline)' }}
                >
                  <div className="font-semibold">{d.date.slice(5)}</div>
                  <div>
                    {d.minC.toFixed(0)}°–{d.maxC.toFixed(0)}°C · 🌧 {d.rainProbPct}%
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
