import {
  ChevronDown,
  LayoutDashboard,
  LogOut,
  MapPin,
  Menu,
  Package,
  Search,
  ShoppingBag,
  User as UserIcon,
  X,
} from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, useNavigate } from 'react-router-dom'

import { useAuth } from '../store/auth'
import { useCart } from '../store/cart'
import Logo from './Logo'
import NotificationBell from './NotificationBell'
import ThemeToggle from './ThemeToggle'

/* The delivery location is a display-level choice in this project: the
   catalogue is Bengaluru-wide, so switching areas filters nothing yet.
   It is wired to the restaurant search so it is not a dead control. */
const AREAS = [
  'Jayanagar',
  'Koramangala',
  'Indiranagar',
  'HSR Layout',
  'Whitefield',
  'Malleshwaram',
]

export default function Navbar() {
  const navigate = useNavigate()
  const { user, logout } = useAuth()
  const cartCount = useCart((state) => state.lines.reduce((n, line) => n + line.quantity, 0))

  const [term, setTerm] = useState('')
  const [area, setArea] = useState(() => localStorage.getItem('bitebasket.area') ?? 'Jayanagar')
  const [menuOpen, setMenuOpen] = useState(false)
  const [accountOpen, setAccountOpen] = useState(false)
  const accountRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    localStorage.setItem('bitebasket.area', area)
  }, [area])

  useEffect(() => {
    if (!accountOpen) return
    function onPointerDown(event: MouseEvent) {
      if (!accountRef.current?.contains(event.target as Node)) setAccountOpen(false)
    }
    document.addEventListener('mousedown', onPointerDown)
    return () => document.removeEventListener('mousedown', onPointerDown)
  }, [accountOpen])

  function submitSearch(event: React.FormEvent) {
    event.preventDefault()
    const query = term.trim()
    navigate(query ? `/restaurants?search=${encodeURIComponent(query)}` : '/restaurants')
    setMenuOpen(false)
  }

  return (
    <header className="sticky top-0 z-40 border-b border-hairline bg-cream/95 backdrop-blur">
      <div className="shell flex h-16 items-center gap-3 sm:gap-5">
        <Link to="/" className="shrink-0" aria-label="BiteBasket home">
          <Logo />
        </Link>

        {/* location selector */}
        <label className="hidden shrink-0 items-center gap-1.5 rounded-full border border-hairline bg-surface px-3 py-2 text-sm lg:flex">
          <MapPin className="h-4 w-4 text-carrot" aria-hidden />
          <span className="sr-only">Delivery area</span>
          <select
            value={area}
            onChange={(event) => setArea(event.target.value)}
            className="max-w-[9rem] appearance-none bg-transparent pr-4 font-medium text-ink focus:outline-none"
          >
            {AREAS.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>
          <ChevronDown className="h-3.5 w-3.5 text-slate" aria-hidden />
        </label>

        {/* search */}
        <form onSubmit={submitSearch} className="hidden min-w-0 flex-1 sm:block">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate" aria-hidden />
            <input
              value={term}
              onChange={(event) => setTerm(event.target.value)}
              placeholder="Search for dishes or restaurants"
              aria-label="Search for dishes or restaurants"
              className="input rounded-full pl-10"
            />
          </div>
        </form>

        <nav className="ml-auto flex items-center gap-1 sm:gap-2">
          <NavLink
            to="/orders"
            className={({ isActive }) =>
              `hidden items-center gap-1.5 rounded-full px-3 py-2 text-sm font-medium transition sm:inline-flex ${
                isActive ? 'bg-sand text-ink' : 'text-slate hover:bg-sand hover:text-ink'
              }`
            }
          >
            <Package className="h-4 w-4" aria-hidden />
            Orders
          </NavLink>

          <ThemeToggle />

          <NotificationBell signedIn={Boolean(user)} />

          <Link
            to="/cart"
            aria-label={cartCount > 0 ? `Basket, ${cartCount} items` : 'Basket'}
            className="relative grid h-10 w-10 place-items-center rounded-full text-slate transition hover:bg-sand hover:text-ink"
          >
            <ShoppingBag className="h-5 w-5" aria-hidden />
            {cartCount > 0 ? (
              <span className="absolute -right-0.5 -top-0.5 grid h-5 min-w-5 place-items-center rounded-full bg-leaf px-1 text-[10px] font-bold text-white">
                {cartCount}
              </span>
            ) : null}
          </Link>

          {user ? (
            <div ref={accountRef} className="relative">
              <button
                type="button"
                onClick={() => setAccountOpen((value) => !value)}
                aria-expanded={accountOpen}
                className="flex items-center gap-2 rounded-full border border-hairline bg-surface py-1.5 pl-1.5 pr-3 text-sm font-medium text-ink transition hover:border-carrot"
              >
                <span className="grid h-7 w-7 place-items-center rounded-full bg-carrot-light text-xs font-bold text-carrot-dark">
                  {user.full_name.charAt(0).toUpperCase()}
                </span>
                <span className="hidden max-w-[7rem] truncate sm:inline">
                  {user.full_name.split(' ')[0]}
                </span>
                <ChevronDown className="h-3.5 w-3.5 text-slate" aria-hidden />
              </button>

              {accountOpen ? (
                <div className="absolute right-0 z-50 mt-2 w-56 animate-fade-up overflow-hidden rounded-card border border-hairline bg-surface shadow-lift">
                  <div className="border-b border-hairline px-4 py-3">
                    <p className="truncate text-sm font-semibold text-ink">{user.full_name}</p>
                    <p className="truncate text-xs text-slate">{user.email}</p>
                    {user.role === 'ADMIN' ? (
                      <span className="pill mt-2 bg-carrot-light text-carrot-dark">
                        Administrator
                      </span>
                    ) : null}
                  </div>
                  <MenuLink to="/profile" icon={<UserIcon className="h-4 w-4" />} onClick={() => setAccountOpen(false)}>
                    My profile
                  </MenuLink>
                  <MenuLink to="/orders" icon={<Package className="h-4 w-4" />} onClick={() => setAccountOpen(false)}>
                    My orders
                  </MenuLink>
                  {user.role === 'ADMIN' ? (
                    <MenuLink
                      to="/admin"
                      icon={<LayoutDashboard className="h-4 w-4" />}
                      onClick={() => setAccountOpen(false)}
                    >
                      Admin dashboard
                    </MenuLink>
                  ) : null}
                  <button
                    type="button"
                    onClick={() => {
                      logout()
                      setAccountOpen(false)
                      navigate('/')
                    }}
                    className="flex w-full items-center gap-2.5 px-4 py-2.5 text-left text-sm text-chilli transition hover:bg-danger-soft"
                  >
                    <LogOut className="h-4 w-4" aria-hidden />
                    Sign out
                  </button>
                </div>
              ) : null}
            </div>
          ) : (
            <Link to="/login" className="btn-primary btn-sm sm:px-5 sm:py-2.5 sm:text-sm">
              Sign in
            </Link>
          )}

          <button
            type="button"
            onClick={() => setMenuOpen((value) => !value)}
            aria-label="Menu"
            aria-expanded={menuOpen}
            className="grid h-10 w-10 place-items-center rounded-full text-slate transition hover:bg-sand sm:hidden"
          >
            {menuOpen ? <X className="h-5 w-5" aria-hidden /> : <Menu className="h-5 w-5" aria-hidden />}
          </button>
        </nav>
      </div>

      {/* mobile drawer */}
      {menuOpen ? (
        <div className="border-t border-hairline bg-surface px-4 py-4 sm:hidden">
          <form onSubmit={submitSearch}>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate" aria-hidden />
              <input
                value={term}
                onChange={(event) => setTerm(event.target.value)}
                placeholder="Search dishes or restaurants"
                className="input rounded-full pl-10"
              />
            </div>
          </form>
          <div className="mt-4 flex flex-col gap-1">
            <MobileLink to="/restaurants" onClick={() => setMenuOpen(false)}>
              All restaurants
            </MobileLink>
            <MobileLink to="/orders" onClick={() => setMenuOpen(false)}>
              My orders
            </MobileLink>
            <MobileLink to="/cart" onClick={() => setMenuOpen(false)}>
              Basket
            </MobileLink>
            {user?.role === 'ADMIN' ? (
              <MobileLink to="/admin" onClick={() => setMenuOpen(false)}>
                Admin dashboard
              </MobileLink>
            ) : null}
          </div>
          <label className="mt-4 block">
            <span className="label">Delivery area</span>
            <select value={area} onChange={(event) => setArea(event.target.value)} className="select">
              {AREAS.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
          </label>
        </div>
      ) : null}
    </header>
  )
}

function MenuLink({
  to,
  icon,
  children,
  onClick,
}: {
  to: string
  icon: React.ReactNode
  children: React.ReactNode
  onClick: () => void
}) {
  return (
    <Link
      to={to}
      onClick={onClick}
      className="flex items-center gap-2.5 px-4 py-2.5 text-sm text-ink transition hover:bg-sand"
    >
      <span className="text-slate">{icon}</span>
      {children}
    </Link>
  )
}

function MobileLink({
  to,
  children,
  onClick,
}: {
  to: string
  children: React.ReactNode
  onClick: () => void
}) {
  return (
    <Link
      to={to}
      onClick={onClick}
      className="rounded-xl px-3 py-2.5 text-sm font-medium text-ink transition hover:bg-sand"
    >
      {children}
    </Link>
  )
}
