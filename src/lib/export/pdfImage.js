// jsPDF's WEBP/JPEG handling is unreliable across browsers, so every company logo
// (JPG, PNG or WebP — the only upload formats) is redrawn on a canvas and handed to jsPDF as PNG.
// Returns { dataUrl, width, height } or null when the logo is missing / unreadable (PDF still builds).
export async function imageUrlToPngDataUrl(url, maxPx = 480) {
  if (!url) return null
  try {
    const response = await fetch(url, { mode: 'cors' })
    if (!response.ok) return null
    const bitmap = await createImageBitmap(await response.blob())
    const scale = Math.min(1, maxPx / Math.max(bitmap.width, bitmap.height))
    const width = Math.max(1, Math.round(bitmap.width * scale))
    const height = Math.max(1, Math.round(bitmap.height * scale))
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const ctx = canvas.getContext('2d')
    ctx.fillStyle = '#ffffff' // JPG/PNG transparency would render black in some PDF viewers
    ctx.fillRect(0, 0, width, height)
    ctx.drawImage(bitmap, 0, 0, width, height)
    bitmap.close?.()
    return { dataUrl: canvas.toDataURL('image/png'), width, height }
  } catch {
    return null
  }
}
