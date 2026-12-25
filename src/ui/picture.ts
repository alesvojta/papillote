/**
 * Turns the drawings into bitmaps. Browsers draw an SVG image again, paper shadows and all, whenever anything
 * near it moves; that alone was enough to make tablets stutter.
 */
/** The address of the drawing itself, for what stands still. */
export const asDrawing = (svg: string) => `data:image/svg+xml,${encodeURIComponent(svg)}`

/** Keyed by the address of the drawing. Holding the image keeps it loaded, so it shows without a blink. */
const ready = new Map<string, HTMLImageElement>()
const asked = new Set<string>()
let queue = Promise.resolve()

/** Screen pixels per unit of the 1280 × 720 stage when it fills the display. More than 2.5 only takes memory. */
const density = () => Math.min(2.5, Math.max(1, Math.max(screen.width, screen.height) * devicePixelRatio / 1280))

/** The address of a drawing: the drawing itself at first, its bitmap as soon as there is one. */
export function picture(svg: string): string {
  const url = asDrawing(svg), done = ready.get(url)
  if (done) return done.src
  if (!asked.has(url)) {
    asked.add(url)
    // One at a time, so that the game stays responsive. A drawing that fails simply stays a drawing.
    queue = queue.then(() => bake(url)).catch(() => {})
  }
  return url
}

async function bake(url: string) {
  const drawing = await load(url), scale = density()
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(drawing.naturalWidth * scale)
  canvas.height = Math.round(drawing.naturalHeight * scale)
  canvas.getContext('2d')!.drawImage(drawing, 0, 0, canvas.width, canvas.height)
  const blob = await new Promise<Blob | null>(done => canvas.toBlob(done))
  if (!blob) return
  const bitmap = await load(URL.createObjectURL(blob))
  ready.set(url, bitmap)
  for (const node of document.images) if (node.src === url) node.src = bitmap.src
}
async function load(src: string) {
  const image = new Image()
  image.src = src
  await image.decode()
  return image
}
