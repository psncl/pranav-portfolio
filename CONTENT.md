# Editing the portfolio content

All text and data on the site comes from JSON files in `src/content/`. You (or your coding agent) update the site by editing those files. Pages and components never contain portfolio content.

## The one rule: every fact lives in one place

Companies, schools, skills and headline numbers are each written **once**, then referenced by **id** everywhere else. Anything that can be worked out is computed in `src/lib/content.ts`, so don't type it by hand:

| Don't write… | Because it comes from… |
| --- | --- |
| `"period": "Jul 2025 – Present"`, `"current": true` | a role's `start` / `end` (`end: null` = current role) |
| "Samsung Electronics" inside a role, stat, achievement or testimonial | `"organization": "samsung"` → `organizations.json` |
| "Game Optimization Engineer @ Samsung Electronics" in the intro | the current role's `title` + organization |
| "7+ years…" in the intro, stats or CV profile | `site.json` → `experience` |
| a number in `site.json` → `stats` | a `metric` id on a role / project, or a case study's `size` |
| "1 GB → 45 MB", "95% smaller" | a case study's `size.beforeMB` / `afterMB` |
| image `width`, `height`, `srcSmall` | Astro reads and resizes images itself |

Sentences in prose fields (`headline`, `points`, `summary`, …) can still mention numbers. That's fine.

## Files

| File | What it holds | Shape |
| --- | --- | --- |
| `site.json` | Name, headline, intro, about, home-page stats and section copy, contact, socials, SEO, analytics | one object |
| `organizations.json` | Companies, schools, platforms (Upwork) | array, each with `id` |
| `skills.json` | Every language, API, engine, tool, platform and technique, **in display order** | array, each with `id` |
| `education.json` | Degrees | array, each with `id` |
| `achievements.json` | Awards, patents, **in display order** | array, each with `id` |
| `testimonials.json` | Recommendations | array, each with `id` |
| `roles/<id>.json` | One job each | one object; the **file name is the id** |
| `projects/<id>.json` | One project each. The file name is the URL: `/projects/<id>/` | one object |
| `case-studies/<id>.json` | One case study each, linked to a role. URL: `/case-studies/<id>/` | one object |

Ids are `lowercase-kebab-case`. Renaming a file or `id` breaks everything that references it, and the build will list each broken reference.

Images live in `src/assets/` and are referenced by a path **relative to the JSON file**, e.g. `"../../assets/projects/project-v/cover.webp"`. Add one large source image (at least 1600 px wide). Astro makes the smaller sizes. Videos and their posters live in `public/video/` and are referenced from the site root, e.g. `"/video/project-v-720.mp4"`.

## Common tasks

**Add a skill/tool to a role or project.** Check whether `skills.json` already has it, and reuse that id. If not, add `{ "id": "…", "name": "…", "group": "…" }` there first (`core: true` puts it in the short core-skills list; the `techniques` group is for tags that shouldn't appear in the skills list). Then put the id in the role's `stack` or the project's `tech` / `platforms`.

**Add a new job.**
1. If the company is new, add it to `organizations.json`.
2. Set `end` on the previous current role (e.g. `"2026-12"`).
3. Create `roles/<company>-<topic>.json` with `"end": null`. Copy an existing role file as a template. Use either `points` (a flat list) or `groups` (titled lists), not both.
4. To show a role's number on the home page, give the `impact` item an `id` and add `{ "role": "<role id>", "metric": "<impact id>", "label": "short label" }` to `site.json` → `stats`.

**Add a project.** Create `projects/<slug>.json` (copy an existing one), and put its cover image in `src/assets/projects/<slug>/`. Only one project can have `"featured": true`. `order` sets the position (lower comes first).

**Project V updates after each PR** follow `PORTFOLIO_UPDATE.md`.

## Checking your edits

```sh
pnpm sync    # regenerates types and the JSON Schemas in .astro/collections/
pnpm check   # type-checks the site
pnpm build   # validates every file and builds; fails with a list of problems
```

Errors name the file and field, e.g. `projects/project-t.json tech: unknown skill "razor-gpuu". Add it to src/content/skills.json first.`

Each per-entry JSON file starts with a `"$schema"` line. After `pnpm sync`, editors use it for autocomplete and inline errors. `.vscode/settings.json` does the same for the array files.

## Where the rules live

- `src/content.config.ts`: the schema for each file (field names, types, allowed values).
- `src/lib/content.ts`: derived values, plus checks that span several files (unknown ids, one featured project, one current role, stats pointing at real metrics, video files present). Pages read content **only** through `getContent()` from this file.
