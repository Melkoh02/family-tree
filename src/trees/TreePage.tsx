import type { SupabaseClient } from '@supabase/supabase-js'
import { type ReactNode, useState } from 'react'
import { AvatarEditor } from '../avatar/AvatarEditor.tsx'
import { fullName } from '../family/people.ts'
import type { Story } from '../family/types.ts'
import { AddRelativeDialog } from '../person/AddRelativeDialog.tsx'
import { type FamilyLink, LinkDialog } from '../person/LinkDialog.tsx'
import { PersonDialog } from '../person/PersonDialog.tsx'
import { SelfDialog } from '../person/SelfDialog.tsx'
import { StoryDialog } from '../person/StoryDialog.tsx'
import { AppNav } from '../ui/AppNav.tsx'
import type { Step } from '../ui/step.ts'
import { FormDialog } from '../ui/FormDialog.tsx'
import { TreeWorkspace } from '../tree/TreeWorkspace.tsx'
import { describeFamily } from '../family/words.ts'
import type { Fill } from '../views/ListView.tsx'
import { RemovedPeopleDialog } from './RemovedPeopleDialog.tsx'
import { removeMember } from './sharing.ts'
import { ShareDialog } from './ShareDialog.tsx'
import {
  addLinks, addPerson, addStory, ConflictError, deleteParentLink, deletePartnership, deleteStory, deleteTree, removePerson, renameTree, restorePerson, saveAvatar, saveParentKind,
  savePartnership, savePerson, saveSelf, saveStory, treeMessage,
} from './store.ts'
import { downloadTree } from './treeFile.ts'
import { TreeSettingsDialog } from './TreeSettingsDialog.tsx'
import { useTree } from './useTree.ts'
import './trees.css'

type Open = 'first' | 'edit' | 'avatar' | 'relative' | 'parent' | 'removed' | 'settings' | 'share' | 'leave' | 'self' | { story: Story | undefined } | FamilyLink

interface TreePageProps {
  db: SupabaseClient
  treeId: string
  userId: string
  /** Addresses to offer when sharing. */
  knownEmails: string[]
  navigation: ReactNode
}

