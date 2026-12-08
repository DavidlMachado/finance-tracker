import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router'
import { http, HttpResponse } from 'msw'
import CategoriesPage from './CategoriesPage.jsx'
import { server } from '../test/server.js'
import { setupCategoriesMockApi } from '../test/mockCategoriesApi.js'
import { mockDb, requestsTo } from '../test/mockDb.js'

setupCategoriesMockApi()

function LocationDisplay() {
  const location = useLocation()
  return <div data-testid="location">{location.pathname + location.search}</div>
}

function renderPage(url = '/categories') {
  return render(
    <MemoryRouter initialEntries={[url]}>
      <Routes>
        <Route
          path="/categories"
          element={
            <>
              <CategoriesPage />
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

// Records the JSON bodies sent to a route, then lets the default mock handler answer.
function recordBodies(method, path) {
  const bodies = []
  server.use(
    http[method](path, async ({ request }) => {
      bodies.push(await request.clone().json())
      return undefined
    }),
  )
  return bodies
}

function topLevelNames() {
  const tree = screen.getByRole('list', { name: 'Categories' })
  return [...tree.querySelectorAll(':scope > li > div > span')].map((span) => span.textContent)
}

function subcategoryNames(parentName) {
  const list = screen.getByRole('list', { name: `Subcategories of ${parentName}` })
  return within(list)
    .getAllByRole('listitem')
    .map((item) => item.querySelector('span').textContent)
}

function addTopLevelInput() {
  return screen.getByLabelText('New category')
}

describe('CategoriesPage', () => {
  it('loads expense categories by default, in API order with subcategories', async () => {
    renderPage()

    await screen.findByText('Groceries')

    expect(requestsTo('GET', '/api/categories')[0].searchParams.get('kind')).toBe('expense')
    expect(topLevelNames()).toEqual(['Groceries', 'Housing'])
    expect(subcategoryNames('Housing')).toEqual(['Electricity', 'Rent'])
    expect(screen.getByRole('tab', { name: 'Expenses' })).toHaveAttribute('aria-selected', 'true')
  })

  it('switches between expense and income through the URL', async () => {
    const user = userEvent.setup()
    renderPage()
    await screen.findByText('Groceries')

    await user.click(screen.getByRole('tab', { name: 'Income' }))

    await screen.findByText('Freelance')
    expect(screen.getByText('Salary')).toBeInTheDocument()
    expect(screen.queryByText('Groceries')).not.toBeInTheDocument()
    expect(requestsTo('GET', '/api/categories').at(-1).searchParams.get('kind')).toBe('income')
    expect(currentLocation()).toContain('kind=income')
    expect(screen.getByRole('tab', { name: 'Income' })).toHaveAttribute('aria-selected', 'true')

    await user.click(screen.getByRole('tab', { name: 'Expenses' }))

    await screen.findByText('Groceries')
    expect(currentLocation()).toBe('/categories')
    expect(screen.getByRole('tab', { name: 'Expenses' })).toHaveAttribute('aria-selected', 'true')
  })

  it('loads income categories when the URL says kind=income', async () => {
    renderPage('/categories?kind=income')

    await screen.findByText('Freelance')

    expect(requestsTo('GET', '/api/categories')[0].searchParams.get('kind')).toBe('income')
    expect(screen.getByText('Salary')).toBeInTheDocument()
    expect(screen.queryByText('Groceries')).not.toBeInTheDocument()
    expect(screen.getByRole('tabpanel', { name: 'Income' })).toBeInTheDocument()
  })

  it('adds a top-level category of the active kind and clears the input', async () => {
    const user = userEvent.setup()
    const bodies = recordBodies('post', '/api/categories')
    renderPage()
    await screen.findByText('Groceries')

    await user.type(addTopLevelInput(), 'Pets')
    await user.click(screen.getByRole('button', { name: 'Add category' }))

    await screen.findByText('Pets')
    expect(bodies).toEqual([{ name: 'Pets', kind: 'expense' }])
    expect(addTopLevelInput()).toHaveValue('')
  })

  it('trims spaces around the name before sending it', async () => {
    const user = userEvent.setup()
    const bodies = recordBodies('post', '/api/categories')
    renderPage()
    await screen.findByText('Groceries')

    await user.type(addTopLevelInput(), '  Pets  ')
    await user.click(screen.getByRole('button', { name: 'Add category' }))

    await screen.findByText('Pets')
    expect(bodies[0].name).toBe('Pets')
  })

  it('shows a validation message for an empty name and sends nothing', async () => {
    const user = userEvent.setup()
    renderPage()
    await screen.findByText('Groceries')

    await user.click(screen.getByRole('button', { name: 'Add category' }))

    expect(await screen.findByText('Enter a name.')).toBeInTheDocument()
    expect(requestsTo('POST', '/api/categories')).toHaveLength(0)
  })

  it('adds a subcategory under the parent', async () => {
    const user = userEvent.setup()
    const bodies = recordBodies('post', '/api/categories')
    renderPage()
    await screen.findByText('Housing')

    await user.click(screen.getByRole('button', { name: 'Add subcategory to Housing' }))
    await user.type(screen.getByLabelText('New subcategory of Housing'), 'Water')
    await user.click(screen.getByRole('button', { name: 'Add' }))

    await waitFor(() => expect(subcategoryNames('Housing')).toContain('Water'))
    expect(bodies).toEqual([{ name: 'Water', kind: 'expense', parent_id: 1 }])
  })

  it('renames a category', async () => {
    const user = userEvent.setup()
    const bodies = recordBodies('patch', '/api/categories/:id')
    renderPage()
    await screen.findByText('Groceries')

    await user.click(screen.getByRole('button', { name: 'Rename Groceries' }))
    const input = screen.getByLabelText('New name for Groceries')
    await user.clear(input)
    await user.type(input, 'Food')
    await user.click(screen.getByRole('button', { name: 'Save' }))

    await screen.findByText('Food')
    expect(requestsTo('PATCH', '/api/categories/2')).toHaveLength(1)
    expect(bodies).toEqual([{ name: 'Food' }])
  })

  it('shows the duplicate name message from the API', async () => {
    const user = userEvent.setup()
    renderPage()
    await screen.findByText('Groceries')

    await user.type(addTopLevelInput(), 'groceries')
    await user.click(screen.getByRole('button', { name: 'Add category' }))

    expect(await screen.findByText('A category with this name already exists here.')).toBeInTheDocument()
  })

  it('shows the invalid_parent message from the API', async () => {
    const user = userEvent.setup()
    renderPage()
    await screen.findByText('Groceries')
    server.use(
      http.post(
        '/api/categories',
        () => HttpResponse.json({ error: { code: 'invalid_parent', message: 'x', details: {} } }, { status: 400 }),
        { once: true },
      ),
    )

    await user.type(addTopLevelInput(), 'Pets')
    await user.click(screen.getByRole('button', { name: 'Add category' }))

    expect(
      await screen.findByText('Subcategories can only be added under a top-level category of the same kind.'),
    ).toBeInTheDocument()
  })

  it('shows the validation_error message with the field problem', async () => {
    const user = userEvent.setup()
    renderPage()
    await screen.findByText('Groceries')
    server.use(
      http.post(
        '/api/categories',
        () =>
          HttpResponse.json(
            { error: { code: 'validation_error', message: 'Invalid request', details: { fields: { name: 'too long' } } } },
            { status: 400 },
          ),
        { once: true },
      ),
    )

    await user.type(addTopLevelInput(), 'Pets')
    await user.click(screen.getByRole('button', { name: 'Add category' }))

    expect(await screen.findByText('Invalid name: too long')).toBeInTheDocument()
  })

  it('does not delete a category that still has subcategories and shows why', async () => {
    const user = userEvent.setup()
    renderPage()
    await screen.findByText('Housing')

    await user.click(screen.getByRole('button', { name: 'Delete Housing' }))
    const dialog = screen.getByRole('dialog', { name: 'Delete category?' })
    await user.click(within(dialog).getByRole('button', { name: 'Delete' }))

    expect(await screen.findByText('Can\'t delete "Housing": Delete its 2 subcategories first.')).toBeInTheDocument()
    expect(topLevelNames()).toContain('Housing')
  })

  it('moves the transactions of a used category before deleting it', async () => {
    const user = userEvent.setup()
    renderPage()
    await screen.findByText('Groceries')

    await user.click(screen.getByRole('button', { name: 'Delete Groceries' }))
    const confirm = screen.getByRole('dialog', { name: 'Delete category?' })
    await user.click(within(confirm).getByRole('button', { name: 'Delete' }))

    await screen.findByText(/Move its 2 transactions to…/)
    const firstDelete = requestsTo('DELETE', '/api/categories/2')[0]
    expect(firstDelete.searchParams.has('move_to')).toBe(false)

    const select = screen.getByLabelText('Move to')
    const optionValues = within(select)
      .getAllByRole('option')
      .filter((option) => option.value !== '')
    expect(optionValues.map((option) => option.value)).toEqual(['1', '12', '11'])
    expect(optionValues.map((option) => option.textContent.trim())).toEqual(['Housing', 'Electricity', 'Rent'])

    await user.selectOptions(select, '11')
    await user.click(screen.getByRole('button', { name: 'Move and delete' }))

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    const deletes = requestsTo('DELETE', '/api/categories/2')
    expect(deletes.at(-1).searchParams.get('move_to')).toBe('11')
    await waitFor(() => expect(screen.queryByText('Groceries')).not.toBeInTheDocument())
    expect(mockDb.transactions.find((t) => t.id === 2).category.id).toBe(11)
    expect(mockDb.transactions.find((t) => t.id === 5).category.id).toBe(11)
  })

  it('keeps the move dialog open when the move target is invalid', async () => {
    const user = userEvent.setup()
    renderPage()
    await screen.findByText('Groceries')

    await user.click(screen.getByRole('button', { name: 'Delete Groceries' }))
    const confirm = screen.getByRole('dialog', { name: 'Delete category?' })
    await user.click(within(confirm).getByRole('button', { name: 'Delete' }))
    await screen.findByText(/Move its 2 transactions to…/)

    server.use(
      http.delete(
        '/api/categories/:id',
        () =>
          HttpResponse.json(
            { error: { code: 'invalid_move_target', message: 'x', details: {} } },
            { status: 400 },
          ),
        { once: true },
      ),
    )
    await user.selectOptions(screen.getByLabelText('Move to'), '11')
    await user.click(screen.getByRole('button', { name: 'Move and delete' }))

    expect(await screen.findByText('Choose a different category of the same kind.')).toBeInTheDocument()
    expect(screen.getByRole('dialog', { name: 'Move transactions from Groceries?' })).toBeInTheDocument()
  })

  it('sends no delete when the confirmation is cancelled', async () => {
    const user = userEvent.setup()
    renderPage()
    await screen.findByText('Groceries')

    await user.click(screen.getByRole('button', { name: 'Delete Groceries' }))
    const confirm = screen.getByRole('dialog', { name: 'Delete category?' })
    await user.click(within(confirm).getByRole('button', { name: 'Cancel' }))

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(requestsTo('DELETE', '/api/categories/2')).toHaveLength(0)
  })

  it('keeps the category when the move dialog is cancelled', async () => {
    const user = userEvent.setup()
    renderPage()
    await screen.findByText('Groceries')

    await user.click(screen.getByRole('button', { name: 'Delete Groceries' }))
    const confirm = screen.getByRole('dialog', { name: 'Delete category?' })
    await user.click(within(confirm).getByRole('button', { name: 'Delete' }))
    await screen.findByText(/Move its 2 transactions to…/)

    await user.click(screen.getByRole('button', { name: 'Cancel' }))

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(requestsTo('DELETE', '/api/categories/2')).toHaveLength(1)
    expect(topLevelNames()).toContain('Groceries')
  })

  it('deletes an unused category', async () => {
    const user = userEvent.setup()
    renderPage()
    await screen.findByText('Groceries')

    await user.type(addTopLevelInput(), 'Pets')
    await user.click(screen.getByRole('button', { name: 'Add category' }))
    await screen.findByText('Pets')

    await user.click(screen.getByRole('button', { name: 'Delete Pets' }))
    const confirm = screen.getByRole('dialog', { name: 'Delete category?' })
    await user.click(within(confirm).getByRole('button', { name: 'Delete' }))

    await waitFor(() => expect(screen.queryByText('Pets')).not.toBeInTheDocument())
  })

  it('shows the list load error and retries on Try again', async () => {
    const user = userEvent.setup()
    server.use(
      http.get(
        '/api/categories',
        () => HttpResponse.json({ error: { code: 'server_error', message: 'Boom', details: {} } }, { status: 500 }),
        { once: true },
      ),
    )
    renderPage()

    const alert = await screen.findByRole('alert')
    expect(within(alert).getByText("Couldn't load categories: Boom")).toBeInTheDocument()

    await user.click(within(alert).getByRole('button', { name: 'Try again' }))

    await screen.findByText('Groceries')
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })
})
