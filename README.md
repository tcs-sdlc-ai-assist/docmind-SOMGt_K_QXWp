# DocMind

AI-powered document Q&A platform with Retrieval-Augmented Generation (RAG). Upload documents, ask natural-language questions, and receive trustworthy answers with inline citations to the original sources.

## Features

- **Document Upload & Ingestion** — Upload PDF, DOCX, TXT, MD, and HTML files for automatic chunking, embedding, and vector indexing.
- **Conversational Q&A** — Ask questions and receive streamed, token-by-token answers powered by LLMs.
- **Inline Citations** — Every answer includes clickable citations linking to the exact source chunk or page.
- **Workspace Isolation** — Strict per-workspace tenant isolation ensures documents and queries never leak across workspaces.
- **Conversation History** — Context-aware follow-up questions within a session, with full conversation history.
- **Source Management** — List, re-index, delete, and monitor the status of uploaded documents.
- **Feedback** — Thumbs up/down on answers for quality tracking.
- **External Connectors** — Sync documents from Google Drive and Notion via OAuth 2.0.
- **Usage & Cost Dashboard** — Workspace-level analytics for query count, token consumption, and cost estimates.

## Tech Stack

| Layer          | Technology                          |
| -------------- | ----------------------------------- |
| Frontend       | Next.js 14 (App Router)             |
| Backend        | FastAPI (Python)                     |
| Database       | MongoDB Atlas + Atlas Vector Search  |
| Styling        | Tailwind CSS                         |
| LLM/Embeddings | OpenAI API (GPT-4/3.5, Ada v2)      |
| Auth           | JWT (with workspace claims)          |

## Prerequisites

- Python 3.12+
- Node.js 20+
- MongoDB Atlas cluster (with Atlas Vector Search enabled)
- OpenAI API key
- AWS S3 bucket (for document storage)

## Getting Started

### Backend

```bash
cd backend
pip install -r requirements.txt
cp .env.example .env
# Edit .env with your MongoDB URI, OpenAI API key, JWT secret, and S3 credentials
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

### Frontend

```bash
cd frontend
npm install
cp .env.local.example .env.local
# Edit .env.local with your API URL (e.g. NEXT_PUBLIC_API_URL=http://localhost:8000)
npm run dev
```

The frontend runs at [http://localhost:3000](http://localhost:3000) and the backend API at [http://localhost:8000](http://localhost:8000).

### Docker (Recommended)

Start all services with Docker Compose:

```bash
docker-compose up --build
```

This starts the frontend (port 3000), backend (port 8000), and MongoDB (port 27017).

## API Documentation

All API endpoints are prefixed with `/api/v1/` and require JWT authentication.

### Health

| Method | Endpoint       | Description          |
| ------ | -------------- | -------------------- |
| GET    | `/api/health`  | Health check (200 OK)|

### Documents

| Method | Endpoint                            | Description                              |
| ------ | ----------------------------------- | ---------------------------------------- |
| POST   | `/api/v1/documents`                 | Upload a document (multipart/form-data)  |
| GET    | `/api/v1/documents`                 | List documents with ingestion status     |
| DELETE | `/api/v1/documents/{id}`            | Delete a document and all associated data|
| POST   | `/api/v1/documents/{id}/reindex`    | Trigger re-indexing of a document        |
| GET    | `/api/v1/documents/{id}/source`     | Get a signed URL for source viewing      |

### Q&A

| Method | Endpoint                | Description                                  |
| ------ | ----------------------- | -------------------------------------------- |
| POST   | `/api/v1/query`         | Submit a question; answer streamed via SSE   |

### Conversations

| Method | Endpoint                        | Description                    |
| ------ | ------------------------------- | ------------------------------ |
| GET    | `/api/v1/conversations/{id}`    | Retrieve conversation history  |

### Feedback

| Method | Endpoint                            | Description                        |
| ------ | ----------------------------------- | ---------------------------------- |
| POST   | `/api/v1/messages/{id}/feedback`    | Submit feedback (thumbs up/down)   |

### Connectors

| Method | Endpoint                                      | Description                        |
| ------ | --------------------------------------------- | ---------------------------------- |
| POST   | `/api/v1/connectors/{provider}/authorize`     | Initiate OAuth 2.0 flow            |
| GET    | `/api/v1/connectors/{provider}/callback`      | OAuth 2.0 callback                 |
| POST   | `/api/v1/connectors/{provider}/sync`          | Trigger document sync              |

### Analytics

| Method | Endpoint                  | Description                                      |
| ------ | ------------------------- | ------------------------------------------------ |
| GET    | `/api/v1/analytics/usage` | Usage metrics (queries, tokens, costs) per workspace |

## Project Structure

```
docmind/
├── backend/                # FastAPI backend
│   ├── app/
│   │   ├── main.py         # Application entry point
│   │   ├── routers/        # API route handlers
│   │   ├── models/         # MongoDB document models
│   │   ├── schemas/        # Pydantic request/response schemas
│   │   ├── services/       # Business logic
│   │   └── core/           # Config, security, dependencies
│   ├── requirements.txt
│   ├── Dockerfile
│   └── .env.example
├── frontend/               # Next.js 14 frontend
│   ├── src/
│   │   ├── app/            # App Router pages and layouts
│   │   ├── components/     # React components
│   │   ├── lib/            # API client, utilities
│   │   └── types/          # TypeScript type definitions
│   ├── package.json
│   ├── Dockerfile
│   └── .env.local.example
├── docker-compose.yml
├── .gitignore
└── README.md
```

## Environment Variables

### Backend (`backend/.env.example`)

| Variable              | Description                              |
| --------------------- | ---------------------------------------- |
| `MONGODB_URI`         | MongoDB Atlas connection string          |
| `OPENAI_API_KEY`      | OpenAI API key for LLM and embeddings    |
| `JWT_SECRET`          | Secret key for JWT token signing         |
| `JWT_ALGORITHM`       | JWT algorithm (default: HS256)           |
| `S3_BUCKET_NAME`      | AWS S3 bucket for document storage       |
| `S3_ACCESS_KEY`       | AWS S3 access key                        |
| `S3_SECRET_KEY`       | AWS S3 secret key                        |
| `S3_REGION`           | AWS S3 region                            |
| `ALLOWED_ORIGINS`     | Comma-separated CORS allowed origins     |

### Frontend (`frontend/.env.local.example`)

| Variable               | Description                             |
| ---------------------- | --------------------------------------- |
| `NEXT_PUBLIC_API_URL`  | Backend API base URL                    |

## License

This project is **private and proprietary**. All rights reserved. Unauthorized copying, distribution, or modification is strictly prohibited.
