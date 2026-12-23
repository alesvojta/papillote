/** The game's own message and question windows, drawn inside the stage so they scale with it. */
import { t } from '../i18n/cs'
import { el, escapeHtml } from './dom'
import { sound } from './sound'

interface Options { title: string; text?: string; yes: string; no?: string; danger?: boolean }

function open({ title, text, yes, no, danger }: Options): Promise<boolean> {
  return new Promise(resolve => {
    const stage = document.getElementById('stage')!, behind = [...stage.children] as HTMLElement[]
    const before = document.activeElement as HTMLElement | null
    const node = el('overlay dialog', `<div class="card" role="alertdialog" aria-modal="true" aria-labelledby="dialog-title" ${text ? 'aria-describedby="dialog-text"' : ''}>
      <h2 id="dialog-title">${escapeHtml(title)}</h2>${text ? `<p id="dialog-text">${escapeHtml(text)}</p>` : ''}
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
export const ask = (o: { title: string; text?: string; yes: string; danger?: boolean }) => open({ ...o, no: t.dialog.cancel })
/** A message with a single button. */
export const tell = (title: string, text?: string) => open({ title, text, yes: t.dialog.ok })
