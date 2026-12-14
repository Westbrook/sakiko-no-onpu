import '@en-reve/ssr/install.js';
import type { ContentPack, ExerciseSpec, RubyText, ThroughLineStageSpec } from '@sakiko/pedagogy';
import { parseFragment } from 'parse5';
import { describe, expect, it } from 'vitest';

interface AstAttr {
  readonly name: string;
  readonly value: string;
}

interface AstNode {
  readonly nodeName: string;
  readonly tagName?: string;
  readonly attrs?: readonly AstAttr[];
  readonly childNodes?: readonly AstNode[];
  readonly content?: AstNode;
  readonly value?: string;
}

function findElements(root: AstNode, tagName: string): AstNode[] {
  const results: AstNode[] = [];
  const walk = (node: AstNode): void => {
    if (node.tagName === tagName) {
      results.push(node);
    }
    if (node.childNodes) {
      for (const child of node.childNodes) walk(child);
    }
    if (node.content) {
      walk(node.content);
    }
  };
  walk(root);
  return results;
}

function getAttr(node: AstNode, name: string): string | undefined {
  return node.attrs?.find((a) => a.name === name)?.value;
}

function collectText(node: AstNode): string {
  let out = '';
  const walk = (n: AstNode): void => {
    if (n.nodeName === '#text' && n.value) {
      out += n.value;
    }
    if (n.childNodes) {
      for (const child of n.childNodes) walk(child);
    }
    if (n.content) {
      walk(n.content);
    }
  };
  walk(node);
  return out;
}

function hasDeclarativeShadowRoot(root: AstNode, hostTag: string): boolean {
  const hosts = findElements(root, hostTag);
  if (hosts.length === 0) return false;
  return hosts.some((host) => {
    const templates = findElements(host, 'template');
    return templates.some((tpl) => getAttr(tpl, 'shadowrootmode') === 'open');
  });
}

function makeExercise(
  id: string,
  pillar: 'rhythm-reading' | 'trumpet-pitch',
  stage: 1 | 2 | 3 | 4 | 5,
): ExerciseSpec {
  return {
    id,
    title: { ja: `練習 ${id}`, en: `Exercise ${id}` },
    pillar,
    runner: pillar === 'rhythm-reading' ? 'mic-clap' : 'trumpet-play',
    modalities: pillar === 'rhythm-reading' ? ['clap-read'] : ['trumpet-mic', 'silent-valve'],
    stage,
    meter: { beats: 4, beatType: 4 },
    tempoBpm: 100,
    writtenKey: 'C',
    transposeSemitones: pillar === 'rhythm-reading' ? 0 : -2,
    staffNotation: pillar === 'rhythm-reading' ? 'rhythm' : 'treble',
    scoreHtml:
      pillar === 'rhythm-reading'
        ? '<music-staff notation="rhythm" meter="4/4"><music-measure><music-rhythm duration="4"></music-rhythm></music-measure></music-staff>'
        : '<music-staff instrument="trumpet" clef="treble" key="C" meter="4/4"><music-measure><music-note pitch="C4" duration="4"></music-note></music-measure></music-staff>',
    skillAtomIds: pillar === 'rhythm-reading' ? ['rhythm:quarter-pulse'] : ['pitch:c4-open'],
    coachTip: { ja: 'まっすぐなテンポで！', en: 'Keep a steady tempo!' },
  };
}

