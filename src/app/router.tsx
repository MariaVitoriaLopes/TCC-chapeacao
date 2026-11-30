import { Navigate, Route, Routes } from 'react-router-dom'
import { AppShell } from '../components/layout/AppShell'
import { ChecklistPage } from '../pages/ChecklistPage'
import { DashboardPage } from '../pages/DashboardPage'
import { HomePage } from '../pages/HomePage'
import { LoginPage } from '../pages/LoginPage'
import { NotFoundPage } from '../pages/NotFoundPage'
import { ResetPasswordPage } from '../pages/ResetPasswordPage'
import { SettingsPage } from '../pages/SettingsPage'
import { VehicleDetailsPage } from '../pages/VehicleDetailsPage'
import { VehiclesPage } from '../pages/VehiclesPage'
import { RequireAuth } from './RequireAuth'

export function AppRouter() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/redefinir-senha" element={<ResetPasswordPage />} />
      <Route element={<RequireAuth />}>
        <Route element={<AppShell />}>
          <Route path="/app" element={<Navigate to="/app/clientes" replace />} />
          <Route path="/app/clientes" element={<HomePage />} />
          <Route path="/app/dashboard" element={<DashboardPage />} />
          <Route path="/app/veiculos" element={<VehiclesPage />} />
          <Route path="/app/veiculos/:id" element={<VehicleDetailsPage />} />
          <Route path="/app/checklist" element={<ChecklistPage />} />
          <Route path="/app/checklist/:id" element={<ChecklistPage />} />
          <Route path="/app/configuracoes" element={<SettingsPage />} />
        </Route>
      </Route>
      <Route path="/" element={<Navigate to="/app" replace />} />
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  )
}
