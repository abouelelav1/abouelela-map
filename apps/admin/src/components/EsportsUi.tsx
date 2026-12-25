import React from 'react';

export function RatingRing({
  score,
  max = 10,
  size = 56,
  label,
}: {
  score: number;
  max?: number;
  size?: number;
  label?: string;
}) {
  const strokeWidth = 5;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const ratio = Math.max(0, Math.min(1, score / max));
  const offset = circumference * (1 - ratio);

  return (
    <div className="inline-flex flex-col items-center gap-1">
      <div className="relative inline-flex items-center justify-center" style={{ width: size, height: size }}>
        <svg width={size} height={size} className="-rotate-90">
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="transparent"
            stroke="#2A2444"
            strokeWidth={strokeWidth}
          />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="transparent"
            stroke="#F59E0B"
            strokeWidth={strokeWidth}
            strokeDasharray={circumference}
            strokeDashoffset={offset}
            strokeLinecap="round"
          />
        </svg>
        <span className="font-display absolute text-sm font-bold text-gold-hi">
          {score.toFixed(1)}
        </span>
      </div>
      {label ? <span className="text-[11px] font-medium text-muted">{label}</span> : null}
    </div>
  );
}

const KPI_TONES = {
  purple: { icon: 'bg-primary/15 text-violet-300', value: 'text-ink' },
  gold: { icon: 'bg-gold/15 text-gold-hi', value: 'text-gold-hi' },
  green: { icon: 'bg-success/15 text-success', value: 'text-success' },
  red: { icon: 'bg-danger/15 text-danger', value: 'text-danger' },
  neutral: { icon: 'bg-elevated text-muted', value: 'text-ink' },
} as const;

export function StatKpiCard({
  title,
  value,
  hint,
  accent = 'purple',
  icon,
}: {
  title: string;
  value: string | number;
  hint?: string;
  accent?: keyof typeof KPI_TONES;
  icon?: React.ReactNode;
}) {
  const tone = KPI_TONES[accent];
  return (
    <div className="card flex items-center gap-3 p-4">
      {icon ? <span aria-hidden className={`flex size-10 shrink-0 items-center justify-center rounded-lg ${tone.icon}`}>{icon}</span> : null}
      <div className="min-w-0">
        <p className="text-xs font-medium text-muted">{title}</p>
        <p className={`font-display text-2xl font-bold leading-tight ${icon ? 'text-ink' : tone.value}`}>{value}</p>
        {hint ? <p className={`text-xs ${accent === 'green' ? 'text-success' : 'text-faint'}`}>{hint}</p> : null}
      </div>
    </div>
  );
}

export function StatusPill({
  tone,
  children,
}: {
  tone: 'live' | 'gold' | 'win' | 'purple' | 'muted';
  children: React.ReactNode;
}) {
  const styles: Record<typeof tone, string> = {
    live: 'border-danger/40 bg-danger/15 text-danger',
    gold: 'border-gold/40 bg-gold/15 text-gold-hi',
    win: 'border-success/40 bg-success/15 text-success',
    purple: 'border-primary/40 bg-primary/15 text-purple-300',
    muted: 'border-line bg-surface text-muted',
  };

  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${styles[tone]}`}>
      {tone === 'live' ? <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-danger" /> : null}
      {children}
    </span>
  );
}