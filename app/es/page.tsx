import type {Metadata} from 'next';
import SpanishShell from './SpanishShell';
import SpanishDirectory from '@/components/SpanishDirectory';
import {publicPageAlternates} from '@/lib/public-locales';
import {spanishDirectory} from '@/lib/spanish-directory';
import {catalog} from '@/lib/server/repository';
import {database} from '@/lib/server/runtime';

export const dynamic = 'force-dynamic';
const title = 'RMT — Proyectos, juegos y aplicaciones en Robinhood Chain';
const description = 'Explora en español el directorio independiente de proyectos de Robinhood Chain. Encuentra juegos, aplicaciones y coleccionables sin crear una cuenta ni conectar tu billetera.';
const alternates = publicPageAlternates('directory','es');
const images = ['/social/home-flagship-v1.jpg'];
export const metadata: Metadata = {
  title, description, alternates, openGraph:{type:'website',siteName:'RMT',title,description,url:alternates.canonical as string, images},
  twitter:{card:'summary_large_image', title, description, images},
};

export default async function SpanishHome() {
  const {projects,categories} = await catalog(database());
  return <SpanishShell surface="directory"><main id="contenido" className="localized-wrap">
    <section className="localized-hero" aria-labelledby="explorar-titulo">
      <p className="eyebrow">INDEPENDIENTE · HECHO PARA EXPLORAR</p>
      <h1 id="explorar-titulo">Descubre lo que se construye en <em>Robinhood Chain</em></h1>
      <p>Encuentra juegos, aplicaciones y coleccionables de la comunidad. Puedes explorar sin una cuenta ni una billetera.</p>
      <div className="localized-actions">
        <a className="button button-lime" href="#directorio">Explorar proyectos <span aria-hidden="true">↓</span></a>
        <a className="button button-outline" href="/es/guia">Leer la guía para empezar <span aria-hidden="true">↗</span></a>
      </div>
    </section>
    <SpanishDirectory {...spanishDirectory(projects,categories)} />
  </main></SpanishShell>;
}
