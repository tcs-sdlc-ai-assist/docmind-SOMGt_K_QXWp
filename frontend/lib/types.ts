export type DocumentStatus =
  | "uploaded"
  | "ingesting"
  | "ready"
  | "error"
  | "deleted";

export type FeedbackValue = "up" | "down";

export type ConnectorType = "google-drive" | "notion";

export type SyncStatus = "idle" | "syncing" | "error";

export interface Document {
  id: string;
  workspace_id: string;
  name: string;
  status: DocumentStatus;
  file_url: string;
  created_at: string;
  updated_at: string;
}

export interface Chunk {
  id: string;
  document_id: string;
  workspace_id: string;
  page: number;
  passage: string;
}

export interface Citation {
  chunk_id: string;
  document_id: string;
  document_name: string;
  page: number;
  passage: string;
}

export interface Message {
  message_id: string;
  question: string;
  answer: string;
  citations: Citation[];
  feedback: FeedbackValue | null;
  created_at: string;
}

export interface Conversation {
  id: string;
  workspace_id: string;
  user_id: string;
  messages: Message[];
  created_at: string;
}

export interface ConversationListItem {
  id: string;
  first_question: string;
  message_count: number;
  created_at: string;
}

export interface ConnectorState {
  id: string;
  workspace_id: string;
  connector_type: ConnectorType;
  sync_status: SyncStatus;
  last_sync: string | null;
  error_message: string | null;
}

export interface UsageMetrics {
  workspace_id: string;
  period: string;
  query_count: number;
  token_count: number;
  estimated_cost_usd: number;
}

export interface QueryRequest {
  workspace_id: string;
  question: string;
  conversation_id?: string;
}

export interface ErrorResponse {
  error: string;
  detail: string;
}

export interface User {
  user_id: string;
  workspace_id: string;
  email: string;
}

export interface AuthTokens {
  access_token: string;
  token_type: string;
}
