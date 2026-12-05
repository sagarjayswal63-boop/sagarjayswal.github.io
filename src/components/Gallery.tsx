'use client';
import { useState } from 'react';
import { asset } from '@/lib/site';
type Image = { src: string; alt: string; label: string; title: string };
export default function Gallery({ title, images }: { title: string; images: Image[] }) {
  const [selected, setSelected] = useState(0);
  const image = images[selected];
  return <figure className="gallery">
    <a href={asset(image.src)} target="_blank" rel="noopener" className="gallery-main" aria-label={`Open full-size image: ${image.title}`}><img src={asset(image.src)} alt={image.alt} loading="lazy" decoding="async" /></a>
    {images.length > 1 && <div className="thumbs" role="group" aria-label={`${title} images`}>{images.map((item, i) => <button type="button" key={item.src} aria-pressed={selected === i} onClick={() => setSelected(i)}>{item.label}</button>)}</div>}
  </figure>;
}
