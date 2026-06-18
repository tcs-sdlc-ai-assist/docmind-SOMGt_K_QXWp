'use client';

import { useState, useEffect, useCallback } from 'react';
import type { ConversationListItem } from '@/lib/types';
import { listConversations } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { cn } from '@/lib/utils';
import { truncateText, formatRelativeTime } from '@/lib/utils';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';

interface ConversationSidebarProps {
  currentConversationId: string | null;
  onSelectConversation: (conversationId: string | null) => void;
}

export function ConversationSidebar({
  currentConversationId,
  onSelectConversation,
}: ConversationSidebarProps): JSX.Element {
  const { user } = useAuth();
  const [conversations, setConversations] = useState<ConversationListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchConversations = useCallback(async () => {
    if (!user?.workspace_id) return;

    try {
      setLoading(true);
      setError(null);
      const data = await listConversations(user.workspace_id);
      setConversations(data);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to load conversations';
      setError(message);
    } finally {
      setLoading(false);
    }
  }, [user?.workspace_id]);

  useEffect(() => {
    fetchConversations();
  }, [fetchConversations]);

  const handleNewChat = useCallback(() => {
    onSelectConversation(null);
  }, [onSelectConversation]);

  return (
    <div className="flex h-full flex-col border-r border-gray-200 bg-gray-50">
      <div className="border-b border-gray-200 p-3">
        <button
          type="button"
          onClick={handleNewChat}
          className={cn(
            'flex w-full items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-medium',
            'bg-primary-600 text-white',
            'transition-colors duration-150',
            'hover:bg-primary-700',
            'focus:outline-none focus:ring-2 focus:ring-primary-500 focus:ring-offset-2'
          )}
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
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
          </svg>
          New Chat
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto p-2" aria-label="Conversation history">
        {loading && (
          <div className="flex items-center justify-center py-8">
            <LoadingSpinner size="md" className="text-primary-500" />
          </div>
        )}

        {error && (
          <div className="px-3 py-4 text-center" role="alert">
            <p className="text-sm text-error-500">{error}</p>
            <button
              type="button"
              onClick={fetchConversations}
              className="mt-2 text-sm font-medium text-primary-600 hover:text-primary-700"
            >
              Retry
            </button>
          </div>
        )}

        {!loading && !error && conversations.length === 0 && (
          <div className="px-3 py-8 text-center">
            <p className="text-sm text-gray-500">No conversations yet</p>
            <p className="mt-1 text-xs text-gray-400">Start a new chat to begin</p>
          </div>
        )}

        {!loading &&
          !error &&
          conversations.map((conv) => {
            const isActive = conv.id === currentConversationId;
            return (
              <button
                key={conv.id}
                type="button"
                onClick={() => onSelectConversation(conv.id)}
                aria-current={isActive ? 'true' : undefined}
                className={cn(
                  'mb-1 flex w-full flex-col items-start rounded-lg px-3 py-2.5 text-left',
                  'transition-colors duration-150',
                  'focus:outline-none focus:ring-2 focus:ring-primary-500 focus:ring-offset-1',
                  isActive
                    ? 'bg-primary-50 text-primary-900'
                    : 'text-gray-700 hover:bg-gray-100'
                )}
              >
                <span className="w-full truncate text-sm font-medium">
                  {truncateText(conv.first_question, 40)}
                </span>
                <span className="mt-0.5 flex items-center gap-2 text-xs text-gray-400">
                  <span>{formatRelativeTime(conv.created_at)}</span>
                  <span>·</span>
                  <span>{conv.message_count} msg{conv.message_count !== 1 ? 's' : ''}</span>
                </span>
              </button>
            );
          })}
      </nav>
    </div>
  );
}
