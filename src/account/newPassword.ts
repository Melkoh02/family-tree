// Without letters and digits that look alike, since people read these out or copy them by hand.
const LETTERS = 'abcdefghjkmnpqrstuvwxyz23456789'

/** A random password that is easy to pass on, such as "k7wq-m3xe-tr9a-hd2p". */
export function suggestPassword(): string {
  const letters: string[] = []
  while (letters.length < 16) {
    // Bytes past the last full round would make the first letters more likely.
    const [byte] = crypto.getRandomValues(new Uint8Array(1))
    if (byte < 256 - (256 % LETTERS.length)) letters.push(LETTERS[byte % LETTERS.length])
  }
  return letters.join('').replace(/.{4}(?=.)/g, '$&-')
}
