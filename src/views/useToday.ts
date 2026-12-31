import { useState } from 'react'
import { dayOf } from '../family/ages.ts'

/** The day the view was opened. */
export const useToday = () => useState(() => dayOf(new Date()))[0]
