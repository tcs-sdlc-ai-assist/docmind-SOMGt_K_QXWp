'use client';

import { useEffect, useRef } from 'react';
import type { Document } from '@/lib/types';
import { listDocuments } from '@/lib/api';

interface DocumentStatusPollerProps {
  documents: Document[];
  workspaceId: string;
  onUpdate: (documents: Document[]) => void;
}

const POLL_STATUSES = new Set(['ingesting', 'uploaded']);
const POLL_INTERVAL_MS = 5000;

export function DocumentStatusPoller({
  documents,
  workspaceId,
  onUpdate,
}: DocumentStatusPollerProps): null {
  const onUpdateRef = useRef(onUpdate);
  onUpdateRef.current = onUpdate;

  const workspaceIdRef = useRef(workspaceId);
  workspaceIdRef.current = workspaceId;

  const shouldPoll = documents.some((doc) => POLL_STATUSES.has(doc.status));

  useEffect(() => {
    if (!shouldPoll) return;

    const intervalId = setInterval(async () => {
      try {
        const freshDocs = await listDocuments(workspaceIdRef.current);
        onUpdateRef.current(freshDocs);
      } catch {
        // Silently skip failed poll — next interval will retry
      }
    }, POLL_INTERVAL_MS);

    return () => {
      clearInterval(intervalId);
    };
  }, [shouldPoll]);

  return null;
}
