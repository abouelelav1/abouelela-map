$ErrorActionPreference = "Stop"
$root = "D:\APP"
Set-Location $root

Write-Host "=== [1/5] Creating Unified MOBA PRO Brand Tokens in packages/shared ===" -ForegroundColor Cyan
New-Item -ItemType Directory -Force -Path "$root\packages\shared\src" | Out-Null

$brandTs = @'
/**
 * MOBA PRO — Unified Visual Identity & Design Tokens
 * Single source of truth shared between Mobile (Expo) and Web Admin (Next.js).
 */
export const MOBA_PRO_BRAND = {
  name: 'MOBA PRO',
  taglineAr: 'منصة احتراف موبايل ليجندز والبطولات',
  taglineEn: 'Competitive MLBB Intelligence & Tournaments',
  colors: {
    obsidian: '#09090F',
    surface: '#141222',
    surfaceDeep: '#12101E',
    elevated: '#1C1930',
    line: '#2A2444',
    primary: '#7C3AED',
    primaryHover: '#9333EA',
    primaryDeep: '#4C1D95',
    gold: '#F59E0B',
    goldHighlight: '#FBBF24',
    ink: '#F8FAFC',
    muted: '#94A3B8',
    faint: '#64748B',
    success: '#10B981',
    danger: '#EF4444',
    warning: '#F59E0B',
  },
  gradients: {
    canvas: ['#16102B', '#09090F'] as const,
    highlightCard: ['#7C3AED', '#4C1D95'] as const,
    goldTier: ['#FBBF24', '#B45309'] as const,
  },
  radii: {
    card: 16,
    tile: 12,
    pill: 999,
  },
} as const;

export type MobaProColorKey = keyof typeof MOBA_PRO_BRAND.colors;
'@
[System.IO.File]::WriteAllText("$root\packages\shared\src\brand.ts", $brandTs, [System.Text.UTF8Encoding]::new($false))

Write-Host "=== [2/5] Upgrading apps/admin/src/app/globals.css with MOBA PRO Esports UI ===" -ForegroundColor Cyan
$globalsCss = @'
@import 'tailwindcss';

/* MOBA PRO unified design tokens (synced with packages/shared/src/brand.ts & DESIGN_SPEC.md) */
@theme {
  --color-obsidian: #09090f;
  --color-surface: #141222;
  --color-surface-deep: #12101e;
  --color-elevated: #1c1930;
  --color-line: #2a2444;
  --color-primary: #7c3aed;
  --color-primary-hover: #9333ea;
  --color-gold: #f59e0b;
  --color-gold-hi: #fbbf24;
  --color-ink: #f8fafc;
  --color-muted: #94a3b8;
  --color-faint: #64748b;
  --color-success: #10b981;
  --color-danger: #ef4444;

  --font-sans: var(--font-cairo), system-ui, sans-serif;
  --font-display: var(--font-rajdhani), var(--font-cairo), sans-serif;
}

@layer base {
  html {
    color-scheme: dark;
    background: var(--color-obsidian);
  }
  body {
    @apply min-h-dvh bg-obsidian font-sans text-ink antialiased;
    line-height: 1.7;
  }
  ::selection {
    background: rgb(124 58 237 / 0.45);
  }
  :focus-visible {
    outline: 2px solid var(--color-gold-hi);
    outline-offset: 2px;
  }
  ::-webkit-scrollbar {
    width: 8px;
    height: 8px;
  }
  ::-webkit-scrollbar-track {
    background: #09090f;
  }
  ::-webkit-scrollbar-thumb {
    background: #2a2444;
    border-radius: 9999px;
  }
  ::-webkit-scrollbar-thumb:hover {
    background: #7c3aed;
  }
}

