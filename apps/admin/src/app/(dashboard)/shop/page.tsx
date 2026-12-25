import { redirect } from 'next/navigation';

import { ShopBoard } from '@/features/shop/components/ShopBoard';
import { loadShopItems } from '@/features/shop/repository';
import { requireAdmin } from '@/lib/auth/session';
import { getI18n } from '@/lib/i18n/server';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export default async function ShopAdminPage() {
  const [, { locale }, db] = await Promise.all([requireAdmin(), getI18n(), createSupabaseServerClient()]);
  const isAr = locale === 'ar';
  if (!db) redirect('/not-configured');
  const loaded = await loadShopItems(db);
  if (!loaded.ok) {
    return <div role="alert" className="card p-6 text-sm text-danger">{isAr ? 'مقدرناش نحمّل المتجر. حدّث الصفحة وجرّب تاني.' : 'Could not load the shop. Refresh and try again.'}</div>;
  }
  return <ShopBoard items={loaded.data} isAr={isAr} />;
}
