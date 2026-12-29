import { useCallback, useMemo, useRef, useState } from 'react'
import { closeFamily, fullName } from './family/people.ts'
import { samples } from './family/samples/index.ts'
import { PersonSearch } from './PersonSearch.tsx'
import { TreeView, type TreeViewHandle } from './tree/TreeView.tsx'

export function App() {
  const [sampleId, setSampleId] = useState(() => samples.find(({ id }) => `#${id}` === location.hash)?.id ?? samples[0].id)
  const [selectedId, setSelectedId] = useState<string>()
  const [closeTo, setCloseTo] = useState<string>()
  const treeRef = useRef<TreeViewHandle>(null)

  const { family } = samples.find(({ id }) => id === sampleId)!
  const shown = useMemo(() => (closeTo ? closeFamily(family, closeTo) : family), [family, closeTo])
  const selected = family.people.find(({ id }) => id === selectedId)
  const centre = family.people.find(({ id }) => id === closeTo)

  const openSample = (id: string) => {
    history.replaceState(null, '', `#${id}`)
    setSampleId(id)
    setSelectedId(undefined)
    setCloseTo(undefined)
  }
  const toggleSelected = useCallback((id: string) => setSelectedId((current) => (current === id ? undefined : id)), [])
  const findPerson = (id: string) => {
    setSelectedId(id)
    if (shown.people.some((person) => person.id === id)) treeRef.current?.showPerson(id)
    else setCloseTo(undefined)
  }

  return (
    <div className="app">
      <header className="app-header">
        <h1>{family.name}</h1>
        <label className="sample-picker">
          <span>Sample</span>
          <select value={sampleId} onChange={(event) => openSample(event.target.value)}>
            {samples.map(({ id, label }) => (
              <option key={id} value={id}>{label}</option>
            ))}
          </select>
        </label>
        <PersonSearch people={family.people} onPick={findPerson} />
      </header>
      <main className="app-main">
        <div className="focus-bar">
          {centre ? (
            <p>Close family of <strong>{fullName(centre)}</strong></p>
          ) : (
            <p>{selected ? <strong>{fullName(selected)}</strong> : 'Choose someone to follow their lines'}</p>
          )}
          {selected && selectedId !== closeTo && (
            <button type="button" onClick={() => setCloseTo(selectedId)}>
              {centre ? `Close family of ${selected.givenName}` : 'Show only close family'}
            </button>
          )}
          {centre && <button type="button" onClick={() => setCloseTo(undefined)}>Show everyone</button>}
        </div>
        <TreeView ref={treeRef} family={shown} selectedId={selectedId} onSelect={toggleSelected} />
      </main>
    </div>
  )
}
