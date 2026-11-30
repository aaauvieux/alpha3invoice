import { Document, Image, Page, StyleSheet, Text, View } from '@react-pdf/renderer'
import type { ImageFormat } from './image-format'
import type { InvoicePdfModel } from './model'

export type LogoAsset = { data: Buffer; format: ImageFormat }

const GREY = '#52525b'
const LIGHT = '#e4e4e7'

const styles = StyleSheet.create({
  page: { padding: 36, paddingBottom: 56, fontFamily: 'Helvetica', fontSize: 9, color: '#18181b' },
  header: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 22 },
  issuer: { width: '55%' },
  logo: { width: 120, height: 42, objectFit: 'contain', marginBottom: 6 },
  issuerName: { fontSize: 13, fontFamily: 'Helvetica-Bold', marginBottom: 2 },
  muted: { color: GREY },
  headRight: { width: '45%', flexDirection: 'row', justifyContent: 'space-between' },
  titleBlock: { flexGrow: 1, paddingRight: 10 },
  title: { fontSize: 16, fontFamily: 'Helvetica-Bold' },
  metaRow: { flexDirection: 'row', marginTop: 4 },
  metaLabel: { width: 78, color: GREY },
  qrSpace: { width: 84, height: 84, borderWidth: 0.5, borderColor: LIGHT, borderStyle: 'dashed' },
  box: { borderWidth: 0.5, borderColor: LIGHT, borderRadius: 3, padding: 8, marginBottom: 14 },
  sectionLabel: { fontSize: 8, color: GREY, marginBottom: 3, textTransform: 'uppercase' },
  tableHead: { flexDirection: 'row', paddingVertical: 5, paddingHorizontal: 4, color: '#ffffff', fontFamily: 'Helvetica-Bold' },
  row: { flexDirection: 'row', paddingVertical: 5, paddingHorizontal: 4, borderBottomWidth: 0.5, borderBottomColor: LIGHT },
  cDesc: { width: '38%' },
  cQty: { width: '9%', textAlign: 'right' },
  cPrice: { width: '14%', textAlign: 'right' },
  cDisc: { width: '9%', textAlign: 'right' },
  cVat: { width: '10%', textAlign: 'right' },
  cAmount: { width: '20%', textAlign: 'right' },
  bdBase: { width: '28%', textAlign: 'right' },
  bdRate: { width: '18%', textAlign: 'right' },
  bdVat: { width: '27%', textAlign: 'right' },
  bdSurRate: { width: '13%', textAlign: 'right' },
  bdSur: { width: '14%', textAlign: 'right' },
  totals: { marginLeft: 'auto', width: '42%', marginTop: 10 },
  totalRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 2.5 },
  grandRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 6, borderTopWidth: 1, marginTop: 4 },
  grandText: { fontSize: 12, fontFamily: 'Helvetica-Bold' },
  notes: { marginTop: 16 },
  footer: {
    position: 'absolute',
    bottom: 22,
    left: 36,
    right: 36,
    flexDirection: 'row',
    justifyContent: 'space-between',
    fontSize: 7.5,
    color: GREY,
  },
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

