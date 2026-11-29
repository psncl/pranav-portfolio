# Project V: Portfolio Update Instructions (for Claude Code)

Use this file after a Project V PR is merged to update the Project V entry on my portfolio. The portfolio is this repository: an Astro site built from the JSON files in `src/content/` (see `CONTENT.md`).

## Hard rules

1. **Never push, and never deploy.** Pushing to `main` publishes the site. I review and push myself. Committing to a local branch is fine when I ask for it.
2. **Show me the proposed changes (a diff of `src/content/projects/project-v.json`, plus any new or replaced images) and wait for my approval before writing them.**
3. Only touch `src/content/projects/project-v.json`, the images in `src/assets/projects/project-v/` and the Project V clips in `public/video/project-v-*`. Don't edit other projects, `site.json`, roles, `skills.json`, pages, components, styles or anything else. **One exception:** if a new library or tool needs to go in `tech`, and `src/content/skills.json` doesn't have it yet, propose adding it there with `"group": "techniques"` as part of the same diff.
4. Be honest about the state of the engine. Don't claim features that aren't merged. Anything visibly broken goes under **Known issues**.
5. Run `pnpm check` and `pnpm build` after editing. Both must pass before you show me the diff.

## Where Project V lives

| What | Value |
| --- | --- |
| Data | `src/content/projects/project-v.json` |
| Live page | `/projects/project-v/` (also featured on the home page) |
| Cover image | `src/assets/projects/project-v/cover.webp` (16:9, 1280×720 or larger). Astro makes the smaller sizes. |
| Demo clip | `video` in the entry: `public/video/project-v-720.mp4`, `project-v-480.mp4`, poster `public/video/project-v-poster.webp`. Paths in JSON start with `/video/`. |
| Snippet 1: "Frames in flight & draw loop" | `gallery[0]`, `src/assets/projects/project-v/frames.webp` |
| Snippet 2: "Pipeline creation with RAII + builders" | `gallery[1]`, `src/assets/projects/project-v/pipeline.webp` |
| Repos | `TheBossBaby/project-v-engine`, `project-v-core`, `project-v-vulkan` (in `links`) |

## How the description maps to data

| Template part | Field in `project-v.json` | Notes |
| --- | --- | --- |
| "Work in progress, updated after every PR." | `updateNote` | Keep as is while WIP. |
| One-line pitch | `tagline` and `overview[0]` | `tagline` is short; `overview` is the full sentence. |
| Wormhole goal sentence | `summary` | Shown on the home-page card. |
| Architecture | `architecture` | One or two sentences. |
| Working now | `highlights` (with `highlightsTitle: "Working now"`) | One array item per feature. The home card shows the first four, so order by impressiveness. |
| Known issues | `knownIssues` | One array item per issue. Delete the array items when fixed. |
| Roadmap | `roadmap` | In order. The first item is highlighted as "next". Always ends with the compute-pipeline wormhole. |
| Date of this update | `updated` | `YYYY-MM-DD`. Drives "Last update" and the sitemap. |
| Tech stack | `tech` | Skill **ids** from `src/content/skills.json` (e.g. `"vulkan"`, `"entt"`), not display names. |
| Title | `title` | Stays `Project V — Vulkan Engine` until I say it's no longer WIP. Then also change `status` from `"wip"` to `"complete"`. |

## Workflow after each PR

1. **Work out what changed.** Read the PR or the commits since the last update (`git log` across the root repo and the `engine/project-v-engine` and `renderer/project-v-vulkan` submodules). Summarise it in one or two lines.
2. **Update the fields** using the mapping above:
   - Move newly finished work into `highlights`.
   - Add or remove entries in `knownIssues`. Check the current render before removing one, e.g. depth buffer present → back faces no longer bleed through.
   - Advance `roadmap`.
   - Set `updated` to today.
3. **Media (optional):**
   - If I give you a new clip, encode it to `public/video/project-v-720.mp4` and `project-v-480.mp4` (H.264, `-movflags +faststart`), and save its first frame as `public/video/project-v-poster.webp`. Update `video.width`, `height`, `duration`, `uploadDate` and `caption`. Set `cropTop` to the height of the captured window title bar, or leave it out if the capture has none.
   - Also extract a clean frame for the cover, crop off the window title bar, keep it 16:9, and save it as `src/assets/projects/project-v/cover.webp` (1280×720 or larger, one file only). Update `image.alt`.
   - If a snippet's source has changed a lot, regenerate that snippet image (see "Snippet images" below) and propose replacing it. Update `title`, `caption` and `alt` in `gallery`. There's no need to set width or height.
   - If I give you a YouTube upload instead of a file, put its 11-character ID in `youtube` and remove `video`.
4. **Show me** the diff of `project-v.json` plus any new images. **Wait for my OK.**
5. **Apply:** write the changes, run `pnpm check` and `pnpm build`, and commit to a branch if I ask. Don't push.
6. **Report** what changed and which files were touched.

## Snippet images

The goal is 1–2 snippets that impress graphics or engine hiring managers. Prefer code that shows GPU and Vulkan understanding over boilerplate.

- **Current picks:** the frame loop and sync code (`renderer/project-v-vulkan/src/vulkanRenderer.cpp`: `beginFrame` / `draw` / `endFrame`), and `createGraphicsPipeline` using the builders.
- **Strong future candidates:** the staging-buffer upload with its copy and barrier, and especially the **wormhole compute shader**, plus its dispatch and the barrier between compute and graphics. Once that exists, it should replace one of the current snippets.
- Keep each snippet to 20–50 lines. Trim unrelated code, but keep it faithful to the real implementation. Add short `//` comments that explain *why*, not *what*.
- Render it as a PNG: Pygments `ImageFormatter`, style `monokai`, `DejaVu Sans Mono` at 17 px, no line numbers, on a dark rounded "window" frame with a title bar showing `<file> — <topic>`.
- Convert it to **lossless** WebP so the code stays sharp: `Image.open(p).save(out, 'WEBP', lossless=True, method=6)`.
- Give each snippet a `title`, a one-sentence `caption` and `alt` text.

## Context about me (for tone)

I'm a graphics and engine programmer with 7 years' experience (Unreal Engine, C++, rendering) and I'm applying for senior Unreal and graphics roles. Keep the copy concise and technical, with no hype.

## Appendix: legacy Wix identifiers

The old Wix site is no longer the source of truth. These IDs are kept only for reference, in case the Wix project needs a final update or removal.

| What | Value |
| --- | --- |
| Wix site | `Pranavgamedev`, site ID `b01efafa-4fd0-4420-b13e-4f2008b3bc5e` |
| Live URL | <https://pksimpleid2.wixsite.com/pranavgamedev> |
| Portfolio project | `Project V — Vulkan Engine [WIP]`, project ID `8708abe8-69c5-40db-94a9-cc60471fae91`, slug `project-v` |
| Cover image | media ID `f16606_8ee83561d38049c98fa68e4b99feadd4~mv2.png` (1280×720) |
| Item 1: "Frames in flight & draw loop" | item ID `30a5aadb-b373-4ce5-8037-181a1bbfa4c4`, media `f16606_8849c0f8a4974d55804697d9b87168db~mv2.png` (1273×1300) |
| Item 2: "Pipeline creation with RAII + builders" | item ID `cabd218d-34ce-40ca-b7cf-b8bfb07a0649`, media `f16606_11fcbd6050ba4481843f2412d6b18c79~mv2.png` (1209×840) |
