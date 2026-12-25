/** The instructions of each venue: shown before its first shift and from the settings at any time. */
import type { Venue } from '../game/save'
import { t } from '../i18n'
import { openCard } from './dialog'

const lines: Record<Venue, () => string[]> = { burgers: () => t.title.how, bistro: () => t.bistro.how, sushi: () => t.sushi.how, papillote: () => t.papillote.break.how }
export const howList = (venue: Venue) => `<ol>${lines[venue]().map(x => `<li>${x}</li>`).join('')}</ol>`

/** Returns what closes the card. `onButton` runs after its one big button. */
export const openHow = (over: HTMLElement, venue: Venue, button: string, onButton: () => void, onClose?: () => void) =>
  openCard(over, `how-to ${venue}-how`, `<h2>${t.title.howTitle}</h2>${howList(venue)}<button class="big">${button}</button>`, onButton, onClose)
