import { describe, expect, it } from 'vitest';
import type { ContentPack, ThroughLineStageSpec } from '../src/types';
import { validateContentPack } from '../src/validate-pack';

function makeValidStage(stage: 1 | 2 | 3 | 4 | 5): ThroughLineStageSpec {
  return {
    stage,
    name: { ja: `ステージ${stage}`, en: `Stage ${stage}` },
    storyBeat: { ja: '光が集まるよ', en: 'The prism light gathers!' },
    rhythmExercise: {
      id: `song1-s${stage}-rhythm`,
      title: { ja: '手拍子', en: 'Clap' },
      pillar: 'rhythm-reading',
      runner: 'mic-clap',
      modalities: ['clap-read', 'silent-valve'],
      stage,
      meter: { beats: 4, beatType: 4 },
      tempoBpm: 100,
      writtenKey: 'C',
      transposeSemitones: 0,
      staffNotation: 'rhythm',
      scoreHtml:
        '<music-staff notation="rhythm" time="4/4"><music-measure><music-rhythm duration="quarter"></music-rhythm><music-rhythm duration="quarter"></music-rhythm><music-rhythm duration="half"></music-rhythm></music-measure></music-staff>',
      skillAtomIds: ['rhythm:quarter-pulse'],
      coachTip: { ja: 'タン・タン・ターー！', en: 'Clap steady!' },
    },
    trumpetExercise: {
      id: `song1-s${stage}-trumpet`,
      title: { ja: 'トランペット', en: 'Trumpet' },
      pillar: 'trumpet-pitch',
      runner: 'trumpet-play',
      modalities: ['trumpet-mic', 'silent-valve'],
      stage,
      meter: { beats: 4, beatType: 4 },
      tempoBpm: 100,
      writtenKey: 'C',
      transposeSemitones: -2,
      staffNotation: 'treble',
      scoreHtml:
        '<music-staff instrument="trumpet" clef="treble" key="C" time="4/4"><music-measure><music-note pitch="C4" duration="half"></music-note><music-note pitch="G4" duration="half"></music-note></music-measure></music-staff>',
      skillAtomIds: ['pitch:c4-open'],
      coachTip: { ja: '開放0でまっすぐ吹こう！', en: 'Play open C4 and G4 cleanly!' },
    },
    targetAtoms: ['rhythm:quarter-pulse', 'pitch:c4-open'],
  };
}

function makeValidPack(): ContentPack {
  return {
    id: 'test-prism',
    version: '1.0.0',
    name: { ja: 'プリズム', en: 'Prism' },
    description: { ja: 'テストパック', en: 'Test pack' },
    theme: {
      name: 'Prism',
      stagePaper: '#FFFDF8',
      primary: '#E84A7F',
      secondary: '#22A8D8',
      accent: '#E6A817',
      ink: '#1F1B24',
      mutedInk: '#645C6E',
      surface: '#FFFFFF',
      border: '#E9DFEE',
    },
    throughLines: [
      {
        id: 'track-1',
        trackNumber: 1,
        title: { ja: 'マーチ', en: 'March' },
        subtitle: { ja: '元気な行進曲', en: 'Upbeat march' },
        motifColor: '#E84A7F',
        meter: { beats: 4, beatType: 4 },
        tempoBpm: 100,
        writtenKey: 'C',
        concertKey: 'Bb',
        transposeSemitones: -2,
        backingTrack: {
          style: 'prism-march',
          concertKey: 'Bb',
          tempoBpm: 100,
          meter: { beats: 4, beatType: 4 },
          chords: [],
        },
        stages: [
          makeValidStage(1),
          makeValidStage(2),
          makeValidStage(3),
          makeValidStage(4),
          makeValidStage(5),
        ],
      },
    ],
    rhythmEtudes: [],
  };
}

describe('ContentPack runtime validator', () => {
  it('accepts a valid 5-stage pack with exact measure durations and valid atoms', () => {
    const result = validateContentPack(makeValidPack());
    expect(result.valid).toBe(true);
    expect(result.issues).toHaveLength(0);
  });

  it('rejects mismatched measure beats, out-of-range stage pitch, and unknown atoms', () => {
    const pack = makeValidPack();
    const badStage1: ThroughLineStageSpec = {
      ...pack.throughLines[0].stages[0],
      trumpetExercise: {
        ...pack.throughLines[0].stages[0].trumpetExercise,
        scoreHtml:
          '<music-staff instrument="trumpet" clef="treble" key="C" time="4/4"><music-measure><music-note pitch="E5" duration="quarter"></music-note></music-measure></music-staff>',
        skillAtomIds: ['nonexistent:atom'],
      },
    };
    const invalidPack: ContentPack = {
      ...pack,
      throughLines: [
        {
          ...pack.throughLines[0],
          stages: [
            badStage1,
            pack.throughLines[0].stages[1],
            pack.throughLines[0].stages[2],
            pack.throughLines[0].stages[3],
            pack.throughLines[0].stages[4],
          ],
        },
      ],
    };

    const result = validateContentPack(invalidPack);
    expect(result.valid).toBe(false);
    expect(result.issues.length).toBeGreaterThanOrEqual(3);
  });
});
