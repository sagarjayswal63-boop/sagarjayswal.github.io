'use client';
import { useEffect, useState } from 'react';
export default function Open3DButton() {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const check = () => setShow(matchMedia('(min-width: 900px) and (pointer: fine)').matches && !matchMedia('(prefers-reduced-motion: reduce)').matches && !document.documentElement.classList.contains('has-factory'));
    check(); const observer = new MutationObserver(check); observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    return () => observer.disconnect();
  }, []);
  if (!show) return null;
  return <button type="button" className="btn btn-ghost" onClick={() => window.dispatchEvent(new CustomEvent('factory3d', { detail: true }))}>Explore the 3D factory</button>;
}
