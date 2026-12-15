import type { BackingChordEvent, ThroughLineSong } from '@sakiko/pedagogy';
import { MUSIC_RUBY, plainText, rubyText, STAGE_NAMES } from '../copy.js';
import { TRACK_MOTIF_COLORS } from '../theme.js';

const MARCH_CHORDS: readonly BackingChordEvent[] = [
  { measure: 1, beat: 1, durationBeats: 4, chordSymbol: 'Bb', concertMidiNotes: [58, 62, 65] },
  { measure: 2, beat: 1, durationBeats: 4, chordSymbol: 'F', concertMidiNotes: [53, 57, 60] },
  { measure: 3, beat: 1, durationBeats: 4, chordSymbol: 'Gm', concertMidiNotes: [55, 58, 62] },
  { measure: 4, beat: 1, durationBeats: 4, chordSymbol: 'Eb', concertMidiNotes: [51, 55, 58] },
  { measure: 5, beat: 1, durationBeats: 4, chordSymbol: 'Bb', concertMidiNotes: [58, 62, 65] },
  { measure: 6, beat: 1, durationBeats: 4, chordSymbol: 'Cm', concertMidiNotes: [48, 51, 55] },
  { measure: 7, beat: 1, durationBeats: 4, chordSymbol: 'F', concertMidiNotes: [53, 57, 60] },
  { measure: 8, beat: 1, durationBeats: 4, chordSymbol: 'Bb', concertMidiNotes: [58, 62, 65] },
];

