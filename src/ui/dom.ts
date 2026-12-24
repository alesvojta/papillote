/** Shows on an order how much the bonus still pays. `share` is out of the full one, `full`. */
export function showBonus(node: HTMLElement, share: number, full: number, text: (percent: number) => string) {
  const badge = node.querySelector('strong')!, now = text(Math.ceil(share * 100))
  if (share <= 0 || badge.textContent === now) return
  badge.textContent = now
  node.style.setProperty('--bonus', `${Math.round(share / full * 100)}%`)
}
export function el(className: string, html = '', tag = 'div'): HTMLElement {
  const node = document.createElement(tag)
  node.className = className
  node.innerHTML = html
  return node
}

export const escapeHtml = (s: string) => s.replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`)

export const img = (src: string, className = '') => `<img src="${src}" class="${className}" alt="" draggable="false" decoding="sync">`
export const place = (node: HTMLElement, x: number, y: number, extra = '') => {
  node.style.transform = `translate(${x}px, ${y}px) ${extra}`
}

/** Keeps a parent's children matched to a list, reusing elements so CSS transitions run. */
export class Keyed<T> {
  private nodes = new Map<string | number, HTMLElement>()
  constructor(
    private parent: HTMLElement,
    private key: (item: T) => string | number,
    private make: (item: T) => HTMLElement,
    private update: (node: HTMLElement, item: T) => void = () => {},
  ) {}
  sync(items: readonly T[]) {
    const seen = new Set<string | number>()
    for (const item of items) {
      const k = this.key(item)
      seen.add(k)
      let node = this.nodes.get(k)
      if (!node) {
        node = this.make(item)
        this.nodes.set(k, node)
        this.parent.append(node)
      }
      this.update(node, item)
    }
    for (const [k, node] of this.nodes) if (!seen.has(k)) { node.remove(); this.nodes.delete(k) }
  }
}
