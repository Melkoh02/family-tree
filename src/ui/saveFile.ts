/** Hands the browser a file to save. */
export function saveFile(name: string, content: string, type: string): void {
  const url = URL.createObjectURL(new Blob([content], { type }))
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.click()
  // Some browsers only start reading it after the click has been handled.
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
}

export const safeFileName = (name: string) => name.replace(/[^\p{L}\p{N} '’-]+/gu, ' ').replace(/\s+/g, ' ').trim() || 'Family tree'
