export function MiniBarChart({
  labels,
  values,
  color = 'jade',
}: {
  labels: string[];
  values: number[];
  color?: 'jade' | 'gold' | 'clay';
}) {
  const maximum = Math.max(1, ...values);
  return (
    <div className={`mini-bar-chart is-${color}`}>
      {values.map((value, index) => (
        <div className="mini-bar-chart__column" key={`${labels[index]}-${index}`}>
          <span
            className="mini-bar-chart__bar"
            style={{ height: `${Math.max(3, (value / maximum) * 100)}%` }}
            title={`${labels[index]}：${value}`}
          />
          <small>{index % 2 === 0 ? labels[index].slice(5) : ''}</small>
        </div>
      ))}
    </div>
  );
}
