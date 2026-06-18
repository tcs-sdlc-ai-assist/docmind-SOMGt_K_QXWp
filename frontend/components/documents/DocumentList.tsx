'use client';

import { useState, useEffect, useCallback, type ReactNode } from 'react';
import type { Document } from '@/lib/types';
import { listDocuments, deleteDocument, reindexDocument } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { useToast } from '@/components/ui/Toast';
import { DataTable } from '@/components/ui/DataTable';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { EmptyState } from '@/components/ui/EmptyState';
import { DocumentStatusPoller } from '@/components/documents/DocumentStatusPoller';
import { formatDate } from '@/lib/utils';

interface DocumentListProps {
  refreshKey: number;
}

export function DocumentList({ refreshKey }: DocumentListProps): JSX.Element {
  const { user } = useAuth();
  const { addToast } = useToast();

  const [documents, setDocuments] = useState<Document[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<Document | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [reindexingId, setReindexingId] = useState<string | null>(null);

  const fetchDocuments = useCallback(async () => {
    if (!user?.workspace_id) return;

    try {
      setError(null);
      setLoading(true);
      const docs = await listDocuments(user.workspace_id);
      setDocuments(docs);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to load documents';
      setError(message);
      addToast('error', message);
    } finally {
      setLoading(false);
    }
  }, [user, addToast]);

  useEffect(() => {
    fetchDocuments();
  }, [fetchDocuments, refreshKey]);

  const handlePollerUpdate = useCallback((freshDocs: Document[]) => {
    setDocuments(freshDocs);
  }, []);

  const handleReindex = useCallback(
    async (docId: string) => {
      setReindexingId(docId);
      try {
        await reindexDocument(docId);
        addToast('success', 'Document re-indexing started.');
        if (user?.workspace_id) {
          const docs = await listDocuments(user.workspace_id);
          setDocuments(docs);
        }
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Failed to re-index document';
        addToast('error', message);
      } finally {
        setReindexingId(null);
      }
    },
    [user, addToast]
  );

  const handleDeleteConfirm = useCallback(async () => {
    if (!deleteTarget) return;

    setDeleting(true);
    try {
      await deleteDocument(deleteTarget.id);
      addToast('success', `"${deleteTarget.name}" has been deleted.`);
      setDeleteTarget(null);
      if (user?.workspace_id) {
        const docs = await listDocuments(user.workspace_id);
        setDocuments(docs);
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to delete document';
      addToast('error', message);
    } finally {
      setDeleting(false);
    }
  }, [deleteTarget, user, addToast]);

  const handleDeleteCancel = useCallback(() => {
    if (!deleting) {
      setDeleteTarget(null);
    }
  }, [deleting]);

  const columns = [
    {
      key: 'name',
      label: 'Name',
      sortable: true,
      render: (row: Document) => (
        <span className="font-medium text-gray-900">{row.name}</span>
      ),
    },
    {
      key: 'status',
      label: 'Status',
      sortable: false,
      render: (row: Document) => <StatusBadge status={row.status} />,
    },
    {
      key: 'created_at',
      label: 'Created',
      sortable: true,
      render: (row: Document) => (
        <span className="text-gray-600">{formatDate(row.created_at)}</span>
      ),
    },
    {
      key: 'actions',
      label: 'Actions',
      sortable: false,
      render: (row: Document) => (
        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => handleReindex(row.id)}
            loading={reindexingId === row.id}
            disabled={reindexingId === row.id || row.status === 'ingesting'}
          >
            <svg
              className="h-4 w-4"
              xmlns="http://www.w3.org/2000/svg"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={2}
              aria-hidden="true"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M16.023 9.348h4.992v-.001M2.985 19.644v-4.992m0 0h4.992m-4.993 0l3.181 3.183a8.25 8.25 0 0013.803-3.7M4.031 9.865a8.25 8.25 0 0113.803-3.7l3.181 3.182"
              />
            </svg>
            Re-index
          </Button>
          <Button
            variant="danger"
            size="sm"
            onClick={() => setDeleteTarget(row)}
            disabled={deleting}
          >
            <svg
              className="h-4 w-4"
              xmlns="http://www.w3.org/2000/svg"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={2}
              aria-hidden="true"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M14.74 9l-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 01-2.244 2.077H8.084a2.25 2.25 0 01-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 00-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 013.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 00-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 00-7.5 0"
              />
            </svg>
            Delete
          </Button>
        </div>
      ),
    },
  ];

  if (!loading && !error && documents.length === 0) {
    return (
      <>
        <EmptyState
          icon={
            <svg
              className="mx-auto h-12 w-12"
              xmlns="http://www.w3.org/2000/svg"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={1.5}
              aria-hidden="true"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M19.5 14.25v-2.625a3.375 3.375 0 00-3.375-3.375h-1.5A1.125 1.125 0 0113.5 7.125v-1.5a3.375 3.375 0 00-3.375-3.375H8.25m2.25 0H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 00-9-9z"
              />
            </svg>
          }
          title="No documents yet"
          description="Upload your first document to get started. Supported formats: PDF, DOCX, TXT, MD, HTML."
        />
        <ConfirmDialog
          isOpen={deleteTarget !== null}
          onClose={handleDeleteCancel}
          onConfirm={handleDeleteConfirm}
          title="Delete Document"
          confirmLabel="Delete"
          variant="danger"
          loading={deleting}
        >
          {deleteTarget && (
            <p>
              Are you sure you want to delete <strong>{deleteTarget.name}</strong>? This will
              permanently remove all chunks and embeddings.
            </p>
          )}
        </ConfirmDialog>
      </>
    );
  }

  return (
    <>
      <DataTable<Record<string, unknown>>
        columns={columns as { key: string; label: string; sortable?: boolean; render?: (row: Record<string, unknown>) => ReactNode }[]}
        data={documents as unknown as Record<string, unknown>[]}
        loading={loading}
        searchable
        pagination={{ pageSize: 10 }}
        error={error ?? undefined}
        onRetry={fetchDocuments}
        emptyMessage="No documents found."
      />

      {user?.workspace_id && (
        <DocumentStatusPoller
          documents={documents}
          workspaceId={user.workspace_id}
          onUpdate={handlePollerUpdate}
        />
      )}

      <ConfirmDialog
        isOpen={deleteTarget !== null}
        onClose={handleDeleteCancel}
        onConfirm={handleDeleteConfirm}
        title="Delete Document"
        confirmLabel="Delete"
        variant="danger"
        loading={deleting}
      >
        {deleteTarget && (
          <p>
            Are you sure you want to delete <strong>{deleteTarget.name}</strong>? This will
            permanently remove all chunks and embeddings.
          </p>
        )}
      </ConfirmDialog>
    </>
  );
}
