export interface BarSeriesPoint {
  label: string;
  primary: number;
  secondary?: number;
}

export function DualBarChart({
  data,
  primaryLabel,
  secondaryLabel,
}: {
  data: BarSeriesPoint[];
  primaryLabel: string;
  secondaryLabel?: string;
}) {
  if (data.length === 0) {
    return (
      <div
        className="text-xs py-6 text-center rounded-xl border border-dashed"
        style={{
          borderColor: 'var(--m3-outline)',
          color: 'var(--m3-on-surface-variant)',
        }}
      >
        গ্রাফ দেখানোর জন্য পর্যাপ্ত তথ্য নেই / No chart data yet
      </div>
    );
  }

  const maxVal = Math.max(
    1,
    ...data.flatMap((d) => [d.primary, d.secondary || 0]),
  );

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-4 text-xs">
        <span className="inline-flex items-center gap-1.5">
          <span
            className="w-3 h-3 rounded-sm inline-block"
            style={{ backgroundColor: 'var(--m3-primary)' }}
          />
          {primaryLabel}
        </span>
        {secondaryLabel && (
          <span className="inline-flex items-center gap-1.5">
            <span
              className="w-3 h-3 rounded-sm inline-block"
              style={{ backgroundColor: 'var(--m3-error)' }}
            />
            {secondaryLabel}
          </span>
        )}
      </div>
      <div className="space-y-2.5">
        {data.map((d, idx) => (
          <div key={`${d.label}-${idx}`} className="space-y-1">
            <div className="flex justify-between text-xs">
              <span className="font-medium">{d.label}</span>
              <span style={{ color: 'var(--m3-on-surface-variant)' }}>
                {d.primary.toLocaleString()}
                {d.secondary !== undefined
                  ? ` / ${d.secondary.toLocaleString()}`
                  : ''}
              </span>
            </div>
            <div className="space-y-1">
              <div
                className="h-2.5 w-full rounded-full overflow-hidden"
                style={{ backgroundColor: 'var(--m3-surface-variant)' }}
              >
                <div
                  className="h-full rounded-full transition-all"
                  style={{
                    width: `${Math.min(100, Math.max(2, (d.primary / maxVal) * 100))}%`,
                    backgroundColor: 'var(--m3-primary)',
                  }}
                />
              </div>
              {d.secondary !== undefined && (
                <div
                  className="h-2.5 w-full rounded-full overflow-hidden"
                  style={{ backgroundColor: 'var(--m3-surface-variant)' }}
                >
                  <div
                    className="h-full rounded-full transition-all"
                    style={{
                      width: `${Math.min(100, Math.max(2, (d.secondary / maxVal) * 100))}%`,
                      backgroundColor: 'var(--m3-error)',
                    }}
                  />
                </div>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function SimpleLineChart({
  series,
  unit = '',
}: {
  series: Array<{ name: string; color: string; points: Array<{ label: string; value: number }> }>;
  unit?: string;
}) {
  const allPoints = series.flatMap((s) => s.points);
  if (allPoints.length === 0) {
    return (
      <div
        className="text-xs py-6 text-center rounded-xl border border-dashed"
        style={{
          borderColor: 'var(--m3-outline)',
          color: 'var(--m3-on-surface-variant)',
        }}
      >
        কোনো ডেটা পয়েন্ট নেই / No data points
      </div>
    );
  }

  const maxVal = Math.max(1, ...allPoints.map((p) => p.value));
  const minVal = Math.min(0, ...allPoints.map((p) => p.value));
  const range = Math.max(1, maxVal - minVal);
  const w = 480;
  const h = 150;
  const pad = 22;

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-3 text-xs">
        {series.map((s, sIdx) => (
          <span key={`${s.name}-${sIdx}`} className="inline-flex items-center gap-1.5">
            <span
              className="w-2.5 h-2.5 rounded-full inline-block"
              style={{ backgroundColor: s.color }}
            />
            {s.name}
          </span>
        ))}
      </div>
      <div className="overflow-x-auto">
        <svg viewBox={`0 0 ${w} ${h}`} className="w-full min-w-[320px] h-40">
          <line
            x1={pad}
            y1={h - pad}
            x2={w - pad}
            y2={h - pad}
            stroke="var(--m3-outline)"
            strokeWidth="1"
          />
          {series.map((s, sIdx) => {
            const pts = s.points;
            if (pts.length === 0) return null;
            const coords = pts.map((p, idx) => {
              const x =
                pts.length === 1
                  ? w / 2
                  : pad + (idx / (pts.length - 1)) * (w - pad * 2);
              const y =
                h - pad - ((p.value - minVal) / range) * (h - pad * 2);
              return { x, y, ...p };
            });
            const poly = coords.map((c) => `${c.x},${c.y}`).join(' ');
            return (
              <g key={`${s.name}-${sIdx}`}>
                {coords.length > 1 && (
                  <polyline
                    fill="none"
                    stroke={s.color}
                    strokeWidth="2.5"
                    points={poly}
                  />
                )}
                {coords.map((c, idx) => (
                  <g key={idx}>
                    <circle cx={c.x} cy={c.y} r="4" fill={s.color} />
                    <text
                      x={c.x}
                      y={c.y - 8}
                      textAnchor="middle"
                      fontSize="9"
                      fill="var(--m3-on-surface)"
                    >
                      {c.value.toFixed(1)}
                      {unit}
                    </text>
                    <text
                      x={c.x}
                      y={h - 6}
                      textAnchor="middle"
                      fontSize="8"
                      fill="var(--m3-on-surface-variant)"
                    >
                      {c.label.slice(-5)}
                    </text>
                  </g>
                ))}
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}

export interface DonutSegment {
  label: string;
  value: number;
  color: string;
}

export function DonutChart({
  segments,
  totalLabel,
  formatValue,
}: {
  segments: DonutSegment[];
  totalLabel?: string;
  formatValue?: (v: number) => string;
}) {
  const nonZero = segments.filter((s) => s.value > 0);
  const total = nonZero.reduce((sum, s) => sum + s.value, 0);

  if (total <= 0) {
    return (
      <div
        className="text-xs py-6 text-center rounded-xl border border-dashed"
        style={{
          borderColor: 'var(--m3-outline)',
          color: 'var(--m3-on-surface-variant)',
        }}
      >
        গ্রাফ দেখানোর জন্য পর্যাপ্ত তথ্য নেই / No chart data yet
      </div>
    );
  }

  const size = 148;
  const stroke = 24;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  let offset = 0;

  return (
    <div className="flex flex-col sm:flex-row items-center gap-4">
      <div className="relative shrink-0" style={{ width: size, height: size }}>
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
          <circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            stroke="var(--m3-surface-variant)"
            strokeWidth={stroke}
          />
          {nonZero.map((seg, idx) => {
            const frac = seg.value / total;
            const dash = frac * c;
            const dashOffset = -offset;
            offset += dash;
            return (
              <circle
                key={`${seg.label}-${idx}`}
                cx={size / 2}
                cy={size / 2}
                r={r}
                fill="none"
                stroke={seg.color}
                strokeWidth={stroke}
                strokeDasharray={`${dash} ${Math.max(0, c - dash)}`}
                strokeDashoffset={dashOffset}
                transform={`rotate(-90 ${size / 2} ${size / 2})`}
              />
            );
          })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none px-4">
          {totalLabel && (
            <span className="text-[10px]" style={{ color: 'var(--m3-on-surface-variant)' }}>
              {totalLabel}
            </span>
          )}
          <span className="text-xs font-bold tabular-nums truncate max-w-full">
            {formatValue ? formatValue(total) : total.toLocaleString()}
          </span>
        </div>
      </div>

      <div className="flex-1 w-full space-y-1.5 text-xs">
        {nonZero.map((seg, idx) => {
          const pct = (seg.value / total) * 100;
          return (
            <div key={`${seg.label}-${idx}`} className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 min-w-0">
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: seg.color }}
                />
                <span className="truncate">{seg.label}</span>
              </span>
              <span className="tabular-nums font-semibold shrink-0">
                {formatValue ? formatValue(seg.value) : seg.value.toLocaleString()} ({pct.toFixed(0)}%)
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

