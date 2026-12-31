import { useSyncExternalStore } from 'react'

function subscribe(onChange: () => void) {
  addEventListener('hashchange', onChange)
  return () => removeEventListener('hashchange', onChange)
}

/** What follows the # in the address. Pages live there because a static host only serves one page. */
export const useRoute = () => useSyncExternalStore(subscribe, () => location.hash.slice(1))

const idAfter = (prefix: string, route: string) => (route.startsWith(prefix) && /^[0-9a-f-]{36}$/.test(route.slice(prefix.length)) ? route.slice(prefix.length) : undefined)

export const treeLink = (id: string) => `#tree/${id}`

/** The tree a route is for, if any. */
export const treeInRoute = (route: string) => idAfter('tree/', route)

/** The whole address, to send to someone. */
export const inviteLink = (id: string) => `${location.origin}${location.pathname}#invite/${id}`

/** The invite a route is for, if any. */
export const inviteInRoute = (route: string) => idAfter('invite/', route)

export const comparisonLink = (id: string) => `#compare/${id}`

/** The whole address, to send to someone. */
export const comparisonAddress = (id: string) => location.origin + location.pathname + comparisonLink(id)

/** The comparison a route is for, if any. */
export const comparisonInRoute = (route: string) => idAfter('compare/', route)
