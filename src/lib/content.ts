// The ONLY module pages and components should read content from.
//
// It loads every collection once, resolves references (org ids -> org objects,
// skill ids -> skills, ...), adds derived values (periods, "current" flags,
// home stats, case-study figures) and runs the cross-entry checks that a
// per-entry Zod schema can't express. If a check fails the build stops with a
// list of readable errors, like the old site's validate.mjs did.
import { getCollection, type CollectionEntry, type CollectionKey } from 'astro:content';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { SKILL_GROUPS } from '../content.config';
import { formatMB, formatPeriod, percentSmaller, yearOf } from './format';
// The file() loader returns entries sorted by id; we keep the order they're written in instead.
import skillsFile from '../content/skills.json';
import achievementsFile from '../content/achievements.json';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

type Data<C extends CollectionKey> = CollectionEntry<C>['data'];
type Ref = { id: string };

export type Organization = Data<'organizations'> & { short: string };
export type Skill = Data<'skills'>;
export type SkillGroup = { id: (typeof SKILL_GROUPS)[number]; label: string; skills: Skill[] };
export type Metric = { id: string; value: string; label: string };

export type Education = Omit<Data<'education'>, 'organization'> & {
  organization: Organization;
  /** "MSc Computer Games Engineering, Distinction"; "Bachelor of Engineering, Computer Engineering" */
  course: string;
  /** "Newcastle University, UK" (the school's name and location) */
  institution: string;
  /** "2023 – 2024" */
  period: string;
};

export type Achievement = Omit<Data<'achievements'>, 'organization' | 'role'> & {
  organization?: Organization;
  roleId?: string;
};

export type Role = Omit<Data<'roles'>, 'organization' | 'stack' | '$schema'> & {
  id: string;
  organization: Organization;
  stack: Skill[];
  /** "Jul 2025 – Present" */
  period: string;
  isCurrent: boolean;
  caseStudy?: { id: string; title: string; href: string };
  achievements: Achievement[];
};

export type CaseStudy = Omit<Data<'caseStudies'>, 'role' | 'stack' | '$schema'> & {
  id: string;
  href: string;
  role: Role;
  stack: Skill[];
  /** For size stories: "1 GB → 45 MB", "1 GB", "45 MB", "95%", 0.045 */
  sizeFigures?: { change: string; before: string; after: string; smaller: string; ratio: number };
};

export type Project = Omit<Data<'projects'>, 'platforms' | 'tech' | 'education' | '$schema'> & {
  id: string;
  href: string;
  /** shortTitle, falling back to title */
  name: string;
  platforms: Skill[];
  tech: Skill[];
  education?: Education;
};

export type Testimonial = Omit<Data<'testimonials'>, 'author' | 'role'> & {
  author: Omit<Data<'testimonials'>['author'], 'organization'> & { organization?: Organization };
  role?: Role;
  /** "Managed Pranav for about 2.5 years at Pole To Win" */
  relationLine?: string;
};

export type Stat = { value: string; label: string; context?: string; href?: string };

export type CareerStep = {
  label: string;
  organization: Organization;
  startYear: string;
  /** "now" for the current role */
  endYear: string;
  isCurrent: boolean;
  isStudy: boolean;
  start: string;
};

export type Site = Omit<Data<'site'>, 'stats' | '$schema'> & {
  /** "Game Optimization Engineer @ Samsung Electronics" (from the current role) */
  currentRoleLine?: string;
  /** "7+ years in game development, 4+ in Unreal Engine & C++" */
  experienceLine: string;
  /** Intro lines with the derived current-role and experience lines first. */
  introLines: string[];
  /** CV profile bullets with the derived experience bullet first. */
  profileLines: string[];
  stats: Stat[];
};

export type Content = {
  site: Site;
  organizations: Map<string, Organization>;
  skills: Map<string, Skill>;
  skillGroups: SkillGroup[];
  coreSkills: Skill[];
  roles: Role[];
  currentRole?: Role;
  caseStudies: CaseStudy[];
  projects: Project[];
  featuredProject?: Project;
  education: Education[];
  achievements: Achievement[];
  testimonials: Testimonial[];
  careerPath: CareerStep[];
};

// ---------------------------------------------------------------------------
// Routes (one place, so a URL change is one edit)
// ---------------------------------------------------------------------------

export const paths = {
  project: (id: string) => `/projects/${id}/`,
  caseStudy: (id: string) => `/case-studies/${id}/`,
};

