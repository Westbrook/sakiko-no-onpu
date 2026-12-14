import type { BackingChordEvent, ThroughLineSong } from '@sakiko/pedagogy';
import { MUSIC_RUBY, plainText, rubyText, STAGE_NAMES } from '../copy.js';
import { TRACK_MOTIF_COLORS } from '../theme.js';

const FANFARE_CHORDS: readonly BackingChordEvent[] = [
  { measure: 1, beat: 1, durationBeats: 4, chordSymbol: 'Bb', concertMidiNotes: [58, 62, 65] },
  { measure: 2, beat: 1, durationBeats: 4, chordSymbol: 'Eb', concertMidiNotes: [51, 55, 58] },
  { measure: 3, beat: 1, durationBeats: 4, chordSymbol: 'F', concertMidiNotes: [53, 57, 60] },
  { measure: 4, beat: 1, durationBeats: 4, chordSymbol: 'Bb', concertMidiNotes: [58, 62, 65] },
  { measure: 5, beat: 1, durationBeats: 4, chordSymbol: 'Gm', concertMidiNotes: [55, 58, 62] },
  { measure: 6, beat: 1, durationBeats: 4, chordSymbol: 'Cm', concertMidiNotes: [48, 51, 55] },
  { measure: 7, beat: 1, durationBeats: 4, chordSymbol: 'F7', concertMidiNotes: [53, 57, 60, 63] },
  { measure: 8, beat: 1, durationBeats: 4, chordSymbol: 'Bb', concertMidiNotes: [58, 62, 65] },
];

