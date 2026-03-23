import { Navigate, Route, Routes } from 'react-router-dom'
import { AppShell } from '../shell/AppShell'
import { DashboardPage } from '../../pages/DashboardPage'
import { ForecastPage } from '../../pages/ForecastPage'
import { MapPage } from '../../pages/MapPage'
import { BacktestPage } from '../../pages/BacktestPage'
import { ReportsPage } from '../../pages/ReportsPage'
import { NotFoundPage } from '../../pages/NotFoundPage'

export function AppRoutes() {
  return (
    <Routes>
      <Route element={<AppShell />}>
        <Route index element={<Navigate to="/dashboard" replace />} />
        <Route path="/dashboard" element={<DashboardPage />} />
        <Route path="/forecast" element={<ForecastPage />} />
        <Route path="/map" element={<MapPage />} />
        <Route path="/analysis" element={<BacktestPage />} />
        <Route path="/reports" element={<ReportsPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  )
}
