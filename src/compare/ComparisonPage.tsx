import type { SupabaseClient } from '@supabase/supabase-js'
import { type ReactNode, useCallback, useEffect, useMemo, useState } from 'react'
import { PersonPortrait } from '../avatar/PersonPortrait.tsx'
import { partOf } from '../family/parts.ts'
import { fullName, lifeYears } from '../family/people.ts'
import { createRelationshipFinder } from '../family/relationship.ts'
import { describeFamily } from '../family/words.ts'
import { type Access, AccessFields } from '../trees/AccessFields.tsx'
import { NO_LIMITS } from '../trees/limits.ts'
import { loadTree, type Tree, treeMessage } from '../trees/store.ts'
import { AppNav } from '../ui/AppNav.tsx'
import { FormDialog } from '../ui/FormDialog.tsx'
import { treeLink } from '../ui/useRoute.ts'
import { useSave } from '../ui/useSave.ts'
import { type Answer, answerMatch, clueText, compareAgain, type Comparison, endComparison, listMatches, type Match, shareCompared, sureness } from './comparisons.ts'
import '../trees/trees.css'
import './compare.css'

interface ComparisonPageProps {
  db: SupabaseClient
  userId: string
  comparison: Comparison
  onChange: () => Promise<unknown>
  navigation: ReactNode
}

