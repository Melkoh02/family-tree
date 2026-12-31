const VIEWS = [
  { id: 'tree', label: 'Tree' },
  { id: 'list', label: 'List' },
  { id: 'dates', label: 'Dates' },
  { id: 'timeline', label: 'Timeline' },
  { id: 'fan', label: 'Fan' },
  { id: 'web', label: 'Web' },
] as const

export type View = (typeof VIEWS)[number]['id']

/** Different ways to see the same family. */
export function ViewTabs({ view, onChange }: { view: View | 'related'; onChange: (view: View) => void }) {
  return (
    <nav className="view-tabs" aria-label="Ways to see this family">
      {VIEWS.map(({ id, label }) => (
        <button key={id} type="button" aria-current={id === view ? 'page' : undefined} onClick={() => onChange(id)}>{label}</button>
      ))}
    </nav>
  )
}
