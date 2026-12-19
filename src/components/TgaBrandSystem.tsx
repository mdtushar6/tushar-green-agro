import { useEffect, useId, useState } from 'react';
import type { AppLanguage } from '../data/farmTypes';

export type LogoVariant = 'badge' | 'transparent' | 'dark' | 'monochrome';

export function TgaBrandLogo({
  size = 36,
  variant = 'badge',
  className = '',
}: {
  size?: number;
  variant?: LogoVariant;
  className?: string;
}) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const bgId = `tga-bg-${uid}`;
  const leafId = `tga-leaf-${uid}`;
  const goldId = `tga-gold-${uid}`;

  if (variant === 'monochrome') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 1024 1024"
        fill="none"
        className={className}
        aria-label="Tushar Green Agro Monochrome Logo"
      >
        <path
          d="M542 246 C628 190 744 218 794 308 C738 242 628 224 548 266 Z"
          fill="currentColor"
        />
        <circle cx="678" cy="296" r="44" fill="currentColor" />
        <path
          d="M168 696 C192 414 348 206 582 158 C564 404 436 616 232 714 Z"
          fill="currentColor"
        />
        <path
          d="M518 686 C522 574 552 508 604 470 C588 418 608 360 656 340 C634 382 636 420 656 444 C676 440 698 444 716 454 C748 428 784 428 800 444 C782 470 762 484 748 492 L804 530 C816 538 816 554 804 568 L774 594 C760 606 740 604 726 594 C732 610 726 626 712 636 L718 686 Z"
          fill="currentColor"
        />
        <path
          d="M180 774 Q512 694 844 774 Q512 722 180 774 Z"
          fill="currentColor"
        />
      </svg>
    );
  }

  const isTransparent = variant === 'transparent';
  const isDark = variant === 'dark';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 1024 1024"
      fill="none"
      className={className}
      aria-label="Tushar Green Agro Logo"
    >
      <defs>
        <radialGradient id={bgId} cx="30%" cy="22%" r="88%">
          <stop offset="0%" stopColor={isDark ? '#0F2936' : '#00695C'} />
          <stop offset="52%" stopColor={isDark ? '#0B1924' : '#064E3B'} />
          <stop offset="100%" stopColor="#0B1924" />
        </radialGradient>
        <linearGradient id={leafId} x1="170" y1="730" x2="560" y2="160" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={isTransparent ? '#064E3B' : '#00695C'} />
          <stop offset="50%" stopColor="#10B981" />
          <stop offset="100%" stopColor="#34D399" />
        </linearGradient>
        <linearGradient id={goldId} x1="250" y1="220" x2="820" y2="760" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FDE68A" />
          <stop offset="50%" stopColor="#D4AF37" />
          <stop offset="100%" stopColor="#B48A1E" />
        </linearGradient>
      </defs>

      {!isTransparent && (
        <>
          <rect x="24" y="24" width="976" height="976" rx="232" fill={`url(#${bgId})`} />
          <rect
            x="44"
            y="44"
            width="936"
            height="936"
            rx="214"
            stroke={`url(#${goldId})`}
            strokeOpacity={isDark ? '0.26' : '0.34'}
            strokeWidth="6"
          />
          <path
            d="M96 742 C268 660 508 652 928 738 L928 840 C928 892 886 928 834 928 L190 928 C138 928 96 892 96 840 Z"
            fill="#0B1924"
            fillOpacity="0.46"
          />
        </>
      )}

      {/* Sunrise Gold Arc & Sun */}
      <path
        d="M542 260 C626 206 740 232 788 318 C734 256 626 238 548 278 Z"
        fill={`url(#${goldId})`}
      />
      <circle cx="674" cy="306" r="46" fill={`url(#${goldId})`} />

      {/* Emerald Leaf Crest */}
      <path
        d="M188 688 C210 426 356 228 576 184 C558 414 438 614 244 706 Z"
        fill={`url(#${leafId})`}
      />
      <path
        d="M238 666 C338 538 436 402 532 246 C446 410 352 548 256 678 Z"
        fill="#FFFFFF"
        fillOpacity="0.92"
      />

      {/* Dual Livestock: Rear Cattle + Front Goat */}
      <path
        d="M448 682 L456 544 C462 478 498 426 556 402 C548 362 560 326 592 310 C582 342 590 368 612 384 C644 382 678 394 698 418 L720 450 C726 466 714 486 694 492 L656 498 L652 682 Z"
        fill={isTransparent ? '#00695C' : '#A7F3D0'}
        fillOpacity="0.34"
      />
      {!isTransparent && (
        <path
          d="M500 684 C510 562 552 468 640 432 C568 478 528 568 518 684 Z"
          fill={isDark ? '#0B1924' : '#064E3B'}
        />
      )}
      <path
        d="M518 682 C522 574 552 508 602 472 C586 420 606 364 652 344 C630 384 632 422 652 446 C672 442 694 446 712 456 C744 432 778 432 794 446 C776 472 758 486 744 494 L796 530 C808 538 808 552 796 566 L768 592 C754 602 736 600 722 590 C728 606 722 622 708 632 L714 682 Z"
        fill={isTransparent ? '#064E3B' : '#FFFFFF'}
      />
      <circle
        cx="722"
        cy="512"
        r="11"
        fill={isTransparent ? '#FFFFFF' : isDark ? '#0B1924' : '#064E3B'}
      />

      {/* Golden Horizon */}
      <path
        d="M214 764 Q512 690 810 764 Q512 718 214 764 Z"
        fill={`url(#${goldId})`}
      />
    </svg>
  );
}

