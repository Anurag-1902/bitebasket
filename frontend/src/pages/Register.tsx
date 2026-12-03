import { ArrowLeft, Loader2, UserPlus } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'

import FoodArt from '../components/FoodArt'
import Logo from '../components/Logo'
import ThemeToggle from '../components/ThemeToggle'
import { ErrorNote, Field } from '../components/ui'
import { errorMessage } from '../lib/api'
import { useAuth } from '../store/auth'

export default function Register() {
  const navigate = useNavigate()
  const register = useAuth((state) => state.register)

  const [form, setForm] = useState({ full_name: '', email: '', phone: '', password: '' })
  const [busy, setBusy] = useState(false)
  const [failure, setFailure] = useState<string | null>(null)

  function update(field: keyof typeof form) {
    return (event: React.ChangeEvent<HTMLInputElement>) =>
      setForm((current) => ({ ...current, [field]: event.target.value }))
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    setBusy(true)
    setFailure(null)
    try {
      await register({
        full_name: form.full_name.trim(),
        email: form.email.trim(),
        phone: form.phone.trim() || undefined,
        password: form.password,
      })
      navigate('/', { replace: true })
    } catch (error) {
      setFailure(errorMessage(error, 'Could not create your account.'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="relative grid min-h-dvh lg:grid-cols-2">
      <ThemeToggle className="absolute right-4 top-4 z-10" />
      <div className="flex flex-col justify-center px-6 py-12 sm:px-12">
        <div className="mx-auto w-full max-w-md">
          <Link to="/" className="inline-block">
            <Logo />
          </Link>

          <h1 className="mt-10 font-display text-3xl font-bold text-ink">Create your account</h1>
          <p className="mt-2 text-sm text-slate">
            It takes a minute, and then your addresses are saved for next time.
          </p>

          <form onSubmit={submit} className="mt-8 space-y-5">
            <Field label="Full name">
              <input
                required
                minLength={2}
                autoComplete="name"
                value={form.full_name}
                onChange={update('full_name')}
                placeholder="Ananya Rao"
                className="input"
              />
            </Field>

            <Field label="Email">
              <input
                type="email"
                required
                autoComplete="email"
                value={form.email}
                onChange={update('email')}
                placeholder="you@example.com"
                className="input"
              />
            </Field>

            <Field label="Phone" hint="Optional. Riders use it if they cannot find the door.">
              <input
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                value={form.phone}
                onChange={update('phone')}
                placeholder="9845012345"
                className="input"
              />
            </Field>

            <Field label="Password" hint="At least six characters.">
              <input
                type="password"
                required
                minLength={6}
                autoComplete="new-password"
                value={form.password}
                onChange={update('password')}
                placeholder="••••••••"
                className="input"
              />
            </Field>

            {failure ? <ErrorNote message={failure} /> : null}

            <button type="submit" disabled={busy} className="btn-primary w-full">
              {busy ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
              ) : (
                <UserPlus className="h-4 w-4" aria-hidden />
              )}
              Create account
            </button>
          </form>

          <p className="mt-6 text-xs leading-relaxed text-slate">
            New accounts are always customers. The administrator account is
            created by the user service's seed, so the role cannot be chosen
            from this form.
          </p>

          <p className="mt-6 text-sm text-slate">
            Already have an account?{' '}
            <Link to="/login" className="font-semibold text-carrot-dark hover:underline">
              Sign in
            </Link>
          </p>

          <Link to="/" className="btn-ghost btn-sm mt-4 -ml-3">
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden />
            Back to the site
          </Link>
        </div>
      </div>

      <aside className="hero-glow relative hidden items-center justify-center bg-sand lg:flex">
        <div className="grid w-full max-w-lg grid-cols-2 gap-5 p-12">
          {(['burger', 'noodles', 'salad', 'icecream'] as const).map((key, index) => (
            <div key={key} className={`card overflow-hidden ${index % 2 === 1 ? 'mt-10' : ''}`}>
              <div className="h-44">
                <FoodArt imageKey={key} name={key} />
              </div>
            </div>
          ))}
        </div>
      </aside>
    </div>
  )
}
