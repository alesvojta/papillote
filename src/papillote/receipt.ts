/** The receipt after a shift in Papillote. */
import { t } from '../i18n'
import { money } from '../ui/money'
import { adviceOn, type Available } from './advice'
import type { PapilloteShift } from './shift'
import type { CriticVisit, ShiftResult } from './types'

/** What the game knows and the shift does not. The functions below return HTML, or nothing to leave their place out. */
export interface ReceiptOptions {
  /** What the player can buy and train in the coming break, so that the advice never names anything else. */
  available?: (result: ShiftResult) => Available
  /** The stars for the panel during the shift. */
  stars?: string
  /** How the reputation has changed, right below the sums. */
  reputation?: (result: ShiftResult) => string
  /** What the critic thought, if they came. It takes the place of the advice. */
  critic?: (visit: CriticVisit) => string
  /** More lines above the advice, such as those about practice. */
  extra?: (result: ShiftResult) => string
}

export function receiptHtml(shift: PapilloteShift, { available, reputation, critic, extra }: ReceiptOptions = {}): string {
  const { result, setup, watch } = shift, { earned, tips, spent, served, lost } = result, text = t.papillote.shift
  const row = (label: string, value: string | number, cls = '') => `<div class="${cls}"><span>${label}</span><b>${value}</b></div>`
  const verdict = result.critic && critic?.(result.critic), advice = !verdict && adviceOn(watch.seen, setup, result, available?.(result))
  return `<div class="card receipt"><h1>${t.summary.title}</h1>
      <div class="guests"><span>${text.summary.served}<b>${served}</b></span><span>${text.summary.lost}<b>${lost}</b></span></div>
      ${row(`${t.summary.earned}${tips ? ` <small>${text.summary.tips(money(tips))}</small>` : ''}`, money(earned), 'line')}${row(text.summary.spent, `−${money(spent)}`)}${row(text.summary.total, `${earned < spent ? '−' : ''}${money(Math.abs(earned - spent))}`, 'total')}
      ${verdict ?? ''}${reputation?.(result) ?? ''}${extra?.(result) ?? ''}
      ${advice ? `<aside class="${advice.why === 'praise' ? 'praise' : ''}">${text.advice(advice)}</aside>` : ''}
      <button class="big" data-do="done">${t.summary.next}</button></div>`
}
