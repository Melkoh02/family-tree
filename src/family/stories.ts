import type { Family, Person, Story } from './types.ts'

/** In the order things happened. Those without a year come last. */
export const inOrder = (stories: Story[]) =>
  [...stories].sort((a, b) => (a.year ?? Infinity) - (b.year ?? Infinity) || (a.month ?? 0) - (b.month ?? 0) || (a.day ?? 0) - (b.day ?? 0))

export const storiesOf = (family: Family, personId: string) => inOrder((family.stories ?? []).filter(({ personIds }) => personIds.includes(personId)))

/** Everyone a story is about, except people who were removed from the tree. */
export const peopleIn = (family: Family, { personIds }: Pick<Story, 'personIds'>): Person[] =>
  personIds.flatMap((id) => family.people.find((person) => person.id === id) ?? [])
