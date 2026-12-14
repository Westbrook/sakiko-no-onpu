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
  it('resolves Prism Fanfare @en-reve/tokens theme with zero contrast diagnostics and Precure tokens', async () => {
    const { createPrismTheme, emitPrismThemeCSS, PRISM_FANFARE_PALETTE } = await import(
      '../src/theme.ts'
    );
    const resolved = createPrismTheme();
    expect(resolved.diagnostics).toHaveLength(0);
    expect(resolved.name).toBe('prism-fanfare');
    expect(PRISM_FANFARE_PALETTE.stagePaper).toBe('#FFFBF4');
    expect(PRISM_FANFARE_PALETTE.ink).toBe('#3D2638');

    const cssText = emitPrismThemeCSS();
    const expectedDeclarations = [
      '--onpu-paper: #FFFBF4;',
      '--onpu-coral: #F54EA2;',
      '--onpu-pink: #F54EA2;',
      '--onpu-pink-strong: #C41D72;',
      '--onpu-orchid: #8E56F2;',
      '--onpu-orchid-strong: #6930C3;',
      '--onpu-sky: #16B8E5;',
      '--onpu-cyan-strong: #0A7A9E;',
      '--onpu-gold: #F2B729;',
      '--onpu-gold-rim: #D49514;',
      '--onpu-gold-strong: #966400;',
      '--onpu-mint: #19B87A;',
      '--onpu-mint-strong: #0E7D52;',
      '--onpu-rainbow-pill:',
      '--onpu-candy-cta:',
      '--onpu-gold-gradient:',
      '--onpu-cosmos-bg:',
      '--onpu-brick-lavender: #F7F1FF;',
      '--onpu-brick-buttercream: #FFF8E6;',
      '--onpu-lace-pink: #FFE8F3;',
      "--onpu-font-display: 'Zen Maru Gothic'",
    ];
    for (const decl of expectedDeclarations) {
      expect(cssText.includes(decl)).toBe(true);
    }
  });

  it('creates isolated per-request Signal stores with reactive computed derivations and star/XP/streak/rank progression', async () => {
    const { computeStarsFromTake, createPracticeStore } = await import('../src/store.ts');
    const pack = createFixturePack();
    const fixedNow = () => '2026-12-13T12:00:00.000Z';

    // Pure star rubric verification
    expect(computeStarsFromTake(0.95, 0)).toBe(3);
    expect(computeStarsFromTake(0.95, 1)).toBe(2);
    expect(computeStarsFromTake(0.8, 2)).toBe(2);
    expect(computeStarsFromTake(0.6, 0)).toBe(1);
    expect(computeStarsFromTake(0.59, 0)).toBe(0);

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

    // Initial star/XP/streak/rank signals
    expect(storeA.totalStars.get()).toBe(0);
    expect(storeA.maxStars.get()).toBe(33); // 1 song * 5 stages * 2 pillars * 3 + 1 etude * 3
    expect(storeA.dailyXpGoal.get()).toBe(50);
    expect(storeA.dailyGoalPercent.get()).toBe(0);
    expect(storeA.streakDays.get()).toBe(0);
    expect(storeA.lastPracticeDate.get()).toBeNull();
    expect(storeA.learnerRank.get().level).toBe(1);
    expect(storeA.learnerRank.get().titleJa).toBe('見習いフェアリー');
    expect(storeA.learnerRank.get().titleEn).toBe('Apprentice Fairy');

    // First take earns 3 stars, XP, and starts streak on Day 1
    const firstReward = storeA.recordTakeReward({
      key: 'prism-march:1:rhythm',
      kind: 'song-stage',
      accuracyScore: 0.96,
      restOrTieErrors: 0,
      maxCombo: 8,
      nowIso: '2026-12-13T12:00:00.000Z',
    });
    expect(firstReward.stars).toBe(3);
    expect(firstReward.isNewBestStars).toBe(true);
    expect(firstReward.streakIncremented).toBe(true);
    expect(firstReward.xpEarned).toBeGreaterThan(25);
    expect(storeA.streakDays.get()).toBe(1);
    expect(storeA.lastPracticeDate.get()).toBe('2026-12-13');
    expect(storeA.totalStars.get()).toBe(3);
    expect(storeA.dailyGoalPercent.get()).toBeGreaterThan(50);
    // Isolation check: storeB unaffected
    expect(storeB.totalStars.get()).toBe(0);
    expect(storeB.streakDays.get()).toBe(0);

    // Same-day lower take preserves best stars and does not double-increment streak
    const replayReward = storeA.recordTakeReward({
      key: 'prism-march:1:rhythm',
      kind: 'song-stage',
      accuracyScore: 0.82,
      restOrTieErrors: 0,
      maxCombo: 4,
      nowIso: '2026-12-13T18:30:00.000Z',
    });
    expect(replayReward.stars).toBe(2);
    expect(replayReward.isNewBestStars).toBe(false);
    expect(replayReward.streakIncremented).toBe(false);
    expect(storeA.stageStars.get('prism-march:1:rhythm')).toBe(3);
    expect(storeA.streakDays.get()).toBe(1);

    // Trumpet take + Etude take on next day advance streak to 2 and accumulate song/total stars
    const trumpetReward = storeA.recordTakeReward({
      key: 'prism-march:1:trumpet',
      kind: 'song-stage',
      accuracyScore: 0.86,
      restOrTieErrors: 0,
      maxCombo: 6,
      nowIso: '2026-12-14T09:00:00.000Z',
    });
    expect(trumpetReward.stars).toBe(2);
    expect(trumpetReward.streakIncremented).toBe(true);
    expect(storeA.streakDays.get()).toBe(2);

    storeA.recordTakeReward({
      key: 'etude-quarter',
      kind: 'etude',
      accuracyScore: 0.94,
      restOrTieErrors: 0,
      maxCombo: 10,
      nowIso: '2026-12-14T09:10:00.000Z',
    });
    expect(storeA.totalStars.get()).toBe(8); // 3 rhythm + 2 trumpet + 3 etude
    expect(storeA.dailyGoalPercent.get()).toBe(100);
    expect(storeA.learnerRank.get().level).toBe(2);

    const songSummary = storeA.getSongStars('prism-march');
    expect(songSummary.earned).toBe(5);
    expect(songSummary.max).toBe(30);
    expect(songSummary.byStage[1]).toEqual({ rhythm: 3, trumpet: 2, best: 3 });
    expect(songSummary.byStage[2]).toEqual({ rhythm: 0, trumpet: 0, best: 0 });

    // Rank ceiling check (Prism Maestro)
    storeA.prismXp.set(750);
    expect(storeA.learnerRank.get().level).toBe(5);
    expect(storeA.learnerRank.get().titleJa).toBe('プリズム・マエストロ');
    expect(storeA.learnerRank.get().titleEn).toBe('Prism Maestro');
    expect(storeA.learnerRank.get().levelProgressPercent).toBe(100);
  });
});

