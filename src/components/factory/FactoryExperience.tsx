'use client';
import { useEffect, useRef, useState } from 'react';
import portfolio from '@/lib/portfolio.json';
import { asset, resumePath, site } from '@/lib/site';
import { stations } from './stations';
import type { FactoryHandle } from './scene';

type Status = 'checking' | 'unsupported' | 'off' | 'loading' | 'ready';
export const FACTORY_EVENT = 'factory3d';
export const touchDevice = () => matchMedia('(pointer: coarse)').matches;
let webgl: boolean | undefined;
export const capable = () => {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
  const nav = navigator as Navigator & { deviceMemory?: number };
  if ((nav.hardwareConcurrency ?? 4) < 4 || (nav.deviceMemory ?? 4) < 3) return false;
  if (webgl === undefined) { try { const gl = document.createElement('canvas').getContext('webgl2'); webgl = !!gl; gl?.getExtension('WEBGL_lose_context')?.loseContext(); } catch { webgl = false; } }
  return webgl;
};

function Joystick({ onMove }: { onMove: (x: number, y: number) => void }) {
  const base = useRef<HTMLDivElement>(null), knob = useRef<HTMLDivElement>(null), pointer = useRef<number | null>(null);
  const update = (event: React.PointerEvent) => {
    const rect = base.current!.getBoundingClientRect(), r = rect.width / 2;
    let x = (event.clientX - rect.left - r) / r, y = (event.clientY - rect.top - r) / r;
    const len = Math.hypot(x, y); if (len > 1) { x /= len; y /= len; }
    knob.current!.style.transform = `translate(${x * r * .55}px, ${y * r * .55}px)`;
    onMove(Math.abs(x) < .12 ? 0 : x, Math.abs(y) < .12 ? 0 : y);
  };
  const end = () => { pointer.current = null; knob.current!.style.transform = ''; onMove(0, 0); };
  return <div ref={base} className="fx-stick" role="presentation"
    onPointerDown={event => { pointer.current = event.pointerId; base.current!.setPointerCapture(event.pointerId); update(event); }}
    onPointerMove={event => { if (pointer.current === event.pointerId) update(event); }}
    onPointerUp={end} onPointerCancel={end} onLostPointerCapture={end}><div ref={knob} className="fx-knob" /></div>;
}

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
      {'links' in project && Array.isArray(project.links) && <p className="fx-links">{(project.links as { label: string; href: string }[]).map(link => <a key={link.href} href={/^https?:/.test(link.href) ? link.href : asset(link.href)} target="_blank" rel="noopener">{link.label} ↗</a>)}</p>}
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
  const [closed, setClosed] = useState(false), [touch, setTouch] = useState(false);
  const host = useRef<HTMLDivElement>(null), section = useRef<HTMLElement>(null), handle = useRef<FactoryHandle | null>(null);

  useEffect(() => {
    setTouch(touchDevice());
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
      try { handle.current = createFactory(host.current, stations, id => { setZone(id); setClosed(false); }, { lite: touchDevice() || innerWidth < 900 }); }
      catch { setStatus('unsupported'); return; }
      observer = new IntersectionObserver(([entry]) => { handle.current?.setRunning(entry.isIntersecting); handle.current?.setInputEnabled(entry.intersectionRatio > .5); }, { threshold: [0, .5, 1] });
      if (section.current) observer.observe(section.current);
      setStatus('ready');
    })();
    return () => { cancelled = true; observer?.disconnect(); handle.current?.dispose(); handle.current = null; };
  }, [status === 'loading' || status === 'ready']); // eslint-disable-line react-hooks/exhaustive-deps

  if (status === 'checking' || status === 'unsupported' || status === 'off') return null;
  const current = stations.find(s => s.id === zone);
  const open = !!zone && !closed;
  return <section ref={section} className={`factory ${touch ? 'is-touch' : ''}`} aria-label="3D factory tour">
    <div ref={host} className="factory-canvas" />
    {status === 'loading' && <p className="factory-loading">Powering up the factory…</p>}
    <div className="fx-hud fx-top"><p>{touch ? <>Drag the joystick to drive</> : <><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> or arrow keys to drive · <kbd>Space</kbd> to brake</>}</p>
      <div className="fx-actions"><a href="#top">Simple view ↓</a><button type="button" onClick={() => window.dispatchEvent(new CustomEvent(FACTORY_EVENT, { detail: false }))}>Turn off 3D</button></div></div>
    {touch && !open && <Joystick onMove={(x, y) => handle.current?.setStick(x, y)} />}
    <nav className="fx-hud fx-bottom" aria-label="Jump to a station"><span>Jump to</span>{stations.map(s => <button type="button" key={s.id} aria-pressed={zone === s.id} onClick={() => { handle.current?.teleport(s.id); setClosed(false); (document.activeElement as HTMLElement | null)?.blur(); }}>{s.label}</button>)}</nav>
    <aside className={`fx-panel ${open ? 'open' : ''}`} aria-live="polite" aria-label={current ? current.label : 'Station details'}>{zone && <><button type="button" className="fx-close" aria-label="Close panel" onClick={() => setClosed(true)}>✕</button><Panel zone={zone} /></>}</aside>
  </section>;
}
