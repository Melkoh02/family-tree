import type { ReactNode } from 'react'
import '../app-menu/app-menu.js'

/** The row above every page: the menu with all the apps, then the page's own links. */
export function AppNav({ children }: { children: ReactNode }) {
  return (
    <nav className="app-nav">
      <app-menu current="kin" />
      {children}
    </nav>
  )
}
