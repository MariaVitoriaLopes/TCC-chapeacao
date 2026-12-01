const MAX_DATA_URL_LENGTH = 8_000_000
const MAX_FILE_BYTES = 20 * 1024 * 1024

/**
 * Converte a imagem em data URL e reduz fotos grandes para caber no limite da API.
 * GIFs são preservados para não perder a animação; os demais formatos viram JPEG.
 */
export async function fileToDataUrl(file: File, maxSize = 1200): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Selecione um arquivo de imagem.')
  }
  if (file.size > MAX_FILE_BYTES) {
    throw new Error('Imagem muito grande (máximo de 20 MB).')
  }

  const original = await readAsDataUrl(file)
  const result = file.type === 'image/gif' ? original : await compress(original, maxSize)

  if (result.length > MAX_DATA_URL_LENGTH) {
    throw new Error('Imagem muito grande. Tire a foto novamente ou use um arquivo menor.')
  }
  return result
}

function compress(original: string, maxSize: number): Promise<string> {
  return new Promise((resolve) => {
    const image = new Image()
    image.onload = () => {
      const ratio = Math.min(1, maxSize / Math.max(image.width, image.height))
      const canvas = document.createElement('canvas')
      canvas.width = Math.max(1, Math.round(image.width * ratio))
      canvas.height = Math.max(1, Math.round(image.height * ratio))
      const context = canvas.getContext('2d')
      if (!context) {
        resolve(original)
        return
      }
      // Fundo branco evita áreas pretas ao converter PNGs com transparência.
      context.fillStyle = '#ffffff'
      context.fillRect(0, 0, canvas.width, canvas.height)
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
