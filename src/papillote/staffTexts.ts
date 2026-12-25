/** Texts about paid training of the staff and the player's own practice, part of `breakTexts.ts`. */
export const en = {
  roles: { rene: 'orders, plates, clearing', vendy: 'cooks', sasha: 'cooks' },
  skill: { walk: 'Walking', cook: 'Cooking', table: 'Table work', hands: 'Plates' },
  untrained: 'ordinary speed', faster: (percent: number) => `${percent}% faster`,
  plates: (n: number, percent: number) => (percent ? `${n} plates, tables ${percent}% faster` : `${n} plates at once`), now: 'now', then: 'then',
  buy: 'Train', done: 'All done', levelOf: (n: number, of: number) => `level ${n} of ${of}`,
  trained: {
    walk: (name: string, percent: number) => `${name} now walks ${percent}% faster.`,
    cook: (name: string, percent: number) => `${name} now cooks ${percent}% faster.`,
    hands: (name: string, plates: number) => `${name} now carries ${plates} plates and collects them from all passes.`,
  },
  short: (sum: string) => `You are ${sum} short.`,
  later: (stars: number) => `Joins the kitchen once Papillote has ${stars} stars.`, laterMore: 'Training starts right after that.',
  you: 'Your practice', youAbout: 'It grows as you work in shifts, for free, and never gets lost.',
  left: {
    walk: (n: number, sum: string) => `${sum} more ${n === 1 ? 'step' : 'steps'}`,
    cook: (n: number, sum: string) => `${sum} more ${n === 1 ? 'dish' : 'dishes'}`,
    table: (n: number, sum: string) => `${sum} more ${n === 1 ? 'job' : 'jobs'}`,
  },
  gained: {
    walk: (n: number, sum: string) => `+${sum} ${n === 1 ? 'step' : 'steps'}`,
    cook: (n: number, sum: string) => `+${sum} ${n === 1 ? 'dish' : 'dishes'}`,
    table: (n: number, sum: string) => `+${sum} ${n === 1 ? 'job' : 'jobs'}`,
  },
  mastered: 'You have mastered this', levelUp: 'New level of practice!',
}

const count = (n: number, one: string, few: string, many: string) => (n === 1 ? one : n > 1 && n < 5 ? few : many)
const steps = (n: number, sum: string) => `${sum} ${count(n, 'krok', 'kroky', 'kroků')}`
const dishes = (n: number, sum: string) => `${sum} ${count(n, 'jídlo', 'jídla', 'jídel')}`
const jobs = (n: number, sum: string) => `${sum} ${count(n, 'práce', 'práce', 'prací')}`
export const cs: typeof en = {
  roles: { rene: 'objednávky, talíře, úklid', vendy: 'vaří', sasha: 'vaří' },
  skill: { walk: 'Chůze', cook: 'Vaření', table: 'Práce u stolu', hands: 'Talíře' },
  untrained: 'běžná rychlost', faster: percent => `o ${percent} % rychleji`,
  plates: (n, percent) => (percent ? `${n} talíře, u stolu o ${percent} % rychleji` : `${n} talíře naráz`), now: 'teď', then: 'potom',
  buy: 'Školit', done: 'Hotovo', levelOf: (n, of) => `stupeň ${n} ze ${of}`,
  trained: {
    walk: (name, percent) => `${name} teď chodí o ${percent} % rychleji.`,
    cook: (name, percent) => `${name} teď vaří o ${percent} % rychleji.`,
    hands: (name, plates) => `${name} teď unese ${plates} talíře a posbírá je ze všech výdejů.`,
  },
  short: sum => `Chybí ti ještě ${sum}.`,
  later: stars => `Do kuchyně přijde, až bude mít Papillote ${stars} hvězdy.`, laterMore: 'Školit půjde hned potom.',
  you: 'Tvůj cvik', youAbout: 'Roste sám tím, co děláš za směny. Nic nestojí a neztrácí se.',
  left: { walk: (n, sum) => `ještě ${steps(n, sum)}`, cook: (n, sum) => `ještě ${dishes(n, sum)}`, table: (n, sum) => `ještě ${jobs(n, sum)}` },
  gained: { walk: (n, sum) => `+${steps(n, sum)}`, cook: (n, sum) => `+${dishes(n, sum)}`, table: (n, sum) => `+${jobs(n, sum)}` },
  mastered: 'Líp už to nejde', levelUp: 'Nový stupeň cviku!',
}
