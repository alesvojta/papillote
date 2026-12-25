/**
 * The first meeting of two devices. The short code only leads to a temporary room, where the
 * inviting device hands over the restaurant with the long secret both use from then on.
 */
import type { Message } from './link'
import type { Person } from './protocol'
import { copyOf, isNewer, readPerson, readShared, secret, toSend, type Seat, type Shared } from './shared'

/** Without letters that look or sound alike. */
const LETTERS = 'ABCDEFHJKLMNPRSTUVXYZ'
export const newCode = () => [...crypto.getRandomValues(new Uint32Array(4))].map(n => LETTERS[n % LETTERS.length]).join('')
export const readCode = (text: string) => /^#?([A-Z]{4})$/.exec(text.trim().toUpperCase())?.[1] ?? null

type Send = (m: Message) => void

/** The inviting side. `done` gets the restaurant with its new room and new player. */
export class Inviter {
  private finished = false
  constructor(private shared: Shared, private send: Send, private done: (s: Shared) => void) {}
  receive(m: Message) {
    if (this.finished) return
    if (m.t === 'peer' && m.on) this.send({ t: 'offer', id: this.shared.id, seat: 1 - this.shared.seat })
    if (m.t !== 'accept') return
    this.finished = true
    const seat = 1 - this.shared.seat as Seat
    const people: Shared['people'] = [...this.shared.people]
    people[seat] = readPerson(m.me)
    // A new room shuts out the device that sat here before.
    const shared: Shared = { ...this.shared, people, room: secret() }
    this.send({ t: 'welcome', shared: { ...toSend(shared), id: shared.id, room: shared.room, people, seat } })
    this.done(shared)
  }
}

export interface Shelf {
  /** An older copy of the same restaurant and seat on this device. */
  find(id: string, seat: Seat): Shared | null
  hasSpace(): boolean
}
/** The invited side. */
export class Joiner {
  constructor(private me: Person, private shelf: Shelf, private send: Send, private done: (s: Shared) => void, private full: () => void) {}
  receive(m: Message) {
    if (m.t === 'offer') {
      if (this.shelf.hasSpace() || this.shelf.find(String(m.id), m.seat as Seat)) this.send({ t: 'accept', me: this.me })
      else this.full()
    }
    if (m.t !== 'welcome') return
    const shared = readShared(m.shared)
    if (!shared) return
    const old = this.shelf.find(shared.id, shared.seat)
    this.done(old && isNewer(old, shared) ? { ...shared, ...copyOf(old) } : shared)
  }
}
