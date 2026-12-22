import { comboContents } from "../../services/gastronomyRules";

export default function ComboContents({ line, className }) {
  const items = comboContents(line);
  if (!items.length) return null;
  return <div className={className}>
    {line.quantity > 1 && <div>En total:</div>}
    <ul>{items.map((item, index) => <li key={index}>{item.quantity}× {item.name}</li>)}</ul>
  </div>;
}
