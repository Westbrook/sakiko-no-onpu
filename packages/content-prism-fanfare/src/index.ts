import type { ContentPack, ExerciseSpec, ThroughLineSong } from '@sakiko/pedagogy';
import { PACK_COPY } from './copy.js';
import { PRISM_RHYTHM_ETUDES } from './etudes.js';
import { DUET_COURAGE_FANFARE } from './songs/duet-courage-fanfare.js';
import { SPARKLING_PRISM_MARCH } from './songs/sparkling-prism-march.js';
import { STARLIGHT_RIBBON_WALTZ } from './songs/starlight-ribbon-waltz.js';
import { PRISM_THEME_PALETTE } from './theme.js';

export { MUSIC_RUBY, PACK_COPY, plainText, rubyText, STAGE_NAMES } from './copy.js';
export { PRISM_RHYTHM_ETUDES } from './etudes.js';
export { DUET_COURAGE_FANFARE } from './songs/duet-courage-fanfare.js';
export { SPARKLING_PRISM_MARCH } from './songs/sparkling-prism-march.js';
export { STARLIGHT_RIBBON_WALTZ } from './songs/starlight-ribbon-waltz.js';
export { PRISM_THEME_PALETTE, TRACK_MOTIF_COLORS } from './theme.js';

export const PRISM_THROUGH_LINES: readonly ThroughLineSong[] = [
  SPARKLING_PRISM_MARCH,
  DUET_COURAGE_FANFARE,
  STARLIGHT_RIBBON_WALTZ,
];

/**
 * First flagship ContentPack for sakiko-no-onpu: "Prism Fanfare"
 * 100% original Pretty Cure-inspired coursework written naturally for B-flat trumpet
 * (written key="C", sounding Concert Bb Major) with co-equal horn-free Rhythm & Reading
 * exercises at every stage plus 6 standalone Rhythm Clapping & Score-Reading Etudes.
 */
export const PRISM_FANFARE_PACK: ContentPack = {
  id: 'prism-fanfare',
  version: '1.0.0',
  name: PACK_COPY.name,
  description: PACK_COPY.description,
  theme: PRISM_THEME_PALETTE,
  throughLines: PRISM_THROUGH_LINES,
  rhythmEtudes: PRISM_RHYTHM_ETUDES,
};

/** Flattens every ExerciseSpec across all through-line stages and standalone rhythm etudes. */
export function getAllPackExercises(
  pack: ContentPack = PRISM_FANFARE_PACK,
): readonly ExerciseSpec[] {
  const exercises: ExerciseSpec[] = [];
  for (const song of pack.throughLines) {
    for (const stage of song.stages) {
      exercises.push(stage.rhythmExercise, stage.trumpetExercise);
    }
  }
  for (const etude of pack.rhythmEtudes) {
    exercises.push(etude.exercise);
  }
  return exercises;
}
