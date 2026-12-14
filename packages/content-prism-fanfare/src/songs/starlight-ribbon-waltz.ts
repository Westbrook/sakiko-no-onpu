import type { BackingChordEvent, ThroughLineSong } from '@sakiko/pedagogy';
import { MUSIC_RUBY, plainText, rubyText, STAGE_NAMES } from '../copy.js';
import { TRACK_MOTIF_COLORS } from '../theme.js';

const WALTZ_CHORDS: readonly BackingChordEvent[] = [
  { measure: 1, beat: 1, durationBeats: 3, chordSymbol: 'Bb', concertMidiNotes: [58, 62, 65] },
  { measure: 2, beat: 1, durationBeats: 3, chordSymbol: 'Dm', concertMidiNotes: [50, 53, 57] },
  { measure: 3, beat: 1, durationBeats: 3, chordSymbol: 'Eb', concertMidiNotes: [51, 55, 58] },
  { measure: 4, beat: 1, durationBeats: 3, chordSymbol: 'F', concertMidiNotes: [53, 57, 60] },
  { measure: 5, beat: 1, durationBeats: 3, chordSymbol: 'Gm', concertMidiNotes: [55, 58, 62] },
  { measure: 6, beat: 1, durationBeats: 3, chordSymbol: 'Cm', concertMidiNotes: [48, 51, 55] },
  { measure: 7, beat: 1, durationBeats: 3, chordSymbol: 'F7', concertMidiNotes: [53, 57, 60, 63] },
  { measure: 8, beat: 1, durationBeats: 3, chordSymbol: 'Bb', concertMidiNotes: [58, 62, 65] },
];

