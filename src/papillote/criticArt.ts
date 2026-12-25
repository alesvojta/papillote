/** The critic, who comes to dinner during a shift and sits at the table in the final scene. */
import { oval, sprite, type Layer } from '../ui/art'

/** Round glasses: the inner circle goes the other way round, so the rings stay empty. */
const glasses = [-9, 9].map(x => `M${x - 8.5}-2A8.5 8.5 0 1 1 ${x + 8.5}-2A8.5 8.5 0 1 1 ${x - 8.5}-2ZM${x - 6.7}-2A6.7 6.7 0 1 0 ${x + 6.7}-2A6.7 6.7 0 1 0 ${x - 6.7}-2Z`).join('') + 'M-1-3H1V-1.2H-1Z'
const CRITIC: Layer[] = [
  // A plum jacket with a gold cravat
  ['M-28 44Q-32 8 0 8Q32 8 28 44Z', '#6b4470'], ['M-15 12L0 40L15 12Q0 18-15 12Z', '#fffaf0'], ['M-17 11L-23 26L-15 28L-1 43L-10 24ZM17 11L23 26L15 28L1 43L10 24Z', '#54345a'],
  [oval(0, -6, 24, 22), '#f3c6a0'], ['M-26-1Q-34-31-12-37Q6-45 20-34Q32-28 26-1Q23-13 17-18Q2-15-13-24Q-22-15-26-1Z', '#c9c5c1'],
  ['M-9 13Q0 19 9 13L11 19Q6 21 5 25Q7 31 0 35Q-7 31-5 25Q-6 21-11 19Z', '#dfb04e'],
  [oval(-8, -2, 2.6, 3.5) + oval(8, -2, 2.6, 3.5), '#33202a', 1], [glasses, '#4a3338', 1],
  ['M0 6Q-6 3-13 9Q-6 12 0 9Q6 12 13 9Q6 3 0 6Z', '#b3aeaa', 1], [oval(-17, 6, 3.5, 2.6) + oval(17, 6, 3.5, 2.6), '#f08a78', 1],
]
/** On a chair without shoes, on foot with them. */
export const criticArt = (onFoot = false) => sprite(`critic${onFoot ? '-walks' : ''}`, [...(onFoot ? [[oval(-12, 47, 10, 5) + oval(12, 47, 10, 5), '#2f2730'] as Layer] : []), ...CRITIC])
