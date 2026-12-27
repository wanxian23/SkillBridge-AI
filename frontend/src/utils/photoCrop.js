export const initialPhotoCrop = { zoom: 1, x: 50, y: 50 }

export function drawPhotoCrop(canvas, image, crop) {
  const size = Math.min(image.naturalWidth, image.naturalHeight) / crop.zoom
  const left = (image.naturalWidth - size) * crop.x / 100
  const top = (image.naturalHeight - size) * crop.y / 100
  const context = canvas.getContext('2d')
  if (!context) throw new Error('The photo could not be cropped. Choose another image.')
  context.drawImage(image, left, top, size, size, 0, 0, canvas.width, canvas.height)
}

export async function cropPhoto(url, crop) {
  const image = new Image()
  image.src = url
  await image.decode()
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 512
  drawPhotoCrop(canvas, image, crop)
  return new Promise((resolve, reject) => {
    canvas.toBlob(blob => {
      if (blob) resolve(blob)
      else reject(new Error('The photo could not be cropped. Choose another image.'))
    }, 'image/png')
  })
}

export function photoBlobToDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result)
    reader.onerror = () => reject(new Error('The photo could not be read.'))
    reader.readAsDataURL(blob)
  })
}
