import { type ReactNode, useMemo, useRef, useState } from 'react'
import { closeFamily, fullName } from '../family/people.ts'
import type { Family, Person } from '../family/types.ts'
import type { FamilyLink } from '../person/LinkDialog.tsx'
import { PersonPanel } from '../person/PersonPanel.tsx'
import { PersonSearch } from '../PersonSearch.tsx'
import { DatesView } from '../views/DatesView.tsx'
import { FanView } from '../views/FanView.tsx'
import { type Filter, ListView } from '../views/ListView.tsx'
import { RelatedView } from '../views/RelatedView.tsx'
import { TimelineView } from '../views/TimelineView.tsx'
import { type View, ViewTabs } from '../views/ViewTabs.tsx'
import { WebView } from '../views/WebView.tsx'
import '../views/views.css'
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
  /** These two are left out when the family can't be changed. */
  onEdit?: (id: string) => void
  onAddParent?: (childId: string) => void
  /** Shown in place of a tree nobody is in yet. */
  empty?: ReactNode
}

/** A family with its search, the ways to see it, and the chosen person's details. */
export function TreeWorkspace({ family, selectedId, onSelect, navigation, controls, treeActions, personActions, onChangeLink, onEdit, onAddParent, empty }: TreeWorkspaceProps) {
  const [view, setView] = useState<View | 'related'>('tree')
  const [listFilter, setListFilter] = useState<Filter>()
  const [relatedFrom, setRelatedFrom] = useState<string>()
  /** Who the fan and a large web are about. */
  const [focusId, setFocusId] = useState<string>()
  const [closeTo, setCloseTo] = useState<string>()
  const treeRef = useRef<TreeViewHandle>(null)
  const selected = family.people.find(({ id }) => id === selectedId)
  const centre = family.people.find(({ id }) => id === closeTo)
  const shown = useMemo(() => (centre ? closeFamily(family, centre.id) : family), [family, centre])

  const isEmpty = empty !== undefined && family.people.length === 0
  const toggle = (id: string) => onSelect(id === selectedId ? undefined : id)

  const showPerson = (id: string) => {
    onSelect(id)
    if (view === 'web') setFocusId(id)
    if (shown.people.some((person) => person.id === id)) treeRef.current?.showPerson(id)
    else setCloseTo(undefined)
  }

  const showRelated = (from?: string) => {
    setRelatedFrom(from)
    setView('related')
  }

  return (
    <div className="app">
      <nav className="app-nav">{navigation}</nav>
      <header className="app-header">
        <h1>{family.name}</h1>
        {controls}
        <PersonSearch people={family.people} onPick={(id) => {
          setFocusId(id)
          showPerson(id)
        }} />
      </header>
      <main className="app-main">
        <div className="focus-bar">
          {isEmpty ? <p>Nobody here yet</p> : (
            <ViewTabs
              view={view}
              onChange={(next) => {
                setListFilter(undefined)
                setView(next)
              }}
            />
          )}
          {(family.people.length > 1 || treeActions) && (
            <div className="tree-actions">
              {family.people.length > 1 && <button type="button" className="link-button" aria-pressed={view === 'related'} onClick={() => showRelated(selected?.id)}>How are they related?</button>}
              {treeActions}
            </div>
          )}
        </div>
        {view === 'tree' && centre && (
          <div className="focus-bar">
            <p>Close family of <strong>{fullName(centre)}</strong></p>
            <button type="button" className="link-button" onClick={() => setCloseTo(undefined)}>Show everyone</button>
          </div>
        )}
        {isEmpty ? (
          empty
        ) : (
          <div className="tree-and-person">
            <div className="view-space">
              {view === 'tree' && <TreeView ref={treeRef} family={shown} title={centre ? `Close family of ${fullName(centre)}` : family.name} viewKey={centre?.id ?? ''} selectedId={selected?.id} onSelect={toggle} />}
              {view === 'list' && <ListView family={family} filter={listFilter} selectedId={selected?.id} onSelect={toggle} onEdit={onEdit} />}
              {view === 'dates' && (
                <DatesView
                  family={family}
                  onSelect={toggle}
                  onShowMissing={() => {
                    setListFilter('missing')
                    setView('list')
                  }}
                />
              )}
              {view === 'timeline' && <TimelineView family={family} selectedId={selected?.id} onSelect={toggle} />}
              {view === 'fan' && <FanView family={family} centreId={focusId} onCentre={setFocusId} selectedId={selected?.id} onSelect={toggle} onAddParent={onAddParent} />}
              {view === 'web' && <WebView family={family} centreId={focusId} onCentre={setFocusId} selectedId={selected?.id} onSelect={toggle} />}
              {view === 'related' && <RelatedView key={relatedFrom} family={family} firstId={relatedFrom} selectedId={selected?.id} onSelect={toggle} />}
            </div>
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
                    {(view !== 'tree' || selected.id !== centre?.id) && (
                      <button
                        type="button"
                        className="link-button"
                        onClick={() => {
                          setCloseTo(selected.id)
                          setView('tree')
                        }}
                      >
                        Show only close family
                      </button>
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
