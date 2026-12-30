import type { Family } from '../types.ts'
import { adoptions } from './adoptions.ts'
import { cousins } from './cousins.ts'
import { halvorsen } from './halvorsen.ts'
import { createLargeFamily } from './large.ts'
import { marriages } from './marriages.ts'

export interface Sample {
  id: string
  label: string
  family: Family
}

export const samples: Sample[] = [
  { id: 'designs', label: 'From the designs', family: halvorsen },
  { id: 'marriages', label: 'Three marriages', family: marriages },
  { id: 'adoptions', label: 'Adoption and fostering', family: adoptions },
  { id: 'cousins', label: 'Cousins who marry', family: cousins },
  { id: 'large', label: '500 people', family: createLargeFamily(500, 4) },
]
