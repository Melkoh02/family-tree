import type { ReactNode } from 'react'
import '../app-menu/app-menu.js'
import { PersonPortrait } from '../avatar/PersonPortrait.tsx'
import { samples } from '../family/samples/index.ts'
import './account.css'

const PRINTS = ['ruth', 'ingrid', 'maya'].map((name) => samples[0].family.people.find(({ givenName }) => givenName.toLowerCase() === name)!)

/** An album page with a form on it, for everything that happens before someone reaches their trees. */
export function AccountPage({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main className="account">
      <div className="account-page">
        <p className="account-name"><app-menu current="kin" />Kin</p>
        <div className="account-prints" aria-hidden="true">
          {PRINTS.map((person) => (
            <div key={person.id}>
              <PersonPortrait person={person} />
            </div>
          ))}
        </div>
        <h1>{title}</h1>
        {children}
      </div>
    </main>
  )
}
