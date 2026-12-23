/** Three independent saves in this browser, plus moving one between devices as a file. */
import { parseSave, type Save } from './game/save'

export const SLOTS = [1, 2, 3] as const
export type Slot = (typeof SLOTS)[number]

const key = (slot: Slot) => `undercooked.save.${slot}`
export const loadSlot = (slot: Slot) => parseSave(localStorage.getItem(key(slot)))
export const storeSlot = (slot: Slot, save: Save) => localStorage.setItem(key(slot), JSON.stringify(save))
export const deleteSlot = (slot: Slot) => localStorage.removeItem(key(slot))

export function exportSave(save: Save) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(save)], { type: 'application/json' }))
  const link = document.createElement('a')
  link.href = url
  link.download = 'undercooked.json'
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
/** Resolves to null when the file is not a usable save. */
export const importSave = async (file: File): Promise<Save | null> => parseSave(await file.text())
