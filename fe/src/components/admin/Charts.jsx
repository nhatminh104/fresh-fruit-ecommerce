import { useEffect, useRef, useState } from 'react';
import { CHART, niceTicks, smoothAreaPath, smoothLinePath } from '../../utils/chart';


// Đo bề rộng thật của khung để SVG vẽ đúng tỉ lệ (chữ trục không bị kéo giãn).
function useWidth() {
  const ref = useRef(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const node = ref.current;
    if (!node) return undefined;
    const observer = new ResizeObserver(([entry]) => setWidth(Math.round(entry.contentRect.width)));
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  return [ref, width];
}

function SrTable({ caption, rows }) {
  return (
    <table className="sr-only">
      <caption>{caption}</caption>
      <tbody>
        {rows.map(([label, value]) => (
          <tr key={label}>
            <th scope="row">{label}</th>
            <td>{value}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

// Biểu đồ vùng một chuỗi, đường cong mượt, crosshair + tooltip khi rê chuột/chạm.
export function AreaChart({ data, formatValue = String, formatAxis = String, height = 260, label = 'Biểu đồ', detail }) {
  const [ref, width] = useWidth();
  const [active, setActive] = useState(null);
  const pad = { top: 16, right: 24, bottom: 28, left: 48 };
  const innerW = Math.max(width - pad.left - pad.right, 0);
  const innerH = height - pad.top - pad.bottom;
  const max = Math.max(...data.map((d) => d.value), 0);
  const ticks = niceTicks(max);
  const top = ticks[ticks.length - 1] || 1;
  const step = data.length > 1 ? innerW / (data.length - 1) : 0;
  const points = data.map((d, i) => ({ x: pad.left + i * step, y: pad.top + innerH - (d.value / top) * innerH }));
  const baseY = pad.top + innerH;

  const pick = (clientX) => {
    const rect = ref.current.getBoundingClientRect();
    const x = clientX - rect.left - pad.left;
    setActive(Math.max(0, Math.min(data.length - 1, Math.round(x / (step || 1)))));
  };

  const current = active != null ? data[active] : null;
  const point = active != null ? points[active] : null;

  return (
    <div ref={ref} className="relative w-full" style={{ height }}>
      {width > 0 && (
        <svg
          width={width}
          height={height}
          role="img"
          aria-label={label}
          className="touch-none select-none"
          onMouseMove={(e) => pick(e.clientX)}
          onMouseLeave={() => setActive(null)}
          onTouchStart={(e) => pick(e.touches[0].clientX)}
          onTouchMove={(e) => pick(e.touches[0].clientX)}
        >
          <defs>
            <linearGradient id="area-fill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={CHART.line} stopOpacity="0.14" />
              <stop offset="100%" stopColor={CHART.line} stopOpacity="0" />
            </linearGradient>
          </defs>
          {ticks.map((t) => {
            const y = pad.top + innerH - (t / top) * innerH;
            return (
              <g key={t}>
                <line x1={pad.left} x2={width - pad.right} y1={y} y2={y} stroke={CHART.grid} strokeWidth="1" strokeDasharray={t === 0 ? undefined : '2 5'} shapeRendering="crispEdges" />
                <text x={pad.left - 8} y={y} dy="0.32em" textAnchor="end" fontSize="11" fill={CHART.axis}>
                  {formatAxis(t)}
                </text>
              </g>
            );
          })}
          {data.map((d, i) => (step >= 64 || i % 2 === 0) && (
            <text key={d.label} x={points[i].x} y={height - 8} textAnchor={i === 0 ? "start" : i === data.length - 1 ? "end" : "middle"} fontSize="11" fill={CHART.axis}>
              {d.label}
            </text>
          ))}
          <path d={smoothAreaPath(points, baseY)} fill="url(#area-fill)" />
          <path d={smoothLinePath(points)} fill="none" stroke={CHART.line} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
          {points.map((p, i) => (
            <circle key={data[i].label} cx={p.x} cy={p.y} r={active === i ? 0 : 2.5} fill={CHART.surface} stroke={CHART.line} strokeWidth="1.25" />
          ))}
          {point && (
            <g>
              <line x1={point.x} x2={point.x} y1={pad.top} y2={baseY} stroke={CHART.axis} strokeOpacity="0.4" strokeDasharray="2 3" />
              <circle cx={point.x} cy={point.y} r="8" fill={CHART.line} fillOpacity="0.12" />
              <circle cx={point.x} cy={point.y} r="3.5" fill={CHART.line} stroke={CHART.surface} strokeWidth="1.5" />
            </g>
          )}
        </svg>
      )}
      {current && (
        <div
          className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-full whitespace-nowrap rounded-md border border-surface-border bg-white px-3 py-2 text-xs shadow-card"
          style={{ left: Math.min(Math.max(point.x, 70), width - 70), top: point.y - 10 }}
        >
          <p className="font-semibold text-ink-muted">{current.label}</p>
          <p className="text-sm font-bold text-ink">{formatValue(current.value)}</p>
          {detail && <p className="text-ink-muted">{detail(current)}</p>}
        </div>
      )}
      <SrTable caption={label} rows={data.map((d) => [d.label, formatValue(d.value)])} />
    </div>
  );
}

// Đường nhỏ không trục cho thẻ thống kê; rê chuột hiện giá trị điểm gần nhất.
export function Sparkline({ data, formatValue = String, height = 56, label = 'Xu hướng' }) {
  const [ref, width] = useWidth();
  const [active, setActive] = useState(null);
  const max = Math.max(...data.map((d) => d.value), 1);
  const step = data.length > 1 ? (width - 8) / (data.length - 1) : 0;
  const points = data.map((d, i) => ({ x: 4 + i * step, y: 4 + (height - 8) * (1 - d.value / max) }));
  const pick = (clientX) => {
    const rect = ref.current.getBoundingClientRect();
    setActive(Math.max(0, Math.min(data.length - 1, Math.round((clientX - rect.left - 4) / (step || 1)))));
  };
  return (
    <div ref={ref} className="relative w-full" style={{ height }}>
      {width > 0 && (
        <svg width={width} height={height} role="img" aria-label={label} onMouseMove={(e) => pick(e.clientX)} onMouseLeave={() => setActive(null)} onTouchStart={(e) => pick(e.touches[0].clientX)}>
          <defs>
            <linearGradient id="spark-fill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={CHART.line} stopOpacity="0.12" />
              <stop offset="100%" stopColor={CHART.line} stopOpacity="0" />
            </linearGradient>
          </defs>
          <path d={smoothAreaPath(points, height)} fill="url(#spark-fill)" />
          <path d={smoothLinePath(points)} fill="none" stroke={CHART.line} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
          {active != null && <circle cx={points[active].x} cy={points[active].y} r="3" fill={CHART.line} stroke={CHART.surface} strokeWidth="1.5" />}
        </svg>
      )}
      {active != null && (
        <div className="pointer-events-none absolute -top-1 right-0 rounded bg-ink px-2 py-0.5 text-[11px] font-semibold text-white">
          {data[active].label}: {formatValue(data[active].value)}
        </div>
      )}
      <SrTable caption={label} rows={data.map((d) => [d.label, formatValue(d.value)])} />
    </div>
  );
}

// Biểu đồ vòng: các phần cách nhau khe 2px, chú thích luôn có nhãn + số + % (không dựa vào màu).
export function DonutChart({ data, size = 150, thickness = 12, centerLabel = 'Tổng', label = 'Biểu đồ vòng' }) {
  const [hover, setHover] = useState(null);
  const total = data.reduce((sum, d) => sum + d.value, 0);
  const r = (size - thickness) / 2;
  const c = 2 * Math.PI * r;
  const gap = data.filter((d) => d.value > 0).length > 1 ? 2 : 0;
  let offset = 0;
  const shown = hover != null ? data[hover] : null;

  return (
    <div className="flex flex-col items-center gap-5">
      <div className="relative shrink-0" style={{ width: size, height: size }}>
        <svg width={size} height={size} className="-rotate-90" role="img" aria-label={label}>
          <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={CHART.track} strokeWidth={thickness} />
          {total > 0 &&
            data.map((d, i) => {
              const len = (d.value / total) * c;
              const seg = (
                <circle
                  key={d.label}
                  cx={size / 2}
                  cy={size / 2}
                  r={r}
                  fill="none"
                  stroke={d.color}
                  strokeWidth={hover === i ? thickness + 3 : thickness}
                  strokeDasharray={`${Math.max(len - gap, 0)} ${c}`}
                  strokeDashoffset={-offset}
                  onMouseEnter={() => setHover(i)}
                  onMouseLeave={() => setHover(null)}
                  className="cursor-pointer transition-[stroke-width]"
                />
              );
              offset += len;
              return d.value > 0 ? seg : null;
            })}
        </svg>
        <div className="pointer-events-none absolute inset-0 grid place-items-center text-center">
          <span>
            <span className="block font-display text-2xl font-bold text-ink">{shown ? shown.value : total}</span>
            <span className="block max-w-[6rem] text-[11px] leading-tight text-ink-muted">{shown ? shown.label : centerLabel}</span>
          </span>
        </div>
      </div>
      <ul className="w-full space-y-2 text-sm">
        {data.map((d, i) => (
          <li key={d.label} className={`flex items-center justify-between gap-3 rounded px-1 ${hover === i ? 'bg-surface-subtle' : ''}`} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}>
            <span className="flex items-center gap-2 text-ink">
              <span className="h-3 w-3 shrink-0 rounded-sm" style={{ background: d.color }} aria-hidden="true" />
              {d.label}
            </span>
            <span className="font-semibold text-ink">
              {d.value} <span className="text-xs font-normal text-ink-muted">({total ? Math.round((d.value / total) * 100) : 0}%)</span>
            </span>
          </li>
        ))}
      </ul>
      <SrTable caption={label} rows={data.map((d) => [d.label, d.value])} />
    </div>
  );
}

// Vòng tiến độ cho thẻ KPI (chỉ dùng khi % có nghĩa thật).
export function RingProgress({ percent, size = 60, color = CHART.line, label }) {
  const thickness = 4;
  const r = (size - thickness) / 2;
  const c = 2 * Math.PI * r;
  const value = Math.max(0, Math.min(100, percent || 0));
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }} role="img" aria-label={label || `${value}%`}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={CHART.track} strokeWidth={thickness} />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth={thickness} strokeLinecap="round" strokeDasharray={`${(value / 100) * c} ${c}`} />
      </svg>
      <span className="absolute inset-0 grid place-items-center text-xs font-bold text-ink">{Math.round(value)}%</span>
    </div>
  );
}
