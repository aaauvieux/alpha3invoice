// Procesado de imágenes con sharp. Salida siempre PNG o JPEG (lo único que admite React-PDF).
import sharp from 'sharp'
import { aspectRatioDiffersFromA4 } from './geometry'

export const BACKGROUND_BOX = { width: 2480, height: 3508 } as const
export const LOGO_BOX = { width: 1000, height: 1200 } as const
const JPEG_QUALITY = 85

export type ProcessedImage = {
  data: Buffer
  format: 'png' | 'jpg'
  width: number
  height: number
  // true si la proporción difiere de A4 más del 3 %: el fondo se recortará al cubrir la página.
  aspectWarning: boolean
}

// Orientaciones EXIF 5–8 giran la imagen 90°: ancho y alto se intercambian tras auto-rotate.
function orientedSize(width: number, height: number, orientation: number | undefined) {
  return orientation !== undefined && orientation >= 5 ? { width: height, height: width } : { width, height }
}

// Fondo de página completa: ajustado dentro de 2480×3508, JPEG q85, sin transparencia.
export async function processBackground(input: Uint8Array): Promise<ProcessedImage> {
  const meta = await sharp(input).metadata()
  const size = orientedSize(meta.width ?? 0, meta.height ?? 0, meta.orientation)

  const { data, info } = await sharp(input)
    .rotate()
    .resize(BACKGROUND_BOX.width, BACKGROUND_BOX.height, { fit: 'inside', withoutEnlargement: true })
    .flatten({ background: '#ffffff' })
    .jpeg({ quality: JPEG_QUALITY })
    .toBuffer({ resolveWithObject: true })

  return {
    data,
    format: 'jpg',
    width: info.width,
    height: info.height,
    aspectWarning: aspectRatioDiffersFromA4(size.width, size.height),
  }
}

// Logo: ajustado dentro de 1000×1200. Con transparencia se guarda como PNG; si no, JPEG.
export async function processLogo(input: Uint8Array): Promise<ProcessedImage> {
  const meta = await sharp(input).metadata()
  const hasAlpha = meta.hasAlpha === true
  const pipeline = sharp(input)
    .rotate()
    .resize(LOGO_BOX.width, LOGO_BOX.height, { fit: 'inside', withoutEnlargement: true })

  const { data, info } = hasAlpha
    ? await pipeline.png().toBuffer({ resolveWithObject: true })
    : await pipeline.flatten({ background: '#ffffff' }).jpeg({ quality: JPEG_QUALITY }).toBuffer({ resolveWithObject: true })

  return {
    data,
    format: hasAlpha ? 'png' : 'jpg',
    width: info.width,
    height: info.height,
    aspectWarning: false,
  }
}