/**
 * 2-second 4-Stage Cinematic Splash Screen:
 * Stage 1 (0.0-0.3s): Nature Background Fade (#064E3B + radial #00695C -> #0B1924)
 * Stage 2 (0.3-1.0s): Leaf Vein Draw -> Logo Crest & Livestock Formation
 * Stage 3 (1.0-1.5s): Brand Reveal ("Tushar Green Agro" + localized tagline)
 * Stage 4 (1.5-2.0s): Leaf-Breathing Circular Indicator + Smooth Fade-Out
 */
export function TgaSplashScreen({
  language,
  onComplete,
}: {
  language: AppLanguage;
  onComplete: () => void;
}) {
  const bn = language === 'bn';
  const [exiting, setExiting] = useState(false);

  useEffect(() => {
    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reducedMotion) {
      const quickTimer = window.setTimeout(onComplete, 350);
      return () => window.clearTimeout(quickTimer);
    }

    const exitTimer = window.setTimeout(() => setExiting(true), 1550);
    const doneTimer = window.setTimeout(onComplete, 2000);
    return () => {
      window.clearTimeout(exitTimer);
      window.clearTimeout(doneTimer);
    };
  }, [onComplete]);

  return (
    <div
      role="status"
      aria-label={bn ? 'Tushar Green Agro চালু হচ্ছে' : 'Loading Tushar Green Agro'}
      onClick={() => {
        setExiting(true);
        window.setTimeout(onComplete, 180);
      }}
      className="fixed inset-0 z-50 flex flex-col items-center justify-center p-6 text-center select-none cursor-pointer transition-opacity duration-500"
      style={{
        background:
          'radial-gradient(circle at 35% 24%, #00695C 0%, #064E3B 54%, #0B1924 100%)',
        color: '#FFFFFF',
        opacity: exiting ? 0 : 1,
        animation: 'tgaBgFade 300ms ease-out both',
      }}
    >
      {/* Subtle Ambient Light Halo */}
      <div
        className="pointer-events-none absolute w-72 h-72 rounded-full blur-3xl opacity-30 tga-anim-motion"
        style={{
          background: 'radial-gradient(circle, #10B981 0%, transparent 72%)',
          animation: 'tgaBreathe 2s ease-in-out infinite',
        }}
      />

      {/* Animated Leaf-to-Logo Crest */}
      <div
        className="relative w-28 h-28 flex items-center justify-center tga-anim-motion"
        style={{ animation: 'tgaLeafDraw 700ms 280ms cubic-bezier(0.16, 1, 0.3, 1) both' }}
      >
        <svg viewBox="0 0 1024 1024" className="w-28 h-28 drop-shadow-2xl" fill="none">
          <defs>
            <linearGradient id="splashLeaf" x1="170" y1="730" x2="560" y2="160" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#00695C" />
              <stop offset="50%" stopColor="#10B981" />
              <stop offset="100%" stopColor="#34D399" />
            </linearGradient>
          </defs>
          <rect x="24" y="24" width="976" height="976" rx="232" fill="#064E3B" fillOpacity="0.9" stroke="#D4AF37" strokeOpacity="0.45" strokeWidth="8" />
          {/* Animated Leaf Line -> Leaf Fill */}
          <path
            d="M188 688 C210 426 356 228 576 184 C558 414 438 614 244 706 Z"
            fill="url(#splashLeaf)"
          />
          <path
            d="M238 666 C338 538 436 402 532 246"
            stroke="#FFFFFF"
            strokeWidth="20"
            strokeLinecap="round"
            strokeDasharray="180"
            style={{ animation: 'tgaStrokeDraw 650ms 320ms ease-out both' }}
          />
          {/* Livestock & Gold Crest Reveal */}
          <g style={{ animation: 'tgaSilhouetteRise 550ms 520ms cubic-bezier(0.16, 1, 0.3, 1) both' }}>
            <path d="M542 260 C626 206 740 232 788 318 C734 256 626 238 548 278 Z" fill="#D4AF37" />
            <circle cx="674" cy="306" r="44" fill="#D4AF37" />
            <path
              d="M448 682 L456 544 C462 478 498 426 556 402 C548 362 560 326 592 310 C582 342 590 368 612 384 C644 382 678 394 698 418 L720 450 C726 466 714 486 694 492 L656 498 L652 682 Z"
              fill="#A7F3D0"
              fillOpacity="0.35"
            />
            <path
              d="M518 682 C522 574 552 508 602 472 C586 420 606 364 652 344 C630 384 632 422 652 446 C672 442 694 446 712 456 C744 432 778 432 794 446 C776 472 758 486 744 494 L796 530 C808 538 808 552 796 566 L768 592 C754 602 736 600 722 590 C728 606 722 622 708 632 L714 682 Z"
              fill="#FFFFFF"
            />
            <circle cx="722" cy="512" r="11" fill="#064E3B" />
            <path d="M214 764 Q512 690 810 764 Q512 718 214 764 Z" fill="#D4AF37" />
          </g>
        </svg>
      </div>

      {/* Stage 3 (1.0s): Brand Title & Localized Tagline */}
      <div
        className="mt-5 space-y-1.5 tga-anim-motion"
        style={{ animation: 'tgaBrandReveal 500ms 960ms cubic-bezier(0.16, 1, 0.3, 1) both' }}
      >
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
          Tushar Green Agro
        </h1>
        <p className="text-sm font-medium" style={{ color: '#A7F3D0' }}>
          {bn ? 'স্মার্ট খামার, সবুজ ভবিষ্যৎ।' : 'Smart Farming. Greener Future.'}
        </p>
      </div>

      {/* Stage 4 (1.5s): Leaf Breathing Circular Emerald Progress */}
      <div
        className="mt-7 flex flex-col items-center gap-2.5 tga-anim-motion"
        style={{ animation: 'tgaBrandReveal 400ms 1200ms ease-out both' }}
      >
        <div className="relative w-10 h-10 flex items-center justify-center">
          <svg className="w-10 h-10 animate-spin" viewBox="0 0 40 40" fill="none">
            <circle cx="20" cy="20" r="16" stroke="rgba(255,255,255,0.18)" strokeWidth="3" />
            <path
              d="M20 4 A16 16 0 0 1 36 20"
              stroke="#10B981"
              strokeWidth="3.5"
              strokeLinecap="round"
            />
            <path
              d="M36 20 A16 16 0 0 1 28 33.8"
              stroke="#D4AF37"
              strokeWidth="3"
              strokeLinecap="round"
            />
          </svg>
          <span
            className="w-2.5 h-2.5 rounded-full"
            style={{ backgroundColor: '#10B981', animation: 'tgaBreathe 1.2s ease-in-out infinite' }}
          />
        </div>
        <span className="text-[11px] tracking-wide text-emerald-100/75">
          {bn ? 'প্রস্তুত হচ্ছে...' : 'Preparing farm workspace...'}
        </span>
      </div>
    </div>
  );
}