export const SPARKLING_PRISM_MARCH: ThroughLineSong = {
  id: 'sparkling-prism-march',
  trackNumber: 1,
  title: plainText('きらめき☆プリズム・マーチ', 'Sparkling Prism March'),
  subtitle: rubyText(
    [
      { text: '【' },
      { text: '入門', rt: 'にゅうもん' },
      { text: '】ド〜ソ（C4–G4）で楽しく始める4/4マーチ（' },
      MUSIC_RUBY.kifu,
      { text: ' C / ' },
      MUSIC_RUBY.jitsuon,
      { text: ' B♭）' },
    ],
    'Beginner • Friendly 4/4 march staying comfortably in C4–G4 (Written C / Concert B♭)',
  ),
  motifColor: TRACK_MOTIF_COLORS.sparklingPrismMarch,
  meter: { beats: 4, beatType: 4 },
  tempoBpm: 92,
  writtenKey: 'C',
  concertKey: 'Bb',
  transposeSemitones: -2,
  backingTrack: {
    style: 'prism-march',
    concertKey: 'Bb',
    tempoBpm: 92,
    meter: { beats: 4, beatType: 4 },
    chords: MARCH_CHORDS,
  },
  stages: [
    // =========================================================================
    // STAGE 1: Steady Quarter & Half Pulse + Quarter Rest (C4–E4)
    // =========================================================================
    {
      stage: 1,
      name: STAGE_NAMES[1],
      storyBeat: rubyText(
        [
          { text: '【' },
          { text: '入門', rt: 'にゅうもん' },
          { text: '】まずはゆっくり' },
          MUSIC_RUBY.tebyoushi,
          { text: 'で「タン・ターー・ウン」の基本パルスを光らせよう！' },
        ],
        'Beginner • Start with a relaxed quarter & half-note pulse and crisp quarter rests!',
      ),
      targetAtoms: [
        'rhythm:quarter-pulse',
        'rhythm:half-whole-sustain',
        'rhythm:quarter-rest',
        'pitch:c4-open',
        'pitch:e4-1-2',
      ],
      rhythmExercise: {
        id: 'march-s1-rhythm',
        title: rubyText(
          [
            { text: 'きらめきマーチ：' },
            { text: '基本', rt: 'きほん' },
            { text: 'の' },
            MUSIC_RUBY.tebyoushi,
            { text: 'パルス' },
          ],
          'Prism March: Steady Clap Pulse',
        ),
        subtitle: plainText(
          'タン・ターー・ウンのやさしい4小節',
          '4 gentle bars of quarters, halves & quarter rests',
        ),
        pillar: 'rhythm-reading',
        runner: 'mic-clap',
        modalities: ['clap-read'],
        stage: 1,
        meter: { beats: 4, beatType: 4 },
        tempoBpm: 92,
        writtenKey: 'C',
        transposeSemitones: 0,
        staffNotation: 'rhythm',
        throughLineId: 'sparkling-prism-march',
        skillAtomIds: ['rhythm:quarter-pulse', 'rhythm:half-whole-sustain', 'rhythm:quarter-rest'],
        rhythmSyllablesJa: ['タン', 'タン', 'ターー', 'タン', 'タン', 'タン', 'ウン'],
        rhythmCountsEn: ['1', '2', '3 - 4', '1', '2', '3', '(4)'],
        coachTip: rubyText(
          [
            { text: '「ウン」の' },
            MUSIC_RUBY.shibuKyuufu,
            { text: 'は' },
            { text: '手', rt: 'て' },
            { text: 'をパッと' },
            { text: '開', rt: 'ひら' },
            { text: 'くと、リズムがすごくきれいに' },
            { text: '決', rt: 'き' },
            { text: 'まるよ！' },
          ],
          'Open your palms cleanly on every quarter rest so you never clap through silence!',
        ),
        scoreHtml: `<music-staff notation="rhythm" meter="4/4">
  <music-measure meter="4/4">
    <music-tempo bpm="92" beat="quarter"></music-tempo>
    <music-rhythm duration="quarter"></music-rhythm>
    <music-rhythm duration="quarter"></music-rhythm>
    <music-rhythm duration="half"></music-rhythm>
  </music-measure>
  <music-measure>
    <music-rhythm duration="quarter"></music-rhythm>
    <music-rhythm duration="quarter"></music-rhythm>
    <music-rhythm duration="quarter"></music-rhythm>
    <music-rest duration="quarter"></music-rest>
  </music-measure>
  <music-measure>
    <music-rhythm duration="half"></music-rhythm>
    <music-rhythm duration="quarter"></music-rhythm>
    <music-rest duration="quarter"></music-rest>
  </music-measure>
  <music-measure end-bar="final">
    <music-rhythm duration="quarter"></music-rhythm>
    <music-rhythm duration="quarter"></music-rhythm>
    <music-rhythm duration="half"></music-rhythm>
  </music-measure>
</music-staff>`,
      },
      trumpetExercise: {
        id: 'march-s1-trumpet',
        title: rubyText(
          [{ text: 'きらめきマーチ：ドとミのはじめの' }, { text: '一歩', rt: 'いっぽ' }],
          'Prism March: First C4 & E4 Pulse',
        ),
        subtitle: rubyText(
          [
            { text: 'ド（' },
            MUSIC_RUBY.unshi,
            { text: ' 0）とミ（1-2）の2音だけでマーチにのろう' },
          ],
          'Ride the march pulse using just C4 (0) and E4 (1-2)',
        ),
        subtitleNoFingerings: rubyText(
          [{ text: 'ドとミの2' }, { text: '音', rt: 'おん' }, { text: 'だけでマーチにのろう' }],
          'Ride the march pulse using just C4 and E4',
        ),
        pillar: 'trumpet-pitch',
        runner: 'trumpet-play',
        modalities: ['trumpet-mic'],
        stage: 1,
        meter: { beats: 4, beatType: 4 },
        tempoBpm: 92,
        writtenKey: 'C',
        transposeSemitones: -2,
        staffNotation: 'treble',
        throughLineId: 'sparkling-prism-march',
        skillAtomIds: ['pitch:c4-open', 'pitch:e4-1-2', 'staff:treble-c4-g4'],
        rhythmSyllablesJa: ['ターー', 'タン', 'ウン', 'ターー', 'ウン', 'ウン'],
        rhythmCountsEn: ['1 - 2', '3', '(4)', '1 - 2', '(3)', '(4)'],
        minWrittenPitch: 'C4',
        maxWrittenPitch: 'E4',
        coachTip: rubyText(
          [
            { text: 'まずは' },
            MUSIC_RUBY.kifu,
            { text: 'のド（' },
            MUSIC_RUBY.jitsuon,
            { text: 'B♭・' },
            { text: '開放', rt: 'かいほう' },
            { text: '0）とミ（1-2）だけ！まっすぐあたたかい' },
            { text: '息', rt: 'いき' },
            { text: 'で' },
            { text: '吹', rt: 'ふ' },
            { text: 'いてみよう。' },
          ],
          'Just two friendly notes—written C4 (open 0) and E4 (1-2). Blow a warm, steady airstream!',
        ),
        coachTipNoFingerings: rubyText(
          [
            { text: 'まずは' },
            MUSIC_RUBY.kifu,
            { text: 'のド（' },
            MUSIC_RUBY.jitsuon,
            { text: 'B♭）とミだけ！まっすぐあたたかい' },
            { text: '息', rt: 'いき' },
            { text: 'で' },
            { text: '吹', rt: 'ふ' },
            { text: 'いてみよう。' },
          ],
          'Just two friendly notes—written C4 and E4. Blow a warm, steady airstream!',
        ),
        scoreHtml: `<music-staff instrument="trumpet" clef="treble" key="C" meter="4/4">
  <music-measure meter="4/4">
    <music-tempo bpm="92" beat="quarter"></music-tempo>
    <music-dynamics level="mf"></music-dynamics>
    <music-note pitch="C4" duration="half"></music-note>
    <music-note pitch="C4" duration="quarter"></music-note>
    <music-rest duration="quarter"></music-rest>
  </music-measure>
  <music-measure>
    <music-note pitch="E4" duration="half"></music-note>
    <music-rest duration="half"></music-rest>
  </music-measure>
  <music-measure>
    <music-note pitch="C4" duration="quarter"></music-note>
    <music-note pitch="C4" duration="quarter"></music-note>
    <music-note pitch="E4" duration="half"></music-note>
  </music-measure>
  <music-measure end-bar="final">
    <music-note pitch="C4" duration="half"></music-note>
    <music-rest duration="half"></music-rest>
  </music-measure>
</music-staff>`,
      },
    },

    // =========================================================================
    // STAGE 2: 3-Note Anchor Melody (C4–D4–E4) with Half/Quarter Rhythm
    // =========================================================================
    {
      stage: 2,
      name: STAGE_NAMES[2],
      storyBeat: rubyText(
        [{ text: 'ド・レ・ミの3つの音で、あたたかいマーチの階段を歩いてみよう！' }],
        'Walk smoothly across your 3-note anchor (C4–D4–E4) with steady half and quarter notes!',
      ),
      targetAtoms: [
        'rhythm:quarter-pulse',
        'rhythm:half-whole-sustain',
        'rhythm:half-whole-rest',
        'staff:treble-c4-g4',
        'pitch:c4-open',
        'pitch:d4-1-3',
        'pitch:e4-1-2',
      ],
      rhythmExercise: {
        id: 'march-s2-rhythm',
        title: rubyText(
          [{ text: 'きらめきマーチ：' }, MUSIC_RUBY.nibuKyuufu, { text: 'とゆったりパルス' }],
          'Prism March: Half Rests & Steady Pulse',
        ),
        pillar: 'rhythm-reading',
        runner: 'mic-clap',
        modalities: ['clap-read'],
        stage: 2,
        meter: { beats: 4, beatType: 4 },
        tempoBpm: 92,
        writtenKey: 'C',
        transposeSemitones: 0,
        staffNotation: 'rhythm',
        throughLineId: 'sparkling-prism-march',
        skillAtomIds: [
          'rhythm:half-whole-rest',
          'rhythm:half-whole-sustain',
          'rhythm:quarter-rest',
        ],
        rhythmSyllablesJa: ['タン', 'タン', 'ターー', 'ウン', 'ウン', 'タン', 'タン'],
        rhythmCountsEn: ['1', '2', '3 - 4', '(1 - 2)', '3', '4'],
        coachTip: rubyText(
          [
            MUSIC_RUBY.nibuKyuufu,
            { text: '（' },
            { text: '2拍', rt: 'にはく' },
            { text: 'お' },
            { text: '休', rt: 'やす' },
            { text: 'み）のあいだも、' },
            { text: '心', rt: 'こころ' },
            { text: 'の' },
            { text: '中', rt: 'なか' },
            { text: 'で「1・2」と' },
            { text: '数', rt: 'かぞ' },
            { text: 'え' },
            { text: '続', rt: 'つづ' },
            { text: 'けよう！' },
          ],
          'Count "1, 2" silently through every half rest so your next clap lands right on time.',
        ),
        scoreHtml: `<music-staff notation="rhythm" meter="4/4">
  <music-measure meter="4/4">
    <music-tempo bpm="92" beat="quarter"></music-tempo>
    <music-rhythm duration="quarter"></music-rhythm>
    <music-rhythm duration="quarter"></music-rhythm>
    <music-rhythm duration="half"></music-rhythm>
  </music-measure>
  <music-measure>
    <music-rest duration="half"></music-rest>
    <music-rhythm duration="quarter"></music-rhythm>
    <music-rhythm duration="quarter"></music-rhythm>
  </music-measure>
  <music-measure>
    <music-rhythm duration="quarter"></music-rhythm>
    <music-rest duration="quarter"></music-rest>
    <music-rhythm duration="half"></music-rhythm>
  </music-measure>
  <music-measure end-bar="final">
    <music-rhythm duration="half"></music-rhythm>
    <music-rest duration="half"></music-rest>
  </music-measure>
</music-staff>`,
      },
      trumpetExercise: {
        id: 'march-s2-trumpet',
        title: rubyText(
          [
            { text: 'きらめきマーチ：ド・レ・ミの' },
            { text: '3音', rt: 'さんおん' },
            { text: 'メロディ' },
          ],
          'Prism March: C4–D4–E4 Anchor Melody',
        ),
        pillar: 'trumpet-pitch',
        runner: 'trumpet-play',
        modalities: ['trumpet-mic'],
        stage: 2,
        meter: { beats: 4, beatType: 4 },
        tempoBpm: 92,
        writtenKey: 'C',
        transposeSemitones: -2,
        staffNotation: 'treble',
        throughLineId: 'sparkling-prism-march',
        skillAtomIds: ['staff:treble-c4-g4', 'pitch:c4-open', 'pitch:d4-1-3', 'pitch:e4-1-2'],
        minWrittenPitch: 'C4',
        maxWrittenPitch: 'E4',
        coachTip: rubyText(
          [
            { text: 'レ（' },
            MUSIC_RUBY.unshi,
            { text: ' 1-3）は' },
            { text: '少', rt: 'すこ' },
            { text: 'し' },
            { text: '高', rt: 'たか' },
            { text: 'めになりやすいよ。' },
            { text: '口元', rt: 'くちもと' },
            { text: 'をリラックスしてあたたかい' },
            { text: '音', rt: 'おと' },
            { text: 'にしよう！' },
          ],
          'Written D4 (valves 1-3) likes to run slightly sharp—keep your embouchure relaxed and warm!',
        ),
        coachTipNoFingerings: rubyText(
          [
            { text: 'レ（D4）は' },
            { text: '少', rt: 'すこ' },
            { text: 'し' },
            { text: '高', rt: 'たか' },
            { text: 'めになりやすいよ。' },
            { text: '口元', rt: 'くちもと' },
            { text: 'をリラックスしてあたたかい' },
            { text: '音', rt: 'おと' },
            { text: 'にしよう！' },
          ],
          'Written D4 likes to run slightly sharp—keep your embouchure relaxed and blow warm, steady air!',
        ),
        scoreHtml: `<music-staff instrument="trumpet" clef="treble" key="C" meter="4/4">
  <music-measure meter="4/4">
    <music-tempo bpm="92" beat="quarter"></music-tempo>
    <music-dynamics level="mf"></music-dynamics>
    <music-note pitch="C4" duration="quarter"></music-note>
    <music-note pitch="D4" duration="quarter"></music-note>
    <music-note pitch="E4" duration="half"></music-note>
  </music-measure>
  <music-measure>
    <music-note pitch="D4" duration="quarter"></music-note>
    <music-note pitch="E4" duration="quarter"></music-note>
    <music-note pitch="D4" duration="half"></music-note>
  </music-measure>
  <music-measure>
    <music-note pitch="E4" duration="quarter"></music-note>
    <music-note pitch="D4" duration="quarter"></music-note>
    <music-note pitch="C4" duration="quarter"></music-note>
    <music-note pitch="D4" duration="quarter"></music-note>
  </music-measure>
  <music-measure end-bar="final">
    <music-note pitch="C4" duration="half"></music-note>
    <music-rest duration="half"></music-rest>
  </music-measure>
</music-staff>`,
      },
    },

    // =========================================================================
    // STAGE 3: 5-Note Prism Scale (C4–G4) Stepping Smoothly
    // =========================================================================
    {
      stage: 3,
      name: STAGE_NAMES[3],
      storyBeat: rubyText(
        [{ text: 'ファとソが仲間入り！ド〜ソの5つの音でプリズムの階段をなめらかに登ろう！' }],
        'Welcome F4 and G4! Step smoothly up and down the complete 5-note prism scale (C4–G4)!',
      ),
      targetAtoms: [
        'rhythm:quarter-pulse',
        'rhythm:half-whole-sustain',
        'staff:treble-c4-g4',
        'pitch:f4-1',
        'pitch:g4-open',
        'intonation:d4-1-3-slide',
      ],
      rhythmExercise: {
        id: 'march-s3-rhythm',
        title: rubyText(
          [
            { text: 'きらめきマーチ：のびやかな' },
            { text: '4拍', rt: 'よんはく' },
            { text: 'フレーズ' },
          ],
          'Prism March: Smooth 4-Beat Phrases',
        ),
        pillar: 'rhythm-reading',
        runner: 'mic-clap',
        modalities: ['clap-read'],
        stage: 3,
        meter: { beats: 4, beatType: 4 },
        tempoBpm: 92,
        writtenKey: 'C',
        transposeSemitones: 0,
        staffNotation: 'rhythm',
        throughLineId: 'sparkling-prism-march',
        skillAtomIds: ['rhythm:quarter-pulse', 'rhythm:half-whole-sustain', 'rhythm:quarter-rest'],
        rhythmSyllablesJa: ['タン', 'タン', 'タン', 'タン', 'ターー', 'タン', 'ウン', 'ターーーー'],
        rhythmCountsEn: ['1', '2', '3', '4', '1 - 2', '3', '(4)', '1 - 2 - 3 - 4'],
        coachTip: rubyText(
          [
            { text: '最後', rt: 'さいご' },
            { text: 'の' },
            { text: '全音符', rt: 'ぜんおんぷ' },
            { text: '（' },
            { text: '4拍', rt: 'よんはく' },
            { text: '）は「1・2・3・4」と' },
            { text: '最後', rt: 'さいご' },
            { text: 'までテンポを' },
            { text: '保', rt: 'たも' },
            { text: 'って' },
            { text: '感', rt: 'かん' },
            { text: 'じよう！' },
          ],
          'Feel all 4 beats inside the final whole note without rushing the ending!',
        ),
        scoreHtml: `<music-staff notation="rhythm" meter="4/4">
  <music-measure meter="4/4">
    <music-tempo bpm="92" beat="quarter"></music-tempo>
    <music-rhythm duration="quarter"></music-rhythm>
    <music-rhythm duration="quarter"></music-rhythm>
    <music-rhythm duration="quarter"></music-rhythm>
    <music-rhythm duration="quarter"></music-rhythm>
  </music-measure>
  <music-measure>
    <music-rhythm duration="half"></music-rhythm>
    <music-rhythm duration="quarter"></music-rhythm>
    <music-rest duration="quarter"></music-rest>
  </music-measure>
  <music-measure>
    <music-rhythm duration="quarter"></music-rhythm>
    <music-rhythm duration="quarter"></music-rhythm>
    <music-rhythm duration="half"></music-rhythm>
  </music-measure>
  <music-measure end-bar="final">
    <music-rhythm duration="whole"></music-rhythm>
  </music-measure>
</music-staff>`,
      },
      trumpetExercise: {
        id: 'march-s3-trumpet',
        title: rubyText(
          [
            { text: 'きらめきマーチ：ド〜ソの' },
            { text: '5音', rt: 'ごおん' },
            { text: 'プリズム・スケール' },
          ],
          'Prism March: 5-Note C4–G4 Scale',
        ),
        pillar: 'trumpet-pitch',
        runner: 'trumpet-play',
        modalities: ['trumpet-mic'],
        stage: 3,
        meter: { beats: 4, beatType: 4 },
        tempoBpm: 92,
        writtenKey: 'C',
        transposeSemitones: -2,
        staffNotation: 'treble',
        throughLineId: 'sparkling-prism-march',
        skillAtomIds: [
          'staff:treble-c4-g4',
          'pitch:f4-1',
          'pitch:g4-open',
          'intonation:d4-1-3-slide',
        ],
        minWrittenPitch: 'C4',
        maxWrittenPitch: 'G4',
        coachTip: rubyText(
          [
            { text: 'ド→レ→ミ→ファ→ソと' },
            { text: '1音', rt: 'いちおん' },
            { text: 'ずつ' },
            { text: '階段', rt: 'かいだん' },
            { text: 'をのぼろう！ファは' },
            { text: '1番', rt: 'いちばん' },
            { text: '、ソは' },
            { text: '開放', rt: 'かいほう' },
            { text: '0だよ。' },
          ],
          'Climb one step at a time from C4 to G4—valve 1 for F4, then open (0) for a bright G4!',
        ),
        coachTipNoFingerings: rubyText(
          [
            { text: 'ド→レ→ミ→ファ→ソと1' },
            { text: '音', rt: 'おん' },
            { text: 'ずつ' },
            { text: '階段', rt: 'かいだん' },
            { text: 'をのぼろう！' },
            { text: '息', rt: 'いき' },
            { text: 'のスピードをなめらかに' },
            { text: '上', rt: 'あ' },
            { text: 'げて、ソまで' },
            { text: '明', rt: 'あか' },
            { text: 'るく' },
            { text: '響', rt: 'ひび' },
            { text: 'かせよう。' },
          ],
          'Climb one smooth step at a time from C4 to G4—guide your airstream gently upward for a bright G4!',
        ),
        scoreHtml: `<music-staff instrument="trumpet" clef="treble" key="C" meter="4/4">
  <music-measure meter="4/4">
    <music-tempo bpm="92" beat="quarter"></music-tempo>
    <music-dynamics level="mf"></music-dynamics>
    <music-note pitch="C4" duration="quarter"></music-note>
    <music-note pitch="D4" duration="quarter"></music-note>
    <music-note pitch="E4" duration="quarter"></music-note>
    <music-note pitch="F4" duration="quarter"></music-note>
  </music-measure>
  <music-measure>
    <music-note pitch="G4" duration="half"></music-note>
    <music-note pitch="F4" duration="quarter"></music-note>
    <music-note pitch="E4" duration="quarter"></music-note>
  </music-measure>
  <music-measure>
    <music-note pitch="D4" duration="quarter"></music-note>
    <music-note pitch="E4" duration="quarter"></music-note>
    <music-note pitch="F4" duration="quarter"></music-note>
    <music-note pitch="G4" duration="quarter"></music-note>
  </music-measure>
  <music-measure end-bar="final">
    <music-note pitch="E4" duration="half"></music-note>
    <music-note pitch="C4" duration="half"></music-note>
  </music-measure>
</music-staff>`,
      },
    },

    // =========================================================================
    // STAGE 4: Introducing Paired Eighth Notes (タタ) in C4–G4
    // =========================================================================
    {
      stage: 4,
      name: STAGE_NAMES[4],
      storyBeat: rubyText(
        [
          {
            text: 'はずむ八分音符「タタ」が登場！ド〜ソの5つの音で軽やかにスキップしよう！',
          },
        ],
        'Introduce paired eighth notes ("1 &") while staying comfortably inside C4–G4!',
      ),
      targetAtoms: [
        'rhythm:beamed-eighths',
        'rhythm:quarter-rest',
        'staff:treble-c4-g4',
        'pitch:f4-1',
        'pitch:g4-open',
      ],
      rhythmExercise: {
        id: 'march-s4-rhythm',
        title: rubyText(
          [{ text: 'きらめきマーチ：はずむタタ（' }, MUSIC_RUBY.hachibuOnpu, { text: '）' }],
          'Prism March: Paired Eighth-Note Claps',
        ),
        pillar: 'rhythm-reading',
        runner: 'mic-clap',
        modalities: ['clap-read'],
        stage: 4,
        meter: { beats: 4, beatType: 4 },
        tempoBpm: 92,
        writtenKey: 'C',
        transposeSemitones: 0,
        staffNotation: 'rhythm',
        throughLineId: 'sparkling-prism-march',
        skillAtomIds: ['rhythm:beamed-eighths', 'rhythm:quarter-pulse', 'rhythm:quarter-rest'],
        rhythmSyllablesJa: ['タン', 'タン', 'タタ', 'タン', 'タタ', 'タン', 'ターー'],
        rhythmCountsEn: ['1', '2', '3 &', '4', '1 &', '2', '3 - 4'],
        coachTip: rubyText(
          [
            { text: '「タタ」は' },
            { text: '1拍', rt: 'いっぱく' },
            { text: 'をちょうど' },
            { text: '半分', rt: 'はんぶん' },
            { text: 'こ！あせらず' },
            { text: '均等', rt: 'きんとう' },
            { text: 'にスキップする' },
            { text: '気持', rt: 'きも' },
            { text: 'ちでたたこう。' },
          ],
          'Split the beat right down the middle for every eighth-note pair ("1 &")—keep them light and even!',
        ),
        scoreHtml: `<music-staff notation="rhythm" meter="4/4">
  <music-measure meter="4/4">
    <music-tempo bpm="92" beat="quarter"></music-tempo>
    <music-rhythm duration="quarter"></music-rhythm>
    <music-rhythm duration="quarter"></music-rhythm>
    <music-rhythm duration="eighth"></music-rhythm>
    <music-rhythm duration="eighth"></music-rhythm>
    <music-rhythm duration="quarter"></music-rhythm>
  </music-measure>
  <music-measure>
    <music-rhythm duration="eighth"></music-rhythm>
    <music-rhythm duration="eighth"></music-rhythm>
    <music-rhythm duration="quarter"></music-rhythm>
    <music-rhythm duration="half"></music-rhythm>
  </music-measure>
  <music-measure>
    <music-rhythm duration="quarter"></music-rhythm>
    <music-rhythm duration="eighth"></music-rhythm>
    <music-rhythm duration="eighth"></music-rhythm>
    <music-rhythm duration="quarter"></music-rhythm>
    <music-rest duration="quarter"></music-rest>
  </music-measure>
  <music-measure end-bar="final">
    <music-rhythm duration="eighth"></music-rhythm>
    <music-rhythm duration="eighth"></music-rhythm>
    <music-rhythm duration="quarter"></music-rhythm>
    <music-rhythm duration="half"></music-rhythm>
  </music-measure>
</music-staff>`,
      },
      trumpetExercise: {
        id: 'march-s4-trumpet',
        title: rubyText(
          [
            { text: 'きらめきマーチ：タタではずむ' },
            { text: '5音', rt: 'ごおん' },
            { text: 'フレーズ' },
          ],
          'Prism March: Eighth-Note Sparkle (C4–G4)',
        ),
        pillar: 'trumpet-pitch',
        runner: 'trumpet-play',
        modalities: ['trumpet-mic'],
        stage: 4,
        meter: { beats: 4, beatType: 4 },
        tempoBpm: 92,
        writtenKey: 'C',
        transposeSemitones: -2,
        staffNotation: 'treble',
        throughLineId: 'sparkling-prism-march',
        skillAtomIds: [
          'rhythm:beamed-eighths',
          'staff:treble-c4-g4',
          'pitch:f4-1',
          'pitch:g4-open',
        ],
        minWrittenPitch: 'C4',
        maxWrittenPitch: 'G4',
        coachTip: rubyText(
          [
            { text: '「タタ」は「トゥ・トゥ」と' },
            { text: '軽', rt: 'かる' },
            { text: 'くタンギング！' },
            { text: '音域', rt: 'おんいき' },
            { text: 'はド〜ソのままなので、リズムに' },
            { text: '集中', rt: 'しゅうちゅう' },
            { text: 'できるよ。' },
          ],
          'Use a light "tu-tu" tongue on each eighth-note pair while staying relaxed in your familiar C4–G4 range!',
        ),
        scoreHtml: `<music-staff instrument="trumpet" clef="treble" key="C" meter="4/4">
  <music-measure meter="4/4">
    <music-tempo bpm="92" beat="quarter"></music-tempo>
    <music-dynamics level="mf"></music-dynamics>
    <music-note pitch="C4" duration="quarter"></music-note>
    <music-note pitch="D4" duration="quarter"></music-note>
    <music-note pitch="E4" duration="eighth"></music-note>
    <music-note pitch="F4" duration="eighth"></music-note>
    <music-note pitch="G4" duration="quarter"></music-note>
  </music-measure>
  <music-measure>
    <music-note pitch="F4" duration="eighth"></music-note>
    <music-note pitch="E4" duration="eighth"></music-note>
    <music-note pitch="D4" duration="quarter"></music-note>
    <music-note pitch="E4" duration="half"></music-note>
  </music-measure>
  <music-measure>
    <music-note pitch="C4" duration="eighth"></music-note>
    <music-note pitch="D4" duration="eighth"></music-note>
    <music-note pitch="E4" duration="quarter"></music-note>
    <music-note pitch="G4" duration="quarter"></music-note>
    <music-note pitch="F4" duration="quarter"></music-note>
  </music-measure>
  <music-measure end-bar="final">
    <music-note pitch="E4" duration="quarter"></music-note>
    <music-note pitch="D4" duration="quarter"></music-note>
    <music-note pitch="C4" duration="half"></music-note>
  </music-measure>
</music-staff>`,
      },
    },

    // =========================================================================
    // STAGE 5: Joyful 8-Bar Beginner March Finale (C4–G4, Simple Repeat Barline)
    // =========================================================================
    {
      stage: 5,
      name: STAGE_NAMES[5],
      storyBeat: rubyText(
        [
          { text: '【' },
          { text: '入門', rt: 'にゅうもん' },
          { text: 'フィナーレ】シンプルなリピート記号を使って、ド〜ソの8' },
          MUSIC_RUBY.shousetsu,
          { text: 'マーチを元気に吹ききろう！' },
        ],
        'Beginner Finale • Follow a clean repeat barline to perform the joyful 8-bar C4–G4 Prism March!',
      ),
      targetAtoms: [
        'roadmap:repeat-barline',
        'rhythm:beamed-eighths',
        'staff:treble-c4-g4',
        'pitch:c4-open',
        'pitch:g4-open',
      ],
      rhythmExercise: {
        id: 'march-s5-rhythm',
        title: rubyText(
          [
            { text: 'きらめきマーチ：リピート' },
            { text: '記号', rt: 'きごう' },
            { text: 'で' },
            { text: '8小節', rt: 'はっしょうせつ' },
            { text: 'クラップ' },
          ],
          'Prism March: Repeat-Barline 8-Bar Claps',
        ),
        pillar: 'rhythm-reading',
        runner: 'roadmap-read',
        modalities: ['clap-read'],
        stage: 5,
        meter: { beats: 4, beatType: 4 },
        tempoBpm: 92,
        writtenKey: 'C',
        transposeSemitones: 0,
        staffNotation: 'rhythm',
        throughLineId: 'sparkling-prism-march',
        skillAtomIds: ['roadmap:repeat-barline', 'rhythm:beamed-eighths', 'rhythm:quarter-rest'],
        rhythmSyllablesJa: ['タン', 'タン', 'タタ', 'タン', 'タン', 'タン', 'ターー'],
        rhythmCountsEn: ['1', '2', '3 &', '4', '1', '2', '3 - 4'],
        coachTip: rubyText(
          [
            {
              text: '4',
            },
            MUSIC_RUBY.shousetsu,
            { text: '目', rt: 'め' },
            { text: 'のリピート' },
            { text: '記号', rt: 'きごう' },
            { text: 'に' },
            { text: '着', rt: 'つ' },
            { text: 'いたら、' },
            { text: '止', rt: 'と' },
            { text: 'まらずに1' },
            MUSIC_RUBY.shousetsu,
            { text: '目', rt: 'め' },
            { text: 'へジャンプしてもう' },
            { text: '1回', rt: 'いっかい' },
            { text: '！' },
          ],
          'At the repeat barline after bar 4, leap straight back to bar 1 without losing a single beat!',
        ),
        scoreHtml: `<music-staff notation="rhythm" meter="4/4">
  <music-measure meter="4/4" repeat-start>
    <music-tempo bpm="92" beat="quarter"></music-tempo>
    <music-rhythm duration="quarter"></music-rhythm>
    <music-rhythm duration="quarter"></music-rhythm>
    <music-rhythm duration="eighth"></music-rhythm>
    <music-rhythm duration="eighth"></music-rhythm>
    <music-rhythm duration="quarter"></music-rhythm>
  </music-measure>
  <music-measure>
    <music-rhythm duration="quarter"></music-rhythm>
    <music-rhythm duration="quarter"></music-rhythm>
    <music-rhythm duration="half"></music-rhythm>
  </music-measure>
  <music-measure>
    <music-rhythm duration="eighth"></music-rhythm>
    <music-rhythm duration="eighth"></music-rhythm>
    <music-rhythm duration="quarter"></music-rhythm>
    <music-rhythm duration="quarter"></music-rhythm>
    <music-rest duration="quarter"></music-rest>
  </music-measure>
  <music-measure end-bar="repeat-end" repeat-count="1">
    <music-rhythm duration="quarter"></music-rhythm>
    <music-rhythm duration="quarter"></music-rhythm>
    <music-rhythm duration="half"></music-rhythm>
  </music-measure>
</music-staff>`,
      },
      trumpetExercise: {
        id: 'march-s5-trumpet',
        title: rubyText(
          [
            { text: 'きらめき☆プリズム・マーチ（' },
            { text: '入門', rt: 'にゅうもん' },
            { text: 'フィナーレ）' },
          ],
          'Sparkling Prism March (Beginner Finale)',
        ),
        pillar: 'trumpet-pitch',
        runner: 'trumpet-play',
        modalities: ['trumpet-mic'],
        stage: 5,
        meter: { beats: 4, beatType: 4 },
        tempoBpm: 92,
        writtenKey: 'C',
        transposeSemitones: -2,
        staffNotation: 'treble',
        throughLineId: 'sparkling-prism-march',
        skillAtomIds: [
          'roadmap:repeat-barline',
          'rhythm:beamed-eighths',
          'staff:treble-c4-g4',
          'pitch:c4-open',
          'pitch:g4-open',
        ],
        minWrittenPitch: 'C4',
        maxWrittenPitch: 'G4',
        coachTip: rubyText(
          [
            { text: 'ド〜ソの' },
            { text: '5つ', rt: 'いつつ' },
            { text: 'の' },
            { text: '音', rt: 'おと' },
            { text: 'とリピート' },
            { text: '記号', rt: 'きごう' },
            { text: 'で、' },
            { text: '堂々', rt: 'どうどう' },
            { text: 'と8' },
            MUSIC_RUBY.shousetsu,
            { text: 'のマーチを' },
            { text: '演奏', rt: 'えんそう' },
            { text: 'しよう！' },
          ],
          'Celebrate everything you learned in World 1—play all 8 repeated bars in C4–G4 with a bright smile!',
        ),
        scoreHtml: `<music-staff instrument="trumpet" clef="treble" key="C" meter="4/4">
  <music-measure meter="4/4" repeat-start>
    <music-tempo bpm="92" beat="quarter"></music-tempo>
    <music-dynamics level="mf"></music-dynamics>
    <music-note pitch="C4" duration="quarter"></music-note>
    <music-note pitch="E4" duration="quarter"></music-note>
    <music-note pitch="G4" duration="eighth"></music-note>
    <music-note pitch="F4" duration="eighth"></music-note>
    <music-note pitch="E4" duration="quarter"></music-note>
  </music-measure>
  <music-measure>
    <music-note pitch="D4" duration="quarter"></music-note>
    <music-note pitch="E4" duration="quarter"></music-note>
    <music-note pitch="F4" duration="half"></music-note>
  </music-measure>
  <music-measure>
    <music-note pitch="G4" duration="eighth"></music-note>
    <music-note pitch="F4" duration="eighth"></music-note>
    <music-note pitch="E4" duration="quarter"></music-note>
    <music-note pitch="D4" duration="quarter"></music-note>
    <music-note pitch="E4" duration="quarter"></music-note>
  </music-measure>
  <music-measure end-bar="repeat-end" repeat-count="1">
    <music-note pitch="D4" duration="quarter"></music-note>
    <music-note pitch="D4" duration="quarter"></music-note>
    <music-note pitch="C4" duration="half"></music-note>
  </music-measure>
</music-staff>`,
      },
    },
  ],
};
