export default function Stats({ items }) {
  return (
    <div className="stats">
      {items.map(([value, label]) => (
        <div key={label}>
          <strong>{value}</strong>
          {label}
        </div>
      ))}
    </div>
  );
}
