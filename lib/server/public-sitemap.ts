import {RMT_PUBLIC_ORIGIN, projectShareUrl} from '../project-sharing';
import {listApps} from '../app-center';
import {appPageAlternates,localizedPublicPaths, publicPageAlternates, projectAlternates, type PublicSurface} from '../public-locales';

const uncached = {
  'Cache-Control': 'no-store',
  'CDN-Cache-Control': 'no-store',
  'Cloudflare-CDN-Cache-Control': 'no-store',
};

const escapeXml = (value: string) => value.replace(/[<>&'"]/g, c =>
  ({'<':'&lt;', '>':'&gt;', '&':'&amp;', "'":'&apos;', '"':'&quot;'}[c]!));

export async function availableSitemap(loadPublicCatalog: () => Promise<{projects: {slug: string}[]}>) {
  try {
    const {projects} = await loadPublicCatalog();
    const alternateLinks = new Map<string, string>();
    const pairs = [
      ...(Object.keys(localizedPublicPaths) as PublicSurface[]).filter(surface=>!['outskirts','operations','signalRoom','nftPaper','mining','treasury'].includes(surface)).map(surface=>publicPageAlternates(surface,'en').languages as Record<string,string>),
      ...listApps().map(({slug})=>appPageAlternates('en',slug).languages),
      ...projects.map(({slug})=>projectAlternates(slug,'en').languages),
    ];
    for (const pair of pairs) {
      const links = Object.entries(pair).map(([lang,url]) =>
        `<xhtml:link rel="alternate" hreflang="${lang}" href="${escapeXml(url)}" />`).join('');
      for (const url of Object.values(pair)) alternateLinks.set(url, links);
    }
    const urls = new Set([
      ...['/', '/calendar', '/guide'].map(path => RMT_PUBLIC_ORIGIN + path),
      ...alternateLinks.keys(),
      ...projects.map(project=>projectShareUrl(project)),
    ]);
    const body = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n' +
      [...urls].map(url => `  <url><loc>${escapeXml(url)}</loc>${alternateLinks.get(url) ?? ''}</url>`).join('\n') + '\n</urlset>\n';
    return new Response(body, {headers: {...uncached, 'Content-Type': 'application/xml; charset=utf-8'}});
  } catch {
    // Don't pretend a temporary publishing/data failure means the index is empty.
    return new Response(null, {status: 503, headers: {...uncached, 'Retry-After': '300'}});
  }
}
