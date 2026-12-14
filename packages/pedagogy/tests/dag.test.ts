import { describe, expect, it } from 'vitest';
import { buildPracticeQueue, CORE_SKILL_ATOMS, SkillDag } from '../src/dag';
import type { ContentPack, FsrsCardState } from '../src/types';

function makeMasteredCard(atomId: string): FsrsCardState {
  return {
    atomId,
    state: 'review',
    stability: 5,
    difficulty: 4,
    elapsedDays: 1,
    scheduledDays: 5,
    reps: 2,
    lapses: 0,
    lastReviewAt: '2026-12-01T09:00:00.000Z',
    dueAt: '2026-12-06T09:00:00.000Z',
  };
}

describe('dual-pillar SkillAtom DAG & Through-Line / Rhythm-Only filters', () => {
  const dag = new SkillDag(CORE_SKILL_ATOMS);
  const nowIso = '2026-12-10T09:00:00.000Z';

  it('maintains an acyclic DAG with >=50% rhythm-reading literacy atoms', () => {
    const all = dag.getAllAtoms();
    const rhythmCount = all.filter((a) => a.pillar === 'rhythm-reading').length;
    expect(rhythmCount / all.length).toBeGreaterThanOrEqual(0.5);
  });

  it('gates trumpet atoms behind rhythm-reading prerequisites', () => {
    const emptyMastered = new Set<string>();
    expect(dag.isUnlocked('rhythm:quarter-pulse', emptyMastered)).toBe(true);
    expect(dag.isUnlocked('pitch:c4-open', emptyMastered)).toBe(false);

    const afterPulse = new Set<string>(['rhythm:quarter-pulse']);
    expect(dag.isUnlocked('pitch:c4-open', afterPulse)).toBe(true);
  });

  it('guarantees >=50% rhythm-reading items in mixed practice queues', () => {
    const cards = new Map<string, FsrsCardState>([
      ['rhythm:quarter-pulse', makeMasteredCard('rhythm:quarter-pulse')],
      ['rhythm:half-whole-sustain', makeMasteredCard('rhythm:half-whole-sustain')],
      ['rhythm:quarter-rest', makeMasteredCard('rhythm:quarter-rest')],
      ['rhythm:beamed-eighths', makeMasteredCard('rhythm:beamed-eighths')],
      ['staff:treble-c4-g4', makeMasteredCard('staff:treble-c4-g4')],
      ['pitch:c4-open', makeMasteredCard('pitch:c4-open')],
      ['pitch:g4-open', makeMasteredCard('pitch:g4-open')],
      ['pitch:d4-1-3', makeMasteredCard('pitch:d4-1-3')],
    ]);

    const queue = buildPracticeQueue(dag, cards, {
      scopeMode: 'all-unlocked',
      modality: 'trumpet-mic',
      nowIso,
      limit: 8,
    });

    expect(queue.length).toBe(8);
    const rhythmItems = queue.filter((q) => q.atom.pillar === 'rhythm-reading');
    expect(rhythmItems.length).toBeGreaterThanOrEqual(4);
  });

  it('restricts queue exclusively to rhythm-reading atoms in rhythm-only mode', () => {
    const cards = new Map<string, FsrsCardState>([
      ['rhythm:quarter-pulse', makeMasteredCard('rhythm:quarter-pulse')],
      ['pitch:c4-open', makeMasteredCard('pitch:c4-open')],
    ]);

    const queue = buildPracticeQueue(dag, cards, {
      scopeMode: 'rhythm-only',
      modality: 'clap-read',
      nowIso,
      limit: 6,
    });

    expect(queue.length).toBeGreaterThan(0);
    expect(queue.every((item) => item.atom.pillar === 'rhythm-reading')).toBe(true);
  });

  it('scopes queue strictly to a selected Through-Line song and its prerequisites', () => {
    const dummyExercise = (id: string, atoms: string[]) => ({
      id,
      title: { ja: 'テスト', en: 'Test' },
      pillar: 'rhythm-reading' as const,
      runner: 'mic-clap' as const,
      modalities: ['clap-read' as const, 'trumpet-mic' as const],
      stage: 1 as const,
      meter: { beats: 3, beatType: 4 as const },
      tempoBpm: 100,
      writtenKey: 'C',
      transposeSemitones: 0,
      staffNotation: 'rhythm' as const,
      scoreHtml:
        '<music-staff notation="rhythm" time="3/4"><music-measure><music-rhythm duration="half"></music-rhythm><music-rhythm duration="quarter"></music-rhythm></music-measure></music-staff>',
      skillAtomIds: atoms,
      coachTip: { ja: 'がんばろう', en: 'Go!' },
    });

    const stage = (n: 1 | 2 | 3 | 4 | 5) => ({
      stage: n,
      name: { ja: `S${n}`, en: `S${n}` },
      storyBeat: { ja: '物語', en: 'Story' },
      rhythmExercise: dummyExercise(`r-${n}`, ['rhythm:meter-3-4-waltz']),
      trumpetExercise: dummyExercise(`t-${n}`, ['pitch:c4-open']),
      targetAtoms: ['rhythm:meter-3-4-waltz'],
    });

    const mockPack: ContentPack = {
      id: 'test-pack',
      version: '1.0.0',
      name: { ja: 'テスト', en: 'Test' },
      description: { ja: '説明', en: 'Desc' },
      theme: {
        name: 'Test',
        stagePaper: '#fff',
        primary: '#f06',
        secondary: '#0af',
        accent: '#fc0',
        ink: '#111',
        mutedInk: '#666',
        surface: '#fafafa',
        border: '#ddd',
      },
      throughLines: [
        {
          id: 'waltz-song',
          trackNumber: 1,
          title: { ja: 'ワルツ', en: 'Waltz' },
          subtitle: { ja: '3拍子', en: '3/4' },
          motifColor: '#0af',
          meter: { beats: 3, beatType: 4 },
          tempoBpm: 100,
          writtenKey: 'C',
          concertKey: 'Bb',
          transposeSemitones: -2,
          backingTrack: {
            style: 'ribbon-waltz',
            concertKey: 'Bb',
            tempoBpm: 100,
            meter: { beats: 3, beatType: 4 },
            chords: [],
          },
          stages: [stage(1), stage(2), stage(3), stage(4), stage(5)],
        },
      ],
      rhythmEtudes: [],
    };

    const cards = new Map<string, FsrsCardState>([
      ['rhythm:quarter-pulse', makeMasteredCard('rhythm:quarter-pulse')],
      ['rhythm:half-whole-sustain', makeMasteredCard('rhythm:half-whole-sustain')],
    ]);

    const queue = buildPracticeQueue(dag, cards, {
      scopeMode: 'through-line',
      throughLineId: 'waltz-song',
      pack: mockPack,
      modality: 'trumpet-mic',
      nowIso,
      limit: 10,
    });

    const allowed = dag.getAncestorClosure(['rhythm:meter-3-4-waltz', 'pitch:c4-open']);
    expect(queue.length).toBeGreaterThan(0);
    expect(queue.every((q) => allowed.has(q.atom.id))).toBe(true);
    expect(queue.some((q) => q.atom.id === 'rhythm:dotted-quarter-eighth')).toBe(false);
  });
});
