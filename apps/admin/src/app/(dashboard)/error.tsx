'use client';

import { RotateCcw, TriangleAlert } from 'lucide-react';

import { Button, Card } from '@/components/ui';

/**
 * Error boundary for admin pages. Client components cannot read the locale cookie on the server,
 * so the copy follows the document direction set by the root layout.
 */
export default function DashboardError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const ar = typeof document !== 'undefined' && document.documentElement.lang === 'ar';
  return (
    <Card>
      <div className="flex flex-col items-start gap-3">
        <div className="flex size-12 items-center justify-center rounded-2xl border border-danger/40 bg-danger/10">
          <TriangleAlert aria-hidden className="size-6 text-danger" />
        </div>
        <h1 className="text-xl font-extrabold">{ar ? 'حصلت مشكلة' : 'Something went wrong'}</h1>
        <p className="text-sm text-muted">{ar ? 'الصفحة مقدرتش تفتح. الداتا بتاعتك سليمة.' : 'The page could not be loaded. Your data is safe.'}</p>
        <Button onClick={reset} variant="ghost">
          <RotateCcw aria-hidden className="size-4" />
          {ar ? 'جرّب تاني' : 'Try again'}
        </Button>
      </div>
    </Card>
  );
}
