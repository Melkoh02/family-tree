import { useState } from 'react'

/** Runs a save one at a time and keeps what went wrong. The form decides what happens when it works. */
export function useSave(describe: (error: unknown) => string) {
  const [problem, setProblem] = useState<string>()
  const [isSaving, setIsSaving] = useState(false)

  const save = async (action: () => Promise<unknown>): Promise<boolean> => {
    if (isSaving) return false
    setIsSaving(true)
    setProblem(undefined)
    try {
      await action()
      return true
    } catch (error) {
      setProblem(describe(error))
      return false
    } finally {
      setIsSaving(false)
    }
  }
  return { save, isSaving, problem, setProblem }
}