export function TreePage({ db, treeId, userId, knownEmails, navigation }: TreePageProps) {
  const { tree, state, problem, reload } = useTree(db, treeId, userId)
  const [selectedId, setSelectedId] = useState<string>()
  const [open, setOpen] = useState<Open>()
  /** Going through several people, one dialog after another. */
  const [series, setSeries] = useState<{ what: Fill; ids: string[]; at: number }>()
  /** What just happened, with a way to undo it if there is one. */
  const [notice, setNotice] = useState<{ text: string; undo?: () => Promise<unknown> }>()

  if (!tree)
    return (
      <div className="app">
        <AppNav>{navigation}</AppNav>
        <main className="trees" role="status">
          {state === 'loading' && <p>Opening the tree…</p>}
          {state === 'missing' && <p>This tree doesn’t exist, or it isn’t shared with you.</p>}
          {state === 'failed' && (
            <>
              <p>{problem}</p>
              <button type="button" className="button" onClick={reload}>Try again</button>
            </>
          )}
        </main>
      </div>
    )

  const { family, role, removed, selfId } = tree
  const canEdit = role !== 'viewer'
  const selected = family.people.find(({ id }) => id === selectedId)
  const close = () => setOpen(undefined)

  const openFor = (what: Open) => (id: string) => {
    setSelectedId(id)
    setOpen(what)
  }

  /** Saves, shows the result and closes the dialog. If saving fails, the dialog shows why and stays open. */
  const change = async (action: () => Promise<unknown>) => {
    try {
      await action()
    } catch (error) {
      // Fetch the other change, so that opening the dialog again shows it.
      if (error instanceof ConflictError) void reload()
      throw error
    }
    setNotice(undefined)
    await reload()
    close()
  }

  // Someone else can remove people meanwhile, so look for the next one who is still there.
  const inSeries = series?.ids.slice(series.at).map((id) => family.people.find((person) => person.id === id)).find((person) => person !== undefined)
  const goOn = () => {
    const at = series!.ids.indexOf(inSeries!.id) + 1
    const next = series!.ids.slice(at).find((id) => family.people.some((person) => person.id === id))
    if (next) setSelectedId(next)
    setSeries(next ? { ...series!, at } : undefined)
  }
  /** Moves on as soon as it is saved. The tree catches up behind the next dialog. */
  const saveInSeries = async (action: () => Promise<unknown>) => {
    try {
      await action()
    } finally {
      void reload()
    }
    goOn()
  }
  const step: Step | undefined = series && inSeries && {
    progress: `${series.ids.indexOf(inSeries.id) + 1} of ${series.ids.length}`,
    about: describeFamily(family, inSeries),
    isLast: series.ids.at(-1) === inSeries.id,
    onSkip: goOn,
  }

  const undo = async () => {
    const action = notice!.undo!
    setNotice(undefined)
    try {
      await action()
      await reload()
    } catch (error) {
      setNotice({ text: treeMessage(error) })
    }
  }

  return (
    <>
      <TreeWorkspace
        family={family}
        selfId={selfId}
        selectedId={selectedId}
        onSelect={setSelectedId}
        navigation={navigation}
        onChangeLink={canEdit ? setOpen : undefined}
        onEdit={canEdit ? openFor('edit') : undefined}
        onAddParent={canEdit ? openFor('parent') : undefined}
        onFill={canEdit ? (what, ids) => {
          const at = Math.max(0, ids.indexOf(selectedId ?? ''))
          setNotice(undefined)
          setSelectedId(ids[at])
          setSeries({ what, ids, at })
        } : undefined}
        onStory={canEdit ? (story) => setOpen({ story }) : undefined}
        treeActions={
          <>
            {tree.isLimited && <span className="hint tree-note">Some people or details are left out</span>}
            {family.people.length > 0 && !family.people.some(({ id }) => id === selfId) && <button type="button" className="link-button" onClick={() => setOpen('self')}>Which one is you?</button>}
            {removed.length > 0 && <button type="button" className="link-button" onClick={() => setOpen('removed')}>Removed people ({removed.length})</button>}
            {family.people.length > 0 && <button type="button" className="link-button" onClick={() => downloadTree(family)}>Download</button>}
            {role === 'owner' ? (
              <>
                <button type="button" className="link-button" onClick={() => setOpen('share')}>Share</button>
                <button type="button" className="link-button" onClick={() => setOpen('settings')}>Tree settings</button>
              </>
            ) : (
              <button type="button" className="link-button" onClick={() => setOpen('leave')}>Leave tree</button>
            )}
          </>
        }
        personActions={(person) => (
          <>
            {canEdit && (
              <>
                <button type="button" className="button button-primary" onClick={() => setOpen('relative')}>Add relative</button>
                <button type="button" className="button" onClick={() => setOpen('edit')}>Edit</button>
                <button type="button" className="link-button" onClick={() => setOpen('avatar')}>{selected?.avatar ? 'Change avatar' : 'Choose avatar'}</button>
              </>
            )}
            {person.id === selfId ? (
              <button type="button" className="link-button" onClick={() => setOpen('self')}>Not you?</button>
            ) : (
              <button type="button" className="link-button" onClick={() => void change(() => saveSelf(db, treeId, person.id)).catch((error: unknown) => setNotice({ text: treeMessage(error) }))}>This is me</button>
            )}
          </>
        )}
        empty={
          <div className="empty-tree">
            {canEdit ? (
              <>
                <h2>Who comes first?</h2>
                <p>Start with yourself or anyone you like. Then add their parents, partners and children.</p>
                <button type="button" className="button button-primary" onClick={() => setOpen('first')}>Add the first person</button>
              </>
            ) : (
              <h2>Nobody has been added yet</h2>
            )}
          </div>
        }
      />

      <div className="tree-notice" role="status">
        {(notice || state === 'failed') && (
          <p>
            {notice?.text ?? problem}
            {notice?.undo && <button type="button" className="link-button" onClick={undo}>Undo</button>}
            {!notice && <button type="button" className="link-button" onClick={reload}>Try again</button>}
            {notice && <button type="button" className="link-button" onClick={() => setNotice(undefined)}>Close</button>}
          </p>
        )}
      </div>

      {open === 'first' && (
        <PersonDialog
          title="Add the first person"
          onClose={close}
          onSave={(details) => {
            const id = crypto.randomUUID()
            return change(async () => {
              await addPerson(db, treeId, id, details)
              setSelectedId(id)
            })
          }}
        />
      )}
      {inSeries && series?.what === 'details' && (
        <PersonDialog
          key={inSeries.id}
          title={fullName(inSeries)}
          person={inSeries}
          step={step}
          onClose={() => setSeries(undefined)}
          onSave={(details, opened) => saveInSeries(() => savePerson(db, opened!, details))}
        />
      )}
      {inSeries && series?.what === 'avatars' && (
        <AvatarEditor
          key={inSeries.id}
          person={inSeries}
          step={step}
          onClose={() => setSeries(undefined)}
          onSave={(avatar) => saveInSeries(() => saveAvatar(db, inSeries.id, avatar))}
        />
      )}
      {open === 'edit' && selected && (
        <PersonDialog
          title={`Edit ${fullName(selected)}`}
          person={selected}
          onClose={close}
          onSave={(details, opened) => change(() => savePerson(db, opened!, details))}
          onRemove={async () => {
            await change(() => removePerson(db, selected.id))
            setSelectedId(undefined)
            setNotice({ text: `${fullName(selected)} was removed.`, undo: () => restorePerson(db, selected.id) })
          }}
        />
      )}
      {open === 'avatar' && selected && (
        <AvatarEditor person={selected} onClose={close} onSave={(avatar) => change(() => saveAvatar(db, selected.id, avatar))} />
      )}
      {(open === 'relative' || open === 'parent') && selected && (
        <AddRelativeDialog
          family={family}
          person={selected}
          relation={open === 'parent' ? 'parent' : undefined}
          onClose={close}
          onAdd={(id, details, links) => change(() => (details ? addPerson(db, treeId, id, details, links) : addLinks(db, treeId, links)))}
        />
      )}
      {typeof open === 'object' && 'story' in open && selected && (
        <StoryDialog
          family={family}
          personId={selected.id}
          story={open.story}
          onClose={close}
          onSave={(details, opened) => change(() => (opened ? saveStory(db, opened, details) : addStory(db, treeId, details)))}
          onDelete={async (story) => {
            await change(() => deleteStory(db, story.id))
            setNotice({ text: `“${story.title}” was deleted.`, undo: () => addStory(db, treeId, story, story.id) })
          }}
        />
      )}
      {typeof open === 'object' && !('story' in open) && (
        <LinkDialog
          family={family}
          link={open}
          onClose={close}
          onSavePartnership={(id, partnership) => change(() => savePartnership(db, id, partnership))}
          onSaveParentKind={(id, kind) => change(() => saveParentKind(db, id, kind))}
          onDelete={(link) => change(() => ('partnership' in link ? deletePartnership(db, link.partnership.id) : deleteParentLink(db, link.parentLink.id!)))}
        />
      )}
      {open === 'self' && <SelfDialog people={family.people} selfId={selfId} onClose={close} onSave={(id) => change(() => saveSelf(db, treeId, id))} />}
      {open === 'removed' && <RemovedPeopleDialog people={removed} onClose={close} onRestore={(id) => change(() => restorePerson(db, id))} />}
      {open === 'share' && <ShareDialog db={db} treeId={treeId} family={family} suggestions={knownEmails} onClose={close} />}
      {open === 'leave' && (
        <FormDialog
          title={`Leave ${family.name}?`}
          submitLabel="Leave tree"
          onClose={close}
          onSubmit={async () => {
            await removeMember(db, treeId, userId)
            location.hash = ''
          }}
        >
          <p>You won’t see this tree any more, unless its owner shares it with you again. Nothing in it changes.</p>
        </FormDialog>
      )}
      {open === 'settings' && (
        <TreeSettingsDialog
          name={family.name}
          onClose={close}
          onRename={(name) => change(() => renameTree(db, treeId, name))}
          onDelete={async () => {
            await deleteTree(db, treeId)
            location.hash = ''
          }}
        />
      )}
    </>
  )
}
