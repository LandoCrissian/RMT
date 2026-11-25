'use client';

import {useState} from 'react';
import {spanishMatches, type SpanishCategory, type SpanishListing} from '@/lib/spanish-directory';

export default function SpanishDirectory({projects, categories}: {projects: SpanishListing[]; categories: SpanishCategory[]}) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('');
  const visible = projects.filter(project => spanishMatches(project, categories, query, category));
  const names = new Map(categories.map(item => [item.id, item.name]));
  return <section id="directorio" aria-labelledby="directorio-titulo" className="localized-directory">
    <div className="localized-directory-heading">
      <div><p className="eyebrow">EXPLORA EL ECOSISTEMA</p><h2 id="directorio-titulo">Directorio de proyectos</h2></div>
      <p className="localized-count" aria-live="polite">{visible.length} {visible.length === 1 ? 'proyecto' : 'proyectos'}</p>
    </div>
    <div className="localized-filters" role="search" aria-label="Filtrar el directorio">
      <label>Buscar proyectos<input type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="Nombre o categoría" /></label>
      <label>Categoría<select value={category} onChange={event => setCategory(event.target.value)}>
        <option value="">Todas las categorías</option>
        {categories.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
      </select></label>
    </div>
    <p className="localized-hint">Las fichas completas de los proyectos se abren en inglés.</p>
    {visible.length ? <ul className="localized-project-grid">{visible.map(project =>
      <li key={project.slug}>
        <a href={'/projects/' + encodeURIComponent(project.slug)} hrefLang="en" className="localized-card">
          <div className={'localized-art' + (project.contain ? ' localized-art-contained' : '')}>
            {project.cover ? <img src={project.cover} alt="" loading="lazy" decoding="async" width={320} height={180} /> : <span aria-hidden="true">RMT.</span>}
          </div>
          <div className="localized-card-copy"><h3>{project.name}</h3><p>{project.categories.slice(0, 2).map(id => names.get(id)).filter(Boolean).join(' · ') || 'Proyecto del ecosistema'}</p><span>Ver ficha en inglés <span aria-hidden="true">↗</span></span></div>
        </a>
      </li>)}</ul> : <div className="localized-empty"><p>No encontramos proyectos con esos filtros.</p><button className="button button-outline" onClick={() => {setCategory(''); setQuery('');}}>Borrar filtros</button></div>}
  </section>;
}
