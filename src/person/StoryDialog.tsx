import { useId, useState } from 'react'
import { fullName } from '../family/people.ts'
import { peopleIn } from '../family/stories.ts'
import type { Family, Story, StoryDetails } from '../family/types.ts'
import { FormDialog } from '../ui/FormDialog.tsx'
import { DateFields } from './DateFields.tsx'
import { readForm, readStory } from './readForm.ts'

/** The database refuses more. */
const MAX_PEOPLE = 100

interface StoryDialogProps {
  family: Family
  /** Whose page the dialog was opened from. */
  personId: string
  /** Left out when adding one. */
  story?: Story
  /** `opened` is the story as it was when the dialog opened. */
  onSave: (details: StoryDetails, opened?: Story) => Promise<unknown>
  onDelete: (story: Story) => Promise<unknown>
  onClose: () => void
}

export function StoryDialog({ family, personId, story, onSave, onDelete, onClose }: StoryDialogProps) {
  const [opened] = useState(story)
  /** Can hold people who were removed from the tree. They stay in the story, in case they are brought back. */
  const [personIds, setPersonIds] = useState(opened?.personIds ?? [personId])
  const peopleId = useId()
  const people = peopleIn(family, { personIds })
  const others = family.people.filter(({ id }) => !personIds.includes(id)).map((person) => ({ id: person.id, name: fullName(person) })).sort((a, b) => a.name.localeCompare(b.name))

  return (
    <FormDialog
      title={opened ? 'Change story' : 'Add a story'}
      submitLabel="Save"
      onClose={onClose}
      extra={opened && { label: 'Delete story', onClick: () => onDelete(opened) }}
      onSubmit={(values) => {
        if (people.length === 0) return 'Choose who the story is about.'
        const details = readForm(() => readStory(values, personIds))
        return typeof details === 'string' ? details : onSave(details, opened)
      }}
    >
      <label className="field">
        Title
        <input name="title" maxLength={120} autoComplete="off" defaultValue={opened?.title} />
      </label>
      <label className="field">
        What happened
        <textarea name="body" rows={6} maxLength={5000} defaultValue={opened?.body} />
      </label>
      <DateFields legend="When" name="event" value={opened} />
      <label className="field">
        Where
        <input name="place" maxLength={200} autoComplete="off" defaultValue={opened?.place} />
      </label>
      <div className="field-group" role="group" aria-labelledby={peopleId}>
        <strong id={peopleId}>Who it is about</strong>
        <ul className="story-people">
          {people.map((person) => (
            <li key={person.id}>
              {fullName(person)}
              <button type="button" aria-label={`Take ${fullName(person)} out`} onClick={() => setPersonIds(personIds.filter((id) => id !== person.id))}>×</button>
            </li>
          ))}
        </ul>
        {others.length > 0 && personIds.length < MAX_PEOPLE && (
          <div className="field">
            <select aria-label="Add someone to the story" value="" onChange={(event) => setPersonIds([...personIds, event.target.value])}>
              <option value="" disabled>Add someone…</option>
              {others.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
            </select>
          </div>
        )}
      </div>
      <p className="hint">Only the title is needed. Everyone who can see this tree can read its stories.</p>
    </FormDialog>
  )
}
