'use client';

import type { Citation } from '@/lib/types';
import { cn } from '@/lib/utils';
import { truncateText } from '@/lib/utils';

interface CitationChipProps {
  citation: Citation;
  index: number;
  onClick: (citation: Citation) => void;
}

export function CitationChip({ citation, index, onClick }: CitationChipProps): JSX.Element {
  return (
    <button
      type="button"
      onClick={() => onClick(citation)}
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium',
        'bg-primary-100 text-primary-700',
        'transition-colors duration-150',
        'hover:bg-primary-200 hover:text-primary-800',
        'focus:outline-none focus:ring-2 focus:ring-primary-500 focus:ring-offset-1'
      )}
      aria-label={`View source: ${citation.document_name}, page ${citation.page}`}
    >
      <span className="font-semibold">[{index + 1}]</span>
      <span>{truncateText(citation.document_name, 24)}</span>
      {citation.page > 0 && (
        <span className="text-primary-500">p.{citation.page}</span>
      )}
    </button>
  );
}
