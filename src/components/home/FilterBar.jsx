import { Link } from 'react-router-dom';
const shortcuts = [
  ['Open now', 'openNow=true'],
  ['Free', 'pricing=Free'],
  ['Indoor', 'feature=Indoor'],
  ['Heated', 'feature=Heated'],
  ['Saltwater', 'feature=Saltwater'],
  ['Lap lanes', 'feature=Lap+Lanes'],
  ['Swim lessons', 'activity=Swim+Lessons'],
];
export default function FilterBar() {
  return (
    <section className="container shortcuts">
      <h3>Quick filters</h3>
      {shortcuts.map(([name, param]) => (
        <Link className="chip" key={name} to={'/search?' + param}>
          {name}
        </Link>
      ))}
    </section>
  );
}
