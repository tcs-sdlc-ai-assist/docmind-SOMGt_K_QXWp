import type { Metadata } from 'next';
import { DocumentsContent } from './DocumentsContent';

export const metadata: Metadata = {
  title: 'Documents - DocMind',
};

export default function DocumentsPage(): JSX.Element {
  return <DocumentsContent />;
}
