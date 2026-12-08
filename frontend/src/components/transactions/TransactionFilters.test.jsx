import { fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import TransactionFilters from './TransactionFilters.jsx'

const categories = [
  {
    id: 2,
    name: 'Groceries',
    kind: 'expense',
    parent_id: null,
    children: [],
  },
  {
    id: 1,
    name: 'Housing',
    kind: 'expense',
    parent_id: null,
    children: [
      { id: 12, name: 'Electricity', kind: 'expense', parent_id: 1 },
      { id: 11, name: 'Rent', kind: 'expense', parent_id: 1 },
    ],
  },
  { id: 4, name: 'Freelance', kind: 'income', parent_id: null, children: [] },
  { id: 3, name: 'Salary', kind: 'income', parent_id: null, children: [] },
]

const baseValue = { month: '2026-11', type: '', categoryId: null }

function renderFilters(value = baseValue, onChange = vi.fn()) {
  render(<TransactionFilters value={value} categories={categories} onChange={onChange} />)
  return onChange
}

function categorySelect() {
  return screen.getByLabelText('Category')
}

function typeSelect() {
  return screen.getByLabelText('Type')
}

describe('TransactionFilters', () => {
  it('renders the month, all-months, type and category controls', () => {
    renderFilters()

    expect(screen.getByLabelText('Month')).toHaveValue('2026-11')
    expect(screen.getByLabelText('Month')).toBeEnabled()
    expect(screen.getByRole('checkbox', { name: 'All months' })).not.toBeChecked()
    expect(typeSelect()).toHaveValue('')
    expect(categorySelect()).toHaveValue('')
  })

  it('emits the new month when a non-empty month is entered', () => {
    const onChange = renderFilters()

    fireEvent.change(screen.getByLabelText('Month'), { target: { value: '2026-03' } })
    expect(onChange).toHaveBeenLastCalledWith({ ...baseValue, month: '2026-03' })
  })

  it('disables the month input and shows it empty when all months is selected', () => {
    renderFilters({ ...baseValue, month: null })

    expect(screen.getByLabelText('Month')).toBeDisabled()
    expect(screen.getByLabelText('Month')).toHaveValue('')
    expect(screen.getByRole('checkbox', { name: 'All months' })).toBeChecked()
  })

  describe('with a fixed current date', () => {
    beforeEach(() => {
      vi.useFakeTimers({ toFake: ['Date'] })
      vi.setSystemTime(new Date(2026, 11, 15))
    })

    afterEach(() => {
      vi.useRealTimers()
    })

    it('checking All months emits a null month', async () => {
      const user = userEvent.setup()
      const onChange = renderFilters()

      await user.click(screen.getByRole('checkbox', { name: 'All months' }))

      expect(onChange).toHaveBeenLastCalledWith({ ...baseValue, month: null })
    })

    it('unchecking All months emits the current month', async () => {
      const user = userEvent.setup()
      const onChange = renderFilters({ ...baseValue, month: null })

      await user.click(screen.getByRole('checkbox', { name: 'All months' }))

      expect(onChange).toHaveBeenLastCalledWith({ ...baseValue, month: '2026-12' })
    })
  })

  it('emits the new type', async () => {
    const user = userEvent.setup()
    const onChange = renderFilters()

    await user.selectOptions(typeSelect(), 'income')

    expect(onChange).toHaveBeenLastCalledWith({ ...baseValue, type: 'income' })
  })

  it('clears a selected category that does not match the new type', async () => {
    const user = userEvent.setup()
    const onChange = renderFilters({ ...baseValue, categoryId: 2 })

    await user.selectOptions(typeSelect(), 'income')

    expect(onChange).toHaveBeenLastCalledWith({ ...baseValue, type: 'income', categoryId: null })
  })

  it('keeps a selected category that matches the new type', async () => {
    const user = userEvent.setup()
    const onChange = renderFilters({ ...baseValue, categoryId: 2 })

    await user.selectOptions(typeSelect(), 'expense')

    expect(onChange).toHaveBeenLastCalledWith({ ...baseValue, type: 'expense', categoryId: 2 })
  })

  it('lists categories in groups with subcategories indented', () => {
    renderFilters()

    const expenseGroup = categorySelect().querySelector('optgroup[label="Expense"]')
    const incomeGroup = categorySelect().querySelector('optgroup[label="Income"]')
    expect(expenseGroup).toBeInTheDocument()
    expect(incomeGroup).toBeInTheDocument()

    const options = within(categorySelect()).getAllByRole('option')
    expect(options.map((option) => option.getAttribute('value'))).toEqual([
      '',
      '2',
      '1',
      '12',
      '11',
      '4',
      '3',
    ])
    expect(within(categorySelect()).getByRole('option', { name: 'Electricity' }).textContent).toBe(
      '  Electricity',
    )
    expect(within(categorySelect()).getByRole('option', { name: 'Housing' }).textContent).toBe(
      'Housing',
    )
  })

  it('shows only categories of the selected type', () => {
    renderFilters({ ...baseValue, type: 'income' })

    const optionValues = within(categorySelect())
      .getAllByRole('option')
      .map((option) => option.getAttribute('value'))
    expect(optionValues).toEqual(['', '4', '3'])
    expect(categorySelect().querySelector('optgroup[label="Expense"]')).toBeNull()
  })

  it('emits the selected category id as a number', async () => {
    const user = userEvent.setup()
    const onChange = renderFilters()

    await user.selectOptions(categorySelect(), '11')

    expect(onChange).toHaveBeenLastCalledWith({ ...baseValue, categoryId: 11 })
  })

  it('emits a null category when All categories is selected', async () => {
    const user = userEvent.setup()
    const onChange = renderFilters({ ...baseValue, categoryId: 11 })

    await user.selectOptions(categorySelect(), '')

    expect(onChange).toHaveBeenLastCalledWith({ ...baseValue, categoryId: null })
  })
})
