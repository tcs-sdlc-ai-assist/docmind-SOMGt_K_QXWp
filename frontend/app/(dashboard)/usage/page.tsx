import type { Metadata } from 'next';
import { UsageDashboard } from '@/components/usage/UsageDashboard';

export const metadata: Metadata = {
  title: 'Usage - DocMind',
};

export default function UsagePage(): JSX.Element {
  return <UsageDashboard />;
}
