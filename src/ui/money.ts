import { t } from '../i18n'

/** An amount in coins. The icon stands in for a currency word. */
export const money = (n: number) =>
  `${String(n).replace(/\B(?=(\d{3})+$)/g, t.thousands)}<coin-icon></coin-icon>`