export function InvoiceDocument({ model, logo }: { model: InvoicePdfModel; logo: LogoAsset | null }) {
  const brand = { backgroundColor: model.brandColor }
  const brandText = { color: model.brandColor }

  return (
    <Document title={`${model.title} ${model.numberLabel}`} author={model.issuer.name} subject={model.title}>
      <Page size="A4" style={styles.page}>
        {model.isDraft ? (
          <Text style={styles.watermark} fixed>
            BORRADOR — SIN VALIDEZ FISCAL
          </Text>
        ) : null}

        <View style={styles.header}>
          <View style={styles.issuer}>
            {logo ? (
              // react-pdf Image no admite alt; el nombre del emisor se imprime justo debajo.
              // eslint-disable-next-line jsx-a11y/alt-text
              <Image src={{ data: logo.data, format: logo.format }} style={styles.logo} />
            ) : null}
            <Text style={styles.issuerName}>{model.issuer.name}</Text>
            <Text>NIF {model.issuer.nif}</Text>
            {model.issuer.addressLines.map((line) => (
              <Text key={line} style={styles.muted}>{line}</Text>
            ))}
            {model.issuer.contact ? <Text style={styles.muted}>{model.issuer.contact}</Text> : null}
          </View>

          <View style={styles.headRight}>
            <View style={styles.titleBlock}>
              <Text style={[styles.title, brandText]}>{model.title}</Text>
              {model.series ? <MetaRow label="Serie" value={model.series} /> : null}
              <MetaRow label="Número" value={model.numberLabel} />
              <MetaRow label="Expedición" value={model.issueDate ?? '—'} />
              {model.operationDate ? <MetaRow label="Operación" value={model.operationDate} /> : null}
              {model.dueDate ? <MetaRow label="Vencimiento" value={model.dueDate} /> : null}
            </View>
            {/* Espacio reservado para el código QR de VERI*FACTU (fase 6c). */}
            <View style={styles.qrSpace} />
          </View>
        </View>

        {model.recipient ? (
          <View style={styles.box}>
            <Text style={styles.sectionLabel}>Destinatario</Text>
            <Text style={{ fontFamily: 'Helvetica-Bold' }}>{model.recipient.name}</Text>
            {model.recipient.nif ? <Text>NIF {model.recipient.nif}</Text> : null}
            {model.recipient.addressLines.map((line) => (
              <Text key={line} style={styles.muted}>{line}</Text>
            ))}
          </View>
        ) : null}

        <View style={[styles.tableHead, brand]}>
          <Text style={styles.cDesc}>Descripción</Text>
          <Text style={styles.cQty}>Cant.</Text>
          <Text style={styles.cPrice}>Precio</Text>
          <Text style={styles.cDisc}>Dto.</Text>
          <Text style={styles.cVat}>IVA</Text>
          <Text style={styles.cAmount}>Importe</Text>
        </View>
        {model.lines.map((line, index) => (
          <View key={`${index}-${line.description}`} style={styles.row} wrap={false}>
            <Text style={styles.cDesc}>{line.description}</Text>
            <Text style={styles.cQty}>{line.quantity}</Text>
            <Text style={styles.cPrice}>{line.unitPrice}</Text>
            <Text style={styles.cDisc}>{line.discount}</Text>
            <Text style={styles.cVat}>{line.vatRate}</Text>
            <Text style={styles.cAmount}>{line.amount}</Text>
          </View>
        ))}

        <View style={{ marginTop: 14 }} wrap={false}>
          <Text style={styles.sectionLabel}>Desglose de impuestos</Text>
          <View style={[styles.row, { borderBottomWidth: 0.5 }]}>
            <Text style={styles.bdBase}>Base imponible</Text>
            <Text style={styles.bdRate}>Tipo IVA</Text>
            <Text style={styles.bdVat}>Cuota IVA</Text>
            <Text style={styles.bdSurRate}>Recargo</Text>
            <Text style={styles.bdSur}>Cuota recargo</Text>
          </View>
          {model.breakdown.map((row, index) => (
            <View key={index} style={styles.row}>
              <Text style={styles.bdBase}>{row.base}</Text>
              <Text style={styles.bdRate}>{row.vatRate}</Text>
              <Text style={styles.bdVat}>{row.vatAmount}</Text>
              <Text style={styles.bdSurRate}>{row.surcharge?.rate ?? '—'}</Text>
              <Text style={styles.bdSur}>{row.surcharge?.amount ?? '—'}</Text>
            </View>
          ))}
        </View>

        <View style={styles.totals} wrap={false}>
          <TotalLine label="Base imponible" value={model.totals.taxBase} />
          <TotalLine label="IVA" value={model.totals.vatTotal} />
          {model.totals.surchargeTotal ? <TotalLine label="Recargo de equivalencia" value={model.totals.surchargeTotal} /> : null}
          {model.totals.irpf ? (
            <TotalLine label={`Retención IRPF (${model.totals.irpf.rate})`} value={`−${model.totals.irpf.amount}`} />
          ) : null}
          <View style={[styles.grandRow, { borderTopColor: model.brandColor }]}>
            <Text style={[styles.grandText, brandText]}>TOTAL FACTURA</Text>
            <Text style={[styles.grandText, brandText]}>{model.totals.total}</Text>
          </View>
        </View>

        {model.notes ? (
          <View style={styles.notes} wrap={false}>
            <Text style={styles.sectionLabel}>Observaciones</Text>
            <Text>{model.notes}</Text>
          </View>
        ) : null}

        <View style={styles.footer} fixed>
          <Text style={{ width: '75%' }}>{model.footer ?? ''}</Text>
          <Text
            render={({ pageNumber, totalPages }) => `Página ${pageNumber} de ${totalPages}`}
          />
        </View>
      </Page>
    </Document>
  )
}

function MetaRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ flexDirection: 'row', marginTop: 3 }}>
      <Text style={{ width: 70, color: GREY }}>{label}</Text>
      <Text>{value}</Text>
    </View>
  )
}

function TotalLine({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.totalRow}>
      <Text>{label}</Text>
      <Text>{value}</Text>
    </View>
  )
}
