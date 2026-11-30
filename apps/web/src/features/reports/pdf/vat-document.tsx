import { StyleSheet, Text, View } from '@react-pdf/renderer'
import { DocumentFrame, type FrameMargins, type ImageAsset } from '../../documents/pdf/document-frame'
import type { VatReportModel } from '../vat-report'

const GREY = '#52525b'
const LIGHT = '#e4e4e7'

const styles = StyleSheet.create({
  issuerName: { fontSize: 13, fontFamily: 'Helvetica-Bold', marginBottom: 2 },
  title: { fontSize: 16, fontFamily: 'Helvetica-Bold', marginTop: 10 },
  meta: { flexDirection: 'row', marginTop: 3 },
  metaLabel: { width: 90, color: GREY },
  section: { marginTop: 16 },
  label: { fontSize: 8, color: GREY, textTransform: 'uppercase', marginBottom: 4 },
  head: { flexDirection: 'row', paddingVertical: 4, borderBottomWidth: 0.8, borderBottomColor: GREY, fontFamily: 'Helvetica-Bold' },
  row: { flexDirection: 'row', paddingVertical: 4, borderBottomWidth: 0.5, borderBottomColor: LIGHT },
  total: { flexDirection: 'row', paddingVertical: 5, fontFamily: 'Helvetica-Bold' },
  cRate: { width: '16%' },
  cBase: { width: '28%', textAlign: 'right' },
  cVat: { width: '20%', textAlign: 'right' },
  cSur: { width: '16%', textAlign: 'right' },
  cSurAmount: { width: '20%', textAlign: 'right' },
  iName: { width: '50%' },
  iNif: { width: '20%' },
  iCount: { width: '10%', textAlign: 'right' },
  iAmount: { width: '20%', textAlign: 'right' },
  note: { marginTop: 14, color: GREY, fontSize: 8 },
  muted: { color: GREY },
})

// Resumen trimestral de IVA: repercutido por tipo, IRPF retenido y aviso de orientación.
export function VatDocument({
  model,
  background,
  margins,
  footerText,
}: {
  model: VatReportModel
  background: ImageAsset | null
  margins: FrameMargins
  footerText: string | null
}) {
  return (
    <DocumentFrame
      title={`${model.title} ${model.quarter}`}
      author={model.company.name}
      subject={model.title}
      margins={margins}
      background={background}
      watermark={null}
      footerText={footerText}
    >
      <View>
        <Text style={styles.issuerName}>{model.company.name}</Text>
        {model.company.nif ? <Text>NIF {model.company.nif}</Text> : null}
        <Text style={styles.title}>{model.title}</Text>
        <View style={styles.meta}>
          <Text style={styles.metaLabel}>Periodo</Text>
          <Text>{model.quarter}</Text>
        </View>
        <View style={styles.meta}>
          <Text style={styles.metaLabel}>Generado</Text>
          <Text>{model.generatedOn}</Text>
        </View>
      </View>

      <View style={styles.section}>
        <Text style={styles.label}>IVA repercutido</Text>
        <View style={styles.head} wrap={false}>
          <Text style={styles.cRate}>Tipo IVA</Text>
          <Text style={styles.cBase}>Base imponible</Text>
          <Text style={styles.cVat}>Cuota IVA</Text>
          <Text style={styles.cSur}>Recargo</Text>
          <Text style={styles.cSurAmount}>Cuota recargo</Text>
        </View>
        {model.rows.length === 0 ? <Text style={styles.muted}>Sin facturas en este trimestre.</Text> : null}
        {model.rows.map((row, index) => (
          <View key={`${index}-${row.rate}-${row.surcharge}`} style={styles.row} wrap={false}>
            <Text style={styles.cRate}>{row.estimated ? `${row.rate} (estimado)` : row.rate}</Text>
            <Text style={styles.cBase}>{row.base}</Text>
            <Text style={styles.cVat}>{row.vat}</Text>
            <Text style={styles.cSur}>{row.surcharge}</Text>
            <Text style={styles.cSurAmount}>{row.surchargeAmount}</Text>
          </View>
        ))}
        {model.rows.length > 0 ? (
          <View style={styles.total} wrap={false}>
            <Text style={styles.cRate}>Total</Text>
            <Text style={styles.cBase}>{model.totals.base}</Text>
            <Text style={styles.cVat}>{model.totals.vat}</Text>
            <Text style={styles.cSur}></Text>
            <Text style={styles.cSurAmount}>{model.totals.surcharge}</Text>
          </View>
        ) : null}
      </View>

      <View style={styles.section}>
        <Text style={styles.label}>Retenciones IRPF practicadas por clientes</Text>
        <View style={styles.head} wrap={false}>
          <Text style={styles.iName}>Cliente</Text>
          <Text style={styles.iNif}>NIF</Text>
          <Text style={styles.iCount}>Facturas</Text>
          <Text style={styles.iAmount}>Retenido</Text>
        </View>
        {model.irpf.length === 0 ? <Text style={styles.muted}>Sin retenciones en este trimestre.</Text> : null}
        {model.irpf.map((row, index) => (
          <View key={`${index}-${row.name}`} style={styles.row} wrap={false}>
            <Text style={styles.iName}>{row.name}</Text>
            <Text style={styles.iNif}>{row.nif || '—'}</Text>
            <Text style={styles.iCount}>{row.count}</Text>
            <Text style={styles.iAmount}>{row.amount}</Text>
          </View>
        ))}
        {model.irpf.length > 0 ? (
          <View style={styles.total} wrap={false}>
            <Text style={styles.iName}>Total</Text>
            <Text style={styles.iNif}></Text>
            <Text style={styles.iCount}></Text>
            <Text style={styles.iAmount}>{model.irpfTotal}</Text>
          </View>
        ) : null}
      </View>

      <Text style={styles.note}>{model.disclaimer}</Text>
    </DocumentFrame>
  )
}
