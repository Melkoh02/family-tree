import { useState } from 'react'
import { fullName, lifeYears } from '../family/people.ts'
import { relativesOf } from '../family/relatives.ts'
import { type Family, PARENT_KINDS, type ParentKind, type Person, type PersonDetails } from '../family/types.ts'
import type { NewLinks } from '../trees/store.ts'
import { FormDialog } from '../ui/FormDialog.tsx'
import { PartnershipFields } from './PartnershipFields.tsx'
import { PersonFields } from './PersonFields.tsx'
import { FormProblem, readForm, readPartnership, readPerson, readText } from './readForm.ts'

type Relation = 'parent' | 'partner' | 'child' | 'sibling'

interface AddRelativeDialogProps {
  family: Family
  person: Person
  /** What to start with. */
  relation?: Relation
  /** `details` is missing when linking someone who is already in the tree. */
  onAdd: (id: string, details: PersonDetails | undefined, links: NewLinks) => Promise<unknown>
  onClose: () => void
}

export function AddRelativeDialog({ family, person, relation: firstRelation = 'child', onAdd, onClose }: AddRelativeDialogProps) {
  const [relation, setRelation] = useState<Relation>(firstRelation)
  const [isInTree, setIsInTree] = useState(false)
  const { parents, groups } = relativesOf(family, person.id)
  const familyParents = parents.filter(({ link }) => link.kind === 'birth' || link.kind === 'adoptive')
  const partners = [...new Map(groups.flatMap(({ partner }) => (partner ? [[partner.id, partner]] : []))).values()]
  const others = family.people.filter(({ id }) => id !== person.id).sort((a, b) => fullName(a).localeCompare(fullName(b)))
  const name = person.givenName || 'this person'

  const readLinks = (values: FormData, id: string): NewLinks => {
    const kind = readText(values, 'kind') as ParentKind
    switch (relation) {
      case 'parent':
        return { parentLinks: [{ childId: person.id, parentId: id, kind }] }
      case 'partner':
        return { partnership: { partnerIds: [person.id, id], ...readPartnership(values) } }
      case 'child': {
        const otherParent = readText(values, 'otherParent')
        if (otherParent === id) throw new FormProblem('The child and the other parent can’t be the same person.')
        return { parentLinks: [person.id, otherParent].filter(Boolean).map((parentId) => ({ childId: id, parentId, kind })) }
      }
      case 'sibling': {
        const shared = familyParents.filter(({ link }) => values.has(`parent-${link.parentId}`))
        if (shared.length === 0) throw new FormProblem('Choose at least one parent they share.')
        return { parentLinks: shared.map(({ link }) => ({ childId: id, parentId: link.parentId, kind: link.kind })) }
      }
    }
  }

  return (
    <FormDialog
      title={`Add to ${fullName(person)}’s family`}
      submitLabel="Add"
      onClose={onClose}
      onSubmit={(values) => {
        const added = readForm(() => {
          const id = isInTree ? readText(values, 'existing') : crypto.randomUUID()
          if (!id) throw new FormProblem('Choose who it is.')
          return { id, details: isInTree ? undefined : readPerson(values), links: readLinks(values, id) }
        })
        return typeof added === 'string' ? added : onAdd(added.id, added.details, added.links)
      }}
    >
      <div className="field-row">
        <label className="field">
          They are {name}’s
          <select value={relation} onChange={(event) => setRelation(event.target.value as Relation)}>
            <option value="child">Child</option>
            <option value="partner">Partner</option>
            <option value="parent">Parent</option>
            {familyParents.length > 0 && <option value="sibling">Brother or sister</option>}
          </select>
        </label>
        {(relation === 'parent' || relation === 'child') && (
          <label className="field">
            How
            <select name="kind" defaultValue="birth">
              {PARENT_KINDS.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
            </select>
          </label>
        )}
      </div>

      {relation === 'child' && (
        <label className="field">
          Other parent
          <select name="otherParent" defaultValue={partners.at(-1)?.id ?? ''}>
            <option value="">Not known, or no one</option>
            {partners.map((partner) => <option key={partner.id} value={partner.id}>{fullName(partner)}</option>)}
          </select>
        </label>
      )}
      {relation === 'sibling' && (
        <fieldset className="field-group">
          <legend>Parents they share</legend>
          {familyParents.map(({ person: parent }) => (
            <label key={parent.id} className="check">
              <input type="checkbox" name={`parent-${parent.id}`} defaultChecked />
              {fullName(parent)}
            </label>
          ))}
        </fieldset>
      )}
      {relation === 'partner' && <PartnershipFields />}

      {others.length > 0 && (
        <label className="check">
          <input type="checkbox" checked={isInTree} onChange={(event) => setIsInTree(event.target.checked)} />
          They are already in this tree
        </label>
      )}
      {isInTree ? (
        <label className="field">
          Who
          <select name="existing" defaultValue="">
            <option value="">Choose someone</option>
            {others.map((other) => <option key={other.id} value={other.id}>{[fullName(other), lifeYears(other)].filter(Boolean).join(', ')}</option>)}
          </select>
        </label>
      ) : (
        <PersonFields />
      )}
    </FormDialog>
  )
}
