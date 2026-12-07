import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, expect, test, vi } from 'vitest'
import App from './App.jsx'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

function renderApp() {
  render(
    <MemoryRouter>
      <App />
    </MemoryRouter>,
  )
}

test('opens each page from the menu', async () => {
  vi.stubGlobal('fetch', async () => Response.json({ status: 'ok' }))
  renderApp()
  await screen.findByText('Server: connected')
  for (const link of screen.getAllByRole('link')) {
    fireEvent.click(link)
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(link.textContent)
  }
})

test('says when the server cannot be reached', async () => {
  vi.stubGlobal('fetch', async () => {
    throw new TypeError('Failed to fetch')
  })
  renderApp()
  await screen.findByText('Server: not reachable')
})
