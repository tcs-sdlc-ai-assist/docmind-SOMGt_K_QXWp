import type { Metadata } from 'next';
import { ChatInterface } from '@/components/chat/ChatInterface';

export const metadata: Metadata = {
  title: 'Chat - DocMind',
};

export default function ChatPage(): JSX.Element {
  return <ChatInterface />;
}
