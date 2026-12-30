import { useId } from 'react'
import { fullName, lifeYears } from '../family/people.ts'
import type { Person } from '../family/types.ts'
import { Dialog } from '../ui/Dialog.tsx'
import { useSave } from '../ui/useSave.ts'
import { treeMessage } from './store.ts'

interface RemovedPeopleDialogProps {
  people: Person[]
  onRestore: (id: string) => Promise<unknown>
  onClose: () => void
}

export function RemovedPeopleDialog({ people, onRestore, onClose }: RemovedPeopleDialogProps) {
  const titleId = useId()
  const { save, problem } = useSave(treeMessage)
  return (
    <Dialog labelledBy={titleId} onClose={onClose}>
      <div className="form-dialog">
        <h2 id={titleId}>Removed people</h2>
        <div className="dialog-body" tabIndex={-1}>
          <p>Bringing someone back also brings back their links to the rest of the family.</p>
          <ul className="removed-people">
            {people.map((person) => (
              <li key={person.id}>
                <span>{[fullName(person), lifeYears(person)].filter(Boolean).join(', ')}</span>
                <button type="button" className="link-button" aria-label={`Bring back ${fullName(person)}`} onClick={() => void save(() => onRestore(person.id))}>Bring back</button>
              </li>
            ))}
          </ul>
        </div>
        <footer className="dialog-footer">
          <div role="alert">{problem && <p className="error">{problem}</p>}</div>
          <button type="button" className="button" onClick={onClose}>Close</button>
        </footer>
      </div>
    </Dialog>
  )
}
