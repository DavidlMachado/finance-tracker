import { useState } from 'react'
import CategoryNameForm from './CategoryNameForm.jsx'

const BUTTON_CLASS = 'rounded-md border border-slate-300 px-2 py-0.5 text-xs'

export default function CategoryTree({ categories, onAddSubcategory, onRename, onDelete }) {
  // Only one inline form is open at a time: { mode: 'rename' | 'add', id } or null.
  const [openForm, setOpenForm] = useState(null)

  if (categories.length === 0) {
    return <p className="text-sm text-slate-600">No categories yet.</p>
  }

  function isOpen(mode, id) {
    return openForm !== null && openForm.mode === mode && openForm.id === id
  }

  function renderRenameForm(category) {
    return (
      <CategoryNameForm
        label={`New name for ${category.name}`}
        submitLabel="Save"
        initialValue={category.name}
        onCancel={() => setOpenForm(null)}
        onSubmit={async (newName) => {
          if (newName !== category.name) {
            await onRename(category, newName)
          }
          setOpenForm(null)
        }}
      />
    )
  }

  return (
    <ul aria-label="Categories" className="flex flex-col gap-3">
      {categories.map((parent) => (
        <li key={parent.id} className="rounded-md border border-slate-200 p-3">
          <div className="flex flex-wrap items-center gap-2">
            {isOpen('rename', parent.id) ? (
              <div className="flex-1">{renderRenameForm(parent)}</div>
            ) : (
              <span className="font-medium text-slate-900">{parent.name}</span>
            )}
            <button
              type="button"
              aria-label={`Rename ${parent.name}`}
              onClick={() => setOpenForm({ mode: 'rename', id: parent.id })}
              className={BUTTON_CLASS}
            >
              Rename
            </button>
            <button
              type="button"
              aria-label={`Delete ${parent.name}`}
              onClick={() => onDelete(parent)}
              className={BUTTON_CLASS}
            >
              Delete
            </button>
            <button
              type="button"
              aria-label={`Add subcategory to ${parent.name}`}
              onClick={() => setOpenForm({ mode: 'add', id: parent.id })}
              className={BUTTON_CLASS}
            >
              Add subcategory
            </button>
          </div>

          {parent.children?.length > 0 && (
            <ul aria-label={`Subcategories of ${parent.name}`} className="mt-2 ml-4 flex flex-col gap-2">
              {parent.children.map((child) => (
                <li key={child.id} className="flex flex-wrap items-center gap-2">
                  {isOpen('rename', child.id) ? (
                    <div className="flex-1">{renderRenameForm(child)}</div>
                  ) : (
                    <span className="text-sm text-slate-700">{child.name}</span>
                  )}
                  <button
                    type="button"
                    aria-label={`Rename ${child.name}`}
                    onClick={() => setOpenForm({ mode: 'rename', id: child.id })}
                    className={BUTTON_CLASS}
                  >
                    Rename
                  </button>
                  <button
                    type="button"
                    aria-label={`Delete ${child.name}`}
                    onClick={() => onDelete(child)}
                    className={BUTTON_CLASS}
                  >
                    Delete
                  </button>
                </li>
              ))}
            </ul>
          )}

          {isOpen('add', parent.id) && (
            <div className="mt-2 ml-4">
              <CategoryNameForm
                label={`New subcategory of ${parent.name}`}
                submitLabel="Add"
                onCancel={() => setOpenForm(null)}
                onSubmit={async (name) => {
                  await onAddSubcategory(parent, name)
                  setOpenForm(null)
                }}
              />
            </div>
          )}
        </li>
      ))}
    </ul>
  )
}
