export async function fileToDataUrl(file: File, maxSize = 1200): Promise<string> {
  const original = await readAsDataUrl(file)

  if (!file.type.startsWith('image/') || file.type === 'image/gif' || file.type === 'image/png') {
    return original
  }

  return new Promise((resolve) => {
    const image = new Image()
    image.onload = () => {
      const ratio = Math.min(1, maxSize / Math.max(image.width, image.height))
      const canvas = document.createElement('canvas')
      canvas.width = Math.round(image.width * ratio)
      canvas.height = Math.round(image.height * ratio)
      const context = canvas.getContext('2d')
      if (!context) {
        resolve(original)
        return
      }
      context.drawImage(image, 0, 0, canvas.width, canvas.height)
      resolve(canvas.toDataURL('image/jpeg', 0.75))
    }
    image.onerror = () => resolve(original)
    image.src = original
  })
}

function readAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(new Error('Não foi possível ler a imagem.'))
    reader.readAsDataURL(file)
  })
}
