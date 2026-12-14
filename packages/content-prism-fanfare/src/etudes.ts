import type { RhythmEtude } from '@sakiko/pedagogy';
import { MUSIC_RUBY, plainText, rubyText } from './copy.js';

/**
 * 6 Standalone Progressive Rhythm-Clapping & Score-Reading Etudes
 * (Horn-free literacy studio usable at any time without a trumpet).
 */
export const PRISM_RHYTHM_ETUDES: readonly RhythmEtude[] = [
  // ---------------------------------------------------------------------------
  // Etude 1: Quarter & Rest Pulse
  // ---------------------------------------------------------------------------
  {
    id: 'etude-01-pulse-rest',
    order: 1,
    title: rubyText(
      [
        { text: 'エチュード1：' },
        MUSIC_RUBY.tebyoushi,
        { text: 'パルスと' },
        MUSIC_RUBY.shibuKyuufu,
      ],
      'Etude 1: Quarter Pulse & Rests',
    ),
    focusLabel: rubyText(
      [{ text: 'タン・ウン・ターーのきほん' }],
      'Steady quarter pulse & silent rests',
    ),
    exercise: {
      id: 'etude-01-pulse-rest-ex',
      title: rubyText([{ text: 'タンとウンで4拍パルス' }], '4-Beat Quarter & Rest Pulse'),
      pillar: 'rhythm-reading',
      runner: 'mic-clap',
      modalities: ['clap-read', 'silent-valve'],
      stage: 1,
      meter: { beats: 4, beatType: 4 },
      tempoBpm: 92,
      writtenKey: 'C',
      transposeSemitones: 0,
      staffNotation: 'rhythm',
      skillAtomIds: ['rhythm:quarter-pulse', 'rhythm:quarter-rest', 'rhythm:half-whole-sustain'],
      rhythmSyllablesJa: ['タン', 'タン', 'タン', 'ウン', 'タン', 'ウン', 'ターー'],
      rhythmCountsEn: ['1', '2', '3', '(4)', '1', '(2)', '3 - 4'],
      coachTip: rubyText(
        [
          MUSIC_RUBY.shibuKyuufu,
          { text: '（ウン）でうっかりたたかないように、手をパーにひらいてリズムを感じよう！' },
        ],
        'Open your hands on every quarter rest so silence feels just as rhythmic as your claps!',
      ),
      scoreHtml: `<music-staff notation="rhythm" meter="4/4">
  <music-measure meter="4/4">
    <music-tempo bpm="92" beat="quarter"></music-tempo>
    <music-rhythm duration="quarter"></music-rhythm>
    <music-rhythm duration="quarter"></music-rhythm>
    <music-rhythm duration="quarter"></music-rhythm>
    <music-rest duration="quarter"></music-rest>
  </music-measure>
  <music-measure>
    <music-rhythm duration="quarter"></music-rhythm>
    <music-rest duration="quarter"></music-rest>
    <music-rhythm duration="half"></music-rhythm>
  </music-measure>
  <music-measure>
    <music-rest duration="quarter"></music-rest>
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
  },

  // ---------------------------------------------------------------------------
  // Etude 2: Paired Eighths & 4/4 vs 2/4 Meter Awareness
  // ---------------------------------------------------------------------------
  {
    id: 'etude-02-paired-eighths',
    order: 2,
    title: rubyText(
      [{ text: 'エチュード2：はずむタタ（八分音符）と' }, MUSIC_RUBY.hyoushi, { text: 'チェンジ' }],
      'Etude 2: Paired Eighths & 4/4 vs 2/4',
    ),
    focusLabel: plainText('タタ・タン＋4/4と2/4の読み分け', 'Beamed eighths & meter changes'),
    exercise: {
      id: 'etude-02-paired-eighths-ex',
      title: plainText('2/4拍子のタタ・ステップ', '2/4 Paired-Eighths Step'),
      pillar: 'rhythm-reading',
      runner: 'mic-clap',
      modalities: ['clap-read', 'silent-valve'],
      stage: 2,
      meter: { beats: 2, beatType: 4 },
      tempoBpm: 96,
      writtenKey: 'C',
      transposeSemitones: 0,
      staffNotation: 'rhythm',
      skillAtomIds: ['rhythm:beamed-eighths', 'rhythm:half-whole-rest', 'rhythm:meter-4-4-vs-2-4'],
      rhythmSyllablesJa: ['タン', 'タタ', 'タタ', 'タン', 'ウン', 'ウン', 'タタ', 'タン'],
      rhythmCountsEn: ['1', '2 &', '1 &', '2', '(1 - 2)', '1 &', '2'],
      coachTip: rubyText(
        [
          { text: '2/4 ' },
          MUSIC_RUBY.hyoushi,
          { text: 'は1' },
          MUSIC_RUBY.shousetsu,
          { text: 'に2拍！4/4よりも早く次の' },
          MUSIC_RUBY.shousetsu,
          { text: 'が来るから、目を1拍先へ動かして読もう。' },
        ],
        'In 2/4 time each bar has just 2 beats—keep your eyes one beat ahead compared to 4/4!',
      ),
      scoreHtml: `<music-staff notation="rhythm" meter="2/4">
  <music-measure meter="2/4">
    <music-tempo bpm="96" beat="quarter"></music-tempo>
    <music-rhythm duration="quarter"></music-rhythm>
    <music-rhythm duration="eighth"></music-rhythm>
    <music-rhythm duration="eighth"></music-rhythm>
  </music-measure>
  <music-measure>
    <music-rhythm duration="eighth"></music-rhythm>
    <music-rhythm duration="eighth"></music-rhythm>
    <music-rhythm duration="quarter"></music-rhythm>
  </music-measure>
  <music-measure>
    <music-rest duration="half"></music-rest>
  </music-measure>
  <music-measure end-bar="final">
    <music-rhythm duration="eighth"></music-rhythm>
    <music-rhythm duration="eighth"></music-rhythm>
    <music-rhythm duration="quarter"></music-rhythm>
  </music-measure>
</music-staff>`,
    },
  },

  // ---------------------------------------------------------------------------
  // Etude 3: Ties Across Beats & Barlines (Hold-Duration Sustain Pad)
  // ---------------------------------------------------------------------------
  {
    id: 'etude-03-ties-sustain',
    order: 3,
    title: rubyText(
      [{ text: 'エチュード3：タイをつなぐ音の長さホールド' }],
      'Etude 3: Ties Across Beats & Barlines',
    ),
    focusLabel: plainText('たたき直さず長くのばす練習', 'Sustain ties without re-attacking'),
    exercise: {
      id: 'etude-03-ties-sustain-ex',
      title: plainText('タイと休符のホールド・チャレンジ', 'Tie & Rest Hold Challenge'),
      pillar: 'rhythm-reading',
      runner: 'sustain-pad',
      modalities: ['clap-read', 'silent-valve'],
      stage: 3,
      meter: { beats: 4, beatType: 4 },
      tempoBpm: 88,
      writtenKey: 'C',
      transposeSemitones: 0,
      staffNotation: 'rhythm',
      skillAtomIds: ['rhythm:tie-across-beat', 'rhythm:half-whole-sustain', 'rhythm:quarter-rest'],
      rhythmSyllablesJa: ['タン', 'ターー', 'タン', 'ターー', 'タン', 'ターーーー'],
      rhythmCountsEn: ['1', '2 - 3', '4', '1 - 2', '3', '4 - 1 - 2'],
      coachTip: rubyText(
        [
          {
            text: 'タイの2つ目の音で押し直さないで！パッド（またはスペースキー）を休符の直前までピタッと押し続けよう。',
          },
        ],
        'Hold the rhythm pad (or Spacebar) straight through every tie and release cleanly right on the rest!',
      ),
      scoreHtml: `<music-staff notation="rhythm" meter="4/4">
  <music-measure meter="4/4">
    <music-tempo bpm="88" beat="quarter"></music-tempo>
    <music-rhythm duration="quarter"></music-rhythm>
    <music-rhythm duration="quarter" tie="start"></music-rhythm>
    <music-rhythm duration="quarter" tie="end"></music-rhythm>
    <music-rhythm duration="quarter"></music-rhythm>
  </music-measure>
  <music-measure>
    <music-rhythm duration="half"></music-rhythm>
    <music-rest duration="quarter"></music-rest>
    <music-rhythm duration="quarter" tie="start"></music-rhythm>
  </music-measure>
  <music-measure>
    <music-rhythm duration="half" tie="end"></music-rhythm>
    <music-rhythm duration="quarter"></music-rhythm>
    <music-rest duration="quarter"></music-rest>
  </music-measure>
  <music-measure end-bar="final">
    <music-rhythm duration="quarter"></music-rhythm>
    <music-rhythm duration="quarter" tie="start"></music-rhythm>
    <music-rhythm duration="half" tie="end"></music-rhythm>
  </music-measure>
</music-staff>`,
    },
  },

  // ---------------------------------------------------------------------------
  // Etude 4: Dotted-Quarter + Eighth & Upbeat Rests (on 5-Line Treble Staff)
  // ---------------------------------------------------------------------------
  {
    id: 'etude-04-dotted-eighth-hook',
    order: 4,
    title: rubyText(
      [
        { text: 'エチュード4：' },
        MUSIC_RUBY.futenshibuOnpu,
        { text: 'と' },
        MUSIC_RUBY.hachibuKyuufu,
        { text: 'の' },
        MUSIC_RUBY.urabaku,
      ],
      'Etude 4: Dotted-Quarter + Eighth & Upbeats',
    ),
    focusLabel: rubyText(
      [
        { text: '5線譜での' },
        MUSIC_RUBY.dokufu,
        { text: '＆' },
        MUSIC_RUBY.kyoujaku,
        { text: 'クラップ' },
      ],
      '5-line score reading & dynamic contrast',
    ),
    exercise: {
      id: 'etude-04-dotted-eighth-hook-ex',
      title: rubyText(
        [
          { text: '5線譜の' },
          MUSIC_RUBY.futenshibuOnpu,
          { text: '＆アクセント' },
          MUSIC_RUBY.tebyoushi,
        ],
        '5-Line Dotted-Quarter & Accent Claps',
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
      skillAtomIds: [
        'rhythm:dotted-quarter-eighth',
        'rhythm:upbeat-eighth-rest',
        'rhythm:dynamic-clap-contrast',
      ],
      rhythmSyllablesJa: ['ターン', 'タ', 'タン', 'タン', 'ウンタ', 'タン', 'ターー'],
      rhythmCountsEn: ['1 - 2', '&', '3', '4', '(1) &', '2', '3 - 4'],
      coachTip: rubyText(
        [
          MUSIC_RUBY.futenshibuOnpu,
          {
            text: 'は「1・と・2」まで待ってから「と（＆）」でクラップ！p と f の強弱の差もつけよう。',
          },
        ],
        'Count "1 & 2" inside every dotted quarter before clapping the "&"! Show a clear difference between p and f.',
      ),
      scoreHtml: `<music-staff instrument="trumpet" clef="treble" key="C" meter="4/4">
  <music-measure meter="4/4">
    <music-tempo bpm="96" beat="quarter"></music-tempo>
    <music-dynamics level="p"></music-dynamics>
    <music-note pitch="C4" duration="quarter" dots="1"></music-note>
    <music-note pitch="D4" duration="eighth"></music-note>
    <music-note pitch="E4" duration="quarter"></music-note>
    <music-note pitch="G4" duration="quarter"></music-note>
  </music-measure>
  <music-measure>
    <music-rest duration="eighth"></music-rest>
    <music-note pitch="G4" duration="eighth"></music-note>
    <music-note pitch="A4" duration="quarter"></music-note>
    <music-note pitch="G4" duration="half"></music-note>
  </music-measure>
  <music-measure>
    <music-dynamics level="f"></music-dynamics>
    <music-note pitch="E4" duration="quarter" dots="1">
      <music-articulation type="accent"></music-articulation>
    </music-note>
    <music-note pitch="F4" duration="eighth"></music-note>
    <music-rest duration="eighth"></music-rest>
    <music-note pitch="G4" duration="eighth">
      <music-articulation type="accent"></music-articulation>
    </music-note>
    <music-note pitch="C5" duration="quarter"></music-note>
  </music-measure>
  <music-measure end-bar="final">
    <music-note pitch="C5" duration="half">
      <music-articulation type="accent"></music-articulation>
    </music-note>
    <music-rest duration="half"></music-rest>
  </music-measure>
</music-staff>`,
    },
  },

  // ---------------------------------------------------------------------------
  // Etude 5: Disappearing Metronome Internal Pulse
  // ---------------------------------------------------------------------------
  {
    id: 'etude-05-disappearing-metronome',
    order: 5,
    title: rubyText(
      [{ text: 'エチュード5：消えるメトロノーム・チャレンジ' }],
      'Etude 5: Disappearing Metronome Pulse',
    ),
    focusLabel: plainText('体内テンポをキープする力', 'Internal pulse without click track'),
    exercise: {
      id: 'etude-05-disappearing-metronome-ex',
      title: plainText('2小節クリック＋2小節サイレント', '2 Bars Click + 2 Bars Silent Pulse'),
      pillar: 'rhythm-reading',
      runner: 'mic-clap',
      modalities: ['clap-read', 'silent-valve'],
      stage: 3,
      meter: { beats: 4, beatType: 4 },
      tempoBpm: 100,
      writtenKey: 'C',
      transposeSemitones: 0,
      staffNotation: 'rhythm',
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
      rhythmSyllablesJa: ['タン', 'タタ', 'タン', 'ウン', 'タタ', 'タン', 'ターー'],
      rhythmCountsEn: ['1', '2 &', '3', '(4)', '1 &', '2', '3 - 4'],
      coachTip: rubyText(
        [
          { text: '3・4' },
          MUSIC_RUBY.shousetsu,
          {
            text: '目はメトロノームが消えるよ！足先や心の中で「1・2・3・4」を刻み続けてゴールしよう。',
          },
        ],
        'The metronome mutes on bars 3 and 4! Keep the steady beat alive inside your head until the final bar.',
      ),
      scoreHtml: `<music-staff notation="rhythm" meter="4/4">
  <music-measure meter="4/4">
    <music-tempo bpm="100" beat="quarter"></music-tempo>
    <music-rhythm duration="quarter"></music-rhythm>
    <music-rhythm duration="eighth"></music-rhythm>
    <music-rhythm duration="eighth"></music-rhythm>
    <music-rhythm duration="quarter"></music-rhythm>
    <music-rest duration="quarter"></music-rest>
  </music-measure>
  <music-measure>
    <music-rhythm duration="eighth"></music-rhythm>
    <music-rhythm duration="eighth"></music-rhythm>
    <music-rhythm duration="quarter"></music-rhythm>
    <music-rhythm duration="half"></music-rhythm>
  </music-measure>
  <music-measure>
    <music-rhythm duration="quarter"></music-rhythm>
    <music-rest duration="quarter"></music-rest>
    <music-rhythm duration="eighth"></music-rhythm>
    <music-rhythm duration="eighth"></music-rhythm>
    <music-rhythm duration="quarter"></music-rhythm>
  </music-measure>
  <music-measure end-bar="final">
    <music-rhythm duration="quarter"></music-rhythm>
    <music-rhythm duration="quarter"></music-rhythm>
    <music-rhythm duration="half"></music-rhythm>
  </music-measure>
</music-staff>`,
    },
  },

  // ---------------------------------------------------------------------------
  // Etude 6: 1./2. Volta + D.S. al Coda Roadmap Reading
  // ---------------------------------------------------------------------------
  {
    id: 'etude-06-volta-ds-coda',
    order: 6,
    title: rubyText(
      [{ text: 'エチュード6：1・2番カッコ＆D.S. al Coda 地図' }, MUSIC_RUBY.dokufu],
      'Etude 6: 1./2. Volta & D.S. al Coda Roadmap',
    ),
    focusLabel: rubyText(
      [{ text: '合奏でも迷わない' }, { text: '楽譜', rt: 'がくふ' }, { text: 'の地図読み' }],
      'Band-ready repeat, volta & coda navigation',
    ),
    exercise: {
      id: 'etude-06-volta-ds-coda-ex',
      title: plainText(
        'リピート・カッコ・D.S. al Coda マスター',
        'Repeat, Volta & D.S. al Coda Master',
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
      skillAtomIds: [
        'roadmap:repeat-barline',
        'roadmap:volta-1-2',
        'roadmap:ds-al-coda',
        'rhythm:triplet-fanfare',
      ],
      rhythmSyllablesJa: ['タン', 'タタ', 'ターー', 'タタタ', 'タン', 'ターー'],
      rhythmCountsEn: ['1', '2 &', '3 - 4', '1 trip-let', '2', '3 - 4'],
      coachTip: rubyText(
        [
          {
            text: '①1番カッコ→リピート ②2番カッコ→D.S.からセーニョ（𝄋）へ戻り ③To Codaからコーダ（𝄌）へ！吹奏楽でも大活やくする',
          },
          MUSIC_RUBY.dokufu,
          { text: 'ワザだよ！' },
        ],
        'Track the full concert-band roadmap: 1st ending → repeat → 2nd ending → D.S. back to Segno → To Coda → Coda!',
      ),
      scoreHtml: `<music-staff notation="rhythm" meter="4/4">
  <music-measure meter="4/4" repeat-start nav-marker="segno">
    <music-tempo bpm="100" beat="quarter"></music-tempo>
    <music-rhythm duration="quarter"></music-rhythm>
    <music-rhythm duration="eighth"></music-rhythm>
    <music-rhythm duration="eighth"></music-rhythm>
    <music-rhythm duration="half"></music-rhythm>
  </music-measure>
  <music-measure nav-jump="to-coda">
    <music-tuplet actual="3" normal="2">
      <music-rhythm duration="eighth"></music-rhythm>
      <music-rhythm duration="eighth"></music-rhythm>
      <music-rhythm duration="eighth"></music-rhythm>
    </music-tuplet>
    <music-rhythm duration="quarter"></music-rhythm>
    <music-rhythm duration="half"></music-rhythm>
  </music-measure>
  <music-measure ending="1" end-bar="repeat-end" repeat-count="1">
    <music-rhythm duration="quarter"></music-rhythm>
    <music-rhythm duration="quarter"></music-rhythm>
    <music-rhythm duration="quarter"></music-rhythm>
    <music-rest duration="quarter"></music-rest>
  </music-measure>
  <music-measure ending="2" nav-jump="ds-al-coda">
    <music-rhythm duration="quarter" dots="1"></music-rhythm>
    <music-rhythm duration="eighth"></music-rhythm>
    <music-rhythm duration="half"></music-rhythm>
  </music-measure>
  <music-measure nav-marker="coda" end-bar="final">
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
  },
];
