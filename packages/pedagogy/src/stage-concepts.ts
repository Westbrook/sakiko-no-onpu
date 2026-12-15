import type { SkillDag } from './dag';
import type {
  ContentPack,
  InstrumentId,
  RubySegment,
  RubyText,
  SkillAtom,
  ThroughLineStage,
  ThroughLineStageSpec,
} from './types';

/**
 * What a learner needs to know before starting a stage: the concepts that are
 * brand-new at this point in the curriculum, plus the familiar ones it builds on.
 */
export interface StageConceptSummary {
  readonly songId: string;
  readonly worldNumber: number;
  readonly worldTitle: RubyText;
  readonly stage: ThroughLineStage;
  readonly stageName: RubyText;
  readonly storyBeat: RubyText;
  /** Skill atoms appearing for the first time in the curriculum at this stage. */
  readonly newAtoms: readonly SkillAtom[];
  /** Skill atoms this stage practices that were already introduced earlier. */
  readonly reviewAtoms: readonly SkillAtom[];
}

/** Ordered, de-duplicated atom ids practiced by a stage (targets first, then exercise atoms). */
export function collectStageAtomIds(spec: ThroughLineStageSpec): readonly string[] {
  const ordered = new Set<string>();
  for (const id of spec.targetAtoms) ordered.add(id);
  for (const id of spec.rhythmExercise.skillAtomIds) ordered.add(id);
  for (const id of spec.trumpetExercise.skillAtomIds) ordered.add(id);
  return [...ordered];
}

/**
 * Resolve the concepts a stage introduces, walking every world/stage in
 * curriculum order so "new" means "first time anywhere in the journey".
 * Returns `null` for unknown worlds or stages.
 */
export function resolveStageConcepts(
  pack: ContentPack,
  dag: SkillDag,
  songId: string,
  stage: ThroughLineStage,
): StageConceptSummary | null {
  const seen = new Set<string>();

  for (const song of pack.throughLines) {
    for (const spec of song.stages) {
      const atomIds = collectStageAtomIds(spec);
      if (song.id === songId && spec.stage === stage) {
        const newAtoms: SkillAtom[] = [];
        const reviewAtoms: SkillAtom[] = [];
        for (const id of atomIds) {
          const atom = dag.getAtom(id);
          if (!atom) continue;
          if (seen.has(id)) {
            reviewAtoms.push(atom);
          } else {
            newAtoms.push(atom);
          }
        }
        return {
          songId: song.id,
          worldNumber: song.trackNumber,
          worldTitle: song.title,
          stage: spec.stage,
          stageName: spec.name,
          storyBeat: spec.storyBeat,
          newAtoms,
          reviewAtoms,
        };
      }
      for (const id of atomIds) seen.add(id);
    }
  }

  return null;
}

/** A display-ready concept card for the stage intro modal. */
export interface StageConceptItem {
  readonly id: string;
  readonly pillar: SkillAtom['pillar'];
  readonly name: RubyText;
  /** Omitted when the only available description is trumpet-fingering specific. */
  readonly description?: RubyText;
}

export interface StageConceptDisplayOptions {
  readonly instrument: InstrumentId;
  readonly showFingerings: boolean;
}

function stripParentheticalText(text: string): string {
  let depth = 0;
  let out = '';
  for (const ch of text) {
    if (ch === '(' || ch === '（') {
      depth += 1;
      continue;
    }
    if (ch === ')' || ch === '）') {
      depth = Math.max(0, depth - 1);
      continue;
    }
    if (depth === 0) out += ch;
  }
  return out.replace(/\s+/g, ' ').trim();
}

function stripParentheticalRuby(text: RubyText): RubyText {
  const ja = stripParentheticalText(text.ja);
  const en = stripParentheticalText(text.en);
  if (!text.jaRuby) return { ja, en };
  let depth = 0;
  const segments: RubySegment[] = [];
  for (const seg of text.jaRuby) {
    let kept = '';
    for (const ch of seg.text) {
      if (ch === '(' || ch === '（') {
        depth += 1;
        continue;
      }
      if (ch === ')' || ch === '）') {
        depth = Math.max(0, depth - 1);
        continue;
      }
      if (depth === 0) kept += ch;
    }
    if (kept.length === 0) continue;
    segments.push(seg.rt && kept === seg.text ? { text: kept, rt: seg.rt } : { text: kept });
  }
  const last = segments[segments.length - 1];
  if (last && !last.rt) {
    segments[segments.length - 1] = { text: last.text.trimEnd() };
  }
  return { ja, jaRuby: segments, en };
}

/**
 * Format a skill atom for the featured instrument. Trumpet pitch atoms carry
 * valve/concert-pitch parentheticals and fingering descriptions, which are
 * hidden for harp/voice or when the learner turns fingerings off.
 */
export function formatStageConcept(
  atom: SkillAtom,
  options: StageConceptDisplayOptions,
): StageConceptItem {
  const allowFingerings = options.instrument === 'trumpet' && options.showFingerings;
  if (atom.pillar !== 'trumpet-pitch' || allowFingerings) {
    return { id: atom.id, pillar: atom.pillar, name: atom.name, description: atom.description };
  }
  return { id: atom.id, pillar: atom.pillar, name: stripParentheticalRuby(atom.name) };
}
