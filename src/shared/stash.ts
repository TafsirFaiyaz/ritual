import { differenceInCalendarDays } from 'date-fns'
import type { StashItem } from './types'

export type StashFilter = 'all' | 'here' | 'lent'

export interface StashGroup {
  location: string
  items: StashItem[]
}

/** Every word must appear somewhere, so “blue loft” finds a blue box in the loft. */
export function stashMatches(item: StashItem, query: string): boolean {
  const tokens = query.trim().toLowerCase().split(/\s+/).filter(Boolean)
  if (tokens.length === 0) return true
  const haystack = [
    item.name,
    item.location,
    item.container,
    item.note,
    item.borrowedBy ?? ''
  ]
    .join(' ')
    .toLowerCase()
  return tokens.every((token) => haystack.includes(token))
}

export function filterStash(
  items: StashItem[],
  query: string,
  filter: StashFilter = 'all'
): StashItem[] {
  return items.filter((item) => {
    if (filter === 'here' && item.borrowedBy) return false
    if (filter === 'lent' && !item.borrowedBy) return false
    return stashMatches(item, query)
  })
}

export function groupStashByLocation(items: StashItem[]): StashGroup[] {
  const groups = new Map<string, StashItem[]>()
  for (const item of items) {
    const location = item.location.trim() || 'Somewhere'
    const bucket = groups.get(location)
    if (bucket) bucket.push(item)
    else groups.set(location, [item])
  }
  return [...groups.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([location, group]) => ({
      location,
      items: [...group].sort((a, b) => a.name.localeCompare(b.name))
    }))
}

function relativeDays(iso: string, now: Date): number {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return 0
  return Math.max(0, differenceInCalendarDays(now, date))
}

export function lastSeenLabel(iso: string, now: Date = new Date()): string {
  const days = relativeDays(iso, now)
  if (days === 0) return 'Seen today'
  if (days === 1) return 'Seen yesterday'
  if (days < 30) return `Seen ${days} days ago`
  const months = Math.floor(days / 30)
  if (months < 12) return `Seen ${months} month${months === 1 ? '' : 's'} ago`
  const years = Math.floor(days / 365)
  return `Seen ${years} year${years === 1 ? '' : 's'} ago`
}

export function borrowedSinceLabel(iso: string | null, now: Date = new Date()): string {
  if (!iso) return 'Lent out'
  const days = relativeDays(iso, now)
  if (days === 0) return 'Lent today'
  if (days === 1) return 'Lent yesterday'
  if (days < 30) return `Lent ${days} days ago`
  const months = Math.floor(days / 30)
  if (months < 12) return `Lent ${months} month${months === 1 ? '' : 's'} ago`
  const years = Math.floor(days / 365)
  return `Lent ${years} year${years === 1 ? '' : 's'} ago`
}
