import { resumePath, site } from '@/lib/site';
const links = [['#work', 'Work'], ['#experience', 'Experience'], ['#skills', 'Skills'], ['#contact', 'Contact']];
export default function Header() {
  return <header className="header"><div className="wrap header-inner">
    <a className="brand" href="#top">{site.name}</a>
    <nav aria-label="Main"><ul>{links.map(([href, label]) => <li key={href}><a href={href}>{label}</a></li>)}</ul></nav>
    <a className="btn btn-small" href={resumePath} download>Résumé</a>
  </div></header>;
}
