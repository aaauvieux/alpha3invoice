import { Document, Image, Page, StyleSheet, Text, View } from '@react-pdf/renderer'
import type { ReactNode } from 'react'
import { A4_HEIGHT_PT, A4_WIDTH_PT } from '../../branding/geometry'
import type { ImageFormat } from './image-format'

// Imagen ya descargada (logo o fondo). React-PDF sólo admite PNG y JPEG.
export type ImageAsset = { data: Buffer; format: ImageFormat }

export type FrameMargins = { top: number; bottom: number; left: number; right: number }

export type DocumentFrameProps = {
  title: string
  author: string
  subject: string
  // Márgenes en puntos PDF.
  margins: FrameMargins
  // Fondo a página completa, dibujado detrás de todo el contenido en cada página.
  background: ImageAsset | null
  watermark: string | null
  footerText: string | null
  children: ReactNode
}

const GREY = '#52525b'
// Distancia del pie al borde inferior y espacio reservado para que el contenido no lo pise.
const FOOTER_BOTTOM_PT = 14
const FOOTER_ROOM_PT = 24

const styles = StyleSheet.create({
  page: { fontFamily: 'Helvetica', fontSize: 9, color: '#18181b' },
  background: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: A4_WIDTH_PT,
    height: A4_HEIGHT_PT,
    objectFit: 'cover',
  },
  footer: {
    position: 'absolute',
    bottom: FOOTER_BOTTOM_PT,
    flexDirection: 'row',
    justifyContent: 'space-between',
    fontSize: 7.5,
    color: GREY,
  },
  footerText: { width: '75%' },
  watermark: {
    position: 'absolute',
    top: 330,
    left: -40,
    width: 620,
    textAlign: 'center',
    fontSize: 40,
    fontFamily: 'Helvetica-Bold',
    color: '#d4d4d8',
    transform: 'rotate(-35deg)',
  },
})

// Marco común de los documentos: página A4 con fondo, márgenes configurables, marca de agua y pie
// con número de página. El contenido específico de cada documento va en children.
export function DocumentFrame({
  title,
  author,
  subject,
  margins,
  background,
  watermark,
  footerText,
  children,
}: DocumentFrameProps) {
  return (
    <Document title={title} author={author} subject={subject}>
      <Page
        size="A4"
        style={{
          ...styles.page,
          paddingTop: margins.top,
          paddingBottom: margins.bottom + FOOTER_ROOM_PT,
          paddingLeft: margins.left,
          paddingRight: margins.right,
        }}
      >
        {background ? (
          // react-pdf Image no admite alt. El fondo es decorativo; se dibuja primero para quedar detrás.
          // eslint-disable-next-line jsx-a11y/alt-text
          <Image fixed src={{ data: background.data, format: background.format }} style={styles.background} />
        ) : null}

        {watermark ? (
          <Text style={styles.watermark} fixed>
            {watermark}
          </Text>
        ) : null}

        {children}

        <View
          style={[styles.footer, { left: margins.left, right: margins.right }]}
          fixed
        >
          <Text style={styles.footerText}>{footerText ?? ''}</Text>
          <Text render={({ pageNumber, totalPages }) => `Página ${pageNumber} de ${totalPages}`} />
        </View>
      </Page>
    </Document>
  )
}
