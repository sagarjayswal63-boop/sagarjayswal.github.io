'use client';
import { useEffect, useRef, useState } from 'react';
import portfolio from '@/lib/portfolio.json';
import { asset, resumePath, site } from '@/lib/site';
import { stations } from './stations';
import type { FactoryHandle } from './scene';

type Status = 'checking' | 'unsupported' | 'off' | 'loading' | 'ready';
export const FACTORY_EVENT = 'factory3d';
const capable = () => {
  if (!matchMedia('(min-width: 900px) and (pointer: fine)').matches) return false;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
  try { return !!document.createElement('canvas').getContext('webgl2'); } catch { return false; }
};

function Panel({ zone }: { zone: string }) {
  const project = portfolio.projects.find(p => p.id === zone);
  if (project) {
    const index = portfolio.projects.indexOf(project);
    return <>
      <p className="fx-meta"><span>{String(index + 1).padStart(2, '0')}</span>{project.year}</p>
      <h2>{project.title}</h2>
      <p className="fx-summary">{project.summary}</p>
      <img src={asset(project.gallery[0].src)} alt={project.gallery[0].alt} />
      <h3>Problem</h3><p>{project.challenge}</p>
      <h3>What I did</h3><ul>{project.points.map(point => <li key={point}>{point}</li>)}</ul>
      <h3>Result</h3><p>{project.outcome}</p>
      <a className="fx-link" href={`#project-${project.id}`}>See full case study ↓</a>
    </>;
  }
  if (zone === 'experience') return <><p className="fx-meta">Since 2020</p><h2>Experience</h2><ul className="fx-list">{portfolio.experience.map(job => <li key={job.date}><strong>{job.role}</strong><span>{job.company} · {job.date}</span></li>)}</ul><a className="fx-link" href="#experience">Full experience ↓</a></>;
  if (zone === 'skills') return <><p className="fx-meta">Toolkit</p><h2>Skills</h2><ul className="fx-list">{portfolio.capabilities.map(group => <li key={group.title}><strong>{group.title}</strong><span>{group.items.join(' · ')}</span></li>)}</ul></>;
  return <><p className="fx-meta">Contact</p><h2>Let’s talk</h2><p className="fx-summary">Hiring for automation, controls or commissioning in the GTA?</p><ul className="fx-list"><li><strong>Email</strong><a href={`mailto:${site.email}`}>{site.email}</a></li><li><strong>LinkedIn</strong><a href={site.linkedin} target="_blank" rel="noopener noreferrer">in/sagar-jayswal</a></li><li><strong>Résumé</strong><a href={resumePath} download>Download PDF</a></li></ul><a className="fx-link" href="#contact">Send a message ↓</a></>;
}

export default function FactoryExperience() {
  const [status, setStatus] = useState<Status>('checking');
  const [zone, setZone] = useState<string | null>(null);
  const host = useRef<HTMLDivElement>(null), section = useRef<HTMLElement>(null), handle = useRef<FactoryHandle | null>(null);

  useEffect(() => {
    const decide = () => setStatus(!capable() ? 'unsupported' : localStorage.getItem('factory3d') === 'off' ? 'off' : 'loading');
    decide();
    const toggle = (event: Event) => { const on = (event as CustomEvent<boolean>).detail; localStorage.setItem('factory3d', on ? 'on' : 'off'); decide(); if (on) requestAnimationFrame(() => section.current?.scrollIntoView({ behavior: 'smooth' })); };
    window.addEventListener(FACTORY_EVENT, toggle);
    return () => window.removeEventListener(FACTORY_EVENT, toggle);
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle('has-factory', status === 'loading' || status === 'ready');
    if (status !== 'loading' || !host.current) return;
    let cancelled = false, observer: IntersectionObserver | undefined;
    (async () => {
      await document.fonts?.ready;
      const { createFactory } = await import('./scene');
      if (cancelled || !host.current) return;
      try { handle.current = createFactory(host.current, stations, setZone); }
      catch { setStatus('unsupported'); return; }
      observer = new IntersectionObserver(([entry]) => { handle.current?.setRunning(entry.isIntersecting); handle.current?.setInputEnabled(entry.intersectionRatio > .5); }, { threshold: [0, .5, 1] });
      if (section.current) observer.observe(section.current);
      setStatus('ready');
    })();
    return () => { cancelled = true; observer?.disconnect(); handle.current?.dispose(); handle.current = null; };
  }, [status === 'loading' || status === 'ready']); // eslint-disable-line react-hooks/exhaustive-deps

  if (status === 'checking' || status === 'unsupported' || status === 'off') return null;
  const current = stations.find(s => s.id === zone);
  return <section ref={section} className="factory" aria-label="3D factory tour">
    <div ref={host} className="factory-canvas" />
    {status === 'loading' && <p className="factory-loading">Powering up the factory…</p>}
    <div className="fx-hud fx-top"><p><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> or arrow keys to drive · <kbd>Space</kbd> to brake</p>
      <div className="fx-actions"><a href="#top">Simple view ↓</a><button type="button" onClick={() => window.dispatchEvent(new CustomEvent(FACTORY_EVENT, { detail: false }))}>Turn off 3D</button></div></div>
    <nav className="fx-hud fx-bottom" aria-label="Jump to a station"><span>Jump to</span>{stations.map(s => <button type="button" key={s.id} aria-pressed={zone === s.id} onClick={() => { handle.current?.teleport(s.id); (document.activeElement as HTMLElement | null)?.blur(); }}>{s.label}</button>)}</nav>
    <aside className={`fx-panel ${zone ? 'open' : ''}`} aria-live="polite" aria-label={current ? current.label : 'Station details'}>{zone && <Panel zone={zone} />}</aside>
  </section>;
}
