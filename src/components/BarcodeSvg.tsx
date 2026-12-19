import { useEffect, useMemo, useRef, useState } from 'react';
import QRCode from 'qrcode';
import jsQR from 'jsqr';
import { TgaQrScanBeam } from './TgaBrandSystem';
import {
  decodeCode128FromRgba,
  encodeCode128B,
  sanitizeCode128B,
} from '../data/code128';

// Real ISO/IEC 15417 Code-128B 1D barcode SVG (scannable by hardware, phone & offline JS decoder)
export function BarcodeSvg({
  value,
  height = 44,
}: {
  value: string;
  height?: number;
}) {
  const safe = sanitizeCode128B(value);
  const encoded = useMemo(() => encodeCode128B(safe, 10), [safe]);
  // Render crisp 1.5px per module (capped so long IDs fit neatly on mobile cards)
  const modulePx = encoded.totalModules > 170 ? 1.25 : 1.5;
  const svgWidth = Math.round(encoded.totalModules * modulePx);

  return (
    <div
      className="inline-flex flex-col items-center bg-white px-2.5 py-1.5 rounded-lg border border-neutral-200 max-w-full overflow-x-auto"
      data-barcode-format="CODE128"
      data-barcode-value={safe}
    >
      <svg
        width={svgWidth}
        height={height}
        viewBox={`0 0 ${encoded.totalModules} ${height}`}
        preserveAspectRatio="none"
        shapeRendering="crispEdges"
        role="img"
        aria-label={`Code 128 Barcode ${safe}`}
        className="max-w-full h-auto"
      >
        <rect x={0} y={0} width={encoded.totalModules} height={height} fill="#FFFFFF" />
        {encoded.bars.map((b, idx) => (
          <rect
            key={idx}
            x={b.x}
            y={2}
            width={b.w}
            height={height - 4}
            fill="#000000"
          />
        ))}
      </svg>
      <span className="text-[10px] font-mono text-neutral-900 tracking-wider mt-0.5 select-all">
        {safe}
      </span>
    </div>
  );
}

export function QrCodeImage({
  value,
  size = 180,
}: {
  value: string;
  size?: number;
}) {
  const [src, setSrc] = useState('');
  useEffect(() => {
    let active = true;
    const clean = (value || '').trim();
    if (!clean) {
      setSrc('');
      return;
    }
    QRCode.toDataURL(clean, {
      width: Math.max(size, 180),
      margin: 2,
      errorCorrectionLevel: 'M',
      color: { dark: '#000000', light: '#FFFFFF' },
    })
      .then((url) => {
        if (active) setSrc(url);
      })
      .catch(() => {
        if (active) setSrc('');
      });
    return () => {
      active = false;
    };
  }, [value, size]);

  if (!src) return null;
  return (
    <img
      src={src}
      alt={`QR ${value}`}
      width={size}
      height={size}
      data-qr-value={value}
      className="rounded-xl bg-white p-1.5 border border-neutral-200"
      style={{ imageRendering: 'pixelated' }}
    />
  );
}

const SUPPORTED_DETECTOR_FORMATS = [
  'qr_code',
  'code_128',
  'code_39',
  'code_93',
  'ean_13',
  'ean_8',
  'upc_a',
  'upc_e',
  'codabar',
  'itf',
  'data_matrix',
  'aztec',
  'pdf417',
];

type NativeBarcodeDetector = {
  detect: (src: CanvasImageSource) => Promise<Array<{ rawValue: string }>>;
};

type NativeBarcodeDetectorCtor = {
  new (opts?: { formats?: string[] }): NativeBarcodeDetector;
  getSupportedFormats?: () => Promise<string[]>;
};

async function createNativeDetector(): Promise<NativeBarcodeDetector | null> {
  const win = window as unknown as {
    BarcodeDetector?: NativeBarcodeDetectorCtor;
  };
  if (!win.BarcodeDetector) return null;
  try {
    if (typeof win.BarcodeDetector.getSupportedFormats === 'function') {
      const supported = await win.BarcodeDetector.getSupportedFormats();
      const formats = SUPPORTED_DETECTOR_FORMATS.filter((f) =>
        supported.includes(f),
      );
      if (formats.length > 0) {
        return new win.BarcodeDetector({ formats });
      }
    }
    return new win.BarcodeDetector();
  } catch {
    return null;
  }
}

async function decodeCanvasAnyFormat(
  canvas: HTMLCanvasElement,
  ctx: CanvasRenderingContext2D,
  detector: NativeBarcodeDetector | null,
): Promise<string | null> {
  // 1) Native BarcodeDetector (fastest, supports QR + EAN/UPC/Code39/Code128 on Chromium/Android)
  if (detector) {
    try {
      const found = await detector.detect(canvas);
      const val = found.find((item) => item?.rawValue?.trim())?.rawValue?.trim();
      if (val) return val;
    } catch {
      // continue to offline JS fallbacks
    }
  }

  const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);

  // 2) Offline QR decoder (handles normal and inverted dark-mode QR codes)
  const qr = jsQR(imgData.data, imgData.width, imgData.height, {
    inversionAttempts: 'attemptBoth',
  });
  if (qr?.data?.trim()) return qr.data.trim();

  // 3) Offline pure-JS Code-128B 1D barcode decoder
  const code128 = decodeCode128FromRgba(
    imgData.data,
    imgData.width,
    imgData.height,
  );
  if (code128?.trim()) return code128.trim();

  return null;
}

