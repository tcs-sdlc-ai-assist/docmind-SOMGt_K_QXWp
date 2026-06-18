'use client';

import { useState, useEffect, useCallback, useMemo, type ReactNode } from 'react';
import type { Conversation, ConversationListItem, Message, Citation } from '@/lib/types';
import { listConversations, getConversation } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { DataTable } from '@/components/ui/DataTable';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { EmptyState } from '@/components/ui/EmptyState';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { cn, formatDate, formatRelativeTime, truncateText } from '@/lib/utils';

export function ConversationHistory(): JSX.Element {
  const { user } = useAuth();
  const [conversations, setConversations] = useState<ConversationListItem[]>([]);
  const [selectedConversation, setSelectedConversation] = useState<Conversation | null>(null);
  const [loading, setLoading] = useState(true);
  const [detailLoading, setDetailLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchConversations = useCallback(async () => {
    if (!user?.workspace_id) return;
    setLoading(true);
    setError(null);
    try {
      const data = await listConversations(user.workspace_id);
      setConversations(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load conversations');
    } finally {
      setLoading(false);
    }
  }, [user?.workspace_id]);

  useEffect(() => {
    fetchConversations();
  }, [fetchConversations]);

  const handleRowClick = useCallback(async (id: string) => {
    setDetailLoading(true);
    setError(null);
    try {
      const conversation = await getConversation(id);
      setSelectedConversation(conversation);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load conversation');
    } finally {
      setDetailLoading(false);
    }
  }, []);

  const handleBack = useCallback(() => {
    setSelectedConversation(null);
  }, []);

  const columns = useMemo(
    () => [
      {
        key: 'first_question',
        label: 'First Question',
        sortable: true,
        render: (row: ConversationListItem) => (
          <button
            type="button"
            onClick={() => handleRowClick(row.id)}
            className="text-left font-medium text-primary-600 hover:text-primary-700 hover:underline focus:outline-none focus:underline"
          >
            {truncateText(row.first_question, 80)}
          </button>
        ),
      },
      {
        key: 'message_count',
        label: 'Messages',
        render: (row: ConversationListItem) => (
          <span className="inline-flex items-center rounded-full bg-gray-100 px-2.5 py-0.5 text-xs font-medium text-gray-700">
            {row.message_count}
          </span>
        ),
      },
      {
        key: 'created_at',
        label: 'Date',
        sortable: true,
        render: (row: ConversationListItem) => (
          <span title={formatDate(row.created_at)}>
            {formatRelativeTime(row.created_at)}
          </span>
        ),
      },
    ],
    [handleRowClick]
  );

  if (selectedConversation) {
    return (
      <div className="space-y-6">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="sm" onClick={handleBack}>
            <svg
              className="h-5 w-5"
              xmlns="http://www.w3.org/2000/svg"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={2}
              aria-hidden="true"
            >
              <path strokeLinecap="round" strokeLinejoin="round" d="M10.5 19.5L3 12m0 0l7.5-7.5M3 12h18" />
            </svg>
            Back to conversations
          </Button>
        </div>

        <Card>
          <div className="mb-6 border-b border-gray-200 pb-4">
            <h2 className="text-lg font-semibold text-gray-900">Conversation</h2>
            <p className="mt-1 text-sm text-gray-500">
              Started {formatDate(selectedConversation.created_at)}
            </p>
          </div>

          <div className="space-y-6">
            {selectedConversation.messages.map((message: Message) => (
              <div key={message.message_id} className="space-y-3">
                {/* User question bubble */}
                <div className="flex justify-end">
                  <div className="max-w-[75%] rounded-2xl rounded-br-md bg-primary-100 px-4 py-3 text-sm text-primary-900">
                    {message.question}
                  </div>
                </div>

                {/* Assistant answer bubble */}
                <div className="flex justify-start">
                  <div className="max-w-[75%] space-y-2">
                    <div className="rounded-2xl rounded-bl-md border border-gray-200 bg-white px-4 py-3 text-sm text-gray-800 shadow-card">
                      <p className="whitespace-pre-wrap">{message.answer}</p>

                      {message.citations.length > 0 && (
                        <div className="mt-3 border-t border-gray-100 pt-2">
                          <p className="mb-1 text-xs font-medium text-gray-500">Sources:</p>
                          <ul className="space-y-1">
                            {message.citations.map((citation: Citation, idx: number) => (
                              <li
                                key={`${citation.chunk_id}-${idx}`}
                                className="text-xs text-gray-500"
                              >
                                <span className="font-medium text-gray-600">
                                  {citation.document_name}
                                </span>
                                {' — p. '}
                                {citation.page}
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>

                    {/* Feedback indicator */}
                    {message.feedback && (
                      <div className="flex items-center gap-1 pl-1">
                        {message.feedback === 'up' ? (
                          <span
                            className="inline-flex items-center gap-1 text-xs text-success-700"
                            role="status"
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
                                d="M6.633 10.5c.806 0 1.533-.446 2.031-1.08a9.041 9.041 0 012.861-2.4c.723-.384 1.35-.956 1.653-1.715a4.498 4.498 0 00.322-1.672V3a.75.75 0 01.75-.75A2.25 2.25 0 0116.5 4.5c0 1.152-.26 2.243-.723 3.218-.266.558.107 1.282.725 1.282h3.126c1.026 0 1.945.694 2.054 1.715.045.422.068.85.068 1.285a11.95 11.95 0 01-2.649 7.521c-.388.482-.987.729-1.605.729H13.48c-.483 0-.964-.078-1.423-.23l-3.114-1.04a4.501 4.501 0 00-1.423-.23H5.904M14.25 9h2.25M5.904 18.75c.083.205.173.405.27.602.197.4-.078.898-.523.898h-.908c-.889 0-1.713-.518-1.972-1.368a12 12 0 01-.521-3.507c0-1.553.295-3.036.831-4.398C3.387 10.203 4.167 9.75 5 9.75h1.053c.472 0 .745.556.5.96a8.958 8.958 0 00-1.302 4.665c0 1.194.232 2.333.654 3.375z"
                              />
                            </svg>
                            Helpful
                          </span>
                        ) : (
                          <span
                            className="inline-flex items-center gap-1 text-xs text-error-700"
                            role="status"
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
                                d="M7.5 15h2.25m8.024-9.75c.011.05.028.1.052.148.591 1.2.924 2.55.924 3.977a8.96 8.96 0 01-1.302 4.665c-.245.404.028.96.5.96h1.053c.832 0 1.612-.453 1.918-1.227.306-.774.543-1.59.694-2.432a12.019 12.019 0 00.137-1.591c0-.435-.023-.863-.068-1.285C20.572 6.444 19.653 5.75 18.627 5.75h-3.126c-.618 0-.991-.724-.725-1.282A4.488 4.488 0 0015.5 1.25a2.25 2.25 0 00-2.25-2.25.75.75 0 00-.75.75v.633c0 .573-.11 1.14-.322 1.672-.303.76-.93 1.331-1.653 1.715a9.04 9.04 0 00-2.86 2.4c-.499.634-1.226 1.08-2.032 1.08H4.146M7.5 15l-3.114 1.04a4.501 4.501 0 00-1.423.23H1.52c-.618 0-1.217-.247-1.605-.729A11.95 11.95 0 01-2.734 8.02c0-.435.023-.863.068-1.285C-2.557 5.714-1.638 5.02-.612 5.02h3.126"
                              />
                            </svg>
                            Not helpful
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24">
        <LoadingSpinner size="lg" className="text-primary-600" />
      </div>
    );
  }

  if (error && conversations.length === 0) {
    return (
      <div className="space-y-6">
        <h1 className="text-2xl font-bold text-gray-900">Conversations</h1>
        <Alert variant="error">
          <div className="flex items-center justify-between">
            <span>{error}</span>
            <Button variant="ghost" size="sm" onClick={fetchConversations}>
              Retry
            </Button>
          </div>
        </Alert>
      </div>
    );
  }

  if (conversations.length === 0) {
    return (
      <div className="space-y-6">
        <h1 className="text-2xl font-bold text-gray-900">Conversations</h1>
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
                d="M20.25 8.511c.884.284 1.5 1.128 1.5 2.097v4.286c0 1.136-.847 2.1-1.98 2.193-.34.027-.68.052-1.02.072v3.091l-3-3c-1.354 0-2.694-.055-4.02-.163a2.115 2.115 0 01-.825-.242m9.345-8.334a2.126 2.126 0 00-.476-.095 48.64 48.64 0 00-8.048 0c-1.131.094-1.976 1.057-1.976 2.192v4.286c0 .837.46 1.58 1.155 1.951m9.345-8.334V6.637c0-1.621-1.152-3.026-2.76-3.235A48.455 48.455 0 0011.25 3c-2.115 0-4.198.137-6.24.402-1.608.209-2.76 1.614-2.76 3.235v6.226c0 1.621 1.152 3.026 2.76 3.235.577.075 1.157.14 1.74.194V21l4.155-4.155"
              />
            </svg>
          }
          title="No conversations yet"
          description="Start chatting to see your history here."
        />
      </div>
    );
  }

  const tableData = conversations as unknown as Record<string, unknown>[];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-900">Conversations</h1>
      </div>

      {error && (
        <Alert variant="error" onDismiss={() => setError(null)}>
          {error}
        </Alert>
      )}

      {detailLoading && (
        <div className="flex items-center justify-center py-12">
          <LoadingSpinner size="lg" className="text-primary-600" />
        </div>
      )}

      {!detailLoading && (
        <DataTable
          columns={columns as { key: string; label: string; sortable?: boolean; render?: (row: Record<string, unknown>) => ReactNode }[]}
          data={tableData}
          searchable
          pagination={{ pageSize: 10 }}
          loading={loading}
          className="w-full"
        />
      )}
    </div>
  );
}
