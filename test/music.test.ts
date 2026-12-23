import { describe, expect, it } from 'vitest'
import { RECORD_IDS } from '../src/game/content'
import { beatLength, layersAt } from '../src/music/arranger'
import { BARS, TUNES } from '../src/music/tunes'

describe.each(RECORD_IDS)('tune %s', id => {
  const tune = TUNES[id]
  it('has chords and melody for every bar', () => {
    expect(tune.chords).toHaveLength(BARS)
    expect(tune.melody).toHaveLength(BARS)
  })
  it('gets faster and fuller toward closing time', () => {
    const steps = [0, 0.25, 0.5, 0.75, 1]
    const tempo = steps.map(p => beatLength(id, 'shift', p)), layers = steps.map(p => layersAt(id, p).size)
    expect(tempo).toEqual([...tempo].sort((a, b) => b - a))
    expect(layers).toEqual([...layers].sort((a, b) => a - b))
    expect(layers[4]).toBe(Object.keys(tune.layers).length)
    expect(beatLength(id, 'break', 0)).toBeGreaterThan(tempo[0])
  })
})
