import { Navigate, Route, Routes } from 'react-router'
import Layout from './components/Layout.jsx'
import TransactionsPage from './pages/TransactionsPage.jsx'
import CategoriesPage from './pages/CategoriesPage.jsx'
import SettingsPage from './pages/SettingsPage.jsx'

export function AppRoutes() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Navigate to="/transactions" replace />} />
        <Route path="transactions" element={<TransactionsPage />} />
        <Route path="categories" element={<CategoriesPage />} />
        <Route path="settings" element={<SettingsPage />} />
        <Route path="*" element={<Navigate to="/transactions" replace />} />
      </Route>
    </Routes>
  )
}
