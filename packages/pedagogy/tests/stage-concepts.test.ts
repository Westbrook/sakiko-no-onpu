import { PRISM_FANFARE_PACK } from '@sakiko/content-prism-fanfare';
import { describe, expect, it } from 'vitest';
import { createSkillDagForPack } from '../src/dag';
import { formatStageConcept, resolveStageConcepts } from '../src/stage-concepts';

const dag = createSkillDagForPack(PRISM_FANFARE_PACK);

describe('resolveStageConcepts', () => {
  it('introduces brand-new concepts on the very first stage of the journey', () => {
    const summary = resolveStageConcepts(PRISM_FANFARE_PACK, dag, 'sparkling-prism-march', 1);
    expect(summary).not.toBeNull();
    expect(summary?.worldNumber).toBe(1);
    expect(summary?.stage).toBe(1);
    expect(summary?.newAtoms.length).toBeGreaterThan(0);
    expect(summary?.reviewAtoms).toEqual([]);
  });

  it('never lists a concept as new twice across the curriculum', () => {
    const introduced = new Set<string>();
    for (const song of PRISM_FANFARE_PACK.throughLines) {
      for (const spec of song.stages) {
        const summary = resolveStageConcepts(PRISM_FANFARE_PACK, dag, song.id, spec.stage);
        expect(summary).not.toBeNull();
        for (const atom of summary?.newAtoms ?? []) {
          expect(introduced.has(atom.id)).toBe(false);
          introduced.add(atom.id);
        }
        for (const atom of summary?.reviewAtoms ?? []) {
          expect(introduced.has(atom.id)).toBe(true);
        }
      }
    }
    expect(introduced.size).toBeGreaterThan(0);
  });

  it('returns null for unknown worlds', () => {
    expect(resolveStageConcepts(PRISM_FANFARE_PACK, dag, 'no-such-world', 1)).toBeNull();
  });
});

describe('formatStageConcept', () => {
  const atom = dag.getAtom('pitch:c4-open');

  it('keeps valve details and the description for trumpet with fingerings on', () => {
    expect(atom).toBeDefined();
    if (!atom) return;
    const item = formatStageConcept(atom, { instrument: 'trumpet', showFingerings: true });
    expect(item.name).toEqual(atom.name);
    expect(item.description).toEqual(atom.description);
  });

  it('drops fingering parentheticals and descriptions for harp', () => {
    expect(atom).toBeDefined();
    if (!atom) return;
    const item = formatStageConcept(atom, { instrument: 'harp', showFingerings: true });
    expect(item.name.en).toBe('Written C4');
    expect(item.name.ja).toBe('記譜 ド');
    expect(item.name.jaRuby).toEqual([{ text: '記譜', rt: 'きふ' }, { text: ' ド' }]);
    expect(item.description).toBeUndefined();
  });

  it('leaves rhythm concepts untouched for every instrument', () => {
    const rhythm = dag.getAtom('rhythm:quarter-pulse');
    expect(rhythm).toBeDefined();
    if (!rhythm) return;
    const item = formatStageConcept(rhythm, { instrument: 'voice', showFingerings: false });
    expect(item.name).toEqual(rhythm.name);
    expect(item.description).toEqual(rhythm.description);
  });
});
