import { type ReactNode, useMemo, useRef, useState } from 'react'
import { closeFamily, fullName } from '../family/people.ts'
import type { Family, Person } from '../family/types.ts'
import type { FamilyLink } from '../person/LinkDialog.tsx'
import { PersonPanel } from '../person/PersonPanel.tsx'
import { PersonSearch } from '../PersonSearch.tsx'
import { TreeView, type TreeViewHandle } from './TreeView.tsx'

interface TreeWorkspaceProps {
  family: Family
  selectedId?: string
  onSelect: (id: string | undefined) => void
  /** Links and account buttons above the title. */
  navigation: ReactNode
  /** Beside the title. */
  controls?: ReactNode
  /** In the bar above the tree. */
  treeActions?: ReactNode
  personActions: (person: Person) => ReactNode
  onChangeLink?: (link: FamilyLink) => void
  /** Shown in place of a tree nobody is in yet. */
  empty?: ReactNode
}

/** A tree with its search, the chosen person's details, and the close family view. */
export function TreeWorkspace({ family, selectedId, onSelect, navigation, controls, treeActions, personActions, onChangeLink, empty }: TreeWorkspaceProps) {
  const [closeTo, setCloseTo] = useState<string>()
  const treeRef = useRef<TreeViewHandle>(null)
  const selected = family.people.find(({ id }) => id === selectedId)
  const centre = family.people.find(({ id }) => id === closeTo)
  const shown = useMemo(() => (centre ? closeFamily(family, centre.id) : family), [family, centre])

  const showPerson = (id: string) => {
    onSelect(id)
    if (shown.people.some((person) => person.id === id)) treeRef.current?.showPerson(id)
    else setCloseTo(undefined)
  }

  return (
    <div className="app">
      <nav className="app-nav">{navigation}</nav>
      <header className="app-header">
        <h1>{family.name}</h1>
        {controls}
        <PersonSearch people={family.people} onPick={showPerson} />
      </header>
      <main className="app-main">
        <div className="focus-bar">
          {centre ? (
            <p>Close family of <strong>{fullName(centre)}</strong></p>
          ) : (
            <p>{empty && family.people.length === 0 ? 'Nobody here yet' : 'Choose someone to see their family'}</p>
          )}
          {centre && <button type="button" className="link-button" onClick={() => setCloseTo(undefined)}>Show everyone</button>}
          {treeActions && <div className="tree-actions">{treeActions}</div>}
        </div>
        {empty && family.people.length === 0 ? (
          empty
        ) : (
          <div className="tree-and-person">
            <TreeView
              ref={treeRef}
              family={shown}
              viewKey={centre?.id ?? ''}
              selectedId={selected?.id}
              onSelect={(id) => onSelect(id === selectedId ? undefined : id)}
            />
            {selected && (
              <PersonPanel
                key={selected.id}
                family={family}
                person={selected}
                onSelect={showPerson}
                onChangeLink={onChangeLink}
                onClose={() => onSelect(undefined)}
                actions={
                  <>
                    {personActions(selected)}
                    {selected.id !== centre?.id && (
                      <button type="button" className="link-button" onClick={() => setCloseTo(selected.id)}>Show only close family</button>
                    )}
                  </>
                }
              />
            )}
          </div>
        )}
      </main>
    </div>
  )
}
