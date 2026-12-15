# `sakiko-no-onpu` (咲子の音符)

An interactive, Japanese-first music-notation learning, rhythm & sight-reading literacy, and B♭ trumpet performance web application built with Lit, [`Westbrook/en-reve`](https://github.com/Westbrook/en-reve), [`Westbrook/music-notes`](https://github.com/Westbrook/music-notes), TC39 Signals (`signal-polyfill` + `signal-utils`), Web Audio `AudioWorklet` DSP, and Lit SSR + Declarative Shadow DOM for Netlify.

## Overview

- **Japanese-First with Instant `日本語 ↔ EN` Toggle:** Designed for Grade-6 Japanese elementary brass band (_kinkangakubu_ / 金管バンド) learners with MEXT Grade-6 kanji + toggleable `<ruby>` furigana, Fixed-Do katakana (`ド・レ・ミ・ファ・ソ・ラ・シ`), Japanese rhythm syllables (`タン・タタ・ターー・タッカ・ウン`), and instant reactive switching to English (`C–B`, beat-subdivision counting).
- **Co-Equal Horn-Free Rhythm Clapping & Reading Literacy Pillar (≥50%):** Reading music comes first. Dedicated **Clap & Read (手拍子・読譜)** exercises combine acoustic hand-clapping (`1–8 kHz` broadband transient detection), press-and-hold duration/tie/rest gating (`<onpu-rhythm-pad>`), Disappearing Metronome internal pulse checks, and score roadmap drills (`repeat`, `1.`/`2.` voltas, `D.S. al Coda`) on both 1-line rhythm staves (`<music-staff notation="rhythm">`) and 5-line treble staves.
- **Selectable Featured Instrument — B♭ Trumpet, Harp, or Voice (`442 / 440 Hz`):** Switch anytime in **Settings (せってい)** between **B♭ Trumpet** (`key="C"` sounding Concert B♭, `writtenMidi - 2`, 3-piston valve fingering guide), **Harp** (Concert C, plucked-string synth, interactive Red-C / Blue-F `<onpu-instrument-pad>`), and **Voice** (Concert C, singing-vowel synth, interactive Fixed-Do solfège pitch ladder). Accompanying backing tracks, pitch tuner badges, score lanes, and Pipon coaching tips adapt automatically with `A4 = 442 Hz` default (switchable to `440 Hz`).
- **Content-Agnostic Pedagogy Engine + FSRS v5:** Dual-pillar `SkillAtom` DAG (Rhythm/Reading + Instrumental Pitch/Performance), deterministic FSRS v5 spaced-repetition scheduler, and **Through-Line** / **Rhythm-Only** subgraph filters.
- **_"Prism Fanfare"_ Content Pack (_Pretty Cure_-Inspired):** 100% original coursework pack featuring 3 five-stage telescoping Through-Line songs (_Stage 1: Pulse Seed_ → _Stage 5: Grand Finale_) with strict contiguous stage & world unlocking (every prior stage and world must be cleared before advancing), a per-stage concept intro modal (`<onpu-stage-intro-modal>`) highlighting new vs. review skills, auto-scored full takes, page-reactive Pipon coaching, and standalone progressive rhythm/reading etudes across `4/4`, `3/4`, `2/4`, and `6/8`, styled with `@en-reve/tokens`.
- **100% Deterministic AudioWorklet DSP (Zero-AI Core + Optional Browser-Native AI):** All hand-clap onset detection (`ClapOnsetProcessor`, 70 ms room-echo debounce), monophonic MPM pitch detection (`TrumpetMpmProcessor`), DTW score alignment, error diagnosis, and FSRS grading run deterministically offline without AI. Where Chromium Built-in AI (`LanguageModel` / `Summarizer`) is available, it progressively enhances post-session coaching copy only.
- **Curriculum QA & Difficulty Progression Admin (`/admin`):** Dedicated Lit SSR review console (`<onpu-admin-review>` + `auditContentPack`) for inspecting every world, stage, rhythm/trumpet exercise, and Clap Dojo etude with live engraved notation, Web Audio auditioning, cross-world difficulty progression charts, embouchure-safe pitch-bound verification, strict bilingual/furigana/fingering-copy checks, and raw `<music-staff>` markup inspection.

## Workspace Architecture

| Path                             | Role                                                                                                                                                                                                                                                                                                                                                                     |
| -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `packages/pedagogy`              | Pure TypeScript (zero DOM): dual-pillar `SkillAtom` DAG, FSRS v5 scheduler, Through-Line & Rhythm-Only filters, Trumpet/Harp/Voice `InstrumentProfile` & transposition math (`442/440 Hz`), DTW onset/pitch aligner, roadmap traversal verifier, deterministic diagnostics, stage concept resolver, and `auditContentPack` QA engine.                                    |
| `packages/audio`                 | Web Audio DSP & synthesis: `ClapOnsetProcessor` (hand-clap transient + spectral flatness + dynamic velocity), `TrumpetMpmProcessor` (MPM/NSDF pitch + onset), procedural B♭ trumpet / harp / voice & key-matched backing synth, 3-clap latency calibrator, and OPFS/IndexedDB take recorder.                                                                             |
| `packages/content-prism-fanfare` | Pluggable `ContentPack` (_Prism Fanfare_): 3 original 5-stage telescoping Through-Line songs (`key="C"`), standalone rhythm & roadmap etudes, bilingual `ja`/`en` `<ruby>` copy, and `@en-reve/tokens` Prism theme recipe.                                                                                                                                               |
| `packages/ui`                    | Reusable, SSR-safe Lit web components built on `@en-reve/elements` (`@en-reve/elements/define/*.js`) + Signals controllers, plus domain components (`<onpu-score-stage>`, `<onpu-rhythm-pad>`, `<onpu-trumpet-valves>`, `<onpu-instrument-pad>`, `<onpu-intro-modal>`, `<onpu-stage-intro-modal>`, `<onpu-pitch-ribbon>`, `<onpu-prism-emblem>`, `<onpu-admin-review>`). |
| `apps/web`                       | Vite + Netlify SSR application (`/` learner app + `/admin` curriculum QA dashboard; `@en-reve/ssr/install.js` loaded before element definitions, Declarative Shadow DOM hydration, IndexedDB event-log persistence, OPFS audio takes, `.onpu.json` portability).                                                                                                         |
| `vendor/*.tgz`                   | Committed self-contained tarballs packed from `Westbrook/en-reve` (`@en-reve/tokens`, `@en-reve/styles`, `@en-reve/primitives`, `@en-reve/elements`, `@en-reve/ssr`) and `Westbrook/music-notes` (`music-notes`).                                                                                                                                                        |
| `scripts/pack-vendor.mjs`        | Repeatable helper (`npm run vendor:pack`) to clone, build, and refresh all 6 vendor tarballs from upstream.                                                                                                                                                                                                                                                              |

## Quick Start

```bash
# Install workspace & vendored dependencies
npm install

# Start local development server
npm run dev

# Build all workspaces (client + SSR bundles)
npm run build

# Typecheck & lint
npm run typecheck
npm run lint

# Run the full batched test suite (Vitest unit/DSP tests + Playwright E2E/a11y tests)
npm test
```

Individual test commands:

- `npm run test:unit` — Fast Vitest suite (`packages/*/tests/**/*.test.ts`, `apps/*/tests/unit/**/*.test.ts`).
- `npm run test:e2e` — Real-browser Playwright E2E + `@axe-core/playwright` accessibility suite across desktop (`1440×900`), tablet (`820×1180`), and mobile (`390×844`) viewports.
- `npm run vendor:pack` — Rebuild and repack `vendor/*.tgz` from `Westbrook/en-reve` and `Westbrook/music-notes`.

See [`.env.example`](./.env.example) for optional environment configuration (`VITE_DEFAULT_LOCALE`, `VITE_DEFAULT_CONCERT_A4_HZ`, `PLAYWRIGHT_PORT`).

## Upstream `Westbrook/music-notes` Issues & Local Mitigations

Six upstream improvements are tracked on [`Westbrook/music-notes`](https://github.com/Westbrook/music-notes/issues), each paired with a non-blocking local mitigation:

| Issue                                                     | Upstream Limitation                                                                  | Local Mitigation                                                                                                                                                             |
| --------------------------------------------------------- | ------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [#8](https://github.com/Westbrook/music-notes/issues/8)   | No SSR-safe entry (`HTMLElement` / `customElements.define` evaluated at import time) | Server renders `<onpu-score-stage>` DSD shell with inert `<music-staff>` light-DOM markup; client dynamically runs `import('music-notes')` during hydration.                 |
| [#9](https://github.com/Westbrook/music-notes/issues/9)   | No instrument transposition (`-2` semitones) or exported trumpet playback synth      | Transposition (`writtenMidi - 2` @ `442/440 Hz`) lives in `packages/pedagogy`; procedural B♭ trumpet, clap reference, and Concert B♭ accompaniment live in `packages/audio`. |
| [#10](https://github.com/Westbrook/music-notes/issues/10) | No declarative per-event highlight/state hook on rendered notes/rests                | `<onpu-score-stage>` reads `getRenderedProjection()` + `notation-viewport-change` to render a GPU-composited sibling overlay without mutating generated SVG.                 |
| [#11](https://github.com/Westbrook/music-notes/issues/11) | No general phrase slurs across distinct pitches or breath marks (`,`)                | Rendered in `<onpu-score-stage>`'s coordinate-locked SVG overlay anchored to `NoteheadGeometry` / `MeasureGeometry`.                                                         |
| [#12](https://github.com/Westbrook/music-notes/issues/12) | No collision-managed per-event lyric / rhythm-syllable / fingering lane              | Rendered in a synchronized horizontal lane below `StaffGeometry.bottomLine` aligned to `EventGeometry.x`.                                                                    |
| [#13](https://github.com/Westbrook/music-notes/issues/13) | Hardcoded English `describeScore()` and shadow diagnostics                           | Sets `diagnosticsPresentation="errors"` and provides a localized JA/EN accessible score summary in `<onpu-score-stage>`.                                                     |

## Persistence & Netlify SSR Deployment

- **Single-User Local-First Storage:** Progress is stored in IndexedDB via an append-only `UUIDv7` event log (`ReviewLogged`, `TakeScored`, `StageUnlocked`, `PreferenceUpdated`) plus materialized FSRS tables, so future multi-device sync can merge deltas idempotently without rewriting pedagogy or UI code.
- **Audio Takes & Keepsake Portability:** Recorded clap/trumpet takes are persisted in OPFS (with IndexedDB Blob fallback and automatic ring-buffer pruning that preserves pinned Keepsake takes). Full progress can be transferred between school tablets and home devices via built-in **Export / Import Keepsake File (`.onpu.json`)**.
- **Netlify SSR Hosting:** Configured in [`netlify.toml`](./netlify.toml) to serve immutable static client assets from `apps/web/dist/client` and render initial Lit SSR + Declarative Shadow DOM HTML via `apps/web/netlify/functions/ssr` (importing `@en-reve/ssr/install.js` before any element definitions and honoring `lang="ja"` / `lang="en"` on first byte).
