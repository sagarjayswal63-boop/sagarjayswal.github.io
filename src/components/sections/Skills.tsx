import portfolio from '@/lib/portfolio.json';
export default function Skills() {
  return <section id="skills" className="section wrap" aria-labelledby="skills-title">
    <div className="section-head"><h2 id="skills-title">Skills</h2><p>The tools I use every week, on the floor and in code.</p></div>
    <div className="skills">{portfolio.capabilities.map(group => <div key={group.title} className="skill-group"><h3>{group.title}</h3><ul>{group.items.map(item => <li key={item}>{item}</li>)}</ul></div>)}</div>
  </section>;
}
