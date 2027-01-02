import { type ReactNode, useMemo, useRef, useState } from 'react'
import { closeFamily, fullName } from '../family/people.ts'
import type { Family, Person, Story } from '../family/types.ts'
import type { FamilyLink } from '../person/LinkDialog.tsx'
import { PersonPanel } from '../person/PersonPanel.tsx'
import { PersonSearch } from '../PersonSearch.tsx'
import { AppNav } from '../ui/AppNav.tsx'
import { DatesView } from '../views/DatesView.tsx'
import { FanView } from '../views/FanView.tsx'
import { NearView } from '../views/NearView.tsx'
import { usePhone } from '../views/usePhone.ts'
import { mostLinked } from '../views/webLayout.ts'
import { type Fill, type Filter, ListView } from '../views/ListView.tsx'
import { RelatedView } from '../views/RelatedView.tsx'
import { TimelineView } from '../views/TimelineView.tsx'
import { type View, ViewTabs } from '../views/ViewTabs.tsx'
import { WebView } from '../views/WebView.tsx'
import '../views/views.css'
import { TreeView, type TreeViewHandle } from './TreeView.tsx'

interface TreeWorkspaceProps {
  family: Family
  /** The person using the app, if they are in it. The views start with them. */
  selfId?: string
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
  /** These are left out when the family can't be changed. */
  onEdit?: (id: string) => void
  onAddParent?: (childId: string) => void
  onFill?: (what: Fill, ids: string[]) => void
  /** Opens a story about the chosen person to change it, or a new one when left empty. */
  onStory?: (story?: Story) => void
  /** Shown in place of a tree nobody is in yet. */
  empty?: ReactNode
}

/** A family with its search, the ways to see it, and the chosen person's details. */
export function TreeWorkspace({ family, selfId, selectedId, onSelect, navigation, controls, treeActions, personActions, onChangeLink, onEdit, onAddParent, onFill, onStory, empty }: TreeWorkspaceProps) {
  const [view, setView] = useState<View | 'related'>('tree')
  const [listFilter, setListFilter] = useState<Filter>()
  const [relatedFrom, setRelatedFrom] = useState<string>()
  const isPhone = usePhone()
  /** Phones show one person at a time, until someone asks for the whole tree. */
  const [isWhole, setIsWhole] = useState(false)
  /** Who that person was before, most recent last. */
  const [trail, setTrail] = useState<string[]>([])
  /** Who the fan, a large web and the tree on phones are about. */
  const [focusId, setFocusId] = useState<string>()
  const [closeTo, setCloseTo] = useState<string>()
  const treeRef = useRef<TreeViewHandle>(null)
  const selected = family.people.find(({ id }) => id === selectedId)
  const centre = family.people.find(({ id }) => id === closeTo)
  const shown = useMemo(() => (centre ? closeFamily(family, centre.id) : family), [family, centre])

  const isEmpty = empty !== undefined && family.people.length === 0
  const toggle = (id: string) => onSelect(id === selectedId ? undefined : id)

  const isNear = view === 'tree' && isPhone && !isWhole && !isEmpty
  const near = useMemo(() => {
    if (family.people.length === 0) return undefined
    return family.people.find(({ id }) => id === (focusId ?? selfId)) ?? mostLinked(family).person
  }, [family, focusId, selfId])
  const previousId = trail.findLast((id) => id !== near?.id && family.people.some((person) => person.id === id))

  const moveTo = (id: string) => {
    if (id === near?.id) return
    setTrail((current) => [...current, near!.id])
    setFocusId(id)
    // Details that are open follow along.
    if (selected) onSelect(id)
  }
  const moveBack = () => {
    setTrail((current) => current.slice(0, current.lastIndexOf(previousId!)))
    setFocusId(previousId)
    if (selected) onSelect(previousId)
  }

  const showPerson = (id: string) => {
    onSelect(id)
    if (isNear) moveTo(id)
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
      <AppNav>{navigation}</AppNav>
      <header className="app-header">
        <h1>{family.name}</h1>
        {controls}
        <PersonSearch people={family.people} onPick={(id) => {
          showPerson(id)
          setFocusId(id)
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
              {family.people.some(({ id }) => id === selfId) && (
                <button
                  type="button"
                  className="link-button"
                  onClick={() => {
                    showPerson(selfId!)
                    setFocusId(selfId)
                  }}
                >
                  Go to me
                </button>
              )}
              {family.people.length > 1 && <button type="button" className="link-button" aria-pressed={view === 'related'} onClick={() => showRelated(selected?.id)}>How are they related?</button>}
              {treeActions}
            </div>
          )}
        </div>
        {view === 'tree' && !isNear && centre && (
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
              {isNear && (
                <NearView
                  family={family}
                  centre={near!}
                  onCentre={moveTo}
                  previous={family.people.find(({ id }) => id === previousId)}
                  onBack={moveBack}
                  isSelected={near!.id === selected?.id}
                  onSelect={toggle}
                  onAddParent={onAddParent}
                  onShowWhole={() => setIsWhole(true)}
                />
              )}
              {view === 'tree' && !isNear && <TreeView ref={treeRef} family={shown} title={centre ? `Close family of ${fullName(centre)}` : family.name} viewKey={centre?.id ?? ''} selfId={selfId} selectedId={selected?.id} onSelect={toggle} onShowNear={isPhone ? () => setIsWhole(false) : undefined} />}
              {view === 'list' && <ListView family={family} filter={listFilter} selectedId={selected?.id} onSelect={toggle} onEdit={onEdit} onFill={onFill} />}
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
              {view === 'fan' && <FanView family={family} centreId={focusId ?? selfId} onCentre={setFocusId} selectedId={selected?.id} onSelect={toggle} onAddParent={onAddParent} />}
              {view === 'web' && <WebView family={family} centreId={focusId ?? selfId} onCentre={setFocusId} selectedId={selected?.id} onSelect={toggle} />}
              {view === 'related' && <RelatedView key={relatedFrom} family={family} firstId={relatedFrom} secondId={relatedFrom === selfId ? undefined : selfId} selectedId={selected?.id} onSelect={toggle} />}
            </div>
            {selected && (
              <PersonPanel
                key={selected.id}
                family={family}
                person={selected}
                selfId={selfId}
                onSelect={showPerson}
                onChangeLink={onChangeLink}
                onStory={onStory}
                onClose={() => onSelect(undefined)}
                actions={
                  <>
                    {personActions(selected)}
                    {(view !== 'tree' || isNear || selected.id !== centre?.id) && (
                      <button
                        type="button"
                        className="link-button"
                        onClick={() => {
                          setCloseTo(selected.id)
                          setIsWhole(true)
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
