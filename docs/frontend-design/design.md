# Knowledge Assistant Frontend Design

> **Status:** Proposed for review

## 1. Executive summary

The current frontend is a simple chat page. It does not let users manage knowledge sources or connect answers to their sources. This design proposes a document-based knowledge assistant: users add or select documents, ask questions, and receive answers with verifiable sources. The main cost is that a complete experience requires backend APIs for conversations, documents, and retrieval. Until those APIs exist, the frontend must clearly mark unavailable features instead of showing fake data.

## 2. Context and scope

The current React page calls `POST /api/chat`, sending one message and receiving a text response. It has no conversation ID, document sources, citations, or knowledge-base management.

This design defines desktop and mobile information architecture, chat and document interactions, loading and error states, and the APIs required between the frontend and backend. The target users are knowledge workers using the product alone or in a small team. Login, team permissions, billing, administration, and brand assets are out of scope.

## 3. System context

```text
User
  │
  ▼
React frontend ── REST API ── Spring Boot / Spring AI
  │                              │
  ├─ Chat and knowledge UI        ├─ Conversations and messages
  ├─ Local interaction state      ├─ Document storage and indexing
  └─ Citation display             └─ Retrieval, generation, and citations
```

The frontend owns input, presentation, and interaction state. The backend owns identity boundaries (when enabled), document persistence, retrieval, model calls, and source accuracy. The browser does not connect directly to an AI provider or hold model credentials.

## 4. Proposed design

### How it works

Users land on an empty state for a new conversation. The left navigation contains “New chat,” “Knowledge base,” and recent conversations. Users add documents in the knowledge base, then select a knowledge base or source scope in chat before asking a question. Answers use readable Markdown, with clickable source cards shown below the relevant answer. Selecting a source opens its filename, page number, or excerpt. The UI never infers citations when the backend has not returned them.

After a user sends a message, it appears immediately in the timeline and the assistant area shows a pending state. On success, the answer and its citations appear. On failure, the user's question remains visible with a clear error and retry action. The current conversation is saved on the server before switching to another conversation.

### Components and responsibilities

- **Application shell:** Owns the left navigation, narrow-screen navigation drawer, and main content area. It does not fetch conversation or document data.
- **Conversation page:** Owns the conversation title, knowledge-scope selector, message list, and bottom-anchored input. It displays only messages and sources returned by the API.
- **Message item:** Distinguishes user and assistant content and supports Markdown, copying, and source lists. It does not parse or create citations.
- **Composer:** Enforces the input limit and supports sending, disabled, and pending states. It does not bypass backend validation.
- **Knowledge-base page:** Owns the document list, upload interaction, indexing status, and delete confirmation. The document API is authoritative; upload completion does not mean a document is searchable.
- **Source viewer:** Displays the file identifier, page number, and excerpt provided by the backend. It does not show an empty citation placeholder when no source data exists.

### Decisions

Use a workspace sidebar and a main conversation area instead of placing the document list inside the chat page. This structure supports multiple conversations and knowledge bases while keeping navigation clear on narrow screens. The tradeoff is greater horizontal space on desktop, so the main chat column should have a maximum width.

Use a light, neutral background, subtle borders, one accent color, and the existing Geist font. Dark mode can be enabled later by reusing the shadcn/ui variables. Avoid gradients, decorative charts, and large cards because the main tasks are reading long answers, selecting sources, and verifying citations.

On desktop, keep the sidebar visible and center the main content at about 760–840px wide. Below tablet width, change the sidebar to a drawer and adapt the composer to the bottom of the screen while respecting safe areas. On mobile, show source details in a drawer or dialog instead of a persistent source sidebar.

## 5. Invariants and requirements

### Invariants

- **INV-1:** Answers and citations must come from the backend response. The frontend must not invent citations.
- **INV-2:** On request failure, retain the user's draft or submitted question and show the reason for failure and a recovery action.
- **INV-3:** The server is authoritative for upload, indexing, and deletion state. The browser must not show success based only on local state.
- **INV-4:** On narrow screens, chat input, navigation, and source details must be usable with keyboard and touch.
- **INV-5:** API keys, raw document contents, and full conversations must not be written to browser logs or URLs.

### Requirements

- The initial screen explains that answers are based on selected sources and offers one to three example questions.
- The conversation page shows the current knowledge scope. If no knowledge base exists, it guides the user to add documents and clearly explains what is currently available.
- Assistant answers support common Markdown elements such as headings, lists, code blocks, and links.
- Upload status distinguishes at least uploading, processing, searchable, and failed.
- Color is not the only way to convey state. Errors and pending states use accessible text and semantic status markers.

## 6. Interfaces and data

The current `POST /api/chat` accepts `{ "message": "..." }` and returns `{ "message": "..." }`. This interface cannot support persistent multi-turn conversations, knowledge-scope selection, or source display, so it is not the final contract for the complete knowledge assistant UI.

The backend should provide the following contracts. Exact URLs can be agreed before implementation:

