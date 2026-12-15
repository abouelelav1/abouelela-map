import { ArrowLeft, Trash2 } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { ConfirmSubmit, SubmitButton } from '@/components/ConfirmSubmit';
import { Banner, ErrorState, PageHeader, StatusBadge } from '@/components/states';
import { deleteItemAction, toggleItemPublishAction } from '@/features/items/actions';
import { ItemForm } from '@/features/items/components/ItemForm';
import { itemRowToValues } from '@/features/items/domain/itemForm';
import { getItem, listItemGameVersions } from '@/features/items/repository';
import { requireAdmin } from '@/lib/auth/session';
import { DB_ERRORS, type DbError } from '@/lib/db/errors';
import { getI18n } from '@/lib/i18n/server';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.items.editTitle };
}

type Params = Record<string, string | string[] | undefined>;
const ITEM_NOTICES = ['created', 'saved', 'published', 'unpublished'] as const;
type ItemNotice = (typeof ITEM_NOTICES)[number];

export default async function EditItemPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Params>;
}) {
  await requireAdmin();
  const { id } = await params;
  const query = await searchParams;
  const { t, locale } = await getI18n();
  const db = await createSupabaseServerClient();

  const eyebrow = (
    <Link href="/items" className="inline-flex items-center gap-1.5 text-xs font-bold text-violet-300 hover:underline">
      <ArrowLeft aria-hidden className="size-3.5 rtl:rotate-180" />
      {t.items.backToList}
    </Link>
  );

  if (!db) {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader eyebrow={eyebrow} title={t.items.editTitle} />
        <ErrorState title={t.items.loadError} body={t.dbErrors.network} retryHref={`/items/${id}`} retryLabel={t.common.retry} />
      </div>
    );
  }

  const [itemRes, versionsRes] = await Promise.all([getItem(db, id), listItemGameVersions(db)]);
  if (!itemRes.ok) {
    if (itemRes.error === 'not_found') notFound();
    return (
      <div className="flex flex-col gap-6">
        <PageHeader eyebrow={eyebrow} title={t.items.editTitle} />
        <ErrorState title={t.items.loadError} body={t.dbErrors[itemRes.error]} retryHref={`/items/${id}`} retryLabel={t.common.retry} />
      </div>
    );
  }
  if (!versionsRes.ok) {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader eyebrow={eyebrow} title={itemRes.data.name[locale]} />
        <ErrorState title={t.items.loadError} body={t.dbErrors[versionsRes.error]} retryHref={`/items/${id}`} retryLabel={t.common.retry} />
      </div>
    );
  }

  const item = itemRes.data;
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? '';
  const notice = one(query.notice);
  const errCode = one(query.error);

  const actions = (
    <>
      <StatusBadge status={item.is_published ? 'published' : 'draft'} label={item.is_published ? t.items.statuses.published : t.items.statuses.draft} />
      <form action={toggleItemPublishAction}>
        <input type="hidden" name="item_id" value={item.id} />
        <input type="hidden" name="publish" value={item.is_published ? '0' : '1'} />
        <input type="hidden" name="return_to" value={`/items/${item.id}`} />
        <SubmitButton pendingLabel={t.forms.saving} variant="ghost">
          {item.is_published ? t.items.unpublish : t.items.publish}
        </SubmitButton>
      </form>
      <form action={deleteItemAction}>
        <input type="hidden" name="item_id" value={item.id} />
        <ConfirmSubmit
          label={t.items.delete}
          question={t.items.confirmDelete}
          confirmLabel={t.items.confirm}
          cancelLabel={t.forms.cancel}
          icon={<Trash2 aria-hidden className="size-4" />}
        />
      </form>
    </>
  );

  return (
    <div className="flex flex-col gap-6">
      <PageHeader eyebrow={eyebrow} title={item.name[locale]} subtitle={item.id} actions={actions} />

      {(DB_ERRORS as readonly string[]).includes(errCode) ? <Banner tone="danger">{t.dbErrors[errCode as DbError]}</Banner> : null}
      {(ITEM_NOTICES as readonly string[]).includes(notice) ? <Banner tone="success">{t.items.notices[notice as ItemNotice]}</Banner> : null}

      <ItemForm
        mode="edit"
        initialValues={itemRowToValues(item)}
        updatedAt={item.updated_at}
        gameVersions={versionsRes.data}
        locale={locale}
        t={{ items: t.items, forms: t.forms, game: t.game, dbErrors: t.dbErrors, heroForm: { current: t.heroForm.current, noVersions: t.heroForm.noVersions } }}
      />
    </div>
  );
}
