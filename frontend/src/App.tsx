import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type SubmitEvent,
} from "react";
import { ArrowUp, BookOpen, Menu, Sparkles, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { KnowledgeBasePage } from "@/components/KnowledgeBasePage";
import { MessageItem } from "@/components/MessageItem";
import { SidebarContent } from "@/components/SidebarContent";
import { useApiHealth } from "@/hooks/useApiHealth";
import { API_BASE_URL } from "@/lib/api";
import {
  EMPTY_MESSAGES,
  getRequestError,
  isApiResponse,
  type Conversation,
  type RequestError,
} from "@/types/chat";

function App() {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeConversationId, setActiveConversationId] = useState<
    string | null
  >(null);
  const [activeView, setActiveView] = useState<"chat" | "knowledge">("chat");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const [sendingConversationId, setSendingConversationId] = useState<
    string | null
  >(null);
  const apiOnline = useApiHealth();
  const [requestErrors, setRequestErrors] = useState<
    Record<string, RequestError>
  >({});
  const mobileDialogRef = useRef<HTMLDialogElement>(null);
  const mobileMenuButtonRef = useRef<HTMLButtonElement>(null);
  const messageEndRef = useRef<HTMLDivElement>(null);
  const composerRef = useRef<HTMLTextAreaElement>(null);

  const activeConversation = conversations.find(
    (conversation) => conversation.id === activeConversationId,
  );
  const messages = activeConversation?.messages ?? EMPTY_MESSAGES;
  const isSending = sendingConversationId !== null;
  const isActiveConversationSending =
    sendingConversationId !== null &&
    sendingConversationId === activeConversationId;

  useEffect(() => {
    const dialog = mobileDialogRef.current;
    if (mobileMenuOpen && dialog && !dialog.open) dialog.showModal();
  }, [mobileMenuOpen]);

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

  function startNewChat() {
    setActiveConversationId(null);
    setActiveView("chat");
    setDraft("");
    setMobileMenuOpen(false);
    composerRef.current?.focus();
  }

  function openKnowledgeBase() {
    setActiveView("knowledge");
    setMobileMenuOpen(false);
  }

  function selectConversation(conversationId: string) {
    setActiveConversationId(conversationId);
    setActiveView("chat");
    setMobileMenuOpen(false);
  }

  function closeMobileMenu() {
    setMobileMenuOpen(false);
    requestAnimationFrame(() => mobileMenuButtonRef.current?.focus());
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
          title: question.length > 44 ? `${question.slice(0, 44)}…` : question,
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

    setActiveView("chat");
    setRequestErrors((current) => {
      if (!current[conversationId]) return current;
      const next = { ...current };
      delete next[conversationId];
      return next;
    });
    setSendingConversationId(conversationId);

    try {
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

      updateConversation(conversationId, (conversation) => ({
        ...conversation,
        messages: [
          ...conversation.messages,
          {
            id: crypto.randomUUID(),
            role: "assistant",
            content: body.message,
            sources: body.sources ?? [],
          },
        ],
      }));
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
  const sidebarProps = {
    activeView,
    conversations,
    activeConversationId,
    onNewChat: startNewChat,
    onOpenKnowledgeBase: openKnowledgeBase,
    onSelectConversation: selectConversation,
  };

  return (
    <div className="flex min-h-svh bg-background text-foreground">
      <aside
        aria-label="Main navigation"
        className="hidden w-[264px] shrink-0 border-r bg-card md:block"
      >
        <SidebarContent {...sidebarProps} />
      </aside>

      {mobileMenuOpen && (
        <dialog
          aria-label="Main navigation"
          className="fixed inset-0 m-0 h-dvh w-screen max-w-none border-0 bg-transparent p-0 backdrop:bg-black/40 md:hidden"
          onCancel={closeMobileMenu}
          onClose={closeMobileMenu}
          onClick={(event) => {
            if (event.target === event.currentTarget) closeMobileMenu();
          }}
          onKeyDown={(event) => {
            if (event.key === "Escape") {
              event.preventDefault();
              closeMobileMenu();
            }
          }}
          ref={mobileDialogRef}
        >
          <aside className="h-full w-[min(84vw,300px)] bg-card shadow-2xl">
            <div className="flex h-14 items-center justify-between border-b px-4">
              <span className="text-sm font-semibold">Menu</span>
              <Button
                aria-label="Close navigation"
                onClick={closeMobileMenu}
                size="icon"
                variant="ghost"
              >
                <X aria-hidden="true" />
              </Button>
            </div>
            <SidebarContent {...sidebarProps} />
          </aside>
        </dialog>
      )}

      <div className="flex min-h-svh min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-10 flex h-16 shrink-0 items-center justify-between border-b bg-background/90 px-4 backdrop-blur sm:px-7">
          <div className="flex min-w-0 items-center gap-3">
            <Button
              aria-label="Open navigation"
              className="md:hidden"
              onClick={() => setMobileMenuOpen(true)}
              ref={mobileMenuButtonRef}
              size="icon"
              variant="ghost"
            >
              <Menu aria-hidden="true" />
            </Button>
            <div className="min-w-0">
              <p className="truncate text-sm font-medium">
                {activeView === "knowledge"
                  ? "Knowledge base"
                  : (activeConversation?.title ?? "New chat")}
              </p>
              <p className="hidden text-xs text-muted-foreground sm:block">
                {activeView === "knowledge"
                  ? "Manage your reference documents"
                  : "Current session"}
              </p>
            </div>
          </div>
          <div
            aria-live="polite"
            className="flex shrink-0 items-center gap-2 rounded-full border bg-card px-2.5 py-1.5 text-xs text-muted-foreground"
            role="status"
          >
            <span
              aria-hidden="true"
              className={`size-1.5 rounded-full ${
                apiOnline === true
                  ? "bg-emerald-500"
                  : apiOnline === false
                    ? "bg-destructive"
                    : "animate-pulse bg-amber-500"
              }`}
            />
            <span className="hidden sm:inline">
              {apiOnline === null
                ? "Connecting"
                : apiOnline
                  ? "API connected"
                  : "API unavailable"}
            </span>
          </div>
        </header>

        {activeView === "knowledge" ? (
          <KnowledgeBasePage />
        ) : (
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
                  {isActiveConversationSending && (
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
        )}
      </div>
    </div>
  );
}

export default App;
