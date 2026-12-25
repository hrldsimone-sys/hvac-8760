"use client";

interface LineChartProps {
  values: number[];
  height?: number;
  color?: string;
  label?: string;
  unit?: string;
}

/** 极简 SVG 折线图（不引第三方图表库，与 design 的轻量 SVG 图表风格一致）。 */
export default function LineChart({ values, height = 160, color = "var(--primary)", label, unit = "" }: LineChartProps) {
  const n = values.length;
  if (n === 0) return null;
  const w = 800;
  const h = height;
  const pad = 28;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const stepX = (w - pad * 2) / Math.max(1, n - 1);
  const pts = values
    .map((v, i) => `${(pad + i * stepX).toFixed(1)},${(h - pad - ((v - min) / span) * (h - pad * 2)).toFixed(1)}`)
    .join(" ");
  const lastX = pad + (n - 1) * stepX;
  return (
    <div className="w-full">
      {label && <div className="mb-1 text-xs text-muted-foreground">{label}</div>}
      <svg viewBox={`0 0 ${w} ${h}`} className="h-auto w-full" role="img" aria-label={label || "折线图"}>
        <line x1={pad} y1={pad} x2={pad} y2={h - pad} stroke="currentColor" strokeOpacity="0.2" />
        <line x1={pad} y1={h - pad} x2={w - pad} y2={h - pad} stroke="currentColor" strokeOpacity="0.2" />
        <text x={pad - 4} y={pad + 4} textAnchor="end" fontSize="10" fill="currentColor" opacity="0.6">{max.toFixed(2)}{unit}</text>
        <text x={pad - 4} y={h - pad} textAnchor="end" fontSize="10" fill="currentColor" opacity="0.6">{min.toFixed(2)}{unit}</text>
        <polyline points={pts} fill="none" stroke={color} strokeWidth="1.2" vectorEffect="non-scaling-stroke" />
        <text x={w - pad} y={h - 6} textAnchor="end" fontSize="10" fill="currentColor" opacity="0.5">{n} 点</text>
      </svg>
    </div>
  );
}