- **Send a message:** Accept `conversationId` (optional for a new conversation), `message`, and `sourceIds`. Return a server-created `conversationId`, user and assistant message identifiers, assistant text, and zero or more source objects. Each source should include at least `documentId`, a display name, and optional page or excerpt data.
- **Conversations:** Create, list, read, and delete conversations belonging to the current user. The server persists messages so users can return to a conversation after refreshing.
- **Documents:** Upload, list, read indexing status, and delete documents. The suggested initial formats are PDF, DOCX, TXT, and Markdown, with a suggested 20 MiB per-file limit. Both client and server must validate file type and size.
- **Errors:** Use a consistent response structure and stable error codes for at least invalid input, file too large or unsupported, indexing failure, model unavailable, and unauthorized access.

The server creates stable conversation and document IDs. A filename is a display name, not a unique identifier; renaming a file must not change its document identity. Until caller identity is established, the API must not allow cross-user data access.

## 7. Failure behavior and lifecycle

On initial load, show a skeleton or a clear empty state. If the API is unreachable, offer a retry and preserve the current page state. If a conversation request times out or fails, keep the user's question, stop the pending state, and show a retry action. Do not automatically repeat model requests that may incur cost.

If an upload fails, show the reason and allow the user to select the file again. If indexing fails, retain the document entry and its failure status and provide an explicit retry. Confirm before deletion and remove the document only after server confirmation. Submitted messages and conversation IDs are owned by the server when the user leaves a conversation. Unsubmitted drafts remain in page memory by default.

Cancel outstanding read-only requests when their component unmounts. Do not silently resend an in-progress generation request when the user switches pages. On return, read the conversation state from the server.

## 8. Security, privacy, and operations

Treat browser input, uploaded files, and API responses as untrusted data. When rendering Markdown, disable raw HTML or sanitize it. Open links with a safe policy. Client-side file type and size checks are for user experience only; the server must validate again.

Documents and chat content may contain sensitive information. By default, do not write them to localStorage, analytics events, error reports, or URLs. Production deployments must use authentication and server-side authorization to isolate each user's conversations and documents. This repository does not currently have authentication, so this design does not authorize public deployment.

The suggested 20 MiB per-file limit is a user-experience limit, not a substitute for server-side storage, request-rate, and model-cost limits. Reject oversized files and explain the limit.

## 9. Acceptance criteria

- **AC-1:** A new user can find where to add documents and start asking questions from the empty state, without being led to believe that documents already exist.
- **AC-2:** After a message is sent, the user sees the question, assistant pending state, and successful answer. On failure, the question remains and a retry is available.
- **AC-3:** When the backend returns sources, the UI shows the correct source name and available page or excerpt. When no sources are returned, the UI does not show fabricated citations.
- **AC-4:** The document list shows upload and indexing states confirmed by the server, and makes failures visible.
- **AC-5:** On narrow screens, navigation opens and closes, and the composer and source viewer do not overflow the viewport.
- **AC-6:** Keyboard users can send messages, navigate, upload files, and open source details. Assistive technology can detect state changes.
- **AC-7:** The frontend production build and lint pass. Component tests cover the empty state, request failure, missing citations, and mobile navigation.

## 10. Test approach

- Use component tests with successful, citation-free, and failed API responses to verify **INV-1**, **INV-2**, **AC-1**, **AC-2**, **AC-3**, and **AC-4**.
- Use responsive browser tests at desktop and narrow-screen widths, including keyboard focus order, to verify **INV-4** and **AC-5**.
- Use automated accessibility checks and keyboard walkthroughs to verify **AC-6**.
- Check request and persistence behavior to verify **INV-3** and **INV-5**: do not show success before server confirmation, and do not write sensitive content to URLs, logs, or local storage.
- Run frontend lint and a production build in CI to verify **AC-7**.

## 11. Risks and tradeoffs

- The backend currently has no document indexing or conversation APIs, so the complete frontend cannot be delivered by changing the UI alone. Stabilize the API contract before connecting real documents and conversations.
- Citation presentation depends on the retrieval system returning stable document IDs, page numbers, and excerpts. Without these fields, the UI can only show a simplified source.
- The 20 MiB upload limit is a product default that may not suit large manuals. Confirm it against deployment proxy, storage, and parsing budgets.
- Not persisting unsubmitted drafts reduces sensitive-data retention, but drafts are lost if the page is refreshed.

## 12. Open questions

- Should the per-file limit be 20 MiB as recommended? This does not block layout or component design, but it does block upload implementation.
- Should the first release support team sharing and permissions? The recommendation is to start with a single-user or single-workspace experience. Team permissions change navigation, empty states, and API authorization, but do not block this design review. Decide before enabling public registration.

## 13. Out of scope

- Login, organization management, roles, and shared permissions.
- OCR, web crawling, vector database selection, and model selection.
- Streaming generation, voice, collaborative editing, and offline mode.
- Brand identity, marketing landing pages, and deployment infrastructure.
