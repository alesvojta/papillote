import { t } from '../i18n/cs'
import type { Link } from '../net/link'
import { el } from './dom'
import { sound, unlock } from './sound'

/** Waiting for the other player at the first meeting: the inviting side shows the code, the invited one looks for it. */
export class PairView {
  readonly root = el('title pairing')
  private status = ''

  constructor(code: string, inviting: boolean, private link: Link, private onCancel: () => void, private onTaken: () => void) {
    const address = `${location.origin}${location.pathname}#${code}`
    // Browsers allow copying only on secure pages.
    const canCopy = !!navigator.clipboard
    this.root.innerHTML = `<div class="card">
      <h2>${inviting ? t.pair.inviteTitle : t.pair.joinTitle}</h2><div class="code">${code}</div>
      ${inviting ? `<p>${t.pair.inviteText}</p><p class="address">${address}</p>` : `<p>${t.pair.joinText}</p>`}
      <p class="status" role="status"></p>
      <div class="actions"><button class="plain" data-do="cancel">${t.title.cancel}</button>${
        inviting && canCopy ? `<button class="big" data-do="copy">${t.pair.copy}</button>` : ''}</div></div>`
    this.root.addEventListener('click', e => {
      const node = (e.target as HTMLElement).closest<HTMLElement>('[data-do]')
      if (!node) return
      unlock()
      sound.tap()
      if (node.dataset.do === 'cancel') return this.onCancel()
      void navigator.clipboard.writeText(address).then(() => { node.textContent = t.pair.copied }, () => {})
    })
  }

  destroy() { this.root.remove() }

  frame() {
    if (this.link.taken) return this.onTaken()
    const status = this.link.online ? t.pair.waiting : t.duo.offline
    if (status === this.status) return
    this.status = status
    this.root.querySelector('.status')!.textContent = status
  }
}
