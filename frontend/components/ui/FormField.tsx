'use client';

import type { ChangeEvent } from 'react';
import { cn } from '@/lib/utils';

interface FormFieldProps {
  label: string;
  name: string;
  type?: string;
  value: string;
  onChange: (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => void;
  error?: string;
  required?: boolean;
  placeholder?: string;
  textarea?: boolean;
  className?: string;
}

export function FormField({
  label,
  name,
  type = 'text',
  value,
  onChange,
  error,
  required = false,
  placeholder,
  textarea = false,
  className,
}: FormFieldProps): JSX.Element {
  const inputId = `field-${name}`;
  const errorId = `${inputId}-error`;

  const sharedProps = {
    id: inputId,
    name,
    value,
    onChange,
    placeholder,
    'aria-required': required || undefined,
    'aria-invalid': error ? (true as const) : undefined,
    'aria-describedby': error ? errorId : undefined,
    className: cn(
      'block w-full rounded-md border px-3 py-2 text-sm text-gray-900 placeholder-gray-400 transition-colors',
      'focus:outline-none focus:ring-2 focus:ring-offset-0',
      error
        ? 'border-error-500 focus:border-error-500 focus:ring-error-500/20'
        : 'border-gray-300 focus:border-primary-500 focus:ring-primary-500/20'
    ),
  };

  return (
    <div className={cn('space-y-1.5', className)}>
      <label htmlFor={inputId} className="block text-sm font-medium text-gray-700">
        {label}
        {required && <span className="ml-0.5 text-error-500">*</span>}
      </label>
      {textarea ? (
        <textarea rows={4} {...sharedProps} />
      ) : (
        <input type={type} {...sharedProps} />
      )}
      {error && (
        <p id={errorId} role="alert" className="text-sm text-error-500">
          {error}
        </p>
      )}
    </div>
  );
}