/** The people who may be in both trees, and what each side says about them. */
export function ComparisonPage({ db, userId, comparison, onChange, navigation }: ComparisonPageProps) {
  const { id, treeId, treeName, otherTreeId, isShared } = comparison
  const other = comparison.otherName || 'Someone'
  const [loaded, setLoaded] = useState<{ tree: Tree; matches: Match[] }>()
  const [open, setOpen] = useState<'share' | 'end'>()
  const [done, setDone] = useState('')
  const { save, isSaving, problem, setProblem } = useSave(treeMessage)

  const load = useCallback(
    () =>
      Promise.all([loadTree(db, treeId, userId), listMatches(db, id)]).then(([tree, matches]) => {
        if (tree) setLoaded({ tree, matches })
      }),
    [db, id, treeId, userId],
  )
  useEffect(() => void load().catch((error: unknown) => setProblem(treeMessage(error))), [load, setProblem])

  const family = loaded?.tree.family
  const selfId = family?.people.find((person) => person.id === loaded?.tree.selfId)?.id
  const finder = useMemo(() => family && createRelationshipFinder(family), [family])

  const answer = (match: Match, value: Answer | undefined) => {
    setDone('')
    return save(async () => {
      await answerMatch(db, match.id, value)
      const matches = await listMatches(db, id)
      setLoaded((current) => current && { ...current, matches })
      void onChange()
    })
  }

  const card = (match: Match) => {
    const person = family!.people.find((found) => found.id === match.personId)
    if (!person) return null
    const name = fullName(person)
    const term = selfId && selfId !== person.id ? finder!(person.id, selfId).term : undefined
    const isConfirmed = match.answer === 'yes' && match.otherAnswer === 'yes'
    return (
      <li key={match.id} className="match">
        <div className="match-person">
          <PersonPortrait person={person} />
          <div>
            <h3>{name}</h3>
            <p>{[person.id === selfId ? 'You' : term && `Your ${term}`, lifeYears(person)].filter(Boolean).join(' · ')}</p>
            <p>{describeFamily(family!, person)}</p>
          </div>
          <p className="match-score"><strong>{match.score}%</strong> {sureness(match.score)}</p>
        </div>
        <p>
          The same in both trees: {clueText(match.agrees)}.
          {match.differs.length > 0 && <span className="match-differs"> Different: {clueText(match.differs)}.</span>}
        </p>
        {match.other && <p>In {other}’s tree: <strong>{match.other.name}</strong></p>}
        {!match.answer ? (
          <div className="match-answers">
            <button type="button" className="button button-primary" aria-label={`${name} is the same person`} onClick={() => void answer(match, 'yes')}>Same person</button>
            <button type="button" className="button" aria-label={`${name} is not the same person`} onClick={() => void answer(match, 'no')}>Not the same</button>
            <span>{match.hasOtherAnswered ? `${other} has answered. You’ll see what once you do.` : 'Not sure? Leave it and come back later.'}</span>
          </div>
        ) : (
          <div className="match-answers">
            <span>
              {isConfirmed ? `You and ${other} agree: it’s the same person.`
              : match.answer === 'no' ? 'You said it’s not the same person.'
              : match.otherAnswer === 'no' ? `You said yes, but ${other} said it’s not the same person.`
              : `You said yes. Waiting for ${other}.`}
            </span>
            <button type="button" className="link-button" aria-label={`Change your answer about ${name}`} onClick={() => void answer(match, undefined)}>Change answer</button>
          </div>
        )}
      </li>
    )
  }

  const matches = loaded?.matches ?? []
  const isNo = (match: Match) => match.answer === 'no' || match.otherAnswer === 'no'
  const confirmed = matches.filter((match) => match.answer === 'yes' && match.otherAnswer === 'yes')
  const groups = [
    { title: 'Is this the same person?', shown: matches.filter((match) => !match.answer) },
    { title: `Waiting for ${other}`, shown: matches.filter((match) => match.answer === 'yes' && !match.otherAnswer) },
    { title: 'In both trees', shown: confirmed },
  ]
  const refused = matches.filter((match) => match.answer && isNo(match))

  return (
    <div className="app app-scrolls">
      <AppNav>{navigation}</AppNav>
      <main className="trees compare">
        <h1>{treeName} and {other}’s tree</h1>
        <div role="alert">{problem && <p className="error">{problem}</p>}</div>
        {!loaded && !problem && <p role="status">Opening…</p>}
        {!loaded && problem && <button type="button" className="button" onClick={() => void save(load)}>Try again</button>}
        {loaded && (
          <>
            {matches.length === 0 && <p>Kin found nobody who seems to be in both trees. More dates and parents make it easier, so you can add some and compare again.</p>}
            {matches.length > 0 && !selfId && <p className="hint">Say which one is you in <a href={treeLink(treeId)}>your tree</a>, and Kin shows how everyone here is related to you.</p>}
            {confirmed.length > 0 && (
              <section className="compare-next">
                <h2>You have family in common</h2>
                {otherTreeId ? <p>{other} shares their tree with you. <a href={treeLink(otherTreeId)}>Open it</a></p> : <p>{isShared ? `${other}’s tree is still private. They decide whether to share it.` : `Your trees are still private. ${other} decides about theirs, and you about yours.`}</p>}
                {isShared
                  ? <p>You share {treeName} with {other}. Change what they see in the tree, under Share.</p>
                  : <button type="button" className="button button-primary" onClick={() => setOpen('share')}>Share my tree with {other}</button>}
              </section>
            )}
            {groups.map(({ title, shown }) => shown.length > 0 && (
              <section key={title}>
                <h2>{title}</h2>
                <ul className="matches">{shown.map(card)}</ul>
              </section>
            ))}
            {refused.length > 0 && (
              <details>
                <summary>Not the same person ({refused.length})</summary>
                <ul className="matches">{refused.map(card)}</ul>
              </details>
            )}
            <p role="status" className="share-result">{done}</p>
            <div className="compare-actions">
              <button
                type="button"
                className="button"
                aria-disabled={isSaving}
                onClick={() => {
                  setDone('')
                  void save(async () => {
                    await compareAgain(db, id)
                    await load()
                    await onChange()
                    setDone('Compared again. Your answers are still here.')
                  })
                }}
              >
                Compare again
              </button>
              <button type="button" className="link-button" onClick={() => setOpen('end')}>Stop comparing</button>
            </div>
          </>
        )}
      </main>

      {open === 'share' && loaded && (
        <ShareComparedDialog
          tree={loaded.tree}
          other={other}
          line={{ from: confirmed[0]?.personId, to: selfId }}
          onClose={() => setOpen(undefined)}
          onShare={async ({ role, limits }) => {
            await shareCompared(db, id, role, limits)
            await onChange()
            setOpen(undefined)
            setDone(`Shared with ${other}. Let them know, as Kin doesn’t send a message.`)
          }}
        />
      )}
      {open === 'end' && (
        <FormDialog
          title="Stop comparing?"
          submitLabel="Stop comparing"
          onClose={() => setOpen(undefined)}
          onSubmit={async () => {
            await endComparison(db, id)
            await onChange()
            location.hash = 'compare'
          }}
        >
          <p>This removes the matches and answers for both you and {other}. Trees you already shared stay shared.</p>
        </FormDialog>
      )}
    </div>
  )
}

interface ShareComparedDialogProps {
  tree: Tree
  other: string
  /** From the person in both trees to whoever is signed in, which is what they most likely want to share. */
  line: { from?: string; to?: string }
  onShare: (access: Access) => Promise<unknown>
  onClose: () => void
}

function ShareComparedDialog({ tree: { family }, other, line, onShare, onClose }: ShareComparedDialogProps) {
  const people = line.from && line.to && line.from !== line.to ? partOf(family, { kind: 'line', from: line.from, to: line.to }) : []
  const start = { isLine: people.length > 0, access: { role: 'viewer', limits: people.length > 0 ? { ...NO_LIMITS, people } : undefined } as Access }
  const [access, setAccess] = useState<Access | undefined>(start.access)
  return (
    <FormDialog title={`Share with ${other}`} submitLabel="Share" onClose={onClose} onSubmit={() => (access ? onShare(access) : 'Choose who to share first.')}>
      <AccessFields family={family} access={start.isLine ? { role: 'viewer' } : start.access} line={line} startsWithLine={start.isLine} onChange={setAccess} />
    </FormDialog>
  )
}
