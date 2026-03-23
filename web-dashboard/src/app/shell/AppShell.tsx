import { Outlet } from 'react-router-dom'
import { SidebarNav } from './SidebarNav'
import { TopBar } from './TopBar'

export function AppShell() {
  return (
    <div className="min-h-screen bg-bg text-text">
      <div className="min-h-screen grid grid-cols-[248px_1fr]">
        <aside className="border-r border-border bg-panel">
          <SidebarNav />
        </aside>
        <main className="min-w-0 flex flex-col">
          <div className="sticky top-0 z-30">
            <TopBar />
          </div>
          <div className="flex-1 px-6 py-6">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  )
}
