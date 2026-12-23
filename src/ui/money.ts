import { t } from '../i18n'

/** A plain number, for places without the icon. */
export const amount = (n: number) => String(n).replace(/\B(?=(\d{3})+$)/g, t.thousands)
/** An amount in coins. The icon stands in for a currency word. */
export const money = (n: number) =>
  `${amount(n)}<coin-icon></coin-icon>`
