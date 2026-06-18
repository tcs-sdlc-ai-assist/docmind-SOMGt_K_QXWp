'use client';

import { cn } from '@/lib/utils';
import type { DocumentStatus, SyncStatus } from '@/lib/types';

interface StatusBadgeProps {
  status: DocumentStatus | SyncStatus | string;
  className?: string;
}

const colorMap: Record<string, { bg: string; text: string; dot: string }> = {
  uploaded: { bg: 'bg-gray-100', text: 'text-gray-700', dot: 'bg-gray-400' },
  ingesting: { bg: 'bg-warning-50', text: 'text-warning-700', dot: 'bg-warning-500' },
  ready: { bg: 'bg-success-50', text: 'text-success-700', dot: 'bg-success-500' },
  error: { bg: 'bg-error-50', text: 'text-error-700', dot: 'bg-error-500' },
  deleted: { bg: 'bg-gray-100', text: 'text-gray-500', dot: 'bg-gray-400' },
  idle: { bg: 'bg-gray-100', text: 'text-gray-700', dot: 'bg-gray-400' },
  syncing: { bg: 'bg-info-50', text: 'text-info-700', dot: 'bg-info-500' },
};

const defaultColor = { bg: 'bg-gray-100', text: 'text-gray-700', dot: 'bg-gray-400' };

export function StatusBadge({ status, className }: StatusBadgeProps): JSX.Element {
  const colors = colorMap[status] ?? defaultColor;

  return (
    <span
      role="status"
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium',
        colors.bg,
        colors.text,
        className
      )}
    >
      <span className={cn('inline-block h-1.5 w-1.5 rounded-full', colors.dot)} aria-hidden="true" />
      {status.charAt(0).toUpperCase() + status.slice(1)}
    </span>
  );
}
