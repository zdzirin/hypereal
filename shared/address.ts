/** Room numbers are stable addresses. A word or phrase is another way to find one. */
export function roomAddress(query: string) {
  const key = query.trim().toLocaleLowerCase('en').normalize('NFKC')
  if (/^\d+$/.test(key)) return 'r' + BigInt(key)
  let hash = 14695981039346656037n
  for (const byte of new TextEncoder().encode(key)) {
    hash = BigInt.asUintN(64, (hash ^ BigInt(byte)) * 1099511628211n)
  }
  return 'r' + (hash % 1000000000000n)
}
