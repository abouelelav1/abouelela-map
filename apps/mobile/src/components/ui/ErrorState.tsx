import { useTranslation } from 'react-i18next';

import { EmptyState } from './EmptyState';

interface ErrorStateProps {
  title?: string;
  message?: string;
  onRetry?: () => void;
}

export function ErrorState({ title, message, onRetry }: ErrorStateProps) {
  const { t } = useTranslation();
  return (
    <EmptyState
      tone="danger"
      icon="warning-outline"
      title={title ?? t('common.errorTitle')}
      message={message ?? t('common.errorBody')}
      actionLabel={onRetry ? t('common.retry') : undefined}
      onAction={onRetry}
    />
  );
}
