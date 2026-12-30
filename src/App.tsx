import { type ReactNode, useCallback, useMemo, useRef, useState } from 'react'
import type { Avatar } from './avatar/avatar.ts'
import { AvatarEditor } from './avatar/AvatarEditor.tsx'
import { closeFamily, fullName } from './family/people.ts'
import { samples } from './family/samples/index.ts'
import { PersonSearch } from './PersonSearch.tsx'
import { TreeView, type TreeViewHandle } from './tree/TreeView.tsx'

/** The tree trial. `account` goes in the header, for signing in or out. */
export function App({ account }: { account?: ReactNode }) {
  const [sampleId, setSampleId] = useState(() => samples.find(({ id }) => `#${id}` === location.hash)?.id ?? samples[0].id)
  const [selectedId, setSelectedId] = useState<string>()
  const [closeTo, setCloseTo] = useState<string>()
  /** Avatars changed since the page opened, by person, for each sample. */
  const [changedAvatars, setChangedAvatars] = useState<Record<string, Record<string, Avatar | undefined>>>({})
  const [isEditingAvatar, setIsEditingAvatar] = useState(false)
  const treeRef = useRef<TreeViewHandle>(null)

  const family = useMemo(() => {
    const { family: sample } = samples.find(({ id }) => id === sampleId)!
    const changes = changedAvatars[sampleId] ?? {}
    return { ...sample, people: sample.people.map((person) => (person.id in changes ? { ...person, avatar: changes[person.id] } : person)) }
  }, [sampleId, changedAvatars])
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

  const saveAvatar = (avatar: Avatar | undefined) => {
    setChangedAvatars((current) => ({ ...current, [sampleId]: { ...current[sampleId], [selectedId!]: avatar } }))
    setIsEditingAvatar(false)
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
        {account}
      </header>
      <main className="app-main">
        <div className="focus-bar">
          {centre ? (
            <p>Close family of <strong>{fullName(centre)}</strong></p>
          ) : (
            <p>{selected ? <strong>{fullName(selected)}</strong> : 'Choose someone to follow their lines'}</p>
          )}
          {selected && (
            <button type="button" className="link-button" onClick={() => setIsEditingAvatar(true)}>
              {selected.avatar ? 'Change avatar' : 'Add avatar'}
            </button>
          )}
          {selected && selectedId !== closeTo && (
            <button type="button" className="link-button" onClick={() => setCloseTo(selectedId)}>
              {centre ? `Close family of ${selected.givenName}` : 'Show only close family'}
            </button>
          )}
          {centre && <button type="button" className="link-button" onClick={() => setCloseTo(undefined)}>Show everyone</button>}
        </div>
        <TreeView ref={treeRef} family={shown} viewKey={`${sampleId}/${closeTo ?? ''}`} selectedId={selectedId} onSelect={toggleSelected} />
      </main>
      {isEditingAvatar && selected && <AvatarEditor person={selected} onSave={saveAvatar} onClose={() => setIsEditingAvatar(false)} />}
    </div>
  )
}
