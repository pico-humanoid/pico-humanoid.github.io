import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import { pages, site } from '../data/site';
import { softwareUrl } from '../software/paths';

export const GET: APIRoute = async () => {
  const documents = await getCollection('software');
  const paths = ['/', ...pages.map(page => page.path), ...documents.map(entry => softwareUrl(entry.data.path)).sort()];
  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${paths.map(path => `<url><loc>${site.url}${path}</loc></url>`).join('')}</urlset>`,
    { headers: { 'Content-Type': 'application/xml; charset=utf-8' } },
  );
};