@layer components {
  /* Primary Esports Card: Obsidian + Electric Purple glow */
  .card {
    border-radius: 1rem;
    border: 1px solid rgb(124 58 237 / 0.45);
    background: linear-gradient(160deg, #12101e 0%, #09090f 100%);
    box-shadow: 0 0 0 1px rgb(124 58 237 / 0.06), 0 18px 40px -24px rgb(124 58 237 / 0.55);
  }
  .card-plain {
    border-radius: 1rem;
    border: 1px solid var(--color-line);
    background: linear-gradient(160deg, #141222 0%, #0d0b18 100%);
  }
  /* Championship Gold Card (Verifications, VIP, Tournaments) */
  .card-gold {
    border-radius: 1rem;
    border: 1px solid rgb(245 158 11 / 0.5);
    background: linear-gradient(160deg, #1a1523 0%, #09090f 100%);
    box-shadow: 0 0 0 1px rgb(245 158 11 / 0.08), 0 18px 40px -24px rgb(245 158 11 / 0.45);
  }
  /* Featured Gradient Banner Card */
  .card-highlight {
    border-radius: 1rem;
    border: 1px solid rgb(167 139 250 / 0.4);
    background: linear-gradient(135deg, #7c3aed 0%, #4c1d95 100%);
    box-shadow: 0 16px 36px -16px rgb(124 58 237 / 0.7);
  }
  /* Esports Action Buttons */
  .btn-esports {
    @apply inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2 text-sm font-bold text-white transition;
    background: linear-gradient(135deg, #7c3aed 0%, #9333ea 100%);
    box-shadow: 0 6px 20px -6px rgb(124 58 237 / 0.75);
  }
  .btn-esports:hover {
    filter: brightness(1.1);
    box-shadow: 0 8px 24px -4px rgb(147 51 234 / 0.85);
  }
  .btn-gold {
    @apply inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2 text-sm font-bold text-obsidian transition;
    background: linear-gradient(135deg, #fbbf24 0%, #f59e0b 100%);
    box-shadow: 0 6px 20px -6px rgb(245 158 11 / 0.65);
  }
  /* Circular Game Slots (Heroes, Items, Skills) */
  .slot-ring-purple {
    @apply rounded-full border-2 border-primary bg-surface-deep;
    box-shadow: 0 0 14px rgb(124 58 237 / 0.45);
  }
  .slot-ring-gold {
    @apply rounded-full border-2 border-gold bg-surface-deep;
    box-shadow: 0 0 14px rgb(245 158 11 / 0.45);
  }
  /* Keeps Latin terms (emails, env names, KDA) in order inside Arabic text. */
  .ltr-term {
    direction: ltr;
    unicode-bidi: isolate;
  }
}

.backdrop-glow {
  background:
    radial-gradient(600px 360px at 85% -10%, rgb(124 58 237 / 0.18), transparent 70%),
    radial-gradient(500px 320px at 0% 110%, rgb(245 158 11 / 0.08), transparent 70%);
}
'@
[System.IO.File]::WriteAllText("$root\apps\admin\src\app\globals.css", $globalsCss, [System.Text.UTF8Encoding]::new($false))

Write-Host "=== [3/5] Creating Reusable MOBA PRO Esports UI Kit in apps/admin ===" -ForegroundColor Cyan
$esportsUi = @'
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

export function StatKpiCard({
  title,
  value,
  hint,
  accent = 'purple',
}: {
  title: string;
  value: string | number;
  hint?: string;
  accent?: 'purple' | 'gold' | 'green' | 'red';
}) {
  const cardClass = accent === 'gold' ? 'card-gold' : 'card';
  const valueColor =
    accent === 'gold'
      ? 'text-gold-hi'
      : accent === 'green'
        ? 'text-success'
        : accent === 'red'
          ? 'text-danger'
          : 'text-ink';

  return (
    <div className={`${cardClass} p-4`}>
      <p className="text-xs font-medium text-muted">{title}</p>
      <p className={`font-display mt-1 text-2xl font-bold ${valueColor}`}>{value}</p>
      {hint ? <p className="mt-1 text-xs text-faint">{hint}</p> : null}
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
'@
[System.IO.File]::WriteAllText("$root\apps\admin\src\components\EsportsUi.tsx", $esportsUi, [System.Text.UTF8Encoding]::new($false))

Write-Host "=== [4/5] Adding Missing loading.tsx Skeletons (audit, payments, verifications) ===" -ForegroundColor Cyan
$loadingSkeleton = @'
export default function SectionLoading() {
  return (
    <div className="space-y-4 animate-pulse">
      <div className="card-plain h-16 w-full" />
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="card-plain h-24" />
        <div className="card-plain h-24" />
        <div className="card-plain h-24" />
      </div>
      <div className="card-plain h-72 w-full" />
    </div>
  );
}
'@
foreach ($route in @("audit", "payments", "verifications")) {
  $dir = "$root\apps\admin\src\app\(dashboard)\$route"
  if (Test-Path $dir) {
    [System.IO.File]::WriteAllText("$dir\loading.tsx", $loadingSkeleton, [System.Text.UTF8Encoding]::new($false))
  }
}

Write-Host "=== [5/5] Creating Border Image Optimizer & Cleaning Root Scripts ===" -ForegroundColor Cyan
New-Item -ItemType Directory -Force -Path "$root\scripts\archive" | Out-Null
Get-ChildItem "$root\apply-moba-pro-*.ps1" -ErrorAction SilentlyContinue | Move-Item -Destination "$root\scripts\archive\" -Force

$optimizeBorders = @'
// Compresses heavy ~1MB PNG avatar borders in apps/mobile/assets/borders/ to lightweight WebP
import { readdirSync, statSync, mkdirSync, copyFileSync } from 'node:fs';
import { join, parse } from 'node:path';
import sharp from 'sharp';

const bordersDir = join(process.cwd(), 'apps/mobile/assets/borders');
const backupDir = join(process.cwd(), 'raw-mlbb-assets/borders-backup');
mkdirSync(backupDir, { recursive: true });

for (const file of readdirSync(bordersDir)) {
  if (!file.endsWith('.png')) continue;
  const src = join(bordersDir, file);
  const beforeKB = Math.round(statSync(src).size / 1024);
  copyFileSync(src, join(backupDir, file));

  const outWebp = join(bordersDir, `${parse(file).name}.webp`);
  await sharp(src).resize(512, 512, { fit: 'inside' }).webp({ quality: 85 }).toFile(outWebp);
  const afterKB = Math.round(statSync(outWebp).size / 1024);
  console.log(`[borders] ${file}: ${beforeKB} KB -> ${parse(file).name}.webp (${afterKB} KB)`);
}
'@
[System.IO.File]::WriteAllText("$root\scripts\optimize-mobile-borders.mjs", $optimizeBorders, [System.Text.UTF8Encoding]::new($false))

Write-Host "DONE! All MOBA PRO visual identity upgrades & missing loading screens applied." -ForegroundColor Green