import type { Metadata } from 'next';
import { ConversationHistory } from '@/components/conversations/ConversationHistory';

export const metadata: Metadata = {
  title: 'Conversations - DocMind',
};

export default function ConversationsPage(): JSX.Element {
  return <ConversationHistory />;
}
