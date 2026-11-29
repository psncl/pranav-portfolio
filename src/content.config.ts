// Content collections for the portfolio.
//
// Rule: every structured fact lives in exactly ONE place. Companies, schools,
// skills and metrics are defined once and referenced by id everywhere else.
// Derived values (periods like "Jul 2025 – Present", "current" flags, home
// stats, "1 GB → 45 MB") are computed in src/lib/content.ts, never typed by hand.
// See CONTENT.md for how to edit these files.
import { defineCollection, reference } from 'astro:content';
import { file, glob } from 'astro/loaders';
import { z } from 'astro/zod';

const kebab = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'must be lowercase-kebab-case');
const yearMonth = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'must be YYYY-MM, e.g. "2025-07"');
const year = z.string().regex(/^\d{4}$/, 'must be a 4-digit year, e.g. "2024"');
const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'must be YYYY-MM-DD');
const safeUrl = z.string().regex(/^(https?:\/\/|mailto:)/, 'URL must start with https://, http:// or mailto:');
const sitePath = z.string().startsWith('/', 'must be a site path starting with "/"');

/** Icons the design provides. Add the SVG to the icon component before adding a name here. */
export const ICONS = ['github', 'linkedin', 'upwork', 'instagram', 'mail', 'youtube', 'itch', 'web'] as const;
const icon = z.enum(ICONS);

/** Skill groups, in display order. */
export const SKILL_GROUPS = ['languages', 'graphics', 'engines', 'engine-systems', 'tools', 'platforms', 'techniques'] as const;

/** A headline number. `id` lets site.json stats point at it. */
const metric = z.strictObject({
  id: kebab,
  value: z.string().min(1),
  label: z.string().min(1),
});

const link = z.strictObject({
  label: z.string().min(1),
  url: safeUrl,
  icon: icon.optional(),
});

// ---------------------------------------------------------------------------
// Lookup tables (single JSON array each)
// ---------------------------------------------------------------------------

const organizations = defineCollection({
  loader: file('src/content/organizations.json'),
  schema: z.strictObject({
    id: kebab,
    name: z.string().min(1),
    /** Short form used in tight spots (stats context, career path). Defaults to `name`. */
    shortName: z.string().optional(),
    kind: z.enum(['company', 'school', 'platform']),
    location: z.string().optional(),
    url: safeUrl.optional(),
  }),
});

const skills = defineCollection({
  loader: file('src/content/skills.json'),
  schema: z.strictObject({
    id: kebab,
    name: z.string().min(1),
    group: z.enum(SKILL_GROUPS),
    /** Shown in the short "core skills" list. */
    core: z.boolean().default(false),
    /** Shown in the grouped skills list. Techniques/libraries usually only appear as project/role tags. */
    listed: z.boolean().optional(),
  }),
});

const education = defineCollection({
  loader: file('src/content/education.json'),
  schema: z.strictObject({
    id: kebab,
    degree: z.string().min(1),
    field: z.string().min(1),
    grade: z.string().optional(),
    organization: reference('organizations'),
    start: year,
    end: year,
    /** Short label for the career-path strip. Leave out to hide this entry from it. */
    timelineLabel: z.string().optional(),
  }),
});

const achievements = defineCollection({
  loader: file('src/content/achievements.json'),
  schema: z.strictObject({
    id: kebab,
    title: z.string().min(1),
    detail: z.string().optional(),
    kind: z.enum(['professional', 'personal']),
    organization: reference('organizations').optional(),
    /** Links the achievement to a role, so the role card can show it. */
    role: reference('roles').optional(),
  }),
});

const testimonials = defineCollection({
  loader: file('src/content/testimonials.json'),
  schema: z.strictObject({
    id: kebab,
    author: z.strictObject({
      name: z.string().min(1),
      title: z.string().min(1),
      organization: reference('organizations').optional(),
      url: safeUrl.optional(),
    }),
    /** The role the author worked with Pranav in; the organization is derived from it. */
    role: reference('roles').optional(),
    relation: z.string().optional(),
    pull: z.string().min(1),
    quote: z.array(z.string().min(1)).min(1),
  }),
});

