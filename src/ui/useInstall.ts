import { useSyncExternalStore } from 'react'

/** Not in TypeScript's own types yet: only Chrome, Edge and the like have it. */
type InstallPrompt = Event & { prompt: () => Promise<unknown> }

let prompt: InstallPrompt | undefined
const listeners = new Set<() => void>()

function setPrompt(next: InstallPrompt | undefined) {
  prompt = next
  for (const listener of listeners) listener()
}

/** Has to run before the page shows, as browsers only offer this once. */
export function listenForInstall() {
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault()
    setPrompt(event as InstallPrompt)
  })
  window.addEventListener('appinstalled', () => setPrompt(undefined))
}

function install() {
  const current = prompt
  // The browser lets each prompt be used once.
  setPrompt(undefined)
  void current?.prompt()
}

const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** Installs Kin as an app, or undefined when the browser can't or already did. iPhones only do it from their own menu. */
export const useInstall = () => (useSyncExternalStore(subscribe, () => prompt) ? install : undefined)
