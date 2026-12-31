import { useState } from 'react'
import { formatDate } from '../family/dates.ts'
import { fullName } from '../family/people.ts'
import { peopleIn, storiesOf } from '../family/stories.ts'
import type { Family, Person, Story } from '../family/types.ts'

/** How many to show before asking for the rest, so that the family below stays in reach. */
const FIRST = 3
/** Longer texts are cut off until opened. */
const LONG = 160

interface StoriesProps {
  family: Family
  person: Person
  onSelect: (id: string) => void
  /** Opens a story to change it, or a new one when left empty. Left out when the family can't be changed. */
  onStory?: (story?: Story) => void
}

export function Stories({ family, person, onSelect, onStory }: StoriesProps) {
  const [showsAll, setShowsAll] = useState(false)
  const stories = storiesOf(family, person.id)
  if (stories.length === 0 && !onStory) return null
  return (
    <section className="stories">
      <header>
        <h3>Stories</h3>
        {onStory && <button type="button" className="link-button" onClick={() => onStory()}>Add a story</button>}
      </header>
      {stories.length === 0 && <p>A first job, a move, a tale told at every dinner. Nothing here yet.</p>}
      {(showsAll ? stories : stories.slice(0, FIRST)).map((story) => (
        <StoryText key={story.id} story={story} others={peopleIn(family, story).filter(({ id }) => id !== person.id)} onSelect={onSelect} onStory={onStory} />
      ))}
      {!showsAll && stories.length > FIRST && <button type="button" className="link-button" onClick={() => setShowsAll(true)}>Show all {stories.length} stories</button>}
    </section>
  )
}

interface StoryTextProps extends Pick<StoriesProps, 'onSelect' | 'onStory'> {
  story: Story
  others: Person[]
}

function StoryText({ story, others, onSelect, onStory }: StoryTextProps) {
  const [isOpen, setIsOpen] = useState(false)
  const isLong = story.body.length > LONG || story.body.split('\n').length > 3
  return (
    <article className="story">
      <h4>{story.title}</h4>
      <p>{[formatDate(story), story.place].filter(Boolean).join(' · ')}</p>
      {story.body && <p className="story-body" data-cut={(isLong && !isOpen) || undefined}>{story.body}</p>}
      {others.length > 0 && (
        <p>
          With{' '}
          {others.map((other, i) => (
            <span key={other.id}>{i > 0 && ', '}<button type="button" className="story-person" onClick={() => onSelect(other.id)}>{fullName(other)}</button></span>
          ))}
        </p>
      )}
      {(isLong || onStory) && (
        <div>
          {isLong && <button type="button" className="link-button" aria-expanded={isOpen} aria-label={`${isOpen ? 'Show less of' : 'Read all of'} ${story.title}`} onClick={() => setIsOpen(!isOpen)}>{isOpen ? 'Show less' : 'Read more'}</button>}
          {onStory && <button type="button" className="link-button" aria-label={`Change ${story.title}`} onClick={() => onStory(story)}>Change</button>}
        </div>
      )}
    </article>
  )
}
