import { Link } from 'react-router-dom'

import Logo from './Logo'

const COLUMNS = [
  {
    heading: 'Explore',
    links: [
      { label: 'All restaurants', to: '/restaurants' },
      { label: 'My orders', to: '/orders' },
      { label: 'Basket', to: '/cart' },
    ],
  },
  {
    heading: 'Account',
    links: [
      { label: 'Sign in', to: '/login' },
      { label: 'Create an account', to: '/register' },
      { label: 'Profile', to: '/profile' },
    ],
  },
]

/* Links to the running services, so an evaluator can open any service's
   own Swagger page straight from the site. */
const SERVICE_DOCS = [
  { label: 'API Gateway', url: 'http://localhost:8000/docs' },
  { label: 'User', url: 'http://localhost:8001/docs' },
  { label: 'Restaurant', url: 'http://localhost:8002/docs' },
  { label: 'Order', url: 'http://localhost:8003/docs' },
  { label: 'Payment', url: 'http://localhost:8004/docs' },
  { label: 'Delivery', url: 'http://localhost:8005/docs' },
  { label: 'Notification', url: 'http://localhost:8006/docs' },
  { label: 'RabbitMQ', url: 'http://localhost:15672' },
]

export default function Footer() {
  return (
    <footer className="mt-20 border-t border-hairline bg-sand">
      <div className="shell grid gap-10 py-12 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <Logo />
          <p className="mt-3 max-w-xs text-sm leading-relaxed text-slate">
            Good food, delivered to your door. Built as a microservices
            architecture coursework project.
          </p>
        </div>

        {COLUMNS.map((column) => (
          <div key={column.heading}>
            <h3 className="text-xs font-semibold uppercase tracking-wide text-ink">
              {column.heading}
            </h3>
            <ul className="mt-3 space-y-2">
              {column.links.map((link) => (
                <li key={link.to}>
                  <Link to={link.to} className="text-sm text-slate transition hover:text-carrot-dark">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}

        <div>
          <h3 className="text-xs font-semibold uppercase tracking-wide text-ink">
            Service documentation
          </h3>
          <ul className="mt-3 flex flex-wrap gap-x-3 gap-y-2">
            {SERVICE_DOCS.map((doc) => (
              <li key={doc.url}>
                <a
                  href={doc.url}
                  target="_blank"
                  rel="noreferrer"
                  className="text-sm text-slate underline-offset-2 transition hover:text-carrot-dark hover:underline"
                >
                  {doc.label}
                </a>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="border-t border-hairline">
        <div className="shell flex flex-col gap-1 py-5 text-xs text-slate sm:flex-row sm:items-center sm:justify-between">
          <p>BiteBasket · an academic project. Restaurants and payments are fictional.</p>
          <p>Seven services · PostgreSQL and SQLite · RabbitMQ · Docker Compose</p>
        </div>
      </div>
    </footer>
  )
}
