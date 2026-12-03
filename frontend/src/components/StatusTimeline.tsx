import { Check, CircleDashed, X } from 'lucide-react'

import { clockTime, statusLabel } from '../lib/format'
import type { OrderStatus, StatusEvent } from '../types'

/** The path a healthy order walks. */
const HAPPY_PATH: OrderStatus[] = [
  'PENDING_PAYMENT',
  'CONFIRMED',
  'PREPARING',
  'READY_FOR_PICKUP',
  'OUT_FOR_DELIVERY',
  'DELIVERED',
]

const FAILED: OrderStatus[] = ['CANCELLED', 'PAYMENT_FAILED']

type Props = {
  status: OrderStatus
  history: StatusEvent[]
  orientation?: 'vertical' | 'horizontal'
}

export default function StatusTimeline({ status, history, orientation = 'vertical' }: Props) {
  const reached = new Map(history.map((event) => [event.status, event]))
  const stopped = FAILED.includes(status)

  // A cancelled order shows how far it got, then the stop, rather than
  // pretending the remaining steps are still coming.
  const steps = stopped
    ? [...HAPPY_PATH.filter((step) => reached.has(step)), status]
    : HAPPY_PATH

  const currentIndex = steps.indexOf(status)

  if (orientation === 'horizontal') {
    return (
      <ol className="flex items-start gap-1 overflow-x-auto pb-2">
        {steps.map((step, index) => {
          const state = stepState(index, currentIndex, stopped, step)
          return (
            <li key={step} className="flex min-w-[110px] flex-1 flex-col items-center gap-2">
              <div className="flex w-full items-center">
                <span className={`h-0.5 flex-1 ${index === 0 ? 'bg-transparent' : connector(state)}`} />
                <Marker state={state} />
                <span
                  className={`h-0.5 flex-1 ${
                    index === steps.length - 1 ? 'bg-transparent' : connector(state)
                  }`}
                />
              </div>
              <div className="text-center">
                <p className={`text-xs font-semibold ${labelTone(state)}`}>{statusLabel(step)}</p>
                {reached.get(step) ? (
                  <p className="text-[11px] text-slate">{clockTime(reached.get(step)!.created_at)}</p>
                ) : null}
              </div>
            </li>
          )
        })}
      </ol>
    )
  }

  return (
    <ol className="space-y-0">
      {steps.map((step, index) => {
        const state = stepState(index, currentIndex, stopped, step)
        const event = reached.get(step)
        const last = index === steps.length - 1
        return (
          <li key={step} className="flex gap-4">
            <div className="flex flex-col items-center">
              <Marker state={state} />
              {!last ? <span className={`w-0.5 flex-1 ${connector(state)}`} /> : null}
            </div>
            <div className={`pb-6 ${last ? 'pb-0' : ''}`}>
              <p className={`text-sm font-semibold ${labelTone(state)}`}>{statusLabel(step)}</p>
              {event ? (
                <>
                  <p className="mt-0.5 text-sm text-slate">{event.note}</p>
                  <p className="mt-0.5 text-xs text-slate">
                    {clockTime(event.created_at)} · via {event.source}
                  </p>
                </>
              ) : (
                <p className="mt-0.5 text-sm text-slate">Not yet</p>
              )}
            </div>
          </li>
        )
      })}
    </ol>
  )
}

type State = 'done' | 'current' | 'pending' | 'failed'

function stepState(
  index: number,
  currentIndex: number,
  stopped: boolean,
  step: OrderStatus,
): State {
  if (stopped && FAILED.includes(step)) return 'failed'
  if (index < currentIndex) return 'done'
  if (index === currentIndex) return 'current'
  return 'pending'
}

function Marker({ state }: { state: State }) {
  if (state === 'failed') {
    return (
      <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-chilli text-white">
        <X className="h-4 w-4" aria-hidden />
      </span>
    )
  }
  if (state === 'done') {
    return (
      <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-leaf text-white">
        <Check className="h-4 w-4" aria-hidden />
      </span>
    )
  }
  if (state === 'current') {
    return (
      <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-carrot text-white ring-4 ring-carrot-light">
        <CircleDashed className="h-4 w-4 animate-spin" aria-hidden />
      </span>
    )
  }
  return (
    <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full border-2 border-hairline bg-surface">
      <span className="h-2 w-2 rounded-full bg-hairline" />
    </span>
  )
}

function connector(state: State) {
  if (state === 'done') return 'bg-leaf'
  if (state === 'failed') return 'bg-chilli'
  if (state === 'current') return 'bg-carrot'
  return 'bg-hairline'
}

function labelTone(state: State) {
  if (state === 'failed') return 'text-chilli'
  if (state === 'done') return 'text-leaf'
  if (state === 'current') return 'text-carrot-dark'
  return 'text-slate'
}
