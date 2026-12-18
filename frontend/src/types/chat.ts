export type Source = {
  documentId: string;
  displayName: string;
  page?: number;
  excerpt?: string;
};

export type Message = {
  id: string;
  role: "user" | "assistant";
  content: string;
  sources: Source[];
};

export type Conversation = {
  id: string;
  title: string;
  messages: Message[];
};

export type ApiResponse = {
  message: string;
  sources?: Source[];
};

export type RequestError = {
  conversationId: string;
  question: string;
  message: string;
};

export const EMPTY_MESSAGES: Message[] = [];

export function isSource(value: unknown): value is Source {
  return (
    typeof value === "object" &&
    value !== null &&
    "documentId" in value &&
    typeof value.documentId === "string" &&
    "displayName" in value &&
    typeof value.displayName === "string" &&
    (!("page" in value) ||
      typeof value.page === "number" ||
      value.page === undefined) &&
    (!("excerpt" in value) ||
      typeof value.excerpt === "string" ||
      value.excerpt === undefined)
  );
}

export function isApiResponse(value: unknown): value is ApiResponse {
  return (
    typeof value === "object" &&
    value !== null &&
    "message" in value &&
    typeof value.message === "string" &&
    (!("sources" in value) ||
      value.sources === undefined ||
      (Array.isArray(value.sources) && value.sources.every(isSource)))
  );
}

export function getRequestError(status: number) {
  if (status === 404)
    return "The chat API is not available. Check that the backend is running.";
  if (status >= 500) {
    return "The assistant could not complete this request. Check the backend and AI provider configuration.";
  }
  return `The assistant request failed (${status}). Please try again.`;
}
