export function moveId(ids: string[], draggedId: string, targetId: string): string[] {
  const from = ids.indexOf(draggedId)
  const to = ids.indexOf(targetId)
  if (from < 0 || to < 0 || from === to) return ids
  const next = [...ids]
  const [moved] = next.splice(from, 1)
  if (!moved) return ids
  next.splice(to, 0, moved)
  return next
}

/**
 * Apply a new order for one visible group while preserving the global
 * positions of every other ritual.
 */
export function applyGroupOrder(
  allIds: string[],
  oldGroupIds: string[],
  newGroupIds: string[]
): string[] {
  const slots: number[] = []
  oldGroupIds.forEach((id) => {
    const index = allIds.indexOf(id)
    if (index >= 0) slots.push(index)
  })
  if (slots.length !== newGroupIds.length) return allIds
  const next = [...allIds]
  slots.forEach((slot, index) => {
    const value = newGroupIds[index]
    if (value) next[slot] = value
  })
  return next
}
