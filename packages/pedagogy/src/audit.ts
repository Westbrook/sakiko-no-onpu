import { createSkillDagForPack } from './dag';
import { buildScoreTimeline, parseScoreHtml } from './roadmap';
import {
  BB_TRUMPET_TRANSPOSE_SEMITONES,
  getStageWrittenRange,
  getValveFingering,
  midiToPitchName,
  writtenToConcertMidi,
} from './transposition';
import type {
  ArticulationKind,
  ContentPack,
  DynamicLevel,
  ExerciseSpec,
  RubyText,
  ScoreTimelineEvent,
  SkillAtom,
  ThroughLineSong,
  ThroughLineStage,
  ThroughLineStageSpec,
  ValveLabel,
} from './types';
import {
  type PackValidationIssue,
  type PackValidationResult,
  validateContentPack,
} from './validate-pack';

export type AuditSeverity = 'pass' | 'warning' | 'error';

export type AuditCategory = 'content' | 'quality' | 'progression';

export type DifficultyTier = 'beginner' | 'developing' | 'intermediate' | 'advanced' | 'master';

export interface AuditCheck {
  readonly id: string;
  readonly category: AuditCategory;
  readonly status: AuditSeverity;
  readonly label: RubyText;
  readonly detail: RubyText;
}

export interface DifficultyBreakdown {
  readonly tempo: number;
  readonly rhythm: number;
  readonly roadmap: number;
  readonly pitch: number;
  readonly overall: number;
  readonly tier: DifficultyTier;
}

export interface ExerciseContentMetrics {
  readonly printedMeasures: number;
  readonly expandedMeasures: number;
  readonly totalBeats: number;
  readonly estimatedDurationSec: number;
  readonly attackCount: number;
  readonly restCount: number;
  readonly tieCount: number;
  readonly attacksPerSecond: number;
  readonly subdivisions: readonly string[];
  readonly roadmapMarkers: readonly string[];
  readonly dynamicsUsed: readonly DynamicLevel[];
  readonly articulationsUsed: readonly ArticulationKind[];
  readonly hasDisappearingMetronome: boolean;
  readonly minWrittenMidi: number | null;
  readonly maxWrittenMidi: number | null;
  readonly minWrittenPitch: string | null;
  readonly maxWrittenPitch: string | null;
  readonly minConcertPitch: string | null;
  readonly maxConcertPitch: string | null;
  readonly pitchSpanSemitones: number;
  readonly distinctPitchCount: number;
  readonly maxIntervalJumpSemitones: number;
  readonly stageBounds: {
    readonly minMidi: number;
    readonly maxMidi: number;
    readonly minPitch: string;
    readonly maxPitch: string;
  };
  readonly withinStageBounds: boolean;
  readonly valvesUsed: readonly ValveLabel[];
  readonly hasAccidentals: boolean;
}

export interface ExerciseAudit {
  readonly exercise: ExerciseSpec;
  readonly path: string;
  readonly metrics: ExerciseContentMetrics;
  readonly difficulty: DifficultyBreakdown;
  readonly skillAtoms: readonly SkillAtom[];
  readonly checks: readonly AuditCheck[];
  readonly status: AuditSeverity;
  readonly validationIssues: readonly PackValidationIssue[];
  readonly timeline: readonly ScoreTimelineEvent[];
}

export interface StageDelta {
  readonly difficultyDelta: number;
  readonly rhythmDifficultyDelta: number;
  readonly trumpetDifficultyDelta: number;
  readonly tempoDelta: number;
  readonly rangeDeltaSemitones: number;
  readonly densityDelta: number;
}

export interface StageAudit {
  readonly stage: ThroughLineStage;
  readonly stageSpec: ThroughLineStageSpec;
  readonly rhythm: ExerciseAudit;
  readonly trumpet: ExerciseAudit;
  readonly combinedDifficulty: number;
  readonly difficultyTier: DifficultyTier;
  readonly deltaFromPrevious: StageDelta | null;
  readonly checks: readonly AuditCheck[];
  readonly status: AuditSeverity;
}

export interface WorldDifficultyPoint {
  readonly stage: ThroughLineStage;
  readonly rhythmScore: number;
  readonly trumpetScore: number;
  readonly combinedScore: number;
  readonly tempoBpm: number;
  readonly attacksPerSecond: number;
  readonly pitchSpanSemitones: number;
  readonly maxWrittenMidi: number | null;
}

export interface WorldAudit {
  readonly song: ThroughLineSong;
  readonly worldNumber: number;
  readonly stages: readonly StageAudit[];
  readonly difficultyCurve: readonly WorldDifficultyPoint[];
  readonly progressionFlags: readonly AuditCheck[];
  readonly summary: {
    readonly passCount: number;
    readonly warningCount: number;
    readonly errorCount: number;
    readonly minDifficulty: number;
    readonly maxDifficulty: number;
  };
}

