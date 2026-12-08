import { render, screen, within } from '@testing-library/react'
import TotalsBar from './TotalsBar.jsx'

function differenceValue() {
  const section = screen.getByRole('region', { name: 'Totals' })
  return within(section).getByText('Difference').nextElementSibling
}

describe('TotalsBar', () => {
  it('shows income, expense and a positive difference in emerald', () => {
    render(<TotalsBar totals={{ income: '2500.00', expense: '1320.45', currency: 'EUR' }} />)

    expect(screen.getByRole('region', { name: 'Totals' })).toBeInTheDocument()
    expect(screen.getByText('€2,500.00')).toBeInTheDocument()
    expect(screen.getByText('€1,320.45')).toBeInTheDocument()
    expect(differenceValue()).toHaveTextContent('€1,179.55')
    expect(differenceValue()).toHaveClass('text-emerald-700')
  })

  it('shows a negative difference in rose', () => {
    render(<TotalsBar totals={{ income: '100.00', expense: '250.00', currency: 'EUR' }} />)

    expect(differenceValue()).toHaveTextContent('-€150.00')
    expect(differenceValue()).toHaveClass('text-rose-700')
  })

  it('shows a zero difference in emerald', () => {
    render(<TotalsBar totals={{ income: '0.00', expense: '0.00', currency: 'EUR' }} />)

    expect(differenceValue()).toHaveTextContent('€0.00')
    expect(differenceValue()).toHaveClass('text-emerald-700')
  })
})
