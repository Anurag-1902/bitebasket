import {
  Activity,
  ArrowLeft,
  LayoutDashboard,
  Store,
  Truck,
  Utensils,
} from 'lucide-react'
import { Link, NavLink, Outlet } from 'react-router-dom'

import Logo from '../components/Logo'
import ThemeToggle from '../components/ThemeToggle'
import { useAuth } from '../store/auth'

/* The admin area is a section of the same React app, not a second
   application: same build, same bundle, different layout and routes. */
const NAV = [
  { to: '/admin', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/admin/restaurants', label: 'Restaurants', icon: Store, end: false },
  { to: '/admin/orders', label: 'Orders', icon: Utensils, end: false },
  { to: '/admin/delivery', label: 'Delivery', icon: Truck, end: false },
  { to: '/admin/services', label: 'Service monitor', icon: Activity, end: false },
]

export default function AdminLayout() {
  const { user } = useAuth()

  return (
    <div className="min-h-dvh bg-sand">
      <header className="border-b border-hairline bg-surface">
        <div className="shell flex h-16 items-center gap-4">
          <Link to="/admin" aria-label="Admin dashboard">
            <Logo />
          </Link>
          <span className="pill bg-carrot-light text-carrot-dark">Admin</span>

          <div className="ml-auto flex items-center gap-3">
            <span className="hidden text-sm text-slate sm:inline">{user?.email}</span>
            <ThemeToggle />
            <Link to="/" className="btn-secondary btn-sm">
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden />
              Customer site
            </Link>
          </div>
        </div>

        <div className="shell">
          <nav className="no-scrollbar -mb-px flex gap-1 overflow-x-auto">
            {NAV.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `inline-flex shrink-0 items-center gap-2 border-b-2 px-4 py-3 text-sm font-medium transition ${
                    isActive
                      ? 'border-carrot text-carrot-dark'
                      : 'border-transparent text-slate hover:border-hairline hover:text-ink'
                  }`
                }
              >
                <item.icon className="h-4 w-4" aria-hidden />
                {item.label}
              </NavLink>
            ))}
          </nav>
        </div>
      </header>

      <main className="shell py-8">
        <Outlet />
      </main>
    </div>
  )
}
