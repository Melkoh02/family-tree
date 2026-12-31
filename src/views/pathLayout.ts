import type { PathStep } from '../family/relationship.ts'

export interface PlacedStep extends PathStep {
  column: number
  row: number
}

/** Puts parents above children. The way moves to the next column wherever it turns, so that no two people share a place. */
export function layoutPath(path: PathStep[]): PlacedStep[] {
  let [column, row] = [0, 0]
  const placed = path.map((step, i): PlacedStep => {
    const next = path[i + 1]?.via
    const previous = path[i - 1]?.via
    const turnsHere = step.via && next && step.via !== next && step.via !== 'partner' && next !== 'partner'
    const turnedBefore = previous && step.via && previous !== step.via && previous !== 'partner' && step.via !== 'partner'
    if (step.via === 'partner' || turnsHere || turnedBefore) column++
    row += step.via === 'parent' ? -1 : step.via === 'child' ? 1 : 0
    return { ...step, column, row }
  })
  const top = Math.min(...placed.map((step) => step.row))
  return placed.map((step) => ({ ...step, row: step.row - top }))
}
