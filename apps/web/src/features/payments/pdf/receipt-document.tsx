import { StyleSheet, Text, View } from '@react-pdf/renderer'
import { DocumentFrame, type ImageAsset } from '../../documents/pdf/document-frame'
import type { FrameMargins } from '../../documents/pdf/document-frame'
import type { ReceiptPdfModel } from '../receipt-model'

const GREY = '#52525b'
const LIGHT = '#e4e4e7'

const styles = StyleSheet.create({
  header: { marginBottom: 18 },
  issuerName: { fontSize: 13, fontFamily: 'Helvetica-Bold', marginBottom: 2 },
  title: { fontSize: 18, fontFamily: 'Helvetica-Bold', marginTop: 8 },
  meta: { flexDirection: 'row', marginTop: 4 },
  metaLabel: { width: 90, color: GREY },
  box: { borderWidth: 0.5, borderColor: LIGHT, borderRadius: 3, padding: 10, marginTop: 12 },
  label: { fontSize: 8, color: GREY, textTransform: 'uppercase', marginBottom: 3 },
  amount: { fontSize: 16, fontFamily: 'Helvetica-Bold', marginTop: 6 },
  words: { marginTop: 4, color: GREY },
  row: { flexDirection: 'row', paddingVertical: 4, borderBottomWidth: 0.5, borderBottomColor: LIGHT },
  cLabel: { width: '70%' },
  cAmount: { width: '30%', textAlign: 'right' },
  note: { marginTop: 12, color: GREY },
})

// Recibo de cobro: "Recibí de …", importe en cifras y en letra, concepto, medio y saldo a favor.
export function ReceiptDocument({
  model,
  background,
  margins,
  footerText,
}: {
  model: ReceiptPdfModel
  background: ImageAsset | null
  margins: FrameMargins
  footerText: string | null
}) {
  return (
    <DocumentFrame
      title={`${model.title} ${model.number}`}
      author={model.issuer.name}
      subject={model.title}
      margins={margins}
      background={background}
      watermark={model.watermark}
      footerText={footerText}
    >
      <View style={styles.header}>
        <Text style={styles.issuerName}>{model.issuer.name}</Text>
        <Text>NIF {model.issuer.nif}</Text>
        <Text style={styles.title}>{model.title}</Text>
        <View style={styles.meta}>
          <Text style={styles.metaLabel}>Número</Text>
          <Text>{model.number}</Text>
        </View>
        <View style={styles.meta}>
          <Text style={styles.metaLabel}>Fecha</Text>
          <Text>{model.date}</Text>
        </View>
      </View>

      <View style={styles.box}>
        <Text style={styles.label}>Recibí de</Text>
        <Text>{model.payerLine.replace(/^Recibí de /, '')}</Text>
        <Text style={styles.amount}>{model.amountText}</Text>
        <Text style={styles.words}>{model.amountWords}</Text>
      </View>

      {model.concept.length > 0 ? (
        <View style={{ marginTop: 14 }}>
          <Text style={styles.label}>Concepto</Text>
          {model.concept.map((row, index) => (
            <View key={`${index}-${row.label}`} style={styles.row}>
              <Text style={styles.cLabel}>{row.label}</Text>
              <Text style={styles.cAmount}>{row.amount}</Text>
            </View>
          ))}
        </View>
      ) : null}

      <View style={{ marginTop: 12 }}>
        <Text>Medio de pago: {model.method}</Text>
        {model.reference ? <Text>Referencia: {model.reference}</Text> : null}
        {model.unappliedText ? <Text style={styles.note}>{model.unappliedText}</Text> : null}
      </View>
    </DocumentFrame>
  )
}
