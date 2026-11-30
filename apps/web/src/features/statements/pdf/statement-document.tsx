import { StyleSheet, Text, View } from '@react-pdf/renderer'
import { DocumentFrame, type FrameMargins, type ImageAsset } from '../../documents/pdf/document-frame'
import type { StatementPdfModel } from '../statement'

const GREY = '#52525b'
const LIGHT = '#e4e4e7'
const RED = '#b91c1c'
const SOFT = '#f4f4f5'

const styles = StyleSheet.create({
  issuerName: { fontSize: 13, fontFamily: 'Helvetica-Bold', marginBottom: 2 },
  title: { fontSize: 18, fontFamily: 'Helvetica-Bold', marginTop: 10 },
  meta: { flexDirection: 'row', marginTop: 3 },
  metaLabel: { width: 90, color: GREY },
  box: { borderWidth: 0.5, borderColor: LIGHT, borderRadius: 3, padding: 10, marginTop: 12 },
  label: { fontSize: 8, color: GREY, textTransform: 'uppercase', marginBottom: 3 },
  summary: { flexDirection: 'row', marginTop: 14, borderWidth: 0.5, borderColor: LIGHT, borderRadius: 3 },
  summaryCell: { flexGrow: 1, flexBasis: 0, padding: 8, borderRightWidth: 0.5, borderRightColor: LIGHT },
  summaryLast: { flexGrow: 1, flexBasis: 0, padding: 8 },
  summaryValue: { fontSize: 10, fontFamily: 'Helvetica-Bold', marginTop: 3 },
  section: { marginTop: 16 },
  row: { flexDirection: 'row', paddingVertical: 4, borderBottomWidth: 0.5, borderBottomColor: LIGHT },
  head: { flexDirection: 'row', paddingVertical: 4, borderBottomWidth: 0.8, borderBottomColor: GREY, fontFamily: 'Helvetica-Bold' },
  opening: { backgroundColor: SOFT, fontFamily: 'Helvetica-Bold' },
  cDate: { width: '11%' },
  cNumber: { width: '16%' },
  cDesc: { width: '31%' },
  cDebit: { width: '14%', textAlign: 'right' },
  cCredit: { width: '14%', textAlign: 'right' },
  cBalance: { width: '14%', textAlign: 'right' },
  oNumber: { width: '34%' },
  oDue: { width: '26%' },
  oDays: { width: '14%', textAlign: 'right' },
  oPending: { width: '26%', textAlign: 'right' },
  muted: { color: GREY },
  danger: { color: RED },
})

export function StatementDocument({
  model,
  background,
  margins,
  footerText,
}: {
  model: StatementPdfModel
  background: ImageAsset | null
  margins: FrameMargins
  footerText: string | null
}) {
  return (
    <DocumentFrame
      title={`${model.title} ${model.customer.name}`}
      author={model.issuer.name}
      subject="Estado de cuenta"
      margins={margins}
      background={background}
      watermark={null}
      footerText={footerText}
    >
      <View>
        <Text style={styles.issuerName}>{model.issuer.name}</Text>
        {model.issuer.nif ? <Text>NIF {model.issuer.nif}</Text> : null}
        <Text style={styles.title}>{model.title}</Text>
        <View style={styles.meta}>
          <Text style={styles.metaLabel}>Periodo</Text>
          <Text>{model.period}</Text>
        </View>
        <View style={styles.meta}>
          <Text style={styles.metaLabel}>Generado</Text>
          <Text>{model.generatedOn}</Text>
        </View>
      </View>

      <View style={styles.box}>
        <Text style={styles.label}>Cliente</Text>
        <Text>{model.customer.name}</Text>
        {model.customer.nif ? <Text style={styles.muted}>NIF {model.customer.nif}</Text> : null}
      </View>

      <View style={styles.summary} wrap={false}>
        {model.summary.map((item, index) => {
          const last = index === model.summary.length - 1
          return (
            <View key={item.label} style={last ? styles.summaryLast : styles.summaryCell}>
              <Text style={styles.label}>{item.label}</Text>
              <Text style={item.danger ? [styles.summaryValue, styles.danger] : styles.summaryValue}>{item.value}</Text>
            </View>
          )
        })}
      </View>

      <View style={styles.section}>
        <Text style={styles.label}>Movimientos</Text>
        {model.empty ? <Text style={styles.muted}>Sin movimientos en este periodo.</Text> : null}
        {model.empty ? null : (
          <View style={styles.head} wrap={false}>
            <Text style={styles.cDate}>Fecha</Text>
            <Text style={styles.cNumber}>Documento</Text>
            <Text style={styles.cDesc}>Concepto</Text>
            <Text style={styles.cDebit}>Cargo</Text>
            <Text style={styles.cCredit}>Abono</Text>
            <Text style={styles.cBalance}>Saldo</Text>
          </View>
        )}
        {model.ledger.map((line) => (
          <View key={line.key} style={line.opening ? [styles.row, styles.opening] : styles.row} wrap={false}>
            <Text style={styles.cDate}>{line.date}</Text>
            <Text style={styles.cNumber}>{line.number}</Text>
            <Text style={styles.cDesc}>{line.description}</Text>
            <Text style={styles.cDebit}>{line.debit}</Text>
            <Text style={styles.cCredit}>{line.credit}</Text>
            <Text style={styles.cBalance}>{line.balance}</Text>
          </View>
        ))}
      </View>

      {model.overdue.length > 0 ? (
        <View style={styles.section}>
          <Text style={styles.label}>Facturas vencidas</Text>
          <View style={styles.head} wrap={false}>
            <Text style={styles.oNumber}>Factura</Text>
            <Text style={styles.oDue}>Vencimiento</Text>
            <Text style={styles.oDays}>Días</Text>
            <Text style={styles.oPending}>Pendiente</Text>
          </View>
          {model.overdue.map((row, index) => (
            <View key={`${index}-${row.number}`} style={styles.row} wrap={false}>
              <Text style={styles.oNumber}>{row.number}</Text>
              <Text style={styles.oDue}>{row.dueDate}</Text>
              <Text style={styles.oDays}>{row.daysOverdue}</Text>
              <Text style={styles.oPending}>{row.pending}</Text>
            </View>
          ))}
        </View>
      ) : null}
    </DocumentFrame>
  )
}
