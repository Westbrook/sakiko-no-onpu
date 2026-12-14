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
      { text: '元気いっぱいのアニメOP風マーチ（' },
      MUSIC_RUBY.kifu,
      { text: ' C / ' },
      MUSIC_RUBY.jitsuon,
      { text: ' B♭）' },
    ],
    'Upbeat anime-OP march (Written C / Concert B♭)',
  ),
  motifColor: TRACK_MOTIF_COLORS.sparklingPrismMarch,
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
    chords: MARCH_CHORDS,
  },
  stages: [
    // =========================================================================
    // STAGE 1: Pulse Seed (100% Rhythm Clap + Open C4/G4 Pulse)
    // =========================================================================
    {
      stage: 1,
      name: STAGE_NAMES[1],
      storyBeat: rubyText(
        [
          { text: 'まずは' },
          MUSIC_RUBY.tebyoushi,
          { text: 'でマーチの「タネ」を光らせよう！' },
          MUSIC_RUBY.shibuKyuufu,
          { text: 'の「ウン」でピタッと止まれるかな？' },
        ],
        'Light up the march seed with crisp hand claps! Can you freeze cleanly on every quarter rest?',
      ),
      targetAtoms: [
        'rhythm:quarter-pulse',
        'rhythm:quarter-rest',
        'rhythm:half-whole-sustain',
        'rhythm:beamed-eighths',
        'pitch:c4-open',
        'pitch:g4-open',
      ],
      rhythmExercise: {
        id: 'march-s1-rhythm',
        title: rubyText(
          [{ text: 'きらめきマーチ：' }, MUSIC_RUBY.tebyoushi, { text: 'パルス' }],
          'Prism March: Clap Pulse',
        ),
        subtitle: plainText(
          'タン・タタ・ウンで4小節クラップ',
          '4-bar march clap with rests & eighths',
        ),
        pillar: 'rhythm-reading',
        runner: 'mic-clap',
        modalities: ['clap-read', 'silent-valve'],
        stage: 1,
        meter: { beats: 4, beatType: 4 },
        tempoBpm: 100,
        writtenKey: 'C',
        transposeSemitones: 0,
        staffNotation: 'rhythm',
        throughLineId: 'sparkling-prism-march',
        skillAtomIds: [
          'rhythm:quarter-pulse',
          'rhythm:quarter-rest',
          'rhythm:half-whole-sustain',
          'rhythm:beamed-eighths',
        ],
        rhythmSyllablesJa: ['タン', 'タン', 'タタ', 'ウン', 'タン', 'タン', 'ターー'],
        rhythmCountsEn: ['1', '2', '3 &', '(4)', '1', '2', '3 - 4'],
        coachTip: rubyText(
          [
            { text: '「ウン」の' },
            MUSIC_RUBY.shibuKyuufu,
            { text: 'は手をパッと開くと、リズムがすごくきれいに決まるよ！' },
          ],
          'Open your palms cleanly on every quarter rest so you never clap through silence!',
        ),
        scoreHtml: `<music-staff notation="rhythm" meter="4/4">
  <music-measure meter="4/4">
    <music-tempo bpm="100" beat="quarter"></music-tempo>
    <music-rhythm duration="quarter"></music-rhythm>
    <music-rhythm duration="quarter"></music-rhythm>
    <music-rhythm duration="eighth"></music-rhythm>
    <music-rhythm duration="eighth"></music-rhythm>
    <music-rest duration="quarter"></music-rest>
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
          [
            { text: 'きらめきマーチ：' },
            { text: '開放', rt: 'かいほう' },
            { text: 'ド・ソのパルス' },
          ],
          'Prism March: Open C4–G4 Pulse',
        ),
        subtitle: rubyText(
          [MUSIC_RUBY.unshi, { text: ' 0（開放）だけでマーチにのろう' }],
          'Ride the march groove using open valves (0) only',
        ),
        pillar: 'trumpet-pitch',
        runner: 'trumpet-play',
        modalities: ['trumpet-mic', 'silent-valve'],
        stage: 1,
        meter: { beats: 4, beatType: 4 },
        tempoBpm: 100,
        writtenKey: 'C',
        transposeSemitones: -2,
        staffNotation: 'treble',
        throughLineId: 'sparkling-prism-march',
        skillAtomIds: ['pitch:c4-open', 'pitch:g4-open', 'staff:treble-c4-g4'],
        rhythmSyllablesJa: ['ターー', 'ウン', 'タン', 'ターー', 'ウン', 'ウン'],
        rhythmCountsEn: ['1 - 2', '(3)', '4', '1 - 2', '(3)', '(4)'],
        minWrittenPitch: 'C4',
        maxWrittenPitch: 'G4',
        coachTip: rubyText(
          [
            { text: 'ピストンは押さない「0」だけ！' },
            MUSIC_RUBY.kifu,
            { text: 'のド（' },
            MUSIC_RUBY.jitsuon,
            { text: 'B♭）をまっすぐな息で吹いてみよう。' },
          ],
          'All open (0) valves! Send steady, warm air through written C4 (Concert B♭) and G4 (Concert F).',
        ),
        scoreHtml: `<music-staff instrument="trumpet" clef="treble" key="C" meter="4/4">
  <music-measure meter="4/4">
    <music-tempo bpm="100" beat="quarter"></music-tempo>
    <music-dynamics level="mf"></music-dynamics>
    <music-note pitch="C4" duration="half"></music-note>
    <music-rest duration="quarter"></music-rest>
    <music-note pitch="C4" duration="quarter"></music-note>
  </music-measure>
  <music-measure>
    <music-note pitch="G4" duration="half"></music-note>
    <music-rest duration="half"></music-rest>
  </music-measure>
  <music-measure>
    <music-note pitch="G4" duration="quarter"></music-note>
    <music-note pitch="G4" duration="quarter"></music-note>
    <music-note pitch="C4" duration="half"></music-note>
  </music-measure>
  <music-measure end-bar="final">
    <music-note pitch="C4" duration="half"></music-note>
    <music-rest duration="half"></music-rest>
  </music-measure>
</music-staff>`,
      },
    },

    // =========================================================================
    // STAGE 2: First Spark (C4-G4 Core Notes + Half/Whole Rest Call-Response)
    // =========================================================================
    {
      stage: 2,
      name: STAGE_NAMES[2],
      storyBeat: rubyText(
        [
          { text: 'ドからソまでの5つの音で、きらめく' },
          { text: '応答', rt: 'おうとう' },
          { text: 'フレーズを奏でよう！' },
        ],
        'Unlock the first five notes (C4–G4) and trade bright call-and-response march answers!',
      ),
      targetAtoms: [
        'rhythm:half-whole-rest',
        'rhythm:beamed-eighths',
        'staff:treble-c4-g4',
        'pitch:d4-1-3',
        'pitch:e4-1-2',
        'pitch:f4-1',
        'intonation:d4-1-3-slide',
      ],
      rhythmExercise: {
        id: 'march-s2-rhythm',
        title: rubyText(
          [{ text: 'きらめきマーチ：休符とコール＆レスポンス' }],
          'Prism March: Rests & Call-Response',
        ),
        pillar: 'rhythm-reading',
        runner: 'mic-clap',
        modalities: ['clap-read', 'silent-valve'],
        stage: 2,
        meter: { beats: 4, beatType: 4 },
        tempoBpm: 100,
        writtenKey: 'C',
        transposeSemitones: 0,
        staffNotation: 'rhythm',
        throughLineId: 'sparkling-prism-march',
        skillAtomIds: ['rhythm:half-whole-rest', 'rhythm:beamed-eighths', 'rhythm:quarter-rest'],
        rhythmSyllablesJa: ['タン', 'タタ', 'ウン', 'ウン', 'タタ', 'タン', 'ターー'],
        rhythmCountsEn: ['1', '2 &', '(3 - 4)', '1 &', '2', '3 - 4'],
        coachTip: rubyText(
          [{ text: '二分休符（2拍お休み）のあいだも、心の中で「3・4」と数え続けよう！' }],
          'Keep silently counting "3, 4" through every half rest so your next entrance lands right on beat 1.',
        ),
        scoreHtml: `<music-staff notation="rhythm" meter="4/4">
  <music-measure meter="4/4">
    <music-tempo bpm="100" beat="quarter"></music-tempo>
    <music-rhythm duration="quarter"></music-rhythm>
    <music-rhythm duration="eighth"></music-rhythm>
    <music-rhythm duration="eighth"></music-rhythm>
    <music-rest duration="half"></music-rest>
  </music-measure>
  <music-measure>
    <music-rhythm duration="eighth"></music-rhythm>
    <music-rhythm duration="eighth"></music-rhythm>
    <music-rhythm duration="quarter"></music-rhythm>
    <music-rhythm duration="half"></music-rhythm>
  </music-measure>
  <music-measure>
    <music-rest duration="half"></music-rest>
    <music-rhythm duration="eighth"></music-rhythm>
    <music-rhythm duration="eighth"></music-rhythm>
    <music-rhythm duration="quarter"></music-rhythm>
  </music-measure>
  <music-measure end-bar="final">
    <music-rhythm duration="quarter"></music-rhythm>
    <music-rhythm duration="quarter"></music-rhythm>
    <music-rhythm duration="quarter"></music-rhythm>
    <music-rest duration="quarter"></music-rest>
  </music-measure>
</music-staff>`,
      },
      trumpetExercise: {
        id: 'march-s2-trumpet',
        title: plainText(
          'きらめきマーチ：ド〜ソのはじまりメロディ',
          'Prism March: C4–G4 First Spark',
        ),
        pillar: 'trumpet-pitch',
        runner: 'trumpet-play',
        modalities: ['trumpet-mic', 'silent-valve'],
        stage: 2,
        meter: { beats: 4, beatType: 4 },
        tempoBpm: 100,
        writtenKey: 'C',
        transposeSemitones: -2,
        staffNotation: 'treble',
        throughLineId: 'sparkling-prism-march',
        skillAtomIds: [
          'staff:treble-c4-g4',
          'pitch:d4-1-3',
          'pitch:e4-1-2',
          'pitch:f4-1',
          'intonation:d4-1-3-slide',
        ],
        minWrittenPitch: 'C4',
        maxWrittenPitch: 'G4',
        coachTip: rubyText(
          [
            { text: 'レ（' },
            MUSIC_RUBY.unshi,
            { text: ' 1-3）は少し高めになりやすいよ。口元をリラックスしてあたたかい音にしよう！' },
          ],
          'Written D4 (valves 1-3) tends to run slightly sharp—keep your air relaxed and warm!',
        ),
        scoreHtml: `<music-staff instrument="trumpet" clef="treble" key="C" meter="4/4">
  <music-measure meter="4/4">
    <music-tempo bpm="100" beat="quarter"></music-tempo>
    <music-dynamics level="mf"></music-dynamics>
    <music-note pitch="C4" duration="quarter"></music-note>
    <music-note pitch="D4" duration="quarter"></music-note>
    <music-note pitch="E4" duration="quarter"></music-note>
    <music-note pitch="G4" duration="quarter"></music-note>
  </music-measure>
  <music-measure>
    <music-note pitch="F4" duration="quarter"></music-note>
    <music-note pitch="E4" duration="quarter"></music-note>
    <music-note pitch="D4" duration="half"></music-note>
  </music-measure>
  <music-measure>
    <music-note pitch="E4" duration="eighth"></music-note>
    <music-note pitch="F4" duration="eighth"></music-note>
    <music-note pitch="G4" duration="quarter"></music-note>
    <music-note pitch="E4" duration="quarter"></music-note>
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
    // STAGE 3: Core Melody (Ties + Disappearing Metronome + 1-Octave C4-C5)
    // =========================================================================
    {
      stage: 3,
      name: STAGE_NAMES[3],
      storyBeat: rubyText(
        [
          {
            text: 'タイののばしと消えるメトロノームをクリアしたら、高いド（C5）まで一気にかけ上がろう！',
          },
        ],
        'Hold ties smoothly without re-tapping, keep your internal pulse steady, then soar up to high C5!',
      ),
      targetAtoms: [
        'rhythm:tie-across-beat',
        'rhythm:disappearing-metronome',
        'staff:treble-a4-c5',
        'pitch:a4-1-2',
        'pitch:b4-2',
        'pitch:c5-open',
        'partial:c4-g4-c5',
      ],
      rhythmExercise: {
        id: 'march-s3-rhythm',
        title: rubyText(
          [{ text: 'きらめきマーチ：タイ＆消えるメトロノーム' }],
          'Prism March: Ties & Silent Pulse',
        ),
        pillar: 'rhythm-reading',
        runner: 'sustain-pad',
        modalities: ['clap-read', 'silent-valve'],
        stage: 3,
        meter: { beats: 4, beatType: 4 },
        tempoBpm: 100,
        writtenKey: 'C',
        transposeSemitones: 0,
        staffNotation: 'rhythm',
        throughLineId: 'sparkling-prism-march',
        skillAtomIds: ['rhythm:tie-across-beat', 'rhythm:disappearing-metronome'],
        disappearingMetronome: {
          audibleBars: 2,
          silentBars: 2,
          startSilentAtMeasure: 2,
        },
        rhythmSyllablesJa: ['タン', 'ターー', 'タン', 'タタ', 'ターー', 'ウン'],
        rhythmCountsEn: ['1', '2 - 3', '4', '1 &', '2 - 3', '(4)'],
        coachTip: rubyText(
          [
            { text: 'タイでつながった2つ目の音はたたき直さず、そのまま押し続けよう！3' },
            MUSIC_RUBY.shousetsu,
            { text: '目からメトロノームが消えるよ。' },
          ],
          'Hold the pad through the tied note without re-tapping! The metronome mutes on bars 3–4—trust your inner beat.',
        ),
        scoreHtml: `<music-staff notation="rhythm" meter="4/4">
  <music-measure meter="4/4">
    <music-tempo bpm="100" beat="quarter"></music-tempo>
    <music-rhythm duration="quarter"></music-rhythm>
    <music-rhythm duration="quarter" tie="start"></music-rhythm>
    <music-rhythm duration="quarter" tie="end"></music-rhythm>
    <music-rhythm duration="quarter"></music-rhythm>
  </music-measure>
  <music-measure>
    <music-rhythm duration="eighth"></music-rhythm>
    <music-rhythm duration="eighth"></music-rhythm>
    <music-rhythm duration="quarter" tie="start"></music-rhythm>
    <music-rhythm duration="quarter" tie="end"></music-rhythm>
    <music-rest duration="quarter"></music-rest>
  </music-measure>
  <music-measure>
    <music-rhythm duration="quarter"></music-rhythm>
    <music-rhythm duration="eighth"></music-rhythm>
    <music-rhythm duration="eighth"></music-rhythm>
    <music-rhythm duration="half"></music-rhythm>
  </music-measure>
  <music-measure end-bar="final">
    <music-rhythm duration="quarter"></music-rhythm>
    <music-rhythm duration="quarter" tie="start"></music-rhythm>
    <music-rhythm duration="half" tie="end"></music-rhythm>
  </music-measure>
</music-staff>`,
      },
      trumpetExercise: {
        id: 'march-s3-trumpet',
        title: rubyText(
          [
            { text: 'きらめきマーチ：1オクターブの' },
            { text: '骨格', rt: 'こっかく' },
            { text: 'メロディ' },
          ],
          'Prism March: 1-Octave Core Melody',
        ),
        pillar: 'trumpet-pitch',
        runner: 'trumpet-play',
        modalities: ['trumpet-mic', 'silent-valve'],
        stage: 3,
        meter: { beats: 4, beatType: 4 },
        tempoBpm: 100,
        writtenKey: 'C',
        transposeSemitones: -2,
        staffNotation: 'treble',
        throughLineId: 'sparkling-prism-march',
        skillAtomIds: [
          'staff:treble-a4-c5',
          'pitch:a4-1-2',
          'pitch:b4-2',
          'pitch:c5-open',
          'partial:c4-g4-c5',
        ],
        minWrittenPitch: 'C4',
        maxWrittenPitch: 'C5',
        coachTip: rubyText(
          [
            { text: 'ソ（0）から高いド（0）は同じ開放の' },
            MUSIC_RUBY.baion,
            { text: '！息のスピードをスッと速くして明るく当てよう。' },
          ],
          'G4 to high C5 uses the same open (0) fingering—speed up your airstream cleanly instead of pressing the mouthpiece.',
        ),
        scoreHtml: `<music-staff instrument="trumpet" clef="treble" key="C" meter="4/4">
  <music-measure meter="4/4">
    <music-tempo bpm="100" beat="quarter"></music-tempo>
    <music-dynamics level="mf"></music-dynamics>
    <music-note pitch="C4" duration="quarter"></music-note>
    <music-note pitch="E4" duration="quarter"></music-note>
    <music-note pitch="G4" duration="quarter"></music-note>
    <music-note pitch="A4" duration="quarter"></music-note>
  </music-measure>
  <music-measure>
    <music-note pitch="G4" duration="half"></music-note>
    <music-note pitch="F4" duration="quarter"></music-note>
    <music-note pitch="D4" duration="quarter"></music-note>
  </music-measure>
  <music-measure>
    <music-note pitch="E4" duration="quarter"></music-note>
    <music-note pitch="G4" duration="quarter"></music-note>
    <music-note pitch="A4" duration="quarter"></music-note>
    <music-note pitch="B4" duration="quarter"></music-note>
  </music-measure>
  <music-measure>
    <music-note pitch="C5" duration="half"></music-note>
    <music-rest duration="half"></music-rest>
  </music-measure>
  <music-measure>
    <music-note pitch="C5" duration="quarter"></music-note>
    <music-note pitch="B4" duration="quarter"></music-note>
    <music-note pitch="A4" duration="quarter"></music-note>
    <music-note pitch="G4" duration="quarter"></music-note>
  </music-measure>
  <music-measure>
    <music-note pitch="F4" duration="quarter"></music-note>
    <music-note pitch="E4" duration="quarter"></music-note>
    <music-note pitch="D4" duration="half"></music-note>
  </music-measure>
  <music-measure>
    <music-note pitch="E4" duration="eighth"></music-note>
    <music-note pitch="F4" duration="eighth"></music-note>
    <music-note pitch="G4" duration="quarter"></music-note>
    <music-note pitch="A4" duration="quarter"></music-note>
    <music-note pitch="B4" duration="quarter"></music-note>
  </music-measure>
  <music-measure end-bar="final">
    <music-note pitch="C5" duration="half"></music-note>
    <music-rest duration="half"></music-rest>
  </music-measure>
</music-staff>`,
      },
    },

    // =========================================================================
    // STAGE 4: Transform Phrase (Dotted-Quarter + Eighth, Upbeat Rest, A3-D5)
    // =========================================================================
    {
      stage: 4,
      name: STAGE_NAMES[4],
      storyBeat: rubyText(
        [
          MUSIC_RUBY.futenshibuOnpu,
          { text: 'と' },
          MUSIC_RUBY.hachibuKyuufu,
          { text: 'の「' },
          MUSIC_RUBY.urabaku,
          { text: '」が加わって、いよいよへんしんテーマらしいはずむリズムになるよ！' },
        ],
        'Add dotted-quarter bounce, upbeat eighth rests, and sparkling accents for true transformation-theme energy!',
      ),
      targetAtoms: [
        'rhythm:dotted-quarter-eighth',
        'rhythm:upbeat-eighth-rest',
        'rhythm:dynamic-clap-contrast',
        'staff:ledger-a3-c4',
        'pitch:low-a3-b3',
        'pitch:d5-1',
        'articulation:staccato-tenuto',
      ],
      rhythmExercise: {
        id: 'march-s4-rhythm',
        title: rubyText(
          [{ text: 'きらめきマーチ：5線譜で' }, MUSIC_RUBY.futenshibuOnpu, { text: 'クラップ' }],
          'Prism March: 5-Line Dotted & Accent Clap',
        ),
        pillar: 'rhythm-reading',
        runner: 'mic-clap',
        modalities: ['clap-read', 'silent-valve'],
        stage: 4,
        meter: { beats: 4, beatType: 4 },
        tempoBpm: 100,
        writtenKey: 'C',
        transposeSemitones: 0,
        staffNotation: 'treble',
        throughLineId: 'sparkling-prism-march',
        skillAtomIds: [
          'rhythm:dotted-quarter-eighth',
          'rhythm:upbeat-eighth-rest',
          'rhythm:dynamic-clap-contrast',
        ],
        rhythmSyllablesJa: ['ターン', 'タ', 'ウンタ', 'タン', 'ターン', 'タ', 'ターー'],
        rhythmCountsEn: ['1 - 2', '&', '(3) &', '4', '1 - 2', '&', '3 - 4'],
        coachTip: rubyText(
          [
            { text: '5線譜の音の高さにつられず、' },
            MUSIC_RUBY.futenshibuOnpu,
            { text: 'とアクセント（＞）をハッキリ' },
            MUSIC_RUBY.tebyoushi,
            { text: 'しよう！' },
          ],
          'Read the rhythm right off the 5-line melody staff—make the p vs. f contrast and accents pop!',
        ),
        scoreHtml: `<music-staff instrument="trumpet" clef="treble" key="C" meter="4/4">
  <music-measure meter="4/4">
    <music-tempo bpm="100" beat="quarter"></music-tempo>
    <music-dynamics level="p"></music-dynamics>
    <music-note pitch="C4" duration="quarter" dots="1"></music-note>
    <music-note pitch="E4" duration="eighth"></music-note>
    <music-rest duration="eighth"></music-rest>
    <music-note pitch="G4" duration="eighth"></music-note>
    <music-note pitch="A4" duration="quarter"></music-note>
  </music-measure>
  <music-measure>
    <music-note pitch="G4" duration="quarter" dots="1"></music-note>
    <music-note pitch="F4" duration="eighth"></music-note>
    <music-note pitch="E4" duration="half"></music-note>
  </music-measure>
  <music-measure>
    <music-dynamics level="f"></music-dynamics>
    <music-note pitch="G4" duration="quarter" dots="1">
      <music-articulation type="accent"></music-articulation>
    </music-note>
    <music-note pitch="A4" duration="eighth"></music-note>
    <music-rest duration="eighth"></music-rest>
    <music-note pitch="B4" duration="eighth"></music-note>
    <music-note pitch="C5" duration="quarter">
      <music-articulation type="accent"></music-articulation>
    </music-note>
  </music-measure>
  <music-measure end-bar="final">
    <music-note pitch="C5" duration="half"></music-note>
    <music-rest duration="half"></music-rest>
  </music-measure>
</music-staff>`,
      },
      trumpetExercise: {
        id: 'march-s4-trumpet',
        title: plainText('きらめきマーチ：へんしんフレーズ', 'Prism March: Transform Phrase'),
        pillar: 'trumpet-pitch',
        runner: 'trumpet-play',
        modalities: ['trumpet-mic', 'silent-valve'],
        stage: 4,
        meter: { beats: 4, beatType: 4 },
        tempoBpm: 100,
        writtenKey: 'C',
        transposeSemitones: -2,
        staffNotation: 'treble',
        throughLineId: 'sparkling-prism-march',
        skillAtomIds: [
          'staff:ledger-a3-c4',
          'pitch:low-a3-b3',
          'pitch:d5-1',
          'articulation:staccato-tenuto',
          'rhythm:dotted-quarter-eighth',
        ],
        minWrittenPitch: 'A3',
        maxWrittenPitch: 'D5',
        coachTip: rubyText(
          [
            {
              text: '低いラ・シ（A3・B3）から元気よくジャンプ！スタッカートは短く軽やかに、テヌートはたっぷり吹こう。',
            },
          ],
          'Spring up from warm low A3–B3 into a bright D5 peak—keep staccato notes bouncy and tenuto notes full!',
        ),
        scoreHtml: `<music-staff instrument="trumpet" clef="treble" key="C" meter="4/4">
  <music-measure meter="4/4">
    <music-tempo bpm="100" beat="quarter"></music-tempo>
    <music-dynamics level="mf"></music-dynamics>
    <music-note pitch="A3" duration="eighth"></music-note>
    <music-note pitch="B3" duration="eighth"></music-note>
    <music-note pitch="C4" duration="quarter">
      <music-articulation type="staccato"></music-articulation>
    </music-note>
    <music-note pitch="E4" duration="quarter" dots="1"></music-note>
    <music-note pitch="G4" duration="eighth"></music-note>
  </music-measure>
  <music-measure>
    <music-note pitch="A4" duration="quarter">
      <music-articulation type="tenuto"></music-articulation>
    </music-note>
    <music-note pitch="G4" duration="quarter"></music-note>
    <music-note pitch="F4" duration="quarter"></music-note>
    <music-rest duration="quarter"></music-rest>
  </music-measure>
  <music-measure>
    <music-note pitch="G4" duration="quarter" dots="1"></music-note>
    <music-note pitch="A4" duration="eighth"></music-note>
    <music-note pitch="B4" duration="quarter">
      <music-articulation type="staccato"></music-articulation>
    </music-note>
    <music-note pitch="C5" duration="quarter">
      <music-articulation type="accent"></music-articulation>
    </music-note>
  </music-measure>
  <music-measure>
    <music-note pitch="D5" duration="half"></music-note>
    <music-note pitch="B4" duration="quarter"></music-note>
    <music-rest duration="quarter"></music-rest>
  </music-measure>
  <music-measure>
    <music-dynamics level="f"></music-dynamics>
    <music-note pitch="C5" duration="quarter" dots="1">
      <music-articulation type="accent"></music-articulation>
    </music-note>
    <music-note pitch="G4" duration="eighth"></music-note>
    <music-note pitch="A4" duration="quarter"></music-note>
    <music-note pitch="G4" duration="quarter"></music-note>
  </music-measure>
  <music-measure>
    <music-note pitch="F4" duration="eighth"></music-note>
    <music-note pitch="E4" duration="eighth"></music-note>
    <music-note pitch="D4" duration="quarter"></music-note>
    <music-note pitch="G4" duration="half">
      <music-articulation type="tenuto"></music-articulation>
    </music-note>
  </music-measure>
  <music-measure>
    <music-note pitch="A4" duration="quarter"></music-note>
    <music-note pitch="B4" duration="quarter"></music-note>
    <music-note pitch="C5" duration="quarter">
      <music-articulation type="staccato"></music-articulation>
    </music-note>
    <music-note pitch="D5" duration="quarter">
      <music-articulation type="accent"></music-articulation>
    </music-note>
  </music-measure>
  <music-measure end-bar="final">
    <music-note pitch="C5" duration="half"></music-note>
    <music-rest duration="half"></music-rest>
  </music-measure>
</music-staff>`,
      },
    },

    // =========================================================================
    // STAGE 5: Grand Finale (Roadmap 1./2. Volta + Triplet + 16-bar Concert Solo)
    // =========================================================================
    {
      stage: 5,
      name: STAGE_NAMES[5],
      storyBeat: rubyText(
        [
          { text: 'いよいよ' },
          { text: '本番', rt: 'ほんばん' },
          { text: '！1番カッコ・2番カッコと' },
          MUSIC_RUBY.sanrenpu,
          { text: 'を乗りこなして、プリズム・ステージを完成させよう！' },
        ],
        'It is showtime! Navigate the 1st/2nd endings and triplet fanfare to perform the complete Prism March solo!',
      ),
      targetAtoms: [
        'rhythm:triplet-fanfare',
        'roadmap:repeat-barline',
        'roadmap:volta-1-2',
        'pitch:e5-open-climax',
        'pitch:d5-1',
      ],
      rhythmExercise: {
        id: 'march-s5-rhythm',
        title: rubyText(
          [{ text: 'きらめきマーチ：' }, MUSIC_RUBY.sanrenpu, { text: '＆リピート地図' }],
          'Prism March: Triplet & Volta Roadmap',
        ),
        pillar: 'rhythm-reading',
        runner: 'roadmap-read',
        modalities: ['clap-read', 'silent-valve'],
        stage: 5,
        meter: { beats: 4, beatType: 4 },
        tempoBpm: 100,
        writtenKey: 'C',
        transposeSemitones: 0,
        staffNotation: 'rhythm',
        throughLineId: 'sparkling-prism-march',
        skillAtomIds: ['rhythm:triplet-fanfare', 'roadmap:repeat-barline', 'roadmap:volta-1-2'],
        rhythmSyllablesJa: ['タタタ', 'タン', 'ターン', 'タ', 'タン', 'ウン'],
        rhythmCountsEn: ['1 trip-let', '2', '3 - 4', '&', '1', '(2)'],
        coachTip: rubyText(
          [
            {
              text: '1回目は「1.」からリピート記号へジャンプ！2回目は「1.」を飛びこえて「2.」のフィナーレへ進もう。',
            },
          ],
          'On pass 1, take the 1st ending and jump back to the repeat sign; on pass 2, leap straight into the 2nd ending!',
        ),
        scoreHtml: `<music-staff notation="rhythm" meter="4/4">
  <music-measure meter="4/4" repeat-start>
    <music-tempo bpm="100" beat="quarter"></music-tempo>
    <music-tuplet actual="3" normal="2">
      <music-rhythm duration="eighth"></music-rhythm>
      <music-rhythm duration="eighth"></music-rhythm>
      <music-rhythm duration="eighth"></music-rhythm>
    </music-tuplet>
    <music-rhythm duration="quarter"></music-rhythm>
    <music-rhythm duration="quarter" dots="1"></music-rhythm>
    <music-rhythm duration="eighth"></music-rhythm>
  </music-measure>
  <music-measure>
    <music-rhythm duration="quarter"></music-rhythm>
    <music-rhythm duration="eighth"></music-rhythm>
    <music-rhythm duration="eighth"></music-rhythm>
    <music-rhythm duration="half"></music-rhythm>
  </music-measure>
  <music-measure ending="1" end-bar="repeat-end" repeat-count="1">
    <music-rhythm duration="quarter"></music-rhythm>
    <music-rhythm duration="quarter"></music-rhythm>
    <music-rhythm duration="quarter"></music-rhythm>
    <music-rest duration="quarter"></music-rest>
  </music-measure>
  <music-measure ending="2" end-bar="final">
    <music-tuplet actual="3" normal="2">
      <music-rhythm duration="eighth"></music-rhythm>
      <music-rhythm duration="eighth"></music-rhythm>
      <music-rhythm duration="eighth"></music-rhythm>
    </music-tuplet>
    <music-rhythm duration="quarter">
      <music-articulation type="accent"></music-articulation>
    </music-rhythm>
    <music-rhythm duration="half"></music-rhythm>
  </music-measure>
</music-staff>`,
      },
      trumpetExercise: {
        id: 'march-s5-trumpet',
        title: rubyText(
          [
            { text: 'きらめき☆プリズム・マーチ（フィナーレ' },
            { text: '本番', rt: 'ほんばん' },
            { text: '）' },
          ],
          'Sparkling Prism March (Grand Finale)',
        ),
        pillar: 'trumpet-pitch',
        runner: 'trumpet-play',
        modalities: ['trumpet-mic', 'silent-valve'],
        stage: 5,
        meter: { beats: 4, beatType: 4 },
        tempoBpm: 100,
        writtenKey: 'C',
        transposeSemitones: -2,
        staffNotation: 'treble',
        throughLineId: 'sparkling-prism-march',
        skillAtomIds: [
          'rhythm:triplet-fanfare',
          'roadmap:repeat-barline',
          'roadmap:volta-1-2',
          'pitch:e5-open-climax',
          'pitch:d5-1',
        ],
        minWrittenPitch: 'G3',
        maxWrittenPitch: 'E5',
        coachTip: rubyText(
          [
            {
              text: 'クライマックスの高いミ（E5・開放0）は短くキラキラと！吹いたあとはすぐ息を抜いてリラックスしよう。',
            },
          ],
          'Touch the high E5 climax lightly on open (0) with fast air, then relax into the final cadence!',
        ),
        scoreHtml: `<music-staff instrument="trumpet" clef="treble" key="C" meter="4/4">
  <music-measure meter="4/4" repeat-start>
    <music-tempo bpm="100" beat="quarter"></music-tempo>
    <music-dynamics level="mf"></music-dynamics>
    <music-note pitch="G3" duration="eighth"></music-note>
    <music-note pitch="C4" duration="eighth"></music-note>
    <music-note pitch="E4" duration="quarter">
      <music-articulation type="staccato"></music-articulation>
    </music-note>
    <music-note pitch="G4" duration="quarter" dots="1"></music-note>
    <music-note pitch="A4" duration="eighth"></music-note>
  </music-measure>
  <music-measure>
    <music-note pitch="G4" duration="quarter"></music-note>
    <music-note pitch="F4" duration="quarter"></music-note>
    <music-note pitch="D4" duration="half"></music-note>
  </music-measure>
  <music-measure>
    <music-note pitch="E4" duration="quarter"></music-note>
    <music-note pitch="G4" duration="quarter"></music-note>
    <music-note pitch="A4" duration="quarter"></music-note>
    <music-note pitch="B4" duration="quarter"></music-note>
  </music-measure>
  <music-measure>
    <music-note pitch="C5" duration="half"></music-note>
    <music-rest duration="half"></music-rest>
  </music-measure>
  <music-measure>
    <music-dynamics level="f"></music-dynamics>
    <music-tuplet actual="3" normal="2">
      <music-note pitch="G4" duration="eighth"></music-note>
      <music-note pitch="A4" duration="eighth"></music-note>
      <music-note pitch="B4" duration="eighth"></music-note>
    </music-tuplet>
    <music-note pitch="C5" duration="quarter">
      <music-articulation type="accent"></music-articulation>
    </music-note>
    <music-note pitch="D5" duration="quarter"></music-note>
    <music-note pitch="C5" duration="quarter"></music-note>
  </music-measure>
  <music-measure>
    <music-note pitch="B4" duration="quarter"></music-note>
    <music-note pitch="A4" duration="quarter"></music-note>
    <music-note pitch="G4" duration="half"></music-note>
  </music-measure>
  <music-measure ending="1" end-bar="repeat-end" repeat-count="1">
    <music-note pitch="A4" duration="quarter"></music-note>
    <music-note pitch="B4" duration="quarter"></music-note>
    <music-note pitch="G4" duration="quarter"></music-note>
    <music-rest duration="quarter"></music-rest>
  </music-measure>
  <music-measure ending="2">
    <music-note pitch="C5" duration="quarter"></music-note>
    <music-note pitch="D5" duration="quarter"></music-note>
    <music-note pitch="E5" duration="quarter">
      <music-articulation type="accent"></music-articulation>
    </music-note>
    <music-rest duration="quarter"></music-rest>
  </music-measure>
  <music-measure end-bar="final">
    <music-note pitch="D5" duration="quarter"></music-note>
    <music-note pitch="B4" duration="quarter"></music-note>
    <music-note pitch="C5" duration="half">
      <music-articulation type="tenuto"></music-articulation>
    </music-note>
  </music-measure>
</music-staff>`,
      },
    },
  ],
};
