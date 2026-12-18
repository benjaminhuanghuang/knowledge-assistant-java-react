import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  type Dispatch,
  type KeyboardEvent,
  type SetStateAction,
  type SubmitEvent,
} from "react";
import { ArrowUp, BookOpen, Sparkles } from "lucide-react";

import { Button } from "@/components/ui/button";
import { MessageItem } from "@/components/MessageItem";
import { sendStreamChat } from "@/lib/chatApi";
import {
  EMPTY_MESSAGES,
  type Conversation,
  type RequestError,
} from "@/types/chat";

export type StreamChatPageHandle = {
  resetComposer: () => void;
};

type StreamChatPageProps = {
  conversations: Conversation[];
  setConversations: Dispatch<SetStateAction<Conversation[]>>;
  activeConversationId: string | null;
  setActiveConversationId: Dispatch<SetStateAction<string | null>>;
  sendingConversationId: string | null;
  setSendingConversationId: Dispatch<SetStateAction<string | null>>;
  requestErrors: Record<string, RequestError>;
  setRequestErrors: Dispatch<SetStateAction<Record<string, RequestError>>>;
};

export const StreamChatPage = forwardRef<
  StreamChatPageHandle,
  StreamChatPageProps
>(
  function StreamChatPage(
    {
      conversations,
      setConversations,
      activeConversationId,
      setActiveConversationId,
      sendingConversationId,
      setSendingConversationId,
      requestErrors,
      setRequestErrors,
    },
    ref,
  ) {
    const [draft, setDraft] = useState("");
    const messageEndRef = useRef<HTMLDivElement>(null);
    const composerRef = useRef<HTMLTextAreaElement>(null);

    useImperativeHandle(ref, () => ({
      resetComposer() {
        setDraft("");
        composerRef.current?.focus();
      },
    }));

    const activeConversation = conversations.find(
      (conversation) => conversation.id === activeConversationId,
    );
    const messages = activeConversation?.messages ?? EMPTY_MESSAGES;
    const isSending = sendingConversationId !== null;
    const isActiveConversationSending =
      sendingConversationId !== null &&
      sendingConversationId === activeConversationId;

    useEffect(() => {
      messageEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }, [messages, isSending]);

    function updateConversation(
      conversationId: string,
      update: (conversation: Conversation) => Conversation,
    ) {
      setConversations((current) =>
        current.map((conversation) =>
          conversation.id === conversationId
            ? update(conversation)
            : conversation,
        ),
      );
    }

    async function sendMessage(
      content: string,
      existingConversationId?: string,
      addUserMessage = true,
    ) {
      const question = content.trim();
      if (!question || isSending) return;

      let conversationId = existingConversationId ?? activeConversationId;
      if (!conversationId) {
        const newConversationId = crypto.randomUUID();
        conversationId = newConversationId;
        setConversations((current) => [
          {
            id: newConversationId,
            title:
              question.length > 44 ? `${question.slice(0, 44)}…` : question,
            messages: [],
          },
          ...current,
        ]);
        setActiveConversationId(conversationId);
      }

      if (addUserMessage) {
        updateConversation(conversationId, (conversation) => ({
          ...conversation,
          messages: [
            ...conversation.messages,
            {
              id: crypto.randomUUID(),
              role: "user",
              content: question,
              sources: [],
            },
          ],
        }));
        setDraft("");
      }

      setRequestErrors((current) => {
        if (!current[conversationId]) return current;
        const next = { ...current };
        delete next[conversationId];
        return next;
      });
      setSendingConversationId(conversationId);

      try {
        const assistantMessageId = crypto.randomUUID();
        let started = false;

        await sendStreamChat(question, (chunk) => {
          if (!started) {
            started = true;
            updateConversation(conversationId, (conversation) => ({
              ...conversation,
              messages: [
                ...conversation.messages,
                {
                  id: assistantMessageId,
                  role: "assistant",
                  content: chunk,
                  sources: [],
                },
              ],
            }));
          } else {
            updateConversation(conversationId, (conversation) => ({
              ...conversation,
              messages: conversation.messages.map((message) =>
                message.id === assistantMessageId
                  ? { ...message, content: message.content + chunk }
                  : message,
              ),
            }));
          }
        });
      } catch (cause: unknown) {
        setRequestErrors((current) => ({
          ...current,
          [conversationId]: {
            conversationId,
            question,
            message:
              cause instanceof Error
                ? cause.message
                : "An unexpected error occurred. Please try again.",
          },
        }));
      } finally {
        setSendingConversationId(null);
      }
    }

    function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
      event.preventDefault();
      void sendMessage(draft);
    }

    function handleComposerKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
      if (
        event.key === "Enter" &&
        !event.shiftKey &&
        !event.nativeEvent.isComposing
      ) {
        event.preventDefault();
        event.currentTarget.form?.requestSubmit();
      }
    }

    const currentError = activeConversationId
      ? (requestErrors[activeConversationId] ?? null)
      : null;

    return (
      <main className="flex min-h-0 flex-1 flex-col">
        <section
          aria-label="Conversation"
          className="mx-auto flex w-full max-w-3xl flex-1 flex-col px-4 sm:px-7"
        >
          {messages.length === 0 ? (
            <div className="flex flex-1 flex-col justify-center py-10 sm:py-16">
              <div className="mx-auto w-full max-w-2xl">
                <div className="mb-6 flex size-12 items-center justify-center rounded-2xl border bg-card shadow-sm">
                  <Sparkles
                    aria-hidden="true"
                    className="size-5 text-primary"
                  />
                </div>
                <p className="mb-2 text-sm font-medium text-primary">
                  YOUR KNOWLEDGE ASSISTANT
                </p>
                <h1 className="max-w-xl text-3xl font-semibold tracking-tight sm:text-[2.6rem] sm:leading-[1.15]">
                  What would you like to understand?
                </h1>
                <p className="mt-4 max-w-xl text-sm leading-6 text-muted-foreground sm:text-base">
                  Ask a question and get a clear answer. Connect a knowledge
                  base to ask questions about your own documents.
                </p>

                <div
                  className="mt-7 flex items-start gap-3 rounded-xl border border-amber-200/80 bg-amber-50/70 p-3.5 text-sm dark:border-amber-900 dark:bg-amber-950/30"
                  role="status"
                >
                  <BookOpen
                    aria-hidden="true"
                    className="mt-0.5 size-4 shrink-0 text-amber-700 dark:text-amber-300"
                  />
                  <p className="leading-5 text-amber-900 dark:text-amber-100">
                    Document search is not connected yet. Each question is
                    sent as a standalone prompt and is not based on your
                    files or earlier messages.
                  </p>
                </div>

                <div className="mt-8">
                  <p className="mb-3 text-xs font-medium text-muted-foreground">
                    TRY ASKING
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {[
                      "Explain a complex topic simply",
                      "Help me structure a project plan",
                      "Summarize key points from my notes",
                    ].map((suggestion) => (
                      <button
                        className="rounded-full border bg-card px-3.5 py-2 text-left text-xs text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        key={suggestion}
                        onClick={() => {
                          setDraft(suggestion);
                          composerRef.current?.focus();
                        }}
                        type="button"
                      >
                        {suggestion}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div
              aria-live="polite"
              className="flex-1 space-y-8 overflow-y-auto py-8"
              role="log"
            >
              {messages.map((message) => (
                <MessageItem key={message.id} message={message} />
              ))}
              {isActiveConversationSending &&
                messages[messages.length - 1]?.role !== "assistant" && (
                  <div
                    className="flex items-center gap-3 text-sm text-muted-foreground"
                    role="status"
                  >
                    <span className="flex size-8 items-center justify-center rounded-xl border bg-card">
                      <Sparkles
                        aria-hidden="true"
                        className="size-4 animate-pulse"
                      />
                    </span>
                    Thinking…
                  </div>
                )}
              <div ref={messageEndRef} />
            </div>
          )}

          {currentError && (
            <div
              className="mb-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm"
              role="alert"
            >
              <p className="text-destructive">{currentError.message}</p>
              <Button
                disabled={isSending}
                onClick={() =>
                  void sendMessage(
                    currentError.question,
                    currentError.conversationId,
                    false,
                  )
                }
                size="sm"
                variant="outline"
              >
                Retry
              </Button>
            </div>
          )}

          {isSending && !isActiveConversationSending && (
            <p
              className="mb-3 text-center text-xs text-muted-foreground"
              role="status"
            >
              Another answer is still being generated. You can send a new
              question when it finishes.
            </p>
          )}

          <form
            className="mb-3 rounded-2xl border bg-card p-3 shadow-sm shadow-black/[0.03] focus-within:border-ring/60"
            onSubmit={handleSubmit}
          >
            <label className="sr-only" htmlFor="prompt">
              Ask the assistant a question
            </label>
            <textarea
              className="max-h-48 min-h-14 w-full resize-y bg-transparent px-2 py-1.5 text-sm leading-6 outline-none placeholder:text-muted-foreground focus-visible:ring-0"
              id="prompt"
              maxLength={4000}
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={handleComposerKeyDown}
              placeholder="Ask a question…"
              ref={composerRef}
              value={draft}
            />
            <div className="flex items-center justify-between gap-3 px-1 pt-2">
              <p className="text-[11px] leading-4 text-muted-foreground">
                Enter to send · Shift + Enter for a new line
              </p>
              <Button
                aria-label="Send message"
                disabled={!draft.trim() || isSending}
                size="icon"
                type="submit"
              >
                <ArrowUp aria-hidden="true" />
              </Button>
            </div>
          </form>
          <p className="pb-4 text-center text-[11px] text-muted-foreground">
            AI can make mistakes. Verify important information.
          </p>
        </section>
      </main>
    );
  },
);
