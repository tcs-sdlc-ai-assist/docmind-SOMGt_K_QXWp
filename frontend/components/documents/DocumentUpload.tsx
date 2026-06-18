'use client';

import { useState, useRef, useCallback, type DragEvent, type ChangeEvent } from 'react';
import { uploadDocument } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { useToast } from '@/components/ui/Toast';
import { Button } from '@/components/ui/Button';
import { cn } from '@/lib/utils';

interface DocumentUploadProps {
  onUploadComplete: () => void;
}

const ACCEPTED_EXTENSIONS = new Set(['.pdf', '.docx', '.txt', '.md', '.html']);
const ACCEPT_STRING = '.pdf,.docx,.txt,.md,.html';

function getFileExtension(fileName: string): string {
  const dotIndex = fileName.lastIndexOf('.');
  if (dotIndex === -1) return '';
  return fileName.slice(dotIndex).toLowerCase();
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function DocumentUpload({ onUploadComplete }: DocumentUploadProps): JSX.Element {
  const { user } = useAuth();
  const { addToast } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [isDragOver, setIsDragOver] = useState(false);
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<string | null>(null);

  const validateFiles = useCallback(
    (files: FileList | File[]): File[] => {
      const valid: File[] = [];
      const invalid: string[] = [];

      for (const file of Array.from(files)) {
        const ext = getFileExtension(file.name);
        if (ACCEPTED_EXTENSIONS.has(ext)) {
          valid.push(file);
        } else {
          invalid.push(file.name);
        }
      }

      if (invalid.length > 0) {
        addToast(
          'error',
          `Invalid file type${invalid.length > 1 ? 's' : ''}: ${invalid.join(', ')}. Accepted: PDF, DOCX, TXT, MD, HTML.`
        );
      }

      return valid;
    },
    [addToast]
  );

  const handleDragOver = useCallback((e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(true);
  }, []);

  const handleDragLeave = useCallback((e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);
  }, []);

  const handleDrop = useCallback(
    (e: DragEvent<HTMLDivElement>) => {
      e.preventDefault();
      e.stopPropagation();
      setIsDragOver(false);

      if (e.dataTransfer.files.length > 0) {
        const valid = validateFiles(e.dataTransfer.files);
        if (valid.length > 0) {
          setSelectedFiles((prev) => [...prev, ...valid]);
        }
      }
    },
    [validateFiles]
  );

  const handleFileChange = useCallback(
    (e: ChangeEvent<HTMLInputElement>) => {
      if (e.target.files && e.target.files.length > 0) {
        const valid = validateFiles(e.target.files);
        if (valid.length > 0) {
          setSelectedFiles((prev) => [...prev, ...valid]);
        }
      }
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    },
    [validateFiles]
  );

  const handleClickZone = useCallback(() => {
    fileInputRef.current?.click();
  }, []);

  const handleRemoveFile = useCallback((index: number) => {
    setSelectedFiles((prev) => prev.filter((_, i) => i !== index));
  }, []);

  const handleUpload = useCallback(async () => {
    if (!user?.workspace_id || selectedFiles.length === 0) return;

    setUploading(true);
    let successCount = 0;
    let errorCount = 0;

    for (let i = 0; i < selectedFiles.length; i++) {
      const file = selectedFiles[i];
      setUploadProgress(`Uploading ${i + 1} of ${selectedFiles.length}: ${file.name}`);

      try {
        await uploadDocument(user.workspace_id, file);
        successCount++;
      } catch (error) {
        errorCount++;
        addToast(
          'error',
          `Failed to upload ${file.name}: ${error instanceof Error ? error.message : 'Unknown error'}`
        );
      }
    }

    setUploading(false);
    setUploadProgress(null);
    setSelectedFiles([]);

    if (successCount > 0) {
      addToast(
        'success',
        `Successfully uploaded ${successCount} file${successCount > 1 ? 's' : ''}.`
      );
      onUploadComplete();
    }

    if (errorCount > 0 && successCount > 0) {
      addToast('warning', `${errorCount} file${errorCount > 1 ? 's' : ''} failed to upload.`);
    }
  }, [user, selectedFiles, addToast, onUploadComplete]);

  return (
    <div className="space-y-4">
      <div
        role="button"
        tabIndex={0}
        onClick={handleClickZone}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            handleClickZone();
          }
        }}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={cn(
          'flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed p-8 transition-colors duration-150',
          'focus:outline-none focus:ring-2 focus:ring-primary-500 focus:ring-offset-2',
          isDragOver
            ? 'border-primary-400 bg-primary-50'
            : 'border-gray-300 bg-gray-50 hover:border-primary-300 hover:bg-primary-50/50'
        )}
      >
        <svg
          className={cn(
            'mb-3 h-10 w-10',
            isDragOver ? 'text-primary-500' : 'text-gray-400'
          )}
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
            d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5m-13.5-9L12 3m0 0l4.5 4.5M12 3v13.5"
          />
        </svg>
        <p className="text-sm font-medium text-gray-700">
          Drag &amp; drop files here, or click to browse
        </p>
        <p className="mt-1 text-xs text-gray-500">
          Accepted: PDF, DOCX, TXT, MD, HTML
        </p>
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept={ACCEPT_STRING}
        multiple
        onChange={handleFileChange}
        className="hidden"
        aria-label="Select files to upload"
      />

      {selectedFiles.length > 0 && (
        <div className="space-y-2">
          <h4 className="text-sm font-medium text-gray-700">
            Selected files ({selectedFiles.length})
          </h4>
          <ul className="divide-y divide-gray-100 rounded-lg border border-gray-200 bg-white">
            {selectedFiles.map((file, index) => (
              <li
                key={`${file.name}-${file.size}-${index}`}
                className="flex items-center justify-between px-4 py-2.5"
              >
                <div className="flex items-center gap-3 overflow-hidden">
                  <svg
                    className="h-5 w-5 shrink-0 text-gray-400"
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
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-gray-800">{file.name}</p>
                    <p className="text-xs text-gray-500">{formatFileSize(file.size)}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleRemoveFile(index)}
                  disabled={uploading}
                  className="shrink-0 rounded p-1 text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-600 focus:outline-none focus:ring-2 focus:ring-primary-500 focus:ring-offset-1 disabled:cursor-not-allowed disabled:opacity-50"
                  aria-label={`Remove ${file.name}`}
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
                    <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </li>
            ))}
          </ul>

          {uploading && uploadProgress && (
            <div className="flex items-center gap-2 rounded-lg bg-primary-50 px-4 py-2.5" role="status" aria-live="polite">
              <svg
                className="h-4 w-4 animate-spin text-primary-600"
                xmlns="http://www.w3.org/2000/svg"
                fill="none"
                viewBox="0 0 24 24"
                aria-hidden="true"
              >
                <circle
                  className="opacity-25"
                  cx="12"
                  cy="12"
                  r="10"
                  stroke="currentColor"
                  strokeWidth="4"
                />
                <path
                  className="opacity-75"
                  fill="currentColor"
                  d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                />
              </svg>
              <span className="text-sm font-medium text-primary-700">{uploadProgress}</span>
            </div>
          )}

          <div className="flex justify-end">
            <Button
              variant="primary"
              onClick={handleUpload}
              loading={uploading}
              disabled={uploading || selectedFiles.length === 0}
            >
              Upload {selectedFiles.length > 1 ? `${selectedFiles.length} files` : 'file'}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
