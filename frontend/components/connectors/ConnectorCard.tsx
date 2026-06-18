'use client';

import type { ConnectorState, ConnectorType } from '@/lib/types';
import { cn, formatRelativeTime } from '@/lib/utils';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { StatusBadge } from '@/components/ui/StatusBadge';

interface ConnectorCardProps {
  connector: ConnectorState | null;
  connectorType: ConnectorType;
  onSync: (connectorType: ConnectorType) => void;
}

const connectorMeta: Record<ConnectorType, { name: string }> = {
  'google-drive': { name: 'Google Drive' },
  notion: { name: 'Notion' },
};

function GoogleDriveIcon(): JSX.Element {
  return (
    <svg
      className="h-10 w-10"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M12 2L2 19.5h7.5L12 14l2.5 5.5H22L12 2z" />
      <path d="M2 19.5l5-8.5h10l5 8.5" />
      <path d="M7 11L12 2l5 9" />
    </svg>
  );
}

function NotionIcon(): JSX.Element {
  return (
    <svg
      className="h-10 w-10"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="3" y="3" width="18" height="18" rx="3" />
      <path d="M8 7h3l5 10h-3L8 7z" />
      <path d="M8 17V7" />
      <path d="M16 7v10" />
    </svg>
  );
}

const iconMap: Record<ConnectorType, () => JSX.Element> = {
  'google-drive': GoogleDriveIcon,
  notion: NotionIcon,
};

export function ConnectorCard({
  connector,
  connectorType,
  onSync,
}: ConnectorCardProps): JSX.Element {
  const meta = connectorMeta[connectorType];
  const IconComponent = iconMap[connectorType];
  const isConnected = connector !== null;
  const isSyncing = connector?.sync_status === 'syncing';

  return (
    <Card hoverable className="flex flex-col">
      <div className="flex items-start gap-4">
        <div
          className={cn(
            'flex h-14 w-14 shrink-0 items-center justify-center rounded-xl',
            isConnected
              ? 'bg-primary-50 text-primary-600'
              : 'bg-gray-100 text-gray-400'
          )}
        >
          <IconComponent />
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <h3 className="text-base font-semibold text-gray-900">
              {meta.name}
            </h3>
            {isConnected && <StatusBadge status={connector.sync_status} />}
          </div>

          {isConnected && connector.last_sync && (
            <p className="mt-1 text-sm text-gray-500">
              Last synced {formatRelativeTime(connector.last_sync)}
            </p>
          )}

          {!isConnected && (
            <p className="mt-1 text-sm text-gray-500">Not connected</p>
          )}

          {isConnected && connector.error_message && (
            <p className="mt-2 text-sm text-error-700" role="alert">
              {connector.error_message}
            </p>
          )}
        </div>
      </div>

      <div className="mt-4 flex items-center gap-2 border-t border-gray-100 pt-4">
        {!isConnected && (
          <Button variant="primary" size="sm" onClick={() => onSync(connectorType)}>
            <svg
              className="h-4 w-4"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth={2}
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M15 3h4a2 2 0 012 2v14a2 2 0 01-2 2h-4" />
              <polyline points="10 17 15 12 10 7" />
              <line x1="15" y1="12" x2="3" y2="12" />
            </svg>
            Connect
          </Button>
        )}

        {isConnected && (
          <>
            <Button
              variant="primary"
              size="sm"
              loading={isSyncing}
              disabled={isSyncing}
              onClick={() => onSync(connectorType)}
            >
              <svg
                className="h-4 w-4"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth={2}
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <polyline points="23 4 23 10 17 10" />
                <polyline points="1 20 1 14 7 14" />
                <path d="M3.51 9a9 9 0 0114.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0020.49 15" />
              </svg>
              {isSyncing ? 'Syncing…' : 'Sync Now'}
            </Button>

            <Button variant="ghost" size="sm">
              <svg
                className="h-4 w-4"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth={2}
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M18.36 6.64a9 9 0 11-12.73 0" />
                <line x1="12" y1="2" x2="12" y2="12" />
              </svg>
              Disconnect
            </Button>
          </>
        )}
      </div>
    </Card>
  );
}
