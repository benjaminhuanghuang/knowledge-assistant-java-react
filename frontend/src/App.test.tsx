// @vitest-environment jsdom

import { cleanup, render, screen, waitFor, within } from '@testing-library/react'
import '@testing-library/jest-dom/vitest'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import App from './App'

function jsonResponse(body: unknown, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  } as Response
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
        return jsonResponse({ status: 'UP' })
      }
      return jsonResponse({ message: 'A helpful answer.' })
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

  it('sends a question and displays the returned answer and citation', async () => {
    fetchMock.mockImplementation(async (input: RequestInfo | URL) => {
      if (String(input) === '/actuator/health') {
        return jsonResponse({ status: 'UP' })
      }
      return jsonResponse({
        message: 'The answer is **42**.',
        sources: [
          {
            documentId: 'doc-1',
            displayName: 'Product guide.pdf',
            page: 4,
            excerpt: 'The answer is described in this section.',
          },
        ],
      })
    })

    render(<App />)
    const user = userEvent.setup()
    await user.type(screen.getByRole('textbox', { name: /Ask the assistant/i }), 'What is the answer?')
    await user.click(screen.getByRole('button', { name: 'Send message' }))

    expect(await screen.findByText('42')).toBeInTheDocument()
    expect(
      within(screen.getByRole('log')).getByText('What is the answer?'),
    ).toBeInTheDocument()
    expect(screen.getByText('Sources')).toBeInTheDocument()
    expect(screen.getByText('Product guide.pdf')).toBeInTheDocument()
    await user.click(screen.getByText('Product guide.pdf'))
    expect(screen.getByText('The answer is described in this section.')).toBeInTheDocument()
  })

  it('does not show a citation section when the API returns no sources', async () => {
    render(<App />)
    const user = userEvent.setup()
    await user.type(
      screen.getByRole('textbox', { name: /Ask the assistant/i }),
      'Explain this concept',
    )
    await user.click(screen.getByRole('button', { name: 'Send message' }))

    expect(await screen.findByText('A helpful answer.')).toBeInTheDocument()
    expect(screen.queryByText('Sources')).not.toBeInTheDocument()
  })

  it('keeps the submitted question visible and retries a failed request on demand', async () => {
    let chatAttempts = 0
    fetchMock.mockImplementation(async (input: RequestInfo | URL) => {
      if (String(input) === '/actuator/health') {
        return jsonResponse({ status: 'UP' })
      }
      chatAttempts += 1
      return chatAttempts === 1
        ? jsonResponse({}, 503)
        : jsonResponse({ message: 'Recovered answer.' })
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
