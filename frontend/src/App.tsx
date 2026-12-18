import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from 'react'
import {
  ArrowUp,
  BookOpen,
  ChevronDown,
  CircleHelp,
  FileText,
  Menu,
  MessageSquareText,
  Plus,
  Search,
  Sparkles,
  Upload,
  X,
} from 'lucide-react'
import ReactMarkdown from 'react-markdown'

import { Button } from '@/components/ui/button'
import { API_BASE_URL } from '@/lib/api'

type Source = {
  documentId: string
  displayName: string
  page?: number
  excerpt?: string
}

type Message = {
  id: string
  role: 'user' | 'assistant'
  content: string
  sources: Source[]
}

type Conversation = {
  id: string
  title: string
  messages: Message[]
}

type ApiResponse = {
  message: string
  sources?: Source[]
}

type RequestError = {
  conversationId: string
  question: string
  message: string
}

const EMPTY_MESSAGES: Message[] = []

function isSource(value: unknown): value is Source {
  return (
    typeof value === 'object' &&
    value !== null &&
    'documentId' in value &&
    typeof value.documentId === 'string' &&
    'displayName' in value &&
    typeof value.displayName === 'string' &&
    (!('page' in value) ||
      typeof value.page === 'number' ||
      value.page === undefined) &&
    (!('excerpt' in value) ||
      typeof value.excerpt === 'string' ||
      value.excerpt === undefined)
  )
}

function isApiResponse(value: unknown): value is ApiResponse {
  return (
    typeof value === 'object' &&
    value !== null &&
    'message' in value &&
    typeof value.message === 'string' &&
    (!('sources' in value) ||
      value.sources === undefined ||
      (Array.isArray(value.sources) && value.sources.every(isSource)))
  )
}

function getRequestError(status: number) {
  if (status === 404) return 'The chat API is not available. Check that the backend is running.'
  if (status >= 500) {
    return 'The assistant could not complete this request. Check the backend and AI provider configuration.'
  }
  return `The assistant request failed (${status}). Please try again.`
}

function SidebarContent({
  activeView,
  conversations,
  activeConversationId,
  onNewChat,
  onOpenKnowledgeBase,
  onSelectConversation,
}: {
  activeView: 'chat' | 'knowledge'
  conversations: Conversation[]
  activeConversationId: string | null
  onNewChat: () => void
  onOpenKnowledgeBase: () => void
  onSelectConversation: (id: string) => void
}) {
  return (
    <div className="flex h-full flex-col px-4 py-5">
      <a
        className="mb-8 flex items-center gap-3 px-1 text-[15px] font-semibold tracking-tight text-foreground"
        href="/"
      >
        <span className="flex size-9 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm">
          <Sparkles aria-hidden="true" className="size-[18px]" />
        </span>
        Knowledge Assistant
      </a>

      <Button
        className="h-10 w-full justify-start gap-2.5 rounded-xl shadow-sm"
        onClick={onNewChat}
      >
        <Plus aria-hidden="true" className="size-4" />
        New chat
      </Button>

      <nav aria-label="Workspace" className="mt-5 space-y-1">
        <Button
          aria-current={activeView === 'knowledge' ? 'page' : undefined}
          className="h-10 w-full justify-start gap-3 rounded-xl px-3 text-muted-foreground"
          onClick={onOpenKnowledgeBase}
          variant={activeView === 'knowledge' ? 'secondary' : 'ghost'}
        >
          <BookOpen aria-hidden="true" className="size-4" />
          Knowledge base
        </Button>
      </nav>

      <div className="mb-2 mt-8 flex items-center justify-between px-2">
        <h2 className="text-xs font-medium text-muted-foreground">
          Recent chats
        </h2>
        {conversations.length > 0 && (
          <span className="text-[11px] text-muted-foreground">
            This session
          </span>
        )}
      </div>
      <nav aria-label="Recent chats" className="min-h-0 flex-1 space-y-1 overflow-y-auto">
        {conversations.length === 0 ? (
          <p className="px-2 py-2 text-xs leading-5 text-muted-foreground">
            Your chats will appear here while this page is open.
          </p>
        ) : (
          conversations.map((conversation) => (
            <Button
              aria-current={
                activeConversationId === conversation.id ? 'page' : undefined
              }
              className="h-auto min-h-9 w-full justify-start gap-2.5 overflow-hidden rounded-lg px-2.5 py-2 text-left text-xs font-normal text-muted-foreground"
              key={conversation.id}
              onClick={() => onSelectConversation(conversation.id)}
              title={conversation.title}
              variant={
                activeConversationId === conversation.id ? 'secondary' : 'ghost'
              }
            >
              <MessageSquareText
                aria-hidden="true"
                className="size-4 shrink-0"
              />
              <span className="truncate">{conversation.title}</span>
            </Button>
          ))
        )}
      </nav>

      <div className="mt-4 border-t pt-4">
        <div className="flex items-start gap-2.5 rounded-xl bg-muted/60 p-3">
          <CircleHelp
            aria-hidden="true"
            className="mt-0.5 size-4 shrink-0 text-muted-foreground"
          />
          <p className="text-xs leading-5 text-muted-foreground">
            Conversations are temporary and are not saved after you close or
            refresh this page.
          </p>
        </div>
      </div>
    </div>
  )
}

