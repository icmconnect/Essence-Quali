import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { Award } from 'lucide-react';

interface AnimatedCounterProps {
  value: number;
  suffix?: string;
  durationMs?: number;
  className?: string;
}

export const AnimatedCounter: React.FC<AnimatedCounterProps> = ({
  value,
  suffix = '%',
  durationMs = 750,
  className = '',
}) => {
  const [display, setDisplay] = useState(0);

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      setDisplay(value);
      return;
    }

    let raf = 0;
    const startVal = display;
    const delta = value - startVal;
    const startTime = performance.now();

    const tick = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / durationMs);
      // easeOutExpo-like settling curve
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(Math.round(startVal + delta * eased));
      if (progress < 1) {
        raf = requestAnimationFrame(tick);
      }
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, durationMs]);

  return (
    <span className={`font-mono tabular-nums ${className}`}>
      {display}
      {suffix}
    </span>
  );
};

interface RadialGaugeProps {
  percentage: number;
  corePercentage?: number;
  size?: number;
  strokeWidth?: number;
  achieved?: boolean;
  label?: string;
}

export const RadialGauge: React.FC<RadialGaugeProps> = ({
  percentage,
  corePercentage,
  size = 86,
  strokeWidth = 7,
  achieved = false,
  label,
}) => {
  const clamped = Math.max(0, Math.min(100, percentage));
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (clamped / 100) * circumference;

  const innerRadius = radius - strokeWidth - 3;
  const innerCirc = 2 * Math.PI * innerRadius;
  const coreClamped = Math.max(0, Math.min(100, corePercentage ?? 0));
  const innerOffset = innerCirc - (coreClamped / 100) * innerCirc;

  const primaryColor = achieved ? '#10b981' : '#182332';

  return (
    <div
      className="relative inline-flex items-center justify-center shrink-0"
      style={{ width: size, height: size }}
      aria-label={label ? `${label}: ${clamped}%` : `${clamped}%`}
    >
      <svg width={size} height={size} className="-rotate-90">
        {/* Outer track */}
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="#e2e8f0"
          strokeWidth={strokeWidth}
        />
        {/* Outer animated arc */}
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={primaryColor}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          initial={{ strokeDashoffset: circumference }}
          animate={{ strokeDashoffset: offset }}
          transition={{ duration: 0.85, ease: [0.16, 1, 0.3, 1] }}
        />

        {/* Optional Inner CORE Ring (Apple Health double-ring style) */}
        {typeof corePercentage === 'number' && innerRadius > 10 && (
          <>
            <circle
              cx={size / 2}
              cy={size / 2}
              r={innerRadius}
              fill="none"
              stroke="#f1f5f9"
              strokeWidth={4.5}
            />
            <motion.circle
              cx={size / 2}
              cy={size / 2}
              r={innerRadius}
              fill="none"
              stroke="#c7a23a"
              strokeWidth={4.5}
              strokeLinecap="round"
              strokeDasharray={innerCirc}
              initial={{ strokeDashoffset: innerCirc }}
              animate={{ strokeDashoffset: innerOffset }}
              transition={{ duration: 0.95, delay: 0.1, ease: [0.16, 1, 0.3, 1] }}
            />
          </>
        )}
      </svg>

      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <AnimatedCounter
          value={clamped}
          className="text-base font-bold text-slate-900 leading-none"
        />
      </div>
    </div>
  );
};

interface ShimmerProgressBarProps {
  percentage: number;
  color?: string;
  heightClass?: string;
}

export const ShimmerProgressBar: React.FC<ShimmerProgressBarProps> = ({
  percentage,
  color = '#182332',
  heightClass = 'h-2',
}) => {
  const clamped = Math.max(0, Math.min(100, percentage));
  return (
    <div className={`w-full ${heightClass} bg-slate-100 rounded-full overflow-hidden relative`}>
      <motion.div
        className="h-full rounded-full relative overflow-hidden"
        style={{ backgroundColor: color }}
        initial={{ width: 0 }}
        animate={{ width: `${clamped}%` }}
        transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
      >
        <div className="absolute inset-y-0 w-1/2 bg-gradient-to-r from-transparent via-white/35 to-transparent animate-shimmer" />
      </motion.div>
    </div>
  );
};

interface GoldAchievementSealProps {
  label: string;
}

export const GoldAchievementSeal: React.FC<GoldAchievementSealProps> = ({ label }) => {
  const sparks = [
    { x: -16, y: -12, delay: 0 },
    { x: 18, y: -10, delay: 0.12 },
    { x: -14, y: 12, delay: 0.24 },
    { x: 16, y: 11, delay: 0.36 },
  ];

  return (
    <motion.div
      initial={{ scale: 0.85, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
      className="relative inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-gradient-to-r from-[#c7a23a]/20 via-[#c7a23a]/10 to-[#10b981]/15 border border-[#c7a23a]/40 text-[#8f6f17] text-[11px] font-semibold"
    >
      {sparks.map((s, idx) => (
        <motion.span
          key={idx}
          initial={{ opacity: 0, scale: 0, x: 0, y: 0 }}
          animate={{
            opacity: [0, 0.9, 0],
            scale: [0.3, 1, 0.2],
            x: s.x,
            y: s.y,
          }}
          transition={{
            duration: 1.6,
            delay: s.delay,
            repeat: Infinity,
            repeatDelay: 3.5,
          }}
          className="absolute left-3 top-1/2 w-1 h-1 rounded-full bg-[#c7a23a] pointer-events-none"
        />
      ))}
      <Award className="w-3.5 h-3.5 text-[#c7a23a] shrink-0" />
      <span>{label}</span>
    </motion.div>
  );
};
