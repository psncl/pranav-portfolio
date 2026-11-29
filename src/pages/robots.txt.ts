// robots.txt: everything may be crawled; points at the sitemap on site.json → siteUrl.
import type { APIRoute } from 'astro';
import { getContent } from '../lib/content';

export const GET: APIRoute = async () => {
  const { site } = await getContent();
  const base = site.siteUrl.replace(/\/$/, '');
  const body = `User-agent: *
Allow: /

Sitemap: ${base}/sitemap.xml
`;
  return new Response(body, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
};
