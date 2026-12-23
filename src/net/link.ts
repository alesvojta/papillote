/**
 * One player's connection to the relay: reconnects by itself, notices silence,
 * measures the round trip to the other player and can pretend to be a slow network.
 */
export type Role = 'host' | 'guest'
export interface Message { t: string; [key: string]: unknown }

const PING_EVERY = 1000
/** Silence longer than this means the connection to the relay is dead. */
const RELAY_SILENCE = 5000
/** Silence longer than this means the other player is not there, whatever the relay says. */
const PEER_SILENCE = 3000
const RETRY = [300, 700, 1500, 3000]
const REPLACED = 4000
/** Someone else already sits at this invitation. */
const TAKEN = 4001
/** Texts end up in the page, so nothing from the network may bring markup along. */
const plain = (_: string, value: unknown) => typeof value === 'string' ? value.replace(/[<>&"'`]/g, '') : value

export class Link {
  /** Connected to the relay. */
  online = false
  /** Another tab or device took this player's place; reconnecting would fight over it. */
  replaced = false
  /** The place belongs to someone else, so there is no point in trying again. */
  taken = false
  /** Recent round trips to the other player, in milliseconds. */
  trips: number[] = []
  drops = 0

  private ws: WebSocket | null = null
  private heard = 0
  private peerHeard = 0
  private peerOn = false
  private tries = 0
  private wasOnline = false
  private nextDelivery = 0
  private timer: number

  constructor(
    private url: string,
    private receive: (m: Message) => void,
    /** Pretended one-way delay and its random extra, in milliseconds. */
    private lag = 0, private jitter = 0,
  ) {
    this.connect()
    this.timer = window.setInterval(() => this.beat(), PING_EVERY)
  }

  /** The other player is connected and answering. */
  get together() { return this.online && this.peerOn && performance.now() - this.peerHeard < PEER_SILENCE }

  send<M extends { t: string }>(m: M) { if (this.ws?.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify(m)) }

  close() {
    clearInterval(this.timer)
    this.replaced = true
    this.ws?.close()
  }

  private connect() {
    const ws = this.ws = new WebSocket(this.url)
    this.heard = performance.now()
    ws.onopen = () => {
      if (ws !== this.ws) return
      this.online = this.wasOnline = true
      this.tries = 0
    }
    ws.onmessage = e => {
      if (ws !== this.ws) return
      this.heard = performance.now()
      if (e.data === 'pong') return
      const message = JSON.parse(e.data, plain) as Message
      if (!this.lag && !this.jitter) return this.handle(message)
      // Messages may be late but, as on a real connection, never out of order.
      this.nextDelivery = Math.max(this.nextDelivery, performance.now() + this.lag + Math.random() * this.jitter)
      setTimeout(() => { if (ws === this.ws) this.handle(message) }, this.nextDelivery - performance.now())
    }
    ws.onclose = e => {
      if (ws !== this.ws) return
      if (e.code === REPLACED) this.replaced = true
      if (e.code === TAKEN) this.taken = true
      this.lost()
    }
  }

  private lost() {
    if (this.wasOnline) this.drops++
    this.ws = null
    this.online = this.wasOnline = this.peerOn = false
    if (this.replaced || this.taken) return
    setTimeout(() => { if (!this.replaced) this.connect() }, RETRY[Math.min(this.tries++, RETRY.length - 1)])
  }

  private beat() {
    if (!this.ws) return
    if (performance.now() - this.heard > RELAY_SILENCE) {
      const dead = this.ws
      this.lost()
      dead.close()
      return
    }
    if (this.ws.readyState !== WebSocket.OPEN) return
    this.ws.send('ping')
    this.send({ t: 'ask', at: performance.now() })
  }

  private handle(m: Message) {
    if (m.t === 'peer') {
      this.peerOn = m.on === true
      this.peerHeard = performance.now()
    } else {
      this.peerOn = true
      this.peerHeard = performance.now()
    }
    if (m.t === 'ask') return this.send({ t: 'answer', at: m.at })
    if (m.t === 'answer') {
      this.trips = [...this.trips, performance.now() - Number(m.at)].slice(-20)
      return
    }
    this.receive(m)
  }
}
