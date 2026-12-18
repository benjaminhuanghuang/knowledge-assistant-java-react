import { useEffect, useState, type FormEvent } from 'react'
import { ArrowUp, Circle, Sparkles } from 'lucide-react'

import { Button } from '@/components/ui/button'

type Message = {
  role: 'user' | 'assistant'
  content: string
}

type ApiResponse = {
  message: string
}

function isApiResponse(value: unknown): value is ApiResponse {
  return (
    typeof value === 'object' &&
    value !== null &&
    'message' in value &&
    typeof value.message === 'string'
  )
}

function App() {
  const [messages, setMessages] = useState<Message[]>([])
  const [prompt, setPrompt] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [apiOnline, setApiOnline] = useState<boolean | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const controller = new AbortController()

    fetch('/actuator/health', { signal: controller.signal })
      .then((response) => {
        setApiOnline(response.ok)
      })
      .catch((cause: unknown) => {
        if (cause instanceof DOMException && cause.name === 'AbortError') return
        setApiOnline(false)
      })

    return () => controller.abort()
  }, [])

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const message = prompt.trim()
    if (!message || isLoading) return

    setPrompt('')
    setError(null)
    setIsLoading(true)
    setMessages((current) => [...current, { role: 'user', content: message }])

    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message }),
      })

      if (!response.ok) {
        throw new Error(`The assistant request failed (${response.status}).`)
      }

      const body: unknown = await response.json()
      if (!isApiResponse(body)) {
        throw new Error('The server returned an invalid response.')
      }

      setMessages((current) => [
        ...current,
        { role: 'assistant', content: body.message },
      ])
    } catch (cause: unknown) {
      setError(
        cause instanceof Error
          ? cause.message
          : 'An unexpected error occurred. Please try again.',
      )
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="min-h-svh bg-background text-foreground">
      <header className="mx-auto flex max-w-5xl items-center justify-between px-5 py-5 sm:px-8">
        <a className="flex items-center gap-2.5 font-semibold tracking-tight" href="/">
          <span className="flex size-8 items-center justify-center rounded-xl bg-primary text-primary-foreground">
            <Sparkles aria-hidden="true" className="size-4" />
          </span>
          Knowledge Assistant
        </a>
        <div
          className="flex items-center gap-2 text-sm text-muted-foreground"
          role="status"
          aria-live="polite"
        >
          <Circle
            aria-hidden="true"
            className={`size-2 fill-current ${
              apiOnline ? 'text-emerald-500' : 'text-muted-foreground'
            }`}
          />
          {apiOnline === null
            ? 'Connecting'
            : apiOnline
              ? 'API connected'
              : 'API unavailable'}
        </div>
      </header>

      <main className="mx-auto flex min-h-[calc(100svh-73px)] max-w-3xl flex-col px-5 pb-8 sm:px-8">
        <section className="flex flex-1 flex-col justify-center py-12">
          <div className="mb-8 text-center">
            <div className="mx-auto mb-4 flex size-12 items-center justify-center rounded-2xl border bg-card shadow-sm">
              <Sparkles aria-hidden="true" className="size-5 text-primary" />
            </div>
            <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
              What would you like to know?
            </h1>
            <p className="mt-3 text-muted-foreground">
              Ask a question to get started with your AI knowledge assistant.
            </p>
          </div>

          <div className="space-y-5" aria-live="polite">
            {messages.map((item, index) => (
              <article
                className={`flex ${
                  item.role === 'user' ? 'justify-end' : 'justify-start'
                }`}
                key={`${item.role}-${index}`}
              >
                <p
                  className={`max-w-[85%] whitespace-pre-wrap rounded-2xl px-4 py-3 text-sm leading-6 ${
                    item.role === 'user'
                      ? 'bg-primary text-primary-foreground'
                      : 'border bg-card'
                  }`}
                >
                  {item.content}
                </p>
              </article>
            ))}
            {isLoading && (
              <p className="text-sm text-muted-foreground" role="status">
                Thinking…
              </p>
            )}
          </div>
          {error && (
            <p className="mt-4 text-sm text-destructive" role="alert">
              {error} Check that the backend is running and `OPENAI_API_KEY` is set.
            </p>
          )}
        </section>

        <form
          className="rounded-2xl border bg-card p-3 shadow-sm"
          onSubmit={handleSubmit}
        >
          <label className="sr-only" htmlFor="prompt">
            Ask the assistant a question
          </label>
          <textarea
            className="min-h-20 w-full resize-none bg-transparent px-2 py-1 text-sm outline-none placeholder:text-muted-foreground focus-visible:ring-0"
            id="prompt"
            maxLength={4000}
            onChange={(event) => setPrompt(event.target.value)}
            placeholder="Ask anything…"
            value={prompt}
          />
          <div className="flex items-center justify-between px-1 pt-2">
            <p className="text-xs text-muted-foreground">
              Responses are generated by the configured AI model.
            </p>
            <Button
              aria-label="Send message"
              disabled={!prompt.trim() || isLoading}
              size="icon"
              type="submit"
            >
              <ArrowUp aria-hidden="true" />
            </Button>
          </div>
        </form>
        <p className="pt-3 text-center text-xs text-muted-foreground">
          Verify important information before relying on an AI response.
        </p>
      </main>
    </div>
  )
}

export default App
