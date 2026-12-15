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
    [{ text: 'ピポンと' }, { text: '勇気', rt: 'ゆうき' }, { text: 'デュエット' }],
    'Duet with Pipon',
  ),
  subtitle: rubyText(
    [
      { text: '【' },
      { text: '基礎', rt: 'きそ' },
      { text: '】プリズムの' },
      { text: '妖精', rt: 'ようせい' },
      { text: 'ピポンとかけ合う1オクターブ（C4–C5）ファンファーレ（' },
      MUSIC_RUBY.kifu,
      { text: ' C / ' },
      MUSIC_RUBY.jitsuon,
      { text: ' B♭）' },
    ],
    'Elementary • Call-and-response brass duet with your prism fairy partner Pipon across C4–C5 (Written C / Concert B♭)',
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
    // STAGE 1: Call-and-Response Claps with Pipon (Quarter & Half Rests)
    // =========================================================================
    {
      stage: 1,
      name: STAGE_NAMES[1],
      storyBeat: rubyText(
        [
          { text: '【' },
          { text: '基礎', rt: 'きそ' },
          { text: '】プリズムの' },
          { text: '妖精', rt: 'ようせい' },
          { text: 'ピポンがブラスで呼びかけるよ！休符でピポンの声を聞いて、元気に返事をしよう。' },
        ],
        'Elementary • Your prism fairy partner Pipon plays the brass call—listen during the rests and answer back in rhythm!',
      ),
      targetAtoms: [
        'rhythm:quarter-pulse',
        'rhythm:half-whole-sustain',
        'rhythm:quarter-rest',
        'rhythm:half-whole-rest',
        'pitch:c4-open',
        'pitch:g4-open',
      ],
      rhythmExercise: {
        id: 'fanfare-s1-rhythm',
        title: rubyText(
          [
            { text: 'ピポンとかけ' },
            { text: '合', rt: 'あ' },
            { text: 'い' },
            MUSIC_RUBY.tebyoushi,
          ],
          'Duet with Pipon: Call-Response Claps',
        ),
        subtitle: plainText(
          'ピポンの呼びかけに休符をはさんで答えよう',
          'Answer Pipon cleanly across quarter and half rests',
        ),
        pillar: 'rhythm-reading',
        runner: 'mic-clap',
        modalities: ['clap-read'],
        stage: 1,
        meter: { beats: 4, beatType: 4 },
        tempoBpm: 96,
        writtenKey: 'C',
        transposeSemitones: 0,
        staffNotation: 'rhythm',
        throughLineId: 'duet-courage-fanfare',
        skillAtomIds: [
          'rhythm:quarter-pulse',
          'rhythm:half-whole-sustain',
          'rhythm:quarter-rest',
          'rhythm:half-whole-rest',
        ],
        rhythmSyllablesJa: ['タン', 'タン', 'ターー', 'ウン', 'ウン', 'タン', 'タン'],
        rhythmCountsEn: ['1', '2', '3 - 4', '(1 - 2)', '3', '4'],
        coachTip: rubyText(
          [
            MUSIC_RUBY.nibuKyuufu,
            { text: 'のあいだはピポンのパート！しっかり' },
            { text: '数', rt: 'かぞ' },
            { text: 'えてから' },
            { text: '3拍目', rt: 'さんぱくめ' },
            { text: 'でバッチリ' },
            { text: '返事', rt: 'へんじ' },
            { text: 'をしよう。' },
          ],
          'Pipon plays during the half rest! Count "1, 2" calmly and jump in with your answer on beat 3!',
        ),
        scoreHtml: `<music-staff notation="rhythm" meter="4/4">
  <music-measure meter="4/4">
    <music-tempo bpm="96" beat="quarter"></music-tempo>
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
    <music-rhythm duration="quarter"></music-rhythm>
    <music-rhythm duration="quarter"></music-rhythm>
  </music-measure>
  <music-measure end-bar="final">
    <music-rhythm duration="half"></music-rhythm>
    <music-rest duration="half"></music-rest>
  </music-measure>
</music-staff>`,
      },
      trumpetExercise: {
        id: 'fanfare-s1-trumpet',
        title: rubyText(
          [{ text: 'ピポンとド・ソのあいさつコール' }],
          'Duet with Pipon: Open C4–G4 Greeting',
        ),
        pillar: 'trumpet-pitch',
        runner: 'trumpet-play',
        modalities: ['trumpet-mic'],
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
            { text: 'ド（0）とソ（0）はどちらも' },
            { text: '開放', rt: 'かいほう' },
            { text: 'の' },
            MUSIC_RUBY.baion,
            { text: '！ピポンの' },
            { text: '合図', rt: 'あいず' },
            { text: 'に' },
            { text: '合', rt: 'あ' },
            { text: 'わせて' },
            { text: '息', rt: 'いき' },
            { text: 'のスピードで' },
            { text: '切', rt: 'き' },
            { text: 'り' },
            { text: '替', rt: 'か' },
            { text: 'えよう。' },
          ],
          'Both C4 and G4 are open (0)—shift your airstream smoothly to trade calls with Pipon!',
        ),
        coachTipNoFingerings: rubyText(
          [
            { text: 'ドとソは' },
            { text: '同', rt: 'おな' },
            { text: 'じ' },
            { text: '響', rt: 'ひび' },
            { text: 'きの' },
            MUSIC_RUBY.baion,
            { text: 'ペア！ピポンの' },
            { text: '合図', rt: 'あいず' },
            { text: 'に' },
            { text: '合', rt: 'あ' },
            { text: 'わせて' },
            { text: '息', rt: 'いき' },
            { text: 'のスピードで' },
            { text: '切', rt: 'き' },
            { text: 'り' },
            { text: '替', rt: 'か' },
            { text: 'えよう。' },
          ],
          'C4 and G4 share a bright harmonic leap—shift your airstream smoothly to trade calls with Pipon!',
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
    <music-rest duration="half"></music-rest>
    <music-note pitch="G4" duration="quarter"></music-note>
    <music-note pitch="C4" duration="quarter"></music-note>
  </music-measure>
  <music-measure>
    <music-note pitch="C4" duration="half"></music-note>
    <music-note pitch="G4" duration="half"></music-note>
  </music-measure>
  <music-measure end-bar="final">
    <music-note pitch="C4" duration="half"></music-note>
    <music-rest duration="half"></music-rest>
  </music-measure>
</music-staff>`,
      },
    },

    // =========================================================================
    // STAGE 2: Open-Valve Harmonic Call-and-Response (C4 ↔ G4) with Pipon
    // =========================================================================
    {
      stage: 2,
      name: STAGE_NAMES[2],
      storyBeat: rubyText(
        [
          { text: 'ピポンのファンファーレに「タタ・タン」で応答！ド↔ソの開放' },
          MUSIC_RUBY.baion,
          { text: 'ジャンプを気持ちよく決めよう。' },
        ],
        'Trade crisp eighth-note calls with Pipon and master the open-valve C4 ↔ G4 harmonic leap!',
      ),
      storyBeatNoFingerings: rubyText(
        [
          { text: 'ピポンのファンファーレに「タタ・タン」で' },
          { text: '応答', rt: 'おうとう' },
          { text: '！ド↔ソの' },
          MUSIC_RUBY.baion,
          { text: 'ジャンプを' },
          { text: '気持', rt: 'きも' },
          { text: 'ちよく' },
          { text: '決', rt: 'き' },
          { text: 'めよう。' },
        ],
        'Trade crisp eighth-note calls with Pipon and master the C4 ↔ G4 harmonic leap!',
      ),
      targetAtoms: [
        'rhythm:beamed-eighths',
        'rhythm:half-whole-rest',
        'staff:treble-c4-g4',
        'pitch:e4-1-2',
        'pitch:f4-1',
        'partial:open-c4-g4',
      ],
      rhythmExercise: {
        id: 'fanfare-s2-rhythm',
        title: rubyText(
          [{ text: 'ピポンとタタ・タンの' }, { text: '合図', rt: 'あいず' }, { text: 'クラップ' }],
          'Duet with Pipon: Eighth-Note Signal',
        ),
        pillar: 'rhythm-reading',
        runner: 'mic-clap',
        modalities: ['clap-read'],
        stage: 2,
        meter: { beats: 4, beatType: 4 },
        tempoBpm: 96,
        writtenKey: 'C',
        transposeSemitones: 0,
        staffNotation: 'rhythm',
        throughLineId: 'duet-courage-fanfare',
        skillAtomIds: ['rhythm:beamed-eighths', 'rhythm:half-whole-rest'],
        rhythmSyllablesJa: ['タタ', 'タン', 'ウン', 'ウン', 'ウン', 'ウン', 'タタ', 'タン'],
        rhythmCountsEn: ['1 &', '2', '(3 - 4)', '(1 - 2)', '3 &', '4'],
        coachTip: rubyText(
          [
            { text: '「タタ・タン」のあと' },
            { text: '2拍', rt: 'にはく' },
            { text: '休', rt: 'やす' },
            { text: 'んでピポンの' },
            { text: '番', rt: 'ばん' },
            { text: 'を' },
            { text: '聞', rt: 'き' },
            { text: 'こう！' },
            { text: '静', rt: 'しず' },
            { text: 'けさがあると' },
            { text: '次', rt: 'つぎ' },
            { text: 'のかけ' },
            { text: '合', rt: 'あ' },
            { text: 'いが' },
            { text: '映', rt: 'は' },
            { text: 'えるよ。' },
          ],
          'Clap "1 & 2", then leave clean silence for Pipon’s brass call before answering back!',
        ),
        scoreHtml: `<music-staff notation="rhythm" meter="4/4">
  <music-measure meter="4/4">
    <music-tempo bpm="96" beat="quarter"></music-tempo>
    <music-rhythm duration="eighth"></music-rhythm>
    <music-rhythm duration="eighth"></music-rhythm>
    <music-rhythm duration="quarter"></music-rhythm>
    <music-rest duration="half"></music-rest>
  </music-measure>
  <music-measure>
    <music-rest duration="half"></music-rest>
    <music-rhythm duration="eighth"></music-rhythm>
    <music-rhythm duration="eighth"></music-rhythm>
    <music-rhythm duration="quarter"></music-rhythm>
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
        title: rubyText(
          [
            { text: 'ピポンと' },
            { text: '開放', rt: 'かいほう' },
            MUSIC_RUBY.baion,
            { text: 'かけ' },
            { text: '合', rt: 'あ' },
            { text: 'い（ド↔ソ）' },
          ],
          'Duet with Pipon: Open-Valve C4 ↔ G4 Call',
        ),
        pillar: 'trumpet-pitch',
        runner: 'trumpet-play',
        modalities: ['trumpet-mic'],
        stage: 2,
        meter: { beats: 4, beatType: 4 },
        tempoBpm: 96,
        writtenKey: 'C',
        transposeSemitones: -2,
        staffNotation: 'treble',
        throughLineId: 'duet-courage-fanfare',
        skillAtomIds: ['staff:treble-c4-g4', 'pitch:e4-1-2', 'pitch:f4-1', 'partial:open-c4-g4'],
        minWrittenPitch: 'C4',
        maxWrittenPitch: 'G4',
        coachTip: rubyText(
          [
            { text: 'ド→ソの「タタ・タン」を「トゥ・トゥ・ター」と' },
            { text: '元気', rt: 'げんき' },
            { text: 'に' },
            { text: '発音', rt: 'はつおん' },
            { text: 'して、ピポンにパスを' },
            { text: '送', rt: 'おく' },
            { text: 'ろう！' },
          ],
          'Toss a bright "tu-tu-tah" C4–G4 call over to Pipon and answer smoothly through E4 and F4!',
        ),
        scoreHtml: `<music-staff instrument="trumpet" clef="treble" key="C" meter="4/4">
  <music-measure meter="4/4">
    <music-tempo bpm="96" beat="quarter"></music-tempo>
    <music-dynamics level="mf"></music-dynamics>
    <music-note pitch="C4" duration="eighth"></music-note>
    <music-note pitch="C4" duration="eighth"></music-note>
    <music-note pitch="G4" duration="quarter"></music-note>
    <music-rest duration="half"></music-rest>
  </music-measure>
  <music-measure>
    <music-note pitch="G4" duration="quarter"></music-note>
    <music-note pitch="E4" duration="quarter"></music-note>
    <music-note pitch="G4" duration="half"></music-note>
  </music-measure>
  <music-measure>
    <music-note pitch="C4" duration="quarter"></music-note>
    <music-note pitch="G4" duration="quarter"></music-note>
    <music-note pitch="F4" duration="quarter"></music-note>
    <music-note pitch="E4" duration="quarter"></music-note>
  </music-measure>
  <music-measure end-bar="final">
    <music-note pitch="G4" duration="half"></music-note>
    <music-note pitch="C4" duration="half"></music-note>
  </music-measure>
</music-staff>`,
      },
    },

    // =========================================================================
    // STAGE 3: Climbing to A4–B4–C5 (Full 1-Octave Concert Bb Scale) with Pipon
    // =========================================================================
    {
      stage: 3,
      name: STAGE_NAMES[3],
      storyBeat: rubyText(
        [
          { text: 'ピポンといっしょにラ・シ・高いド（A4–B4–C5）へ！' },
          MUSIC_RUBY.jitsuon,
          MUSIC_RUBY.henroChouchou,
          { text: 'の1オクターブを完成させよう！' },
        ],
        'Climb with Pipon through A4–B4–C5 to complete your full 1-octave Concert B♭ scale!',
      ),
      targetAtoms: [
        'rhythm:disappearing-metronome',
        'staff:treble-a4-c5',
        'pitch:a4-1-2',
        'pitch:b4-2',
        'pitch:c5-open',
        'partial:c4-g4-c5',
      ],
      rhythmExercise: {
        id: 'fanfare-s3-rhythm',
        title: rubyText(
          [
            { text: 'ピポンと' },
            { text: '体内', rt: 'たいない' },
            { text: 'テンポ（' },
            { text: '消', rt: 'き' },
            { text: 'えるメトロノーム）' },
          ],
          'Duet with Pipon: Inner-Pulse Groove',
        ),
        pillar: 'rhythm-reading',
        runner: 'mic-clap',
        modalities: ['clap-read'],
        stage: 3,
        meter: { beats: 4, beatType: 4 },
        tempoBpm: 96,
        writtenKey: 'C',
        transposeSemitones: 0,
        staffNotation: 'rhythm',
        throughLineId: 'duet-courage-fanfare',
        skillAtomIds: [
          'rhythm:disappearing-metronome',
          'rhythm:beamed-eighths',
          'rhythm:quarter-rest',
        ],
        disappearingMetronome: {
          audibleBars: 2,
          silentBars: 2,
          startSilentAtMeasure: 2,
        },
        rhythmSyllablesJa: ['タン', 'タタ', 'ターー', 'タン', 'タン', 'タン', 'ウン'],
        rhythmCountsEn: ['1', '2 &', '3 - 4', '1', '2', '3', '(4)'],
        coachTip: rubyText(
          [
            { text: '3' },
            MUSIC_RUBY.shousetsu,
            { text: '目', rt: 'め' },
            { text: 'からクリックが' },
            { text: '消', rt: 'き' },
            { text: 'えるよ！ピポンと' },
            { text: '息', rt: 'いき' },
            { text: 'を' },
            { text: '合', rt: 'あ' },
            { text: 'わせるイメージで' },
            { text: '一定', rt: 'いってい' },
            { text: 'テンポを' },
            { text: '保', rt: 'たも' },
            { text: 'とう。' },
          ],
          'The click mutes on bars 3–4—keep the duet pulse steady inside your head for Pipon!',
        ),
        scoreHtml: `<music-staff notation="rhythm" meter="4/4">
  <music-measure meter="4/4">
    <music-tempo bpm="96" beat="quarter"></music-tempo>
    <music-rhythm duration="quarter"></music-rhythm>
    <music-rhythm duration="eighth"></music-rhythm>
    <music-rhythm duration="eighth"></music-rhythm>
    <music-rhythm duration="half"></music-rhythm>
  </music-measure>
  <music-measure>
    <music-rhythm duration="quarter"></music-rhythm>
    <music-rhythm duration="quarter"></music-rhythm>
    <music-rhythm duration="quarter"></music-rhythm>
    <music-rest duration="quarter"></music-rest>
  </music-measure>
  <music-measure>
    <music-rhythm duration="eighth"></music-rhythm>
    <music-rhythm duration="eighth"></music-rhythm>
    <music-rhythm duration="quarter"></music-rhythm>
    <music-rhythm duration="half"></music-rhythm>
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
          [
            { text: 'ピポンと1オクターブ' },
            { text: '上昇', rt: 'じょうしょう' },
            { text: '（C4〜C5）' },
          ],
          'Duet with Pipon: Full 1-Octave Climb (C4–C5)',
        ),
        pillar: 'trumpet-pitch',
        runner: 'trumpet-play',
        modalities: ['trumpet-mic'],
        stage: 3,
        meter: { beats: 4, beatType: 4 },
        tempoBpm: 96,
        writtenKey: 'C',
        transposeSemitones: -2,
        staffNotation: 'treble',
        throughLineId: 'duet-courage-fanfare',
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
            { text: 'ラ（1-2）→シ（2）→' },
            { text: '高', rt: 'たか' },
            { text: 'いド（' },
            { text: '開放', rt: 'かいほう' },
            { text: '0）へ、' },
            { text: '口', rt: 'くち' },
            { text: 'を' },
            { text: '押', rt: 'お' },
            { text: 'しつけず' },
            { text: '息', rt: 'いき' },
            { text: 'のスピードを' },
            { text: '少', rt: 'すこ' },
            { text: 'しだけ' },
            { text: '速', rt: 'はや' },
            { text: 'くして' },
            { text: '登', rt: 'のぼ' },
            { text: 'ろう！' },
          ],
          'Step smoothly through A4 (1-2), B4 (2), and open high C5 (0) using faster air instead of mouthpiece pressure!',
        ),
        coachTipNoFingerings: rubyText(
          [
            { text: 'ラ→シ→' },
            { text: '高', rt: 'たか' },
            { text: 'いド（C5）へ、' },
            { text: '口', rt: 'くち' },
            { text: 'を' },
            { text: '押', rt: 'お' },
            { text: 'しつけず' },
            { text: '息', rt: 'いき' },
            { text: 'のスピードを' },
            { text: '少', rt: 'すこ' },
            { text: 'しだけ' },
            { text: '速', rt: 'はや' },
            { text: 'くして' },
            { text: '登', rt: 'のぼ' },
            { text: 'ろう！' },
          ],
          'Step smoothly through A4, B4, and high C5 using faster air instead of mouthpiece pressure!',
        ),
        scoreHtml: `<music-staff instrument="trumpet" clef="treble" key="C" meter="4/4">
  <music-measure meter="4/4">
    <music-tempo bpm="96" beat="quarter"></music-tempo>
    <music-dynamics level="mf"></music-dynamics>
    <music-note pitch="C4" duration="quarter"></music-note>
    <music-note pitch="D4" duration="quarter"></music-note>
    <music-note pitch="E4" duration="quarter"></music-note>
    <music-note pitch="F4" duration="quarter"></music-note>
  </music-measure>
  <music-measure>
    <music-note pitch="G4" duration="half"></music-note>
    <music-note pitch="A4" duration="quarter"></music-note>
    <music-note pitch="G4" duration="quarter"></music-note>
  </music-measure>
  <music-measure>
    <music-note pitch="G4" duration="quarter"></music-note>
    <music-note pitch="A4" duration="quarter"></music-note>
    <music-note pitch="B4" duration="quarter"></music-note>
    <music-note pitch="C5" duration="quarter"></music-note>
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
    <music-note pitch="E4" duration="quarter"></music-note>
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
    // STAGE 4: Ties Across Beats & Staccato/Tenuto Articulation with Pipon
    // =========================================================================
    {
      stage: 4,
      name: STAGE_NAMES[4],
      storyBeat: rubyText(
        [
          {
            text: '拍をまたぐタイののばしと、はずむスタッカート・たっぷりテヌートで、ピポンとのデュエットに表情をつけよう！',
          },
        ],
        'Add ties across beats plus crisp staccato and warm tenuto articulation to bring your duet with Pipon to life!',
      ),
      targetAtoms: [
        'rhythm:tie-across-beat',
        'articulation:staccato-tenuto',
        'partial:e4-a4',
        'pitch:a4-1-2',
        'pitch:b4-2',
        'pitch:c5-open',
      ],
      rhythmExercise: {
        id: 'fanfare-s4-rhythm',
        title: rubyText(
          [{ text: 'ピポンとタイのホールド' }, { text: '練習', rt: 'れんしゅう' }],
          'Duet with Pipon: Ties Across Beats',
        ),
        pillar: 'rhythm-reading',
        runner: 'sustain-pad',
        modalities: ['clap-read'],
        stage: 4,
        meter: { beats: 4, beatType: 4 },
        tempoBpm: 96,
        writtenKey: 'C',
        transposeSemitones: 0,
        staffNotation: 'rhythm',
        throughLineId: 'duet-courage-fanfare',
        skillAtomIds: ['rhythm:tie-across-beat', 'rhythm:beamed-eighths'],
        rhythmSyllablesJa: ['タタ', 'ターー', 'タン', 'タン', 'ターー', 'ウン'],
        rhythmCountsEn: ['1 &', '2 - 3', '4', '1', '2 - 3', '(4)'],
        coachTip: rubyText(
          [
            { text: 'タイでつながった' },
            { text: '2つ目', rt: 'ふたつめ' },
            { text: 'の' },
            { text: '音', rt: 'おと' },
            { text: 'は' },
            { text: '押', rt: 'お' },
            { text: 'し' },
            { text: '直', rt: 'なお' },
            { text: 'さず、ピポンの' },
            { text: '響', rt: 'ひび' },
            { text: 'きと' },
            { text: '重', rt: 'かさ' },
            { text: 'ねてなめらかに' },
            { text: '伸', rt: 'の' },
            { text: 'ばそう！' },
          ],
          'Hold straight across every beat tie without re-tapping so your sound blends smoothly with Pipon!',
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
        id: 'fanfare-s4-trumpet',
        title: plainText(
          'ピポンとタイ＆アーティキュレーション',
          'Duet with Pipon: Ties, Staccato & Tenuto',
        ),
        pillar: 'trumpet-pitch',
        runner: 'trumpet-play',
        modalities: ['trumpet-mic'],
        stage: 4,
        meter: { beats: 4, beatType: 4 },
        tempoBpm: 96,
        writtenKey: 'C',
        transposeSemitones: -2,
        staffNotation: 'treble',
        throughLineId: 'duet-courage-fanfare',
        skillAtomIds: [
          'rhythm:tie-across-beat',
          'articulation:staccato-tenuto',
          'partial:e4-a4',
          'pitch:c5-open',
        ],
        minWrittenPitch: 'C4',
        maxWrittenPitch: 'C5',
        coachTip: rubyText(
          [
            { text: 'スタッカート（・）はピポンみたいに' },
            { text: '軽', rt: 'かろ' },
            { text: 'やかに、テヌート（−）とタイはたっぷりのばして' },
            { text: '吹', rt: 'ふ' },
            { text: 'こう！' },
          ],
          'Bounce lightly on staccato notes like Pipon, and sustain tenuto and tied notes with a full, singing tone!',
        ),
        scoreHtml: `<music-staff instrument="trumpet" clef="treble" key="C" meter="4/4">
  <music-measure meter="4/4">
    <music-tempo bpm="96" beat="quarter"></music-tempo>
    <music-dynamics level="mf"></music-dynamics>
    <music-note pitch="C4" duration="quarter">
      <music-articulation type="staccato"></music-articulation>
    </music-note>
    <music-note pitch="E4" duration="quarter">
      <music-articulation type="staccato"></music-articulation>
    </music-note>
    <music-note pitch="G4" duration="quarter" tie="start"></music-note>
    <music-note pitch="G4" duration="quarter" tie="end"></music-note>
  </music-measure>
  <music-measure>
    <music-note pitch="A4" duration="quarter">
      <music-articulation type="tenuto"></music-articulation>
    </music-note>
    <music-note pitch="G4" duration="quarter"></music-note>
    <music-note pitch="F4" duration="quarter">
      <music-articulation type="staccato"></music-articulation>
    </music-note>
    <music-rest duration="quarter"></music-rest>
  </music-measure>
  <music-measure>
    <music-note pitch="G4" duration="eighth"></music-note>
    <music-note pitch="A4" duration="eighth"></music-note>
    <music-note pitch="B4" duration="quarter">
      <music-articulation type="staccato"></music-articulation>
    </music-note>
    <music-note pitch="C5" duration="quarter" tie="start"></music-note>
    <music-note pitch="C5" duration="quarter" tie="end"></music-note>
  </music-measure>
  <music-measure end-bar="final">
    <music-note pitch="C5" duration="half">
      <music-articulation type="tenuto"></music-articulation>
    </music-note>
    <music-rest duration="half"></music-rest>
  </music-measure>
</music-staff>`,
      },
    },

    // =========================================================================
    // STAGE 5: Heroic 8-Bar Duet Finale with Pipon (C4–C5, Repeat & mf → f)
    // =========================================================================
    {
      stage: 5,
      name: STAGE_NAMES[5],
      storyBeat: rubyText(
        [
          { text: '【' },
          { text: '基礎', rt: 'きそ' },
          { text: 'フィナーレ】ピポンと心をひとつに！リピート記号と mf → f の' },
          MUSIC_RUBY.kyoujaku,
          { text: 'で、8' },
          MUSIC_RUBY.shousetsu,
          { text: 'の勇気デュエットを輝かせよう！' },
        ],
        'Elementary Finale • Unite with Pipon across an 8-bar repeated fanfare in C4–C5 with bold mf → f energy!',
      ),
      targetAtoms: [
        'roadmap:repeat-barline',
        'rhythm:dynamic-clap-contrast',
        'rhythm:tie-across-beat',
        'articulation:staccato-tenuto',
        'partial:c4-g4-c5',
      ],
      rhythmExercise: {
        id: 'fanfare-s5-rhythm',
        title: rubyText(
          [{ text: 'ピポンとデュエット：リピート＆' }, MUSIC_RUBY.kyoujaku, { text: 'クラップ' }],
          'Duet with Pipon: Repeat & Dynamic Claps',
        ),
        pillar: 'rhythm-reading',
        runner: 'roadmap-read',
        modalities: ['clap-read'],
        stage: 5,
        meter: { beats: 4, beatType: 4 },
        tempoBpm: 96,
        writtenKey: 'C',
        transposeSemitones: 0,
        staffNotation: 'rhythm',
        throughLineId: 'duet-courage-fanfare',
        skillAtomIds: [
          'roadmap:repeat-barline',
          'rhythm:dynamic-clap-contrast',
          'rhythm:tie-across-beat',
        ],
        rhythmSyllablesJa: ['タタ', 'タン', 'ターー', 'タン', 'ターー', 'ウン'],
        rhythmCountsEn: ['1 &', '2', '3 - 4', '1', '2 - 3', '(4)'],
        coachTip: rubyText(
          [
            { text: '前半', rt: 'ぜんはん' },
            { text: 'は mf、' },
            { text: '後半', rt: 'こうはん' },
            { text: 'は f で' },
            { text: '力強', rt: 'ちからづよ' },
            { text: 'く！4' },
            MUSIC_RUBY.shousetsu,
            { text: '目', rt: 'め' },
            { text: 'のリピートからピポンともう' },
            { text: '1周', rt: 'いっしゅう' },
            { text: 'かけ' },
            { text: '抜', rt: 'ぬ' },
            { text: 'けよう！' },
          ],
          'Grow from mf to a triumphant f on bars 3–4, then take the repeat barline cleanly with Pipon!',
        ),
        scoreHtml: `<music-staff notation="rhythm" meter="4/4">
  <music-measure meter="4/4" repeat-start>
    <music-tempo bpm="96" beat="quarter"></music-tempo>
    <music-dynamics level="mf"></music-dynamics>
    <music-rhythm duration="eighth"></music-rhythm>
    <music-rhythm duration="eighth"></music-rhythm>
    <music-rhythm duration="quarter"></music-rhythm>
    <music-rhythm duration="half"></music-rhythm>
  </music-measure>
  <music-measure>
    <music-rhythm duration="quarter"></music-rhythm>
    <music-rhythm duration="quarter" tie="start"></music-rhythm>
    <music-rhythm duration="quarter" tie="end"></music-rhythm>
    <music-rest duration="quarter"></music-rest>
  </music-measure>
  <music-measure>
    <music-dynamics level="f"></music-dynamics>
    <music-rhythm duration="eighth"></music-rhythm>
    <music-rhythm duration="eighth"></music-rhythm>
    <music-rhythm duration="quarter">
      <music-articulation type="accent"></music-articulation>
    </music-rhythm>
    <music-rhythm duration="quarter"></music-rhythm>
    <music-rhythm duration="quarter"></music-rhythm>
  </music-measure>
  <music-measure end-bar="repeat-end" repeat-count="1">
    <music-rhythm duration="quarter"></music-rhythm>
    <music-rhythm duration="quarter"></music-rhythm>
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
            { text: 'ピポンと' },
            { text: '勇気', rt: 'ゆうき' },
            { text: 'デュエット（' },
            { text: '基礎', rt: 'きそ' },
            { text: 'フィナーレ）' },
          ],
          'Duet with Pipon (Elementary Finale)',
        ),
        pillar: 'trumpet-pitch',
        runner: 'trumpet-play',
        modalities: ['trumpet-mic'],
        stage: 5,
        meter: { beats: 4, beatType: 4 },
        tempoBpm: 96,
        writtenKey: 'C',
        transposeSemitones: -2,
        staffNotation: 'treble',
        throughLineId: 'duet-courage-fanfare',
        skillAtomIds: [
          'roadmap:repeat-barline',
          'rhythm:dynamic-clap-contrast',
          'rhythm:tie-across-beat',
          'articulation:staccato-tenuto',
          'partial:c4-g4-c5',
        ],
        minWrittenPitch: 'C4',
        maxWrittenPitch: 'C5',
        coachTip: rubyText(
          [
            { text: 'ピポンとのデュエット' },
            { text: '本番', rt: 'ほんばん' },
            { text: '！mf から f へ' },
            { text: '盛', rt: 'も' },
            { text: 'り' },
            { text: '上', rt: 'あ' },
            { text: 'げて、リピートの' },
            { text: '先', rt: 'さき' },
            { text: 'まで' },
            { text: '高', rt: 'たか' },
            { text: 'いド（C5）を' },
            { text: '堂々', rt: 'どうどう' },
            { text: 'と' },
            { text: '響', rt: 'ひび' },
            { text: 'かせよう！' },
          ],
          'Showtime with Pipon! Build from mf into a glowing f and ring out high C5 across all 8 repeated bars!',
        ),
        scoreHtml: `<music-staff instrument="trumpet" clef="treble" key="C" meter="4/4">
  <music-measure meter="4/4" repeat-start>
    <music-tempo bpm="96" beat="quarter"></music-tempo>
    <music-dynamics level="mf"></music-dynamics>
    <music-note pitch="C4" duration="eighth"></music-note>
    <music-note pitch="E4" duration="eighth"></music-note>
    <music-note pitch="G4" duration="quarter"></music-note>
    <music-note pitch="C5" duration="half">
      <music-articulation type="tenuto"></music-articulation>
    </music-note>
  </music-measure>
  <music-measure>
    <music-note pitch="A4" duration="quarter"></music-note>
    <music-note pitch="G4" duration="quarter" tie="start"></music-note>
    <music-note pitch="G4" duration="quarter" tie="end"></music-note>
    <music-rest duration="quarter"></music-rest>
  </music-measure>
  <music-measure>
    <music-dynamics level="f"></music-dynamics>
    <music-note pitch="G4" duration="eighth"></music-note>
    <music-note pitch="A4" duration="eighth"></music-note>
    <music-note pitch="B4" duration="quarter">
      <music-articulation type="accent"></music-articulation>
    </music-note>
    <music-note pitch="A4" duration="quarter">
      <music-articulation type="staccato"></music-articulation>
    </music-note>
    <music-note pitch="G4" duration="quarter"></music-note>
  </music-measure>
  <music-measure end-bar="repeat-end" repeat-count="1">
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