export interface PackAuditReport {
  readonly packId: string;
  readonly packVersion: string;
  readonly packName: RubyText;
  readonly validation: PackValidationResult;
  readonly totalWorlds: number;
  readonly totalStages: number;
  readonly totalExercises: number;
  readonly overallQualityScore: number;
  readonly progressionHealth: 'smooth' | 'attention' | 'flagged';
  readonly worlds: readonly WorldAudit[];
  readonly etudes: readonly ExerciseAudit[];
  readonly summary: {
    readonly passCount: number;
    readonly warningCount: number;
    readonly errorCount: number;
  };
}

const FINGERING_HINT_PATTERN =
  /ピストン|運指|開放|open\s*0|\bvalves?\b|\b0\s*開放|\((?:open\s*)?(?:0|1|2|3|1-2|1-3|2-3|1-2-3)\)/i;

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

function worstStatus(statuses: readonly AuditSeverity[]): AuditSeverity {
  if (statuses.includes('error')) return 'error';
  if (statuses.includes('warning')) return 'warning';
  return 'pass';
}

export function classifyDifficultyTier(score: number): DifficultyTier {
  if (score < 28) return 'beginner';
  if (score < 46) return 'developing';
  if (score < 64) return 'intermediate';
  if (score < 80) return 'advanced';
  return 'master';
}

function mentionsFingerings(text: RubyText | undefined): boolean {
  if (!text) return false;
  return FINGERING_HINT_PATTERN.test(text.ja) || FINGERING_HINT_PATTERN.test(text.en);
}

function hasFuriganaSegments(text: RubyText | undefined): boolean {
  if (!text) return false;
  const kanjiPattern = /[\u4E00-\u9FFF]/;
  if (!kanjiPattern.test(text.ja)) return true;
  if (!Array.isArray(text.jaRuby)) return false;
  return text.jaRuby.every((seg) => !kanjiPattern.test(seg.text) || Boolean(seg.rt));
}

function normalizeDurationLabel(durationName: string): string {
  const lower = durationName.trim().toLowerCase();
  switch (lower) {
    case '1':
    case 'w':
    case 'whole':
      return 'whole';
    case '2':
    case 'h':
    case 'half':
      return 'half';
    case '4':
    case 'q':
    case 'quarter':
      return 'quarter';
    case '8':
    case 'eighth':
      return 'eighth';
    case '16':
    case 'sixteenth':
      return 'sixteenth';
    case '32':
    case '32nd':
      return '32nd';
    default:
      return lower;
  }
}

const SUBDIVISION_ORDER = [
  'whole',
  'half',
  'quarter',
  'eighth',
  'sixteenth',
  '32nd',
  'dotted',
  'tuplet',
] as const;

function computeDifficulty(
  exercise: ExerciseSpec,
  metrics: ExerciseContentMetrics,
): DifficultyBreakdown {
  // Tempo component (0-100): 72 BPM -> ~12, 92 BPM -> ~34, 112 BPM -> ~56, 132 BPM -> ~78
  const tempo = clamp(Math.round(((exercise.tempoBpm - 62) / 90) * 100), 5, 100);

  // Rhythm complexity component (0-100)
  let rhythmRaw = 10;
  if (metrics.subdivisions.includes('half') || metrics.subdivisions.includes('whole'))
    rhythmRaw += 4;
  if (metrics.subdivisions.includes('eighth')) rhythmRaw += 18;
  if (metrics.subdivisions.includes('dotted')) rhythmRaw += 14;
  if (metrics.subdivisions.includes('tuplet')) rhythmRaw += 18;
  if (metrics.subdivisions.includes('sixteenth')) rhythmRaw += 22;
  if (metrics.subdivisions.includes('32nd')) rhythmRaw += 26;
  if (metrics.tieCount > 0) rhythmRaw += 10;
  if (metrics.restCount > 0) rhythmRaw += 6;
  if (metrics.dynamicsUsed.length >= 2) rhythmRaw += 8;
  if (metrics.articulationsUsed.length > 0) rhythmRaw += 6;
  rhythmRaw += clamp(Math.round((metrics.attacksPerSecond - 0.9) * 14), 0, 20);
  const rhythm = clamp(rhythmRaw, 8, 100);

  // Roadmap / endurance / structure component (0-100)
  let roadmapRaw = clamp(Math.round((metrics.expandedMeasures / 16) * 38), 6, 40);
  if (metrics.roadmapMarkers.includes('repeat')) roadmapRaw += 18;
  if (metrics.roadmapMarkers.includes('1st/2nd-ending')) roadmapRaw += 18;
  if (metrics.roadmapMarkers.includes('D.C.') || metrics.roadmapMarkers.includes('D.S.')) {
    roadmapRaw += 22;
  }
  if (metrics.roadmapMarkers.includes('Coda')) roadmapRaw += 12;
  if (metrics.hasDisappearingMetronome) roadmapRaw += 20;
  if (exercise.meter.beats === 3 && exercise.meter.beatType === 4) roadmapRaw += 6;
  if (exercise.meter.beats === 6 && exercise.meter.beatType === 8) roadmapRaw += 12;
  const roadmap = clamp(roadmapRaw, 5, 100);

  // Pitch / Trumpet ergonomics component (0-100; 0 for rhythm-only)
  let pitch = 0;
  if (exercise.staffNotation === 'treble' && metrics.maxWrittenMidi !== null) {
    const heightScore = clamp(Math.round(((metrics.maxWrittenMidi - 62) / 14) * 38), 6, 42);
    const spanScore = clamp(Math.round((metrics.pitchSpanSemitones / 14) * 24), 4, 26);
    const leapScore = clamp(Math.round((metrics.maxIntervalJumpSemitones / 10) * 16), 2, 18);
    const valveScore = clamp(metrics.valvesUsed.length * 4, 4, 20);
    const accScore = metrics.hasAccidentals ? 10 : 0;
    pitch = clamp(heightScore + spanScore + leapScore + valveScore + accScore, 10, 100);
  }

  const overall =
    exercise.staffNotation === 'treble'
      ? clamp(Math.round(tempo * 0.2 + rhythm * 0.3 + roadmap * 0.15 + pitch * 0.35), 1, 100)
      : clamp(Math.round(tempo * 0.25 + rhythm * 0.5 + roadmap * 0.25), 1, 100);

  return {
    tempo,
    rhythm,
    roadmap,
    pitch,
    overall,
    tier: classifyDifficultyTier(overall),
  };
}

