import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import TransactionRow from './TransactionRow.jsx'

const eurExpense = {
  id: 1,
  type: 'expense',
  amount: '12.50',
  currency: 'EUR',
  date: '2026-12-05',
  category: { id: 4, name: 'Groceries', parent: null },
  description: 'Market',
  amount_base: '12.50',
  base_currency: 'EUR',
}

const usdExpense = {
  id: 2,
  type: 'expense',
  amount: '45.30',
  currency: 'USD',
  date: '2026-12-05',
  category: { id: 11, name: 'Rent', parent: { id: 1, name: 'Housing' } },
  description: 'Netflix',
  amount_base: '41.82',
  base_currency: 'EUR',
}

function renderRow(transaction, onDelete = vi.fn()) {
  return render(
    <table>
      <tbody>
        <TransactionRow transaction={transaction} onDelete={onDelete} />
      </tbody>
    </table>,
  )
}

describe('TransactionRow', () => {
  it('does not render the base amount when currency matches the base currency', () => {
    renderRow(eurExpense)

    expect(screen.queryByTestId('amount-base')).not.toBeInTheDocument()
  })

  it('shows the original and base-currency amounts when they differ', () => {
    renderRow(usdExpense)

    expect(screen.getByText('$45.30')).toBeInTheDocument()
    expect(screen.getByTestId('amount-base')).toHaveTextContent('≈ €41.82')
  })

  it('shows the parent and child category label for a subcategory', () => {
    renderRow(usdExpense)

    expect(screen.getByText('Housing › Rent')).toBeInTheDocument()
  })

  it('shows only the name for a top-level category', () => {
    renderRow(eurExpense)

    expect(screen.getByText('Groceries')).toBeInTheDocument()
  })

  it('formats the date for display', () => {
    renderRow(eurExpense)

    expect(screen.getByText('Dec 5, 2026')).toBeInTheDocument()
  })

  it('colours an income amount emerald and an expense amount rose', () => {
    const { unmount } = renderRow({ ...eurExpense, type: 'income', description: 'Salary' })
    expect(screen.getByText('€12.50')).toHaveClass('text-emerald-700')
    expect(screen.getByRole('row')).toHaveAttribute('data-type', 'income')
    unmount()

    renderRow(eurExpense)
    expect(screen.getByText('€12.50')).toHaveClass('text-rose-700')
    expect(screen.getByRole('row')).toHaveAttribute('data-type', 'expense')
  })

  it('calls onDelete with the transaction when Delete is clicked', async () => {
    const user = userEvent.setup()
    const onDelete = vi.fn()
    renderRow(usdExpense, onDelete)

    await user.click(screen.getByRole('button', { name: 'Delete Netflix' }))

    expect(onDelete).toHaveBeenCalledTimes(1)
    expect(onDelete).toHaveBeenCalledWith(usdExpense)
  })
})
