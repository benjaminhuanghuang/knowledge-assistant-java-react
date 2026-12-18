import { API_BASE_URL } from "@/lib/api";
import { getRequestError, isApiResponse, type Source } from "@/types/chat";

export type ChatResult = {
  content: string;
  sources: Source[];
};

/**
 * Non-streaming request against POST /api/chat.
 * Not currently wired into the UI (the app uses sendStreamChat), kept for
 * cases where a single-shot response is preferable to streaming.
 */
export async function sendChat(question: string): Promise<ChatResult> {
  const response = await fetch(`${API_BASE_URL}/api/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ message: question }),
  });

  if (!response.ok) throw new Error(getRequestError(response.status));

  const body: unknown = await response.json();
  if (!isApiResponse(body)) {
    throw new Error("The server returned an invalid response.");
  }

  return { content: body.message, sources: body.sources ?? [] };
}

/**
 * Streaming request against POST /api/stream, which responds as
 * text/event-stream (SSE). Invokes onChunk as each event's data arrives so
 * the caller can render the answer incrementally.
 */
export async function sendStreamChat(
  question: string,
  onChunk: (chunk: string) => void,
): Promise<void> {
  const response = await fetch(`${API_BASE_URL}/api/stream`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ message: question }),
  });

  if (!response.ok) throw new Error(getRequestError(response.status));
  if (!response.body) {
    throw new Error("The server returned an empty response.");
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let received = false;

  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true }).replace(/\r\n/g, "\n");

    let eventEnd: number;
    while ((eventEnd = buffer.indexOf("\n\n")) !== -1) {
      const rawEvent = buffer.slice(0, eventEnd);
      buffer = buffer.slice(eventEnd + 2);

      const data = rawEvent
        .split("\n")
        .filter((line) => line.startsWith("data:"))
        .map((line) => line.slice(5).replace(/^ /, ""))
        .join("\n");

      if (data) {
        received = true;
        onChunk(data);
      }
    }
  }

  if (!received) {
    throw new Error("The assistant returned an empty response.");
  }
}
