import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ApiError } from '../../api/client.js'
import CategoryNameForm from './CategoryNameForm.jsx'

function renderForm(props = {}) {
  const handlers = { onSubmit: vi.fn().mockResolvedValue(undefined), onCancel: vi.fn() }
  render(<CategoryNameForm label="Name" submitLabel="Save" {...handlers} {...props} />)
  return handlers
}

describe('CategoryNameForm', () => {
  it('shows an error and does not submit an empty name', async () => {
    const user = userEvent.setup()
    const { onSubmit } = renderForm()

    await user.click(screen.getByRole('button', { name: 'Save' }))

    expect(screen.getByRole('alert')).toHaveTextContent('Enter a name.')
    expect(onSubmit).not.toHaveBeenCalled()
  })

  it('treats a whitespace-only name as empty', async () => {
    const user = userEvent.setup()
    const { onSubmit } = renderForm()

    await user.type(screen.getByRole('textbox', { name: 'Name' }), '   ')
    await user.click(screen.getByRole('button', { name: 'Save' }))

    expect(screen.getByRole('alert')).toHaveTextContent('Enter a name.')
    expect(onSubmit).not.toHaveBeenCalled()
  })

  it('shows an error and does not submit a name longer than 50 characters', async () => {
    const user = userEvent.setup()
    const { onSubmit } = renderForm()

    await user.type(screen.getByRole('textbox', { name: 'Name' }), 'a'.repeat(51))
    await user.click(screen.getByRole('button', { name: 'Save' }))

    expect(screen.getByRole('alert')).toHaveTextContent('Use at most 50 characters.')
    expect(onSubmit).not.toHaveBeenCalled()
  })

  it('trims the name before submitting', async () => {
    const user = userEvent.setup()
    const { onSubmit } = renderForm()

    await user.type(screen.getByRole('textbox', { name: 'Name' }), '  Home  ')
    await user.click(screen.getByRole('button', { name: 'Save' }))

    expect(onSubmit).toHaveBeenCalledWith('Home')
  })

  it('clears the input after success when resetOnSuccess is set', async () => {
    const user = userEvent.setup()
    renderForm({ resetOnSuccess: true, initialValue: '' })
    const input = screen.getByRole('textbox', { name: 'Name' })

    await user.type(input, 'Water')
    await user.click(screen.getByRole('button', { name: 'Save' }))

    await waitFor(() => expect(input).toHaveValue(''))
  })

  it('keeps the input after success when resetOnSuccess is not set', async () => {
    const user = userEvent.setup()
    renderForm({ initialValue: 'Home' })
    const input = screen.getByRole('textbox', { name: 'Name' })

    await user.click(screen.getByRole('button', { name: 'Save' }))

    await waitFor(() => expect(screen.getByRole('button', { name: 'Save' })).toBeEnabled())
    expect(input).toHaveValue('Home')
  })

  it('shows the duplicate name message from an ApiError', async () => {
    const user = userEvent.setup()
    const onSubmit = vi.fn().mockRejectedValue(
      new ApiError({ status: 409, code: 'duplicate_name', message: 'duplicate' }),
    )
    renderForm({ onSubmit })

    await user.type(screen.getByRole('textbox', { name: 'Name' }), 'Rent')
    await user.click(screen.getByRole('button', { name: 'Save' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'A category with this name already exists here.',
    )
  })

  it('shows the invalid parent message from an ApiError', async () => {
    const user = userEvent.setup()
    const onSubmit = vi.fn().mockRejectedValue(
      new ApiError({ status: 400, code: 'invalid_parent', message: 'invalid' }),
    )
    renderForm({ onSubmit })

    await user.type(screen.getByRole('textbox', { name: 'Name' }), 'Rent')
    await user.click(screen.getByRole('button', { name: 'Save' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Subcategories can only be added under a top-level category of the same kind.',
    )
  })

  it('shows the first field error from a validation_error ApiError', async () => {
    const user = userEvent.setup()
    const onSubmit = vi.fn().mockRejectedValue(
      new ApiError({
        status: 400,
        code: 'validation_error',
        message: 'invalid',
        details: { fields: { name: 'too long' } },
      }),
    )
    renderForm({ onSubmit })

    await user.type(screen.getByRole('textbox', { name: 'Name' }), 'Rent')
    await user.click(screen.getByRole('button', { name: 'Save' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Invalid name: too long')
  })

  it('calls onCancel when Cancel is clicked', async () => {
    const user = userEvent.setup()
    const { onCancel, onSubmit } = renderForm()

    await user.click(screen.getByRole('button', { name: 'Cancel' }))

    expect(onCancel).toHaveBeenCalledTimes(1)
    expect(onSubmit).not.toHaveBeenCalled()
  })

  it('calls onCancel when Escape is pressed in the input', async () => {
    const user = userEvent.setup()
    const { onCancel } = renderForm()

    await user.click(screen.getByRole('textbox', { name: 'Name' }))
    await user.keyboard('{Escape}')

    expect(onCancel).toHaveBeenCalledTimes(1)
  })

  it('has no Cancel button when onCancel is not given', () => {
    renderForm({ onCancel: undefined })

    expect(screen.queryByRole('button', { name: 'Cancel' })).not.toBeInTheDocument()
  })

  it('disables the inputs and submit button while the submit is pending', async () => {
    const user = userEvent.setup()
    let resolveSubmit
    const onSubmit = vi.fn(
      () =>
        new Promise((resolve) => {
          resolveSubmit = resolve
        }),
    )
    renderForm({ onSubmit, onCancel: vi.fn() })

    await user.type(screen.getByRole('textbox', { name: 'Name' }), 'Rent')
    await user.click(screen.getByRole('button', { name: 'Save' }))

    expect(screen.getByRole('textbox', { name: 'Name' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeDisabled()

    resolveSubmit()

    await waitFor(() => expect(screen.getByRole('button', { name: 'Save' })).toBeEnabled())
    expect(screen.getByRole('textbox', { name: 'Name' })).toBeEnabled()
  })

  it('clears the error when the user types', async () => {
    const user = userEvent.setup()
    renderForm()

    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(screen.getByRole('alert')).toBeInTheDocument()

    await user.type(screen.getByRole('textbox', { name: 'Name' }), 'R')

    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })
})