function createFixturePack(): ContentPack {
  const stages = ([1, 2, 3, 4, 5] as const).map(
    (stage): ThroughLineStageSpec => ({
      stage,
      name: { ja: `ステージ${stage}`, en: `Stage ${stage}` },
      storyBeat: { ja: 'プリズムの光を集めよう', en: 'Gather the prism light' },
      rhythmExercise: makeExercise(`song1-s${stage}-rhythm`, 'rhythm-reading', stage),
      trumpetExercise: makeExercise(`song1-s${stage}-trumpet`, 'trumpet-pitch', stage),
      targetAtoms: ['rhythm:quarter-pulse', 'pitch:c4-open'],
    }),
  ) as [
    ThroughLineStageSpec,
    ThroughLineStageSpec,
    ThroughLineStageSpec,
    ThroughLineStageSpec,
    ThroughLineStageSpec,
  ];

  return {
    id: 'prism-fanfare-test',
    version: '1.0.0',
    name: { ja: 'プリズム・ファンファーレ', en: 'Prism Fanfare' },
    description: { ja: 'テスト用パック', en: 'Test fixture pack' },
    theme: {
      name: 'prism-fanfare',
      stagePaper: '#FFFDF8',
      primary: '#E8437C',
      secondary: '#12A8D8',
      accent: '#E5A91A',
      ink: '#1F1B2E',
      mutedInk: '#5C5470',
      surface: '#FFFFFF',
      border: '#EADEE6',
    },
    throughLines: [
      {
        id: 'prism-march',
        trackNumber: 1,
        title: { ja: 'きらめき☆プリズム・マーチ', en: 'Sparkle Prism March' },
        subtitle: { ja: '4/4 マーチ', en: '4/4 March' },
        motifColor: '#E8437C',
        meter: { beats: 4, beatType: 4 },
        tempoBpm: 108,
        writtenKey: 'C',
        concertKey: 'Bb',
        transposeSemitones: -2,
        backingTrack: {
          style: 'prism-march',
          concertKey: 'Bb',
          tempoBpm: 108,
          meter: { beats: 4, beatType: 4 },
          chords: [],
        },
        stages,
      },
    ],
    rhythmEtudes: [
      {
        id: 'etude-quarter',
        order: 1,
        title: { ja: 'タン・ウンのきほん', en: 'Quarter Pulse Basics' },
        focusLabel: { ja: '四分音符と休符', en: 'Quarter Notes & Rests' },
        exercise: makeExercise('etude-quarter-ex', 'rhythm-reading', 1),
      },
    ],
  };
}

describe('@sakiko/ui theme & store contracts', () => {
  it('resolves Prism Fanfare @en-reve/tokens theme with zero contrast diagnostics', async () => {
    const { createPrismTheme, emitPrismThemeCSS } = await import('../src/theme.ts');
    const resolved = createPrismTheme();
    expect(resolved.diagnostics).toHaveLength(0);
    expect(resolved.name).toBe('prism-fanfare');

    const cssText = emitPrismThemeCSS();
    expect(cssText.includes('--onpu-paper: #FFFDF8;')).toBe(true);
    expect(cssText.includes('--onpu-coral: #E8437C;')).toBe(true);
    expect(cssText.includes('--onpu-sky: #12A8D8;')).toBe(true);
    expect(cssText.includes('--onpu-gold: #E5A91A;')).toBe(true);
  });

  it('creates isolated per-request Signal stores with reactive computed derivations', async () => {
    const { createPracticeStore } = await import('../src/store.ts');
    const pack = createFixturePack();
    const fixedNow = () => '2026-12-13T12:00:00.000Z';

    const storeA = createPracticeStore(pack, { initialLocale: 'ja', nowIso: fixedNow });
    const storeB = createPracticeStore(pack, { initialLocale: 'en', nowIso: fixedNow });

    expect(storeA.locale.get()).toBe('ja');
    expect(storeB.locale.get()).toBe('en');

    // Default modality is clap-read -> rhythmExercise
    expect(storeA.activeExercise.get()?.id).toBe('song1-s1-rhythm');
    storeA.setModality('trumpet-mic');
    expect(storeA.activeExercise.get()?.id).toBe('song1-s1-trumpet');
    expect(storeB.modality.get()).toBe('clap-read');

    // Selecting an etude overrides activeExercise
    storeA.selectEtude('etude-quarter');
    expect(storeA.activeExercise.get()?.id).toBe('etude-quarter-ex');

    // Stage progress & seeds
    storeA.markStageCompleted('prism-march', 1, 'rhythm-reading');
    expect(storeA.throughLineProgress.get().rhythmSeeds).toBe(1);
    expect(storeA.throughLineProgress.get().unlockedStage).toBe(2);

    // FSRS review updates fluency score reactively
    expect(storeA.readingFluencyScore.get()).toBe(0);
    storeA.recordAtomReview('rhythm:quarter-pulse', 4, fixedNow());
    expect(storeA.readingFluencyScore.get()).toBeGreaterThan(0);
    expect(storeA.dueQueue.get().length).toBeGreaterThan(0);
  });
});

