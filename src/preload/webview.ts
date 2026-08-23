import { ipcRenderer } from 'electron'
import type {
  ClickableElement,
  ElementStatus,
  ExtractedField,
  ExtractedPage,
  FieldApplyResult,
  FieldSuggestion
} from '@shared/types/pageModel'

// Attached to every WebContentsView that hosts a third-party job site.
// Runs in the page's own document/DOM (shares the DOM, not the page's JS
// realm) so it can read/fill form fields without exposing Node or
// ipcRenderer to the hosted page itself.

const SKIPPED_INPUT_TYPES = new Set(['hidden', 'submit', 'button', 'image', 'reset'])
const CHECKABLE_TYPES = new Set(['checkbox', 'radio'])

function collectLabel(el: Element): string {
  const asControl = el as HTMLInputElement
  if (asControl.labels && asControl.labels.length > 0) {
    const text = asControl.labels[0].textContent?.trim()
    if (text) return text
  }

  const ariaLabel = el.getAttribute('aria-label')
  if (ariaLabel) return ariaLabel

  const labelledBy = el.getAttribute('aria-labelledby')
  if (labelledBy) {
    const labelEl = document.getElementById(labelledBy)
    if (labelEl?.textContent?.trim()) return labelEl.textContent.trim()
  }

  const placeholder = el.getAttribute('placeholder')
  if (placeholder) return placeholder

  // Fallback: nearest preceding text within the same form group. Skip
  // non-content tags (a <style>/<script> sibling's textContent is raw
  // CSS/JS, not a label) and anything implausibly long to be a label.
  const NON_LABEL_TAGS = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEMPLATE'])
  const MAX_LABEL_LENGTH = 120
  let sibling = el.previousElementSibling
  while (sibling) {
    if (!NON_LABEL_TAGS.has(sibling.tagName)) {
      const text = sibling.textContent?.trim()
      if (text && text.length <= MAX_LABEL_LENGTH) return text
    }
    sibling = sibling.previousElementSibling
  }

  return ''
}

const MAX_CLICKABLE_TEXT_LENGTH = 200
const MAX_BODY_TEXT_EXCERPT = 3000

function extractPage(): ExtractedPage {
  const fields: ExtractedField[] = []
  const clickables: ClickableElement[] = []
  let counter = 0

  const fieldElements = document.querySelectorAll('input, select, textarea, [contenteditable="true"]')
  fieldElements.forEach((el) => {
    const tag = el.tagName.toLowerCase()
    if (tag === 'input' && SKIPPED_INPUT_TYPES.has((el as HTMLInputElement).type)) return

    const id = String(counter++)
    el.setAttribute('data-nexus-id', id)

    let value = ''
    let checked: boolean | undefined
    if (tag === 'input' && CHECKABLE_TYPES.has((el as HTMLInputElement).type)) {
      checked = (el as HTMLInputElement).checked
    } else if (tag === 'input' || tag === 'textarea') {
      value = (el as HTMLInputElement | HTMLTextAreaElement).value
    } else if (tag === 'select') {
      value = (el as HTMLSelectElement).value
    } else {
      value = el.textContent ?? ''
    }

    fields.push({
      id,
      tag,
      type: tag === 'input' ? (el as HTMLInputElement).type : tag,
      label: collectLabel(el),
      name: el.getAttribute('name') ?? undefined,
      value,
      checked,
      required: el.hasAttribute('required')
    })
  })

  // Buttons/links the assistant can click on request (e.g. "Suivant",
  // "Postuler"). Submit-like ones still go through the confirmation gate
  // below when actually clicked - this only makes them discoverable.
  const clickableElements = document.querySelectorAll(
    'button, a[href], input[type="submit"], input[type="button"], [role="button"]'
  )
  clickableElements.forEach((el) => {
    if (el.hasAttribute('data-nexus-id')) return

    const id = String(counter++)
    el.setAttribute('data-nexus-id', id)

    const text =
      (el as HTMLInputElement).value?.trim() ||
      el.textContent?.trim() ||
      el.getAttribute('aria-label') ||
      ''

    clickables.push({
      id,
      tag: el.tagName.toLowerCase(),
      text: text.slice(0, MAX_CLICKABLE_TEXT_LENGTH)
    })
  })

  const bodyTextExcerpt = (document.body?.innerText ?? '').slice(0, MAX_BODY_TEXT_EXCERPT)

  return { url: location.href, title: document.title, fields, clickables, bodyTextExcerpt }
}

