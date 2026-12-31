/** Makes a dialog one of a series, each about someone else. */
export interface Step {
  /** Such as "3 of 158". */
  progress: string
  /** Helps to tell who this is, such as "Daughter of Ruth and Emil". */
  about: string
  isLast: boolean
  onSkip: () => void
}

export const stepLabel = ({ isLast }: Step) => (isLast ? 'Save' : 'Save and next')
