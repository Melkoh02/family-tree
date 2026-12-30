import { type ReactNode, useMemo, useState } from 'react'
import type { Avatar } from './avatar/avatar.ts'
import { AvatarEditor } from './avatar/AvatarEditor.tsx'
import { type Sample, samples } from './family/samples/index.ts'
import { TreeWorkspace } from './tree/TreeWorkspace.tsx'

/** Made-up families, open to everyone. Avatar changes last until the page is closed. */
export function SamplesPage({ sample, navigation }: { sample: Sample; navigation: ReactNode }) {
  const [selectedId, setSelectedId] = useState<string>()
  const [avatars, setAvatars] = useState<Record<string, Avatar | undefined>>({})
  const [isEditingAvatar, setIsEditingAvatar] = useState(false)

  const family = useMemo(
    () => ({ ...sample.family, people: sample.family.people.map((person) => (person.id in avatars ? { ...person, avatar: avatars[person.id] } : person)) }),
    [sample, avatars],
  )
  const selected = family.people.find(({ id }) => id === selectedId)

  return (
    <>
      <TreeWorkspace
        family={family}
        selectedId={selectedId}
        onSelect={setSelectedId}
        navigation={navigation}
        controls={
          <label className="sample-picker">
            <span>Sample</span>
            <select value={sample.id} onChange={(event) => (location.hash = event.target.value)}>
              {samples.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
            </select>
          </label>
        }
        personActions={() => <button type="button" className="link-button" onClick={() => setIsEditingAvatar(true)}>Change avatar</button>}
      />
      {isEditingAvatar && selected && (
        <AvatarEditor
          person={selected}
          onSave={async (avatar) => {
            setAvatars((current) => ({ ...current, [selected.id]: avatar }))
            setIsEditingAvatar(false)
          }}
          onClose={() => setIsEditingAvatar(false)}
        />
      )}
    </>
  )
}