ipcRenderer.on('page:extract', (_event, payload: { requestId: string }) => {
  const page = extractPage()
  ipcRenderer.send('page:extracted', { requestId: payload.requestId, page })
})

// React (and similar frameworks) override the native value setter to track
// writes - setting `.value =` directly gets silently swallowed with no
// re-render. Must go through the prototype's own setter instead.
function setNativeValue(el: HTMLInputElement | HTMLTextAreaElement, value: string): void {
  const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype
  const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set
  setter?.call(el, value)
  el.dispatchEvent(new Event('input', { bubbles: true }))
  el.dispatchEvent(new Event('change', { bubbles: true }))
}

function highlight(el: HTMLElement): void {
  const previousOutline = el.style.outline
  el.style.outline = '2px solid #6c8cff'
  setTimeout(() => {
    el.style.outline = previousOutline
  }, 1500)
}

// Applies a suggestion, then re-reads the element to confirm the change
// actually stuck - some SPA form libraries silently reject values that
// don't pass their own validation, so "we sent the value" isn't proof it
// was applied.
function applyAndVerify(suggestion: FieldSuggestion): FieldApplyResult {
  const el = document.querySelector(`[data-nexus-id="${suggestion.fieldId}"]`)
  if (!el) return { fieldId: suggestion.fieldId, ok: false }

  const tag = el.tagName.toLowerCase()
  highlight(el as HTMLElement)

  if (tag === 'input' && CHECKABLE_TYPES.has((el as HTMLInputElement).type)) {
    const input = el as HTMLInputElement
    if (suggestion.checked === undefined) return { fieldId: suggestion.fieldId, ok: true }
    // A real click() toggles .checked via the browser's own default action
    // and fires input/change natively - more reliable than forcing the
    // property then synthesizing events ourselves.
    if (input.checked !== suggestion.checked) input.click()
    return { fieldId: suggestion.fieldId, ok: input.checked === suggestion.checked }
  }

  if (tag === 'input' || tag === 'textarea') {
    if (suggestion.value === undefined) return { fieldId: suggestion.fieldId, ok: true }
    setNativeValue(el as HTMLInputElement | HTMLTextAreaElement, suggestion.value)
    const actual = (el as HTMLInputElement | HTMLTextAreaElement).value
    return { fieldId: suggestion.fieldId, ok: actual === suggestion.value }
  }

  if (tag === 'select') {
    if (suggestion.value === undefined) return { fieldId: suggestion.fieldId, ok: true }
    const select = el as HTMLSelectElement
    select.value = suggestion.value
    select.dispatchEvent(new Event('change', { bubbles: true }))
    return { fieldId: suggestion.fieldId, ok: select.value === suggestion.value }
  }

  if (el.getAttribute('contenteditable') === 'true') {
    if (suggestion.value === undefined) return { fieldId: suggestion.fieldId, ok: true }
    el.textContent = suggestion.value
    el.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText', data: suggestion.value }))
    return { fieldId: suggestion.fieldId, ok: el.textContent === suggestion.value }
  }

  return { fieldId: suggestion.fieldId, ok: false }
}

ipcRenderer.on('page:fill', (_event, payload: { requestId: string; suggestions: FieldSuggestion[] }) => {
  const results = payload.suggestions.map(applyAndVerify)
  ipcRenderer.send('page:filled', { requestId: payload.requestId, results })
})

// Dispatches a REAL click event (not el.click()'s synthetic bypass) so it
// flows through the exact same capturing listeners below - a submit-like
// element clicked this way still gets held for user confirmation.
//
// Script-dispatched events are untrusted, and browsers only run the
// "focus follows click" default action for trusted (genuine user) clicks -
// so a synthetic click alone does NOT move focus. Call .focus() explicitly
// first so the element is genuinely focused afterwards (needed for e.g.
// paste_text, which sends a real keyboard paste to whatever has focus).
ipcRenderer.on('page:click', (_event, payload: { requestId: string; elementId: string }) => {
  const el = document.querySelector(`[data-nexus-id="${payload.elementId}"]`)
  const ok = Boolean(el)
  const sensitive = el ? looksLikeSubmit(el) : false
  if (el instanceof HTMLElement && typeof el.focus === 'function') el.focus()
  el?.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
  ipcRenderer.send('page:clicked', { requestId: payload.requestId, ok, sensitive })
})

