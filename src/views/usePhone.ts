import { useSyncExternalStore } from 'react'

const query = matchMedia('(max-width: 760px)')

function subscribe(onChange: () => void) {
  query.addEventListener('change', onChange)
  return () => query.removeEventListener('change', onChange)
}

/** Whether the screen is narrow. For views that show something else there; anything less is done in CSS. */
export const usePhone = () => useSyncExternalStore(subscribe, () => query.matches)
