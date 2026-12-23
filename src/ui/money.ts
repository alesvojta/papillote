/** An amount in coins. The icon stands in for a currency word, so there is nothing to translate. */
export const money = (n: number) =>
  `${String(n).replace(/\B(?=(\d{3})+$)/g, '\u202f')}<coin-icon></coin-icon>`
