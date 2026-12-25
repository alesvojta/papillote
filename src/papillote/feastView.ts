/** The final scene: a long table where everyone from the street sits down with the player. */
import { bistroDishArt } from '../bistro/art'
import type { PlayerSave } from '../game/save'
import { t } from '../i18n'
import { emptyPlateArt, plateArt } from '../sushi/art'
import { cookArt, dishArt, playerArt, waiterArt } from '../ui/art'
import { el, escapeHtml, img } from '../ui/dom'
import { sound } from '../ui/sound'
import { criticArt } from './criticArt'
import { candleArt, feastGuestArt, feastTableArt, hallArt, toastArt, type FeastGuest } from './feastArt'

/** Who sits where; those behind come first. */
const BEHIND: [FeastGuest, x: number][] = [['green', 172], ['red', 278], ['purple', 1002], ['lime', 1108]]
const FRONT: [FeastGuest, x: number][] = [['cap', 120], ['crown', 224], ['bow', 328], ['pearls', 952], ['chopsticks', 1056], ['headband', 1160]]
/** Raised glasses: the sleeve and the skin of whoever holds them. */
const TOASTS: [x: number, y: number, sleeve: string, skin: string, side: string][] = [
  [70, 404, '#4c8fd0', '#f3bf95', 'left'], [586, 424, '#fffaf0', '#f3c6a0', ''], [793, 424, '#6b4470', '#f3c6a0', 'left'], [1210, 404, '#2473c4', '#eab48c', ''],
]
/** An empty sushi plate in a pile. */
const PILE = ['cucumber', 'avocado', 'shrimp', 'tuna'] as const

/** A picture with its middle at a point of the scene. `late` is how long after the scene opens it comes, in seconds. */
const at = (art: string, x: number, y: number, size: number, className: string, late = 0) =>
  `<span class="${className}" style="left:${x}px;top:${y}px;width:${size}px;animation-delay:${late.toFixed(2)}s">${img(art)}</span>`
/** Those in the middle sit down first. */
const seated = (art: string, x: number, y = 410, size = 170) => at(art, x, y, size, 'sitting', .3 + Math.abs(x - 640) / 900)

function sceneHtml({ name, look }: PlayerSave): string {
  const w = t.papillote.break.feast, [vendy, sasha] = t.cooks.names
  const known: [name: string, art: string, x: number, y?: number][] = [
    [vendy, cookArt(0), 432], ['René', waiterArt(), 536], [name || w.you, playerArt(look), 640, 404], [sasha, cookArt(1), 744], [w.critic, criticArt(), 848],
  ]
  const food: [art: string, x: number, y: number, size: number][] = [
    [dishArt('burger'), 118, 474, 84], [dishArt('milkshake'), 176, 462, 74], [dishArt('fries'), 230, 474, 82], [dishArt('cheeseburger'), 318, 474, 84], [candleArt(), 378, 452, 84],
    [bistroDishArt('salmon'), 452, 461, 84], [bistroDishArt('pear'), 556, 461, 80], [bistroDishArt('chicken'), 724, 461, 84], [bistroDishArt('vegetables'), 828, 461, 84], [candleArt(), 900, 452, 84],
    [plateArt('salmon'), 962, 474, 80], ...PILE.map((k, i): [string, number, number, number] => [emptyPlateArt(k), 1040, 490 - i * 9, 64]), [plateArt('cucumber'), 1112, 474, 80], [plateArt('shrimp'), 1190, 476, 78],
  ]
  const signs = [[t.street.burgers, 250, 160, '#6d3f34'], [t.street.bistro, 640, 146, '#f6dc9a'], [t.street.sushi, 1030, 156, '#2b3050']] as const
  return `${img(hallArt(), 'whole')}${signs.map(([sign, x, y, colour]) => `<div class="venue" style="left:${x}px;top:${y}px;color:${colour}">${escapeHtml(sign)}</div>`).join('')}
    ${BEHIND.map(([who, x]) => seated(feastGuestArt(who), x, 334, 156)).join('')}${FRONT.map(([who, x]) => seated(feastGuestArt(who), x)).join('')}${known.map(([, art, x, y]) => seated(art, x, y)).join('')}
    ${TOASTS.map(([x, y, sleeve, skin, side]) => at(toastArt(sleeve, skin), x, y, 104, `glass ${side}`, 1.1)).join('')}${img(feastTableArt(), 'whole')}${food.map(([art, x, y, size]) => at(art, x, y, size, 'food')).join('')}
    ${known.map(([who, , x]) => `<div class="name" style="left:${x}px">${escapeHtml(who)}</div>`).join('')}
    <div class="thanks"><h1 id="feast-title">${w.title}</h1><p id="feast-text">${w.text.join('<br>')}</p><button class="big">${w.goOn}</button></div>`
}

/** Covers the screen with the scene. The first tap only finishes the arrival of the guests, Escape leaves at any time. */
export function openFeast(over: HTMLElement, player: PlayerSave, onClose: () => void): void {
  const behind = ([...over.children] as HTMLElement[]).filter(b => !b.inert), before = document.activeElement as HTMLElement | null
  const node = el('feast', sceneHtml(player))
  for (const [k, v] of Object.entries({ role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'feast-title', 'aria-describedby': 'feast-text' })) node.setAttribute(k, v)
  const button = node.querySelector<HTMLElement>('button')!
  const close = () => {
    if (!node.isConnected) return
    removeEventListener('keydown', onKey, true)
    for (const b of behind) b.inert = false
    node.remove()
    if (before?.isConnected) before.focus()
    sound.page()
    onClose()
  }
  const onKey = (e: KeyboardEvent) => {
    // A question asked above the scene has the keys for itself.
    if (node.closest('[inert]')) return
    e.stopPropagation()
    if (e.key === 'Escape') close()
  }
  node.addEventListener('click', e => {
    // The screen below has its own meaning for clicks.
    e.stopPropagation()
    const arriving = node.getAnimations({ subtree: true }).filter(a => a.playState === 'running')
    if (!arriving.length && (e.target as HTMLElement).closest('button')) return close()
    arriving.forEach(a => a.finish())
    // A tap beside the button would take the focus away from it.
    button.focus({ preventScroll: true })
  })
  addEventListener('keydown', onKey, true)
  for (const b of behind) b.inert = true
  over.append(node)
  // A long name gets smaller letters, so that it keeps off the names next to it.
  for (const tag of node.querySelectorAll<HTMLElement>('.name')) for (let size = 20; tag.scrollWidth > tag.clientWidth && size >= 13; size--) tag.style.fontSize = `${size}px`
  button.focus({ preventScroll: true })
  sound.tierUp()
}