const GROUP_LABELS: Record<(typeof SKILL_GROUPS)[number], string> = {
  languages: 'Languages',
  graphics: 'Graphics',
  engines: 'Engines',
  'engine-systems': 'Engine systems',
  tools: 'Tools',
  platforms: 'Platforms',
  techniques: 'Techniques',
};

// ---------------------------------------------------------------------------
// Loading
// ---------------------------------------------------------------------------

/**
 * The course as the old site wrote it: an abbreviated degree runs into the field
 * ("MSc Computer Games Engineering"), a spelled-out one takes a comma
 * ("Bachelor of Engineering, Computer Engineering"); the grade follows a comma.
 */
function courseLine(degree: string, field: string, grade?: string): string {
  const joiner = degree.includes(' ') ? ', ' : ' ';
  return `${degree}${joiner}${field}${grade ? `, ${grade}` : ''}`;
}

let cached: Promise<Content> | undefined;

/** Loads, resolves and validates all content. Cached for the whole build. */
export function getContent(): Promise<Content> {
  return (cached ??= build());
}

class ContentError extends Error {
  constructor(errors: string[]) {
    super(`Content errors (see CONTENT.md):\n  - ${errors.join('\n  - ')}`);
    this.name = 'ContentError';
  }
}

async function build(): Promise<Content> {
  const errors: string[] = [];
  const err = (where: string, msg: string) => errors.push(`${where}: ${msg}`);

  const [orgEntries, skillEntries, eduEntries, achEntries, testEntries, roleEntries, csEntries, projEntries, siteEntries] =
    await Promise.all([
      getCollection('organizations'),
      getCollection('skills'),
      getCollection('education'),
      getCollection('achievements'),
      getCollection('testimonials'),
      getCollection('roles'),
      getCollection('caseStudies'),
      getCollection('projects'),
      getCollection('site'),
    ]);

  // --- lookups -------------------------------------------------------------
  const organizations = new Map<string, Organization>(
    orgEntries.map((e) => [e.id, { ...e.data, short: e.data.shortName ?? e.data.name }]),
  );
  const fileOrder = new Map(skillsFile.map((s, i) => [s.id, i]));
  const skills = new Map<string, Skill>(
    skillEntries
      .sort((a, b) => (fileOrder.get(a.id) ?? Infinity) - (fileOrder.get(b.id) ?? Infinity))
      .map((e) => [e.id, e.data]),
  );

  // Resolve a reference, recording a readable error (with the file) if it's missing.
  const missing = { name: '?', short: '?', kind: 'company', id: '?' } as Organization;
  const org = (ref: Ref, where: string): Organization => {
    const found = organizations.get(ref.id);
    if (!found) err(where, `unknown organization "${ref.id}". Add it to src/content/organizations.json first.`);
    return found ?? missing;
  };
  const skillList = (refs: Ref[], where: string): Skill[] =>
    refs.flatMap((ref) => {
      const found = skills.get(ref.id);
      if (!found) err(where, `unknown skill "${ref.id}". Add it to src/content/skills.json first.`);
      return found ? [found] : [];
    });

  // --- education -----------------------------------------------------------
  const educationById = new Map<string, Education>();
  for (const { id, data } of eduEntries) {
    const where = `education.json "${id}"`;
    if (data.end < data.start) err(where, '"end" must not be before "start"');
    educationById.set(id, {
      ...data,
      organization: org(data.organization, where),
      course: courseLine(data.degree, data.field, data.grade),
      institution: [org(data.organization, where).name, org(data.organization, where).location].filter(Boolean).join(', '),
      period: formatPeriod(data.start, data.end),
    });
  }
  const education = [...educationById.values()].sort((a, b) => b.start.localeCompare(a.start));

  // --- achievements --------------------------------------------------------
  const roleIds = new Set(roleEntries.map((e) => e.id));
  // Shown in the order they're written in achievements.json (the loader sorts by id).
  const achievementOrder = new Map(achievementsFile.map((a, i) => [a.id, i]));
  const achievements: Achievement[] = [...achEntries]
    .sort((a, b) => (achievementOrder.get(a.id) ?? Infinity) - (achievementOrder.get(b.id) ?? Infinity))
    .map(({ id, data }) => {
    const where = `achievements.json "${id}"`;
    if (data.role && !roleIds.has(data.role.id)) err(where, `unknown role "${data.role.id}" (expected a file name in src/content/roles/)`);
    const { organization, role, ...rest } = data;
    return { ...rest, organization: organization ? org(organization, where) : undefined, roleId: role?.id };
    });

  // --- roles ---------------------------------------------------------------
  const roles: Role[] = roleEntries
    .map(({ id, data }) => {
      const where = `roles/${id}.json`;
      if (Boolean(data.points?.length) === Boolean(data.groups?.length)) err(where, 'needs either "points" or "groups" (not both)');
      if (data.end !== null && data.end < data.start) err(where, '"end" must not be before "start"');
      checkUniqueIds(data.impact, `${where} impact`, err);
      const { $schema, organization, stack, ...rest } = data;
      return {
        ...rest,
        id,
        organization: org(organization, where),
        stack: skillList(stack, `${where} stack`),
        period: formatPeriod(data.start, data.end),
        isCurrent: data.end === null,
        achievements: achievements.filter((a) => a.roleId === id),
      } satisfies Role;
    })
    .sort((a, b) => b.start.localeCompare(a.start));
  const rolesById = new Map(roles.map((r) => [r.id, r]));

  const current = roles.filter((r) => r.isCurrent);
  if (current.length > 1) err('roles/', `only one role can have "end": null (found ${current.map((r) => r.id).join(', ')})`);

  // --- case studies --------------------------------------------------------
  const caseStudies: CaseStudy[] = csEntries.map(({ id, data }) => {
    const where = `case-studies/${id}.json`;
    const role = rolesById.get(data.role.id);
    if (!role) err(where, `unknown role "${data.role.id}" (expected a file name in src/content/roles/)`);
    if (!data.size && !data.metrics.length) err(where, 'needs "size" or at least one item in "metrics" (used for the headline number)');
    const { $schema, role: _r, stack, ...rest } = data;
    const cs: CaseStudy = {
      ...rest,
      id,
      href: paths.caseStudy(id),
      role: role!,
      stack: skillList(stack, `${where} stack`),
      sizeFigures: data.size && {
        change: `${formatMB(data.size.beforeMB)} → ${formatMB(data.size.afterMB)}`,
        before: formatMB(data.size.beforeMB),
        after: formatMB(data.size.afterMB),
        smaller: percentSmaller(data.size.beforeMB, data.size.afterMB),
        ratio: data.size.afterMB / data.size.beforeMB,
      },
    };
    if (role) {
      if (role.caseStudy) err(where, `role "${role.id}" already has case study "${role.caseStudy.id}"`);
      role.caseStudy = { id, title: data.title, href: cs.href };
    }
    return cs;
  });
  const caseStudiesById = new Map(caseStudies.map((c) => [c.id, c]));

  // --- projects ------------------------------------------------------------
  const projects: Project[] = projEntries
    .map(({ id, data }) => {
      const where = `projects/${id}.json`;
      checkUniqueIds(data.metrics, `${where} metrics`, err);
      if (data.video && data.youtube) err(where, 'use either "video" or "youtube", not both');
      if (data.video) {
        const v = data.video;
        for (const file of [v.src, v.srcSmall, v.poster]) {
          if (file && !existsSync(join(process.cwd(), 'public', file))) err(`${where} video`, `file not found: public${file}`);
        }
        if (v.cropTop && v.cropTop >= v.height) err(`${where} video`, '"cropTop" must be smaller than the video height');
        if (v.captionBand && v.captionBand.height >= v.height / 2) err(`${where} video`, '"captionBand.height" must be under half the video height');
      }
      const education = data.education && educationById.get(data.education.id);
      if (data.education && !education) err(where, `unknown education "${data.education.id}" (see src/content/education.json)`);
      const { $schema, platforms, tech, education: _e, ...rest } = data;
      return {
        ...rest,
        id,
        href: paths.project(id),
        name: data.shortTitle ?? data.title,
        platforms: skillList(platforms, `${where} platforms`),
        tech: skillList(tech, `${where} tech`),
        education,
      } satisfies Project;
    })
    .sort(
      (a, b) =>
        Number(b.featured) - Number(a.featured) ||
        (a.order ?? Infinity) - (b.order ?? Infinity) ||
        b.year.localeCompare(a.year),
    );
  const projectsById = new Map(projects.map((p) => [p.id, p]));
  const featured = projects.filter((p) => p.featured);
  if (featured.length > 1) err('projects/', `only one project can be "featured" (found ${featured.map((p) => p.id).join(', ')})`);

  // --- testimonials --------------------------------------------------------
  const testimonials: Testimonial[] = testEntries.map(({ id, data }) => {
    const where = `testimonials.json "${id}"`;
    const role = data.role && rolesById.get(data.role.id);
    if (data.role && !role) err(where, `unknown role "${data.role.id}"`);
    const { organization, ...author } = data.author;
    return {
      ...data,
      author: { ...author, organization: organization ? org(organization, where) : undefined },
      role: role || undefined,
      relationLine: data.relation && (role ? `${data.relation} at ${role.organization.name}` : data.relation),
    };
  });

  // --- skills --------------------------------------------------------------
  const allSkills = [...skills.values()];
  const skillGroups: SkillGroup[] = SKILL_GROUPS.map((group) => ({
    id: group,
    label: GROUP_LABELS[group],
    skills: allSkills.filter((s) => s.group === group && (s.listed ?? group !== 'techniques')),
  })).filter((g) => g.skills.length);
  const coreSkills = allSkills.filter((s) => s.core);

  // --- career path ---------------------------------------------------------
  const careerPath: CareerStep[] = [
    ...roles
      .filter((r) => r.timelineLabel)
      .map((r) => ({
        label: r.timelineLabel!,
        organization: r.organization,
        start: r.start,
        startYear: yearOf(r.start),
        endYear: r.end ? yearOf(r.end) : 'now',
        isCurrent: r.isCurrent,
        isStudy: false,
      })),
    ...education
      .filter((e) => e.timelineLabel)
      .map((e) => ({
        label: e.timelineLabel!,
        organization: e.organization,
        start: e.start,
        startYear: e.start,
        endYear: e.end,
        isCurrent: false,
        isStudy: true,
      })),
  ].sort((a, b) => b.start.localeCompare(a.start));

  // --- site ----------------------------------------------------------------
  if (siteEntries.length !== 1) err('site.json', 'expected exactly one src/content/site.json');
  const { $schema, stats: statRefs, ...siteData } = siteEntries[0].data;
  const currentRole = current[0];
  const exp = siteData.experience;
  const experienceLine = [`${exp.value} ${exp.label}`, exp.breakdown[0]].filter(Boolean).join(', ');
  const currentRoleLine = currentRole && `${currentRole.title} @ ${currentRole.organization.name}`;

  const stats: Stat[] = statRefs.flatMap((ref, i): Stat[] => {
    const where = `site.json stats[${i}]`;
    if ('fact' in ref) {
      return [{ value: exp.value, label: ref.label ?? exp.label, context: exp.breakdown[0] }];
    }
    if ('role' in ref) {
      const role = rolesById.get(ref.role.id);
      const m = role?.impact.find((x) => x.id === ref.metric);
      if (!role) return err(where, `unknown role "${ref.role.id}"`), [];
      if (!m) return err(where, `role "${role.id}" has no impact item with id "${ref.metric}"`), [];
      return [{ value: m.value, label: ref.label ?? m.label, context: role.organization.short }];
    }
    if ('project' in ref) {
      const project = projectsById.get(ref.project.id);
      const m = project?.metrics.find((x) => x.id === ref.metric);
      if (!project) return err(where, `unknown project "${ref.project.id}"`), [];
      if (!m) return err(where, `project "${project.id}" has no metric with id "${ref.metric}"`), [];
      return [{ value: m.value, label: ref.label ?? m.label, context: project.name, href: project.href }];
    }
    const cs = caseStudiesById.get(ref.caseStudy.id);
    if (!cs) return err(where, `unknown case study "${ref.caseStudy.id}"`), [];
    const value = cs.sizeFigures?.smaller ?? cs.metrics[0]?.value;
    const label = ref.label ?? (cs.sizeFigures ? `smaller, ${cs.sizeFigures.change}` : cs.metrics[0]?.label) ?? cs.title;
    return [{ value, label, context: cs.role?.organization.short, href: cs.href }];
  });

  const site: Site = {
    ...siteData,
    currentRoleLine,
    experienceLine,
    introLines: [currentRoleLine && `${currentRoleLine}.`, `${experienceLine}.`, ...siteData.intro].filter(Boolean) as string[],
    profileLines: [`${exp.value} ${exp.label}${exp.breakdown.length ? `: ${exp.breakdown.join(', ')}` : ''}.`, ...siteData.profile],
    stats,
  };

  if (errors.length) throw new ContentError(errors);

  return {
    site,
    organizations,
    skills,
    skillGroups,
    coreSkills,
    roles,
    currentRole,
    caseStudies,
    projects,
    featuredProject: featured[0],
    education,
    achievements,
    testimonials,
    careerPath,
  };
}

function checkUniqueIds(items: { id: string }[], where: string, err: (where: string, msg: string) => void) {
  const seen = new Set<string>();
  for (const { id } of items) {
    if (seen.has(id)) err(where, `duplicate id "${id}"`);
    seen.add(id);
  }
}