function auditExercise(
  exercise: ExerciseSpec,
  path: string,
  atomMap: ReadonlyMap<string, SkillAtom>,
  allValidationIssues: readonly PackValidationIssue[],
): ExerciseAudit {
  const validationIssues = allValidationIssues.filter(
    (issue) => issue.path === path || issue.path.startsWith(`${path}.`),
  );

  const parsed = parseScoreHtml(exercise.scoreHtml);
  const timeline = buildScoreTimeline(exercise.scoreHtml, {
    tempoBpm: exercise.tempoBpm,
    transposeSemitones: exercise.transposeSemitones,
    disappearingMetronome: exercise.disappearingMetronome,
  });

  const subdivisionSet = new Set<string>();
  const roadmapSet = new Set<string>();
  const dynamicsSet = new Set<DynamicLevel>();
  const articulationsSet = new Set<ArticulationKind>();
  let hasAccidentals = false;

  for (const m of parsed.measures) {
    if (m.repeatStart || m.repeatEnd) roadmapSet.add('repeat');
    if (m.ending !== null) roadmapSet.add('1st/2nd-ending');
    if (m.navJump === 'dc' || m.navJump === 'dc-al-fine' || m.navJump === 'dc-al-coda') {
      roadmapSet.add('D.C.');
    }
    if (m.navJump === 'ds' || m.navJump === 'ds-al-fine' || m.navJump === 'ds-al-coda') {
      roadmapSet.add('D.S.');
    }
    if (m.navMarker === 'coda' || m.navMarker === 'to-coda' || m.navJump === 'to-coda') {
      roadmapSet.add('Coda');
    }
    if (m.navMarker === 'fine' || m.navJump === 'fine') {
      roadmapSet.add('Fine');
    }
    for (const ev of m.events) {
      if (ev.kind !== 'rest') {
        subdivisionSet.add(normalizeDurationLabel(ev.durationName));
        if (ev.dots > 0) subdivisionSet.add('dotted');
        if (ev.tuplet) subdivisionSet.add('tuplet');
      }
      if (ev.dynamic) dynamicsSet.add(ev.dynamic);
      if (ev.articulation) articulationsSet.add(ev.articulation);
      if (ev.accidental) hasAccidentals = true;
    }
  }

  let attackCount = 0;
  let restCount = 0;
  let tieCount = 0;
  let maxExpandedMeasure = 0;
  let totalBeats = 0;
  let minWrittenMidi: number | null = null;
  let maxWrittenMidi: number | null = null;
  let prevMidi: number | null = null;
  let maxIntervalJumpSemitones = 0;
  const distinctMidis = new Set<number>();
  const valvesSet = new Set<ValveLabel>();

  for (const ev of timeline) {
    if (ev.expandedMeasureIndex + 1 > maxExpandedMeasure) {
      maxExpandedMeasure = ev.expandedMeasureIndex + 1;
    }
    const endBeat = ev.onsetBeats + ev.durationBeats;
    if (endBeat > totalBeats) totalBeats = endBeat;

    if (ev.kind === 'rest') {
      restCount += 1;
    } else if (ev.isTiedContinuation) {
      tieCount += 1;
    } else {
      attackCount += 1;
    }

    if (ev.kind === 'note' && ev.writtenMidi !== undefined) {
      distinctMidis.add(ev.writtenMidi);
      if (minWrittenMidi === null || ev.writtenMidi < minWrittenMidi) {
        minWrittenMidi = ev.writtenMidi;
      }
      if (maxWrittenMidi === null || ev.writtenMidi > maxWrittenMidi) {
        maxWrittenMidi = ev.writtenMidi;
      }
      if (!ev.isTiedContinuation && prevMidi !== null) {
        const leap = Math.abs(ev.writtenMidi - prevMidi);
        if (leap > maxIntervalJumpSemitones) maxIntervalJumpSemitones = leap;
      }
      if (!ev.isTiedContinuation) {
        prevMidi = ev.writtenMidi;
      }
      const fingering = getValveFingering(
        ev.writtenMidi,
        exercise.transposeSemitones || BB_TRUMPET_TRANSPOSE_SEMITONES,
      );
      if (fingering) valvesSet.add(fingering.label);
    }
  }

  const estimatedDurationSec = round1((totalBeats * 60) / Math.max(1, exercise.tempoBpm));
  const attacksPerSecond =
    estimatedDurationSec > 0 ? round1(attackCount / estimatedDurationSec) : 0;

  const bounds = getStageWrittenRange(exercise.stage);
  const withinStageBounds =
    minWrittenMidi === null ||
    maxWrittenMidi === null ||
    (minWrittenMidi >= bounds.minMidi && maxWrittenMidi <= bounds.maxMidi);

  const transposeOffset = exercise.transposeSemitones || BB_TRUMPET_TRANSPOSE_SEMITONES;

  const subdivisions = SUBDIVISION_ORDER.filter((s) => subdivisionSet.has(s));
  const metrics: ExerciseContentMetrics = {
    printedMeasures: parsed.measures.length,
    expandedMeasures: Math.max(parsed.measures.length, maxExpandedMeasure),
    totalBeats: round1(totalBeats),
    estimatedDurationSec,
    attackCount,
    restCount,
    tieCount,
    attacksPerSecond,
    subdivisions,
    roadmapMarkers: [...roadmapSet],
    dynamicsUsed: [...dynamicsSet],
    articulationsUsed: [...articulationsSet],
    hasDisappearingMetronome: Boolean(exercise.disappearingMetronome),
    minWrittenMidi,
    maxWrittenMidi,
    minWrittenPitch: minWrittenMidi !== null ? midiToPitchName(minWrittenMidi, false) : null,
    maxWrittenPitch: maxWrittenMidi !== null ? midiToPitchName(maxWrittenMidi, false) : null,
    minConcertPitch:
      minWrittenMidi !== null
        ? midiToPitchName(writtenToConcertMidi(minWrittenMidi, transposeOffset), true)
        : null,
    maxConcertPitch:
      maxWrittenMidi !== null
        ? midiToPitchName(writtenToConcertMidi(maxWrittenMidi, transposeOffset), true)
        : null,
    pitchSpanSemitones:
      minWrittenMidi !== null && maxWrittenMidi !== null ? maxWrittenMidi - minWrittenMidi : 0,
    distinctPitchCount: distinctMidis.size,
    maxIntervalJumpSemitones,
    stageBounds: {
      minMidi: bounds.minMidi,
      maxMidi: bounds.maxMidi,
      minPitch: midiToPitchName(bounds.minMidi, false),
      maxPitch: midiToPitchName(bounds.maxMidi, false),
    },
    withinStageBounds,
    valvesUsed: [...valvesSet],
    hasAccidentals,
  };

  const difficulty = computeDifficulty(exercise, metrics);
  const skillAtoms = exercise.skillAtomIds
    .map((id) => atomMap.get(id))
    .filter((a): a is SkillAtom => Boolean(a));

  const checks: AuditCheck[] = [];

  // 1. Schema & measure beat validation
  const errorIssues = validationIssues.filter((i) => i.severity === 'error');
  checks.push({
    id: `${exercise.id}:schema`,
    category: 'quality',
    status: errorIssues.length === 0 ? 'pass' : 'error',
    label: { ja: '拍数・スキーマ検証', en: 'Meter & Schema Validation' },
    detail:
      errorIssues.length === 0
        ? {
            ja: `全 ${metrics.printedMeasures} 小節が ${exercise.meter.beats}/${exercise.meter.beatType} 拍子に一致`,
            en: `All ${metrics.printedMeasures} measures match ${exercise.meter.beats}/${exercise.meter.beatType} meter`,
          }
        : {
            ja: `${errorIssues.length} 件のエラー: ${errorIssues[0]?.message ?? ''}`,
            en: `${errorIssues.length} error(s): ${errorIssues[0]?.message ?? ''}`,
          },
  });

  // 2. Embouchure-safe pitch bounds (for trumpet exercises)
  if (exercise.staffNotation === 'treble') {
    checks.push({
      id: `${exercise.id}:pitch-bounds`,
      category: 'content',
      status: withinStageBounds ? 'pass' : 'error',
      label: { ja: 'アンブシュア安全音域', en: 'Embouchure-Safe Pitch Range' },
      detail: withinStageBounds
        ? {
            ja: `記譜 ${metrics.minWrittenPitch ?? '—'}–${metrics.maxWrittenPitch ?? '—'}（ステージ${exercise.stage}上限 ${metrics.stageBounds.minPitch}–${metrics.stageBounds.maxPitch} 内）`,
            en: `Written ${metrics.minWrittenPitch ?? '—'}–${metrics.maxWrittenPitch ?? '—'} within Stage ${exercise.stage} bounds (${metrics.stageBounds.minPitch}–${metrics.stageBounds.maxPitch})`,
          }
        : {
            ja: `記譜 ${metrics.minWrittenPitch ?? '—'}–${metrics.maxWrittenPitch ?? '—'} がステージ${exercise.stage}安全範囲外`,
            en: `Written ${metrics.minWrittenPitch ?? '—'}–${metrics.maxWrittenPitch ?? '—'} exceeds Stage ${exercise.stage} safe bounds`,
          },
    });
  }

  // 3. Bilingual & furigana coverage
  const hasBilingual =
    Boolean(exercise.title.ja.trim()) &&
    Boolean(exercise.title.en.trim()) &&
    Boolean(exercise.coachTip.ja.trim()) &&
    Boolean(exercise.coachTip.en.trim());
  const hasFurigana = hasFuriganaSegments(exercise.title) && hasFuriganaSegments(exercise.coachTip);
  checks.push({
    id: `${exercise.id}:bilingual-furigana`,
    category: 'quality',
    status: !hasBilingual ? 'error' : hasFurigana ? 'pass' : 'warning',
    label: { ja: '日英コピー＆ふりがな', en: 'Bilingual Copy & Furigana' },
    detail: !hasBilingual
      ? {
          ja: '日本語または英語テキストが不足しています',
          en: 'Missing Japanese or English copy',
        }
      : hasFurigana
        ? {
            ja: '日英テキスト・ふりがな設定済み',
            en: 'Japanese, English, and furigana ruby segments complete',
          }
        : {
            ja: '漢字を含むコピーに jaRuby（ふりがな）が未設定です',
            en: 'Kanji copy is missing jaRuby furigana annotations',
          },
  });

  // 4. Fingering-toggle copy hygiene
  const tipHasFingering = mentionsFingerings(exercise.coachTip);
  const subHasFingering = mentionsFingerings(exercise.subtitle);
  const missingTipVariant = tipHasFingering && !exercise.coachTipNoFingerings;
  const missingSubVariant = subHasFingering && !exercise.subtitleNoFingerings;
  checks.push({
    id: `${exercise.id}:fingering-hygiene`,
    category: 'quality',
    status: missingTipVariant || missingSubVariant ? 'warning' : 'pass',
    label: { ja: '運指OFF時の文章切替', en: 'Fingering-Off Copy Hygiene' },
    detail:
      missingTipVariant || missingSubVariant
        ? {
            ja: '運指表現を含むため NoFingerings 代替文の追加を推奨',
            en: 'Mentions fingerings without a corresponding *NoFingerings fallback',
          }
        : {
            ja: '運指表示設定に準拠した安全なコピー',
            en: 'Safe copy aligned with Show Fingerings setting',
          },
  });

  // 5. Rhythm syllables / counts on rhythm-reading exercises
  if (exercise.pillar === 'rhythm-reading') {
    const hasSyllables =
      (exercise.rhythmSyllablesJa?.length ?? 0) > 0 && (exercise.rhythmCountsEn?.length ?? 0) > 0;
    checks.push({
      id: `${exercise.id}:rhythm-syllables`,
      category: 'content',
      status: hasSyllables ? 'pass' : 'warning',
      label: { ja: 'リズム唱・カウント表記', en: 'Rhythm Syllables & Counts' },
      detail: hasSyllables
        ? {
            ja: `日本語 ${exercise.rhythmSyllablesJa?.length ?? 0} 件 / 英語 ${exercise.rhythmCountsEn?.length ?? 0} 件`,
            en: `${exercise.rhythmSyllablesJa?.length ?? 0} Japanese syllables & ${exercise.rhythmCountsEn?.length ?? 0} English counts`,
          }
        : {
            ja: 'rhythmSyllablesJa または rhythmCountsEn が未設定',
            en: 'Missing rhythmSyllablesJa or rhythmCountsEn guidance',
          },
    });
  }

  // 6. Skill atom stage alignment
  const advancedAtoms = skillAtoms.filter((a) => a.stageTier > exercise.stage);
  checks.push({
    id: `${exercise.id}:atom-tier`,
    category: 'progression',
    status: advancedAtoms.length === 0 ? 'pass' : 'warning',
    label: { ja: 'スキルアトム段階整合', en: 'Skill Atom Stage Alignment' },
    detail:
      advancedAtoms.length === 0
        ? {
            ja: `${skillAtoms.length} 個のアトムすべてがステージ ${exercise.stage} 以下`,
            en: `All ${skillAtoms.length} skill atoms match Stage ${exercise.stage} or earlier`,
          }
        : {
            ja: `上位ステージのアトムを参照: ${advancedAtoms.map((a) => a.id).join(', ')}`,
            en: `References higher-tier atoms: ${advancedAtoms.map((a) => a.id).join(', ')}`,
          },
  });

  return {
    exercise,
    path,
    metrics,
    difficulty,
    skillAtoms,
    checks,
    status: worstStatus(checks.map((c) => c.status)),
    validationIssues,
    timeline,
  };
}