function App() {
  const [conversations, setConversations] = useState<Conversation[]>([])
  const [activeConversationId, setActiveConversationId] = useState<string | null>(
    null,
  )
  const [activeView, setActiveView] = useState<'chat' | 'knowledge'>('chat')
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [draft, setDraft] = useState('')
  const [sendingConversationId, setSendingConversationId] = useState<
    string | null
  >(null)
  const [apiOnline, setApiOnline] = useState<boolean | null>(null)
  const [requestErrors, setRequestErrors] = useState<
    Record<string, RequestError>
  >({})
  const mobileDialogRef = useRef<HTMLDialogElement>(null)
  const mobileMenuButtonRef = useRef<HTMLButtonElement>(null)
  const messageEndRef = useRef<HTMLDivElement>(null)
  const composerRef = useRef<HTMLTextAreaElement>(null)

  const activeConversation = conversations.find(
    (conversation) => conversation.id === activeConversationId,
  )
  const messages = activeConversation?.messages ?? EMPTY_MESSAGES
  const isSending = sendingConversationId !== null
  const isActiveConversationSending =
    sendingConversationId !== null &&
    sendingConversationId === activeConversationId

  useEffect(() => {
    const controller = new AbortController()

    fetch(`${API_BASE_URL}/actuator/health`, { signal: controller.signal })
      .then((response) => setApiOnline(response.ok))
      .catch((cause: unknown) => {
        if (cause instanceof DOMException && cause.name === 'AbortError') return
        setApiOnline(false)
      })

    return () => controller.abort()
  }, [])

  useEffect(() => {
    const dialog = mobileDialogRef.current
    if (mobileMenuOpen && dialog && !dialog.open) dialog.showModal()
  }, [mobileMenuOpen])

  useEffect(() => {
    messageEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, isSending])

  function updateConversation(
    conversationId: string,
    update: (conversation: Conversation) => Conversation,
  ) {
    setConversations((current) =>
      current.map((conversation) =>
        conversation.id === conversationId ? update(conversation) : conversation,
      ),
    )
  }

  function startNewChat() {
    setActiveConversationId(null)
    setActiveView('chat')
    setDraft('')
    setMobileMenuOpen(false)
    composerRef.current?.focus()
  }

  function openKnowledgeBase() {
    setActiveView('knowledge')
    setMobileMenuOpen(false)
  }

  function selectConversation(conversationId: string) {
    setActiveConversationId(conversationId)
    setActiveView('chat')
    setMobileMenuOpen(false)
  }

  function closeMobileMenu() {
    setMobileMenuOpen(false)
    requestAnimationFrame(() => mobileMenuButtonRef.current?.focus())
  }

  async function sendMessage(
    content: string,
    existingConversationId?: string,
    addUserMessage = true,
  ) {
    const question = content.trim()
    if (!question || isSending) return

    let conversationId = existingConversationId ?? activeConversationId
    if (!conversationId) {
      const newConversationId = crypto.randomUUID()
      conversationId = newConversationId
      setConversations((current) => [
        {
          id: newConversationId,
          title: question.length > 44 ? `${question.slice(0, 44)}…` : question,
          messages: [],
        },
        ...current,
      ])
      setActiveConversationId(conversationId)
    }

    if (addUserMessage) {
      updateConversation(conversationId, (conversation) => ({
        ...conversation,
        messages: [
          ...conversation.messages,
          {
            id: crypto.randomUUID(),
            role: 'user',
            content: question,
            sources: [],
          },
        ],
      }))
      setDraft('')
    }

    setActiveView('chat')
    setRequestErrors((current) => {
      if (!current[conversationId]) return current
      const next = { ...current }
      delete next[conversationId]
      return next
    })
    setSendingConversationId(conversationId)

    try {
      const response = await fetch(`${API_BASE_URL}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: question }),
      })

      if (!response.ok) throw new Error(getRequestError(response.status))

      const body: unknown = await response.json()
      if (!isApiResponse(body)) {
        throw new Error('The server returned an invalid response.')
      }

      updateConversation(conversationId, (conversation) => ({
        ...conversation,
        messages: [
          ...conversation.messages,
          {
            id: crypto.randomUUID(),
            role: 'assistant',
            content: body.message,
            sources: body.sources ?? [],
          },
        ],
      }))
    } catch (cause: unknown) {
      setRequestErrors((current) => ({
        ...current,
        [conversationId]: {
          conversationId,
          question,
          message:
            cause instanceof Error
              ? cause.message
              : 'An unexpected error occurred. Please try again.',
        },
      }))
    } finally {
      setSendingConversationId(null)
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    void sendMessage(draft)
  }

  function handleComposerKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault()
      event.currentTarget.form?.requestSubmit()
    }
  }

  const currentError = activeConversationId
    ? requestErrors[activeConversationId] ?? null
    : null
  const sidebarProps = {
    activeView,
    conversations,
    activeConversationId,
    onNewChat: startNewChat,
    onOpenKnowledgeBase: openKnowledgeBase,
    onSelectConversation: selectConversation,
  }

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
            if (event.target === event.currentTarget) closeMobileMenu()
          }}
          onKeyDown={(event) => {
            if (event.key === 'Escape') {
              event.preventDefault()
              closeMobileMenu()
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
                {activeView === 'knowledge'
                  ? 'Knowledge base'
                  : activeConversation?.title ?? 'New chat'}
              </p>
              <p className="hidden text-xs text-muted-foreground sm:block">
                {activeView === 'knowledge'
                  ? 'Manage your reference documents'
                  : 'Current session'}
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
                  ? 'bg-emerald-500'
                  : apiOnline === false
                    ? 'bg-destructive'
                    : 'animate-pulse bg-amber-500'
              }`}
            />
            <span className="hidden sm:inline">
              {apiOnline === null
                ? 'Connecting'
                : apiOnline
                  ? 'API connected'
                  : 'API unavailable'}
            </span>
          </div>
        </header>

        {activeView === 'knowledge' ? (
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
                          'Explain a complex topic simply',
                          'Help me structure a project plan',
                          'Summarize key points from my notes',
                        ].map((suggestion) => (
                          <button
                            className="rounded-full border bg-card px-3.5 py-2 text-left text-xs text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                            key={suggestion}
                            onClick={() => {
                              setDraft(suggestion)
                              composerRef.current?.focus()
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
                <p className="mb-3 text-center text-xs text-muted-foreground" role="status">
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
  )
}

function MessageItem({ message }: { message: Message }) {
  if (message.role === 'user') {
    return (
      <article className="flex justify-end">
        <p className="max-w-[88%] whitespace-pre-wrap rounded-2xl rounded-br-md bg-primary px-4 py-3 text-sm leading-6 text-primary-foreground sm:max-w-[80%]">
          {message.content}
        </p>
      </article>
    )
  }

  return (
    <article className="flex gap-3.5">
      <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-xl border bg-card">
        <Sparkles aria-hidden="true" className="size-4 text-primary" />
      </span>
      <div className="min-w-0 flex-1 pt-1">
        <div className="assistant-markdown max-w-none break-words text-sm leading-7 text-foreground [&_a]:text-primary [&_a]:underline-offset-4 [&_hr]:border-border">
          <ReactMarkdown>{message.content}</ReactMarkdown>
        </div>

        {message.sources.length > 0 && (
          <div className="mt-5 space-y-2">
            <p className="text-xs font-medium text-muted-foreground">
              Sources
            </p>
            {message.sources.map((source) => (
              <details
                className="group rounded-xl border bg-card text-sm"
                key={`${source.documentId}-${source.page ?? 'source'}`}
              >
                <summary className="flex cursor-pointer list-none items-center gap-2.5 px-3 py-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-details-marker]:hidden">
                  <FileText
                    aria-hidden="true"
                    className="size-4 shrink-0 text-muted-foreground"
                  />
                  <span className="min-w-0 flex-1 truncate font-medium">
                    {source.displayName}
                  </span>
                  {source.page !== undefined && (
                    <span className="shrink-0 text-xs text-muted-foreground">
                      Page {source.page}
                    </span>
                  )}
                  <ChevronDown
                    aria-hidden="true"
                    className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180"
                  />
                </summary>
                {source.excerpt && (
                  <p className="border-t px-3 py-3 text-xs leading-5 text-muted-foreground">
                    {source.excerpt}
                  </p>
                )}
              </details>
            ))}
          </div>
        )}
      </div>
    </article>
  )
}

function KnowledgeBasePage() {
  return (
    <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col px-4 py-8 sm:px-8 sm:py-12">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="mb-2 text-sm text-muted-foreground">
            Workspace <span className="px-1">/</span> Knowledge base
          </p>
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
            Your knowledge base
          </h1>
          <p className="mt-2 max-w-xl text-sm leading-6 text-muted-foreground">
            Add trusted documents and ask questions grounded in your own
            knowledge.
          </p>
        </div>
        <Button
          className="gap-2"
          disabled
          title="Document upload is not available until the backend API is implemented."
        >
          <Upload aria-hidden="true" className="size-4" />
          Upload documents
        </Button>
      </div>

      <section
        aria-labelledby="knowledge-empty-title"
        className="mt-8 flex min-h-72 flex-1 flex-col items-center justify-center rounded-2xl border border-dashed bg-card/60 px-6 py-12 text-center"
      >
        <div className="mb-4 flex size-12 items-center justify-center rounded-2xl border bg-background">
          <FileText aria-hidden="true" className="size-5 text-muted-foreground" />
        </div>
        <h2
          className="text-lg font-semibold tracking-tight"
          id="knowledge-empty-title"
        >
          Your sources will live here
        </h2>
        <p className="mt-2 max-w-md text-sm leading-6 text-muted-foreground">
          Upload documents to make them available for grounded answers. Supported
          formats will include PDF, DOCX, TXT, and Markdown.
        </p>
        <div
          className="mt-6 flex max-w-xl items-start gap-3 rounded-xl border bg-muted/40 p-4 text-left"
          role="status"
        >
          <Search
            aria-hidden="true"
            className="mt-0.5 size-4 shrink-0 text-muted-foreground"
          />
          <p className="text-xs leading-5 text-muted-foreground">
            Document listing, upload, and indexing APIs are not implemented in
            the backend yet. No files have been uploaded or indexed.
          </p>
        </div>
      </section>

    </main>
  )
}

export default App
