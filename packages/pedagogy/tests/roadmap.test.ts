import { describe, expect, it } from 'vitest';
import {
  buildScoreTimeline,
  durationToQuarterBeats,
  expandScoreRoadmap,
  parseScoreHtml,
} from '../src/roadmap';

describe('score HTML parser & roadmap expander', () => {
  it('computes rational durations for dotted notes and tuplets', () => {
    expect(durationToQuarterBeats('quarter', 0)).toBe(1);
    expect(durationToQuarterBeats('quarter', 1)).toBe(1.5);
    expect(durationToQuarterBeats('eighth', 0, { actual: 3, normal: 2 })).toBeCloseTo(1 / 3, 5);
  });

  it('expands repeat barlines with 1st and 2nd volta endings', () => {
    const order = expandScoreRoadmap([
      { index: 0, repeatStart: true },
      { index: 1 },
      { index: 2, ending: 1, repeatEnd: true },
      { index: 3, ending: 2 },
    ]);
    expect(order).toEqual([0, 1, 2, 0, 1, 3]);
  });

  it('expands D.S. al Coda and D.S. al Fine navigation accurately', () => {
    const dsCoda = expandScoreRoadmap([
      { index: 0 }, // intro
      { index: 1, navMarker: 'segno' },
      { index: 2, navMarker: 'to-coda' },
      { index: 3, navJump: 'ds-al-coda' },
      { index: 4, navMarker: 'coda' },
    ]);
    expect(dsCoda).toEqual([0, 1, 2, 3, 1, 2, 4]);

    const dsFine = expandScoreRoadmap([
      { index: 0 },
      { index: 1, navMarker: 'segno' },
      { index: 2, navMarker: 'fine' },
      { index: 3, navJump: 'ds-al-fine' },
    ]);
    expect(dsFine).toEqual([0, 1, 2, 3, 1, 2]);
  });

  it('parses rhythm & pitched treble staves into exact millisecond timelines with silent bars', () => {
    const scoreHtml = `
      <music-staff instrument="trumpet" clef="treble" key="C" time="4/4" tempo="120">
        <music-measure>
          <music-dynamics value="p"></music-dynamics>
          <music-note pitch="C4" duration="quarter"></music-note>
          <music-note pitch="D4" duration="quarter" tie="start"></music-note>
          <music-note pitch="D4" duration="quarter" tie="end"></music-note>
          <music-rest duration="quarter"></music-rest>
        </music-measure>
        <music-measure>
          <music-dynamics value="f"></music-dynamics>
          <music-tuplet actual="3" normal="2">
            <music-note pitch="G4" duration="eighth"></music-note>
            <music-note pitch="G4" duration="eighth"></music-note>
            <music-note pitch="G4" duration="eighth"></music-note>
          </music-tuplet>
          <music-note pitch="C5" duration="half" dots="1"></music-note>
        </music-measure>
      </music-staff>
    `;

    const parsed = parseScoreHtml(scoreHtml);
    expect(parsed.measures.length).toBe(2);
    expect(parsed.measures[0].totalBeats).toBe(4);
    expect(parsed.measures[1].totalBeats).toBeCloseTo(4, 5);

    const timeline = buildScoreTimeline(scoreHtml, {
      tempoBpm: 120,
      disappearingMetronome: { audibleBars: 1, silentBars: 1 },
    });

    expect(timeline[0].onsetMs).toBe(0);
    expect(timeline[0].writtenMidi).toBe(60);
    expect(timeline[0].concertMidi).toBe(58);
    expect(timeline[0].dynamic).toBe('p');
    expect(timeline[0].isSilentMetronomeBar).toBe(false);

    expect(timeline[2].isTiedContinuation).toBe(true);
    expect(timeline[3].kind).toBe('rest');

    // Measure 2 (index 1) starts at 2000ms @ 120 BPM and is a silent metronome bar
    expect(timeline[4].onsetMs).toBe(2000);
    expect(timeline[4].isSilentMetronomeBar).toBe(true);
    expect(timeline[4].dynamic).toBe('f');
  });
});