function auditWorld(
  song: ThroughLineSong,
  worldIndex: number,
  atomMap: ReadonlyMap<string, SkillAtom>,
  allValidationIssues: readonly PackValidationIssue[],
): WorldAudit {
  const stages: StageAudit[] = [];
  const progressionFlags: AuditCheck[] = [];

  for (let stIdx = 0; stIdx < song.stages.length; stIdx += 1) {
    const stageSpec = song.stages[stIdx];
    const stagePath = `throughLines[${worldIndex}].stages[${stIdx}]`;

    const rhythm = auditExercise(
      stageSpec.rhythmExercise,
      `${stagePath}.rhythmExercise`,
      atomMap,
      allValidationIssues,
    );
    const trumpet = auditExercise(
      stageSpec.trumpetExercise,
      `${stagePath}.trumpetExercise`,
      atomMap,
      allValidationIssues,
    );

    const combinedDifficulty = Math.round(
      rhythm.difficulty.overall * 0.45 + trumpet.difficulty.overall * 0.55,
    );
    const difficultyTier = classifyDifficultyTier(combinedDifficulty);

    const prevStage = stIdx > 0 ? stages[stIdx - 1] : null;
    const deltaFromPrevious: StageDelta | null = prevStage
      ? {
          difficultyDelta: combinedDifficulty - prevStage.combinedDifficulty,
          rhythmDifficultyDelta: rhythm.difficulty.overall - prevStage.rhythm.difficulty.overall,
          trumpetDifficultyDelta: trumpet.difficulty.overall - prevStage.trumpet.difficulty.overall,
          tempoDelta:
            stageSpec.trumpetExercise.tempoBpm - prevStage.stageSpec.trumpetExercise.tempoBpm,
          rangeDeltaSemitones:
            trumpet.metrics.pitchSpanSemitones - prevStage.trumpet.metrics.pitchSpanSemitones,
          densityDelta: round1(
            trumpet.metrics.attacksPerSecond - prevStage.trumpet.metrics.attacksPerSecond,
          ),
        }
      : null;

    const stageChecks: AuditCheck[] = [];

    // Story beat fingering hygiene
    const storyMentionsFingering = mentionsFingerings(stageSpec.storyBeat);
    if (storyMentionsFingering && !stageSpec.storyBeatNoFingerings) {
      stageChecks.push({
        id: `${song.id}:s${stageSpec.stage}:story-fingering`,
        category: 'quality',
        status: 'warning',
        label: { ja: 'ストーリー文の運指切替', en: 'Story Beat Fingering Variant' },
        detail: {
          ja: 'storyBeat に運指表現がありますが storyBeatNoFingerings が未設定です',
          en: 'storyBeat mentions fingerings without storyBeatNoFingerings',
        },
      });
    }

    // Tempo consistency between rhythm and trumpet exercises in the same stage
    if (stageSpec.rhythmExercise.tempoBpm !== stageSpec.trumpetExercise.tempoBpm) {
      stageChecks.push({
        id: `${song.id}:s${stageSpec.stage}:tempo-sync`,
        category: 'content',
        status: 'warning',
        label: { ja: '手拍子・ラッパ間のテンポ統一', en: 'Rhythm vs. Trumpet Tempo Sync' },
        detail: {
          ja: `手拍子 ${stageSpec.rhythmExercise.tempoBpm} BPM / ラッパ ${stageSpec.trumpetExercise.tempoBpm} BPM`,
          en: `Rhythm ${stageSpec.rhythmExercise.tempoBpm} BPM vs. Trumpet ${stageSpec.trumpetExercise.tempoBpm} BPM`,
        },
      });
    } else {
      stageChecks.push({
        id: `${song.id}:s${stageSpec.stage}:tempo-sync`,
        category: 'content',
        status: 'pass',
        label: { ja: '手拍子・ラッパ間のテンポ統一', en: 'Rhythm vs. Trumpet Tempo Sync' },
        detail: {
          ja: `両パートとも ♩=${stageSpec.trumpetExercise.tempoBpm} BPM で統一`,
          en: `Both tracks aligned at ♩=${stageSpec.trumpetExercise.tempoBpm} BPM`,
        },
      });
    }

    // Progression checks compared to previous stage
    if (deltaFromPrevious && prevStage) {
      if (deltaFromPrevious.difficultyDelta > 26) {
        const flag: AuditCheck = {
          id: `${song.id}:s${stageSpec.stage}:steep-jump`,
          category: 'progression',
          status: 'warning',
          label: { ja: '難易度の急上昇', en: 'Steep Difficulty Jump' },
          detail: {
            ja: `Stage ${prevStage.stage} → ${stageSpec.stage} で +${deltaFromPrevious.difficultyDelta} pt 上昇`,
            en: `Difficulty jumps +${deltaFromPrevious.difficultyDelta} pts from Stage ${prevStage.stage} to ${stageSpec.stage}`,
          },
        };
        stageChecks.push(flag);
        progressionFlags.push(flag);
      } else if (deltaFromPrevious.difficultyDelta < -6) {
        const flag: AuditCheck = {
          id: `${song.id}:s${stageSpec.stage}:difficulty-drop`,
          category: 'progression',
          status: 'warning',
          label: { ja: '難易度の逆転', en: 'Difficulty Regression' },
          detail: {
            ja: `Stage ${prevStage.stage} → ${stageSpec.stage} で ${deltaFromPrevious.difficultyDelta} pt 低下`,
            en: `Difficulty drops ${deltaFromPrevious.difficultyDelta} pts from Stage ${prevStage.stage} to ${stageSpec.stage}`,
          },
        };
        stageChecks.push(flag);
        progressionFlags.push(flag);
      } else {
        stageChecks.push({
          id: `${song.id}:s${stageSpec.stage}:progression-step`,
          category: 'progression',
          status: 'pass',
          label: { ja: '難易度ステップの滑らかさ', en: 'Smooth Difficulty Step' },
          detail: {
            ja: `Stage ${prevStage.stage} → ${stageSpec.stage}: ${deltaFromPrevious.difficultyDelta >= 0 ? '+' : ''}${deltaFromPrevious.difficultyDelta} pt / テンポ ${deltaFromPrevious.tempoDelta >= 0 ? '+' : ''}${deltaFromPrevious.tempoDelta} BPM`,
            en: `Stage ${prevStage.stage} → ${stageSpec.stage}: ${deltaFromPrevious.difficultyDelta >= 0 ? '+' : ''}${deltaFromPrevious.difficultyDelta} pts, tempo ${deltaFromPrevious.tempoDelta >= 0 ? '+' : ''}${deltaFromPrevious.tempoDelta} BPM`,
          },
        });
      }

      if (deltaFromPrevious.tempoDelta > 16) {
        const flag: AuditCheck = {
          id: `${song.id}:s${stageSpec.stage}:tempo-spike`,
          category: 'progression',
          status: 'warning',
          label: { ja: 'テンポ上昇幅が大きい', en: 'Large Tempo Step' },
          detail: {
            ja: `Stage ${prevStage.stage} → ${stageSpec.stage} で +${deltaFromPrevious.tempoDelta} BPM`,
            en: `Tempo increases by +${deltaFromPrevious.tempoDelta} BPM from Stage ${prevStage.stage} to ${stageSpec.stage}`,
          },
        };
        stageChecks.push(flag);
        progressionFlags.push(flag);
      }

      const prevMax = prevStage.trumpet.metrics.maxWrittenMidi;
      const currMax = trumpet.metrics.maxWrittenMidi;
      if (prevMax !== null && currMax !== null && currMax - prevMax > 6) {
        const flag: AuditCheck = {
          id: `${song.id}:s${stageSpec.stage}:upper-range-spike`,
          category: 'progression',
          status: 'warning',
          label: { ja: '最高音の急な拡張', en: 'Abrupt Upper-Range Jump' },
          detail: {
            ja: `最高音が ${prevStage.trumpet.metrics.maxWrittenPitch} → ${trumpet.metrics.maxWrittenPitch}（+${currMax - prevMax} 半音）`,
            en: `Top note jumps +${currMax - prevMax} semitones (${prevStage.trumpet.metrics.maxWrittenPitch} → ${trumpet.metrics.maxWrittenPitch})`,
          },
        };
        stageChecks.push(flag);
        progressionFlags.push(flag);
      }
    }

    const stageStatus = worstStatus([
      rhythm.status,
      trumpet.status,
      ...stageChecks.map((c) => c.status),
    ]);

    stages.push({
      stage: stageSpec.stage,
      stageSpec,
      rhythm,
      trumpet,
      combinedDifficulty,
      difficultyTier,
      deltaFromPrevious,
      checks: stageChecks,
      status: stageStatus,
    });
  }

  if (progressionFlags.length === 0) {
    progressionFlags.push({
      id: `${song.id}:smooth-curve`,
      category: 'progression',
      status: 'pass',
      label: { ja: '滑らかな5段階プログレッション', en: 'Smooth 5-Stage Progression' },
      detail: {
        ja: `Stage 1 (${stages[0]?.combinedDifficulty ?? 0}) → Stage 5 (${stages[stages.length - 1]?.combinedDifficulty ?? 0}) まで段階的に上昇`,
        en: `Gradual ramp from Stage 1 (${stages[0]?.combinedDifficulty ?? 0}) to Stage 5 (${stages[stages.length - 1]?.combinedDifficulty ?? 0})`,
      },
    });
  }

  const difficultyCurve: WorldDifficultyPoint[] = stages.map((st) => ({
    stage: st.stage,
    rhythmScore: st.rhythm.difficulty.overall,
    trumpetScore: st.trumpet.difficulty.overall,
    combinedScore: st.combinedDifficulty,
    tempoBpm: st.stageSpec.trumpetExercise.tempoBpm,
    attacksPerSecond: st.trumpet.metrics.attacksPerSecond,
    pitchSpanSemitones: st.trumpet.metrics.pitchSpanSemitones,
    maxWrittenMidi: st.trumpet.metrics.maxWrittenMidi,
  }));

  const scores = stages.map((s) => s.combinedDifficulty);
  const passCount = stages.filter((s) => s.status === 'pass').length;
  const warningCount = stages.filter((s) => s.status === 'warning').length;
  const errorCount = stages.filter((s) => s.status === 'error').length;

  return {
    song,
    worldNumber: worldIndex + 1,
    stages,
    difficultyCurve,
    progressionFlags,
    summary: {
      passCount,
      warningCount,
      errorCount,
      minDifficulty: scores.length > 0 ? Math.min(...scores) : 0,
      maxDifficulty: scores.length > 0 ? Math.max(...scores) : 0,
    },
  };
}