export const STARLIGHT_RIBBON_WALTZ: ThroughLineSong = {
  id: 'starlight-ribbon-waltz',
  trackNumber: 3,
  title: rubyText(
    [{ text: '星空', rt: 'ほしぞら' }, { text: 'のリボン・ワルツ' }],
    'Starlight Ribbon Waltz',
  ),
  subtitle: rubyText(
    [
      { text: '3' },
      MUSIC_RUBY.hyoushi,
      { text: 'でゆれる' },
      { text: '優雅', rt: 'ゆうが' },
      { text: 'なワルツ（' },
      MUSIC_RUBY.kifu,
      { text: ' C / ' },
      MUSIC_RUBY.jitsuon,
      { text: ' B♭）' },
    ],
    'Graceful 3/4 waltz with ties & dotted halves (Written C / Concert B♭)',
  ),
  motifColor: TRACK_MOTIF_COLORS.starlightRibbonWaltz,
  meter: { beats: 3, beatType: 4 },
  tempoBpm: 104,
  writtenKey: 'C',
  concertKey: 'Bb',
  transposeSemitones: -2,
  backingTrack: {
    style: 'ribbon-waltz',
    concertKey: 'Bb',
    tempoBpm: 104,
    meter: { beats: 3, beatType: 4 },
    chords: WALTZ_CHORDS,
  },
  stages: [
    // =========================================================================
    // STAGE 1: Pulse Seed (3/4 Waltz Pulse + Dotted-Half Open Flow)
    // =========================================================================
    {
      stage: 1,
      name: STAGE_NAMES[1],
      storyBeat: rubyText(
        [
          { text: '「1・2・3、1・2・3」の3' },
          MUSIC_RUBY.hyoushi,
          { text: 'をリボンみたいにゆらしながら、' },
          MUSIC_RUBY.futenNibuOnpu,
          { text: 'を感じよう！' },
        ],
        'Sway with the "1-2-3" waltz pulse like a silk ribbon and feel the full 3-beat dotted half note!',
      ),
      targetAtoms: [
        'rhythm:meter-3-4-waltz',
        'rhythm:quarter-pulse',
        'rhythm:quarter-rest',
        'rhythm:half-whole-sustain',
        'pitch:c4-open',
        'pitch:g4-open',
      ],
      rhythmExercise: {
        id: 'waltz-s1-rhythm',
        title: rubyText(
          [
            { text: 'リボン・ワルツ：3' },
            MUSIC_RUBY.hyoushi,
            { text: 'のゆらぎ' },
            MUSIC_RUBY.tebyoushi,
          ],
          'Ribbon Waltz: 3/4 Sway Claps',
        ),
        pillar: 'rhythm-reading',
        runner: 'mic-clap',
        modalities: ['clap-read', 'silent-valve'],
        stage: 1,
        meter: { beats: 3, beatType: 4 },
        tempoBpm: 104,
        writtenKey: 'C',
        transposeSemitones: 0,
        staffNotation: 'rhythm',
        throughLineId: 'starlight-ribbon-waltz',
        skillAtomIds: ['rhythm:meter-3-4-waltz', 'rhythm:quarter-pulse', 'rhythm:quarter-rest'],
        rhythmSyllablesJa: ['タン', 'タン', 'タン', 'ターー', 'ウン', 'ターーー'],
        rhythmCountsEn: ['1', '2', '3', '1 - 2', '(3)', '1 - 2 - 3'],
        coachTip: rubyText(
          [{ text: '1拍目をやさしく大きく、2・3拍目を軽やかにたたくとワルツらしくなるよ！' }],
          'Give beat 1 a gentle lift and keep beats 2 and 3 light and floating!',
        ),
        scoreHtml: `<music-staff notation="rhythm" meter="3/4">
  <music-measure meter="3/4">
    <music-tempo bpm="104" beat="quarter"></music-tempo>
    <music-rhythm duration="quarter"></music-rhythm>
    <music-rhythm duration="quarter"></music-rhythm>
    <music-rhythm duration="quarter"></music-rhythm>
  </music-measure>
  <music-measure>
    <music-rhythm duration="half"></music-rhythm>
    <music-rest duration="quarter"></music-rest>
  </music-measure>
  <music-measure>
    <music-rhythm duration="quarter"></music-rhythm>
    <music-rest duration="quarter"></music-rest>
    <music-rhythm duration="quarter"></music-rhythm>
  </music-measure>
  <music-measure end-bar="final">
    <music-rhythm duration="half" dots="1"></music-rhythm>
  </music-measure>
</music-staff>`,
      },
      trumpetExercise: {
        id: 'waltz-s1-trumpet',
        title: rubyText(
          [{ text: 'リボン・ワルツ：' }, MUSIC_RUBY.futenNibuOnpu, { text: 'のロングトーン' }],
          'Ribbon Waltz: Dotted-Half Open Flow',
        ),
        pillar: 'trumpet-pitch',
        runner: 'trumpet-play',
        modalities: ['trumpet-mic', 'silent-valve'],
        stage: 1,
        meter: { beats: 3, beatType: 4 },
        tempoBpm: 104,
        writtenKey: 'C',
        transposeSemitones: -2,
        staffNotation: 'treble',
        throughLineId: 'starlight-ribbon-waltz',
        skillAtomIds: ['rhythm:meter-3-4-waltz', 'pitch:c4-open', 'pitch:g4-open'],
        minWrittenPitch: 'C4',
        maxWrittenPitch: 'G4',
        coachTip: rubyText(
          [
            MUSIC_RUBY.futenNibuOnpu,
            {
              text: 'は3拍たっぷり！音の終わりまで息を切らさず、星空にリボンを描くイメージで吹こう。',
            },
          ],
          'Hold each dotted half note for all 3 beats with one continuous ribbon of warm air!',
        ),
        scoreHtml: `<music-staff instrument="trumpet" clef="treble" key="C" meter="3/4">
  <music-measure meter="3/4">
    <music-tempo bpm="104" beat="quarter"></music-tempo>
    <music-dynamics level="mp"></music-dynamics>
    <music-note pitch="C4" duration="half" dots="1"></music-note>
  </music-measure>
  <music-measure>
    <music-note pitch="G4" duration="half"></music-note>
    <music-rest duration="quarter"></music-rest>
  </music-measure>
  <music-measure>
    <music-note pitch="G4" duration="half" dots="1"></music-note>
  </music-measure>
  <music-measure end-bar="final">
    <music-note pitch="C4" duration="half" dots="1"></music-note>
  </music-measure>
</music-staff>`,
      },
    },

    // =========================================================================
    // STAGE 2: First Spark (C4-G4 Lilting Waltz)
    // =========================================================================
    {
      stage: 2,
      name: STAGE_NAMES[2],
      storyBeat: rubyText(
        [{ text: '2拍目の「タタ」でリボンがくるっと回るよ！ド〜ソのやさしいステップで踊ろう。' }],
        'Add a graceful eighth-note twirl on beat 2 with a singing C4–G4 waltz line!',
      ),
      targetAtoms: [
        'rhythm:meter-3-4-waltz',
        'rhythm:beamed-eighths',
        'rhythm:half-whole-rest',
        'staff:treble-c4-g4',
        'pitch:d4-1-3',
        'pitch:e4-1-2',
        'pitch:f4-1',
      ],
      rhythmExercise: {
        id: 'waltz-s2-rhythm',
        title: plainText('リボン・ワルツ：くるっと八分音符', 'Ribbon Waltz: Twirling Eighths'),
        pillar: 'rhythm-reading',
        runner: 'mic-clap',
        modalities: ['clap-read', 'silent-valve'],
        stage: 2,
        meter: { beats: 3, beatType: 4 },
        tempoBpm: 104,
        writtenKey: 'C',
        transposeSemitones: 0,
        staffNotation: 'rhythm',
        throughLineId: 'starlight-ribbon-waltz',
        skillAtomIds: ['rhythm:meter-3-4-waltz', 'rhythm:beamed-eighths', 'rhythm:half-whole-rest'],
        rhythmSyllablesJa: ['タン', 'タタ', 'タン', 'ターー', 'ウン', 'ウンウンウン'],
        rhythmCountsEn: ['1', '2 &', '3', '1 - 2', '(3)', '(1 - 2 - 3)'],
        coachTip: rubyText(
          [
            { text: '全休符の' },
            MUSIC_RUBY.shousetsu,
            { text: 'は3拍お休みだよ！心の中で「1・2・3」を数えて次の1拍目へ！' },
          ],
          'In 3/4 time, a full-measure rest lasts 3 beats—count "1, 2, 3" silently before your next entrance!',
        ),
        scoreHtml: `<music-staff notation="rhythm" meter="3/4">
  <music-measure meter="3/4">
    <music-tempo bpm="104" beat="quarter"></music-tempo>
    <music-rhythm duration="quarter"></music-rhythm>
    <music-rhythm duration="eighth"></music-rhythm>
    <music-rhythm duration="eighth"></music-rhythm>
    <music-rhythm duration="quarter"></music-rhythm>
  </music-measure>
  <music-measure>
    <music-rhythm duration="half"></music-rhythm>
    <music-rest duration="quarter"></music-rest>
  </music-measure>
  <music-measure>
    <music-rest duration="half" dots="1"></music-rest>
  </music-measure>
  <music-measure end-bar="final">
    <music-rhythm duration="half" dots="1"></music-rhythm>
  </music-measure>
</music-staff>`,
      },
      trumpetExercise: {
        id: 'waltz-s2-trumpet',
        title: plainText('リボン・ワルツ：ド〜ソのステップ', 'Ribbon Waltz: C4–G4 Waltz Step'),
        pillar: 'trumpet-pitch',
        runner: 'trumpet-play',
        modalities: ['trumpet-mic', 'silent-valve'],
        stage: 2,
        meter: { beats: 3, beatType: 4 },
        tempoBpm: 104,
        writtenKey: 'C',
        transposeSemitones: -2,
        staffNotation: 'treble',
        throughLineId: 'starlight-ribbon-waltz',
        skillAtomIds: [
          'rhythm:meter-3-4-waltz',
          'staff:treble-c4-g4',
          'pitch:d4-1-3',
          'pitch:e4-1-2',
          'pitch:f4-1',
        ],
        minWrittenPitch: 'C4',
        maxWrittenPitch: 'G4',
        coachTip: rubyText(
          [
            {
              text: 'ミ→ファ→ソとなめらかに階段をのぼるように吹こう！息を止めずに指だけ軽く動かしてね。',
            },
          ],
          'Let the air flow smoothly across E4–F4–G4 while your fingers move lightly on the valves!',
        ),
        scoreHtml: `<music-staff instrument="trumpet" clef="treble" key="C" meter="3/4">
  <music-measure meter="3/4">
    <music-tempo bpm="104" beat="quarter"></music-tempo>
    <music-dynamics level="mp"></music-dynamics>
    <music-note pitch="E4" duration="quarter"></music-note>
    <music-note pitch="F4" duration="quarter"></music-note>
    <music-note pitch="G4" duration="quarter"></music-note>
  </music-measure>
  <music-measure>
    <music-note pitch="F4" duration="half"></music-note>
    <music-note pitch="E4" duration="quarter"></music-note>
  </music-measure>
  <music-measure>
    <music-note pitch="D4" duration="quarter"></music-note>
    <music-note pitch="E4" duration="eighth"></music-note>
    <music-note pitch="F4" duration="eighth"></music-note>
    <music-note pitch="D4" duration="quarter"></music-note>
  </music-measure>
  <music-measure end-bar="final">
    <music-note pitch="C4" duration="half" dots="1"></music-note>
  </music-measure>
</music-staff>`,
      },
    },

    // =========================================================================
    // STAGE 3: Core Melody (Cross-Barline Ties + Disappearing Metronome + C4-C5)
    // =========================================================================
    {
      stage: 3,
      name: STAGE_NAMES[3],
      storyBeat: rubyText(
        [
          MUSIC_RUBY.shousetsu,
          { text: '線をまたぐタイをつなげて、高いド（C5）までふわっと舞い上がろう！' },
        ],
        'Float across barlines with singing ties and soar gracefully up to high C5!',
      ),
      targetAtoms: [
        'rhythm:tie-across-beat',
        'rhythm:disappearing-metronome',
        'staff:treble-a4-c5',
        'pitch:a4-1-2',
        'pitch:b4-2',
        'pitch:c5-open',
      ],
      rhythmExercise: {
        id: 'waltz-s3-rhythm',
        title: rubyText(
          [{ text: 'リボン・ワルツ：' }, MUSIC_RUBY.shousetsu, { text: 'またぎタイ＆体内テンポ' }],
          'Ribbon Waltz: Cross-Bar Ties & Inner Pulse',
        ),
        pillar: 'rhythm-reading',
        runner: 'sustain-pad',
        modalities: ['clap-read', 'silent-valve'],
        stage: 3,
        meter: { beats: 3, beatType: 4 },
        tempoBpm: 104,
        writtenKey: 'C',
        transposeSemitones: 0,
        staffNotation: 'rhythm',
        throughLineId: 'starlight-ribbon-waltz',
        skillAtomIds: [
          'rhythm:tie-across-beat',
          'rhythm:disappearing-metronome',
          'rhythm:meter-3-4-waltz',
        ],
        disappearingMetronome: {
          audibleBars: 2,
          silentBars: 2,
          startSilentAtMeasure: 2,
        },
        rhythmSyllablesJa: ['ターー', 'ターン', 'ター', 'タン', 'タン', 'ターーー'],
        rhythmCountsEn: ['1 - 2', '3 - 1', '2', '3', '1', '1 - 2 - 3'],
        coachTip: rubyText(
          [
            { text: '1' },
            MUSIC_RUBY.shousetsu,
            { text: '目の3拍目から2' },
            MUSIC_RUBY.shousetsu,
            { text: '目の1拍目へタイでつながっているよ！線をこえても離さないでね。' },
          ],
          'Hold straight across the barline from beat 3 into beat 1—do not re-tap the tied note!',
        ),
        scoreHtml: `<music-staff notation="rhythm" meter="3/4">
  <music-measure meter="3/4">
    <music-tempo bpm="104" beat="quarter"></music-tempo>
    <music-rhythm duration="half"></music-rhythm>
    <music-rhythm duration="quarter" tie="start"></music-rhythm>
  </music-measure>
  <music-measure>
    <music-rhythm duration="quarter" tie="end"></music-rhythm>
    <music-rhythm duration="quarter"></music-rhythm>
    <music-rhythm duration="quarter"></music-rhythm>
  </music-measure>
  <music-measure>
    <music-rhythm duration="quarter"></music-rhythm>
    <music-rhythm duration="eighth"></music-rhythm>
    <music-rhythm duration="eighth"></music-rhythm>
    <music-rhythm duration="quarter" tie="start"></music-rhythm>
  </music-measure>
  <music-measure end-bar="final">
    <music-rhythm duration="half" dots="1" tie="end"></music-rhythm>
  </music-measure>
</music-staff>`,
      },
      trumpetExercise: {
        id: 'waltz-s3-trumpet',
        title: plainText('リボン・ワルツ：星空のワルツ主題', 'Ribbon Waltz: Starlight Theme'),
        pillar: 'trumpet-pitch',
        runner: 'trumpet-play',
        modalities: ['trumpet-mic', 'silent-valve'],
        stage: 3,
        meter: { beats: 3, beatType: 4 },
        tempoBpm: 104,
        writtenKey: 'C',
        transposeSemitones: -2,
        staffNotation: 'treble',
        throughLineId: 'starlight-ribbon-waltz',
        skillAtomIds: [
          'rhythm:tie-across-beat',
          'staff:treble-a4-c5',
          'pitch:a4-1-2',
          'pitch:b4-2',
          'pitch:c5-open',
        ],
        minWrittenPitch: 'C4',
        maxWrittenPitch: 'C5',
        coachTip: rubyText(
          [{ text: 'タイのついた高いド（C5）は吹き直さず、1つの長い息でやさしく伸ばそう！' }],
          'Sustain the tied C5 with one glowing breath—never re-tongue the second bar!',
        ),
        scoreHtml: `<music-staff instrument="trumpet" clef="treble" key="C" meter="3/4">
  <music-measure meter="3/4">
    <music-tempo bpm="104" beat="quarter"></music-tempo>
    <music-dynamics level="mf"></music-dynamics>
    <music-note pitch="E4" duration="half"></music-note>
    <music-note pitch="G4" duration="quarter"></music-note>
  </music-measure>
  <music-measure>
    <music-note pitch="A4" duration="half"></music-note>
    <music-note pitch="B4" duration="quarter"></music-note>
  </music-measure>
  <music-measure>
    <music-note pitch="C5" duration="half" dots="1" tie="start"></music-note>
  </music-measure>
  <music-measure>
    <music-note pitch="C5" duration="quarter" tie="end"></music-note>
    <music-note pitch="B4" duration="quarter"></music-note>
    <music-note pitch="A4" duration="quarter"></music-note>
  </music-measure>
  <music-measure>
    <music-note pitch="G4" duration="half"></music-note>
    <music-note pitch="F4" duration="quarter"></music-note>
  </music-measure>
  <music-measure>
    <music-note pitch="E4" duration="quarter"></music-note>
    <music-note pitch="F4" duration="quarter"></music-note>
    <music-note pitch="D4" duration="quarter"></music-note>
  </music-measure>
  <music-measure>
    <music-note pitch="E4" duration="half"></music-note>
    <music-note pitch="G4" duration="quarter"></music-note>
  </music-measure>
  <music-measure end-bar="final">
    <music-note pitch="C4" duration="half" dots="1"></music-note>
  </music-measure>
</music-staff>`,
      },
    },

    // =========================================================================
    // STAGE 4: Transform Phrase (Dotted-Quarter in 3/4 + Expressive A3-D5)
    // =========================================================================
    {
      stage: 4,
      name: STAGE_NAMES[4],
      storyBeat: rubyText(
        [
          { text: '3' },
          MUSIC_RUBY.hyoushi,
          { text: 'の中の' },
          MUSIC_RUBY.futenshibuOnpu,
          { text: 'と' },
          MUSIC_RUBY.kyoujaku,
          { text: 'の波で、星の光をたっぷり歌い上げよう！' },
        ],
        'Shape singing dotted-quarter waltz waves and warm p-to-f swells across A3–D5!',
      ),
      targetAtoms: [
        'rhythm:dotted-quarter-eighth',
        'rhythm:dynamic-clap-contrast',
        'pitch:low-a3-b3',
        'pitch:d5-1',
        'articulation:staccato-tenuto',
      ],
      rhythmExercise: {
        id: 'waltz-s4-rhythm',
        title: rubyText(
          [
            { text: 'リボン・ワルツ：5線譜の' },
            MUSIC_RUBY.futenshibuOnpu,
            { text: '＆' },
            MUSIC_RUBY.kyoujaku,
          ],
          'Ribbon Waltz: 5-Line Dotted & Swell Claps',
        ),
        pillar: 'rhythm-reading',
        runner: 'mic-clap',
        modalities: ['clap-read', 'silent-valve'],
        stage: 4,
        meter: { beats: 3, beatType: 4 },
        tempoBpm: 104,
        writtenKey: 'C',
        transposeSemitones: 0,
        staffNotation: 'treble',
        throughLineId: 'starlight-ribbon-waltz',
        skillAtomIds: [
          'rhythm:dotted-quarter-eighth',
          'rhythm:dynamic-clap-contrast',
          'rhythm:meter-3-4-waltz',
        ],
        rhythmSyllablesJa: ['ターン', 'タ', 'タン', 'ターー', 'ウン', 'ターン', 'タ', 'ターーー'],
        rhythmCountsEn: ['1 - 2', '&', '3', '1 - 2', '(3)', '1 - 2', '&', '1 - 2 - 3'],
        coachTip: rubyText(
          [
            { text: '3' },
            MUSIC_RUBY.hyoushi,
            {
              text: 'の「ターン・タ・タン」は、2拍目のうら（＆）を急がずにゆったり入るのがコツだよ！',
            },
          ],
          'In 3/4, let the dotted quarter breathe before the gentle "&" of beat 2—never rush it!',
        ),
        scoreHtml: `<music-staff instrument="trumpet" clef="treble" key="C" meter="3/4">
  <music-measure meter="3/4">
    <music-tempo bpm="104" beat="quarter"></music-tempo>
    <music-dynamics level="p"></music-dynamics>
    <music-note pitch="G4" duration="quarter" dots="1"></music-note>
    <music-note pitch="A4" duration="eighth"></music-note>
    <music-note pitch="G4" duration="quarter"></music-note>
  </music-measure>
  <music-measure>
    <music-note pitch="E4" duration="half"></music-note>
    <music-rest duration="quarter"></music-rest>
  </music-measure>
  <music-measure>
    <music-dynamics level="f"></music-dynamics>
    <music-note pitch="A4" duration="quarter" dots="1">
      <music-articulation type="accent"></music-articulation>
    </music-note>
    <music-note pitch="B4" duration="eighth"></music-note>
    <music-note pitch="C5" duration="quarter"></music-note>
  </music-measure>
  <music-measure end-bar="final">
    <music-note pitch="G4" duration="half" dots="1"></music-note>
  </music-measure>
</music-staff>`,
      },
      trumpetExercise: {
        id: 'waltz-s4-trumpet',
        title: plainText(
          'リボン・ワルツ：きらめく変奏フレーズ',
          'Ribbon Waltz: Sparkling Variation',
        ),
        pillar: 'trumpet-pitch',
        runner: 'trumpet-play',
        modalities: ['trumpet-mic', 'silent-valve'],
        stage: 4,
        meter: { beats: 3, beatType: 4 },
        tempoBpm: 104,
        writtenKey: 'C',
        transposeSemitones: -2,
        staffNotation: 'treble',
        throughLineId: 'starlight-ribbon-waltz',
        skillAtomIds: [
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
              text: 'テヌート（−）のついた音は歌うようにたっぷり、低いラ・シはあたたかく響かせよう！',
            },
          ],
          'Give every tenuto note a singing glow and let low A3–B3 resonate warmly!',
        ),
        scoreHtml: `<music-staff instrument="trumpet" clef="treble" key="C" meter="3/4">
  <music-measure meter="3/4">
    <music-tempo bpm="104" beat="quarter"></music-tempo>
    <music-dynamics level="mp"></music-dynamics>
    <music-note pitch="A3" duration="quarter"></music-note>
    <music-note pitch="C4" duration="quarter"></music-note>
    <music-note pitch="E4" duration="quarter"></music-note>
  </music-measure>
  <music-measure>
    <music-note pitch="G4" duration="quarter" dots="1">
      <music-articulation type="tenuto"></music-articulation>
    </music-note>
    <music-note pitch="A4" duration="eighth"></music-note>
    <music-note pitch="G4" duration="quarter"></music-note>
  </music-measure>
  <music-measure>
    <music-note pitch="F4" duration="half"></music-note>
    <music-note pitch="E4" duration="quarter"></music-note>
  </music-measure>
  <music-measure>
    <music-note pitch="D4" duration="half"></music-note>
    <music-rest duration="quarter"></music-rest>
  </music-measure>
  <music-measure>
    <music-dynamics level="f"></music-dynamics>
    <music-note pitch="B4" duration="quarter" dots="1"></music-note>
    <music-note pitch="C5" duration="eighth"></music-note>
    <music-note pitch="D5" duration="quarter">
      <music-articulation type="tenuto"></music-articulation>
    </music-note>
  </music-measure>
  <music-measure>
    <music-note pitch="C5" duration="half"></music-note>
    <music-note pitch="A4" duration="quarter"></music-note>
  </music-measure>
  <music-measure>
    <music-note pitch="G4" duration="quarter"></music-note>
    <music-note pitch="B4" duration="quarter"></music-note>
    <music-note pitch="A4" duration="quarter"></music-note>
  </music-measure>
  <music-measure end-bar="final">
    <music-note pitch="C5" duration="half" dots="1"></music-note>
  </music-measure>
</music-staff>`,
      },
    },

    // =========================================================================
    // STAGE 5: Grand Finale (D.S. al Coda Roadmap + Full Concert Waltz G3-E5)
    // =========================================================================
    {
      stage: 5,
      name: STAGE_NAMES[5],
      storyBeat: rubyText(
        [
          { text: 'セーニョ記号とコーダ（D.S. al Coda）の' },
          { text: '楽譜', rt: 'がくふ' },
          { text: 'の地図を読み切って、星空のフィナーレを完成させよう！' },
        ],
        'Navigate the Segno and Coda jumps (D.S. al Coda) to perform the complete Starlight Ribbon Waltz!',
      ),
      targetAtoms: [
        'roadmap:ds-al-coda',
        'rhythm:tie-across-beat',
        'rhythm:meter-3-4-waltz',
        'pitch:e5-open-climax',
        'pitch:d5-1',
      ],
      rhythmExercise: {
        id: 'waltz-s5-rhythm',
        title: rubyText(
          [{ text: 'リボン・ワルツ：D.S. al Coda 地図リーダー' }],
          'Ribbon Waltz: D.S. al Coda Roadmap',
        ),
        pillar: 'rhythm-reading',
        runner: 'roadmap-read',
        modalities: ['clap-read', 'silent-valve'],
        stage: 5,
        meter: { beats: 3, beatType: 4 },
        tempoBpm: 104,
        writtenKey: 'C',
        transposeSemitones: 0,
        staffNotation: 'rhythm',
        throughLineId: 'starlight-ribbon-waltz',
        skillAtomIds: [
          'roadmap:ds-al-coda',
          'rhythm:meter-3-4-waltz',
          'rhythm:dotted-quarter-eighth',
        ],
        rhythmSyllablesJa: ['タン', 'タン', 'タン', 'ターン', 'タ', 'タン', 'ターーー'],
        rhythmCountsEn: ['1', '2', '3', '1 - 2', '&', '3', '1 - 2 - 3'],
        coachTip: rubyText(
          [
            {
              text: '「D.S. al Coda」に着いたらセーニョ（𝄋）へ戻り、2回目は「To Coda」からコーダ（𝄌）へジャンプしよう！',
            },
          ],
          'At D.S. al Coda, jump back to the Segno (𝄋), then on pass 2 take To Coda straight to the Coda (𝄌)!',
        ),
        scoreHtml: `<music-staff notation="rhythm" meter="3/4">
  <music-measure meter="3/4">
    <music-tempo bpm="104" beat="quarter"></music-tempo>
    <music-rhythm duration="quarter"></music-rhythm>
    <music-rhythm duration="quarter"></music-rhythm>
    <music-rhythm duration="quarter"></music-rhythm>
  </music-measure>
  <music-measure nav-marker="segno">
    <music-rhythm duration="quarter" dots="1"></music-rhythm>
    <music-rhythm duration="eighth"></music-rhythm>
    <music-rhythm duration="quarter"></music-rhythm>
  </music-measure>
  <music-measure nav-jump="to-coda">
    <music-rhythm duration="half"></music-rhythm>
    <music-rest duration="quarter"></music-rest>
  </music-measure>
  <music-measure nav-jump="ds-al-coda">
    <music-rhythm duration="quarter"></music-rhythm>
    <music-rhythm duration="eighth"></music-rhythm>
    <music-rhythm duration="eighth"></music-rhythm>
    <music-rhythm duration="quarter"></music-rhythm>
  </music-measure>
  <music-measure nav-marker="coda" end-bar="final">
    <music-rhythm duration="half" dots="1"></music-rhythm>
  </music-measure>
</music-staff>`,
      },
      trumpetExercise: {
        id: 'waltz-s5-trumpet',
        title: rubyText(
          [
            { text: '星空のリボン・ワルツ（フィナーレ' },
            { text: '本番', rt: 'ほんばん' },
            { text: '）' },
          ],
          'Starlight Ribbon Waltz (Grand Finale)',
        ),
        pillar: 'trumpet-pitch',
        runner: 'trumpet-play',
        modalities: ['trumpet-mic', 'silent-valve'],
        stage: 5,
        meter: { beats: 3, beatType: 4 },
        tempoBpm: 104,
        writtenKey: 'C',
        transposeSemitones: -2,
        staffNotation: 'treble',
        throughLineId: 'starlight-ribbon-waltz',
        skillAtomIds: [
          'roadmap:ds-al-coda',
          'rhythm:tie-across-beat',
          'pitch:e5-open-climax',
          'pitch:d5-1',
        ],
        minWrittenPitch: 'G3',
        maxWrittenPitch: 'E5',
        coachTip: rubyText(
          [
            {
              text: 'コーダの高いミ（E5）は星がキラッと光るみたいに軽やかに！最後は高いドで優雅にしめくくろう。',
            },
          ],
          'Let the Coda E5 shimmer lightly like a star, then settle gracefully onto the final dotted-half C5!',
        ),
        scoreHtml: `<music-staff instrument="trumpet" clef="treble" key="C" meter="3/4">
  <music-measure meter="3/4">
    <music-tempo bpm="104" beat="quarter"></music-tempo>
    <music-dynamics level="mp"></music-dynamics>
    <music-note pitch="G3" duration="quarter"></music-note>
    <music-note pitch="C4" duration="quarter"></music-note>
    <music-note pitch="E4" duration="quarter"></music-note>
  </music-measure>
  <music-measure nav-marker="segno">
    <music-dynamics level="mf"></music-dynamics>
    <music-note pitch="G4" duration="quarter" dots="1"></music-note>
    <music-note pitch="A4" duration="eighth"></music-note>
    <music-note pitch="B4" duration="quarter"></music-note>
  </music-measure>
  <music-measure>
    <music-note pitch="C5" duration="half" tie="start"></music-note>
    <music-note pitch="C5" duration="quarter" tie="end"></music-note>
  </music-measure>
  <music-measure>
    <music-note pitch="D5" duration="quarter"></music-note>
    <music-note pitch="C5" duration="quarter"></music-note>
    <music-note pitch="A4" duration="quarter"></music-note>
  </music-measure>
  <music-measure nav-jump="to-coda">
    <music-note pitch="G4" duration="half"></music-note>
    <music-rest duration="quarter"></music-rest>
  </music-measure>
  <music-measure>
    <music-note pitch="F4" duration="quarter" dots="1"></music-note>
    <music-note pitch="G4" duration="eighth"></music-note>
    <music-note pitch="A4" duration="quarter"></music-note>
  </music-measure>
  <music-measure nav-jump="ds-al-coda">
    <music-note pitch="B4" duration="half"></music-note>
    <music-note pitch="G4" duration="quarter"></music-note>
  </music-measure>
  <music-measure nav-marker="coda">
    <music-dynamics level="f"></music-dynamics>
    <music-note pitch="C5" duration="quarter"></music-note>
    <music-note pitch="D5" duration="quarter"></music-note>
    <music-note pitch="E5" duration="quarter">
      <music-articulation type="tenuto"></music-articulation>
    </music-note>
  </music-measure>
  <music-measure>
    <music-note pitch="D5" duration="half"></music-note>
    <music-note pitch="B4" duration="quarter"></music-note>
  </music-measure>
  <music-measure end-bar="final">
    <music-note pitch="C5" duration="half" dots="1"></music-note>
  </music-measure>
</music-staff>`,
      },
    },
  ],
};
