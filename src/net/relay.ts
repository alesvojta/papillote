/** Where the relay lives and how to reach its rooms. */
import { Link, type Message } from './link'
import type { Shared } from './shared'

const ONLINE = 'undercooked-relay.undercooked-relay.workers.dev'
const params = new URLSearchParams(location.search)
// At home the relay runs beside the dev server; ?lag=60&jitter=40 pretends a slow network.
const RELAY = location.protocol === 'https:' ? `wss://${ONLINE}` : `ws://${location.hostname}:${Number(params.get('port')) || 8787}`
const open = (path: string, receive: (m: Message) => void) =>
  new Link(`${RELAY}/${path}`, receive, Number(params.get('lag')) || 0, Number(params.get('jitter')) || 0)

export const joinRoom = (s: Shared, receive: (m: Message) => void) =>
  open(`room/${s.room}?role=${s.seat === 0 ? 'host' : 'guest'}`, receive)
/** The key lets the same browser come back after an outage, and nobody else take its place. */
export const joinInvite = (code: string, role: 'host' | 'guest', key: string, receive: (m: Message) => void) =>
  open(`invite/${code}?role=${role}&key=${key}`, receive)
