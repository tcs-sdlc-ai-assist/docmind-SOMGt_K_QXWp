'use client';

import { useState, useEffect, useCallback } from 'react';
import type { ConnectorState, ConnectorType } from '@/lib/types';
import * as api from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { useToast } from '@/components/ui/Toast';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { EmptyState } from '@/components/ui/EmptyState';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { ConnectorCard } from '@/components/connectors/ConnectorCard';

const CONNECTOR_TYPES: ConnectorType[] = ['google-drive', 'notion'];

export function ConnectorList(): JSX.Element {
  const { user } = useAuth();
  const { addToast } = useToast();
  const [connectors, setConnectors] = useState<ConnectorState[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [syncingProviders, setSyncingProviders] = useState<Set<ConnectorType>>(
    new Set()
  );

  const workspaceId = user?.workspace_id ?? '';

  const fetchConnectors = useCallback(async () => {
    if (!workspaceId) return;

    setLoading(true);
    setError(null);

    try {
      const data = await api.listConnectors(workspaceId);
      setConnectors(data);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Failed to load connectors';
      setError(message);
    } finally {
      setLoading(false);
    }
  }, [workspaceId]);

  useEffect(() => {
    fetchConnectors();
  }, [fetchConnectors]);

  const handleSync = useCallback(
    async (connectorType: ConnectorType) => {
      if (!workspaceId) return;

      setSyncingProviders((prev) => new Set(prev).add(connectorType));

      try {
        await api.syncConnector(connectorType, workspaceId, 'demo-token');
        addToast('success', `Sync started for ${connectorType === 'google-drive' ? 'Google Drive' : 'Notion'}`);
        await fetchConnectors();
      } catch (err) {
        const message =
          err instanceof Error ? err.message : 'Sync failed';
        addToast('error', message);
      } finally {
        setSyncingProviders((prev) => {
          const next = new Set(prev);
          next.delete(connectorType);
          return next;
        });
      }
    },
    [workspaceId, addToast, fetchConnectors]
  );

  const getConnectorState = (
    connectorType: ConnectorType
  ): ConnectorState | null => {
    return (
      connectors.find((c) => c.connector_type === connectorType) ?? null
    );
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-20">
        <LoadingSpinner size="lg" />
        <p className="mt-4 text-sm text-gray-500">Loading connectors…</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="mx-auto max-w-lg py-12">
        <Alert variant="error">
          <div className="flex flex-col gap-3">
            <p>{error}</p>
            <div>
              <Button variant="secondary" size="sm" onClick={fetchConnectors}>
                Retry
              </Button>
            </div>
          </div>
        </Alert>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Connectors</h1>
        <p className="mt-1 text-sm text-gray-500">
          Connect external sources to automatically sync documents into your
          workspace.
        </p>
      </div>

      {connectors.length === 0 ? (
        <EmptyState
          icon={
            <svg
              className="mx-auto h-12 w-12"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth={1.5}
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101" />
              <path d="M10.172 13.828a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" />
            </svg>
          }
          title="No connectors configured"
          description="Connect Google Drive or Notion to start syncing documents automatically."
        />
      ) : null}

      <div className="grid gap-6 sm:grid-cols-2">
        {CONNECTOR_TYPES.map((type) => {
          const state = getConnectorState(type);
          const isSyncingNow = syncingProviders.has(type);

          const effectiveState: ConnectorState | null =
            state && isSyncingNow
              ? { ...state, sync_status: 'syncing' }
              : state;

          return (
            <ConnectorCard
              key={type}
              connector={effectiveState}
              connectorType={type}
              onSync={handleSync}
            />
          );
        })}
      </div>
    </div>
  );
}
