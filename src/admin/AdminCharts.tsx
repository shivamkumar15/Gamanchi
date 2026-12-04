import { useId, useMemo, useState } from 'react';
import type { SalesPoint } from '../lib/admin-types';
import { formatCompactINR, formatINR } from './admin-api';

function buildSmoothPath(points: Array<{ x: number; y: number }>): string {
  if (points.length === 0) return '';
  if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;
  let d = `M ${points[0].x} ${points[0].y}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i === 0 ? i : i - 1];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[i + 2] ?? p2;
    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = p1.y + (p2.y - p0.y) / 6;
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = p2.y - (p3.y - p1.y) / 6;
    d += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
  }
  return d;
}

export function KpiSparkline({
  values,
  tone,
}: {
  values: number[];
  tone: 'green' | 'amber';
}) {
  const uid = useId().replace(/:/g, '');
  const w = 74;
  const h = 38;
  const pad = 4;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = Math.max(1, max - min);

  const pts = values.map((v, i) => ({
    x: pad + (i / Math.max(1, values.length - 1)) * (w - pad * 2),
    y: h - pad - ((v - min) / span) * (h - pad * 2 - 4),
  }));
  const line = buildSmoothPath(pts);
  const area = `${line} L ${pts[pts.length - 1].x} ${h} L ${pts[0].x} ${h} Z`;
  const stroke = tone === 'green' ? '#587846' : '#c9935b';
  const fillTop = tone === 'green' ? 'rgba(88, 120, 70, 0.28)' : 'rgba(201, 147, 91, 0.28)';

  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} className="shrink-0 overflow-visible" aria-hidden="true">
      <defs>
        <linearGradient id={`spark-${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={fillTop} />
          <stop offset="100%" stopColor="rgba(255,255,255,0)" />
        </linearGradient>
      </defs>
      <path d={area} fill={`url(#spark-${uid})`} />
      <path d={line} fill="none" stroke={stroke} strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

export function SalesOverviewChart({
  series,
  height = 220,
}: {
  series: SalesPoint[];
  height?: number;
}) {
  const uid = useId().replace(/:/g, '');
  const [activeIdx, setActiveIdx] = useState<number>(() => Math.max(0, series.length - 3));
  const safeIdx = Math.min(activeIdx, Math.max(0, series.length - 1));

  const W = 560;
  const H = height;
  const padLeft = 42;
  const padRight = 18;
  const padTop = 34;
  const padBottom = 28;
  const plotW = W - padLeft - padRight;
  const plotH = H - padTop - padBottom;

  const { maxVal, ticks, coords, linePath, areaPath } = useMemo(() => {
    const rawMax = Math.max(50_000, ...series.map((d) => d.revenue));
    const step = rawMax <= 100_000 ? 25_000 : rawMax <= 160_000 ? 50_000 : 100_000;
    const ceilMax = Math.ceil(rawMax / step) * step;
    const yTicks = [0, ceilMax / 3, (ceilMax * 2) / 3, ceilMax].map((v) => Math.round(v / 5000) * 5000);
    const topVal = Math.max(ceilMax, yTicks[yTicks.length - 1]);

    const c = series.map((pt, idx) => {
      const x = padLeft + (idx / Math.max(1, series.length - 1)) * plotW;
      const y = padTop + plotH - (pt.revenue / Math.max(1, topVal)) * plotH;
      return { ...pt, x, y };
    });

    const lp = buildSmoothPath(c);
    const ap =
      c.length > 0
        ? `${lp} L ${c[c.length - 1].x.toFixed(1)} ${(padTop + plotH).toFixed(1)} L ${c[0].x.toFixed(1)} ${(padTop + plotH).toFixed(1)} Z`
        : '';

    return { maxVal: topVal, ticks: yTicks, coords: c, linePath: lp, areaPath: ap };
  }, [series, plotW, plotH]);

  const activePoint = coords[safeIdx];
  const tooltipX = activePoint
    ? Math.min(Math.max(activePoint.x, padLeft + 54), W - padRight - 54)
    : 0;
  const tooltipY = activePoint ? Math.max(6, activePoint.y - 34) : 0;

  return (
    <div className="relative w-full select-none">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto overflow-visible" role="img" aria-label="Sales overview chart">
        <defs>
          <linearGradient id={`sales-area-${uid}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="rgba(85, 117, 65, 0.25)" />
            <stop offset="100%" stopColor="rgba(85, 117, 65, 0.01)" />
          </linearGradient>
        </defs>

        {ticks.map((tick, idx) => {
          const y = padTop + plotH - (tick / Math.max(1, maxVal)) * plotH;
          return (
            <g key={idx}>
              <line
                x1={padLeft}
                x2={W - padRight}
                y1={y}
                y2={y}
                stroke="#e8e2d7"
                strokeWidth="1"
                strokeDasharray={idx === 0 ? undefined : '3 3'}
              />
              <text
                x={padLeft - 10}
                y={y + 4}
                textAnchor="end"
                className="fill-[#7c756b] text-[11px]"
                style={{ fontFamily: 'var(--sans)' }}
              >
                {formatCompactINR(tick)}
              </text>
            </g>
          );
        })}

        {areaPath ? <path d={areaPath} fill={`url(#sales-area-${uid})`} /> : null}
        {linePath ? (
          <path d={linePath} fill="none" stroke="#456536" strokeWidth="2.4" strokeLinecap="round" />
        ) : null}

        {activePoint ? (
          <line
            x1={activePoint.x}
            x2={activePoint.x}
            y1={activePoint.y}
            y2={padTop + plotH}
            stroke="#5a7649"
            strokeWidth="1"
            strokeDasharray="3 3"
            opacity="0.55"
          />
        ) : null}

        {coords.map((pt, idx) => {
          const isSelected = idx === safeIdx;
          const showLabel =
            series.length <= 7 || idx === 0 || idx === series.length - 1 || idx % 2 === 0;
          return (
            <g key={pt.label}>
              {showLabel ? (
                <text
                  x={pt.x}
                  y={H - 6}
                  textAnchor="middle"
                  className="fill-[#6f685d] text-[11px]"
                  style={{ fontFamily: 'var(--sans)' }}
                >
                  {pt.label}
                </text>
              ) : null}
              <circle
                cx={pt.x}
                cy={pt.y}
                r={isSelected ? 5.5 : 4}
                fill={isSelected ? '#3c5a2f' : '#ffffff'}
                stroke="#456536"
                strokeWidth={isSelected ? 2.5 : 2}
                className="cursor-pointer transition-all"
                onMouseEnter={() => setActiveIdx(idx)}
                onClick={() => setActiveIdx(idx)}
              />
              <circle
                cx={pt.x}
                cy={pt.y}
                r={14}
                fill="transparent"
                className="cursor-pointer"
                onMouseEnter={() => setActiveIdx(idx)}
                onClick={() => setActiveIdx(idx)}
              />
            </g>
          );
        })}

        {activePoint ? (
          <g transform={`translate(${tooltipX}, ${tooltipY})`} className="pointer-events-none">
            <rect
              x="-52"
              y="0"
              width="104"
              height="24"
              rx="12"
              fill="#f7f4ee"
              stroke="#dcd5c8"
              strokeWidth="1"
            />
            <circle cx="-37" cy="12" r="3.5" fill="#456536" />
            <text
              x="4"
              y="16"
              textAnchor="middle"
              className="fill-[#252b20] text-[11.5px] font-semibold"
              style={{ fontFamily: 'var(--sans)' }}
            >
              {formatINR(activePoint.revenue)}
            </text>
          </g>
        ) : null}
      </svg>
    </div>
  );
}

export function BotanicalWelcomeSprig() {
  return (
    <svg width="78" height="92" viewBox="0 0 78 92" fill="none" className="shrink-0" aria-hidden="true">
      <path d="M58 84C48 64 36 42 22 14" stroke="#6d7c53" strokeWidth="1.35" strokeLinecap="round" />
      <path d="M22 14C15 24 15 35 24 41C29 31 28 21 22 14Z" fill="#a8b688" fillOpacity="0.65" stroke="#5f6f46" strokeWidth="1" />
      <path d="M29 29C39 24 49 27 52 36C41 40 33 36 29 29Z" fill="#92a472" fillOpacity="0.7" stroke="#5f6f46" strokeWidth="1" />
      <path d="M37 44C25 44 17 51 17 61C28 60 35 53 37 44Z" fill="#b4c094" fillOpacity="0.7" stroke="#5f6f46" strokeWidth="1" />
      <path d="M44 57C56 54 66 59 68 69C56 70 47 65 44 57Z" fill="#8fa270" fillOpacity="0.68" stroke="#5f6f46" strokeWidth="1" />
      <path d="M51 71C39 71 32 77 32 85C42 84 48 79 51 71Z" fill="#a4b384" fillOpacity="0.65" stroke="#5f6f46" strokeWidth="1" />
    </svg>
  );
}

export function SidebarBotanicalMark() {
  return (
    <svg width="34" height="34" viewBox="0 0 36 36" fill="none" aria-hidden="true">
      <path d="M18 31V7" stroke="#dce4cf" strokeWidth="1.15" strokeLinecap="round" />
      <path d="M18 14C13 13 10 9 11 5C15 6 18 10 18 14Z" stroke="#dce4cf" strokeWidth="1.05" />
      <path d="M18 14C23 13 26 9 25 5C21 6 18 10 18 14Z" stroke="#dce4cf" strokeWidth="1.05" />
      <path d="M18 21C11 20 7 15 8 10C13 11 17 16 18 21Z" stroke="#dce4cf" strokeWidth="1.05" />
      <path d="M18 21C25 20 29 15 28 10C23 11 19 16 18 21Z" stroke="#dce4cf" strokeWidth="1.05" />
      <path d="M18 27C12 26 9 22 10 18C14 19 17 23 18 27Z" stroke="#dce4cf" strokeWidth="1.05" />
      <path d="M18 27C24 26 27 22 26 18C22 19 19 23 18 27Z" stroke="#dce4cf" strokeWidth="1.05" />
    </svg>
  );
}

export function StorePerformanceBars() {
  return (
    <svg width="34" height="28" viewBox="0 0 34 28" fill="none" aria-hidden="true">
      <rect x="2" y="18" width="5" height="8" rx="1.5" fill="#a2b78e" />
      <rect x="10" y="13" width="5" height="13" rx="1.5" fill="#7c9c68" />
      <rect x="18" y="8" width="5" height="18" rx="1.5" fill="#5e8249" />
      <rect x="26" y="2" width="5" height="24" rx="1.5" fill="#3f622f" />
    </svg>
  );
}
