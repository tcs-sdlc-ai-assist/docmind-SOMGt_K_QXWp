'use client';

import { useState, useCallback } from 'react';
import { DocumentList } from '@/components/documents/DocumentList';
import { DocumentUpload } from '@/components/documents/DocumentUpload';

export function DocumentsContent(): JSX.Element {
  const [refreshKey, setRefreshKey] = useState(0);

  const handleUploadComplete = useCallback(() => {
    setRefreshKey((prev) => prev + 1);
  }, []);

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Documents</h1>
        <p className="mt-1 text-sm text-gray-500">
          Upload and manage your knowledge base documents.
        </p>
      </div>

      <DocumentUpload onUploadComplete={handleUploadComplete} />

      <DocumentList refreshKey={refreshKey} />
    </div>
  );
}
