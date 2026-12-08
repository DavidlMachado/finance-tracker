import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router'
import { http, HttpResponse } from 'msw'
import TransactionsPage from './TransactionsPage.jsx'
import { server } from '../test/server.js'
import { setupMockApi } from '../test/mockApi.js'
import { buildTransaction, requestsTo, setTransactions } from '../test/mockDb.js'

setupMockApi()

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2026, 11, 15))
})

afterEach(() => {
  vi.useRealTimers()
})

function LocationDisplay() {
  const location = useLocation()
  return <div data-testid="location">{location.pathname + location.search}</div>
}

function renderPage(url = '/transactions') {
  return render(
    <MemoryRouter initialEntries={[url]}>
      <Routes>
        <Route
          path="/transactions"
          element={
            <>
              <TransactionsPage />
              <LocationDisplay />
            </>
          }
        />
      </Routes>
    </MemoryRouter>,
  )
}

function currentLocation() {
  return screen.getByTestId('location').textContent
}

function lastTransactionsQuery() {
  return requestsTo('GET', '/api/transactions').at(-1).searchParams
}

function tableRows() {
  return screen.getByRole('table').querySelectorAll('tbody tr')
}

function totalsBar() {
  return screen.getByRole('region', { name: 'Totals' })
}

describe('TransactionsPage', () => {
  it('loads the current month with the first page and shows totals and rows', async () => {
    renderPage()

    await screen.findByText('December rent')

    const query = requestsTo('GET', '/api/transactions')[0].searchParams
    expect(query.get('month')).toBe('2026-12')
    expect(query.get('limit')).toBe('50')
    expect(query.get('offset')).toBe('0')
    expect(query.has('type')).toBe(false)
    expect(query.has('category_id')).toBe(false)

    expect(tableRows()).toHaveLength(4)
    expect(within(totalsBar()).getByText('€2,500.00')).toBeInTheDocument()
    expect(within(totalsBar()).getByText('€1,321.82')).toBeInTheDocument()
    expect(within(totalsBar()).getByText('€1,178.18')).toBeInTheDocument()

    expect(screen.getByText('$45.30')).toBeInTheDocument()
    expect(screen.getByText('≈ €41.82')).toBeInTheDocument()
    expect(screen.getByText('Housing › Rent')).toBeInTheDocument()
  })

  it('writes filter changes to the URL and sends them as request filters', async () => {
    const user = userEvent.setup()
    renderPage()
    await screen.findByText('December rent')

    await user.selectOptions(screen.getByLabelText('Type'), 'income')
    await waitFor(() => expect(lastTransactionsQuery().get('type')).toBe('income'))
    expect(currentLocation()).toContain('type=income')
    await waitFor(() => expect(screen.queryByText('Supermarket')).not.toBeInTheDocument())
    expect(screen.getByText('December salary')).toBeInTheDocument()

    await user.selectOptions(screen.getByLabelText('Type'), '')
    await waitFor(() => expect(lastTransactionsQuery().has('type')).toBe(false))
    expect(currentLocation()).not.toContain('type=')

    await user.selectOptions(screen.getByLabelText('Category'), '1')
    await waitFor(() => expect(lastTransactionsQuery().get('category_id')).toBe('1'))
    await waitFor(() => expect(tableRows()).toHaveLength(2))
    expect(screen.getByText('December rent')).toBeInTheDocument()
    expect(screen.getByText('Power bill')).toBeInTheDocument()
    expect(screen.queryByText('December salary')).not.toBeInTheDocument()

    await user.click(screen.getByRole('checkbox', { name: 'All months' }))
    await waitFor(() => expect(lastTransactionsQuery().has('month')).toBe(false))
    expect(currentLocation()).toContain('month=all')

    await user.click(screen.getByRole('checkbox', { name: 'All months' }))
    fireEvent.change(screen.getByLabelText('Month'), { target: { value: '2026-11' } })
    await waitFor(() => expect(lastTransactionsQuery().get('month')).toBe('2026-11'))
    expect(currentLocation()).toContain('month=2026-11')
  })

  it('reads the month and type from the initial URL', async () => {
    renderPage('/transactions?month=2026-11&type=income')

    await screen.findByText('Logo design')

    const query = requestsTo('GET', '/api/transactions')[0].searchParams
    expect(query.get('month')).toBe('2026-11')
    expect(query.get('type')).toBe('income')
    expect(tableRows()).toHaveLength(1)
    expect(screen.queryByText('December salary')).not.toBeInTheDocument()
  })

  it('pages through results with Next and Previous', async () => {
    const user = userEvent.setup()
    setTransactions(
      Array.from({ length: 60 }, (_, i) =>
        buildTransaction({ id: i + 1, date: '2026-12-10', description: `Item ${i + 1}` }),
      ),
    )
    renderPage()

    await screen.findByText('Showing 1–50 of 60')
    expect(tableRows()).toHaveLength(50)

    await user.click(screen.getByRole('button', { name: 'Next' }))
    await waitFor(() => expect(lastTransactionsQuery().get('offset')).toBe('50'))
    await waitFor(() => expect(tableRows()).toHaveLength(10))
    expect(currentLocation()).toContain('page=2')

    await user.click(screen.getByRole('button', { name: 'Previous' }))
    await waitFor(() => expect(lastTransactionsQuery().get('offset')).toBe('0'))
    await waitFor(() => expect(tableRows()).toHaveLength(50))
    expect(currentLocation()).not.toContain('page=')
  })

  it('does not delete when the confirmation is cancelled', async () => {
    const user = userEvent.setup()
    renderPage()
    await screen.findByText('Power bill')

    await user.click(screen.getByRole('button', { name: 'Delete Power bill' }))
    expect(await screen.findByRole('dialog')).toBeInTheDocument()
    expect(screen.getByText("Are you sure? This can't be undone.")).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Cancel' }))

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(requestsTo('DELETE', '/api/transactions/4')).toHaveLength(0)
    expect(screen.getByText('Power bill')).toBeInTheDocument()
  })

  it('deletes the transaction after confirmation and reloads the totals', async () => {
    const user = userEvent.setup()
    renderPage()
    await screen.findByText('Power bill')
    const getsBefore = requestsTo('GET', '/api/transactions').length

    await user.click(screen.getByRole('button', { name: 'Delete Power bill' }))
    const dialog = await screen.findByRole('dialog')
    await user.click(within(dialog).getByRole('button', { name: 'Delete' }))

    await waitFor(() => expect(screen.queryByText('Power bill')).not.toBeInTheDocument())
    expect(requestsTo('DELETE', '/api/transactions/4')).toHaveLength(1)
    await waitFor(() => expect(within(totalsBar()).getByText('€1,241.82')).toBeInTheDocument())
    expect(requestsTo('GET', '/api/transactions').length).toBeGreaterThan(getsBefore)
  })

  it('shows the empty state when no transaction matches', async () => {
    renderPage('/transactions?month=2025-01')

    expect(await screen.findByText('No transactions match these filters.')).toBeInTheDocument()
    expect(within(totalsBar()).getAllByText('€0.00')).toHaveLength(3)
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
  })

  it('shows an error with a retry button that reloads the list', async () => {
    const user = userEvent.setup()
    server.use(
      http.get(
        '/api/transactions',
        () =>
          HttpResponse.json(
            { error: { code: 'server_error', message: 'Boom', details: {} } },
            { status: 500 },
          ),
        { once: true },
      ),
    )
    renderPage()

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('Boom')

    await user.click(within(alert).getByRole('button', { name: 'Try again' }))

    expect(await screen.findByText('December rent')).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('shows an alert when the delete fails and keeps the row', async () => {
    const user = userEvent.setup()
    server.use(
      http.delete('/api/transactions/:id', () =>
        HttpResponse.json(
          { error: { code: 'server_error', message: 'Nope', details: {} } },
          { status: 500 },
        ),
      ),
    )
    renderPage()
    await screen.findByText('Power bill')

    await user.click(screen.getByRole('button', { name: 'Delete Power bill' }))
    const dialog = await screen.findByRole('dialog')
    await user.click(within(dialog).getByRole('button', { name: 'Delete' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Nope')
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(await screen.findByText('Power bill')).toBeInTheDocument()
  })

  it('shows a note when categories fail to load and still lists transactions', async () => {
    server.use(
      http.get('/api/categories', () =>
        HttpResponse.json(
          { error: { code: 'server_error', message: 'x', details: {} } },
          { status: 500 },
        ),
      ),
    )
    renderPage()

    expect(await screen.findByText("Couldn't load categories.")).toBeInTheDocument()
    expect(await screen.findByText('December rent')).toBeInTheDocument()
  })

  it('moves back to the last existing page when the requested page is out of range', async () => {
    renderPage('/transactions?page=5')

    await waitFor(() => expect(currentLocation()).not.toContain('page=5'))
    expect(await screen.findByText('December rent')).toBeInTheDocument()
    expect(tableRows()).toHaveLength(4)
  })
})
