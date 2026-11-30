import { afterEach, describe, expect, it, vi } from 'vitest'
import sharp from 'sharp'
import { type ImageStorage, loadBackgroundOrWarn, loadImageAsset } from './image-loader'

// Cliente de Storage falso: cada ruta devuelve lo que se le indique.
function fakeStorage(files: Record<string, Blob | 'missing'>): ImageStorage {
  return {
    storage: {
      from: () => ({
        download: async (path: string) => {
          const file = files[path]
          if (!file || file === 'missing') return { data: null, error: { message: 'Object not found' } }
          return { data: file, error: null }
        },
      }),
    },
  }
}

const PATH = 'tenant-1/branding/invoice-background-1.jpg'

async function pngBlob(): Promise<Blob> {
  const buffer = await sharp({ create: { width: 10, height: 10, channels: 3, background: '#ffffff' } }).png().toBuffer()
  return new Blob([new Uint8Array(buffer)])
}

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('loadImageAsset: fallos que devuelven null', () => {
  it('archivo inexistente en Storage', async () => {
    expect(await loadImageAsset(fakeStorage({}), PATH)).toBeNull()
  })

  it('formato no admitido (no es PNG ni JPEG)', async () => {
    const storage = fakeStorage({ [PATH]: new Blob([new TextEncoder().encode('<svg/>')]) })
    expect(await loadImageAsset(storage, PATH)).toBeNull()
  })

  it('ruta vacía', async () => {
    expect(await loadImageAsset(fakeStorage({}), null)).toBeNull()
  })

  it('URL externa que responde con error', async () => {
    vi.stubGlobal('fetch', async () => new Response('nope', { status: 500 }))
    expect(await loadImageAsset(fakeStorage({}), 'https://example.invalid/fondo.jpg')).toBeNull()
  })

  it('URL externa que no responde a tiempo (timeout)', async () => {
    vi.stubGlobal('fetch', () => new Promise<Response>(() => {}))
    const started = Date.now()
    const result = await loadImageAsset(fakeStorage({}), 'https://example.invalid/fondo.jpg', 30)
    expect(result).toBeNull()
    expect(Date.now() - started).toBeLessThan(2000)
  })
})

describe('loadImageAsset: carga correcta', () => {
  it('devuelve PNG desde Storage', async () => {
    const image = await loadImageAsset(fakeStorage({ [PATH]: await pngBlob() }), PATH)
    expect(image?.format).toBe('png')
  })
})

describe('loadBackgroundOrWarn: el PDF sale sin fondo si falla', () => {
  it('devuelve null y avisa sin incluir la ruta ni la URL cuando el fondo no carga', async () => {
    const warnings: string[] = []
    const result = await loadBackgroundOrWarn(
      PATH,
      (path) => loadImageAsset(fakeStorage({}), path),
      (message) => warnings.push(message)
    )
    expect(result).toBeNull()
    expect(warnings).toHaveLength(1)
    expect(warnings[0]).toContain('sin fondo')
    expect(warnings[0]).not.toContain(PATH)
    expect(warnings[0]).not.toContain('tenant-1')
  })

  it('no propaga excepciones del cargador: también genera sin fondo', async () => {
    const warnings: string[] = []
    const result = await loadBackgroundOrWarn(
      PATH,
      async () => {
        throw new Error('boom')
      },
      (message) => warnings.push(message)
    )
    expect(result).toBeNull()
    expect(warnings).toHaveLength(1)
  })

  it('no avisa cuando el fondo carga bien', async () => {
    const warnings: string[] = []
    const png = await pngBlob()
    const result = await loadBackgroundOrWarn(
      PATH,
      (path) => loadImageAsset(fakeStorage({ [PATH]: png }), path),
      (message) => warnings.push(message)
    )
    expect(result?.format).toBe('png')
    expect(warnings).toHaveLength(0)
  })
})
