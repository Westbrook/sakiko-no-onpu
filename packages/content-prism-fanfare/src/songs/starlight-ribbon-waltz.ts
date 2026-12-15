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
      { text: '【' },
      { text: '中級', rt: 'ちゅうきゅう' },
      { text: '】3/4' },
      MUSIC_RUBY.hyoushi,
      { text: 'と1・2番カッコ＆D.S. al Codaで歌うA3–D5ワルツ（' },
      MUSIC_RUBY.kifu,
      { text: ' C / ' },
      MUSIC_RUBY.jitsuon,
      { text: ' B♭）' },
    ],
    'Intermediate • Graceful 3/4 waltz & concert roadmaps across A3–D5 (Written C / Concert B♭)',
  ),
  motifColor: TRACK_MOTIF_COLORS.starlightRibbonWaltz,
  meter: { beats: 3, beatType: 4 },
  tempoBpm: 102,
  writtenKey: 'C',
  concertKey: 'Bb',
  transposeSemitones: -2,
  backingTrack: {
    style: 'ribbon-waltz',
    concertKey: 'Bb',
    tempoBpm: 102,
    meter: { beats: 3, beatType: 4 },
    chords: WALTZ_CHORDS,
  },
  stages: [
    // =========================================================================
    // STAGE 1: 3/4 Waltz Clapping (タン・ウン・ウン & Dotted Half Sustain)
    // =========================================================================
    {
      stage: 1,
      name: STAGE_NAMES[1],
      storyBeat: rubyText(
        [
          { text: '【' },
          { text: '中級', rt: 'ちゅうきゅう' },
          { text: '】「タン・ウン・ウン」の3' },
          MUSIC_RUBY.hyoushi,
          { text: 'と3拍のびる' },
          MUSIC_RUBY.futenNibuOnpu,
          { text: 'で、星空のワルツを始めよう！' },
        ],
        'Intermediate • Feel the graceful 3/4 waltz sway ("1-rest-rest") and 3-beat dotted half sustain!',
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
            { text: 'リボン・ワルツ：3/4' },
            MUSIC_RUBY.hyoushi,
            { text: '（タン・ウン・ウン）' },
            MUSIC_RUBY.tebyoushi,
          ],
          'Ribbon Waltz: 3/4 Sway & Dotted-Half Claps',
        ),
        pillar: 'rhythm-reading',
        runner: 'mic-clap',
        modalities: ['clap-read'],
        stage: 1,
        meter: { beats: 3, beatType: 4 },
        tempoBpm: 102,
        writtenKey: 'C',
        transposeSemitones: 0,
        staffNotation: 'rhythm',
        throughLineId: 'starlight-ribbon-waltz',
        skillAtomIds: ['rhythm:meter-3-4-waltz', 'rhythm:quarter-pulse', 'rhythm:quarter-rest'],
        rhythmSyllablesJa: [
          'タン',
          'ウン',
          'ウン',
          'タン',
          'タン',
          'タン',
          'ターー',
          'ウン',
          'ターーー',
        ],
        rhythmCountsEn: ['1', '(2)', '(3)', '1', '2', '3', '1 - 2', '(3)', '1 - 2 - 3'],
        coachTip: rubyText(
          [
            { text: '1拍目', rt: 'いっぱくめ' },
            { text: 'をやさしく' },
            { text: '大', rt: 'おお' },
            { text: 'きく、' },
            { text: '2・3拍目', rt: 'に・さんぱくめ' },
            { text: 'の' },
            { text: '休', rt: 'やす' },
            { text: 'みもリボンがゆれるように' },
            { text: '感', rt: 'かん' },
            { text: 'じよう！' },
          ],
          'Give beat 1 a gentle lift and float gracefully across the beat 2–3 rests!',
        ),
        scoreHtml: `<music-staff notation="rhythm" meter="3/4">
  <music-measure meter="3/4">
    <music-tempo bpm="102" beat="quarter"></music-tempo>
    <music-rhythm duration="quarter"></music-rhythm>
    <music-rest duration="quarter"></music-rest>
    <music-rest duration="quarter"></music-rest>
  </music-measure>
  <music-measure>
    <music-rhythm duration="quarter"></music-rhythm>
    <music-rhythm duration="quarter"></music-rhythm>
    <music-rhythm duration="quarter"></music-rhythm>
  </music-measure>
  <music-measure>
    <music-rhythm duration="half"></music-rhythm>
    <music-rest duration="quarter"></music-rest>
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
          'Ribbon Waltz: Dotted-Half Waltz Flow',
        ),
        pillar: 'trumpet-pitch',
        runner: 'trumpet-play',
        modalities: ['trumpet-mic'],
        stage: 1,
        meter: { beats: 3, beatType: 4 },
        tempoBpm: 102,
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
            { text: 'は' },
            { text: '3拍', rt: 'さんぱく' },
            { text: 'たっぷり！' },
            { text: '音', rt: 'おと' },
            { text: 'の' },
            { text: '終', rt: 'お' },
            { text: 'わりまで' },
            { text: '息', rt: 'いき' },
            { text: 'を' },
            { text: '切', rt: 'き' },
            { text: 'らさず、' },
            { text: '星空', rt: 'ほしぞら' },
            { text: 'にリボンを' },
            { text: '描', rt: 'えが' },
            { text: 'くイメージで' },
            { text: '吹', rt: 'ふ' },
            { text: 'こう。' },
          ],
          'Hold each dotted half note for all 3 beats with one continuous ribbon of warm air!',
        ),
        scoreHtml: `<music-staff instrument="trumpet" clef="treble" key="C" meter="3/4">
  <music-measure meter="3/4">
    <music-tempo bpm="102" beat="quarter"></music-tempo>
    <music-dynamics level="mp"></music-dynamics>
    <music-note pitch="C4" duration="half" dots="1"></music-note>
  </music-measure>
  <music-measure>
    <music-note pitch="E4" duration="half"></music-note>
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
    // STAGE 2: Warm 3/4 Melody with Smooth Breath Phrasing
    // =========================================================================
    {
      stage: 2,
      name: STAGE_NAMES[2],
      storyBeat: rubyText(
        [{ text: '2拍目のくるっと回る八分音符と、息をなめらかにつなぐ3/4メロディを歌おう！' }],
        'Shape a warm 3/4 melody with smooth breath phrasing and a gentle eighth-note twirl!',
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
        title: rubyText(
          [{ text: 'リボン・ワルツ：くるっと' }, MUSIC_RUBY.hachibuOnpu, { text: '＆ブレス' }],
          'Ribbon Waltz: Twirling Eighths & Breath',
        ),
        pillar: 'rhythm-reading',
        runner: 'mic-clap',
        modalities: ['clap-read'],
        stage: 2,
        meter: { beats: 3, beatType: 4 },
        tempoBpm: 102,
        writtenKey: 'C',
        transposeSemitones: 0,
        staffNotation: 'rhythm',
        throughLineId: 'starlight-ribbon-waltz',
        skillAtomIds: ['rhythm:meter-3-4-waltz', 'rhythm:beamed-eighths', 'rhythm:half-whole-rest'],
        rhythmSyllablesJa: ['タン', 'タタ', 'タン', 'ターー', 'ウン', 'ウンウンウン', 'ターーー'],
        rhythmCountsEn: ['1', '2 &', '3', '1 - 2', '(3)', '(1 - 2 - 3)', '1 - 2 - 3'],
        coachTip: rubyText(
          [
            { text: '3拍', rt: 'さんぱく' },
            { text: 'お' },
            { text: '休', rt: 'やす' },
            { text: 'みの' },
            MUSIC_RUBY.shousetsu,
            { text: 'では、' },
            { text: '心', rt: 'こころ' },
            { text: 'の' },
            { text: '中', rt: 'なか' },
            { text: 'で「1・2・3」をゆったり' },
            { text: '数', rt: 'かぞ' },
            { text: 'えて' },
            { text: '次', rt: 'つぎ' },
            { text: 'のフレーズへ' },
            { text: '入', rt: 'はい' },
            { text: 'ろう！' },
          ],
          'Count "1, 2, 3" calmly through the full-bar rest to prepare a relaxed breath for bar 4!',
        ),
        scoreHtml: `<music-staff notation="rhythm" meter="3/4">
  <music-measure meter="3/4">
    <music-tempo bpm="102" beat="quarter"></music-tempo>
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
        title: plainText(
          'リボン・ワルツ：あたたかいブレス・メロディ',
          'Ribbon Waltz: Warm 3/4 Breath Melody',
        ),
        pillar: 'trumpet-pitch',
        runner: 'trumpet-play',
        modalities: ['trumpet-mic'],
        stage: 2,
        meter: { beats: 3, beatType: 4 },
        tempoBpm: 102,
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
            { text: 'ミ→ファ→ソとなめらかに' },
            { text: '息', rt: 'いき' },
            { text: 'をつなごう！フレーズごとに' },
            { text: '深', rt: 'ふか' },
            { text: 'い' },
            { text: '息', rt: 'いき' },
            { text: 'を' },
            { text: '吸', rt: 'す' },
            { text: 'って、あたたかい' },
            { text: '音色', rt: 'ねいろ' },
            { text: 'で' },
            { text: '歌', rt: 'うた' },
            { text: 'ってね。' },
          ],
          'Connect E4–F4–G4 on one singing stream of air, taking a calm, deep breath between phrases!',
        ),
        scoreHtml: `<music-staff instrument="trumpet" clef="treble" key="C" meter="3/4">
  <music-measure meter="3/4">
    <music-tempo bpm="102" beat="quarter"></music-tempo>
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
    // STAGE 3: Dotted-Quarter + Eighth Rhythmic Sparkle in 3/4 (C4–C5)
    // =========================================================================
    {
      stage: 3,
      name: STAGE_NAMES[3],
      storyBeat: rubyText(
        [
          { text: '3' },
          MUSIC_RUBY.hyoushi,
          { text: 'にきらめく' },
          MUSIC_RUBY.futenshibuOnpu,
          { text: '＋八分音符（ターン・タ・タン）で、高いド（C5）へ舞い上がろう！' },
        ],
        'Add dotted-quarter + eighth sparkle in 3/4 and glide smoothly up to high C5!',
      ),
      targetAtoms: [
        'rhythm:dotted-quarter-eighth',
        'rhythm:meter-3-4-waltz',
        'staff:treble-a4-c5',
        'pitch:a4-1-2',
        'pitch:b4-2',
        'pitch:c5-open',
      ],
      rhythmExercise: {
        id: 'waltz-s3-rhythm',
        title: rubyText(
          [{ text: 'リボン・ワルツ：3/4の' }, MUSIC_RUBY.futenshibuOnpu, { text: 'スパークル' }],
          'Ribbon Waltz: 3/4 Dotted-Quarter Sparkle',
        ),
        pillar: 'rhythm-reading',
        runner: 'mic-clap',
        modalities: ['clap-read'],
        stage: 3,
        meter: { beats: 3, beatType: 4 },
        tempoBpm: 102,
        writtenKey: 'C',
        transposeSemitones: 0,
        staffNotation: 'rhythm',
        throughLineId: 'starlight-ribbon-waltz',
        skillAtomIds: [
          'rhythm:dotted-quarter-eighth',
          'rhythm:meter-3-4-waltz',
          'rhythm:quarter-rest',
        ],
        rhythmSyllablesJa: [
          'ターン',
          'タ',
          'タン',
          'ターー',
          'ウン',
          'ターン',
          'タ',
          'タン',
          'ターーー',
        ],
        rhythmCountsEn: ['1 - 2', '&', '3', '1 - 2', '(3)', '1 - 2', '&', '3', '1 - 2 - 3'],
        coachTip: rubyText(
          [
            MUSIC_RUBY.futenshibuOnpu,
            { text: 'の「ターン・タ・タン」は、' },
            { text: '2拍目', rt: 'にはくめ' },
            { text: 'のうら（＆）を' },
            { text: '急', rt: 'いそ' },
            { text: 'がずにゆったり' },
            { text: '入', rt: 'はい' },
            { text: 'るのがコツだよ！' },
          ],
          'Let the dotted quarter breathe through beat 2 before gently stepping onto the "&" and beat 3!',
        ),
        scoreHtml: `<music-staff notation="rhythm" meter="3/4">
  <music-measure meter="3/4">
    <music-tempo bpm="102" beat="quarter"></music-tempo>
    <music-rhythm duration="quarter" dots="1"></music-rhythm>
    <music-rhythm duration="eighth"></music-rhythm>
    <music-rhythm duration="quarter"></music-rhythm>
  </music-measure>
  <music-measure>
    <music-rhythm duration="half"></music-rhythm>
    <music-rest duration="quarter"></music-rest>
  </music-measure>
  <music-measure>
    <music-rhythm duration="quarter" dots="1"></music-rhythm>
    <music-rhythm duration="eighth"></music-rhythm>
    <music-rhythm duration="quarter"></music-rhythm>
  </music-measure>
  <music-measure end-bar="final">
    <music-rhythm duration="half" dots="1"></music-rhythm>
  </music-measure>
</music-staff>`,
      },
      trumpetExercise: {
        id: 'waltz-s3-trumpet',
        title: rubyText(
          [
            { text: 'リボン・ワルツ：' },
            MUSIC_RUBY.futenshibuOnpu,
            { text: 'の' },
            { text: '星空', rt: 'ほしぞら' },
            { text: 'テーマ' },
          ],
          'Ribbon Waltz: Starlight Dotted-Quarter Theme',
        ),
        pillar: 'trumpet-pitch',
        runner: 'trumpet-play',
        modalities: ['trumpet-mic'],
        stage: 3,
        meter: { beats: 3, beatType: 4 },
        tempoBpm: 102,
        writtenKey: 'C',
        transposeSemitones: -2,
        staffNotation: 'treble',
        throughLineId: 'starlight-ribbon-waltz',
        skillAtomIds: [
          'rhythm:dotted-quarter-eighth',
          'staff:treble-a4-c5',
          'pitch:a4-1-2',
          'pitch:b4-2',
          'pitch:c5-open',
        ],
        minWrittenPitch: 'C4',
        maxWrittenPitch: 'C5',
        coachTip: rubyText(
          [
            { text: '「ターン・タ・タン」の' },
            MUSIC_RUBY.hachibuOnpu,
            { text: 'を' },
            { text: '次', rt: 'つぎ' },
            { text: 'の' },
            { text: '音', rt: 'おと' },
            { text: 'へふわっと' },
            { text: '橋渡', rt: 'はしわた' },
            { text: 'しするように' },
            { text: '吹', rt: 'ふ' },
            { text: 'こう！' },
          ],
          'Let each eighth note float effortlessly into the next beat as you rise to high C5!',
        ),
        scoreHtml: `<music-staff instrument="trumpet" clef="treble" key="C" meter="3/4">
  <music-measure meter="3/4">
    <music-tempo bpm="102" beat="quarter"></music-tempo>
    <music-dynamics level="mf"></music-dynamics>
    <music-note pitch="E4" duration="quarter" dots="1"></music-note>
    <music-note pitch="F4" duration="eighth"></music-note>
    <music-note pitch="G4" duration="quarter"></music-note>
  </music-measure>
  <music-measure>
    <music-note pitch="A4" duration="half"></music-note>
    <music-note pitch="G4" duration="quarter"></music-note>
  </music-measure>
  <music-measure>
    <music-note pitch="A4" duration="quarter" dots="1"></music-note>
    <music-note pitch="B4" duration="eighth"></music-note>
    <music-note pitch="C5" duration="quarter"></music-note>
  </music-measure>
  <music-measure end-bar="final">
    <music-note pitch="G4" duration="half" dots="1"></music-note>
  </music-measure>
</music-staff>`,
      },
    },

    // =========================================================================
    // STAGE 4: 1./2. Volta Endings & Expressive mf → f Waltz Swell (A3–C5)
    // =========================================================================
    {
      stage: 4,
      name: STAGE_NAMES[4],
      storyBeat: rubyText(
        [
          { text: '1番カッコ・2番カッコの地図と mf → f の' },
          MUSIC_RUBY.kyoujaku,
          { text: 'の波で、低いラ（A3）から高いド（C5）まで優雅に歌い上げよう！' },
        ],
        'Navigate 1st/2nd volta endings and an expressive mf → f waltz swell across A3–C5!',
      ),
      targetAtoms: [
        'roadmap:volta-1-2',
        'roadmap:repeat-barline',
        'rhythm:dynamic-clap-contrast',
        'pitch:low-a3-b3',
        'articulation:staccato-tenuto',
      ],
      rhythmExercise: {
        id: 'waltz-s4-rhythm',
        title: rubyText(
          [
            { text: 'リボン・ワルツ：' },
            { text: '1・2番', rt: 'いち・にばん' },
            { text: 'カッコ＆' },
            MUSIC_RUBY.kyoujaku,
            { text: 'スウェル' },
          ],
          'Ribbon Waltz: 1./2. Volta & Dynamic Swell',
        ),
        pillar: 'rhythm-reading',
        runner: 'roadmap-read',
        modalities: ['clap-read'],
        stage: 4,
        meter: { beats: 3, beatType: 4 },
        tempoBpm: 102,
        writtenKey: 'C',
        transposeSemitones: 0,
        staffNotation: 'rhythm',
        throughLineId: 'starlight-ribbon-waltz',
        skillAtomIds: [
          'roadmap:volta-1-2',
          'roadmap:repeat-barline',
          'rhythm:dynamic-clap-contrast',
          'rhythm:dotted-quarter-eighth',
        ],
        rhythmSyllablesJa: ['ターン', 'タ', 'タン', 'タン', 'タン', 'タン', 'ターー', 'ウン'],
        rhythmCountsEn: ['1 - 2', '&', '3', '1', '2', '3', '1 - 2', '(3)'],
        coachTip: rubyText(
          [
            { text: '1回目', rt: 'いっかいめ' },
            { text: 'は「1.」からリピートへ！' },
            { text: '2回目', rt: 'にかいめ' },
            { text: 'は「1.」を' },
            { text: '飛', rt: 'と' },
            { text: 'びこえて「2.」の f で' },
            { text: '華', rt: 'はな' },
            { text: 'やかに' },
            { text: '決', rt: 'き' },
            { text: 'めよう。' },
          ],
          'Take the 1st ending back to the repeat on pass 1, then leap over it into the glowing f 2nd ending!',
        ),
        scoreHtml: `<music-staff notation="rhythm" meter="3/4">
  <music-measure meter="3/4" repeat-start>
    <music-tempo bpm="102" beat="quarter"></music-tempo>
    <music-dynamics level="mf"></music-dynamics>
    <music-rhythm duration="quarter" dots="1"></music-rhythm>
    <music-rhythm duration="eighth"></music-rhythm>
    <music-rhythm duration="quarter"></music-rhythm>
  </music-measure>
  <music-measure>
    <music-rhythm duration="quarter"></music-rhythm>
    <music-rhythm duration="quarter"></music-rhythm>
    <music-rhythm duration="quarter"></music-rhythm>
  </music-measure>
  <music-measure ending="1" end-bar="repeat-end" repeat-count="1">
    <music-rhythm duration="half"></music-rhythm>
    <music-rest duration="quarter"></music-rest>
  </music-measure>
  <music-measure ending="2" end-bar="final">
    <music-dynamics level="f"></music-dynamics>
    <music-rhythm duration="quarter" dots="1">
      <music-articulation type="accent"></music-articulation>
    </music-rhythm>
    <music-rhythm duration="eighth"></music-rhythm>
    <music-rhythm duration="quarter"></music-rhythm>
  </music-measure>
</music-staff>`,
      },
      trumpetExercise: {
        id: 'waltz-s4-trumpet',
        title: rubyText(
          [
            { text: 'リボン・ワルツ：' },
            { text: '1・2番', rt: 'いち・にばん' },
            { text: 'カッコ' },
            { text: '変奏', rt: 'へんそう' },
            { text: 'フレーズ' },
          ],
          'Ribbon Waltz: Volta & Swell Variation',
        ),
        pillar: 'trumpet-pitch',
        runner: 'trumpet-play',
        modalities: ['trumpet-mic'],
        stage: 4,
        meter: { beats: 3, beatType: 4 },
        tempoBpm: 102,
        writtenKey: 'C',
        transposeSemitones: -2,
        staffNotation: 'treble',
        throughLineId: 'starlight-ribbon-waltz',
        skillAtomIds: [
          'roadmap:volta-1-2',
          'roadmap:repeat-barline',
          'pitch:low-a3-b3',
          'articulation:staccato-tenuto',
        ],
        minWrittenPitch: 'A3',
        maxWrittenPitch: 'C5',
        coachTip: rubyText(
          [
            { text: '低', rt: 'ひく' },
            { text: 'いラ（A3・1-2）をあたたかく' },
            { text: '響', rt: 'ひび' },
            { text: 'かせて、' },
            { text: '2番', rt: 'にばん' },
            { text: 'カッコの f では' },
            { text: '高', rt: 'たか' },
            { text: 'いド（C5）まで' },
            { text: '堂々', rt: 'どうどう' },
            { text: 'と' },
            { text: '広', rt: 'ひろ' },
            { text: 'げよう！' },
          ],
          'Let low A3 resonate warmly on mf, then bloom into a radiant f in the 2nd ending up to C5!',
        ),
        coachTipNoFingerings: rubyText(
          [
            { text: '低', rt: 'ひく' },
            { text: 'いラ（A3）をあたたかく' },
            { text: '響', rt: 'ひび' },
            { text: 'かせて、2番カッコの f では' },
            { text: '高', rt: 'たか' },
            { text: 'いド（C5）まで' },
            { text: '堂々', rt: 'どうどう' },
            { text: 'と' },
            { text: '広', rt: 'ひろ' },
            { text: 'げよう！' },
          ],
          'Let low A3 resonate warmly on mf, then bloom into a radiant f in the 2nd ending up to C5!',
        ),
        scoreHtml: `<music-staff instrument="trumpet" clef="treble" key="C" meter="3/4">
  <music-measure meter="3/4" repeat-start>
    <music-tempo bpm="102" beat="quarter"></music-tempo>
    <music-dynamics level="mf"></music-dynamics>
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
  <music-measure ending="1" end-bar="repeat-end" repeat-count="1">
    <music-note pitch="F4" duration="half"></music-note>
    <music-rest duration="quarter"></music-rest>
  </music-measure>
  <music-measure ending="2" end-bar="final">
    <music-dynamics level="f"></music-dynamics>
    <music-note pitch="B4" duration="quarter" dots="1">
      <music-articulation type="accent"></music-articulation>
    </music-note>
    <music-note pitch="A4" duration="eighth"></music-note>
    <music-note pitch="C5" duration="quarter">
      <music-articulation type="tenuto"></music-articulation>
    </music-note>
  </music-measure>
</music-staff>`,
      },
    },

    // =========================================================================
    // STAGE 5: Concert Grand Finale (1./2. Endings + D.S. al Coda & D5 Peak)
    // =========================================================================
    {
      stage: 5,
      name: STAGE_NAMES[5],
      storyBeat: rubyText(
        [
          { text: '【' },
          { text: '中級', rt: 'ちゅうきゅう' },
          { text: 'グランド・フィナーレ】1・2番カッコと D.S. al Coda の' },
          { text: '楽譜', rt: 'がくふ' },
          { text: 'の地図を読み切って、きらめく高いレ（D5）の頂点へ！' },
        ],
        'Intermediate Grand Finale • Master 1st/2nd endings + D.S. al Coda and soar to a shining D5 peak!',
      ),
      targetAtoms: [
        'roadmap:volta-1-2',
        'roadmap:ds-al-coda',
        'rhythm:dotted-quarter-eighth',
        'rhythm:meter-3-4-waltz',
        'pitch:d5-1',
      ],
      rhythmExercise: {
        id: 'waltz-s5-rhythm',
        title: rubyText(
          [
            { text: 'リボン・ワルツ：' },
            { text: '1・2番', rt: 'いち・にばん' },
            { text: 'カッコ＋D.S. al Coda ' },
            { text: '地図', rt: 'ちず' },
          ],
          'Ribbon Waltz: Volta + D.S. al Coda Roadmap',
        ),
        pillar: 'rhythm-reading',
        runner: 'roadmap-read',
        modalities: ['clap-read'],
        stage: 5,
        meter: { beats: 3, beatType: 4 },
        tempoBpm: 102,
        writtenKey: 'C',
        transposeSemitones: 0,
        staffNotation: 'rhythm',
        throughLineId: 'starlight-ribbon-waltz',
        skillAtomIds: [
          'roadmap:volta-1-2',
          'roadmap:ds-al-coda',
          'rhythm:meter-3-4-waltz',
          'rhythm:dotted-quarter-eighth',
        ],
        rhythmSyllablesJa: [
          'ターン',
          'タ',
          'タン',
          'ターー',
          'ウン',
          'タン',
          'タタ',
          'タン',
          'ターーー',
        ],
        rhythmCountsEn: ['1 - 2', '&', '3', '1 - 2', '(3)', '1', '2 &', '3', '1 - 2 - 3'],
        coachTip: rubyText(
          [
            { text: '①' },
            { text: '1番', rt: 'いちばん' },
            { text: 'カッコ→リピート ②' },
            { text: '2番', rt: 'にばん' },
            {
              text: 'カッコの D.S. al Coda でセーニョ（𝄋）へ ③To Coda からコーダ（𝄌）へジャンプ！',
            },
          ],
          'Follow the full concert roadmap: 1st ending → repeat → 2nd ending (D.S. al Coda) → Segno → To Coda → Coda!',
        ),
        scoreHtml: `<music-staff notation="rhythm" meter="3/4">
  <music-measure meter="3/4" repeat-start nav-marker="segno">
    <music-tempo bpm="102" beat="quarter"></music-tempo>
    <music-rhythm duration="quarter" dots="1"></music-rhythm>
    <music-rhythm duration="eighth"></music-rhythm>
    <music-rhythm duration="quarter"></music-rhythm>
  </music-measure>
  <music-measure nav-jump="to-coda">
    <music-rhythm duration="half"></music-rhythm>
    <music-rest duration="quarter"></music-rest>
  </music-measure>
  <music-measure ending="1" end-bar="repeat-end" repeat-count="1">
    <music-rhythm duration="quarter"></music-rhythm>
    <music-rhythm duration="eighth"></music-rhythm>
    <music-rhythm duration="eighth"></music-rhythm>
    <music-rhythm duration="quarter"></music-rhythm>
  </music-measure>
  <music-measure ending="2" nav-jump="ds-al-coda">
    <music-rhythm duration="quarter" dots="1"></music-rhythm>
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
            { text: '星空', rt: 'ほしぞら' },
            { text: 'のリボン・ワルツ（' },
            { text: '中級', rt: 'ちゅうきゅう' },
            { text: 'グランド・フィナーレ）' },
          ],
          'Starlight Ribbon Waltz (Concert Grand Finale)',
        ),
        pillar: 'trumpet-pitch',
        runner: 'trumpet-play',
        modalities: ['trumpet-mic'],
        stage: 5,
        meter: { beats: 3, beatType: 4 },
        tempoBpm: 102,
        writtenKey: 'C',
        transposeSemitones: -2,
        staffNotation: 'treble',
        throughLineId: 'starlight-ribbon-waltz',
        skillAtomIds: [
          'roadmap:volta-1-2',
          'roadmap:ds-al-coda',
          'rhythm:dotted-quarter-eighth',
          'pitch:d5-1',
        ],
        minWrittenPitch: 'A3',
        maxWrittenPitch: 'D5',
        coachTip: rubyText(
          [
            { text: 'コーダで' },
            { text: '迎', rt: 'むか' },
            { text: 'える' },
            { text: '高', rt: 'たか' },
            { text: 'いレ（D5・' },
            { text: '1番', rt: 'いちばん' },
            { text: '）は' },
            { text: '星', rt: 'ほし' },
            { text: 'がキラッと' },
            { text: '光', rt: 'ひか' },
            { text: 'るみたいに' },
            { text: '軽', rt: 'かろ' },
            { text: 'やかに！' },
            { text: '最後', rt: 'さいご' },
            { text: 'は' },
            { text: '高', rt: 'たか' },
            { text: 'いドで' },
            { text: '優雅', rt: 'ゆうが' },
            { text: 'にしめくくろう。' },
          ],
          'Let the shining D5 peak in the Coda sparkle with steady breath, then settle gracefully onto the final C5!',
        ),
        coachTipNoFingerings: rubyText(
          [
            { text: 'コーダで' },
            { text: '迎', rt: 'むか' },
            { text: 'える' },
            { text: '高', rt: 'たか' },
            { text: 'いレ（D5）は' },
            { text: '星', rt: 'ほし' },
            { text: 'がキラッと' },
            { text: '光', rt: 'ひか' },
            { text: 'るみたいに' },
            { text: '軽', rt: 'かろ' },
            { text: 'やかに！' },
            { text: '最後', rt: 'さいご' },
            { text: 'は' },
            { text: '高', rt: 'たか' },
            { text: 'いドで' },
            { text: '優雅', rt: 'ゆうが' },
            { text: 'にしめくくろう。' },
          ],
          'Let the shining D5 peak in the Coda sparkle with steady breath, then settle gracefully onto the final C5!',
        ),
        scoreHtml: `<music-staff instrument="trumpet" clef="treble" key="C" meter="3/4">
  <music-measure meter="3/4">
    <music-tempo bpm="102" beat="quarter"></music-tempo>
    <music-dynamics level="mp"></music-dynamics>
    <music-note pitch="A3" duration="quarter"></music-note>
    <music-note pitch="C4" duration="quarter"></music-note>
    <music-note pitch="E4" duration="quarter"></music-note>
  </music-measure>
  <music-measure repeat-start nav-marker="segno">
    <music-dynamics level="mf"></music-dynamics>
    <music-note pitch="G4" duration="quarter" dots="1"></music-note>
    <music-note pitch="A4" duration="eighth"></music-note>
    <music-note pitch="B4" duration="quarter"></music-note>
  </music-measure>
  <music-measure nav-jump="to-coda">
    <music-note pitch="C5" duration="half">
      <music-articulation type="tenuto"></music-articulation>
    </music-note>
    <music-note pitch="G4" duration="quarter"></music-note>
  </music-measure>
  <music-measure ending="1" end-bar="repeat-end" repeat-count="1">
    <music-note pitch="F4" duration="quarter"></music-note>
    <music-note pitch="E4" duration="quarter"></music-note>
    <music-note pitch="D4" duration="quarter"></music-note>
  </music-measure>
  <music-measure ending="2" nav-jump="ds-al-coda">
    <music-note pitch="A4" duration="quarter" dots="1"></music-note>
    <music-note pitch="B4" duration="eighth"></music-note>
    <music-note pitch="G4" duration="quarter"></music-note>
  </music-measure>
  <music-measure nav-marker="coda">
    <music-dynamics level="f"></music-dynamics>
    <music-note pitch="C5" duration="quarter"></music-note>
    <music-note pitch="D5" duration="quarter">
      <music-articulation type="accent"></music-articulation>
    </music-note>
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
