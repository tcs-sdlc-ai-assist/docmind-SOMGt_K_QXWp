'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import type { Citation } from '@/lib/types';
import { cn } from '@/lib/utils';
import { getSourceUrl } from '@/lib/api';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';

interface SourceViewerPanelProps {
  citation: Citation | null;
  onClose: () => void;
}

export function SourceViewerPanel({ citation, onClose }: SourceViewerPanelProps): JSX.Element | null {
  const [signedUrl, setSignedUrl] = useState<string | null>(null);
  const [loadingUrl, setLoadingUrl] = useState(false);
  const [urlError, setUrlError] = useState<string | null>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!citation) {
      setSignedUrl(null);
      setUrlError(null);
      return;
    }

    if (citation.document_id) {
      setLoadingUrl(true);
      setUrlError(null);
      setSignedUrl(null);

      getSourceUrl(citation.document_id)
        .then((result) => {
          setSignedUrl(result.signed_url);
        })
        .catch((err: unknown) => {
          const message = err instanceof Error ? err.message : 'Failed to load source URL';
          setUrlError(message);
        })
        .finally(() => {
          setLoadingUrl(false);
        });
    }
  }, [citation]);

  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    },
    [onClose]
  );

  useEffect(() => {
    if (citation) {
      document.addEventListener('keydown', handleKeyDown);
      document.body.style.overflow = 'hidden';
      panelRef.current?.focus();
    }
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = '';
    };
  }, [citation, handleKeyDown]);

  if (!citation) {
    return null;
  }

  return (
    <>
      <div
        className="fixed inset-0 z-40 bg-black/40 lg:bg-black/20"
        onClick={onClose}
        aria-hidden="true"
      />

      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="source-viewer-title"
        tabIndex={-1}
        className={cn(
          'fixed right-0 top-0 z-50 flex h-full w-full flex-col bg-white shadow-xl',
          'sm:w-96 lg:w-1/3',
          'animate-in slide-in-from-right duration-300'
        )}
      >
        <div className="flex items-center justify-between border-b border-gray-200 px-6 py-4">
          <h2 id="source-viewer-title" className="text-lg font-semibold text-gray-900 truncate">
            {citation.document_name}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className={cn(
              'rounded-lg p-1.5 text-gray-500 transition-colors duration-150',
              'hover:bg-gray-100 hover:text-gray-700',
              'focus:outline-none focus:ring-2 focus:ring-primary-500 focus:ring-offset-1'
            )}
            aria-label="Close source viewer"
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
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-4">
          {citation.page > 0 && (
            <div className="mb-4 flex items-center gap-2">
              <span className="text-sm font-medium text-gray-500">Page</span>
              <span className="rounded-md bg-primary-100 px-2 py-0.5 text-sm font-semibold text-primary-700">
                {citation.page}
              </span>
            </div>
          )}

          <div className="mb-6">
            <h3 className="mb-2 text-sm font-medium text-gray-500">Passage</h3>
            <div className="rounded-lg border border-primary-200 bg-primary-50 p-4">
              <p className="whitespace-pre-wrap text-sm leading-relaxed text-gray-800">
                {citation.passage}
              </p>
            </div>
          </div>

          {loadingUrl && (
            <div className="flex items-center gap-2 text-sm text-gray-500">
              <LoadingSpinner size="sm" />
              <span>Loading source link…</span>
            </div>
          )}

          {urlError && (
            <p className="text-sm text-error-500" role="alert">
              {urlError}
            </p>
          )}

          {signedUrl && (
            <a
              href={signedUrl}
              target="_blank"
              rel="noopener noreferrer"
              className={cn(
                'inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium',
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
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M13.5 6H5.25A2.25 2.25 0 003 8.25v10.5A2.25 2.25 0 005.25 21h10.5A2.25 2.25 0 0018 18.75V10.5m-10.5 6L21 3m0 0h-5.25M21 3v5.25"
                />
              </svg>
              View Original Document
            </a>
          )}
        </div>
      </div>
    </>
  );
}
