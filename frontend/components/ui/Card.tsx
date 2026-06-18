'use client';

import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

interface CardProps {
  children: ReactNode;
  className?: string;
  header?: ReactNode;
  footer?: ReactNode;
  hoverable?: boolean;
}

export function Card({ children, className, header, footer, hoverable = false }: CardProps): JSX.Element {
  return (
    <div
      className={cn(
        'rounded-xl border border-gray-200 bg-white shadow-card transition-shadow duration-200',
        hoverable && 'hover:shadow-card-hover',
        className
      )}
    >
      {header && (
        <div className="border-b border-gray-200 px-6 py-4">
          {header}
        </div>
      )}
      <div className="px-6 py-4">{children}</div>
      {footer && (
        <div className="border-t border-gray-200 px-6 py-4">
          {footer}
        </div>
      )}
    </div>
  );
}