// ---------------------------------------------------------------------------
// Editable entries (one JSON file each)
// ---------------------------------------------------------------------------

const pointGroup = z.strictObject({
  title: z.string().min(1),
  points: z.array(z.string().min(1)).min(1),
});

// Note: top-level `.refine()` breaks Astro's JSON Schema generation, so the
// "points or groups" and "end after start" rules live in src/lib/content.ts.
const roles = defineCollection({
  loader: glob({ pattern: '*.json', base: './src/content/roles' }),
  schema: z.strictObject({
      $schema: z.string().optional(),
      title: z.string().min(1),
      organization: reference('organizations'),
      location: z.string().optional(),
      start: yearMonth,
      /** Leave null while this is the current role. */
      end: yearMonth.nullable(),
      /** Small flag next to the org, e.g. "After MSc". */
      context: z.string().optional(),
      /** Short label for the career-path strip. Leave out to hide this role from it. */
      timelineLabel: z.string().optional(),
      headline: z.string().min(1),
      summary: z.string().min(1),
      impact: z.array(metric).default([]),
      stack: z.array(reference('skills')).default([]),
      points: z.array(z.string().min(1)).optional(),
      groups: z.array(pointGroup).optional(),
    }),
});

const caseStudies = defineCollection({
  loader: glob({ pattern: '*.json', base: './src/content/case-studies' }),
  schema: z.strictObject({
    $schema: z.string().optional(),
    role: reference('roles'),
    title: z.string().min(1),
    summary: z.string().min(1),
    /** For size-reduction stories. The "before → after" and "% smaller" figures are computed from this. */
    size: z
      .strictObject({
        beforeMB: z.number().positive(),
        afterMB: z.number().positive(),
        shipped: z.array(z.string()).default([]),
        onDemand: z.array(z.string()).default([]),
      })
      .refine((s) => s.afterMB < s.beforeMB, { message: 'afterMB must be smaller than beforeMB' })
      .optional(),
    /** Extra headline numbers, for case studies that aren't about size. */
    metrics: z.array(metric).default([]),
    stack: z.array(reference('skills')).default([]),
    challenge: z.string().min(1),
    insight: z.string().optional(),
    approach: z.array(z.string().min(1)).min(1),
    results: z.array(z.string().min(1)).min(1),
  }),
});

const projects = defineCollection({
  loader: glob({ pattern: '*.json', base: './src/content/projects' }),
  schema: ({ image }) => {
    const picture = z.strictObject({ src: image(), alt: z.string().min(1) });
    return z.strictObject({
      $schema: z.string().optional(),
      title: z.string().min(1),
      /** Used in tight spots (stats context, breadcrumbs). Defaults to `title`. */
      shortTitle: z.string().optional(),
      status: z.enum(['wip', 'complete']),
      /** Only one project can be featured. */
      featured: z.boolean().default(false),
      /** Lower numbers sort first (after the featured project). Ties sort by year, newest first. */
      order: z.number().optional(),
      updated: date.optional(),
      updateNote: z.string().optional(),
      year: year,
      category: z.string().min(1),
      role: z.string().min(1),
      platforms: z.array(reference('skills')).default([]),
      /** Set for coursework projects. */
      education: reference('education').optional(),
      tagline: z.string().min(1),
      summary: z.string().min(1),
      metrics: z.array(metric).default([]),
      overview: z.array(z.string().min(1)).min(1),
      architecture: z.string().optional(),
      highlightsTitle: z.string().default('Highlights'),
      highlights: z.array(z.string().min(1)).default([]),
      knownIssues: z.array(z.string().min(1)).default([]),
      roadmap: z.array(z.string().min(1)).default([]),
      tech: z.array(reference('skills')).min(1),
      image: picture,
      /** Files live in public/video/. Paths start with "/video/". */
      video: z
        .strictObject({
          src: sitePath.regex(/\.mp4$/, 'must be an .mp4 file'),
          srcSmall: sitePath.regex(/\.mp4$/, 'must be an .mp4 file').optional(),
          poster: sitePath,
          width: z.number().int().positive(),
          height: z.number().int().positive(),
          duration: z.string().regex(/^PT(\d+H)?(\d+M)?(\d+S)?$/, 'must be ISO 8601, e.g. "PT12S"').optional(),
          uploadDate: date,
          caption: z.string().optional(),
          /** Pixels to hide at the top (e.g. a captured window title bar). */
          cropTop: z.number().positive().optional(),
          captionBand: z.strictObject({ edge: z.enum(['top', 'bottom']), height: z.number().positive() }).optional(),
        })
        .optional(),
      /** 11-character YouTube video ID (not a URL). Use instead of `video`. */
      youtube: z.string().regex(/^[\w-]{11}$/, 'must be an 11-character YouTube ID, not a URL').optional(),
      gallery: z.array(picture.extend({ title: z.string().min(1), caption: z.string().optional() })).default([]),
      links: z.array(link).default([]),
    });
  },
});

