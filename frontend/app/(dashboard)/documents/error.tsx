'use client';

import { useEffect } from 'react';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';

interface DocumentsErrorProps {
  error: Error & { digest?: string };
  reset: () => void;
}

export default function DocumentsError({ error, reset }: DocumentsErrorProps): JSX.Element {
  useEffect(() => {
    console.error('Documents error:', error);
  }, [error]);

  return (
    <div className="flex min-h-[50vh] items-center justify-center px-4">
      <div className="w-full max-w-md space-y-4">
        <Alert variant="error">
          <div className="space-y-1">
            <p className="font-medium">Something went wrong</p>
            <p className="text-sm opacity-80">
              {error.message || 'An unexpected error occurred while loading documents.'}
            </p>
          </div>
        </Alert>
        <div className="flex justify-center">
          <Button variant="primary" onClick={reset}>
            Try again
          </Button>
        </div>
      </div>
    </div>
  );
}
