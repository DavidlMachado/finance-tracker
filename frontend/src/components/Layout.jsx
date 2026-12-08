import { NavLink, Outlet } from 'react-router'

const linkClass = ({ isActive }) =>
  `rounded-md px-3 py-2 text-sm font-medium ${
    isActive ? 'bg-slate-900 text-white' : 'text-slate-700 hover:bg-slate-200'
  }`

export default function Layout() {
  return (
    <div className="min-h-screen bg-slate-50">
      <header className="flex flex-wrap items-center justify-between gap-4 p-8 pb-0">
        <h1 className="text-2xl font-semibold text-slate-900">Finance Tracker</h1>
        <nav aria-label="Main" className="flex gap-2">
          <NavLink to="/transactions" className={linkClass}>
            Transactions
          </NavLink>
          <NavLink to="/categories" className={linkClass}>
            Categories
          </NavLink>
          <NavLink to="/settings" className={linkClass}>
            Settings
          </NavLink>
        </nav>
      </header>
      <main className="p-8">
        <Outlet />
      </main>
    </div>
  )
}
