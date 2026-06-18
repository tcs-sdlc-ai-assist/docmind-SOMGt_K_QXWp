import type {
  AuthTokens,
  ConnectorState,
  ConnectorType,
  Conversation,
  ConversationListItem,
  Document,
  ErrorResponse,
  FeedbackValue,
  QueryRequest,
  UsageMetrics,
} from "./types";

const API_BASE =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

function getHeaders(): HeadersInit {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };

  if (typeof window !== "undefined") {
    const token = localStorage.getItem("access_token");
    if (token) {
      headers["Authorization"] = `Bearer ${token}`;
    }
  }

  return headers;
}

function getAuthHeaders(): HeadersInit {
  const headers: Record<string, string> = {};

  if (typeof window !== "undefined") {
    const token = localStorage.getItem("access_token");
    if (token) {
      headers["Authorization"] = `Bearer ${token}`;
    }
  }

  return headers;
}

async function handleResponse<T>(res: Response): Promise<T> {
  if (!res.ok) {
    let errorBody: ErrorResponse | null = null;
    try {
      errorBody = (await res.json()) as ErrorResponse;
    } catch {
      // response body is not JSON
    }

    const message = errorBody
      ? `${errorBody.error}: ${errorBody.detail}`
      : `Request failed with status ${res.status}`;

    throw new Error(message);
  }

  return (await res.json()) as T;
}

