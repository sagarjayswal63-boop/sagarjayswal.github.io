import { resumePath, site } from '@/lib/site';
import portfolio from '@/lib/portfolio.json';
import Open3DButton from '@/components/factory/Open3DButton';
const facts = [['4+', 'years in automation'], [String(portfolio.projects.length), 'case studies'], ['3', 'PLC platforms']];
const practices = [['Diagnose', 'Trace the signal path, device to logic.'], ['Verify', 'Test every change before production.'], ['Document', 'Clear notes and verified backups.']];
export default function Hero() {
  return <section id="top" className="hero wrap" aria-labelledby="hero-title">
    <p className="eyebrow"><span className="dot" aria-hidden="true" />Open to automation roles · Toronto</p>
    <h1 id="hero-title">{site.name}<span>{site.title}</span></h1>
    <p className="lead">I troubleshoot, program and commission automated production lines: PLCs, HMIs, robots and machine vision on Omron, Siemens and Allen-Bradley.</p>
    <div className="actions"><a className="btn" href="#work">See my work</a><a className="btn btn-ghost" href={resumePath} download>Download résumé</a><Open3DButton /></div>
    <dl className="facts">{facts.map(([value, label]) => <div key={label}><dt>{value}</dt><dd>{label}</dd></div>)}</dl>
    <ul className="practices" aria-label="How I work">{practices.map(([title, text]) => <li key={title}><strong>{title}</strong><span>{text}</span></li>)}</ul>
  </section>;
}
