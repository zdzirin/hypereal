// Private HTTP previews don't expose the Clipboard API on all phones. A temporary
// selection must be inside the active modal, since the rest of the page is inert.
export async function copyLink(link: string, source: HTMLElement | null) {
  if (navigator.clipboard) {
    try {
      await navigator.clipboard.writeText(link)
      return true
    } catch {
      /* Some browsers allow a manual selection instead. */
    }
  }
  const field = document.createElement('textarea')
  const focus = document.activeElement
  field.style.cssText = 'position:fixed;top:0;left:0;width:1px;height:1px;opacity:0;font-size:16px'
  field.value = link
  field.readOnly = true
  const root = source?.closest('dialog') ?? document.body
  try {
    root.append(field)
    field.select()
    field.setSelectionRange(0, link.length)
    return document.execCommand('copy')
  } catch {
    return false
  } finally {
    field.remove()
    if (focus instanceof HTMLElement) focus.focus({ preventScroll: true })
  }
}
