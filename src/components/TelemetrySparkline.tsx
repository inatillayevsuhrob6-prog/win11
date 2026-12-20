interface TelemetrySparklineProps {
  title: string;
  valueLabel: string;
  subtitle: string;
  data: number[];
  max?: number;
  strokeColor?: string;
}

export function TelemetrySparkline({
  title,
  valueLabel,
  subtitle,
  data,
  max = 100,
  strokeColor = 'var(--accent)',
}: TelemetrySparklineProps) {
  const width = 260;
  const height = 64;
  const pad = 4;
  const points = data.length > 1 ? data : [0, 0];

  const coords = points.map((val, i) => {
    const x = pad + (i / (points.length - 1)) * (width - pad * 2);
    const clamped = Math.max(0, Math.min(max, val));
    const y = height - pad - (clamped / max) * (height - pad * 2);
    return { x, y };
  });

  const linePath = coords
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(' ');
  const areaPath = `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${height} L ${coords[0].x.toFixed(1)} ${height} Z`;

  return (
    <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 flex flex-col gap-3">
      <div className="flex items-baseline justify-between gap-3">
        <span className="text-xs font-medium text-[var(--text-muted)] truncate">{title}</span>
        <span className="font-mono-data text-lg font-semibold text-[var(--text-primary)] whitespace-nowrap shrink-0">
          {valueLabel}
        </span>
      </div>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-16 overflow-visible"
        role="img"
        aria-label={`${title} history: ${valueLabel}`}
      >
        <defs>
          <linearGradient id={`grad-${title.replace(/\s+/g, '-')}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={strokeColor} stopOpacity="0.22" />
            <stop offset="100%" stopColor={strokeColor} stopOpacity="0.01" />
          </linearGradient>
        </defs>
        <path d={areaPath} fill={`url(#grad-${title.replace(/\s+/g, '-')})`} />
        <path
          d={linePath}
          fill="none"
          stroke={strokeColor}
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      <span className="text-xs text-[var(--text-muted)] tabular-nums">{subtitle}</span>
    </div>
  );
}
