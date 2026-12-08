import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import MoveTransactionsDialog from './MoveTransactionsDialog.jsx'

const category = { id: 3, name: 'Housing', kind: 'expense', parent_id: null, children: [] }
const options = [
  { id: 2, name: 'Groceries', depth: 0 },
  { id: 14, name: 'Rent', depth: 1 },
]

function renderDialog(props = {}) {
  const handlers = { onConfirm: vi.fn(), onCancel: vi.fn() }
  const rendered = render(
    <MoveTransactionsDialog
      open
      category={category}
      transactionCount={3}
      options={options}
      {...handlers}
      {...props}
    />,
  )
  return { ...handlers, ...rendered }
}

describe('MoveTransactionsDialog', () => {
  it('renders nothing when closed', () => {
    const { container } = renderDialog({ open: false })

    expect(container).toBeEmptyDOMElement()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('is a modal dialog titled with the category and described with the transaction count', () => {
    renderDialog()

    const dialog = screen.getByRole('dialog', { name: 'Move transactions from Housing?' })
    expect(dialog).toHaveAttribute('aria-modal', 'true')
    expect(dialog).toHaveAccessibleDescription(/Move its 3 transactions to/)
    expect(dialog).toHaveAccessibleDescription(/the category will be deleted/)
  })

  it('uses the singular noun for one transaction', () => {
    renderDialog({ transactionCount: 1 })

    const dialog = screen.getByRole('dialog')
    expect(dialog).toHaveAccessibleDescription(/Move its 1 transaction to/)
  })

  it('lists the options with a placeholder first and indents subcategories', () => {
    renderDialog()

    const select = screen.getByRole('combobox', { name: 'Move to' })
    const renderedOptions = screen.getAllByRole('option')
    expect(renderedOptions[0]).toHaveTextContent('Choose a category…')
    expect(renderedOptions[0]).toHaveValue('')
    expect(renderedOptions[1]).toHaveValue('2')
    expect(renderedOptions[1].textContent).toBe('Groceries')
    expect(renderedOptions[2]).toHaveValue('14')
    expect(renderedOptions[2].textContent).toBe('  Rent')
    expect(select).toHaveValue('')
  })

  it('keeps the confirm button disabled until a target is chosen', async () => {
    const user = userEvent.setup()
    renderDialog()

    const confirm = screen.getByRole('button', { name: 'Move and delete' })
    expect(confirm).toBeDisabled()

    await user.selectOptions(screen.getByRole('combobox', { name: 'Move to' }), '2')

    expect(confirm).toBeEnabled()
  })

  it('calls onConfirm with the numeric id of the chosen category', async () => {
    const user = userEvent.setup()
    const { onConfirm } = renderDialog()

    await user.selectOptions(screen.getByRole('combobox', { name: 'Move to' }), '14')
    await user.click(screen.getByRole('button', { name: 'Move and delete' }))

    expect(onConfirm).toHaveBeenCalledWith(14)
  })

  it('disables confirm while busy even with a target chosen', async () => {
    const user = userEvent.setup()
    const { rerender, onConfirm } = renderDialog()

    await user.selectOptions(screen.getByRole('combobox', { name: 'Move to' }), '2')
    rerender(
      <MoveTransactionsDialog
        open
        category={category}
        transactionCount={3}
        options={options}
        onConfirm={onConfirm}
        onCancel={vi.fn()}
        busy
      />,
    )

    expect(screen.getByRole('button', { name: 'Move and delete' })).toBeDisabled()
  })

  it('shows the error message', () => {
    renderDialog({ error: 'Could not move the transactions.' })

    expect(screen.getByRole('alert')).toHaveTextContent('Could not move the transactions.')
  })

  it('calls onCancel when Cancel is clicked', async () => {
    const user = userEvent.setup()
    const { onCancel, onConfirm } = renderDialog()

    await user.click(screen.getByRole('button', { name: 'Cancel' }))

    expect(onCancel).toHaveBeenCalledTimes(1)
    expect(onConfirm).not.toHaveBeenCalled()
  })

  it('calls onCancel when Escape is pressed', async () => {
    const user = userEvent.setup()
    const { onCancel } = renderDialog()

    await user.keyboard('{Escape}')

    expect(onCancel).toHaveBeenCalledTimes(1)
  })

  it('ignores Escape while busy', async () => {
    const user = userEvent.setup()
    const { onCancel, rerender } = renderDialog()

    rerender(
      <MoveTransactionsDialog
        open
        category={category}
        transactionCount={3}
        options={options}
        onConfirm={vi.fn()}
        onCancel={onCancel}
        busy
      />,
    )
    await user.keyboard('{Escape}')

    expect(onCancel).not.toHaveBeenCalled()
  })

  it('resets the selection when the dialog is closed and opened again', async () => {
    const user = userEvent.setup()
    const { rerender, onCancel, onConfirm } = renderDialog()

    await user.selectOptions(screen.getByRole('combobox', { name: 'Move to' }), '2')
    rerender(
      <MoveTransactionsDialog
        open={false}
        category={category}
        transactionCount={3}
        options={options}
        onConfirm={onConfirm}
        onCancel={onCancel}
      />,
    )
    rerender(
      <MoveTransactionsDialog
        open
        category={category}
        transactionCount={3}
        options={options}
        onConfirm={onConfirm}
        onCancel={onCancel}
      />,
    )

    expect(screen.getByRole('combobox', { name: 'Move to' })).toHaveValue('')
    expect(screen.getByRole('button', { name: 'Move and delete' })).toBeDisabled()
  })

  it('resets the selection when the category changes', async () => {
    const user = userEvent.setup()
    const { rerender, onCancel, onConfirm } = renderDialog()

    await user.selectOptions(screen.getByRole('combobox', { name: 'Move to' }), '2')
    rerender(
      <MoveTransactionsDialog
        open
        category={{ id: 7, name: 'Transport', kind: 'expense', parent_id: null, children: [] }}
        transactionCount={3}
        options={options}
        onConfirm={onConfirm}
        onCancel={onCancel}
      />,
    )

    expect(screen.getByRole('combobox', { name: 'Move to' })).toHaveValue('')
    expect(screen.getByRole('dialog', { name: 'Move transactions from Transport?' })).toBeInTheDocument()
  })
})
