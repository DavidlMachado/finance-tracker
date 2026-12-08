import { render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import userEvent from '@testing-library/user-event'
import { AppRoutes } from './AppRoutes.jsx'

function renderAt(path) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <AppRoutes />
    </MemoryRouter>,
  )
}

const LINKS = ['Transactions', 'Categories', 'Settings']

function expectOnlyActive(name) {
  const nav = screen.getByRole('navigation', { name: 'Main' })
  for (const label of LINKS) {
    const link = within(nav).getByRole('link', { name: label })
    if (label === name) {
      expect(link).toHaveAttribute('aria-current', 'page')
    } else {
      expect(link).not.toHaveAttribute('aria-current')
    }
  }
}

describe('AppRoutes navigation', () => {
  it('renders the three nav links with correct hrefs', () => {
    renderAt('/transactions')
    const nav = screen.getByRole('navigation', { name: 'Main' })
    expect(within(nav).getByRole('link', { name: 'Transactions' })).toHaveAttribute(
      'href',
      '/transactions',
    )
    expect(within(nav).getByRole('link', { name: 'Categories' })).toHaveAttribute(
      'href',
      '/categories',
    )
    expect(within(nav).getByRole('link', { name: 'Settings' })).toHaveAttribute(
      'href',
      '/settings',
    )
  })

  it('redirects / to the Transactions page', () => {
    renderAt('/')
    expect(screen.getByRole('heading', { level: 2, name: 'Transactions' })).toBeInTheDocument()
    expectOnlyActive('Transactions')
  })

  it.each([
    ['/categories', 'Categories'],
    ['/settings', 'Settings'],
  ])('shows the page for %s', (path, name) => {
    renderAt(path)
    expect(screen.getByRole('heading', { level: 2, name })).toBeInTheDocument()
    expectOnlyActive(name)
  })

  it('redirects an unknown path to Transactions', () => {
    renderAt('/nope')
    expect(screen.getByRole('heading', { level: 2, name: 'Transactions' })).toBeInTheDocument()
    expectOnlyActive('Transactions')
  })

  it('navigates to Settings when the link is clicked', async () => {
    const user = userEvent.setup()
    renderAt('/transactions')
    await user.click(screen.getByRole('link', { name: 'Settings' }))
    expect(screen.getByRole('heading', { level: 2, name: 'Settings' })).toBeInTheDocument()
    expectOnlyActive('Settings')
  })
})
