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
 * Streaming request against POST /api/stream. Invokes onChunk as each text
 * chunk arrives so the caller can render the answer incrementally.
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
  let received = false;

  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;

    const chunk = decoder.decode(value, { stream: true });
    if (!chunk) continue;

    received = true;
    onChunk(chunk);
  }

  if (!received) {
    throw new Error("The assistant returned an empty response.");
  }
}
