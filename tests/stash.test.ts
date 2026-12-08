import { describe, expect, it } from 'vitest'
import {
  borrowedSinceLabel,
  filterStash,
  groupStashByLocation,
  lastSeenLabel,
  stashMatches
} from '../src/shared/stash'
import type { StashItem } from '../src/shared/types'

const NOW = new Date(2026, 5, 18, 12, 0)

function item(overrides: Partial<StashItem> & Pick<StashItem, 'name' | 'location'>): StashItem {
  return {
    id: overrides.name.toLowerCase().replace(/\s+/g, '-'),
    container: '',
    note: '',
    image: null,
    lastSeenAt: NOW.toISOString(),
    borrowedBy: null,
    borrowedAt: null,
    createdAt: NOW.toISOString(),
    updatedAt: NOW.toISOString(),
    ...overrides
  }
}

const PASSPORT = item({
  name: 'Passport',
  location: 'Study',
  container: 'Fireproof box',
  note: 'Blue folder with birth certificates.',
  lastSeenAt: new Date(2026, 0, 2, 10, 0).toISOString()
})

const DRILL = item({
  name: 'Drill',
  location: 'Shed',
  container: 'Top shelf',
  borrowedBy: 'Sam',
  borrowedAt: new Date(2026, 5, 8, 10, 0).toISOString()
})

const TENT = item({
  name: 'Tent poles',
  location: 'Loft',
  container: 'Grey duffel',
  lastSeenAt: new Date(2026, 5, 17, 9, 0).toISOString()
})

describe('stash search', () => {
  it('matches every word across name, place, note and borrower', () => {
    expect(stashMatches(PASSPORT, 'blue study')).toBe(true)
    expect(stashMatches(PASSPORT, 'passport box')).toBe(true)
    expect(stashMatches(DRILL, 'sam')).toBe(true)
    expect(stashMatches(DRILL, 'sam loft')).toBe(false)
    expect(stashMatches(PASSPORT, '  ')).toBe(true)
  })

  it('filters by whether an item is here or lent out', () => {
    const items = [PASSPORT, DRILL, TENT]
    expect(filterStash(items, '', 'all')).toHaveLength(3)
    expect(filterStash(items, '', 'here').map((entry) => entry.name)).toEqual([
      'Passport',
      'Tent poles'
    ])
    expect(filterStash(items, '', 'lent').map((entry) => entry.name)).toEqual(['Drill'])
    expect(filterStash(items, 'loft', 'here').map((entry) => entry.name)).toEqual(['Tent poles'])
  })
})

describe('stash grouping and labels', () => {
  it('groups by location and sorts places and items alphabetically', () => {
    const groups = groupStashByLocation([TENT, DRILL, PASSPORT])
    expect(groups.map((group) => group.location)).toEqual(['Loft', 'Shed', 'Study'])
    expect(groups[2]?.items[0]?.name).toBe('Passport')
  })

  it('describes last seen and loan dates in plain language', () => {
    expect(lastSeenLabel(NOW.toISOString(), NOW)).toBe('Seen today')
    expect(lastSeenLabel(new Date(2026, 5, 17, 9, 0).toISOString(), NOW)).toBe('Seen yesterday')
    expect(lastSeenLabel(new Date(2026, 5, 4, 9, 0).toISOString(), NOW)).toBe('Seen 14 days ago')
    expect(lastSeenLabel(new Date(2026, 0, 2, 10, 0).toISOString(), NOW)).toBe('Seen 5 months ago')
    expect(borrowedSinceLabel(new Date(2026, 5, 8, 10, 0).toISOString(), NOW)).toBe(
      'Lent 10 days ago'
    )
    expect(borrowedSinceLabel(null, NOW)).toBe('Lent out')
  })
})
