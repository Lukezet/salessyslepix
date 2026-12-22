import { createPortal } from "react-dom";
import { formatPrice } from "../../utils/format";
import { formatDateTime } from "../../utils/formatDateTime";
import { channelLabel } from "../../services/gastronomy";
import ComboContents from "./ComboContents";

const Row = ({ left, right, className }) => <div className={`row ${className ?? ""}`}><span>{left}</span><span>{right}</span></div>;

// Bloque 80 mm: comanda de cocina, precuenta, ticket no fiscal o resumen de caja. Se muestra sólo al imprimir.
// Va directo en <body> para poder sacar el resto de la página del flujo al imprimir.
export default function PrintArea({ job, company }) {
  if (!job) return null;
  const { kind, data } = job;
  return createPortal(<div className="gx-print" aria-hidden="true">
    <h1>{company}</h1>
    {kind === "comanda" && <>
      <Row className="big" left={`COMANDA #${data.id}`} right={channelLabel(data.channel)} />
      <div>{formatDateTime(data.createdAt)}</div>
      {data.tableName && <div className="big">{data.tableName}</div>}
      {!data.tableName && data.customerName && <div>{data.customerName}</div>}
      {data.customerPhone && <div>Tel. {data.customerPhone}</div>}
      {data.customerAddress && <div>{data.customerAddress}</div>}
      <hr />
      {data.details.map((line, index) => <div key={index} className="big">{line.quantity}× {line.name}<ComboContents line={line} className="combo" />{line.note && <div style={{ fontSize: 12, fontWeight: 400 }}>→ {line.note}</div>}</div>)}
      {data.notes && <><hr /><div>{data.notes}</div></>}
    </>}
    {kind === "ticket" && <>
      <Row left={data.tableName ?? `Pedido #${data.id}`} right={channelLabel(data.channel)} />
      <div>{formatDateTime(data.createdAt)}</div>
      <hr />
      {data.details.map((line, index) => <div key={index}><Row left={`${line.quantity}× ${line.name}`} right={formatPrice(line.quantity * line.price)} />{line.note && <div>→ {line.note}</div>}</div>)}
      <hr />
      <Row left="Subtotal" right={formatPrice(data.totals.subtotal)} />
      {data.totals.discount > 0 && <Row left="Descuento" right={`− ${formatPrice(data.totals.discount)}`} />}
      {data.totals.fee > 0 && <Row left="Envío" right={formatPrice(data.totals.fee)} />}
      <Row className="big" left="TOTAL" right={formatPrice(data.totals.total)} />
      {data.payments.map((payment) => <Row key={payment.method} left={payment.method} right={formatPrice(payment.amount)} />)}
      {data.change > 0 && <Row left="Vuelto" right={formatPrice(data.change)} />}
      <hr /><div style={{ textAlign: "center" }}>Ticket no válido como factura</div>
    </>}
    {kind === "precuenta" && <>
      <Row className="big" left="PRECUENTA" right={data.tableName} />
      <div>{formatDateTime(new Date().toISOString())}</div>
      <hr />
      {data.lines.map((line, index) => <div key={index}><Row left={`${line.quantity}× ${line.name}`} right={formatPrice(line.quantity * line.price)} />{line.note && <div>→ {line.note}</div>}</div>)}
      <hr />
      <Row className="big" left="TOTAL" right={formatPrice(data.total)} />
      <hr /><div style={{ textAlign: "center" }}>Precuenta no válida como factura</div>
    </>}
    {kind === "cash" && <>
      <Row className="big" left="CIERRE DE CAJA" right={formatDateTime(data.closedAt)} />
      <hr />
      {data.methods.map((m) => <div key={m.method}><div>{m.method}</div><Row left={`Sistema ${formatPrice(m.expected)}`} right={`Contado ${formatPrice(m.counted)}`} /><Row left="Diferencia" right={formatPrice(m.difference)} /></div>)}
      {data.note && <><hr /><div>{data.note}</div></>}
    </>}
  </div>, document.body);
}
