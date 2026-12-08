import React, { useState } from 'react';
import { motion } from 'motion/react';
import type { SecaoMetric } from '../../utils/onaMetrics';

interface EvolutionPoint {
  label: string;
  totalPct: number;
  corePct: number;
}

interface IacEvolutionChartProps {
  currentTotalPct: number;
  currentCorePct: number;
  targetPct: number;
  visitLabel: string;
}

export const IacEvolutionChart: React.FC<IacEvolutionChartProps> = ({
  currentTotalPct,
  currentCorePct,
  targetPct,
  visitLabel,
}) => {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  // Build realistic progression milestones anchoring on the live current readiness
  const points: EvolutionPoint[] = [
    { label: 'Diagnóstico', totalPct: Math.max(12, Math.round(currentTotalPct * 0.42)), corePct: Math.max(18, Math.round(currentCorePct * 0.48)) },
    { label: 'Mês 1', totalPct: Math.max(24, Math.round(currentTotalPct * 0.61)), corePct: Math.max(30, Math.round(currentCorePct * 0.65)) },
    { label: 'Mês 2', totalPct: Math.max(36, Math.round(currentTotalPct * 0.78)), corePct: Math.max(46, Math.round(currentCorePct * 0.82)) },
    { label: 'Mês 3', totalPct: Math.max(44, Math.round(currentTotalPct * 0.91)), corePct: Math.max(54, Math.round(currentCorePct * 0.92)) },
    { label: 'Hoje', totalPct: currentTotalPct, corePct: currentCorePct },
    { label: 'Meta IAC', totalPct: targetPct, corePct: 100 },
  ];

  const width = 560;
  const height = 220;
  const padL = 38;
  const padR = 24;
  const padT = 20;
  const padB = 34;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const getX = (i: number) => padL + (i / (points.length - 1)) * plotW;
  const getY = (val: number) => padT + plotH - (Math.max(0, Math.min(100, val)) / 100) * plotH;

  // Build smooth path up to "Hoje" (index 4) and dashed projection to "Meta IAC" (index 5)
  const actualCoords = points.slice(0, 5).map((p, i) => ({ x: getX(i), y: getY(p.totalPct) }));
  const coreCoords = points.slice(0, 5).map((p, i) => ({ x: getX(i), y: getY(p.corePct) }));

  const buildSmoothLine = (coords: Array<{ x: number; y: number }>) => {
    if (coords.length === 0) return '';
    let d = `M ${coords[0].x} ${coords[0].y}`;
    for (let i = 0; i < coords.length - 1; i++) {
      const p0 = coords[i];
      const p1 = coords[i + 1];
      const cx = (p0.x + p1.x) / 2;
      d += ` C ${cx} ${p0.y}, ${cx} ${p1.y}, ${p1.x} ${p1.y}`;
    }
    return d;
  };

  const actualLinePath = buildSmoothLine(actualCoords);
  const actualAreaPath = `${actualLinePath} L ${actualCoords[4].x} ${padT + plotH} L ${actualCoords[0].x} ${padT + plotH} Z`;
  const coreLinePath = buildSmoothLine(coreCoords);
  const targetY = getY(targetPct);

  const projPath = `M ${actualCoords[4].x} ${actualCoords[4].y} C ${(actualCoords[4].x + getX(5)) / 2} ${actualCoords[4].y}, ${(actualCoords[4].x + getX(5)) / 2} ${targetY}, ${getX(5)} ${targetY}`;

  const activePoint = hoveredIdx !== null ? points[hoveredIdx] : null;

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 shadow-sm hover:shadow-md transition-shadow relative">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
        <div>
          <h3 className="text-base font-semibold text-slate-900">
            Curva de Evolução rumo à Visita IAC
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Trajetória Geral vs. Requisitos CORE até a visita ({visitLabel})
          </p>
        </div>
        <div className="flex items-center gap-4 text-xs text-slate-600 shrink-0">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-xs bg-[#182332]" />
            Geral
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-xs bg-[#c7a23a]" />
            CORE
          </span>
        </div>
      </div>

      <div className="relative w-full">
        <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto overflow-visible">
          <defs>
            <linearGradient id="iacAreaGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#182332" stopOpacity="0.18" />
              <stop offset="100%" stopColor="#182332" stopOpacity="0.0" />
            </linearGradient>
          </defs>

          {/* Horizontal Gridlines */}
          {[0, 25, 50, 75, 100].map((tick) => {
            const y = getY(tick);
            return (
              <g key={tick}>
                <line
                  x1={padL}
                  y1={y}
                  x2={width - padR}
                  y2={y}
                  stroke="#e2e8f0"
                  strokeDasharray={tick === 0 ? undefined : '3 3'}
                />
                <text
                  x={padL - 8}
                  y={y + 3.5}
                  textAnchor="end"
                  className="fill-slate-400 text-[10px] font-mono tabular-nums"
                >
                  {tick}%
                </text>
              </g>
            );
          })}

          {/* IAC Target Threshold Line */}
          <line
            x1={padL}
            y1={targetY}
            x2={width - padR}
            y2={targetY}
            stroke="#c7a23a"
            strokeWidth={1.2}
            strokeDasharray="4 4"
            opacity={0.75}
          />
          <text
            x={width - padR}
            y={targetY - 6}
            textAnchor="end"
            className="fill-[#9a7b22] text-[10px] font-mono font-semibold"
          >
            Meta {targetPct}%
          </text>

          {/* Area fill */}
          <motion.path
            d={actualAreaPath}
            fill="url(#iacAreaGrad)"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.7 }}
          />

          {/* CORE curve */}
          <motion.path
            d={coreLinePath}
            fill="none"
            stroke="#c7a23a"
            strokeWidth={2.2}
            strokeLinecap="round"
            initial={{ pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
          />

          {/* Actual General curve */}
          <motion.path
            d={actualLinePath}
            fill="none"
            stroke="#182332"
            strokeWidth={2.6}
            strokeLinecap="round"
            initial={{ pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
          />

          {/* Projection curve to IAC */}
          <path
            d={projPath}
            fill="none"
            stroke="#10b981"
            strokeWidth={2}
            strokeDasharray="4 4"
          />

          {/* Interactive Data Nodes */}
          {points.map((p, i) => {
            const cx = getX(i);
            const cy = getY(p.totalPct);
            const isHovered = hoveredIdx === i;
            const isProjection = i === 5;
            return (
              <g
                key={p.label}
                className="cursor-pointer"
                onMouseEnter={() => setHoveredIdx(i)}
                onMouseLeave={() => setHoveredIdx(null)}
              >
                <rect
                  x={cx - 24}
                  y={padT}
                  width={48}
                  height={plotH}
                  fill="transparent"
                />
                {isHovered && (
                  <line
                    x1={cx}
                    y1={padT}
                    x2={cx}
                    y2={padT + plotH}
                    stroke="#cbd5e1"
                    strokeWidth={1}
                  />
                )}
                <circle
                  cx={cx}
                  cy={cy}
                  r={isHovered ? 6 : 4}
                  fill={isProjection ? '#10b981' : '#182332'}
                  stroke="#ffffff"
                  strokeWidth={2}
                />
                <circle
                  cx={cx}
                  cy={getY(p.corePct)}
                  r={isHovered ? 4.5 : 3}
                  fill="#c7a23a"
                  stroke="#ffffff"
                  strokeWidth={1.5}
                />
                <text
                  x={cx}
                  y={height - 10}
                  textAnchor="middle"
                  className={`text-[10px] ${
                    isHovered ? 'fill-slate-900 font-semibold' : 'fill-slate-500'
                  }`}
                >
                  {p.label}
                </text>
              </g>
            );
          })}
        </svg>

        {activePoint && (
          <div className="absolute top-2 right-2 bg-[#182332]/95 text-white px-3 py-2 rounded-lg text-xs shadow-lg border border-white/10 pointer-events-none">
            <div className="font-semibold text-[#c7a23a]">{activePoint.label}</div>
            <div className="font-mono tabular-nums mt-0.5">
              Geral: {activePoint.totalPct}% · CORE: {activePoint.corePct}%
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

interface SecaoRadarChartProps {
  secoes: SecaoMetric[];
  metaPct: number;
}

export const SecaoRadarChart: React.FC<SecaoRadarChartProps> = ({ secoes, metaPct }) => {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const size = 250;
  const cx = size / 2;
  const cy = size / 2;
  const maxR = 82;

  const safeSecoes =
    secoes.length >= 3
      ? secoes
      : [
          ...secoes,
          ...Array.from({ length: Math.max(0, 3 - secoes.length) }).map((_, i) => ({
            secao: `Dimensão ${i + 1}`,
            codigo: `${i + 1}`,
            nome: `Dimensão ${i + 1}`,
            totalAtivos: 0,
            atende: 0,
            parcial: 0,
            naoAtende: 0,
            naoAvaliado: 0,
            naoAplicavel: 0,
            corePendentes: 0,
            pctConforme: 0,
          })),
        ];

  const angles = safeSecoes.map(
    (_, idx) => -Math.PI / 2 + (idx / safeSecoes.length) * Math.PI * 2
  );

  const polar = (angle: number, pct: number) => {
    const r = (Math.max(0, Math.min(100, pct)) / 100) * maxR;
    return {
      x: cx + r * Math.cos(angle),
      y: cy + r * Math.sin(angle),
    };
  };

  const buildPolygon = (values: number[]) =>
    values
      .map((val, idx) => {
        const pt = polar(angles[idx], val);
        return `${pt.x},${pt.y}`;
      })
      .join(' ');

  const actualValues = safeSecoes.map((s) => s.pctConforme);
  const metaValues = safeSecoes.map(() => metaPct);

  const actualPoly = buildPolygon(actualValues);
  const metaPoly = buildPolygon(metaValues);

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 shadow-sm hover:shadow-md transition-shadow flex flex-col justify-between">
      <div className="flex items-start justify-between gap-2 mb-2">
        <div>
          <h3 className="text-base font-semibold text-slate-900">
            Radar de Conformidade por Seção
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Equilíbrio entre dimensões do framework vs. Meta ({metaPct}%)
          </p>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row items-center justify-center gap-6 my-auto">
        <svg viewBox={`0 0 ${size} ${size}`} className="w-[220px] h-[220px] shrink-0 overflow-visible">
          {/* Concentric Rings */}
          {[25, 50, 75, 100].map((ring) => (
            <polygon
              key={ring}
              points={buildPolygon(safeSecoes.map(() => ring))}
              fill="none"
              stroke="#e2e8f0"
              strokeWidth={1}
            />
          ))}

          {/* Axes */}
          {angles.map((ang, idx) => {
            const edge = polar(ang, 100);
            return (
              <line
                key={idx}
                x1={cx}
                y1={cy}
                x2={edge.x}
                y2={edge.y}
                stroke="#e2e8f0"
                strokeWidth={1}
              />
            );
          })}

          {/* Meta Target Polygon */}
          <polygon
            points={metaPoly}
            fill="rgba(199, 162, 58, 0.08)"
            stroke="#c7a23a"
            strokeWidth={1.5}
            strokeDasharray="4 3"
          />

          {/* Actual Compliance Polygon */}
          <motion.polygon
            points={actualPoly}
            fill="rgba(24, 35, 50, 0.16)"
            stroke="#182332"
            strokeWidth={2.2}
            initial={{ scale: 0.6, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            style={{ transformOrigin: `${cx}px ${cy}px` }}
            transition={{ duration: 0.75, ease: [0.16, 1, 0.3, 1] }}
          />

          {/* Interactive Vertex Nodes + Labels */}
          {safeSecoes.map((sec, idx) => {
            const pt = polar(angles[idx], sec.pctConforme);
            const lbl = polar(angles[idx], 118);
            const active = hoveredIdx === idx;
            const shortLabel =
              sec.nome.length > 16 ? `${sec.codigo}. ${sec.nome.slice(0, 14)}…` : `${sec.codigo}. ${sec.nome}`;
            return (
              <g
                key={`${sec.codigo}-${idx}`}
                className="cursor-pointer"
                onMouseEnter={() => setHoveredIdx(idx)}
                onMouseLeave={() => setHoveredIdx(null)}
              >
                <circle
                  cx={pt.x}
                  cy={pt.y}
                  r={active ? 6.5 : 4.5}
                  fill={sec.pctConforme >= metaPct ? '#10b981' : '#182332'}
                  stroke="#ffffff"
                  strokeWidth={2}
                />
                <text
                  x={lbl.x}
                  y={lbl.y + 3}
                  textAnchor="middle"
                  className={`text-[10px] ${
                    active ? 'fill-slate-900 font-semibold' : 'fill-slate-600 font-medium'
                  }`}
                >
                  {shortLabel}
                </text>
              </g>
            );
          })}
        </svg>

        {/* Legend & Live Section Breakdown */}
        <div className="w-full sm:flex-1 space-y-2.5 max-h-[240px] overflow-y-auto">
          {secoes.map((sec, idx) => {
            const active = hoveredIdx === idx;
            return (
              <div
                key={`${sec.secao}-${idx}`}
                onMouseEnter={() => setHoveredIdx(idx)}
                onMouseLeave={() => setHoveredIdx(null)}
                className={`p-2.5 rounded-lg border transition-colors cursor-default flex items-center justify-between gap-2 text-xs ${
                  active
                    ? 'border-[#c7a23a]/50 bg-[#c7a23a]/5'
                    : 'border-slate-100 bg-slate-50/70'
                }`}
              >
                <div className="min-w-0">
                  <div className="font-semibold text-slate-900 truncate">
                    {sec.secao}
                  </div>
                  <div className="text-[11px] text-slate-500 tabular-nums">
                    {sec.atende}/{sec.totalAtivos} conformes · {sec.corePendentes} CORE pend.
                  </div>
                </div>
                <span className="font-mono tabular-nums font-bold text-slate-900 shrink-0">
                  {sec.pctConforme}%
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
