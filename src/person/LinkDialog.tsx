import { fullName } from '../family/people.ts'
import { type Family, PARENT_KINDS, type ParentKind, type ParentLink, type Partnership } from '../family/types.ts'
import type { NewPartnership } from '../trees/store.ts'
import { FormDialog } from '../ui/FormDialog.tsx'
import { PartnershipFields } from './PartnershipFields.tsx'
import { readForm, readPartnership, readText } from './readForm.ts'

export type FamilyLink = { partnership: Partnership } | { parentLink: ParentLink }

interface LinkDialogProps {
  family: Family
  link: FamilyLink
  onSavePartnership: (id: string, partnership: Omit<NewPartnership, 'partnerIds'>) => Promise<unknown>
  onSaveParentKind: (id: string, kind: ParentKind) => Promise<unknown>
  onDelete: (link: FamilyLink) => Promise<unknown>
  onClose: () => void
}

/** Changes or removes how two people are linked. Both stay in the tree. */
export function LinkDialog({ family, link, onSavePartnership, onSaveParentKind, onDelete, onClose }: LinkDialogProps) {
  const name = (id: string) => fullName(family.people.find((person) => person.id === id)!)
  const extra = { label: 'Remove this link', onClick: () => onDelete(link) }

  if ('partnership' in link) {
    const { id, partnerIds } = link.partnership
    return (
      <FormDialog
        title={partnerIds.map(name).join(' and ')}
        submitLabel="Save"
        onClose={onClose}
        extra={extra}
        onSubmit={(values) => {
          const partnership = readForm(() => readPartnership(values))
          return typeof partnership === 'string' ? partnership : onSavePartnership(id, partnership)
        }}
      >
        <PartnershipFields partnership={link.partnership} />
      </FormDialog>
    )
  }

  const { id, parentId, childId, kind } = link.parentLink
  return (
    <FormDialog
      title={`${name(parentId)} and ${name(childId)}`}
      submitLabel="Save"
      onClose={onClose}
      extra={extra}
      onSubmit={(values) => onSaveParentKind(id!, readText(values, 'kind') as ParentKind)}
    >
      <label className="field">
        {name(parentId)} is their parent by
        <select name="kind" defaultValue={kind}>
          {PARENT_KINDS.map((option) => <option key={option.id} value={option.id}>{option.label}</option>)}
        </select>
      </label>
    </FormDialog>
  )
}