export const DUET_COURAGE_FANFARE: ThroughLineSong = {
  id: 'duet-courage-fanfare',
  trackNumber: 2,
  title: rubyText(
    [{ text: 'ふたりの' }, { text: '勇気', rt: 'ゆうき' }, { text: 'ファンファーレ' }],
    'Duet Courage Fanfare',
  ),
  subtitle: rubyText(
    [
      { text: 'かけ合いが楽しい' },
      MUSIC_RUBY.baion,
      { text: 'ファンファーレ（' },
      MUSIC_RUBY.kifu,
      { text: ' C / ' },
      MUSIC_RUBY.jitsuon,
      { text: ' B♭）' },
    ],
    'Heroic call-and-response brass fanfare (Written C / Concert B♭)',
  ),
  motifColor: TRACK_MOTIF_COLORS.duetCourageFanfare,
  meter: { beats: 4, beatType: 4 },
  tempoBpm: 96,
  writtenKey: 'C',
  concertKey: 'Bb',
  transposeSemitones: -2,
  backingTrack: {
    style: 'heroic-fanfare',
    concertKey: 'Bb',
    tempoBpm: 96,
    meter: { beats: 4, beatType: 4 },
    chords: FANFARE_CHORDS,
  },
  stages: [
    // =========================================================================
    // STAGE 1: Pulse Seed
    // =========================================================================
    {
      stage: 1,
      name: STAGE_NAMES[1],
      storyBeat: rubyText(
        [
          { text: 'パートナーと呼吸を合わせる' },
          MUSIC_RUBY.tebyoushi,
          { text: 'ファンファーレ！休みとアタックをくっきり分けよう。' },
        ],
        'Lock in with your duet partner! Keep every fanfare clap crisp and every rest completely quiet.',
      ),
      targetAtoms: [
        'rhythm:quarter-pulse',
        'rhythm:half-whole-sustain',
        'rhythm:quarter-rest',
        'pitch:c4-open',
        'pitch:g4-open',
        'partial:open-c4-g4',
      ],
      rhythmExercise: {
        id: 'fanfare-s1-rhythm',
        title: rubyText(
          [{ text: '勇気ファンファーレ：かけ合い' }, MUSIC_RUBY.tebyoushi],
          'Courage Fanfare: Call-Response Claps',
        ),
        pillar: 'rhythm-reading',
        runner: 'mic-clap',
        modalities: ['clap-read', 'silent-valve'],
        stage: 1,
        meter: { beats: 4, beatType: 4 },
        tempoBpm: 96,
        writtenKey: 'C',
        transposeSemitones: 0,
        staffNotation: 'rhythm',
        throughLineId: 'duet-courage-fanfare',
        skillAtomIds: ['rhythm:quarter-pulse', 'rhythm:half-whole-sustain', 'rhythm:quarter-rest'],
        rhythmSyllablesJa: ['タン', 'タン', 'ターー', 'ウン', 'タン', 'ターー'],
        rhythmCountsEn: ['1', '2', '3 - 4', '(1)', '2', '3 - 4'],
        coachTip: rubyText(
          [
            { text: '2' },
            MUSIC_RUBY.shousetsu,
            { text: '目の頭は' },
            MUSIC_RUBY.shibuKyuufu,
            { text: 'の「ウン」！しっかり待ってから2拍目で入ろう。' },
          ],
          'Wait calmly through the beat-1 quarter rest in bar 2, then answer boldly on beat 2!',
        ),
        scoreHtml: `<music-staff notation="rhythm" meter="4/4">
  <music-measure meter="4/4">
    <music-tempo bpm="96" beat="quarter"></music-tempo>
    <music-rhythm duration="quarter"></music-rhythm>
    <music-rhythm duration="quarter"></music-rhythm>
    <music-rhythm duration="half"></music-rhythm>
  </music-measure>
  <music-measure>
    <music-rest duration="quarter"></music-rest>
    <music-rhythm duration="quarter"></music-rhythm>
    <music-rhythm duration="half"></music-rhythm>
  </music-measure>
  <music-measure>
    <music-rhythm duration="quarter"></music-rhythm>
    <music-rest duration="quarter"></music-rest>
    <music-rhythm duration="quarter"></music-rhythm>
    <music-rhythm duration="quarter"></music-rhythm>
  </music-measure>
  <music-measure end-bar="final">
    <music-rhythm duration="whole"></music-rhythm>
  </music-measure>
</music-staff>`,
      },
      trumpetExercise: {
        id: 'fanfare-s1-trumpet',
        title: rubyText(
          [{ text: '勇気ファンファーレ：ド・ソ' }, MUSIC_RUBY.baion, { text: 'コール' }],
          'Courage Fanfare: Open C4–G4 Call',
        ),
        pillar: 'trumpet-pitch',
        runner: 'trumpet-play',
        modalities: ['trumpet-mic', 'silent-valve'],
        stage: 1,
        meter: { beats: 4, beatType: 4 },
        tempoBpm: 96,
        writtenKey: 'C',
        transposeSemitones: -2,
        staffNotation: 'treble',
        throughLineId: 'duet-courage-fanfare',
        skillAtomIds: ['pitch:c4-open', 'pitch:g4-open', 'partial:open-c4-g4'],
        minWrittenPitch: 'C4',
        maxWrittenPitch: 'G4',
        coachTip: rubyText(
          [
            { text: 'ド（0）とソ（0）はどちらも開放の' },
            MUSIC_RUBY.baion,
            { text: 'だよ。息の勢いでスッと切り替えよう！' },
          ],
          'Both C4 and G4 are open (0)—use a smooth, focused airstream shift to jump cleanly between them!',
        ),
        scoreHtml: `<music-staff instrument="trumpet" clef="treble" key="C" meter="4/4">
  <music-measure meter="4/4">
    <music-tempo bpm="96" beat="quarter"></music-tempo>
    <music-dynamics level="mf"></music-dynamics>
    <music-note pitch="C4" duration="quarter"></music-note>
    <music-note pitch="C4" duration="quarter"></music-note>
    <music-note pitch="G4" duration="half"></music-note>
  </music-measure>
  <music-measure>
    <music-rest duration="quarter"></music-rest>
    <music-note pitch="G4" duration="quarter"></music-note>
    <music-note pitch="C4" duration="half"></music-note>
  </music-measure>
  <music-measure>
    <music-note pitch="C4" duration="half"></music-note>
    <music-note pitch="G4" duration="half"></music-note>
  </music-measure>
  <music-measure end-bar="final">
    <music-note pitch="G4" duration="half"></music-note>
    <music-rest duration="half"></music-rest>
  </music-measure>
</music-staff>`,
      },
    },

    // =========================================================================
    // STAGE 2: First Spark
    // =========================================================================
    {
      stage: 2,
      name: STAGE_NAMES[2],
      storyBeat: rubyText(
        [{ text: 'タタ・タンのファンファーレリズムと、ド〜ソの力強いアンサーを合わせよう！' }],
        'Combine crisp eighth-note fanfare bursts with bold C4–G4 duet answers!',
      ),
      targetAtoms: [
        'rhythm:beamed-eighths',
        'rhythm:half-whole-rest',
        'staff:treble-c4-g4',
        'pitch:d4-1-3',
        'pitch:e4-1-2',
        'pitch:f4-1',
        'partial:open-c4-g4',
      ],
      rhythmExercise: {
        id: 'fanfare-s2-rhythm',
        title: rubyText(
          [{ text: '勇気ファンファーレ：タタ・タンの合図' }],
          'Courage Fanfare: Eighth-Note Fanfare Signal',
        ),
        pillar: 'rhythm-reading',
        runner: 'mic-clap',
        modalities: ['clap-read', 'silent-valve'],
        stage: 2,
        meter: { beats: 4, beatType: 4 },
        tempoBpm: 96,
        writtenKey: 'C',
        transposeSemitones: 0,
        staffNotation: 'rhythm',
        throughLineId: 'duet-courage-fanfare',
        skillAtomIds: ['rhythm:beamed-eighths', 'rhythm:half-whole-rest'],
        rhythmSyllablesJa: ['タタ', 'タン', 'タタ', 'タン', 'ウン', 'ウン', 'ターー'],
        rhythmCountsEn: ['1 &', '2', '3 &', '4', '(1 - 2)', '3 - 4'],
        coachTip: rubyText(
          [
            {
              text: '「タタ」は転ばないように均等に！全休符・二分休符の静けさもカッコよく見せよう。',
            },
          ],
          'Keep your eighth-note pairs crisp and even—silence during the rests makes the next burst sound heroic!',
        ),
        scoreHtml: `<music-staff notation="rhythm" meter="4/4">
  <music-measure meter="4/4">
    <music-tempo bpm="96" beat="quarter"></music-tempo>
    <music-rhythm duration="eighth"></music-rhythm>
    <music-rhythm duration="eighth"></music-rhythm>
    <music-rhythm duration="quarter"></music-rhythm>
    <music-rhythm duration="eighth"></music-rhythm>
    <music-rhythm duration="eighth"></music-rhythm>
    <music-rhythm duration="quarter"></music-rhythm>
  </music-measure>
  <music-measure>
    <music-rest duration="half"></music-rest>
    <music-rhythm duration="half"></music-rhythm>
  </music-measure>
  <music-measure>
    <music-rhythm duration="quarter"></music-rhythm>
    <music-rhythm duration="eighth"></music-rhythm>
    <music-rhythm duration="eighth"></music-rhythm>
    <music-rhythm duration="half"></music-rhythm>
  </music-measure>
  <music-measure end-bar="final">
    <music-rhythm duration="eighth"></music-rhythm>
    <music-rhythm duration="eighth"></music-rhythm>
    <music-rhythm duration="quarter"></music-rhythm>
    <music-rest duration="half"></music-rest>
  </music-measure>
</music-staff>`,
      },
      trumpetExercise: {
        id: 'fanfare-s2-trumpet',
        title: plainText('勇気ファンファーレ：ふたりのアンサー', 'Courage Fanfare: Duet Answer'),
        pillar: 'trumpet-pitch',
        runner: 'trumpet-play',
        modalities: ['trumpet-mic', 'silent-valve'],
        stage: 2,
        meter: { beats: 4, beatType: 4 },
        tempoBpm: 96,
        writtenKey: 'C',
        transposeSemitones: -2,
        staffNotation: 'treble',
        throughLineId: 'duet-courage-fanfare',
        skillAtomIds: [
          'staff:treble-c4-g4',
          'pitch:d4-1-3',
          'pitch:e4-1-2',
          'pitch:f4-1',
          'partial:open-c4-g4',
        ],
        minWrittenPitch: 'C4',
        maxWrittenPitch: 'G4',
        coachTip: rubyText(
          [
            {
              text: '「タタ・タン」のタンギングを「トゥ・トゥ・ター」と軽くはっきり発音してみよう！',
            },
          ],
          'Use a crisp "tu-tu-tah" tongue articulation on the eighth-note fanfare leaps!',
        ),
        scoreHtml: `<music-staff instrument="trumpet" clef="treble" key="C" meter="4/4">
  <music-measure meter="4/4">
    <music-tempo bpm="96" beat="quarter"></music-tempo>
    <music-dynamics level="mf"></music-dynamics>
    <music-note pitch="C4" duration="eighth"></music-note>
    <music-note pitch="C4" duration="eighth"></music-note>
    <music-note pitch="G4" duration="quarter"></music-note>
    <music-note pitch="E4" duration="quarter"></music-note>
    <music-note pitch="G4" duration="quarter"></music-note>
  </music-measure>
  <music-measure>
    <music-note pitch="F4" duration="half"></music-note>
    <music-note pitch="E4" duration="quarter"></music-note>
    <music-note pitch="D4" duration="quarter"></music-note>
  </music-measure>
  <music-measure>
    <music-note pitch="E4" duration="eighth"></music-note>
    <music-note pitch="F4" duration="eighth"></music-note>
    <music-note pitch="G4" duration="quarter"></music-note>
    <music-note pitch="F4" duration="quarter"></music-note>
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
    // STAGE 3: Core Melody (Open Partials C4-G4-C5 & E4-A4)
    // =========================================================================
    {
      stage: 3,
      name: STAGE_NAMES[3],
      storyBeat: rubyText(
        [
          { text: 'ド→ソ→高いドの' },
          MUSIC_RUBY.baion,
          { text: 'ジャンプと、ミ→ラの同じ' },
          MUSIC_RUBY.unshi,
          { text: '（1-2）に挑戦しよう！' },
        ],
        'Master the open C4–G4–C5 brass fanfare arpeggio and the E4–A4 (1-2) partial leap!',
      ),
      targetAtoms: [
        'rhythm:tie-across-beat',
        'rhythm:disappearing-metronome',
        'partial:c4-g4-c5',
        'partial:e4-a4',
        'pitch:a4-1-2',
        'pitch:b4-2',
        'pitch:c5-open',
      ],
      rhythmExercise: {
        id: 'fanfare-s3-rhythm',
        title: rubyText(
          [{ text: '勇気ファンファーレ：タイのホールド＆体内テンポ' }],
          'Courage Fanfare: Tied Hold & Inner Pulse',
        ),
        pillar: 'rhythm-reading',
        runner: 'sustain-pad',
        modalities: ['clap-read', 'silent-valve'],
        stage: 3,
        meter: { beats: 4, beatType: 4 },
        tempoBpm: 96,
        writtenKey: 'C',
        transposeSemitones: 0,
        staffNotation: 'rhythm',
        throughLineId: 'duet-courage-fanfare',
        skillAtomIds: ['rhythm:tie-across-beat', 'rhythm:disappearing-metronome'],
        disappearingMetronome: {
          audibleBars: 2,
          silentBars: 2,
          startSilentAtMeasure: 2,
        },
        rhythmSyllablesJa: ['タタ', 'ターー', 'タン', 'タン', 'ターー', 'ウン'],
        rhythmCountsEn: ['1 &', '2 - 3', '4', '1', '2 - 3', '(4)'],
        coachTip: rubyText(
          [{ text: '2拍目から3拍目を結ぶタイは、途中で離さずしっかり2拍ぶん伸ばそう！' }],
          'Keep holding smoothly across the beat 2–3 tie, even when the metronome goes silent on bars 3–4!',
        ),
        scoreHtml: `<music-staff notation="rhythm" meter="4/4">
  <music-measure meter="4/4">
    <music-tempo bpm="96" beat="quarter"></music-tempo>
    <music-rhythm duration="eighth"></music-rhythm>
    <music-rhythm duration="eighth"></music-rhythm>
    <music-rhythm duration="quarter" tie="start"></music-rhythm>
    <music-rhythm duration="quarter" tie="end"></music-rhythm>
    <music-rhythm duration="quarter"></music-rhythm>
  </music-measure>
  <music-measure>
    <music-rhythm duration="quarter"></music-rhythm>
    <music-rhythm duration="quarter" tie="start"></music-rhythm>
    <music-rhythm duration="quarter" tie="end"></music-rhythm>
    <music-rest duration="quarter"></music-rest>
  </music-measure>
  <music-measure>
    <music-rhythm duration="eighth"></music-rhythm>
    <music-rhythm duration="eighth"></music-rhythm>
    <music-rhythm duration="quarter"></music-rhythm>
    <music-rhythm duration="quarter" tie="start"></music-rhythm>
    <music-rhythm duration="quarter" tie="end"></music-rhythm>
  </music-measure>
  <music-measure end-bar="final">
    <music-rhythm duration="half"></music-rhythm>
    <music-rest duration="half"></music-rest>
  </music-measure>
</music-staff>`,
      },
      trumpetExercise: {
        id: 'fanfare-s3-trumpet',
        title: rubyText(
          [{ text: '勇気ファンファーレ：' }, MUSIC_RUBY.baion, { text: 'アーチ' }],
          'Courage Fanfare: Open-Partial Arch',
        ),
        pillar: 'trumpet-pitch',
        runner: 'trumpet-play',
        modalities: ['trumpet-mic', 'silent-valve'],
        stage: 3,
        meter: { beats: 4, beatType: 4 },
        tempoBpm: 96,
        writtenKey: 'C',
        transposeSemitones: -2,
        staffNotation: 'treble',
        throughLineId: 'duet-courage-fanfare',
        skillAtomIds: [
          'partial:c4-g4-c5',
          'partial:e4-a4',
          'pitch:a4-1-2',
          'pitch:b4-2',
          'pitch:c5-open',
        ],
        minWrittenPitch: 'C4',
        maxWrittenPitch: 'C5',
        coachTip: rubyText(
          [
            {
              text: 'ミ（1-2）からラ（1-2）も、ド・ソ・高いド（0）も、頭の中で先に音の高さを歌ってから吹くとバッチリ当たるよ！',
            },
          ],
          'Hear the next partial in your mind before you blow—both C4–G4–C5 (0) and E4–A4 (1-2) lock right in!',
        ),
        scoreHtml: `<music-staff instrument="trumpet" clef="treble" key="C" meter="4/4">
  <music-measure meter="4/4">
    <music-tempo bpm="96" beat="quarter"></music-tempo>
    <music-dynamics level="mf"></music-dynamics>
    <music-note pitch="C4" duration="quarter"></music-note>
    <music-note pitch="G4" duration="quarter"></music-note>
    <music-note pitch="C5" duration="half"></music-note>
  </music-measure>
  <music-measure>
    <music-note pitch="A4" duration="quarter"></music-note>
    <music-note pitch="F4" duration="quarter"></music-note>
    <music-note pitch="G4" duration="half"></music-note>
  </music-measure>
  <music-measure>
    <music-note pitch="E4" duration="quarter"></music-note>
    <music-note pitch="A4" duration="quarter"></music-note>
    <music-note pitch="G4" duration="quarter"></music-note>
    <music-note pitch="F4" duration="quarter"></music-note>
  </music-measure>
  <music-measure>
    <music-note pitch="E4" duration="half"></music-note>
    <music-rest duration="half"></music-rest>
  </music-measure>
  <music-measure>
    <music-note pitch="G4" duration="eighth"></music-note>
    <music-note pitch="G4" duration="eighth"></music-note>
    <music-note pitch="C5" duration="quarter"></music-note>
    <music-note pitch="B4" duration="quarter"></music-note>
    <music-note pitch="A4" duration="quarter"></music-note>
  </music-measure>
  <music-measure>
    <music-note pitch="G4" duration="quarter"></music-note>
    <music-note pitch="F4" duration="quarter"></music-note>
    <music-note pitch="E4" duration="half"></music-note>
  </music-measure>
  <music-measure>
    <music-note pitch="D4" duration="quarter"></music-note>
    <music-note pitch="G4" duration="quarter"></music-note>
    <music-note pitch="B4" duration="quarter"></music-note>
    <music-note pitch="A4" duration="quarter"></music-note>
  </music-measure>
  <music-measure end-bar="final">
    <music-note pitch="C5" duration="half"></music-note>
    <music-rest duration="half"></music-rest>
  </music-measure>
</music-staff>`,
      },
    },

    // =========================================================================
    // STAGE 4: Transform Phrase (p vs f Dynamic Call-Response + A3-D5)
    // =========================================================================
    {
      stage: 4,
      name: STAGE_NAMES[4],
      storyBeat: rubyText(
        [
          { text: '静かな p から元気な f へ！' },
          MUSIC_RUBY.kyoujaku,
          { text: 'と' },
          MUSIC_RUBY.futenshibuOnpu,
          { text: 'で、ふたりの勇気が重なる瞬間を描こう。' },
        ],
        'Contrast gentle p whispers with bold f fanfare answers, adding dotted-quarter drive and warm A3–D5 range!',
      ),
      targetAtoms: [
        'rhythm:dotted-quarter-eighth',
        'rhythm:upbeat-eighth-rest',
        'rhythm:dynamic-clap-contrast',
        'pitch:low-a3-b3',
        'pitch:d5-1',
        'articulation:staccato-tenuto',
      ],
      rhythmExercise: {
        id: 'fanfare-s4-rhythm',
        title: rubyText(
          [
            { text: '勇気ファンファーレ：' },
            MUSIC_RUBY.kyoujaku,
            { text: '＆' },
            MUSIC_RUBY.urabaku,
            { text: 'クラップ' },
          ],
          'Courage Fanfare: Dynamic & Upbeat Claps',
        ),
        pillar: 'rhythm-reading',
        runner: 'mic-clap',
        modalities: ['clap-read', 'silent-valve'],
        stage: 4,
        meter: { beats: 4, beatType: 4 },
        tempoBpm: 96,
        writtenKey: 'C',
        transposeSemitones: 0,
        staffNotation: 'treble',
        throughLineId: 'duet-courage-fanfare',
        skillAtomIds: [
          'rhythm:dotted-quarter-eighth',
          'rhythm:upbeat-eighth-rest',
          'rhythm:dynamic-clap-contrast',
        ],
        rhythmSyllablesJa: ['ターン', 'タ', 'タン', 'ウン', 'ウンタ', 'タン', 'ターー'],
        rhythmCountsEn: ['1 - 2', '&', '3', '(4)', '(1) &', '2', '3 - 4'],
        coachTip: rubyText(
          [{ text: 'p は指先でやさしく、f とアクセント（＞）は手のひら全体でキラキラ鳴らそう！' }],
          'Clap softly with fingertips on p, then open up with bright full-palm claps on f and accents!',
        ),
        scoreHtml: `<music-staff instrument="trumpet" clef="treble" key="C" meter="4/4">
  <music-measure meter="4/4">
    <music-tempo bpm="96" beat="quarter"></music-tempo>
    <music-dynamics level="p"></music-dynamics>
    <music-note pitch="C4" duration="quarter" dots="1"></music-note>
    <music-note pitch="G4" duration="eighth"></music-note>
    <music-note pitch="E4" duration="quarter"></music-note>
    <music-rest duration="quarter"></music-rest>
  </music-measure>
  <music-measure>
    <music-dynamics level="f"></music-dynamics>
    <music-rest duration="eighth"></music-rest>
    <music-note pitch="G4" duration="eighth">
      <music-articulation type="accent"></music-articulation>
    </music-note>
    <music-note pitch="A4" duration="quarter"></music-note>
    <music-note pitch="C5" duration="half">
      <music-articulation type="accent"></music-articulation>
    </music-note>
  </music-measure>
  <music-measure>
    <music-dynamics level="p"></music-dynamics>
    <music-note pitch="A4" duration="quarter" dots="1"></music-note>
    <music-note pitch="G4" duration="eighth"></music-note>
    <music-note pitch="F4" duration="quarter"></music-note>
    <music-rest duration="quarter"></music-rest>
  </music-measure>
  <music-measure end-bar="final">
    <music-dynamics level="f"></music-dynamics>
    <music-note pitch="G4" duration="quarter">
      <music-articulation type="accent"></music-articulation>
    </music-note>
    <music-note pitch="B4" duration="quarter"></music-note>
    <music-note pitch="C5" duration="half">
      <music-articulation type="accent"></music-articulation>
    </music-note>
  </music-measure>
</music-staff>`,
      },
      trumpetExercise: {
        id: 'fanfare-s4-trumpet',
        title: plainText('勇気ファンファーレ：へんしんコール', 'Courage Fanfare: Transform Call'),
        pillar: 'trumpet-pitch',
        runner: 'trumpet-play',
        modalities: ['trumpet-mic', 'silent-valve'],
        stage: 4,
        meter: { beats: 4, beatType: 4 },
        tempoBpm: 96,
        writtenKey: 'C',
        transposeSemitones: -2,
        staffNotation: 'treble',
        throughLineId: 'duet-courage-fanfare',
        skillAtomIds: [
          'pitch:low-a3-b3',
          'pitch:d5-1',
          'articulation:staccato-tenuto',
          'rhythm:dotted-quarter-eighth',
        ],
        minWrittenPitch: 'A3',
        maxWrittenPitch: 'D5',
        coachTip: rubyText(
          [{ text: '高いレ（D5・1番ピストン）は力まず、お腹の支えでまっすぐ響かせよう！' }],
          'Support high D5 (valve 1) with steady core breath instead of mouthpiece pressure!',
        ),
        scoreHtml: `<music-staff instrument="trumpet" clef="treble" key="C" meter="4/4">
  <music-measure meter="4/4">
    <music-tempo bpm="96" beat="quarter"></music-tempo>
    <music-dynamics level="mf"></music-dynamics>
    <music-note pitch="A3" duration="quarter"></music-note>
    <music-note pitch="C4" duration="quarter"></music-note>
    <music-note pitch="G4" duration="quarter" dots="1">
      <music-articulation type="tenuto"></music-articulation>
    </music-note>
    <music-note pitch="E4" duration="eighth"></music-note>
  </music-measure>
  <music-measure>
    <music-note pitch="F4" duration="quarter">
      <music-articulation type="staccato"></music-articulation>
    </music-note>
    <music-note pitch="A4" duration="quarter"></music-note>
    <music-note pitch="G4" duration="half"></music-note>
  </music-measure>
  <music-measure>
    <music-note pitch="B3" duration="quarter"></music-note>
    <music-note pitch="D4" duration="quarter"></music-note>
    <music-note pitch="G4" duration="quarter" dots="1"></music-note>
    <music-note pitch="B4" duration="eighth"></music-note>
  </music-measure>
  <music-measure>
    <music-note pitch="C5" duration="half">
      <music-articulation type="tenuto"></music-articulation>
    </music-note>
    <music-rest duration="half"></music-rest>
  </music-measure>
  <music-measure>
    <music-dynamics level="f"></music-dynamics>
    <music-note pitch="G4" duration="quarter" dots="1">
      <music-articulation type="accent"></music-articulation>
    </music-note>
    <music-note pitch="A4" duration="eighth"></music-note>
    <music-note pitch="B4" duration="quarter"></music-note>
    <music-note pitch="C5" duration="quarter"></music-note>
  </music-measure>
  <music-measure>
    <music-note pitch="D5" duration="half">
      <music-articulation type="accent"></music-articulation>
    </music-note>
    <music-note pitch="C5" duration="quarter"></music-note>
    <music-note pitch="A4" duration="quarter"></music-note>
  </music-measure>
  <music-measure>
    <music-note pitch="G4" duration="quarter">
      <music-articulation type="staccato"></music-articulation>
    </music-note>
    <music-note pitch="A4" duration="quarter">
      <music-articulation type="staccato"></music-articulation>
    </music-note>
    <music-note pitch="B4" duration="half"></music-note>
  </music-measure>
  <music-measure end-bar="final">
    <music-note pitch="C5" duration="half"></music-note>
    <music-rest duration="half"></music-rest>
  </music-measure>
</music-staff>`,
      },
    },

    // =========================================================================
    // STAGE 5: Grand Finale
    // =========================================================================
    {
      stage: 5,
      name: STAGE_NAMES[5],
      storyBeat: rubyText(
        [
          { text: 'キラキラの' },
          MUSIC_RUBY.sanrenpu,
          { text: 'ファンファーレでフィナーレ！低いソから高いミまで堂々と響かせよう！' },
        ],
        'Deliver the heroic triplet brass fanfare from resonant G3 up to the sparkling E5 summit!',
      ),
      targetAtoms: [
        'rhythm:triplet-fanfare',
        'roadmap:repeat-barline',
        'roadmap:volta-1-2',
        'pitch:e5-open-climax',
        'partial:c4-g4-c5',
      ],
      rhythmExercise: {
        id: 'fanfare-s5-rhythm',
        title: rubyText(
          [{ text: '勇気ファンファーレ：' }, MUSIC_RUBY.sanrenpu, { text: '＆1・2番カッコ地図' }],
          'Courage Fanfare: Triplet & Volta Roadmap',
        ),
        pillar: 'rhythm-reading',
        runner: 'roadmap-read',
        modalities: ['clap-read', 'silent-valve'],
        stage: 5,
        meter: { beats: 4, beatType: 4 },
        tempoBpm: 96,
        writtenKey: 'C',
        transposeSemitones: 0,
        staffNotation: 'rhythm',
        throughLineId: 'duet-courage-fanfare',
        skillAtomIds: ['rhythm:triplet-fanfare', 'roadmap:repeat-barline', 'roadmap:volta-1-2'],
        rhythmSyllablesJa: ['タタタ', 'ターー', 'タタタ', 'タン', 'ウン'],
        rhythmCountsEn: ['1 trip-let', '2 - 3', '4 trip-let', '1', '(2)'],
        coachTip: rubyText(
          [
            MUSIC_RUBY.sanrenpu,
            {
              text: 'は「1-2-3」と3つを均等に！リピートのあと2番カッコへ迷わず進めるかチェックしよう。',
            },
          ],
          'Keep every triplet evenly spaced ("1-trip-let") and track the 1st/2nd ending jump with your eyes ahead!',
        ),
        scoreHtml: `<music-staff notation="rhythm" meter="4/4">
  <music-measure meter="4/4" repeat-start>
    <music-tempo bpm="96" beat="quarter"></music-tempo>
    <music-tuplet actual="3" normal="2">
      <music-rhythm duration="eighth"></music-rhythm>
      <music-rhythm duration="eighth"></music-rhythm>
      <music-rhythm duration="eighth"></music-rhythm>
    </music-tuplet>
    <music-rhythm duration="quarter"></music-rhythm>
    <music-rhythm duration="half"></music-rhythm>
  </music-measure>
  <music-measure>
    <music-rhythm duration="quarter" dots="1"></music-rhythm>
    <music-rhythm duration="eighth"></music-rhythm>
    <music-tuplet actual="3" normal="2">
      <music-rhythm duration="eighth"></music-rhythm>
      <music-rhythm duration="eighth"></music-rhythm>
      <music-rhythm duration="eighth"></music-rhythm>
    </music-tuplet>
    <music-rhythm duration="quarter"></music-rhythm>
  </music-measure>
  <music-measure ending="1" end-bar="repeat-end" repeat-count="1">
    <music-rhythm duration="half"></music-rhythm>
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
    <music-rhythm duration="half">
      <music-articulation type="accent"></music-articulation>
    </music-rhythm>
  </music-measure>
</music-staff>`,
      },
      trumpetExercise: {
        id: 'fanfare-s5-trumpet',
        title: rubyText(
          [
            { text: 'ふたりの勇気ファンファーレ（フィナーレ' },
            { text: '本番', rt: 'ほんばん' },
            { text: '）' },
          ],
          'Duet Courage Fanfare (Grand Finale)',
        ),
        pillar: 'trumpet-pitch',
        runner: 'trumpet-play',
        modalities: ['trumpet-mic', 'silent-valve'],
        stage: 5,
        meter: { beats: 4, beatType: 4 },
        tempoBpm: 96,
        writtenKey: 'C',
        transposeSemitones: -2,
        staffNotation: 'treble',
        throughLineId: 'duet-courage-fanfare',
        skillAtomIds: [
          'rhythm:triplet-fanfare',
          'roadmap:repeat-barline',
          'roadmap:volta-1-2',
          'pitch:e5-open-climax',
          'partial:c4-g4-c5',
        ],
        minWrittenPitch: 'G3',
        maxWrittenPitch: 'E5',
        coachTip: rubyText(
          [
            { text: 'ラストの C4→G4→C5→E5 はすべて開放（0）の輝く' },
            MUSIC_RUBY.baion,
            { text: '！息をまっすぐ遠くに届けてフィニッシュしよう！' },
          ],
          'The final C4–G4–C5–E5 fanfare is pure open (0) harmonic brass brilliance—project your air all the way to the back of the hall!',
        ),
        scoreHtml: `<music-staff instrument="trumpet" clef="treble" key="C" meter="4/4">
  <music-measure meter="4/4" repeat-start>
    <music-tempo bpm="96" beat="quarter"></music-tempo>
    <music-dynamics level="f"></music-dynamics>
    <music-tuplet actual="3" normal="2">
      <music-note pitch="C4" duration="eighth"></music-note>
      <music-note pitch="E4" duration="eighth"></music-note>
      <music-note pitch="G4" duration="eighth"></music-note>
    </music-tuplet>
    <music-note pitch="C5" duration="quarter">
      <music-articulation type="accent"></music-articulation>
    </music-note>
    <music-note pitch="G4" duration="half"></music-note>
  </music-measure>
  <music-measure>
    <music-note pitch="A4" duration="quarter" dots="1"></music-note>
    <music-note pitch="G4" duration="eighth"></music-note>
    <music-note pitch="F4" duration="quarter"></music-note>
    <music-note pitch="E4" duration="quarter"></music-note>
  </music-measure>
  <music-measure>
    <music-note pitch="D4" duration="quarter"></music-note>
    <music-note pitch="G3" duration="quarter"></music-note>
    <music-note pitch="G4" duration="half"></music-note>
  </music-measure>
  <music-measure>
    <music-note pitch="E4" duration="half"></music-note>
    <music-rest duration="half"></music-rest>
  </music-measure>
  <music-measure>
    <music-note pitch="C4" duration="quarter"></music-note>
    <music-note pitch="G4" duration="quarter"></music-note>
    <music-note pitch="C5" duration="quarter"></music-note>
    <music-note pitch="D5" duration="quarter"></music-note>
  </music-measure>
  <music-measure>
    <music-note pitch="C5" duration="quarter" dots="1"></music-note>
    <music-note pitch="B4" duration="eighth"></music-note>
    <music-note pitch="A4" duration="half"></music-note>
  </music-measure>
  <music-measure ending="1" end-bar="repeat-end" repeat-count="1">
    <music-note pitch="G4" duration="quarter"></music-note>
    <music-note pitch="B4" duration="quarter"></music-note>
    <music-note pitch="G4" duration="quarter"></music-note>
    <music-rest duration="quarter"></music-rest>
  </music-measure>
  <music-measure ending="2">
    <music-tuplet actual="3" normal="2">
      <music-note pitch="G4" duration="eighth"></music-note>
      <music-note pitch="C5" duration="eighth"></music-note>
      <music-note pitch="D5" duration="eighth"></music-note>
    </music-tuplet>
    <music-note pitch="E5" duration="quarter">
      <music-articulation type="accent"></music-articulation>
    </music-note>
    <music-note pitch="C5" duration="quarter"></music-note>
    <music-rest duration="quarter"></music-rest>
  </music-measure>
  <music-measure end-bar="final">
    <music-note pitch="G4" duration="quarter"></music-note>
    <music-note pitch="B4" duration="quarter"></music-note>
    <music-note pitch="C5" duration="half">
      <music-articulation type="accent"></music-articulation>
    </music-note>
  </music-measure>
</music-staff>`,
      },
    },
  ],
};
