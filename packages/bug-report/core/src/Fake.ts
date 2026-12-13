export type Digest = Uint8Array

export const secret = { "~redacted": true } as const

const alphabet = "abcdefghijklmnopqrstuvwxyz"

const shortestKey = 8

const byteAt = (digest: Digest, index: number): number => digest[index % digest.length] ?? 0

const letterAt =
  (digest: Digest) =>
  (index: number): string =>
    alphabet.charAt((byteAt(digest, index) + Math.floor(index / digest.length) * 7) % alphabet.length)

const letters = (digest: Digest, length: number): string =>
  Array.from({ length }, (_, index) => letterAt(digest)(index)).join("")

const lengthBand = (length: number): number => (length === 0 ? 0 : 2 ** Math.floor(Math.log2(length)))

export const text = (digest: Digest, original: string): string => letters(digest, lengthBand(original.length))

export const key = (digest: Digest, original: string): string =>
  letters(digest, Math.max(shortestKey, lengthBand(original.length)))

const fraction = (digest: Digest): number =>
  Array.from({ length: 6 }, (_, index) => byteAt(digest, index)).reduce((sum, byte) => sum * 256 + byte, 0) / 2 ** 48

const cents = (digest: Digest): number => (1 + (byteAt(digest, 6) % 99)) / 100

const wholeDigits = (magnitude: number): number => Math.floor(Math.log10(magnitude)) + 1

const sameDigits = (digest: Digest, magnitude: number): number => {
  const lowest = 10 ** (wholeDigits(magnitude) - 1)

  return lowest + Math.floor(fraction(digest) * 9 * lowest)
}

const fakeMagnitude = (digest: Digest, magnitude: number): number => {
  if (magnitude < 1) return cents(digest)

  if (Number.isInteger(magnitude)) return sameDigits(digest, magnitude)

  return sameDigits(digest, magnitude) + cents(digest)
}

export const amount = (digest: Digest, original: number): number =>
  original === 0 ? 0 : Math.sign(original) * fakeMagnitude(digest, Math.abs(original))

const uuidByte = (byte: number, index: number): number => {
  if (index === 6) return 0x70 | (byte & 0x0f)

  if (index === 8) return 0x80 | (byte & 0x3f)

  return byte
}

const hex = (byte: number): string => byte.toString(16).padStart(2, "0")

export const id = (digest: Digest): string => {
  const digits = Array.from({ length: 16 }, (_, index) => hex(uuidByte(byteAt(digest, index), index))).join("")

  return [digits.slice(0, 8), digits.slice(8, 12), digits.slice(12, 16), digits.slice(16, 20), digits.slice(20)].join(
    "-"
  )
}

export const flip = (digest: Digest, original: boolean): boolean => original !== (byteAt(digest, 0) % 2 === 1)