export async function login(
  email: string,
  password: string
): Promise<AuthTokens> {
  try {
    const res = await fetch(`${API_BASE}/api/v1/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });

    return await handleResponse<AuthTokens>(res);
  } catch (error) {
    throw error instanceof Error
      ? error
      : new Error("Login failed");
  }
}

export async function uploadDocument(
  workspaceId: string,
  file: File
): Promise<Document> {
  try {
    const formData = new FormData();
    formData.append("file", file);

    const res = await fetch(
      `${API_BASE}/api/v1/workspaces/${workspaceId}/documents`,
      {
        method: "POST",
        headers: getAuthHeaders(),
        body: formData,
      }
    );

    return await handleResponse<Document>(res);
  } catch (error) {
    throw error instanceof Error
      ? error
      : new Error("Document upload failed");
  }
}

export async function listDocuments(
  workspaceId: string
): Promise<Document[]> {
  try {
    const res = await fetch(
      `${API_BASE}/api/v1/workspaces/${workspaceId}/documents`,
      {
        method: "GET",
        headers: getHeaders(),
      }
    );

    return await handleResponse<Document[]>(res);
  } catch (error) {
    throw error instanceof Error
      ? error
      : new Error("Failed to list documents");
  }
}

export async function deleteDocument(
  documentId: string
): Promise<void> {
  try {
    const res = await fetch(
      `${API_BASE}/api/v1/documents/${documentId}`,
      {
        method: "DELETE",
        headers: getHeaders(),
      }
    );

    if (!res.ok) {
      let errorBody: ErrorResponse | null = null;
      try {
        errorBody = (await res.json()) as ErrorResponse;
      } catch {
        // response body is not JSON
      }

      const message = errorBody
        ? `${errorBody.error}: ${errorBody.detail}`
        : `Delete failed with status ${res.status}`;

      throw new Error(message);
    }
  } catch (error) {
    throw error instanceof Error
      ? error
      : new Error("Failed to delete document");
  }
}

export async function reindexDocument(
  documentId: string
): Promise<void> {
  try {
    const res = await fetch(
      `${API_BASE}/api/v1/documents/${documentId}/reindex`,
      {
        method: "POST",
        headers: getHeaders(),
      }
    );

    if (!res.ok) {
      let errorBody: ErrorResponse | null = null;
      try {
        errorBody = (await res.json()) as ErrorResponse;
      } catch {
        // response body is not JSON
      }

      const message = errorBody
        ? `${errorBody.error}: ${errorBody.detail}`
        : `Reindex failed with status ${res.status}`;

      throw new Error(message);
    }
  } catch (error) {
    throw error instanceof Error
      ? error
      : new Error("Failed to reindex document");
  }
}

export async function querySSE(request: QueryRequest): Promise<Response> {
  try {
    const res = await fetch(`${API_BASE}/api/v1/query`, {
      method: "POST",
      headers: {
        ...getHeaders(),
        Accept: "text/event-stream",
      },
      body: JSON.stringify(request),
    });

    if (!res.ok) {
      let errorBody: ErrorResponse | null = null;
      try {
        errorBody = (await res.json()) as ErrorResponse;
      } catch {
        // response body is not JSON
      }

      const message = errorBody
        ? `${errorBody.error}: ${errorBody.detail}`
        : `Query failed with status ${res.status}`;

      throw new Error(message);
    }

    return res;
  } catch (error) {
    throw error instanceof Error
      ? error
      : new Error("Query request failed");
  }
}

export async function getConversation(
  conversationId: string
): Promise<Conversation> {
  try {
    const res = await fetch(
      `${API_BASE}/api/v1/conversations/${conversationId}`,
      {
        method: "GET",
        headers: getHeaders(),
      }
    );

    return await handleResponse<Conversation>(res);
  } catch (error) {
    throw error instanceof Error
      ? error
      : new Error("Failed to get conversation");
  }
}

export async function listConversations(
  workspaceId: string
): Promise<ConversationListItem[]> {
  try {
    const res = await fetch(
      `${API_BASE}/api/v1/workspaces/${workspaceId}/conversations`,
      {
        method: "GET",
        headers: getHeaders(),
      }
    );

    return await handleResponse<ConversationListItem[]>(res);
  } catch (error) {
    throw error instanceof Error
      ? error
      : new Error("Failed to list conversations");
  }
}

export async function submitFeedback(
  messageId: string,
  feedback: FeedbackValue
): Promise<void> {
  try {
    const res = await fetch(
      `${API_BASE}/api/v1/messages/${messageId}/feedback`,
      {
        method: "POST",
        headers: getHeaders(),
        body: JSON.stringify({ feedback }),
      }
    );

    if (!res.ok) {
      let errorBody: ErrorResponse | null = null;
      try {
        errorBody = (await res.json()) as ErrorResponse;
      } catch {
        // response body is not JSON
      }

      const message = errorBody
        ? `${errorBody.error}: ${errorBody.detail}`
        : `Feedback submission failed with status ${res.status}`;

      throw new Error(message);
    }
  } catch (error) {
    throw error instanceof Error
      ? error
      : new Error("Failed to submit feedback");
  }
}

export async function getSourceUrl(
  documentId: string
): Promise<{ signed_url: string }> {
  try {
    const res = await fetch(
      `${API_BASE}/api/v1/documents/${documentId}/source-url`,
      {
        method: "GET",
        headers: getHeaders(),
      }
    );

    return await handleResponse<{ signed_url: string }>(res);
  } catch (error) {
    throw error instanceof Error
      ? error
      : new Error("Failed to get source URL");
  }
}

export async function syncConnector(
  provider: ConnectorType,
  workspaceId: string,
  oauthToken: string
): Promise<void> {
  try {
    const res = await fetch(
      `${API_BASE}/api/v1/workspaces/${workspaceId}/connectors/${provider}/sync`,
      {
        method: "POST",
        headers: getHeaders(),
        body: JSON.stringify({ oauth_token: oauthToken }),
      }
    );

    if (!res.ok) {
      let errorBody: ErrorResponse | null = null;
      try {
        errorBody = (await res.json()) as ErrorResponse;
      } catch {
        // response body is not JSON
      }

      const message = errorBody
        ? `${errorBody.error}: ${errorBody.detail}`
        : `Connector sync failed with status ${res.status}`;

      throw new Error(message);
    }
  } catch (error) {
    throw error instanceof Error
      ? error
      : new Error("Failed to sync connector");
  }
}

export async function listConnectors(
  workspaceId: string
): Promise<ConnectorState[]> {
  try {
    const res = await fetch(
      `${API_BASE}/api/v1/workspaces/${workspaceId}/connectors`,
      {
        method: "GET",
        headers: getHeaders(),
      }
    );

    return await handleResponse<ConnectorState[]>(res);
  } catch (error) {
    throw error instanceof Error
      ? error
      : new Error("Failed to list connectors");
  }
}

export async function getUsage(
  workspaceId: string
): Promise<UsageMetrics> {
  try {
    const res = await fetch(
      `${API_BASE}/api/v1/workspaces/${workspaceId}/usage`,
      {
        method: "GET",
        headers: getHeaders(),
      }
    );

    return await handleResponse<UsageMetrics>(res);
  } catch (error) {
    throw error instanceof Error
      ? error
      : new Error("Failed to get usage metrics");
  }
}
