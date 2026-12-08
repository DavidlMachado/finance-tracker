import { render, screen, within } from '@testing-library/react'
import TransactionTable from './TransactionTable.jsx'

const transactions = [
  {
    id: 1,
    type: 'expense',
    amount: '12.50',
    currency: 'EUR',
    date: '2026-12-05',
    category: { id: 4, name: 'Groceries', parent: null },
    description: 'Market',
    amount_base: '12.50',
    base_currency: 'EUR',
  },
  {
    id: 2,
    type: 'income',
    amount: '2500.00',
    currency: 'EUR',
    date: '2026-12-01',
    category: { id: 3, name: 'Salary', parent: null },
    description: 'December pay',
    amount_base: '2500.00',
    base_currency: 'EUR',
  },
]

describe('TransactionTable', () => {
  it('renders a caption and the column headers', () => {
    render(<TransactionTable transactions={transactions} onDelete={vi.fn()} />)

    const table = screen.getByRole('table', { name: 'Transactions' })
    const headers = within(table).getAllByRole('columnheader')
    expect(headers.map((header) => header.textContent)).toEqual([
      'Date',
      'Description',
      'Category',
      'Amount',
      'Actions',
    ])
  })

  it('renders one row per transaction plus the header row', () => {
    render(<TransactionTable transactions={transactions} onDelete={vi.fn()} />)

    const rows = within(screen.getByRole('table')).getAllByRole('row')
    expect(rows).toHaveLength(transactions.length + 1)
    expect(screen.getByText('Market')).toBeInTheDocument()
    expect(screen.getByText('December pay')).toBeInTheDocument()
  })
})