describe('@sakiko/ui Lit SSR + Declarative Shadow DOM rendering', () => {
  it('renders all 9 custom <onpu-*> elements and en-reve elements via @en-reve/ssr with DSD and zero browser globals', async () => {
    const { html } = await import('lit');
    const { renderToString } = await import('@en-reve/ssr');
    const { ONPU_ELEMENT_TAGS } = await import('../src/define.ts');

    expect(ONPU_ELEMENT_TAGS).toHaveLength(9);

    const pack = createFixturePack();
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

    const sampleAdvice: RubyText = {
      ja: '休符のウンを心の中で数えるとバッチリ！',
      jaRuby: [
        { text: '休符', rt: 'きゅうふ' },
        { text: 'のウンを' },
        { text: '心', rt: 'こころ' },
        { text: 'の' },
        { text: '中', rt: 'なか' },
        { text: 'で' },
        { text: '数', rt: 'かぞ' },
        { text: 'えるとバッチリ！' },
      ],
      en: 'Counting rests silently inside keeps your groove crisp!',
    };

    const scoreHtml =
      '<music-staff notation="rhythm" meter="4/4"><music-measure><music-rhythm duration="4"></music-rhythm></music-measure></music-staff>';

    const songStarsMap = {
      'prism-march': {
        earned: 5,
        max: 30,
        byStage: {
          1: { rhythm: 3 as const, trumpet: 2 as const, best: 3 as const },
          2: { rhythm: 0 as const, trumpet: 0 as const, best: 0 as const },
          3: { rhythm: 0 as const, trumpet: 0 as const, best: 0 as const },
          4: { rhythm: 0 as const, trumpet: 0 as const, best: 0 as const },
          5: { rhythm: 0 as const, trumpet: 0 as const, best: 0 as const },
        },
      },
    };

    const rendered = await renderToString(html`
      <div>
        <en-button>テスト</en-button>
        <onpu-prism-emblem
          stage="3"
          rhythm-seeds="3"
          trumpet-seeds="2"
          stars-earned="9"
          song-title="きらめき☆プリズム・マーチ"
          locale="ja"
        ></onpu-prism-emblem>
        <onpu-ruby-text .text=${sampleRuby} locale="ja" ?furigana=${true}></onpu-ruby-text>
        <onpu-rhythm-pad
          locale="ja"
          mode="clap"
          last-dynamic="f"
          last-feedback="hit"
          combo-count="4"
        ></onpu-rhythm-pad>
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
        <onpu-mascot-coach
          mood="celebrating"
          locale="ja"
          ?furigana=${true}
          .message=${sampleRuby}
          badge-text="プリズムコーチ"
        ></onpu-mascot-coach>
        <onpu-quest-map
          .songs=${pack.throughLines}
          selected-song-id="prism-march"
          selected-stage="2"
          locale="ja"
          ?furigana=${true}
          .songStarsMap=${songStarsMap}
          .unlockedStages=${{ 'prism-march': 2 as const }}
          active-route="through-line"
        ></onpu-quest-map>
        <onpu-victory-curtain
          locale="ja"
          ?furigana=${true}
          stars="3"
          accuracy-percent="96"
          xp-earned="44"
          max-combo="8"
          mean-abs-onset-error-ms="18"
          mean-cents-offset="-3.2"
          rating-label="バッチリ (Easy)"
          rating-variant="success"
          .headline=${sampleRuby}
          .advice=${sampleAdvice}
          next-step="つぎはステージ2へすすもう！"
          ?needs-micro-repair=${true}
          ?can-advance-stage=${true}
          ?ai-powered=${true}
          ?is-new-best=${true}
        ></onpu-victory-curtain>
      </div>
    `);

    const doc = parseFragment(rendered) as unknown as AstNode;

    // Verify Declarative Shadow DOM emitted for en-reve and all 9 onpu-* components
    expect(hasDeclarativeShadowRoot(doc, 'en-button')).toBe(true);
    for (const tag of ONPU_ELEMENT_TAGS) {
      expect(hasDeclarativeShadowRoot(doc, tag)).toBe(true);
    }

    // Verify <onpu-ruby-text> emitted semantic <ruby> elements
    const rubyHosts = findElements(doc, 'onpu-ruby-text');
    expect(findElements(rubyHosts[0], 'ruby').length).toBe(2);

    // Verify <onpu-rhythm-pad> displays combo sticker & keeps button.pad-shell free of aria-label (WCAG 2.5.3)
    const padHosts = findElements(doc, 'onpu-rhythm-pad');
    const padText = collectText(padHosts[0]);
    expect(padText.includes('×4 COMBO!')).toBe(true);
    const padButtons = findElements(padHosts[0], 'button');
    expect(padButtons).toHaveLength(1);
    expect(getAttr(padButtons[0], 'aria-label')).toBeUndefined();

    // Verify <onpu-score-stage> emitted semantic light-DOM <music-staff> without evaluating music-notes
    const stageHosts = findElements(doc, 'onpu-score-stage');
    expect(findElements(stageHosts[0], 'music-staff').length).toBe(1);

    // Verify <onpu-trumpet-valves> rendered 3 piston buttons with 1-3 active and WCAG 2.5.3 clean naming
    const valveHosts = findElements(doc, 'onpu-trumpet-valves');
    const valveText = collectText(valveHosts[0]);
    expect(valveText.includes('運指 1-3')).toBe(true);
    const pistonButtons = findElements(valveHosts[0], 'button').filter(
      (btn) => getAttr(btn, 'class') === 'piston-btn',
    );
    expect(pistonButtons).toHaveLength(3);
    for (const btn of pistonButtons) {
      expect(getAttr(btn, 'aria-label')).toBeUndefined();
      expect(collectText(btn).includes('ピストン')).toBe(true);
    }

    // Verify <onpu-pitch-ribbon> rendered Concert Bb3 badge at A4 = 442 Hz
    const pitchHosts = findElements(doc, 'onpu-pitch-ribbon');
    const pitchText = collectText(pitchHosts[0]);
    expect(pitchText.includes('A4 = 442 Hz')).toBe(true);
    expect(pitchText.includes('Bb3')).toBe(true);

    // Verify <onpu-mascot-coach> rendered Pipon SVG, name tag, badge, and nested <onpu-ruby-text>
    const mascotHosts = findElements(doc, 'onpu-mascot-coach');
    expect(findElements(mascotHosts[0], 'svg').length).toBeGreaterThanOrEqual(1);
    expect(findElements(mascotHosts[0], 'onpu-ruby-text').length).toBe(1);
    const mascotText = collectText(mascotHosts[0]);
    expect(mascotText.includes('ピポン')).toBe(true);
    expect(mascotText.includes('プリズムコーチ')).toBe(true);

    // Verify <onpu-quest-map> rendered episode card (WCAG 2.5.3 clean) + 5 stage buttons + PLAY sticker + stage locks
    const mapHosts = findElements(doc, 'onpu-quest-map');
    const mapButtons = findElements(mapHosts[0], 'button');
    expect(mapButtons.length).toBe(6); // 1 world card + 5 stage stepping-stones
    const worldCards = mapButtons.filter((btn) => getAttr(btn, 'class') === 'world-card');
    const stageNodes = mapButtons.filter((btn) => getAttr(btn, 'class') === 'node-btn');
    expect(worldCards).toHaveLength(1);
    expect(getAttr(worldCards[0], 'aria-label')).toBeUndefined();
    expect(stageNodes).toHaveLength(5);
    for (let i = 0; i < stageNodes.length; i += 1) {
      const btn = stageNodes[i];
      expect(Boolean(getAttr(btn, 'aria-label'))).toBe(true);
      const isLockedStage = i + 1 > 2;
      if (isLockedStage) {
        expect(getAttr(btn, 'disabled')).toBeDefined();
        expect(getAttr(btn, 'aria-disabled')).toBe('true');
        expect(getAttr(btn, 'data-locked')).toBe('true');
        expect(getAttr(btn, 'title')).toBe('前のステージをクリアしよう');
      } else {
        expect(getAttr(btn, 'disabled')).toBeUndefined();
        expect(getAttr(btn, 'aria-disabled')).toBeUndefined();
        expect(getAttr(btn, 'data-locked')).toBe('false');
      }
    }
    const mapText = collectText(mapHosts[0]);
    expect(mapText.includes('5 / 30')).toBe(true);
    expect(mapText.includes('ちょうせん！')).toBe(true);

    // Verify <onpu-victory-curtain> rendered 3 earned stars, XP/combo/accuracy/diagnostics, Pipon, and 4 CTA buttons
    const victoryHosts = findElements(doc, 'onpu-victory-curtain');
    const victoryText = collectText(victoryHosts[0]);
    expect(victoryText.includes('+44 XP')).toBe(true);
    expect(victoryText.includes('96%')).toBe(true);
    expect(victoryText.includes('8 COMBO')).toBe(true);
    expect(victoryText.includes('±18 ms')).toBe(true);
    expect(victoryText.includes('-3.2 ¢')).toBe(true);
    expect(victoryText.includes('じこベスト更新！')).toBe(true);
    expect(victoryText.includes('スロー魔法リプレイ (75%)')).toBe(true);
    expect(findElements(victoryHosts[0], 'onpu-mascot-coach').length).toBe(1);
    const victoryButtons = findElements(victoryHosts[0], 'button');
    expect(victoryButtons.length).toBe(4);
    expect(victoryButtons.map((btn) => getAttr(btn, 'data-testid'))).toEqual([
      'victory-next-button',
      'micro-repair-button',
      'victory-replay-button',
      'pin-keepsake-button',
    ]);
  });

  it('enforces stage locking, tip dismissal, and playhead/metronome settings in store', async () => {
    const { createPracticeStore } = await import('../src/store.ts');
    const pack = createFixturePack();

    const store = createPracticeStore(pack, {
      initialShowPlayhead: true,
      initialMetronomeEnabled: true,
      initialDismissedTipIds: ['welcome-tip'],
    });

    // Settings signals default/initial behavior
    expect(store.showPlayhead.get()).toBe(true);
    expect(store.metronomeEnabled.get()).toBe(true);
    store.showPlayhead.set(false);
    store.metronomeEnabled.set(false);
    expect(store.showPlayhead.get()).toBe(false);
    expect(store.metronomeEnabled.get()).toBe(false);

    // Dismissed tips lifecycle
    expect(store.isTipDismissed('welcome-tip')).toBe(true);
    expect(store.isTipDismissed('stage-1-tip')).toBe(false);
    store.dismissTip('stage-1-tip');
    store.dismissTip('stage-1-tip'); // idempotent
    expect(store.isTipDismissed('stage-1-tip')).toBe(true);
    expect(store.dismissedTipIds.length).toBe(2);
    store.restoreAllTips();
    expect(store.dismissedTipIds.length).toBe(0);
    expect(store.isTipDismissed('welcome-tip')).toBe(false);

    // Stage lock enforcement
    expect(store.isStageUnlocked('prism-march', 1)).toBe(true);
    expect(store.isStageUnlocked('prism-march', 2)).toBe(false);
    expect(store.selectedStage.get()).toBe(1);

    // Attempting to select a locked stage is ignored
    store.selectStage(3);
    expect(store.selectedStage.get()).toBe(1);

    // selectSong clamps requested locked stage to unlockedStage
    store.selectSong('prism-march', 4);
    expect(store.selectedStage.get()).toBe(1);

    // Completing stage 1 unlocks stage 2, allowing selection
    store.markStageCompleted('prism-march', 1, 'rhythm-reading');
    expect(store.isStageUnlocked('prism-march', 2)).toBe(true);
    expect(store.isStageUnlocked('prism-march', 3)).toBe(false);
    store.selectStage(2);
    expect(store.selectedStage.get()).toBe(2);
    store.selectStage(3);
    expect(store.selectedStage.get()).toBe(2);
  });

  it('renders dismiss button on <onpu-mascot-coach dismissable> in ja/en and omits it by default', async () => {
    const { html } = await import('lit');
    const { renderToString } = await import('@en-reve/ssr');
    await import('../src/define.ts');

    const rendered = await renderToString(html`
      <div>
        <onpu-mascot-coach
          id="coach-default"
          locale="ja"
          message="ふつうのヒント"
        ></onpu-mascot-coach>
        <onpu-mascot-coach
          id="coach-dismiss-ja"
          locale="ja"
          ?dismissable=${true}
          tip-id="tip-ja-1"
          message="とじられるヒント"
        ></onpu-mascot-coach>
        <onpu-mascot-coach
          id="coach-dismiss-en"
          locale="en"
          ?dismissable=${true}
          tip-id="tip-en-1"
          message="Dismissable tip"
        ></onpu-mascot-coach>
      </div>
    `);

    const doc = parseFragment(rendered) as unknown as AstNode;
    const coaches = findElements(doc, 'onpu-mascot-coach');
    expect(coaches).toHaveLength(3);

    expect(findElements(coaches[0], 'button')).toHaveLength(0);

    const jaButtons = findElements(coaches[1], 'button');
    expect(jaButtons).toHaveLength(1);
    expect(getAttr(jaButtons[0], 'class')).toBe('dismiss-btn');
    expect(getAttr(jaButtons[0], 'aria-label')).toBe('ヒントをとじる');

    const enButtons = findElements(coaches[2], 'button');
    expect(enButtons).toHaveLength(1);
    expect(getAttr(enButtons[0], 'aria-label')).toBe('Dismiss tip');
  });

  it('computes exact piecewise-linear playhead across uneven spacing, multiple systems, and repeat jumps', async () => {
    const { computePlayheadPosition } = await import('../src/components/onpu-score-stage.ts');
    type ProjectedSystemOverlay =
      import('../src/components/onpu-score-stage.ts').ProjectedSystemOverlay;
    type ScoreTimelineEvent = import('@sakiko/pedagogy').ScoreTimelineEvent;

    const systems: readonly ProjectedSystemOverlay[] = [
      {
        systemIndex: 0,
        top: 0,
        left: 0,
        width: 400,
        height: 100,
        viewBoxX: 0,
        viewBoxY: 0,
        viewBoxWidth: 400,
        viewBoxHeight: 100,
        staffTop: 20,
        staffBottom: 60,
        measures: [
          {
            sourceId: 'm0',
            system: 0,
            staffId: 's0',
            measureIndex: 0,
            topLine: 20,
            bottomLine: 60,
            noteStartX: 60,
            noteEndX: 260,
            x: 40,
            y: 20,
            width: 220,
            height: 40,
          },
          {
            sourceId: 'm1',
            system: 0,
            staffId: 's0',
            measureIndex: 1,
            topLine: 20,
            bottomLine: 60,
            noteStartX: 280,
            noteEndX: 380,
            x: 260,
            y: 20,
            width: 120,
            height: 40,
          },
        ],
        pins: [
          // Measure 0: uneven spacing (half note at 60, quarter at 160, quarter at 210, bar end 260)
          {
            index: 0,
            sourceId: 'e0',
            measureIndex: 0,
            eventIndexInMeasure: 0,
            x: 60,
            y: 40,
            staffTop: 20,
            staffBottom: 60,
          },
          {
            index: 1,
            sourceId: 'e1',
            measureIndex: 0,
            eventIndexInMeasure: 1,
            x: 160,
            y: 40,
            staffTop: 20,
            staffBottom: 60,
          },
          {
            index: 2,
            sourceId: 'e2',
            measureIndex: 0,
            eventIndexInMeasure: 2,
            x: 210,
            y: 40,
            staffTop: 20,
            staffBottom: 60,
          },
          // Measure 1: whole note at 280, bar end 380
          {
            index: 3,
            sourceId: 'e3',
            measureIndex: 1,
            eventIndexInMeasure: 0,
            x: 280,
            y: 40,
            staffTop: 20,
            staffBottom: 60,
          },
        ],
      },
      {
        systemIndex: 1,
        top: 120,
        left: 0,
        width: 400,
        height: 100,
        viewBoxX: 0,
        viewBoxY: 0,
        viewBoxWidth: 400,
        viewBoxHeight: 100,
        staffTop: 20,
        staffBottom: 60,
        measures: [
          {
            sourceId: 'm2',
            system: 1,
            staffId: 's0',
            measureIndex: 2,
            topLine: 20,
            bottomLine: 60,
            noteStartX: 50,
            noteEndX: 350,
            x: 40,
            y: 20,
            width: 310,
            height: 40,
          },
        ],
        pins: [
          {
            index: 4,
            sourceId: 'e4',
            measureIndex: 2,
            eventIndexInMeasure: 0,
            x: 50,
            y: 40,
            staffTop: 20,
            staffBottom: 60,
          },
        ],
      },
    ];

    const makeEv = (
      id: string,
      measureIndex: number,
      expandedMeasureIndex: number,
      eventIndexInMeasure: number,
      printedEventIndex: number,
      beatInMeasure: number,
      onsetBeats: number,
      durationBeats: number,
    ): ScoreTimelineEvent => ({
      id,
      measureIndex,
      expandedMeasureIndex,
      eventIndexInMeasure,
      printedEventIndex,
      beatInMeasure,
      onsetBeats,
      durationBeats,
      onsetMs: onsetBeats * 500,
      durationMs: durationBeats * 500,
      kind: 'note',
      tie: 'none',
      isTiedContinuation: false,
      dotted: false,
      isSilentMetronomeBar: false,
    });

    // Expanded timeline: m0 (beats 0..4), m1 (beats 4..8), m2 on system 1 (beats 8..12),
    // then D.C. repeat jump back to m0 on system 0 (beats 12..16)
    const timeline: readonly ScoreTimelineEvent[] = [
      makeEv('t0', 0, 0, 0, 0, 0, 0, 2),
      makeEv('t1', 0, 0, 1, 1, 2, 2, 1),
      makeEv('t2', 0, 0, 2, 2, 3, 3, 1),
      makeEv('t3', 1, 1, 0, 3, 0, 4, 4),
      makeEv('t4', 2, 2, 0, 4, 0, 8, 4),
      makeEv('t5', 0, 3, 0, 0, 0, 12, 2),
      makeEv('t6', 0, 3, 1, 1, 2, 14, 1),
      makeEv('t7', 0, 3, 2, 2, 3, 15, 1),
    ];

    // Hidden when showPlayhead is false or playheadBeat < 0
    expect(computePlayheadPosition(systems, timeline, 1, 16, false)).toBeNull();
    expect(computePlayheadPosition(systems, timeline, -1, 16, true)).toBeNull();

    // Midpoint of half note (beat 1 of 0..2): halfway between x=60 and x=160 -> 110 on system 0
    expect(computePlayheadPosition(systems, timeline, 1, 16, true)).toEqual({
      systemIndex: 0,
      x: 110,
    });

    // Midpoint of last quarter note in m0 (beat 3.5 of 3..4): halfway between x=210 and noteEndX=260 -> 235
    expect(computePlayheadPosition(systems, timeline, 3.5, 16, true)).toEqual({
      systemIndex: 0,
      x: 235,
    });

    // Multi-system: beat 10 (midpoint of m2 on system 1): halfway between x=50 and noteEndX=350 -> 200 on system 1
    expect(computePlayheadPosition(systems, timeline, 10, 16, true)).toEqual({
      systemIndex: 1,
      x: 200,
    });

    // Repeat / D.C. jump back to printed measure 0 on system 0 at beat 14.5 (second note of m0)
    expect(computePlayheadPosition(systems, timeline, 14.5, 16, true)).toEqual({
      systemIndex: 0,
      x: 185,
    });

    // Fallback when timeline is empty still resolves cleanly across systems
    const fallbackPos = computePlayheadPosition(systems, [], 8, 12, true);
    expect(fallbackPos).not.toBeNull();
    expect(fallbackPos?.systemIndex).toBe(1);
  });

  it('supports floating mascot coach, compact score stage, and concise quest map banner labels', async () => {
    const { html } = await import('lit');
    const { renderToString } = await import('@en-reve/ssr');
    await import('../src/define.ts');
    const pack = createFixturePack();

    const rendered = await renderToString(html`
      <div>
        <onpu-mascot-coach
          floating
          dismissable
          tip-id="float-tip"
          locale="ja"
          message="フローティングヒント"
        ></onpu-mascot-coach>
        <onpu-score-stage
          compact
          locale="en"
          notation="rhythm"
          title="Compact Preview"
        ></onpu-score-stage>
        <onpu-quest-map
          locale="ja"
          selected-song-id="prism-march"
          selected-stage="1"
          active-route="through-line"
          .songs=${pack.throughLines}
          .unlockedStages=${{ 'prism-march': 1 }}
        ></onpu-quest-map>
        <onpu-quest-map
          locale="en"
          selected-song-id="prism-march"
          selected-stage="1"
          active-route="rhythm-only"
          .songs=${pack.throughLines}
          .unlockedStages=${{ 'prism-march': 1 }}
        ></onpu-quest-map>
      </div>
    `);

    const doc = parseFragment(rendered) as unknown as AstNode;
    const coaches = findElements(doc, 'onpu-mascot-coach');
    expect(coaches).toHaveLength(1);
    expect(getAttr(coaches[0], 'floating')).toBeDefined();
    expect(findElements(coaches[0], 'button')).toHaveLength(1);

    const stages = findElements(doc, 'onpu-score-stage');
    expect(stages).toHaveLength(1);
    expect(getAttr(stages[0], 'compact')).toBeDefined();

    const maps = findElements(doc, 'onpu-quest-map');
    expect(maps).toHaveLength(2);
    const jaMapText = collectText(maps[0]);
    expect(jaMapText.includes('ワールド 1 · 入門')).toBe(true);
    expect(jaMapText.includes('ストーリー攻略ルート')).toBe(false);

    const enMapText = collectText(maps[1]);
    expect(enMapText.includes('World 1 · Beginner')).toBe(true);
    expect(enMapText.includes('Rhythm Only')).toBe(true);
  });
});
