import { format } from 'date-fns'
import {
  CalendarDays,
  Flame,
  Percent,
  Sparkles,
  Star,
  Trophy
} from 'lucide-react'
import { fromDateKey, toDateKey } from '@shared/date'
import { buildRhythm, computeHistoryStats, computeRitualStreak } from '@shared/streaks'
import { WEEKDAY_LABELS, type DayStat } from '@shared/types'
import { useApp } from '../state/AppContext'
import { ritualIcon } from '../lib/icons'

function levelFor(stat: DayStat): number {
  if (stat.scheduled === 0 || stat.ratio === 0) return 0
  if (stat.ratio < 0.34) return 1
  if (stat.ratio < 0.67) return 2
  if (stat.ratio < 1) return 3
  return 4
}

export function History({ onNavigateToday }: { onNavigateToday: () => void }) {
  const { snapshot, now } = useApp()
  if (!snapshot) return null

  const stats = computeHistoryStats(snapshot.rituals, snapshot.completions, now)
  const rhythm = buildRhythm(snapshot.rituals, snapshot.completions, now, 30)
  const leading = rhythm[0] ? fromDateKey(rhythm[0].dateKey).getDay() : 0
  const cells: Array<DayStat | null> = [
    ...Array.from({ length: leading }, () => null),
    ...rhythm
  ]
  const recent = [...rhythm]
    .reverse()
    .filter((day) => day.scheduled > 0)
    .slice(0, 8)
  const todayKeyValue = toDateKey(now)

  const ritualStreaks = snapshot.rituals
    .filter((ritual) => !ritual.deletedAt && !ritual.archivedAt)
    .map((ritual) => ({
      ritual,
      streak: computeRitualStreak(ritual, snapshot.completions, now)
    }))
    .filter((entry) => entry.streak > 0)
    .sort((a, b) => b.streak - a.streak)
    .slice(0, 6)

  return (
    <div className="history-screen">
      <header className="screen-head">
        <div className="screen-head__copy">
          <p className="eyebrow">A record of keeping</p>
          <h1 className="display screen-title">History</h1>
          <p className="screen-sub">
            Not a scoreboard — just a gentle record of the days you showed up.
          </p>
        </div>
        <span className="history-mark" aria-hidden="true">
          <CalendarDays size={18} strokeWidth={1.6} />
        </span>
      </header>

      <div className="stat-grid">
        <article className="stat-card">
          <span className="stat-card__icon">
            <Flame size={14} strokeWidth={1.8} />
          </span>
          <span className="stat-card__label">Current streak</span>
          <span className="stat-card__value tabular">
            {stats.currentStreak}
            <small>{stats.currentStreak === 1 ? 'day' : 'days'}</small>
          </span>
          <span className="stat-card__hint">Today counts once it is kept.</span>
        </article>
        <article className="stat-card">
          <span className="stat-card__icon">
            <Trophy size={14} strokeWidth={1.8} />
          </span>
          <span className="stat-card__label">Longest streak</span>
          <span className="stat-card__value tabular">
            {stats.longestStreak}
            <small>{stats.longestStreak === 1 ? 'day' : 'days'}</small>
          </span>
          <span className="stat-card__hint">Your kindest run so far.</span>
        </article>
        <article className="stat-card">
          <span className="stat-card__icon">
            <Star size={14} strokeWidth={1.8} />
          </span>
          <span className="stat-card__label">Perfect days</span>
          <span className="stat-card__value tabular">
            {stats.perfectDays}
            <small>{stats.perfectDays === 1 ? 'day' : 'days'}</small>
          </span>
          <span className="stat-card__hint">Every ritual kept, all day.</span>
        </article>
        <article className="stat-card">
          <span className="stat-card__icon">
            <Percent size={14} strokeWidth={1.8} />
          </span>
          <span className="stat-card__label">Last 30 days</span>
          <span className="stat-card__value tabular">
            {Math.round(stats.completionRate * 100)}
            <small>%</small>
          </span>
          <span className="stat-card__hint">
            {stats.completedTotal} kept of {stats.scheduledTotal} asked.
          </span>
        </article>
      </div>

      {stats.completedTotal === 0 ? (
        <div className="empty-card">
          <span className="empty-card__mark" aria-hidden="true">
            <Sparkles size={20} strokeWidth={1.6} />
          </span>
          <h2 className="empty-card__title">History begins with one kept thing.</h2>
          <p className="empty-card__text">
            Check off a ritual today and it will appear here. Nothing else is needed.
          </p>
          <div className="empty-card__actions">
            <button type="button" className="btn btn--primary" onClick={onNavigateToday}>
              Go to Today
            </button>
          </div>
        </div>
      ) : (
        <>
          <section className="panel rhythm-panel" aria-label="Thirty day rhythm">
            <header className="panel__head">
              <div>
                <h2 className="panel__title">The last thirty days</h2>
                <p className="panel__sub">Darker means more kept. A hollow cell is a day with nothing planned.</p>
              </div>
              <span className="rhythm-legend" aria-hidden="true">
                <span>Less</span>
                <i data-level="0" />
                <i data-level="1" />
                <i data-level="2" />
                <i data-level="3" />
                <i data-level="4" />
                <span>More</span>
              </span>
            </header>

            <div className="heatmap" role="grid" aria-label="Completion rhythm for the last thirty days">
              <div className="heatmap__weekdays" aria-hidden="true">
                {WEEKDAY_LABELS.map((label, index) => (
                  <span key={`${label}-${index}`}>{label}</span>
                ))}
              </div>
              <div className="heatmap__grid">
                {cells.map((stat, index) => {
                  if (!stat) return <span key={`blank-${index}`} className="heat-cell heat-cell--blank" />
                  const date = fromDateKey(stat.dateKey)
                  const label = `${format(date, 'EEEE d MMMM')} — ${
                    stat.scheduled === 0
                      ? 'nothing planned'
                      : `${stat.completed} of ${stat.scheduled} kept`
                  }`
                  return (
                    <span
                      key={stat.dateKey}
                      className="heat-cell"
                      data-level={levelFor(stat)}
                      data-empty={stat.scheduled === 0 ? 'true' : 'false'}
                      data-perfect={stat.perfect ? 'true' : 'false'}
                      data-today={stat.dateKey === todayKeyValue ? 'true' : 'false'}
                      title={label}
                      role="gridcell"
                      aria-label={label}
                    />
                  )
                })}
              </div>
            </div>
          </section>

          <div className="history-columns">
            <section className="panel" aria-label="Recent days">
              <header className="panel__head">
                <div>
                  <h2 className="panel__title">Recent days</h2>
                  <p className="panel__sub">A handful of days, as they actually went.</p>
                </div>
              </header>
              <ul className="day-list">
                {recent.map((day) => {
                  const date = fromDateKey(day.dateKey)
                  const isToday = day.dateKey === todayKeyValue
                  return (
                    <li className="day-row" key={day.dateKey}>
                      <span className="day-row__date">
                        <strong>{isToday ? 'Today' : format(date, 'EEE')}</strong>
                        <span>{format(date, 'd MMM')}</span>
                      </span>
                      <span className="day-row__bar" aria-hidden="true">
                        <i style={{ width: `${Math.round(day.ratio * 100)}%` }} />
                      </span>
                      <span className="day-row__count tabular">
                        {day.completed}/{day.scheduled}
                      </span>
                      {day.perfect && (
                        <span className="day-row__badge">
                          <Sparkles size={10} strokeWidth={2} />
                          Perfect
                        </span>
                      )}
                      {!day.perfect && day.skipped > 0 && (
                        <span className="day-row__skip">{day.skipped} skipped</span>
                      )}
                    </li>
                  )
                })}
              </ul>
            </section>

            <section className="panel" aria-label="Ritual streaks">
              <header className="panel__head">
                <div>
                  <h2 className="panel__title">Quiet runs</h2>
                  <p className="panel__sub">The rituals you have kept most consistently.</p>
                </div>
              </header>
              {ritualStreaks.length === 0 ? (
                <p className="panel__empty">
                  No runs going just yet. One kept ritual starts one.
                </p>
              ) : (
                <ul className="streak-list">
                  {ritualStreaks.map(({ ritual, streak }) => {
                    const Icon = ritualIcon(ritual.icon)
                    return (
                      <li className="streak-row" key={ritual.id}>
                        <span className="streak-row__icon" aria-hidden="true">
                          <Icon size={15} strokeWidth={1.7} />
                        </span>
                        <span className="streak-row__title">{ritual.title}</span>
                        <span className="streak-row__count tabular">
                          <Flame size={11} strokeWidth={1.8} />
                          {streak}
                        </span>
                      </li>
                    )
                  })}
                </ul>
              )}
              <p className="panel__note">
                A missed day pauses a run. It does not erase the keeping that came before it.
              </p>
            </section>
          </div>
        </>
      )}
    </div>
  )
}
