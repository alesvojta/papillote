/**
 * The relay for two players. A room holds at most one host and one guest and passes
 * messages between them unread. It stores nothing.
 */
import { DurableObject } from 'cloudflare:workers'

interface Env { ROOMS: DurableObjectNamespace<Room> }
type Role = 'host' | 'guest'

const MAX_MESSAGE = 8 * 1024
/** Close code for a connection replaced by a newer one in the same role. */
const REPLACED = 4000

export class Room extends DurableObject<Env> {
  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env)
    // Answered without waking the room, so an idle pair costs nothing.
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'))
  }

  async fetch(request: Request): Promise<Response> {
    const role = new URL(request.url).searchParams.get('role') as Role
    const other: Role = role === 'host' ? 'guest' : 'host'
    for (const old of this.ctx.getWebSockets(role)) old.close(REPLACED, 'replaced')

    const { 0: client, 1: server } = new WebSocketPair()
    this.ctx.acceptWebSocket(server, [role])
    server.send(JSON.stringify({ t: 'peer', on: this.open(other).length > 0 }))
    this.tell(other, JSON.stringify({ t: 'peer', on: true }))
    return new Response(null, { status: 101, webSocket: client })
  }

  webSocketMessage(ws: WebSocket, message: string | ArrayBuffer) {
    if (typeof message !== 'string' || message.length > MAX_MESSAGE) return
    this.tell(this.otherOf(ws), message)
  }
  webSocketClose(ws: WebSocket) { this.left(ws) }
  webSocketError(ws: WebSocket) { this.left(ws) }

  private left(ws: WebSocket) {
    const [role] = this.ctx.getTags(ws)
    // A replaced connection has a successor, so nobody is missing.
    if (this.open(role).some(s => s !== ws)) return
    this.tell(this.otherOf(ws), JSON.stringify({ t: 'peer', on: false }))
  }
  private otherOf(ws: WebSocket): Role { return this.ctx.getTags(ws)[0] === 'host' ? 'guest' : 'host' }
  private open(role: string) { return this.ctx.getWebSockets(role).filter(s => s.readyState === WebSocket.OPEN) }
  private tell(role: Role, message: string) { for (const s of this.open(role)) s.send(message) }
}

/** Browsers always say which page opens a connection. Only a page on the relay's own host may. */
function fromGame(request: Request, url: URL): boolean {
  const origin = request.headers.get('Origin')
  return !!origin && URL.canParse(origin) && new URL(origin).hostname === url.hostname
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url)
    const code = /^\/room\/([A-Z]{4})$/.exec(url.pathname)?.[1]
    if (!code || !['host', 'guest'].includes(url.searchParams.get('role') ?? '')) return new Response('Not found', { status: 404 })
    if (request.headers.get('Upgrade') !== 'websocket') return new Response('Expected a WebSocket', { status: 426 })
    if (!fromGame(request, url)) return new Response('Forbidden', { status: 403 })
    return env.ROOMS.get(env.ROOMS.idFromName(code)).fetch(request)
  },
}