// Secondary interactions beyond click/fill: hovering (to reveal a dropdown
// menu), double-click, and scrolling an off-screen element into view before
// interacting with it.
ipcRenderer.on(
  'page:interact',
  (_event, payload: { requestId: string; elementId: string; action: 'dblclick' | 'hover' | 'scroll' }) => {
    const el = document.querySelector(`[data-nexus-id="${payload.elementId}"]`)
    const ok = Boolean(el)
    if (el) {
      switch (payload.action) {
        case 'dblclick':
          el.dispatchEvent(new MouseEvent('dblclick', { bubbles: true, cancelable: true }))
          break
        case 'hover':
          el.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }))
          el.dispatchEvent(new MouseEvent('mouseenter', { bubbles: true }))
          break
        case 'scroll':
          ;(el as HTMLElement).scrollIntoView({ block: 'center' })
          break
      }
    }
    ipcRenderer.send('page:interacted', { requestId: payload.requestId, ok })
  }
)

ipcRenderer.on('page:elementStatus', (_event, payload: { requestId: string; elementId: string }) => {
  const el = document.querySelector(`[data-nexus-id="${payload.elementId}"]`)
  const status: ElementStatus = { exists: false, visible: false, enabled: false, inViewport: false }

  if (el) {
    status.exists = true
    const rect = el.getBoundingClientRect()
    const style = window.getComputedStyle(el)
    status.visible =
      rect.width > 0 && rect.height > 0 && style.display !== 'none' && style.visibility !== 'hidden'
    status.enabled = !(el as HTMLInputElement | HTMLButtonElement).disabled
    status.inViewport =
      rect.top >= 0 && rect.left >= 0 && rect.bottom <= window.innerHeight && rect.right <= window.innerWidth
  }

  ipcRenderer.send('page:elementStatusResult', { requestId: payload.requestId, status })
})

// --- Submit confirmation -------------------------------------------------
// Every click/submit that looks like it would send a job application is
// intercepted and held until the user explicitly confirms it from the side
// panel - job sites' ToS often forbid automated submissions, so a human
// must knowingly approve each real submit action. Field-filling above does
// NOT go through this gate; only the final send/apply action does.

const SUBMIT_KEYWORDS = [
  'apply',
  'submit',
  'postuler',
  'postulez',
  'candidater',
  'envoyer',
  'envoyer ma candidature',
  'soumettre',
  'send application',
  "send my application"
]

function looksLikeSubmit(el: Element): boolean {
  const tag = el.tagName.toLowerCase()
  if (tag === 'button' || tag === 'a') {
    if (el.getAttribute('type') === 'submit') return true
    const text = (el.textContent ?? '').trim().toLowerCase()
    return SUBMIT_KEYWORDS.some((k) => text.includes(k))
  }
  if (tag === 'input') {
    const input = el as HTMLInputElement
    if (input.type === 'submit') return true
    return SUBMIT_KEYWORDS.some((k) => (input.value ?? '').toLowerCase().includes(k))
  }
  return false
}

const approvedElements = new WeakSet<Element>()
const pendingElements = new Map<string, Element>()
let submitCounter = 0

function requestSubmitConfirmation(el: Element, label: string): void {
  const requestId = String(submitCounter++)
  pendingElements.set(requestId, el)
  ipcRenderer.send('submit:attemptDetected', { requestId, label, url: location.href })
}

document.addEventListener(
  'click',
  (event) => {
    const target = (event.target as Element | null)?.closest('button, input[type="submit"], a')
    if (!target || approvedElements.has(target) || !looksLikeSubmit(target)) return

    event.preventDefault()
    event.stopImmediatePropagation()

    const label =
      target.textContent?.trim() || (target as HTMLInputElement).value || 'Envoyer'
    requestSubmitConfirmation(target, label)
  },
  true
)

document.addEventListener(
  'submit',
  (event) => {
    const form = event.target as HTMLFormElement
    if (approvedElements.has(form)) return

    event.preventDefault()
    event.stopImmediatePropagation()
    requestSubmitConfirmation(form, 'Formulaire de candidature')
  },
  true
)

ipcRenderer.on('submit:confirmed', (_event, payload: { requestId: string }) => {
  const el = pendingElements.get(payload.requestId)
  if (!el) return
  pendingElements.delete(payload.requestId)

  approvedElements.add(el)
  const form = el instanceof HTMLFormElement ? el : el.closest('form')
  if (form) approvedElements.add(form)

  if (el instanceof HTMLFormElement) {
    if (el.requestSubmit) el.requestSubmit()
    else el.submit()
  } else {
    ;(el as HTMLElement).click()
  }
})

ipcRenderer.on('submit:cancelled', (_event, payload: { requestId: string }) => {
  pendingElements.delete(payload.requestId)
})