/**
 * Audit an entire `ContentPack` across all worlds, stages, and standalone rhythm etudes
 * for content completeness, pedagogical quality, and difficulty progression smoothness.
 */
export function auditContentPack(pack: ContentPack): PackAuditReport {
  const validation = validateContentPack(pack);
  const dag = createSkillDagForPack(pack);
  const atomMap = new Map<string, SkillAtom>();
  for (const atom of dag.getAllAtoms()) {
    atomMap.set(atom.id, atom);
  }

  const worlds: WorldAudit[] = pack.throughLines.map((song, idx) =>
    auditWorld(song, idx, atomMap, validation.issues),
  );

  const etudes: ExerciseAudit[] = pack.rhythmEtudes.map((etude, idx) =>
    auditExercise(etude.exercise, `rhythmEtudes[${idx}].exercise`, atomMap, validation.issues),
  );

  const allChecks: AuditCheck[] = [];
  for (const w of worlds) {
    for (const st of w.stages) {
      allChecks.push(...st.checks, ...st.rhythm.checks, ...st.trumpet.checks);
    }
  }
  for (const et of etudes) {
    allChecks.push(...et.checks);
  }

  const passCount = allChecks.filter((c) => c.status === 'pass').length;
  const warningCount = allChecks.filter((c) => c.status === 'warning').length;
  const errorCount = allChecks.filter((c) => c.status === 'error').length;

  const totalChecks = Math.max(1, allChecks.length);
  const overallQualityScore = clamp(
    Math.round(((passCount + warningCount * 0.5) / totalChecks) * 100),
    0,
    100,
  );

  const hasProgressionErrors = worlds.some((w) =>
    w.progressionFlags.some((f) => f.status === 'error'),
  );
  const hasProgressionWarnings = worlds.some((w) =>
    w.progressionFlags.some((f) => f.status === 'warning'),
  );
  const progressionHealth: PackAuditReport['progressionHealth'] =
    errorCount > 0 || hasProgressionErrors
      ? 'flagged'
      : hasProgressionWarnings
        ? 'attention'
        : 'smooth';

  const totalStages = worlds.reduce((acc, w) => acc + w.stages.length, 0);
  const totalExercises = totalStages * 2 + etudes.length;

  return {
    packId: pack.id,
    packVersion: pack.version,
    packName: pack.name,
    validation,
    totalWorlds: worlds.length,
    totalStages,
    totalExercises,
    overallQualityScore,
    progressionHealth,
    worlds,
    etudes,
    summary: {
      passCount,
      warningCount,
      errorCount,
    },
  };
}
