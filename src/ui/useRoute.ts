import { useSyncExternalStore } from 'react'

function subscribe(onChange: () => void) {
  addEventListener('hashchange', onChange)
  return () => removeEventListener('hashchange', onChange)
}

/** What follows the # in the address. Pages live there because a static host only serves one page. */
export const useRoute = () => useSyncExternalStore(subscribe, () => location.hash.slice(1))

const TREE_PREFIX = 'tree/'

export const treeLink = (id: string) => `#${TREE_PREFIX}${id}`

/** The tree a route is for, if any. */
export const treeInRoute = (route: string) => (/^tree\/[0-9a-f-]{36}$/.test(route) ? route.slice(TREE_PREFIX.length) : undefined)
