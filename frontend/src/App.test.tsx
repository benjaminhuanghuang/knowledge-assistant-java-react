// @vitest-environment jsdom

import { cleanup, render, screen, waitFor, within } from '@testing-library/react'
import '@testing-library/jest-dom/vitest'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import App from './App'

function healthResponse() {
  return {
    ok: true,
    status: 200,
    json: async () => ({ status: 'UP' }),
  } as Response
}

function streamResponse(text: string, status = 200) {
  const ok = status >= 200 && status < 300
  const encoder = new TextEncoder()
  return {
    ok,
    status,
    body: ok
      ? new ReadableStream<Uint8Array>({
          start(controller) {
            controller.enqueue(encoder.encode(`data:${text}\n\n`))
            controller.close()
          },
        })
      : null,
    json: async () => ({}),
  } as unknown as Response
}

describe('Knowledge Assistant UI', () => {
  let fetchMock: ReturnType<typeof vi.fn>
  let id = 0

  beforeEach(() => {
    id = 0
    Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', {
      configurable: true,
      value: vi.fn(),
    })
    vi.stubGlobal('crypto', {
      randomUUID: () => `test-id-${++id}`,
    })
    fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      if (String(input) === '/actuator/health') {
        return healthResponse()
      }
      return streamResponse('A helpful answer.')
    })
    vi.stubGlobal('fetch', fetchMock)
  })

  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('explains that document search is not connected and offers no fake uploads', async () => {
    render(<App />)

    expect(
      screen.getByText(/Document search is not connected yet/i),
    ).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: /Knowledge base/i }))

    expect(screen.getByText(/No files have been uploaded or indexed/i)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Upload documents/i })).toBeDisabled()
  })

  it('sends a question and streams the returned answer', async () => {
    fetchMock.mockImplementation(async (input: RequestInfo | URL) => {
      if (String(input) === '/actuator/health') {
        return healthResponse()
      }
      return streamResponse('The answer is **42**.')
    })

    render(<App />)
    const user = userEvent.setup()
    await user.type(screen.getByRole('textbox', { name: /Ask the assistant/i }), 'What is the answer?')
    await user.click(screen.getByRole('button', { name: 'Send message' }))

    expect(await screen.findByText('42')).toBeInTheDocument()
    expect(
      within(screen.getByRole('log')).getByText('What is the answer?'),
    ).toBeInTheDocument()
  })

  it('keeps the submitted question visible and retries a failed request on demand', async () => {
    let chatAttempts = 0
    fetchMock.mockImplementation(async (input: RequestInfo | URL) => {
      if (String(input) === '/actuator/health') {
        return healthResponse()
      }
      chatAttempts += 1
      return chatAttempts === 1
        ? streamResponse('', 503)
        : streamResponse('Recovered answer.')
    })

    render(<App />)
    const user = userEvent.setup()
    await user.type(screen.getByRole('textbox', { name: /Ask the assistant/i }), 'Keep this question')
    await user.click(screen.getByRole('button', { name: 'Send message' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(/could not complete this request/i)
    expect(
      within(screen.getByRole('log')).getByText('Keep this question'),
    ).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /Knowledge base/i }))
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Keep this question' }))
    expect(screen.getByRole('alert')).toHaveTextContent(
      /could not complete this request/i,
    )

    await user.click(screen.getByRole('button', { name: 'Retry' }))

    expect(await screen.findByText('Recovered answer.')).toBeInTheDocument()
    expect(chatAttempts).toBe(2)
    await waitFor(() => {
      expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    })
  })
})
