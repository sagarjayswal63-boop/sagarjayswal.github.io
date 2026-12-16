import portfolio from '@/lib/portfolio.json';
import Gallery from '@/components/Gallery';
import { asset } from '@/lib/site';

type Link = { label: string; href: string };
const linksOf = (project: object): Link[] => ('links' in project && Array.isArray(project.links) ? project.links as Link[] : []);
const hrefOf = (href: string) => (/^https?:\/\//.test(href) ? href : asset(href));
export default function Projects() {
  return <section id="work" className="section wrap" aria-labelledby="work-title">
    <div className="section-head"><h2 id="work-title">Selected work</h2><p>Real projects from the plant floor, and tools I built for it.</p></div>
    <div className="projects">{portfolio.projects.map((project, index) => <article className="project" key={project.id} id={`project-${project.id}`}>
      <div className="project-text">
        <p className="meta"><span>{String(index + 1).padStart(2, '0')}</span>{project.year}</p>
        <h3>{project.title}</h3>
        <p className="project-summary">{project.summary}</p>
        <dl className="project-facts"><div><dt>Problem</dt><dd>{project.challenge}</dd></div><div><dt>What I did</dt><dd><ul>{project.points.map(point => <li key={point}>{point}</li>)}</ul></dd></div><div><dt>Result</dt><dd>{project.outcome}</dd></div></dl>
        <ul className="tags" aria-label="Tools">{project.tags.map(tag => <li key={tag}>{tag}</li>)}</ul>
        {linksOf(project).length > 0 && <p className="project-links">{linksOf(project).map(link => <a key={link.href} href={hrefOf(link.href)} target="_blank" rel="noopener">{link.label}<span aria-hidden="true"> ↗</span></a>)}</p>}
      </div>
      <Gallery title={project.title} images={project.gallery} />
    </article>)}</div>
  </section>;
}
