'use client';

import { useEffect } from 'react';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';

interface ChatErrorProps {
  error: Error & { digest?: string };
  reset: () => void;
}

export default function ChatError({ error, reset }: ChatErrorProps): JSX.Element {
  useEffect(() => {
    console.error('Chat error:', error);
  }, [error]);

  return (
    <div className="flex min-h-[50vh] items-center justify-center px-4">
      <div className="w-full max-w-md space-y-4">
        <Alert variant="error">
          <div className="space-y-1">
            <p className="font-medium">Something went wrong</p>
            <p className="text-sm opacity-80">
              {error.message || 'An unexpected error occurred while loading the chat.'}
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
