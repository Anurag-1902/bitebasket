import {
  Activity,
  ArrowRight,
  CheckCircle2,
  Database,
  ExternalLink,
  Radio,
  RefreshCw,
  XCircle,
  Zap,
} from 'lucide-react'
import { useState } from 'react'

import { ErrorNote, LoadingBlock, StatTile } from '../../components/ui'
import { useArchitecture, useConsumerStats, useSystemHealth } from '../../hooks/useAdmin'
import { errorMessage } from '../../lib/api'
import { clockTime } from '../../lib/format'

/**
 * The Service Monitor.
 *
 * Everything on this page is live. The gateway probes each service's
 * readiness endpoint and reports what came back, so stopping a container
 * turns its row red within one refresh. That is the point of the page: it
 * makes independence and fault isolation visible rather than claimed.
 */
export default function ServiceMonitor() {
  const [intervalMs, setIntervalMs] = useState(5000)
  const health = useSystemHealth(intervalMs)
  const architecture = useArchitecture()
  const consumer = useConsumerStats()

  if (health.isLoading) return <LoadingBlock label="Probing the services" />

  return (
    <div className="space-y-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="section-title text-2xl">Service monitor</h1>
          <p className="section-subtitle">
            Live readiness probes through the API Gateway. Stop a container and
            watch its row change.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {[2000, 5000, 15000].map((value) => (
            <button
              key={value}
              type="button"
              onClick={() => setIntervalMs(value)}
              className={`chip ${intervalMs === value ? 'chip-active' : ''}`}
            >
              {value / 1000}s
            </button>
          ))}
          <button
            type="button"
            onClick={() => void health.refetch()}
            className="btn-secondary btn-sm"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${health.isFetching ? 'animate-spin' : ''}`}
              aria-hidden
            />
            Refresh
          </button>
        </div>
      </header>

      {health.isError ? (
        <ErrorNote
          message={errorMessage(
            health.error,
            'The API Gateway itself is unreachable. Is it running on port 8000?',
          )}
        />
      ) : null}

      {/* ----------------------------- summary ---------------------------- */}
      {health.data ? (
        <>
          <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
            <StatTile
              label="Overall"
              value={health.data.overall === 'healthy' ? 'Healthy' : 'Degraded'}
              caption={`Checked at ${clockTime(health.data.checked_at)}`}
              icon={<Activity className="h-5 w-5" aria-hidden />}
              tone={health.data.overall === 'healthy' ? 'leaf' : 'accent'}
            />
            <StatTile
              label="Services up"
              value={`${health.data.services.filter((s) => s.status === 'up').length} / ${health.data.services.length}`}
              caption="Probed independently, in parallel"
            />
            <StatTile
              label="Slowest probe"
              value={`${Math.max(
                0,
                ...health.data.services.map((s) => s.response_time_ms ?? 0),
              ).toFixed(0)} ms`}
              caption="Round trip from the gateway"
              icon={<Zap className="h-5 w-5" aria-hidden />}
            />
            <StatTile
              label="Events consumed"
              value={consumer.data?.events_processed ?? '—'}
              caption={
                consumer.isError
                  ? 'Notification service is stopped'
                  : 'By the notification service'
              }
              icon={<Radio className="h-5 w-5" aria-hidden />}
            />
          </div>

          {/* --------------------------- service rows -------------------------- */}
          <section>
            <h2 className="section-title text-lg">Microservices</h2>

            <div className="mt-4 grid gap-4 lg:grid-cols-2">
              {/* The gateway first: it is the one probing, so it is always up
                  if this page rendered at all. */}
              <article className="card border-l-4 border-l-carrot p-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="font-display text-base font-semibold text-ink">
                      {health.data.gateway.name}
                    </h3>
                    <p className="mt-0.5 text-xs text-slate">{health.data.gateway.role}</p>
                  </div>
                  <span className="pill bg-leaf-light text-leaf">
                    <CheckCircle2 className="h-3 w-3" aria-hidden />
                    up
                  </span>
                </div>

                <dl className="mt-4 grid grid-cols-2 gap-3 border-t border-hairline pt-4 text-xs">
                  <Pair label="Port" value={String(health.data.gateway.port)} />
                  <Pair label="Database" value="None, by design" />
                </dl>

                <a
                  href="http://localhost:8000/docs"
                  target="_blank"
                  rel="noreferrer"
                  className="btn-ghost btn-sm mt-3 -ml-3"
                >
                  Open Swagger
                  <ExternalLink className="h-3 w-3" aria-hidden />
                </a>
              </article>

              {health.data.services.map((service) => (
                <article
                  key={service.key}
                  className={`card border-l-4 p-5 ${
                    service.status === 'up'
                      ? 'border-l-leaf'
                      : service.status === 'degraded'
                        ? 'border-l-warn-solid'
                        : 'border-l-chilli'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="font-display text-base font-semibold text-ink">
                        {service.name}
                      </h3>
                      <p className="mt-0.5 text-xs text-slate">{service.role}</p>
                    </div>
                    <span
                      className={`pill ${
                        service.status === 'up'
                          ? 'bg-leaf-light text-leaf'
                          : service.status === 'degraded'
                            ? 'bg-warn-soft text-warn'
                            : 'bg-danger-soft text-chilli'
                      }`}
                    >
                      {service.status === 'up' ? (
                        <CheckCircle2 className="h-3 w-3" aria-hidden />
                      ) : (
                        <XCircle className="h-3 w-3" aria-hidden />
                      )}
                      {service.status}
                    </span>
                  </div>

                  <dl className="mt-4 grid grid-cols-2 gap-3 border-t border-hairline pt-4 text-xs">
                    <Pair label="Port" value={String(service.port)} />
                    <Pair
                      label="Response time"
                      value={
                        service.response_time_ms === null
                          ? 'no answer'
                          : `${service.response_time_ms} ms`
                      }
                    />
                    <Pair
                      label="Database"
                      value={service.database}
                      icon={<Database className="h-3 w-3" aria-hidden />}
                    />
                    <Pair
                      label="Connectivity"
                      value={service.database_status}
                      tone={
                        service.database_status === 'pass'
                          ? 'text-leaf'
                          : service.database_status === 'fail'
                            ? 'text-chilli'
                            : 'text-slate'
                      }
                    />
                    <Pair label="Last check" value={clockTime(service.last_checked)} />
                    <Pair label="Detail" value={service.detail || '—'} />
                  </dl>

                  <a
                    href={`http://localhost:${service.port}/docs`}
                    target="_blank"
                    rel="noreferrer"
                    className="btn-ghost btn-sm mt-3 -ml-3"
                  >
                    Open Swagger
                    <ExternalLink className="h-3 w-3" aria-hidden />
                  </a>
                </article>
              ))}
            </div>
          </section>
        </>
      ) : null}

      {/* ------------------------ fault isolation demo ---------------------- */}
      <section className="card p-6">
        <h2 className="section-title text-lg">Fault isolation, in one minute</h2>
        <p className="section-subtitle">
          The demonstration the course asks for. Run these in a terminal at the
          project root and keep this page open beside it.
        </p>

        <ol className="mt-5 space-y-4">
          {[
            {
              command: 'docker compose stop notification-service',
              effect:
                'Its row turns red here. The customer site keeps working: browsing, checkout and tracking are untouched, because nothing in the ordering path waits for notifications.',
            },
            {
              command: '# place two or three orders in the customer site',
              effect:
                'Each order confirms, gets a delivery partner and progresses normally. The events pile up in the durable queue notification-service.events instead of being lost.',
            },
            {
              command: 'docker compose start notification-service',
              effect:
                'It reconnects, drains the backlog and writes every missed notification. The counter above jumps, and the bell menu fills up.',
            },
          ].map((step, index) => (
            <li key={step.command} className="flex gap-4">
              <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-carrot-light text-xs font-bold text-carrot-dark">
                {index + 1}
              </span>
              <div className="min-w-0">
                <code className="block overflow-x-auto rounded-lg bg-ink px-3 py-2 font-mono text-xs text-cream">
                  {step.command}
                </code>
                <p className="mt-2 text-sm leading-relaxed text-slate">{step.effect}</p>
              </div>
            </li>
          ))}
        </ol>

        {consumer.data ? (
          <div className="mt-6 rounded-xl bg-sand p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate">
              Notification consumer
            </p>
            <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-4">
              <Pair label="Queue" value={consumer.data.queue} />
              <Pair label="Bindings" value={String(consumer.data.bound_event_types.length)} />
              <Pair label="Events processed" value={String(consumer.data.events_processed)} />
              <Pair label="Notifications stored" value={String(consumer.data.notifications_stored)} />
            </dl>
            <p className="mt-3 text-xs text-slate">
              Listening for: {consumer.data.bound_event_types.join(', ')}
            </p>
          </div>
        ) : null}

        <a
          href="http://localhost:15672"
          target="_blank"
          rel="noreferrer"
          className="btn-secondary btn-sm mt-5"
        >
          Open RabbitMQ management
          <ExternalLink className="h-3 w-3" aria-hidden />
        </a>
      </section>

      {/* --------------------------- wiring tables -------------------------- */}
      {architecture.data ? (
        <>
          <section>
            <h2 className="section-title text-lg">Synchronous calls</h2>
            <p className="section-subtitle">
              Request and response, over REST. Deliberately few.
            </p>

            <div className="table-wrap mt-4">
              <table className="table">
                <thead>
                  <tr>
                    <th>From</th>
                    <th>To</th>
                    <th>Why</th>
                  </tr>
                </thead>
                <tbody>
                  {architecture.data.synchronous_calls.map((call) => (
                    <tr key={`${call.from}-${call.to}`}>
                      <td className="whitespace-nowrap font-medium">{call.from}</td>
                      <td className="whitespace-nowrap">
                        <span className="inline-flex items-center gap-1.5">
                          <ArrowRight className="h-3.5 w-3.5 text-carrot" aria-hidden />
                          {call.to}
                        </span>
                      </td>
                      <td className="text-sm text-slate">{call.why}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section>
            <h2 className="section-title text-lg">Events</h2>
            <p className="section-subtitle">
              Published to the <code className="font-mono text-xs">bitebasket.events</code>{' '}
              topic exchange. A publisher does not know who listens.
            </p>

            <div className="table-wrap mt-4">
              <table className="table">
                <thead>
                  <tr>
                    <th>Event</th>
                    <th>Published by</th>
                    <th>Consumed by</th>
                    <th>Effect</th>
                  </tr>
                </thead>
                <tbody>
                  {architecture.data.events.map((event) => (
                    <tr key={event.event}>
                      <td className="whitespace-nowrap font-mono text-xs font-medium">
                        {event.event}
                      </td>
                      <td className="whitespace-nowrap text-sm">{event.publisher}</td>
                      <td className="text-sm">{event.consumers.join(', ')}</td>
                      <td className="text-sm text-slate">{event.effect}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      ) : null}
    </div>
  )
}

function Pair({
  label,
  value,
  icon,
  tone = 'text-ink',
}: {
  label: string
  value: string
  icon?: React.ReactNode
  tone?: string
}) {
  return (
    <div className="min-w-0">
      <dt className="text-[11px] font-semibold uppercase tracking-wide text-slate">{label}</dt>
      <dd className={`mt-0.5 flex items-center gap-1.5 truncate font-medium ${tone}`}>
        {icon}
        {value}
      </dd>
    </div>
  )
}
