import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ApiError } from '../../api/client.js'
import CategoryTree from './CategoryTree.jsx'

// Deliberately unsorted: the tree must keep the order it is given.
const housing = {
  id: 3,
  name: 'Housing',
  kind: 'expense',
  parent_id: null,
  children: [
    { id: 14, name: 'Rent', kind: 'expense', parent_id: 3 },
    { id: 15, name: 'Utilities', kind: 'expense', parent_id: 3 },
  ],
}
const groceries = { id: 2, name: 'Groceries', kind: 'expense', parent_id: null, children: [] }
const categories = [housing, groceries]

function renderTree(props = {}) {
  const handlers = {
    onAddSubcategory: vi.fn().mockResolvedValue(undefined),
    onRename: vi.fn().mockResolvedValue(undefined),
    onDelete: vi.fn(),
  }
  render(<CategoryTree categories={categories} {...handlers} {...props} />)
  return handlers
}

describe('CategoryTree', () => {
  it('renders top-level categories in the given order', () => {
    renderTree()

    const list = screen.getByRole('list', { name: 'Categories' })
    const topLevel = Array.from(list.children).map((item) => item.querySelector('span').textContent)
    expect(topLevel).toEqual(['Housing', 'Groceries'])
  })

  it('nests children under their parent', () => {
    renderTree()

    const subcategories = screen.getByRole('list', { name: 'Subcategories of Housing' })
    const items = within(subcategories).getAllByRole('listitem')
    expect(items.map((item) => item.querySelector('span').textContent)).toEqual(['Rent', 'Utilities'])
    expect(screen.queryByRole('list', { name: 'Subcategories of Groceries' })).not.toBeInTheDocument()
  })

  it('does not offer Add subcategory for subcategories', () => {
    renderTree()

    expect(screen.getByRole('button', { name: 'Add subcategory to Housing' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Add subcategory to Rent' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Rename Rent' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Delete Rent' })).toBeInTheDocument()
  })

  it('renames a category and closes the form after onRename succeeds', async () => {
    const user = userEvent.setup()
    const { onRename } = renderTree()

    await user.click(screen.getByRole('button', { name: 'Rename Housing' }))
    const input = screen.getByRole('textbox', { name: 'New name for Housing' })
    expect(input).toHaveValue('Housing')

    await user.clear(input)
    await user.type(input, 'Home')
    await user.click(screen.getByRole('button', { name: 'Save' }))

    expect(onRename).toHaveBeenCalledWith(housing, 'Home')
    await waitFor(() => expect(screen.queryByRole('textbox')).not.toBeInTheDocument())
  })

  it('closes the rename form without calling onRename when the name is unchanged', async () => {
    const user = userEvent.setup()
    const { onRename } = renderTree()

    await user.click(screen.getByRole('button', { name: 'Rename Housing' }))
    await user.click(screen.getByRole('button', { name: 'Save' }))

    expect(onRename).not.toHaveBeenCalled()
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument()
  })

  it('shows the rename error and keeps the form open', async () => {
    const user = userEvent.setup()
    const onRename = vi.fn().mockRejectedValue(
      new ApiError({ status: 409, code: 'duplicate_name', message: 'duplicate' }),
    )
    renderTree({ onRename })

    await user.click(screen.getByRole('button', { name: 'Rename Groceries' }))
    const input = screen.getByRole('textbox', { name: 'New name for Groceries' })
    await user.clear(input)
    await user.type(input, 'Food')
    await user.click(screen.getByRole('button', { name: 'Save' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'A category with this name already exists here.',
    )
    expect(screen.getByRole('textbox', { name: 'New name for Groceries' })).toBeInTheDocument()
  })

  it('adds a subcategory under the parent and closes the form', async () => {
    const user = userEvent.setup()
    const { onAddSubcategory } = renderTree()

    await user.click(screen.getByRole('button', { name: 'Add subcategory to Housing' }))
    await user.type(screen.getByRole('textbox', { name: 'New subcategory of Housing' }), 'Water')
    await user.click(screen.getByRole('button', { name: 'Add' }))

    expect(onAddSubcategory).toHaveBeenCalledWith(housing, 'Water')
    await waitFor(() => expect(screen.queryByRole('textbox')).not.toBeInTheDocument())
  })

  it('calls onDelete with the category', async () => {
    const user = userEvent.setup()
    const { onDelete } = renderTree()

    await user.click(screen.getByRole('button', { name: 'Delete Groceries' }))

    expect(onDelete).toHaveBeenCalledWith(groceries)
  })

  it('keeps only one inline form open at a time', async () => {
    const user = userEvent.setup()
    renderTree()

    await user.click(screen.getByRole('button', { name: 'Rename Housing' }))
    await user.click(screen.getByRole('button', { name: 'Add subcategory to Groceries' }))

    expect(screen.getAllByRole('textbox')).toHaveLength(1)
    expect(screen.getByRole('textbox', { name: 'New subcategory of Groceries' })).toBeInTheDocument()
    expect(screen.queryByRole('textbox', { name: 'New name for Housing' })).not.toBeInTheDocument()
  })

  it('shows an empty state when there are no categories', () => {
    render(<CategoryTree categories={[]} onAddSubcategory={vi.fn()} onRename={vi.fn()} onDelete={vi.fn()} />)

    expect(screen.getByText('No categories yet.')).toBeInTheDocument()
    expect(screen.queryByRole('list', { name: 'Categories' })).not.toBeInTheDocument()
  })
})