/** Dashboard Skeleton Shimmer for initial hydration / switch loading states */
export function TgaDashboardSkeleton() {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Loading dashboard">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {[0, 1, 2, 3].map((i) => (
          <div
            key={i}
            className="h-24 rounded-2xl border p-3.5 tga-shimmer-bar"
            style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}
          >
            <div className="h-3 w-20 rounded bg-emerald-900/10 dark:bg-emerald-200/10" />
            <div className="h-6 w-28 rounded mt-3 bg-emerald-900/15 dark:bg-emerald-200/15" />
          </div>
        ))}
      </div>
      <div
        className="h-44 rounded-2xl border p-4 tga-shimmer-bar"
        style={{ backgroundColor: 'var(--m3-surface)', borderColor: 'var(--m3-outline)' }}
      />
    </div>
  );
}

/** Animated Emerald Checkmark (Data Saving & Successful Vaccination feedback) */
export function TgaCheckmarkBadge({ size = 20 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="10" fill="#10B981" fillOpacity="0.18" stroke="#10B981" strokeWidth="1.75" />
      <path
        d="M7.5 12.5 L10.5 15.5 L16.5 9"
        stroke="#10B981"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeDasharray="24"
        style={{ animation: 'tgaStrokeDraw 320ms ease-out both' }}
      />
    </svg>
  );
}

