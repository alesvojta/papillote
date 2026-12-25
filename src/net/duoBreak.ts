/**
 * A break for two. Both act at once and see their own clicks immediately; the founder's
 * browser decides the order. Any change takes back both players' consent to open.
 */
import { applyAction, isShared, readAction, type SharedAction, type BreakAction, type BreakSource } from '../game/break'
import { RECORD_IDS, type RecipeId } from '../game/content'
import { rescue } from '../game/save'
import { readCopy, toSend, type Shared } from './shared'

export interface Wire {
  readonly together: boolean
  readonly online: boolean
  readonly replaced: boolean
  send<M extends { t: string }>(m: M): void
}
/** The latest thing worth telling the players. */
export type News = { who: number; action: SharedAction } | { gift: number } | { lostShift: true }

function readShared(raw: unknown): SharedAction | null {
  const action = readAction(raw)
  return action && isShared(action) ? action : null
}

export class DuoBreak implements BreakSource {
  ready: [boolean, boolean] = [false, false]
  news: News | null = null
  private ack = 0
  private last = 0
  private waiting: { n: number; a: SharedAction }[] = []

  constructor(readonly shared: Shared, readonly wire: Wire, private store: () => void, private changed: () => void, private start: () => void) {}

  get me() { return this.shared.seat }
  get save() { return this.shared.burgers }
  tier(r: RecipeId) { return this.shared.tiers[this.me][r] ?? 1 }

  act(action: BreakAction): boolean {
    if (!isShared(action) || !this.wire.together || !this.apply(action, this.me)) return false
    if (this.me === 0) this.publish({ who: 0, action })
    else {
      this.waiting.push({ n: ++this.last, a: action })
      this.wire.send({ t: 'act', n: this.last, a: action })
    }
    return true
  }
  setReady(on: boolean) {
    if (!this.wire.together) return
    this.ready[this.me] = on
    if (this.me === 1) this.wire.send({ t: 'ready', on, seen: this.shared.changes })
    else this.publish()
    this.maybeStart()
  }

  private apply(a: SharedAction, who: number): boolean {
    if (!applyAction(this.save, a, RECORD_IDS, this.shared.tiers[who])) return false
    this.shared.changes++
    this.ready = [false, false]
    return true
  }
  private maybeStart() {
    if (this.me === 0 && this.ready[0] && this.ready[1]) this.start()
  }

  // ---- The founder's side

  /** Puts a new break in order and tells the other browser about it. */
  settle() {
    this.ready = [false, false]
    const gift = rescue(this.save)
    if (gift) this.shared.changes++
    this.publish(gift ? { gift } : undefined)
  }
  publish(news?: News) {
    if (news) this.news = news
    this.store()
    this.wire.send({ t: 'break', copy: toSend(this.shared), ready: this.ready, ack: this.ack, news })
  }
  receiveAct(n: unknown, raw: unknown) {
    if (Number.isSafeInteger(n)) this.ack = n as number
    const action = readShared(raw)
    this.publish(action && this.apply(action, 1) ? { who: 1, action } : undefined)
    this.changed()
  }
  receiveReady(on: boolean, seen: unknown) {
    // Consent given before the latest change arrived does not count.
    this.ready[1] = on && seen === this.shared.changes
    this.publish()
    this.changed()
    this.maybeStart()
  }

  // ---- The other side

  accept(m: { [key: string]: any }) {
    const copy = readCopy(m.copy)
    if (!copy) return
    Object.assign(this.shared, copy)
    this.ready = [m.ready?.[0] === true, m.ready?.[1] === true]
    this.store()
    this.waiting = this.waiting.filter(w => w.n > m.ack)
    for (const w of this.waiting) this.apply(w.a, 1)
    if (m.news) {
      const action = readShared(m.news.action)
      if (action) this.news = { who: m.news.who === 0 ? 0 : 1, action }
      else if (Number.isSafeInteger(m.news.gift)) this.news = { gift: m.news.gift }
    }
    this.changed()
  }

  /** A new connection: numbering starts over and nobody has agreed to anything. */
  restart() {
    this.ack = this.last = 0
    this.waiting = []
    this.unready()
  }
  unready() {
    if (!this.ready[0] && !this.ready[1]) return
    this.ready = [false, false]
    this.changed()
  }
}
