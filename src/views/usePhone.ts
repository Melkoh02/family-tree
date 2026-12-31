import { useSyncExternalStore } from 'react'

// Only screens: paper is narrow too, and printing must not swap the view that is being printed.
const query = matchMedia('screen and (max-width: 760px)')

function subscribe(onChange: () => void) {
  query.addEventListener('change', onChange)
  return () => query.removeEventListener('change', onChange)
}

/** Whether the screen is narrow. For views that show something else there; anything less is done in CSS. */
export const usePhone = () => useSyncExternalStore(subscribe, () => query.matches)
