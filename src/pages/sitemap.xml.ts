// Plain /sitemap.xml (the address most tools try first), alongside the
// sitemap-index.xml that @astrojs/sitemap generates. Lists the same pages.
import type { APIRoute } from 'astro';
import { connector } from '../data/connector';
import { tools } from '../data/tools';

// lastmod only where the page has a real date: `updated` of the tool's guide (the date shown in its byline)
const guides = import.meta.glob<{ frontmatter: { updated?: string } }>('../guides/*.md', { eager: true });
const lastmod = (path: string) => guides[`../guides/${path.replace(/\/$/, '')}.md`]?.frontmatter.updated;

export const GET: APIRoute = ({ site }) => {
  const base = new URL(import.meta.env.BASE_URL, site);
  const paths = ['', 'about/', 'support/', 'sources/', ...(connector.live ? ['ai-connector/'] : []), ...tools.map((t) => `${t.slug}/`)];
  const urls = paths.map((p) => `<url><loc>${new URL(p, base).href}</loc>${lastmod(p) ? `<lastmod>${lastmod(p)}</lastmod>` : ''}</url>`).join('');
  const xml = `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls}</urlset>`;
  return new Response(xml, { headers: { 'Content-Type': 'application/xml' } });
};
