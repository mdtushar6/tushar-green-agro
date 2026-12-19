import { useEffect, useState } from 'react';
import { Download, Smartphone, WifiOff } from 'lucide-react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export function usePWAInstall() {
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [isIOS, setIsIOS] = useState(false);

  useEffect(() => {
    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone ===
        true;
    setIsInstalled(isStandalone);

    const ua = window.navigator.userAgent.toLowerCase();
    setIsIOS(/iphone|ipad|ipod/.test(ua));

    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);
    return () => {
      window.removeEventListener(
        'beforeinstallprompt',
        handleBeforeInstallPrompt,
      );
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  const install = async () => {
    if (!deferredPrompt) return false;
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setIsInstalled(true);
      setDeferredPrompt(null);
      return true;
    }
    return false;
  };

  return {
    isInstallable: !!deferredPrompt,
    isInstalled,
    isIOS,
    install,
  };
}

export function useOnlineStatus() {
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  return isOnline;
}

export function PWAInstallButton({
  bn = true,
  compact = false,
  showFallbackInfo = false,
}: {
  bn?: boolean;
  compact?: boolean;
  showFallbackInfo?: boolean;
}) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuideModal, setShowGuideModal] = useState(false);

  if (isInstalled) {
    if (!showFallbackInfo) return null;
    return (
      <div
        className="inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold"
        style={{
          borderColor: 'var(--m3-outline)',
          backgroundColor: 'var(--m3-primary-container)',
          color: 'var(--m3-on-primary-container)',
        }}
      >
        <Smartphone className="w-4 h-4" />
        {bn ? 'অ্যাপ ইনস্টলড ✓' : 'App Installed ✓'}
      </div>
    );
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className={
          compact
            ? 'inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-semibold cursor-pointer active:scale-95 transition-transform'
            : 'w-full inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold cursor-pointer shadow-xs active:scale-95 transition-transform'
        }
        style={{
          backgroundColor: 'var(--m3-primary)',
          color: 'var(--m3-on-primary)',
        }}
      >
        <Download className="w-4 h-4 shrink-0" />
        <span>{bn ? 'মোবাইল অ্যাপ ইনস্টল' : 'Install Mobile App'}</span>
      </button>
    );
  }

  if (isIOS || showFallbackInfo) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowGuideModal(true)}
          className={
            compact
              ? 'inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-semibold cursor-pointer'
              : 'w-full inline-flex items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-bold cursor-pointer'
          }
          style={{
            borderColor: 'var(--m3-outline)',
            color: 'var(--m3-primary)',
            backgroundColor: 'var(--m3-surface)',
          }}
        >
          <Smartphone className="w-4 h-4 shrink-0" />
          <span>
            {isIOS
              ? bn
                ? 'iPhone-এ ইনস্টল করুন'
                : 'Install on iOS'
              : bn
                ? 'হোম স্ক্রিনে অ্যাপ যোগ করুন'
                : 'Add App to Home Screen'}
          </span>
        </button>

        {showGuideModal && (
          <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center bg-black/55 p-3 sm:p-4 overflow-y-auto scroll-touch">
            <div
              className="w-full max-w-sm rounded-2xl border p-4 sm:p-5 space-y-3 shadow-xl text-xs my-auto max-h-[90dvh] overflow-y-auto scroll-touch"
              style={{
                backgroundColor: 'var(--m3-surface)',
                borderColor: 'var(--m3-outline)',
                color: 'var(--m3-on-surface)',
              }}
            >
              <h3 className="text-base font-bold">
                {isIOS
                  ? bn
                    ? 'iPhone / iPad-এ ইনস্টল করুন'
                    : 'Install on iPhone / iPad'
                  : bn
                    ? 'মোবাইল হোম স্ক্রিনে ইনস্টল করুন'
                    : 'Install on Mobile Home Screen'}
              </h3>
              {isIOS ? (
                <p style={{ color: 'var(--m3-on-surface-variant)' }}>
                  {bn
                    ? '১. Safari টুলবারের Share বাটনে ট্যাপ করুন।\n২. নিচে স্ক্রল করে "Add to Home Screen" নির্বাচন করুন।'
                    : '1. Tap the Share icon in Safari toolbar.\n2. Scroll down and tap "Add to Home Screen".'}
                </p>
              ) : (
                <p style={{ color: 'var(--m3-on-surface-variant)' }}>
                  {bn
                    ? 'ব্রাউজারের উপরের ⋮ মেনু খুলে "Install App" বা "Add to Home screen" নির্বাচন করলে এটি ফুল-স্ক্রিন মোবাইল অ্যাপ হিসেবে কাজ করবে।'
                    : 'Open your browser menu (⋮) and choose "Install App" or "Add to Home screen" for a full-screen mobile app experience.'}
                </p>
              )}
              <button
                type="button"
                onClick={() => setShowGuideModal(false)}
                className="w-full py-2.5 rounded-xl font-semibold cursor-pointer"
                style={{
                  backgroundColor: 'var(--m3-primary)',
                  color: 'var(--m3-on-primary)',
                }}
              >
                {bn ? 'বুঝেছি' : 'Got it'}
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
}

export function OfflineIndicator({ bn = true }: { bn?: boolean }) {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div
      className="fixed bottom-[calc(4.75rem+env(safe-area-inset-bottom))] lg:bottom-4 left-3 right-3 sm:right-auto sm:left-4 z-40 flex items-center gap-2 rounded-xl bg-amber-600 px-3 py-2 text-xs font-semibold text-white shadow-lg"
      role="status"
    >
      <WifiOff className="w-4 h-4 shrink-0" />
      <span className="truncate">
        {bn
          ? 'অফলাইন মোড সক্রিয় — সকল তথ্য ডিভাইসে সংরক্ষিত থাকছে'
          : 'Offline Mode — All farm data runs locally from device'}
      </span>
    </div>
  );
}
