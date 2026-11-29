// The sitemap, built from the content so a new project or case study is listed
// without an edit here. Absolute URLs come from site.json → siteUrl.
// The 404 page is left out. A <lastmod> appears only where the content has a
// real date (a project's "updated"), never the build date.
import type { APIRoute } from 'astro';
import { getContent, paths } from '../lib/content';

export const GET: APIRoute = async () => {
  const { site, projects, caseStudies } = await getContent();
  const base = site.siteUrl.replace(/\/$/, '');

  const pages: { path: string; lastmod?: string }[] = [
    { path: '/' },
    { path: '/cv/' },
    ...projects.map((p) => ({ path: paths.project(p.id), lastmod: p.updated })),
    ...caseStudies.map((c) => ({ path: paths.caseStudy(c.id) })),
  ];

  const urls = pages
    .map(({ path, lastmod }) => `  <url><loc>${base}${path}</loc>${lastmod ? `<lastmod>${lastmod}</lastmod>` : ''}</url>`)
    .join('\n');

  const body = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls}
</urlset>
`;
  return new Response(body, { headers: { 'Content-Type': 'application/xml; charset=utf-8' } });
};