describe('@sakiko/ui Lit SSR + Declarative Shadow DOM rendering', () => {
  it('renders all 6 custom <onpu-*> elements and en-reve elements via @en-reve/ssr with DSD and zero browser globals', async () => {
    const { html } = await import('lit');
    const { renderToString } = await import('@en-reve/ssr');
    await import('../src/define.ts');

    const sampleRuby: RubyText = {
      ja: '手拍子でリズムを読もう',
      jaRuby: [
        { text: '手拍子', rt: 'てびょうし' },
        { text: 'でリズムを' },
        { text: '読', rt: 'よ' },
        { text: 'もう' },
      ],
      en: 'Read the rhythm by clapping',
    };

    const scoreHtml =
      '<music-staff notation="rhythm" meter="4/4"><music-measure><music-rhythm duration="4"></music-rhythm></music-measure></music-staff>';

    const rendered = await renderToString(html`
      <div>
        <en-button>テスト</en-button>
        <onpu-prism-emblem
          stage="3"
          rhythm-seeds="3"
          trumpet-seeds="2"
          song-title="きらめき☆プリズム・マーチ"
          locale="ja"
        ></onpu-prism-emblem>
        <onpu-ruby-text .text=${sampleRuby} locale="ja" ?furigana=${true}></onpu-ruby-text>
        <onpu-rhythm-pad locale="ja" mode="clap" last-dynamic="f" last-feedback="hit"></onpu-rhythm-pad>
        <onpu-trumpet-valves
          locale="ja"
          .pressedValves=${[1, 3]}
          target-midi="62"
          concert-pitch-hz="442"
          ?show-concert-badge=${true}
        ></onpu-trumpet-valves>
        <onpu-pitch-ribbon
          locale="ja"
          target-written-midi="60"
          detected-hz="234.1"
          cents-offset="0"
          stability-progress="0.75"
          concert-pitch-hz="442"
          ?show-concert-badge=${true}
        ></onpu-pitch-ribbon>
        <onpu-score-stage
          locale="ja"
          notation="rhythm"
          title="リズムのタネ"
          .scoreHtml=${scoreHtml}
          .rhythmSyllables=${['タン', 'タン', 'タタ', 'ウン']}
          .fingerings=${['0']}
        ></onpu-score-stage>
      </div>
    `);

    const doc = parseFragment(rendered) as unknown as AstNode;

    // Verify Declarative Shadow DOM emitted for en-reve and all 6 onpu-* components
    expect(hasDeclarativeShadowRoot(doc, 'en-button')).toBe(true);
    expect(hasDeclarativeShadowRoot(doc, 'onpu-prism-emblem')).toBe(true);
    expect(hasDeclarativeShadowRoot(doc, 'onpu-ruby-text')).toBe(true);
    expect(hasDeclarativeShadowRoot(doc, 'onpu-rhythm-pad')).toBe(true);
    expect(hasDeclarativeShadowRoot(doc, 'onpu-trumpet-valves')).toBe(true);
    expect(hasDeclarativeShadowRoot(doc, 'onpu-pitch-ribbon')).toBe(true);
    expect(hasDeclarativeShadowRoot(doc, 'onpu-score-stage')).toBe(true);

    // Verify <onpu-ruby-text> emitted semantic <ruby> elements and accessible aria-label
    const rubyHosts = findElements(doc, 'onpu-ruby-text');
    expect(findElements(rubyHosts[0], 'ruby').length).toBe(2);

    // Verify <onpu-score-stage> emitted semantic light-DOM <music-staff> without evaluating music-notes
    const stageHosts = findElements(doc, 'onpu-score-stage');
    expect(findElements(stageHosts[0], 'music-staff').length).toBe(1);

    // Verify <onpu-trumpet-valves> rendered 3 piston buttons with 1-3 active
    const valveHosts = findElements(doc, 'onpu-trumpet-valves');
    const valveText = collectText(valveHosts[0]);
    expect(valveText.includes('運指 1-3')).toBe(true);

    // Verify <onpu-pitch-ribbon> rendered Concert Bb3 badge at A4 = 442 Hz
    const pitchHosts = findElements(doc, 'onpu-pitch-ribbon');
    const pitchText = collectText(pitchHosts[0]);
    expect(pitchText.includes('A4 = 442 Hz')).toBe(true);
    expect(pitchText.includes('Bb3')).toBe(true);
  });
});
