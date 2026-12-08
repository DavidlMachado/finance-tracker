import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import Pagination from './Pagination.jsx'

describe('Pagination', () => {
  it('renders nothing when there are no transactions', () => {
    const { container } = render(
      <Pagination total={0} limit={20} offset={0} onChange={vi.fn()} />,
    )

    expect(container).toBeEmptyDOMElement()
  })

  it('shows the visible range and total', () => {
    render(<Pagination total={45} limit={20} offset={20} onChange={vi.fn()} />)

    expect(screen.getByRole('navigation', { name: 'Pagination' })).toBeInTheDocument()
    expect(screen.getByText('Showing 21–40 of 45')).toBeInTheDocument()
  })

  it('caps the end of the range at the total on the last page', () => {
    render(<Pagination total={45} limit={20} offset={40} onChange={vi.fn()} />)

    expect(screen.getByText('Showing 41–45 of 45')).toBeInTheDocument()
  })

  it('disables Previous on the first page and emits the previous offset from later pages', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    const { rerender } = render(
      <Pagination total={45} limit={20} offset={0} onChange={onChange} />,
    )

    expect(screen.getByRole('button', { name: 'Previous' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Next' })).toBeEnabled()
    await user.click(screen.getByRole('button', { name: 'Next' }))
    expect(onChange).toHaveBeenLastCalledWith(20)

    rerender(<Pagination total={45} limit={20} offset={20} onChange={onChange} />)
    await user.click(screen.getByRole('button', { name: 'Previous' }))
    expect(onChange).toHaveBeenLastCalledWith(0)
  })

  it('disables Next on the last page', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(<Pagination total={45} limit={20} offset={40} onChange={onChange} />)

    expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Previous' })).toBeEnabled()
    await user.click(screen.getByRole('button', { name: 'Previous' }))
    expect(onChange).toHaveBeenLastCalledWith(20)
  })
})
