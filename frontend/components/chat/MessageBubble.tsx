'use client';

import { useState, useCallback } from 'react';
import type { Message, Citation, FeedbackValue } from '@/lib/types';
import { submitFeedback } from '@/lib/api';
import { cn } from '@/lib/utils';
import { CitationChip } from '@/components/chat/CitationChip';
import { useToast } from '@/components/ui/Toast';

interface MessageBubbleProps {
  message: Message;
  isUser: boolean;
  isStreaming?: boolean;
  onCitationClick?: (citation: Citation) => void;
}

export function MessageBubble({
  message,
  isUser,
  isStreaming = false,
  onCitationClick,
}: MessageBubbleProps): JSX.Element {
  const { addToast } = useToast();
  const [feedback, setFeedback] = useState<FeedbackValue | null>(message.feedback);
  const [submittingFeedback, setSubmittingFeedback] = useState(false);

  const handleFeedback = useCallback(
    async (value: FeedbackValue) => {
      if (submittingFeedback || !message.message_id) return;

      try {
        setSubmittingFeedback(true);
        await submitFeedback(message.message_id, value);
        setFeedback(value);
      } catch (err: unknown) {
        const errorMessage = err instanceof Error ? err.message : 'Failed to submit feedback';
        addToast('error', errorMessage);
      } finally {
        setSubmittingFeedback(false);
      }
    },
    [message.message_id, submittingFeedback, addToast]
  );

  return (
    <div
      className={cn(
        'flex w-full',
        isUser ? 'justify-end' : 'justify-start'
      )}
    >
      <div
        className={cn(
          'max-w-[80%] rounded-xl px-4 py-3',
          isUser
            ? 'bg-primary-100 text-gray-900'
            : 'bg-white text-gray-900 shadow-card border border-gray-100'
        )}
      >
        {isUser ? (
          <p className="whitespace-pre-wrap text-sm leading-relaxed">
            {message.question}
          </p>
        ) : (
          <>
            <div className="whitespace-pre-wrap text-sm leading-relaxed">
              {message.answer}
              {isStreaming && (
                <span className="ml-0.5 inline-block h-4 w-1.5 animate-pulse rounded-sm bg-primary-500" />
              )}
            </div>

            {message.citations && message.citations.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-1.5 border-t border-gray-100 pt-3">
                {message.citations.map((citation, idx) => (
                  <CitationChip
                    key={citation.chunk_id}
                    citation={citation}
                    index={idx}
                    onClick={onCitationClick ?? (() => {})}
                  />
                ))}
              </div>
            )}

            {!isStreaming && message.message_id && (
              <div className="mt-2 flex items-center gap-1 border-t border-gray-100 pt-2">
                <span className="mr-1 text-xs text-gray-400">Helpful?</span>
                <button
                  type="button"
                  onClick={() => handleFeedback('up')}
                  disabled={submittingFeedback}
                  className={cn(
                    'rounded p-1 transition-colors duration-150',
                    'focus:outline-none focus:ring-2 focus:ring-primary-500 focus:ring-offset-1',
                    feedback === 'up'
                      ? 'bg-success-50 text-success-500'
                      : 'text-gray-400 hover:bg-gray-100 hover:text-gray-600'
                  )}
                  aria-label="Thumbs up"
                  aria-pressed={feedback === 'up'}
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
                      d="M6.633 10.25c.806 0 1.533-.446 2.031-1.08a9.041 9.041 0 012.861-2.4c.723-.384 1.35-.956 1.653-1.715a4.498 4.498 0 00.322-1.672V2.75a.75.75 0 01.75-.75 2.25 2.25 0 012.25 2.25c0 1.152-.26 2.243-.723 3.218-.266.558.107 1.282.725 1.282m0 0h3.126c1.026 0 1.945.694 2.054 1.715.045.422.068.85.068 1.285a11.95 11.95 0 01-2.649 7.521c-.388.482-.987.729-1.605.729H13.48c-.483 0-.964-.078-1.423-.23l-3.114-1.04a4.501 4.501 0 00-1.423-.23H5.904m10.598-9.75H14.25M5.904 18.5c.083.205.173.405.27.602.197.4-.078.898-.523.898h-.908c-.889 0-1.713-.518-1.972-1.368a12 12 0 01-.521-3.507c0-1.553.295-3.036.831-4.398C3.387 9.953 4.167 9.5 5 9.5h1.053c.472 0 .745.556.5.96a8.958 8.958 0 00-1.302 4.665c0 1.194.232 2.333.654 3.375z"
                    />
                  </svg>
                </button>
                <button
                  type="button"
                  onClick={() => handleFeedback('down')}
                  disabled={submittingFeedback}
                  className={cn(
                    'rounded p-1 transition-colors duration-150',
                    'focus:outline-none focus:ring-2 focus:ring-primary-500 focus:ring-offset-1',
                    feedback === 'down'
                      ? 'bg-error-50 text-error-500'
                      : 'text-gray-400 hover:bg-gray-100 hover:text-gray-600'
                  )}
                  aria-label="Thumbs down"
                  aria-pressed={feedback === 'down'}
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
                      d="M17.367 13.75c-.806 0-1.533.446-2.031 1.08a9.041 9.041 0 01-2.861 2.4c-.723.384-1.35.956-1.653 1.715a4.498 4.498 0 00-.322 1.672v.633a.75.75 0 01-.75.75 2.25 2.25 0 01-2.25-2.25c0-1.152.26-2.243.723-3.218.266-.558-.107-1.282-.725-1.282m0 0H4.372c-1.026 0-1.945-.694-2.054-1.715A12.137 12.137 0 012.25 12.5c0-2.764.939-5.308 2.514-7.33.388-.497.987-.744 1.605-.744h2.152c.483 0 .964.078 1.423.23l3.114 1.04a4.501 4.501 0 001.423.23h1.294M7.498 15.25h2.254m7.752-6.75c-.083-.205-.173-.405-.27-.602-.197-.4.078-.898.523-.898h.908c.889 0 1.713.518 1.972 1.368.339 1.11.521 2.287.521 3.507 0 1.553-.295 3.036-.831 4.398-.306.774-1.086 1.227-1.918 1.227h-1.053c-.472 0-.745-.556-.5-.96a8.958 8.958 0 001.302-4.665 8.97 8.97 0 00-.654-3.375z"
                    />
                  </svg>
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
