import type { JournalEntry } from './types'

export function journalForDate(
  entries: JournalEntry[],
  dateKey: string
): JournalEntry | null {
  return entries.find((entry) => entry.dateKey === dateKey) ?? null
}

export function sortJournalEntries(entries: JournalEntry[]): JournalEntry[] {
  return [...entries].sort((a, b) => b.dateKey.localeCompare(a.dateKey))
}

export function journalWordCount(body: string): number {
  const trimmed = body.trim()
  if (!trimmed) return 0
  return trimmed.split(/\s+/).length
}

export function journalExcerpt(body: string, maxLength = 130): string {
  const clean = body.replace(/\s+/g, ' ').trim()
  if (clean.length <= maxLength) return clean
  return `${clean.slice(0, maxLength).trimEnd()}…`
}
