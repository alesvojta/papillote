/** The game's own message and question windows, drawn inside the stage so they scale with it. */
import { t } from '../i18n'
import { el, escapeHtml } from './dom'
import { sound } from './sound'

/** `details` is ready-made HTML shown below the text. */
interface Options { title: string; text?: string; details?: string; yes: string; no?: string; danger?: boolean }

function open({ title, text, details = '', yes, no, danger }: Options): Promise<boolean> {
  return new Promise(resolve => {
    const stage = document.getElementById('stage')!, behind = [...stage.children] as HTMLElement[]
    const before = document.activeElement as HTMLElement | null
    const node = el('overlay dialog', `<div class="card" role="alertdialog" aria-modal="true" aria-labelledby="dialog-title" ${text ? 'aria-describedby="dialog-text"' : ''}>
      <h2 id="dialog-title">${escapeHtml(title)}</h2>${text ? `<p id="dialog-text">${escapeHtml(text)}</p>` : ''}${details}
      <div>${no ? `<button data-answer="no">${escapeHtml(no)}</button>` : ''}<button class="yes ${danger ? 'danger' : ''}" data-answer="yes">${escapeHtml(yes)}</button></div></div>`)
    const close = (answer: boolean) => {
      removeEventListener('keydown', onKey, true)
      for (const b of behind) b.inert = false
      node.remove()
      if (before?.isConnected) before.focus()
      sound.tap()
      resolve(answer)
    }
    const onKey = (e: KeyboardEvent) => {
      // The screen behind must not react to keys meant for the dialog.
      e.stopPropagation()
      if (e.key === 'Escape') close(false)
    }
    node.addEventListener('click', e => {
      const answer = (e.target as HTMLElement).closest<HTMLElement>('[data-answer]')?.dataset.answer
      if (answer || e.target === node) close(answer === 'yes')
    })
    addEventListener('keydown', onKey, true)
    // Nothing behind the dialog can be clicked or reached with Tab.
    for (const b of behind) b.inert = true
    stage.append(node)
    // Enter must not delete anything by accident, so the safe answer has the focus.
    node.querySelector<HTMLElement>(danger && no ? '[data-answer=no]' : '.yes')!.focus()
  })
}

/** A question. Escape and a click outside mean no. */
export const ask = (o: Omit<Options, 'no'>) => open({ ...o, no: t.dialog.cancel })
/** A message with a single button. */
export const tell = (title: string, text?: string) => open({ title, text, yes: t.dialog.ok })

/**
 * A card above one screen. Escape, a click outside and its round button close it; every other
 * button goes to `onButton`. Returns what closes it; `onClose` runs however that happens.
 */
export function openCard(over: HTMLElement, className: string, html: string, onButton: (button: HTMLElement) => void, onClose = () => {}): () => void {
  // A card below this one keeps whatever it has already put out of reach.
  const behind = ([...over.children] as HTMLElement[]).filter(b => !b.inert), before = document.activeElement as HTMLElement | null
  const node = el('overlay', `<div class="card ${className}" role="dialog" aria-modal="true">${html}<button class="round close" data-close aria-label="${t.gramophone.close}">✕</button></div>`)
  const close = () => {
    removeEventListener('keydown', onKey, true)
    for (const b of behind) b.inert = false
    node.remove()
    if (before?.isConnected) before.focus()
    onClose()
  }
  const dismiss = () => { sound.page(); close() }
  const onKey = (e: KeyboardEvent) => {
    // A question asked above this card has the keys for itself.
    if (node.closest('[inert]')) return
    e.stopPropagation()
    if (e.key === 'Escape') dismiss()
  }
  node.addEventListener('click', e => {
    // The screen below has its own meaning for clicks.
    e.stopPropagation()
    const button = (e.target as HTMLElement).closest<HTMLElement>('button')
    if (e.target === node || button?.dataset.close !== undefined) dismiss()
    else if (button) onButton(button)
  })
  addEventListener('keydown', onKey, true)
  for (const b of behind) b.inert = true
  over.append(node)
  node.querySelector<HTMLElement>('.close')!.focus({ preventScroll: true })
  return close
}