export async function decodeCodeFromImageFile(file: File): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('image'));
      el.src = url;
    });

    const maxSide = 1280;
    const scale = Math.min(1, maxSide / Math.max(img.width, img.height, 1));
    const w = Math.max(1, Math.round(img.width * scale));
    const h = Math.max(1, Math.round(img.height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) throw new Error('canvas');

    // Fill white background so transparent PNG QR/barcodes scan cleanly
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(img, 0, 0, w, h);

    const detector = await createNativeDetector();
    const direct = await decodeCanvasAnyFormat(canvas, ctx, detector);
    if (direct) return direct;

    // Retry rotated 90 degrees clockwise (handles vertical barcodes / sideways photos)
    const rotCanvas = document.createElement('canvas');
    rotCanvas.width = h;
    rotCanvas.height = w;
    const rCtx = rotCanvas.getContext('2d', { willReadFrequently: true });
    if (rCtx) {
      rCtx.fillStyle = '#FFFFFF';
      rCtx.fillRect(0, 0, h, w);
      rCtx.translate(h / 2, w / 2);
      rCtx.rotate(Math.PI / 2);
      rCtx.drawImage(canvas, -w / 2, -h / 2);
      const rotated = await decodeCanvasAnyFormat(rotCanvas, rCtx, detector);
      if (rotated) return rotated;
    }

    throw new Error('Code not detected');
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function UniversalCodeScannerModal({
  open,
  title,
  onDetected,
  onClose,
}: {
  open: boolean;
  title: string;
  onDetected: (code: string) => void;
  onClose: () => void;
}) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const onDetectedRef = useRef(onDetected);
  onDetectedRef.current = onDetected;

  const trackRef = useRef<MediaStreamTrack | null>(null);
  const [err, setErr] = useState('');
  const [statusMsg, setStatusMsg] = useState('');
  const [torchSupported, setTorchSupported] = useState(false);
  const [torchOn, setTorchOn] = useState(false);
  const [manualCode, setManualCode] = useState('');
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    if (!open) return;
    setErr('');
    setStatusMsg('');
    setTorchOn(false);
    setTorchSupported(false);

    let cancelled = false;
    let stream: MediaStream | null = null;
    let rafId = 0;
    let lastScanAt = 0;
    let frameCount = 0;
    let busy = false;

    async function start() {
      try {
        if (!navigator.mediaDevices?.getUserMedia) {
          setErr('ক্যামেরা পাওয়া যায়নি / Camera unavailable — নিচে ছবি আপলোড বা ID লিখুন');
          return;
        }
        stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: 'environment' },
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
          audio: false,
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        const track = stream.getVideoTracks()[0] || null;
        trackRef.current = track;
        if (track && typeof track.getCapabilities === 'function') {
          const caps = track.getCapabilities() as { torch?: boolean };
          if (caps.torch) setTorchSupported(true);
        }

        const video = videoRef.current;
        if (!video) return;
        video.srcObject = stream;
        await video.play();

        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        const detector = await createNativeDetector();

        const tick = async (ts: number) => {
          if (cancelled || !videoRef.current) return;
          // Throttle decode pass to ~8 FPS to keep UI smooth & cool on mobile
          if (!busy && ts - lastScanAt >= 120 && video.readyState >= video.HAVE_CURRENT_DATA) {
            busy = true;
            lastScanAt = ts;
            frameCount++;
            try {
              const vw = video.videoWidth || 640;
              const vh = video.videoHeight || 480;
              const scale = Math.min(1, 960 / Math.max(vw, vh));
              canvas.width = Math.max(1, Math.round(vw * scale));
              canvas.height = Math.max(1, Math.round(vh * scale));
              if (ctx) {
                ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
                const found = await decodeCanvasAnyFormat(canvas, ctx, detector);
                if (found && !cancelled) {
                  onDetectedRef.current(found);
                  return;
                }
                // Every 4th frame, check rotated center crop for vertical barcodes
                if (frameCount % 4 === 0 && !cancelled) {
                  const rot = document.createElement('canvas');
                  rot.width = canvas.height;
                  rot.height = canvas.width;
                  const rCtx = rot.getContext('2d', { willReadFrequently: true });
                  if (rCtx) {
                    rCtx.translate(rot.width / 2, rot.height / 2);
                    rCtx.rotate(Math.PI / 2);
                    rCtx.drawImage(canvas, -canvas.width / 2, -canvas.height / 2);
                    const rImg = rCtx.getImageData(0, 0, rot.width, rot.height);
                    const rotCode = decodeCode128FromRgba(rImg.data, rot.width, rot.height);
                    if (rotCode && !cancelled) {
                      onDetectedRef.current(rotCode);
                      return;
                    }
                  }
                }
              }
            } catch {
              // ignore single frame error
            } finally {
              busy = false;
            }
          }
          if (!cancelled) {
            rafId = requestAnimationFrame((nextTs) => void tick(nextTs));
          }
        };
        rafId = requestAnimationFrame((nextTs) => void tick(nextTs));
      } catch {
        setErr('ক্যামেরা অ্যাক্সেস পাওয়া যায়নি / Camera permission denied — ছবি আপলোড বা ID লিখুন');
      }
    }
    void start();

    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
      trackRef.current = null;
      if (stream) stream.getTracks().forEach((t) => t.stop());
    };
  }, [open, retryCount]);

  const toggleTorch = async () => {
    const track = trackRef.current;
    if (!track) return;
    try {
      const next = !torchOn;
      await track.applyConstraints({
        advanced: [{ torch: next } as MediaTrackConstraintSet],
      });
      setTorchOn(next);
    } catch {
      setStatusMsg('ফ্ল্যাশলাইট চালু করা যায়নি / Torch unavailable');
    }
  };

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center bg-black/60 p-3 sm:p-4 overflow-y-auto scroll-touch">
      <div
        className="w-full max-w-sm rounded-2xl border p-4 space-y-3 my-auto max-h-[90dvh] overflow-y-auto scroll-touch"
        style={{
          backgroundColor: 'var(--m3-surface)',
          borderColor: 'var(--m3-outline)',
        }}
      >
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-base font-semibold">{title}</h3>
          {torchSupported && !err && (
            <button
              type="button"
              onClick={() => void toggleTorch()}
              className="px-2.5 py-1 rounded-lg border text-xs font-medium cursor-pointer"
              style={{ borderColor: 'var(--m3-outline)', color: 'var(--m3-primary)' }}
            >
              {torchOn ? 'Flash Off' : 'Flash On'}
            </button>
          )}
        </div>

        {err ? (
          <div className="space-y-2 rounded-xl border p-3 text-xs" style={{ borderColor: 'var(--m3-outline)' }}>
            <p style={{ color: 'var(--m3-error)' }}>{err}</p>
            <button
              type="button"
              onClick={() => setRetryCount((c) => c + 1)}
              className="px-3 py-1.5 rounded-lg border font-medium cursor-pointer"
              style={{ borderColor: 'var(--m3-outline)', color: 'var(--m3-primary)' }}
            >
              আবার চেষ্টা / Retry Camera
            </button>
          </div>
        ) : (
          <div className="relative w-full aspect-square rounded-xl overflow-hidden bg-black">
            <video
              ref={videoRef}
              playsInline
              muted
              autoPlay
              className="w-full h-full object-cover"
            />
            <TgaQrScanBeam active={!err} />
          </div>
        )}

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="flex-1 px-3 py-2 rounded-xl border text-xs font-medium cursor-pointer"
            style={{ borderColor: 'var(--m3-outline)', color: 'var(--m3-primary)' }}
          >
            গ্যালারি ছবি / Scan Image
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) {
                setStatusMsg('স্ক্যান হচ্ছে... / Decoding...');
                decodeCodeFromImageFile(f)
                  .then((code) => {
                    setStatusMsg('');
                    onDetectedRef.current(code);
                  })
                  .catch(() =>
                    setStatusMsg('ছবিতে QR বা Barcode পাওয়া যায়নি / No code found'),
                  );
              }
              e.target.value = '';
            }}
          />
        </div>

        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            const clean = manualCode.trim();
            if (!clean) return;
            setManualCode('');
            onDetectedRef.current(clean);
          }}
        >
          <input
            type="text"
            value={manualCode}
            onChange={(e) => setManualCode(e.target.value)}
            placeholder="ID / Barcode লিখুন (TAF-GT-000001)"
            className="flex-1 min-w-0 rounded-xl border px-3 py-2 text-xs outline-none"
            style={{
              backgroundColor: 'var(--m3-background)',
              borderColor: 'var(--m3-outline)',
            }}
          />
          <button
            type="submit"
            className="px-3 py-2 rounded-xl text-xs font-semibold cursor-pointer"
            style={{
              backgroundColor: 'var(--m3-primary)',
              color: 'var(--m3-on-primary)',
            }}
          >
            খুঁজুন
          </button>
        </form>

        {statusMsg && (
          <p className="text-[11px]" style={{ color: 'var(--m3-on-surface-variant)' }}>
            {statusMsg}
          </p>
        )}

        <div className="flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-sm font-medium cursor-pointer"
            style={{ color: 'var(--m3-primary)' }}
          >
            বন্ধ / Close
          </button>
        </div>
      </div>
    </div>
  );
}
