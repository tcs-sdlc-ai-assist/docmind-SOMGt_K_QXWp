import type { Metadata } from 'next';
import { ConnectorList } from '@/components/connectors/ConnectorList';

export const metadata: Metadata = {
  title: 'Connectors - DocMind',
};

export default function ConnectorsPage(): JSX.Element {
  return <ConnectorList />;
}
