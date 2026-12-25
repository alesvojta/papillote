/** Hiring cooks and choosing what each of them makes. Only the burger bar has them. */
import { applyAction, readAction } from '../game/break'
import { COOKS, type RecipeId } from '../game/content'
import { cookPrice, isWorking, menuOf, type Save } from '../game/save'
import { t } from '../i18n'
import { cookArt, dishArt } from './art'
import { img } from './dom'
import { money } from './money'
import type { Page } from './shop'

export function staffPage({ venue, venues: { burgers: s }, player }: Save): Page | null {
  if (venue !== 'burgers') return null
  const menu = menuOf(s), next = cookPrice(s)
  const card = (price: number, i: number) => {
    const name = t.cooks.names[i], hired = i < s.cooks.length, recipe = isWorking(s, i) ? s.cooks[i] : null
    const choice = (r: RecipeId | null) => {
      const other = r ? s.cooks.findIndex((x, k) => x === r && k !== i) : -1, label = r ? t.recipe[r] : t.cooks.dayOff
      return `<button data-do="assign" data-cook="${i}" data-recipe="${r ?? 'off'}" aria-pressed="${r === recipe}" aria-label="${label}"
        title="${other >= 0 ? t.cooks.busy(t.cooks.names[other]) : label}" ${other >= 0 ? 'disabled' : ''}>${r ? img(dishArt(r)) : label}</button>`
    }
    return `<div class="cook-card ${hired ? '' : 'new'}">${img(cookArt(i))}<div><b>${name}</b>${hired
      ? `<small>${recipe ? t.cooks.cooking(t.recipe[recipe]) : t.cooks.resting}</small><div class="choices">${[...menu, null].map(choice).join('')}</div>`
      : `<small>${i > s.cooks.length ? t.cooks.later(t.cooks.names[i - 1]) : t.cooks.price}</small>
        <button class="buy" data-do="hire" ${i > s.cooks.length || s.coins < price ? 'disabled' : ''}>${t.cooks.hire} ${money(price)}</button>`}</div></div>`
  }
  return {
    id: 'cooks', title: t.cooks.title, icon: cookArt(0), offers: next !== null && s.coins >= next ? [`cook${s.cooks.length}`] : [],
    html: `<p>${t.cooks.about}</p>${COOKS.prices.map(card).join('')}<ul>${t.cooks.rules.map(x => `<li>${x}</li>`).join('')}</ul>`,
    act({ dataset: d }) {
      const action = readAction({ ...d, cook: Number(d.cook) })
      return !action || !applyAction(s, action, player.records) ? 'refused' : action.do === 'hire' ? 'bought' : 'changed'
    },
  }
}