/** Moving Scan Line Overlay for QR Scanner */
export function TgaQrScanBeam({ active = true }: { active?: boolean }) {
  if (!active) return null;
  return (
    <div className="pointer-events-none absolute inset-3 rounded-xl overflow-hidden border border-emerald-400/50">
      <div
        className="w-full h-0.5 tga-scan-line"
        style={{
          background: 'linear-gradient(90deg, transparent, #10B981 30%, #D4AF37 50%, #10B981 70%, transparent)',
          boxShadow: '0 0 10px rgba(16, 185, 129, 0.75)',
        }}
      />
    </div>
  );
}

/** Animated Green Dots for AI Processing (no fake percentage) */
export function TgaAiThinkingDots({ label }: { label?: string }) {
  return (
    <span className="inline-flex items-center gap-2 text-xs font-medium" style={{ color: 'var(--m3-primary)' }}>
      <span className="inline-flex items-center gap-1" aria-hidden="true">
        {[0, 1, 2].map((idx) => (
          <span
            key={idx}
            className="w-1.5 h-1.5 rounded-full tga-anim-motion"
            style={{
              backgroundColor: '#10B981',
              animation: `tgaDotPulse 1.1s ${idx * 160}ms ease-in-out infinite`,
            }}
          />
        ))}
      </span>
      {label && <span>{label}</span>}
    </span>
  );
}

/** Circular & Linear Indeterminate Progress for Backup, Restore & Reports */
export function TgaProgressIndicator({
  variant = 'circular',
  label,
}: {
  variant?: 'circular' | 'bar';
  label?: string;
}) {
  if (variant === 'bar') {
    return (
      <div className="space-y-1.5" role="progressbar" aria-label={label || 'In progress'}>
        {label && (
          <div className="text-[11px] font-medium" style={{ color: 'var(--m3-primary)' }}>
            {label}
          </div>
        )}
        <div
          className="h-1.5 w-full rounded-full overflow-hidden tga-shimmer-bar"
          style={{ backgroundColor: 'var(--m3-surface-variant)' }}
        >
          <div
            className="h-full w-1/2 rounded-full"
            style={{
              background: 'linear-gradient(90deg, #064E3B, #10B981, #D4AF37)',
            }}
          />
        </div>
      </div>
    );
  }
  return (
    <span className="inline-flex items-center gap-2 text-xs font-medium" style={{ color: 'var(--m3-primary)' }}>
      <svg className="w-4 h-4 animate-spin" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity="0.2" strokeWidth="2.5" />
        <path d="M12 3 A9 9 0 0 1 21 12" stroke="#10B981" strokeWidth="2.5" strokeLinecap="round" />
      </svg>
      {label && <span>{label}</span>}
    </span>
  );
}