// ---------------------------------------------------------------------------
// Site-wide settings (single file: src/content/site.json)
// ---------------------------------------------------------------------------

/** A home-page stat. It points at a metric defined elsewhere, so the number is never copied. */
const stat = z.union([
  z.strictObject({ fact: z.literal('experience'), label: z.string().optional() }),
  z.strictObject({ role: reference('roles'), metric: kebab, label: z.string().optional() }),
  z.strictObject({ project: reference('projects'), metric: kebab, label: z.string().optional() }),
  z.strictObject({ caseStudy: reference('caseStudies'), label: z.string().optional() }),
]);

const section = z.strictObject({
  eyebrow: z.string().min(1),
  title: z.string().optional(),
  lede: z.string().optional(),
});

const site = defineCollection({
  loader: glob({ pattern: 'site.json', base: './src/content' }),
  schema: ({ image }) =>
    z.strictObject({
      $schema: z.string().optional(),
      siteUrl: z.url(),
      lang: z.string().min(2),
      locale: z.string().min(2),
      name: z.string().min(1),
      shortName: z.string().min(1),
      initials: z.string().min(1),
      /** Professional headline, e.g. "Game Engine & Graphics Programmer". */
      headline: z.string().min(1),
      /** One-line pitch under the headline. */
      tagline: z.string().min(1),
      location: z.string().min(1),
      availability: z.string().optional(),
      /** Years of experience, written once and reused (intro, stats, SEO, CV). */
      experience: z.strictObject({
        /** e.g. "7+" */
        value: z.string().min(1),
        /** e.g. "years in game development" */
        label: z.string().min(1),
        /** e.g. ["4+ in Unreal Engine & C++", "3 in Unity"]. The first item is the home stat's context line. */
        breakdown: z.array(z.string().min(1)).default([]),
      }),
      /** Extra intro lines. The current role line and experience line are added automatically. */
      intro: z.array(z.string().min(1)).default([]),
      /** CV profile bullets. */
      profile: z.array(z.string().min(1)).min(1),
      about: z.array(z.string().min(1)).min(1),
      stats: z.array(stat).default([]),
      sections: z.strictObject({
        projects: section,
        work: section,
        about: section,
        testimonials: section,
        /** The 404 page. */
        notFound: section,
      }),
      email: z.email(),
      phone: z.string().optional(),
      showPhone: z.boolean().default(false),
      contact: z.strictObject({
        heading: z.string().min(1),
        text: z.string().min(1),
        formAction: safeUrl.optional(),
      }),
      socials: z.array(link.extend({ icon, handle: z.string().optional() })).default([]),
      portrait: z.strictObject({ src: image(), alt: z.string().min(1) }),
      seo: z.strictObject({
        title: z.string().min(1),
        description: z.string().min(1),
        /** Lives in public/. */
        ogImage: sitePath,
        ogImageAlt: z.string().optional(),
        twitterHandle: z.string().optional(),
        knowsAbout: z.array(z.string()).default([]),
      }),
      analytics: z
        .strictObject({
          gaMeasurementId: z.string().regex(/^G-[A-Z0-9]{4,}$/, 'must be a GA4 measurement ID like "G-ABC123XYZ9"'),
          bannerText: z.string().min(1),
        })
        .optional(),
    }),
});

export const collections = {
  organizations,
  skills,
  education,
  achievements,
  testimonials,
  roles,
  caseStudies,
  projects,
  site,
};
