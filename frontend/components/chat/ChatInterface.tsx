'use client';

import {
  useState,
  useRef,
  useEffect,
  useCallback,
  type FormEvent,
  type KeyboardEvent,
} from 'react';
import type { Message, Citation } from '@/lib/types';
import { querySSE, getConversation } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { cn } from '@/lib/utils';
import { useToast } from '@/components/ui/Toast';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { MessageBubble } from '@/components/chat/MessageBubble';
import { ConversationSidebar } from '@/components/chat/ConversationSidebar';
import { SourceViewerPanel } from '@/components/chat/SourceViewerPanel';

export function ChatInterface(): JSX.Element {
  const { user } = useAuth();
  const { addToast } = useToast();

  const [messages, setMessages] = useState<Message[]>([]);
  const [currentQuestion, setCurrentQuestion] = useState('');
  const [isStreaming, setIsStreaming] = useState(false);
  const [currentStreamedAnswer, setCurrentStreamedAnswer] = useState('');
  const [currentCitations, setCurrentCitations] = useState<Citation[]>([]);
  const [currentConversationId, setCurrentConversationId] = useState<string | null>(null);
  const [waitingForFirstToken, setWaitingForFirstToken] = useState(false);
  const [selectedCitation, setSelectedCitation] = useState<Citation | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(true);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const scrollToBottom = useCallback(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, []);

  useEffect(() => {
    scrollToBottom();
  }, [messages, currentStreamedAnswer, scrollToBottom]);

  const handleSelectConversation = useCallback(
    async (conversationId: string | null) => {
      if (conversationId === null) {
        setMessages([]);
        setCurrentConversationId(null);
        setCurrentStreamedAnswer('');
        setCurrentCitations([]);
        return;
      }

      try {
        const conversation = await getConversation(conversationId);
        setMessages(conversation.messages);
        setCurrentConversationId(conversationId);
        setCurrentStreamedAnswer('');
        setCurrentCitations([]);
      } catch (err: unknown) {
        const errorMessage = err instanceof Error ? err.message : 'Failed to load conversation';
        addToast('error', errorMessage);
      }
    },
    [addToast]
  );

  const handleCitationClick = useCallback((citation: Citation) => {
    setSelectedCitation(citation);
  }, []);

  const handleCloseSourceViewer = useCallback(() => {
    setSelectedCitation(null);
  }, []);

  const parseSSEStream = useCallback(
    async (response: Response) => {
      const reader = response.body?.getReader();
      if (!reader) {
        throw new Error('Response body is not readable');
      }

      const decoder = new TextDecoder();
      let buffer = '';
      let accumulatedAnswer = '';
      let citations: Citation[] = [];
      let messageId = '';
      let conversationId = currentConversationId;

      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split('\n');
          buffer = lines.pop() ?? '';

          let currentEvent = '';

          for (const line of lines) {
            const trimmed = line.trim();

            if (trimmed === '') {
              currentEvent = '';
              continue;
            }

            if (trimmed.startsWith('event:')) {
              currentEvent = trimmed.slice(6).trim();
              continue;
            }

            if (trimmed.startsWith('data:')) {
              const dataStr = trimmed.slice(5).trim();

              if (currentEvent === 'token') {
                if (waitingForFirstToken) {
                  setWaitingForFirstToken(false);
                }
                accumulatedAnswer += dataStr;
                setCurrentStreamedAnswer(accumulatedAnswer);
              } else if (currentEvent === 'citations') {
                try {
                  citations = JSON.parse(dataStr) as Citation[];
                  setCurrentCitations(citations);
                } catch {
                  // ignore malformed citation data
                }
              } else if (currentEvent === 'done') {
                try {
                  const doneData = JSON.parse(dataStr) as {
                    message_id?: string;
                    conversation_id?: string;
                  };
                  messageId = doneData.message_id ?? '';
                  conversationId = doneData.conversation_id ?? conversationId;
                } catch {
                  // ignore malformed done data
                }
              } else if (currentEvent === 'error') {
                try {
                  const errorData = JSON.parse(dataStr) as { detail?: string };
                  throw new Error(errorData.detail ?? 'Stream error');
                } catch (parseErr) {
                  if (parseErr instanceof Error && parseErr.message !== 'Stream error') {
                    throw new Error(dataStr || 'Stream error');
                  }
                  throw parseErr;
                }
              }
            }
          }
        }
      } finally {
        reader.releaseLock();
      }

      return { accumulatedAnswer, citations, messageId, conversationId };
    },
    [currentConversationId, waitingForFirstToken]
  );

  const handleSubmit = useCallback(
    async (e?: FormEvent) => {
      e?.preventDefault();

      const question = currentQuestion.trim();
      if (!question || isStreaming || !user?.workspace_id) return;

      const userMessage: Message = {
        message_id: '',
        question,
        answer: '',
        citations: [],
        feedback: null,
        created_at: new Date().toISOString(),
      };

      setMessages((prev) => [...prev, userMessage]);
      setCurrentQuestion('');
      setIsStreaming(true);
      setWaitingForFirstToken(true);
      setCurrentStreamedAnswer('');
      setCurrentCitations([]);

      try {
        const response = await querySSE({
          workspace_id: user.workspace_id,
          question,
          conversation_id: currentConversationId ?? undefined,
        });

        const result = await parseSSEStream(response);

        const assistantMessage: Message = {
          message_id: result.messageId,
          question: '',
          answer: result.accumulatedAnswer,
          citations: result.citations,
          feedback: null,
          created_at: new Date().toISOString(),
        };

        setMessages((prev) => [...prev, assistantMessage]);
        setCurrentStreamedAnswer('');
        setCurrentCitations([]);

        if (result.conversationId) {
          setCurrentConversationId(result.conversationId);
        }
      } catch (err: unknown) {
        const errorMessage = err instanceof Error ? err.message : 'Failed to get response';
        addToast('error', errorMessage);

        if (currentStreamedAnswer) {
          const partialMessage: Message = {
            message_id: '',
            question: '',
            answer: currentStreamedAnswer + '\n\n[Response interrupted]',
            citations: currentCitations,
            feedback: null,
            created_at: new Date().toISOString(),
          };
          setMessages((prev) => [...prev, partialMessage]);
          setCurrentStreamedAnswer('');
          setCurrentCitations([]);
        }
      } finally {
        setIsStreaming(false);
        setWaitingForFirstToken(false);
      }
    },
    [
      currentQuestion,
      isStreaming,
      user?.workspace_id,
      currentConversationId,
      parseSSEStream,
      addToast,
      currentStreamedAnswer,
      currentCitations,
    ]
  );

  const handleKeyDown = useCallback(
    (e: KeyboardEvent<HTMLTextAreaElement>) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        handleSubmit();
      }
    },
    [handleSubmit]
  );

  const streamingMessage: Message | null =
    isStreaming && (currentStreamedAnswer || waitingForFirstToken)
      ? {
          message_id: '',
          question: '',
          answer: currentStreamedAnswer,
          citations: currentCitations,
          feedback: null,
          created_at: new Date().toISOString(),
        }
      : null;

  return (
    <div className="flex h-[calc(100vh-8rem)] overflow-hidden rounded-xl border border-gray-200 bg-white shadow-card">
      {/* Conversation sidebar - hidden on mobile */}
      <div
        className={cn(
          'hidden w-72 shrink-0 lg:block',
          sidebarOpen ? 'lg:block' : 'lg:hidden'
        )}
      >
        <ConversationSidebar
          currentConversationId={currentConversationId}
          onSelectConversation={handleSelectConversation}
        />
      </div>

      {/* Main chat area */}
      <div className="flex flex-1 flex-col">
        {/* Chat header */}
        <div className="flex items-center gap-3 border-b border-gray-200 px-4 py-3">
          <button
            type="button"
            onClick={() => setSidebarOpen((prev) => !prev)}
            className={cn(
              'hidden rounded-lg p-1.5 text-gray-500 lg:block',
              'transition-colors duration-150',
              'hover:bg-gray-100 hover:text-gray-700',
              'focus:outline-none focus:ring-2 focus:ring-primary-500 focus:ring-offset-1'
            )}
            aria-label={sidebarOpen ? 'Hide conversations' : 'Show conversations'}
          >
            <svg
              className="h-5 w-5"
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
                d="M3.75 6.75h16.5M3.75 12h16.5m-16.5 5.25h16.5"
              />
            </svg>
          </button>
          <h1 className="text-lg font-semibold text-gray-900">Chat</h1>
          {isStreaming && (
            <div className="flex items-center gap-1.5 text-xs text-primary-600" role="status">
              <LoadingSpinner size="sm" />
              <span>Generating…</span>
            </div>
          )}
        </div>

        {/* Messages area */}
        <div className="flex-1 overflow-y-auto px-4 py-4">
          {messages.length === 0 && !isStreaming && (
            <div className="flex h-full flex-col items-center justify-center text-center">
              <div className="mb-4 rounded-full bg-primary-100 p-4">
                <svg
                  className="h-8 w-8 text-primary-600"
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
                    d="M7.5 8.25h9m-9 3H12m-9.75 1.51c0 1.6 1.123 2.994 2.707 3.227 1.129.166 2.27.293 3.423.379.35.026.67.21.865.501L12 21l2.755-4.133a1.14 1.14 0 01.865-.501 48.172 48.172 0 003.423-.379c1.584-.233 2.707-1.626 2.707-3.228V6.741c0-1.602-1.123-2.995-2.707-3.228A48.394 48.394 0 0012 3c-2.392 0-4.744.175-7.043.513C3.373 3.746 2.25 5.14 2.25 6.741v6.018z"
                  />
                </svg>
              </div>
              <h2 className="text-xl font-semibold text-gray-900">Ask a question</h2>
              <p className="mt-2 max-w-sm text-sm text-gray-500">
                Ask questions about your documents and get AI-powered answers with source citations.
              </p>
            </div>
          )}

          <div className="space-y-4">
            {messages.map((msg, idx) => {
              const isUserMsg = msg.question !== '' && msg.answer === '';
              return (
                <MessageBubble
                  key={msg.message_id || `msg-${idx}`}
                  message={msg}
                  isUser={isUserMsg}
                  onCitationClick={handleCitationClick}
                />
              );
            })}

            {streamingMessage && (
              <MessageBubble
                message={streamingMessage}
                isUser={false}
                isStreaming
                onCitationClick={handleCitationClick}
              />
            )}

            {waitingForFirstToken && !currentStreamedAnswer && (
              <div className="flex justify-start">
                <div className="flex items-center gap-2 rounded-xl bg-white px-4 py-3 shadow-card border border-gray-100">
                  <LoadingSpinner size="sm" className="text-primary-500" />
                  <span className="text-sm text-gray-500">Thinking…</span>
                </div>
              </div>
            )}
          </div>

          <div ref={messagesEndRef} />
        </div>

        {/* Input area */}
        <div className="border-t border-gray-200 px-4 py-3">
          <form onSubmit={handleSubmit} className="flex items-end gap-3">
            <div className="flex-1">
              <label htmlFor="chat-input" className="sr-only">
                Ask a question
              </label>
              <textarea
                ref={textareaRef}
                id="chat-input"
                value={currentQuestion}
                onChange={(e) => setCurrentQuestion(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Ask a question about your documents…"
                rows={1}
                disabled={isStreaming}
                aria-required="true"
                className={cn(
                  'w-full resize-none rounded-lg border border-gray-300 px-4 py-2.5 text-sm',
                  'placeholder:text-gray-400',
                  'transition-colors duration-150',
                  'focus:border-primary-500 focus:outline-none focus:ring-2 focus:ring-primary-500/20',
                  'disabled:cursor-not-allowed disabled:bg-gray-50 disabled:text-gray-400'
                )}
              />
            </div>
            <button
              type="submit"
              disabled={isStreaming || !currentQuestion.trim()}
              className={cn(
                'shrink-0 rounded-lg p-2.5',
                'bg-primary-600 text-white',
                'transition-colors duration-150',
                'hover:bg-primary-700',
                'focus:outline-none focus:ring-2 focus:ring-primary-500 focus:ring-offset-2',
                'disabled:cursor-not-allowed disabled:opacity-50'
              )}
              aria-label="Send message"
            >
              <svg
                className="h-5 w-5"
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
                  d="M6 12L3.269 3.126A59.768 59.768 0 0121.485 12 59.77 59.77 0 013.27 20.876L5.999 12zm0 0h7.5"
                />
              </svg>
            </button>
          </form>
          <p className="mt-1.5 text-xs text-gray-400">
            Press Enter to send, Shift+Enter for new line
          </p>
        </div>
      </div>

      {/* Source viewer panel */}
      <SourceViewerPanel
        citation={selectedCitation}
        onClose={handleCloseSourceViewer}
      />
    </div>
  );
}
