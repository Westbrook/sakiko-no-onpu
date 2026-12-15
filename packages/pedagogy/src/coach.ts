import {
  BB_TRUMPET_TRANSPOSE_SEMITONES,
  getPitchDisplayLabels,
  getValveFingering,
} from './transposition';
import type {
  DiagnosticTag,
  ExerciseSpec,
  InstrumentId,
  Locale,
  NoteEvaluation,
  NoteEvaluationStatus,
  RubySegment,
  RubyText,
  SessionDiagnostics,
  ThroughLineStageSpec,
} from './types';

export interface CoachingOptions {
  /** Whether trumpet valve numbers and fingering guidance may appear in coaching text and badges. Defaults to `true`. */
  readonly showFingerings?: boolean;
  /** Featured instrument (`trumpet`, `harp`, or `voice`). Non-trumpet instruments always suppress trumpet valve hints. */
  readonly instrument?: InstrumentId;
}

/**
 * Resolve an exercise's coach tip respecting the learner's `showFingerings` preference and featured instrument.
 */
export function resolveExerciseCoachTip(
  exercise: ExerciseSpec,
  showFingerings: boolean,
  instrument: InstrumentId = 'trumpet',
): RubyText {
  const allowFingerings = showFingerings && instrument === 'trumpet';
  return allowFingerings ? exercise.coachTip : (exercise.coachTipNoFingerings ?? exercise.coachTip);
}

/**
 * Resolve an exercise's optional subtitle respecting the learner's `showFingerings` preference and featured instrument.
 */
export function resolveExerciseSubtitle(
  exercise: ExerciseSpec,
  showFingerings: boolean,
  instrument: InstrumentId = 'trumpet',
): RubyText | undefined {
  const allowFingerings = showFingerings && instrument === 'trumpet';
  return allowFingerings ? exercise.subtitle : (exercise.subtitleNoFingerings ?? exercise.subtitle);
}

/**
 * Resolve a Through-Line stage story beat respecting the learner's `showFingerings` preference and featured instrument.
 */
export function resolveStageStoryBeat(
  stageSpec: ThroughLineStageSpec,
  showFingerings: boolean,
  instrument: InstrumentId = 'trumpet',
): RubyText {
  const allowFingerings = showFingerings && instrument === 'trumpet';
  return allowFingerings
    ? stageSpec.storyBeat
    : (stageSpec.storyBeatNoFingerings ?? stageSpec.storyBeat);
}

export interface CoachingMessage {
  readonly headline: RubyText;
  readonly advice: RubyText;
  readonly nextStep: RubyText;
  readonly source: 'deterministic' | 'browser-ai';
}

interface TagCopyEntry {
  readonly headline: RubyText;
  readonly advice: RubyText;
  readonly nextStep: RubyText;
}

const DIAGNOSTIC_COPY: Readonly<Record<DiagnosticTag, TagCopyEntry>> = {
  'clapped-during-rest': {
    headline: {
      ja: '休符の「ウン」をたいせつにしよう！',
      jaRuby: [{ text: '休符', rt: 'きゅうふ' }, { text: 'の「ウン」をたいせつにしよう！' }],
      en: 'Give those rests a proud, silent beat!',
    },
    advice: {
      ja: 'お休みのマークのところで手がうごいちゃったよ。休符は手をひらいて心の中で「ウン」と言うとピタッと止まれるよ！',
      jaRuby: [
        { text: 'お' },
        { text: '休', rt: 'やす' },
        { text: 'みのマークのところで' },
        { text: '手', rt: 'て' },
        { text: 'がうごいちゃったよ。' },
        { text: '休符', rt: 'きゅうふ' },
        { text: 'は' },
        { text: '手', rt: 'て' },
        { text: 'をひらいて' },
        { text: '心', rt: 'こころ' },
        { text: 'の' },
        { text: '中', rt: 'なか' },
        { text: 'で「ウン」と' },
        { text: '言', rt: 'い' },
        { text: 'うとピタッと' },
        { text: '止', rt: 'と' },
        { text: 'まれるよ！' },
      ],
      en: 'A clap slipped into a rest. Open your hands wide and whisper "rest" on silent beats.',
    },
    nextStep: {
      ja: '1小節だけリズム言葉（タン・ウン）を言いながら手拍子してみよう！',
      jaRuby: [
        { text: '1' },
        { text: '小節', rt: 'しょうせつ' },
        { text: 'だけリズム' },
        { text: '言葉', rt: 'ことば' },
        { text: '（タン・ウン）を' },
        { text: '言', rt: 'い' },
        { text: 'いながら' },
        { text: '手拍子', rt: 'てびょうし' },
        { text: 'してみよう！' },
      ],
      en: 'Try clapping that single bar once while counting "1, rest" out loud.',
    },
  },
  'reclapped-tied-note': {
    headline: {
      ja: 'タイの2つ目は叩き直さずにつなげよう！',
      jaRuby: [
        { text: 'タイの2つ' },
        { text: '目', rt: 'め' },
        { text: 'は' },
        { text: '叩', rt: 'たた' },
        { text: 'き' },
        { text: '直', rt: 'なお' },
        { text: 'さずにつなげよう！' },
      ],
      en: 'Hold right through the tie—no second clap!',
    },
    advice: {
      ja: 'タイのアーチで結ばれた音は、ぜんぶ合わせて1つの長い音だよ。2つ目の音符で手を離さずキープしよう。',
      jaRuby: [
        { text: 'タイのアーチで' },
        { text: '結', rt: 'むす' },
        { text: 'ばれた' },
        { text: '音', rt: 'おと' },
        { text: 'は、ぜんぶ' },
        { text: '合', rt: 'あ' },
        { text: 'わせて1つの' },
        { text: '長', rt: 'なが' },
        { text: 'い' },
        { text: '音', rt: 'おと' },
        { text: 'だよ。2つ' },
        { text: '目', rt: 'め' },
        { text: 'の' },
        { text: '音符', rt: 'おんぷ' },
        { text: 'で' },
        { text: '手', rt: 'て' },
        { text: 'を' },
        { text: '離', rt: 'はな' },
        { text: 'さずキープしよう。' },
      ],
      en: 'A tie glues two notes into one continuous sound. Keep holding across the second notehead.',
    },
    nextStep: {
      ja: 'リズムパッドを押しっぱなしにしてタイの長さを体でおぼえよう！',
      jaRuby: [
        { text: 'リズムパッドを' },
        { text: '押', rt: 'お' },
        { text: 'しっぱなしにしてタイの' },
        { text: '長', rt: 'なが' },
        { text: 'さを' },
        { text: '体', rt: 'からだ' },
        { text: 'でおぼえよう！' },
      ],
      en: 'Press and hold the rhythm pad across the tied beat to feel the full length.',
    },
  },
  'compressed-dotted-rhythm': {
    headline: {
      ja: '付点音符はたっぷり「1・と・2」まで待とう！',
      jaRuby: [
        { text: '付点音符', rt: 'ふてんおんぷ' },
        { text: 'はたっぷり「1・と・2」まで' },
        { text: '待', rt: 'ま' },
        { text: 'とう！' },
      ],
      en: 'Stretch that dotted note—wait for the "&"!',
    },
    advice: {
      ja: '付点四分音符のあとの八分音符が少し早めに飛び出したよ。頭の中で八分音符を3つ（タ・ア・ア）数えてから次を叩くとカッコよく決まるよ！',
      jaRuby: [
        { text: '付点四分音符', rt: 'ふてんしぶおんぷ' },
        { text: 'のあとの' },
        { text: '八分音符', rt: 'はちぶおんぷ' },
        { text: 'が' },
        { text: '少', rt: 'すこ' },
        { text: 'し' },
        { text: '早', rt: 'はや' },
        { text: 'めに' },
        { text: '飛', rt: 'と' },
        { text: 'び' },
        { text: '出', rt: 'だ' },
        { text: 'したよ。' },
        { text: '頭', rt: 'あたま' },
        { text: 'の' },
        { text: '中', rt: 'なか' },
        { text: 'で' },
        { text: '八分音符', rt: 'はちぶおんぷ' },
        { text: 'を3つ（タ・ア・ア）' },
        { text: '数', rt: 'かぞ' },
        { text: 'えてから' },
        { text: '次', rt: 'つぎ' },
        { text: 'を' },
        { text: '叩', rt: 'たた' },
        { text: 'くとカッコよく' },
        { text: '決', rt: 'き' },
        { text: 'まるよ！' },
      ],
      en: 'The short eighth note arrived a bit early. Count three eighth-note subdivisions ("1 & 2") before clapping the "&".',
    },
    nextStep: {
      ja: '85%テンポで八分音符のガイドを聞きながらもう1回！',
      jaRuby: [
        { text: '85%テンポで' },
        { text: '八分音符', rt: 'はちぶおんぷ' },
        { text: 'のガイドを' },
        { text: '聞', rt: 'き' },
        { text: 'きながらもう1' },
        { text: '回', rt: 'かい' },
        { text: '！' },
      ],
      en: 'Try once at 85% tempo with eighth-note subdivisions turned on.',
    },
  },
  'rushing-silent-bar': {
    headline: {
      ja: '消えるメトロノームでちょっと走ったよ！',
      jaRuby: [
        { text: '消', rt: 'き' },
        { text: 'えるメトロノームでちょっと' },
        { text: '走', rt: 'はし' },
        { text: 'ったよ！' },
      ],
      en: 'You sped up a little during the silent bars!',
    },
    advice: {
      ja: '音が消えるとワクワクして早くなりやすいんだ。足先や体の中で「1・と・2・と」をゆっくり感じ続けてみよう。',
      jaRuby: [
        { text: '音', rt: 'おと' },
        { text: 'が' },
        { text: '消', rt: 'き' },
        { text: 'えるとワクワクして' },
        { text: '早', rt: 'はや' },
        { text: 'くなりやすいんだ。' },
        { text: '足先', rt: 'あしさき' },
        { text: 'や' },
        { text: '体', rt: 'からだ' },
        { text: 'の' },
        { text: '中', rt: 'なか' },
        { text: 'で「1・と・2・と」をゆっくり' },
        { text: '感', rt: 'かん' },
        { text: 'じ' },
        { text: '続', rt: 'つづ' },
        { text: 'けてみよう。' },
      ],
      en: 'It is super natural to rush when the click disappears! Keep feeling a relaxed "1 & 2 &" inside.',
    },
    nextStep: {
      ja: 'メトロノームが戻ってきた瞬間にピタッと重なるのを目指そう！',
      jaRuby: [
        { text: 'メトロノームが' },
        { text: '戻', rt: 'もど' },
        { text: 'ってきた' },
        { text: '瞬間', rt: 'しゅんかん' },
        { text: 'にピタッと' },
        { text: '重', rt: 'かさ' },
        { text: 'なるのを' },
        { text: '目指', rt: 'めざ' },
        { text: 'そう！' },
      ],
      en: 'Aim to land right on beat 1 when the metronome clicks back in.',
    },
  },
  'dragging-silent-bar': {
    headline: {
      ja: '消えるメトロノームでも前向きなビートをキープ！',
      jaRuby: [
        { text: '消', rt: 'き' },
        { text: 'えるメトロノームでも' },
        { text: '前向', rt: 'まえむ' },
        { text: 'きなビートをキープ！' },
      ],
      en: 'Keep the forward pulse alive in the silent bars!',
    },
    advice: {
      ja: '音が消えた小節で少しだけゆっくりになったよ。行進するみたいに一定のテンポを保ってみよう。',
      jaRuby: [
        { text: '音', rt: 'おと' },
        { text: 'が' },
        { text: '消', rt: 'き' },
        { text: 'えた' },
        { text: '小節', rt: 'しょうせつ' },
        { text: 'で' },
        { text: '少', rt: 'すこ' },
        { text: 'しだけゆっくりになったよ。' },
        { text: '行進', rt: 'こうしん' },
        { text: 'するみたいに' },
        { text: '一定', rt: 'いってい' },
        { text: 'のテンポを' },
        { text: '保', rt: 'たも' },
        { text: 'ってみよう。' },
      ],
      en: 'The tempo slowed slightly once the click muted. Imagine marching steadily through the silent bar.',
    },
    nextStep: {
      ja: 'もう1回チャレンジして、音のない小節を制覇しよう！',
      jaRuby: [
        { text: 'もう1' },
        { text: '回', rt: 'かい' },
        { text: 'チャレンジして、' },
        { text: '音', rt: 'おと' },
        { text: 'のない' },
        { text: '小節', rt: 'しょうせつ' },
        { text: 'を' },
        { text: '制覇', rt: 'せいは' },
        { text: 'しよう！' },
      ],
      en: 'Run it once more and lock in that internal steady beat!',
    },
  },
  'flat-dynamic-contrast': {
    headline: {
      ja: 'p（やさしく）と f（元気よく）の差をつけてみよう！',
      jaRuby: [
        { text: 'p（やさしく）と f（' },
        { text: '元気', rt: 'げんき' },
        { text: 'よく）の' },
        { text: '差', rt: 'さ' },
        { text: 'をつけてみよう！' },
      ],
      en: 'Make your p (soft) and f (bold) contrast shine!',
    },
    advice: {
      ja: 'リズムはバッチリ！ p は指先でそっと、f やアクセントは手のひらでキラッと叩くと音楽がぐっと輝くよ。',
      jaRuby: [
        { text: 'リズムはバッチリ！ p は' },
        { text: '指先', rt: 'ゆびさき' },
        { text: 'でそっと、f やアクセントは' },
        { text: '手', rt: 'て' },
        { text: 'のひらでキラッと' },
        { text: '叩', rt: 'たた' },
        { text: 'くと' },
        { text: '音楽', rt: 'おんがく' },
        { text: 'がぐっと' },
        { text: '輝', rt: 'かがや' },
        { text: 'くよ。' },
      ],
      en: 'Your timing is solid! Clap gently with fingertips for p and crisply with full palms for f and accents.',
    },
    nextStep: {
      ja: '強弱マークを見ながらもう1回表現してみよう！',
      jaRuby: [
        { text: '強弱', rt: 'きょうじゃく' },
        { text: 'マークを' },
        { text: '見', rt: 'み' },
        { text: 'ながらもう1' },
        { text: '回表現', rt: 'かいひょうげん' },
        { text: 'してみよう！' },
      ],
      en: 'Watch the dynamic markings and exaggerate the soft-to-loud contrast.',
    },
  },
  'hold-duration-short': {
    headline: {
      ja: '音のしっぽまでしっかり伸ばそう！',
      jaRuby: [
        { text: '音', rt: 'おと' },
        { text: 'のしっぽまでしっかり' },
        { text: '伸', rt: 'の' },
        { text: 'ばそう！' },
      ],
      en: 'Hold all the way to the end of the note!',
    },
    advice: {
      ja: '少し早めに離してしまった音があるよ。次の拍が来る直前までしっかりキープしてみよう。',
      jaRuby: [
        { text: '少', rt: 'すこ' },
        { text: 'し' },
        { text: '早', rt: 'はや' },
        { text: 'めに' },
        { text: '離', rt: 'はな' },
        { text: 'してしまった' },
        { text: '音', rt: 'おと' },
        { text: 'があるよ。' },
        { text: '次', rt: 'つぎ' },
        { text: 'の' },
        { text: '拍', rt: 'はく' },
        { text: 'が' },
        { text: '来', rt: 'く' },
        { text: 'る' },
        { text: '直前', rt: 'ちょくぜん' },
        { text: 'までしっかりキープしてみよう。' },
      ],
      en: 'A sustained note ended a little early. Keep holding until the full beat count completes.',
    },
    nextStep: {
      ja: '「ターー」と声に出しながらパッドを押し切ってみよう！',
      jaRuby: [
        { text: '「ターー」と' },
        { text: '声', rt: 'こえ' },
        { text: 'に' },
        { text: '出', rt: 'だ' },
        { text: 'しながらパッドを' },
        { text: '押', rt: 'お' },
        { text: 'し' },
        { text: '切', rt: 'き' },
        { text: 'ってみよう！' },
      ],
      en: 'Count the full value out loud while holding the rhythm pad.',
    },
  },
  'hold-duration-long': {
    headline: {
      ja: '休符の前でスッキリ切ってみよう！',
      jaRuby: [
        { text: '休符', rt: 'きゅうふ' },
        { text: 'の' },
        { text: '前', rt: 'まえ' },
        { text: 'でスッキリ' },
        { text: '切', rt: 'き' },
        { text: 'ってみよう！' },
      ],
      en: 'Release crisply right on the cutoff beat!',
    },
    advice: {
      ja: '長めに押し続けた音があったよ。音符が終わる拍でパッと離すと次のリズムがきれいにつながるよ。',
      jaRuby: [
        { text: '長', rt: 'なが' },
        { text: 'めに' },
        { text: '押', rt: 'お' },
        { text: 'し' },
        { text: '続', rt: 'つづ' },
        { text: 'けた' },
        { text: '音', rt: 'おと' },
        { text: 'があったよ。' },
        { text: '音符', rt: 'おんぷ' },
        { text: 'が' },
        { text: '終', rt: 'お' },
        { text: 'わる' },
        { text: '拍', rt: 'はく' },
        { text: 'でパッと' },
        { text: '離', rt: 'はな' },
        { text: 'すと' },
        { text: '次', rt: 'つぎ' },
        { text: 'のリズムがきれいにつながるよ。' },
      ],
      en: 'A note held past its written value. Lift off right as the next rest or beat begins.',
    },
    nextStep: {
      ja: '拍の終わりを意識してもう1回チャレンジ！',
      jaRuby: [
        { text: '拍', rt: 'はく' },
        { text: 'の' },
        { text: '終', rt: 'お' },
        { text: 'わりを' },
        { text: '意識', rt: 'いしき' },
        { text: 'してもう1' },
        { text: '回', rt: 'かい' },
        { text: 'チャレンジ！' },
      ],
      en: 'Try again focusing on a clean release right on the beat.',
    },
  },
  'missed-note': {
    headline: {
      ja: 'おしい！抜けた音をいっしょに確認しよう',
      jaRuby: [
        { text: 'おしい！' },
        { text: '抜', rt: 'ぬ' },
        { text: 'けた' },
        { text: '音', rt: 'おと' },
        { text: 'をいっしょに' },
        { text: '確認', rt: 'かくにん' },
        { text: 'しよう' },
      ],
      en: 'Almost there! Let’s catch the missed note.',
    },
    advice: {
      ja: 'いくつか音符を通り過ぎてしまったみたい。まずはゆっくりテンポで目で追いながら手拍子してみよう！',
      jaRuby: [
        { text: 'いくつか' },
        { text: '音符', rt: 'おんぷ' },
        { text: 'を' },
        { text: '通', rt: 'とお' },
        { text: 'り' },
        { text: '過', rt: 'す' },
        { text: 'ぎてしまったみたい。まずはゆっくりテンポで' },
        { text: '目', rt: 'め' },
        { text: 'で' },
        { text: '追', rt: 'お' },
        { text: 'いながら' },
        { text: '手拍子', rt: 'てびょうし' },
        { text: 'してみよう！' },
      ],
      en: 'A couple of notes slipped by. Slow the tempo down to 85% and track each notehead with your eyes.',
    },
    nextStep: {
      ja: 'お手本を1回聞いてから、ゆっくりテンポで再チャレンジ！',
      jaRuby: [
        { text: 'お' },
        { text: '手本', rt: 'てほん' },
        { text: 'を1' },
        { text: '回聞', rt: 'かいき' },
        { text: 'いてから、ゆっくりテンポで' },
        { text: '再', rt: 'さい' },
        { text: 'チャレンジ！' },
      ],
      en: 'Listen to the guide once, then try again at a comfortable tempo.',
    },
  },
  'wrong-harmonic-partial': {
    headline: {
      ja: '運指はバッチリ！息のスピードで倍音を合わせよう',
      jaRuby: [
        { text: '運指', rt: 'うんし' },
        { text: 'はバッチリ！' },
        { text: '息', rt: 'いき' },
        { text: 'のスピードで' },
        { text: '倍音', rt: 'ばいおん' },
        { text: 'を' },
        { text: '合', rt: 'あ' },
        { text: 'わせよう' },
      ],
      en: 'Right valves—just aim your airstream for the target partial!',
    },
    advice: {
      ja: 'ピストンは合っているけれど、同じ運指の上か下の倍音（ドとソ、ミとラなど）に入ったよ。吹く前に頭の中で音の高さを歌ってみよう！',
      jaRuby: [
        { text: 'ピストンは' },
        { text: '合', rt: 'あ' },
        { text: 'っているけれど、' },
        { text: '同', rt: 'おな' },
        { text: 'じ' },
        { text: '運指', rt: 'うんし' },
        { text: 'の' },
        { text: '上', rt: 'うえ' },
        { text: 'か' },
        { text: '下', rt: 'した' },
        { text: 'の' },
        { text: '倍音', rt: 'ばいおん' },
        { text: '（ドとソ、ミとラなど）に' },
        { text: '入', rt: 'はい' },
        { text: 'ったよ。' },
        { text: '吹', rt: 'ふ' },
        { text: 'く' },
        { text: '前', rt: 'まえ' },
        { text: 'に' },
        { text: '頭', rt: 'あたま' },
        { text: 'の' },
        { text: '中', rt: 'なか' },
        { text: 'で' },
        { text: '音', rt: 'おと' },
        { text: 'の' },
        { text: '高', rt: 'たか' },
        { text: 'さを' },
        { text: '歌', rt: 'うた' },
        { text: 'ってみよう！' },
      ],
      en: 'Your fingering was spot-on, but the horn slotted into a neighboring partial (like C4 vs G4). Hear the pitch in your head before blowing!',
    },
    nextStep: {
      ja: 'お手本の音を聞いてから、唇を押しつけずに息のスピードを変えてみよう！',
      jaRuby: [
        { text: 'お' },
        { text: '手本', rt: 'てほん' },
        { text: 'の' },
        { text: '音', rt: 'おと' },
        { text: 'を' },
        { text: '聞', rt: 'き' },
        { text: 'いてから、' },
        { text: '唇', rt: 'くちびる' },
        { text: 'を' },
        { text: '押', rt: 'お' },
        { text: 'しつけずに' },
        { text: '息', rt: 'いき' },
        { text: 'のスピードを' },
        { text: '変', rt: 'か' },
        { text: 'えてみよう！' },
      ],
      en: 'Play the reference tone, hum it once, and adjust air speed without pressing the mouthpiece.',
    },
  },
  'd4-1-3-sharp-tendency': {
    headline: {
      ja: 'レ（D4 / 1-3）をゆったり息で真ん中に！',
      jaRuby: [
        { text: 'レ（D4 / 1-3）をゆったり' },
        { text: '息', rt: 'いき' },
        { text: 'で' },
        { text: '真', rt: 'ま' },
        { text: 'ん' },
        { text: '中', rt: 'なか' },
        { text: 'に！' },
      ],
      en: 'Relax D4 (1-3) down into the sweet spot!',
    },
    advice: {
      ja: 'トランペットのレ（1-3）は楽器のしくみで少し高くなりやすいんだ。温かい息にして、3番抜差管を少し伸ばすとキラキラ澄んだ音になるよ！',
      jaRuby: [
        { text: 'トランペットのレ（1-3）は' },
        { text: '楽器', rt: 'がっき' },
        { text: 'のしくみで' },
        { text: '少', rt: 'すこ' },
        { text: 'し' },
        { text: '高', rt: 'たか' },
        { text: 'くなりやすいんだ。' },
        { text: '温', rt: 'あたた' },
        { text: 'かい' },
        { text: '息', rt: 'いき' },
        { text: 'にして、3' },
        { text: '番抜差管', rt: 'ばんぬきさしかん' },
        { text: 'を' },
        { text: '少', rt: 'すこ' },
        { text: 'し' },
        { text: '伸', rt: 'の' },
        { text: 'ばすとキラキラ' },
        { text: '澄', rt: 'す' },
        { text: 'んだ' },
        { text: '音', rt: 'おと' },
        { text: 'になるよ！' },
      ],
      en: 'Written D4 (1-3) naturally runs sharp on B-flat trumpet. Use warm, relaxed air and nudge the 3rd valve slide out slightly.',
    },
    nextStep: {
      ja: 'チューナーの針を見ながらD4を2拍まっすぐ伸ばしてみよう！',
      jaRuby: [
        { text: 'チューナーの' },
        { text: '針', rt: 'はり' },
        { text: 'を' },
        { text: '見', rt: 'み' },
        { text: 'ながらD4を2' },
        { text: '拍', rt: 'はく' },
        { text: 'まっすぐ' },
        { text: '伸', rt: 'の' },
        { text: 'ばしてみよう！' },
      ],
      en: 'Hold D4 for two steady beats while watching the pitch ribbon center.',
    },
  },
  'in-bar-accidental-slip': {
    headline: {
      ja: '小節の中の臨時記号（♯・♭）に気づいたかな？',
      jaRuby: [
        { text: '小節', rt: 'しょうせつ' },
        { text: 'の' },
        { text: '中', rt: 'なか' },
        { text: 'の' },
        { text: '臨時記号', rt: 'りんじきごう' },
        { text: '（♯・♭）に' },
        { text: '気', rt: 'き' },
        { text: 'づいたかな？' },
      ],
      en: 'Watch out for that in-bar accidental!',
    },
    advice: {
      ja: '♯や♭がついた音は、その小節の終わりまでずっと有効だよ。運指ガイドをチェックしてみよう！',
      jaRuby: [
        { text: '♯や♭がついた' },
        { text: '音', rt: 'おと' },
        { text: 'は、その' },
        { text: '小節', rt: 'しょうせつ' },
        { text: 'の' },
        { text: '終', rt: 'お' },
        { text: 'わりまでずっと' },
        { text: '有効', rt: 'ゆうこう' },
        { text: 'だよ。' },
        { text: '運指', rt: 'うんし' },
        { text: 'ガイドをチェックしてみよう！' },
      ],
      en: 'An accidental stays active until the barline. Check the valve guide on that note and try again!',
    },
    nextStep: {
      ja: 'ふく前に、その小節の指使いだけ2回なぞってみよう！',
      jaRuby: [
        { text: 'ふく' },
        { text: '前', rt: 'まえ' },
        { text: 'に、その' },
        { text: '小節', rt: 'しょうせつ' },
        { text: 'の' },
        { text: '指使', rt: 'ゆびづか' },
        { text: 'いだけ2' },
        { text: '回', rt: 'かい' },
        { text: 'なぞってみよう！' },
      ],
      en: 'Trace the fingering for that measure twice before blowing it again.',
    },
  },
  'early-breath-cut': {
    headline: {
      ja: '長い音のさいごまで息を届けよう！',
      jaRuby: [
        { text: '長', rt: 'なが' },
        { text: 'い' },
        { text: '音', rt: 'おと' },
        { text: 'のさいごまで' },
        { text: '息', rt: 'いき' },
        { text: 'を' },
        { text: '届', rt: 'とど' },
        { text: 'けよう！' },
      ],
      en: 'Support your long notes all the way to the release!',
    },
    advice: {
      ja: '二分音符や全音符の途中で息が少し早く切れたよ。吹く前にたっぷり楽に息を吸うと、最後までふっくら響くよ！',
      jaRuby: [
        { text: '二分音符', rt: 'にぶおんぷ' },
        { text: 'や' },
        { text: '全音符', rt: 'ぜんおんぷ' },
        { text: 'の' },
        { text: '途中', rt: 'とちゅう' },
        { text: 'で' },
        { text: '息', rt: 'いき' },
        { text: 'が' },
        { text: '少', rt: 'すこ' },
        { text: 'し' },
        { text: '早', rt: 'はや' },
        { text: 'く' },
        { text: '切', rt: 'き' },
        { text: 'れたよ。' },
        { text: '吹', rt: 'ふ' },
        { text: 'く' },
        { text: '前', rt: 'まえ' },
        { text: 'にたっぷり' },
        { text: '楽', rt: 'らく' },
        { text: 'に' },
        { text: '息', rt: 'いき' },
        { text: 'を' },
        { text: '吸', rt: 'す' },
        { text: 'うと、' },
        { text: '最後', rt: 'さいご' },
        { text: 'までふっくら' },
        { text: '響', rt: 'ひび' },
        { text: 'くよ！' },
      ],
      en: 'A long note cut off a bit early. Take a relaxed, full breath on the count-in to carry the tone to the barline.',
    },
    nextStep: {
      ja: '休符のタイミングで大きく息を吸って、もう1テイク！',
      jaRuby: [
        { text: '休符', rt: 'きゅうふ' },
        { text: 'のタイミングで' },
        { text: '大', rt: 'おお' },
        { text: 'きく' },
        { text: '息', rt: 'いき' },
        { text: 'を' },
        { text: '吸', rt: 'す' },
        { text: 'って、もう1テイク！' },
      ],
      en: 'Take a calm breath on the rest and run one more smooth take.',
    },
  },
  'steady-pulse': {
    headline: {
      ja: 'キラキラの安定ビート！すごいよ！',
      jaRuby: [
        { text: 'キラキラの' },
        { text: '安定', rt: 'あんてい' },
        { text: 'ビート！すごいよ！' },
      ],
      en: 'Sparkling steady pulse! Awesome job!',
    },
    advice: {
      ja: 'テンポがピタッと合っていて、バンドのみんなと今すぐ合奏できそうだよ！',
      jaRuby: [
        { text: 'テンポがピタッと' },
        { text: '合', rt: 'あ' },
        { text: 'っていて、バンドのみんなと' },
        { text: '今', rt: 'いま' },
        { text: 'すぐ' },
        { text: '合奏', rt: 'がっそう' },
        { text: 'できそうだよ！' },
      ],
      en: 'Your timing locked right into the groove—band-ready!',
    },
    nextStep: {
      ja: 'この調子で次のステージの音符のタネを育てよう！',
      jaRuby: [
        { text: 'この' },
        { text: '調子', rt: 'ちょうし' },
        { text: 'で' },
        { text: '次', rt: 'つぎ' },
        { text: 'のステージの' },
        { text: '音符', rt: 'おんぷ' },
        { text: 'のタネを' },
        { text: '育', rt: 'そだ' },
        { text: 'てよう！' },
      ],
      en: 'Keep this momentum going into the next stage!',
    },
  },
  'clean-rests': {
    headline: {
      ja: '休符まで美しい演奏だったよ！',
      jaRuby: [
        { text: '休符', rt: 'きゅうふ' },
        { text: 'まで' },
        { text: '美', rt: 'うつく' },
        { text: 'しい' },
        { text: '演奏', rt: 'えんそう' },
        { text: 'だったよ！' },
      ],
      en: 'Super clean rests—true musical control!',
    },
    advice: {
      ja: 'お休みの拍をしっかり守れたから、次のフレーズがぐっとカッコよく聞こえたよ！',
      jaRuby: [
        { text: 'お' },
        { text: '休', rt: 'やす' },
        { text: 'みの' },
        { text: '拍', rt: 'はく' },
        { text: 'をしっかり' },
        { text: '守', rt: 'まも' },
        { text: 'れたから、' },
        { text: '次', rt: 'つぎ' },
        { text: 'のフレーズがぐっとカッコよく' },
        { text: '聞', rt: 'き' },
        { text: 'こえたよ！' },
      ],
      en: 'Respecting every rest made your entrances pop with clarity.',
    },
    nextStep: {
      ja: 'お気に入りテイクに保存して次へ進もう！',
      jaRuby: [
        { text: 'お' },
        { text: '気', rt: 'き' },
        { text: 'に' },
        { text: '入', rt: 'い' },
        { text: 'りテイクに' },
        { text: '保存', rt: 'ほぞん' },
        { text: 'して' },
        { text: '次', rt: 'つぎ' },
        { text: 'へ' },
        { text: '進', rt: 'すす' },
        { text: 'もう！' },
      ],
      en: 'Save this take to your Keepsake Album or move to the next challenge!',
    },
  },
  'centered-pitch': {
    headline: {
      ja: 'まっすぐ澄んだトランペットの響き！',
      jaRuby: [
        { text: 'まっすぐ' },
        { text: '澄', rt: 'す' },
        { text: 'んだトランペットの' },
        { text: '響', rt: 'ひび' },
        { text: 'き！' },
      ],
      en: 'Centered, radiant trumpet tone!',
    },
    advice: {
      ja: '音程の真ん中をバッチリ捉えていて、とってもきれいな響きだったよ！',
      jaRuby: [
        { text: '音程', rt: 'おんてい' },
        { text: 'の' },
        { text: '真', rt: 'ま' },
        { text: 'ん' },
        { text: '中', rt: 'なか' },
        { text: 'をバッチリ' },
        { text: '捉', rt: 'とら' },
        { text: 'えていて、とってもきれいな' },
        { text: '響', rt: 'ひび' },
        { text: 'きだったよ！' },
      ],
      en: 'Your intonation stayed right in the center of every note!',
    },
    nextStep: {
      ja: 'このままフィナーレに向けて次のフレーズに挑戦しよう！',
      jaRuby: [
        { text: 'このままフィナーレに' },
        { text: '向', rt: 'む' },
        { text: 'けて' },
        { text: '次', rt: 'つぎ' },
        { text: 'のフレーズに' },
        { text: '挑戦', rt: 'ちょうせん' },
        { text: 'しよう！' },
      ],
      en: 'Ready to level up to the next phrase!',
    },
  },
};

const DIAGNOSTIC_COPY_NO_FINGERINGS: Readonly<Partial<Record<DiagnosticTag, TagCopyEntry>>> = {
  'wrong-harmonic-partial': {
    headline: {
      ja: '息のスピードで狙った倍音に合わせよう！',
      jaRuby: [
        { text: '息', rt: 'いき' },
        { text: 'のスピードで' },
        { text: '狙', rt: 'ねら' },
        { text: 'った' },
        { text: '倍音', rt: 'ばいおん' },
        { text: 'に' },
        { text: '合', rt: 'あ' },
        { text: 'わせよう！' },
      ],
      en: 'Aim your airstream right into the target partial!',
    },
    advice: {
      ja: '上か下の倍音（ドとソ、ミとラなど）に入ったよ。吹く前に頭の中で音の高さを歌って、息のスピードで高さをねらってみよう！',
      jaRuby: [
        { text: '上', rt: 'うえ' },
        { text: 'か' },
        { text: '下', rt: 'した' },
        { text: 'の' },
        { text: '倍音', rt: 'ばいおん' },
        { text: '（ドとソ、ミとラなど）に' },
        { text: '入', rt: 'はい' },
        { text: 'ったよ。' },
        { text: '吹', rt: 'ふ' },
        { text: 'く' },
        { text: '前', rt: 'まえ' },
        { text: 'に' },
        { text: '頭', rt: 'あたま' },
        { text: 'の' },
        { text: '中', rt: 'なか' },
        { text: 'で' },
        { text: '音', rt: 'おと' },
        { text: 'の' },
        { text: '高', rt: 'たか' },
        { text: 'さを' },
        { text: '歌', rt: 'うた' },
        { text: 'って、' },
        { text: '息', rt: 'いき' },
        { text: 'のスピードで' },
        { text: '高', rt: 'たか' },
        { text: 'さをねらってみよう！' },
      ],
      en: 'The horn slotted into a neighboring partial (like C4 vs G4). Hear the exact pitch in your head and shape your airstream before blowing!',
    },
    nextStep: DIAGNOSTIC_COPY['wrong-harmonic-partial'].nextStep,
  },
  'd4-1-3-sharp-tendency': {
    headline: {
      ja: 'レ（D4）をゆったり息で真ん中に！',
      jaRuby: [
        { text: 'レ（D4）をゆったり' },
        { text: '息', rt: 'いき' },
        { text: 'で' },
        { text: '真', rt: 'ま' },
        { text: 'ん' },
        { text: '中', rt: 'なか' },
        { text: 'に！' },
      ],
      en: 'Relax D4 down into the sweet spot!',
    },
    advice: {
      ja: 'トランペットの低いレ（D4）は楽器のしくみで少し高くなりやすいんだ。口元をリラックスして温かい息で響かせると、キラキラ澄んだ音程になるよ！',
      jaRuby: [
        { text: 'トランペットの' },
        { text: '低', rt: 'ひく' },
        { text: 'いレ（D4）は' },
        { text: '楽器', rt: 'がっき' },
        { text: 'のしくみで' },
        { text: '少', rt: 'すこ' },
        { text: 'し' },
        { text: '高', rt: 'たか' },
        { text: 'くなりやすいんだ。' },
        { text: '口元', rt: 'くちもと' },
        { text: 'をリラックスして' },
        { text: '温', rt: 'あたた' },
        { text: 'かい' },
        { text: '息', rt: 'いき' },
        { text: 'で' },
        { text: '響', rt: 'ひび' },
        { text: 'かせると、キラキラ' },
        { text: '澄', rt: 'す' },
        { text: 'んだ' },
        { text: '音程', rt: 'おんてい' },
        { text: 'になるよ！' },
      ],
      en: 'Written D4 naturally runs slightly sharp on B-flat trumpet. Keep your embouchure relaxed and blow warm, steady air to settle right into tune!',
    },
    nextStep: DIAGNOSTIC_COPY['d4-1-3-sharp-tendency'].nextStep,
  },
  'in-bar-accidental-slip': {
    headline: DIAGNOSTIC_COPY['in-bar-accidental-slip'].headline,
    advice: {
      ja: '♯や♭がついた音は、その小節の終わりまでずっと有効だよ。お手本の響きを耳で確かめて、半音の高さに気をつけて吹いてみよう！',
      jaRuby: [
        { text: '♯や♭がついた' },
        { text: '音', rt: 'おと' },
        { text: 'は、その' },
        { text: '小節', rt: 'しょうせつ' },
        { text: 'の' },
        { text: '終', rt: 'お' },
        { text: 'わりまでずっと' },
        { text: '有効', rt: 'ゆうこう' },
        { text: 'だよ。お' },
        { text: '手本', rt: 'てほん' },
        { text: 'の' },
        { text: '響', rt: 'ひび' },
        { text: 'きを' },
        { text: '耳', rt: 'みみ' },
        { text: 'で' },
        { text: '確', rt: 'たし' },
        { text: 'かめて、' },
        { text: '半音', rt: 'はんおん' },
        { text: 'の' },
        { text: '高', rt: 'たか' },
        { text: 'さに' },
        { text: '気', rt: 'き' },
        { text: 'をつけて' },
        { text: '吹', rt: 'ふ' },
        { text: 'いてみよう！' },
      ],
      en: 'An accidental stays active until the barline. Listen closely to the reference pitch so you hear that half-step shift clearly!',
    },
    nextStep: {
      ja: 'その小節のお手本を1回聞いて、頭の中で音程を歌ってからもう1回吹いてみよう！',
      jaRuby: [
        { text: 'その' },
        { text: '小節', rt: 'しょうせつ' },
        { text: 'のお' },
        { text: '手本', rt: 'てほん' },
        { text: 'を1' },
        { text: '回聞', rt: 'かいき' },
        { text: 'いて、' },
        { text: '頭', rt: 'あたま' },
        { text: 'の' },
        { text: '中', rt: 'なか' },
        { text: 'で' },
        { text: '音程', rt: 'おんてい' },
        { text: 'を' },
        { text: '歌', rt: 'うた' },
        { text: 'ってからもう1' },
        { text: '回吹', rt: 'かいふ' },
        { text: 'いてみよう！' },
      ],
      en: 'Hear this bar once, sing the pitch inside your head, and play it again!',
    },
  },
};

/**
 * Deterministic, zero-AI bilingual encouraging senpai coach.
 * Always produces warm, Grade-6-friendly feedback keyed to structured diagnostic tags.
 */
export function buildDeterministicCoaching(
  diagnostics: SessionDiagnostics,
  options?: CoachingOptions,
): CoachingMessage {
  const instrument = options?.instrument ?? 'trumpet';
  const showFingerings = (options?.showFingerings ?? true) && instrument === 'trumpet';
  const keyTag: DiagnosticTag =
    diagnostics.primaryIssue ??
    (diagnostics.tags.includes('centered-pitch')
      ? 'centered-pitch'
      : diagnostics.tags.includes('clean-rests')
        ? 'clean-rests'
        : 'steady-pulse');

  const entry =
    (!showFingerings ? DIAGNOSTIC_COPY_NO_FINGERINGS[keyTag] : undefined) ??
    DIAGNOSTIC_COPY[keyTag];
  return {
    headline: entry.headline,
    advice: entry.advice,
    nextStep: entry.nextStep,
    source: 'deterministic',
  };
}

/**
 * Optional safe adapter interface for Chromium Built-in AI (`LanguageModel` / `Summarizer`).
 * Never used for grading or scoring—only for optional progressive phrasing polish with strict fallback.
 */
export interface BuiltInAiCoachAdapter {
  isAvailable(): Promise<boolean>;
  rewriteSummary(
    diagnostics: SessionDiagnostics,
    fallback: CoachingMessage,
    locale: Locale,
  ): Promise<string | null>;
}

function isBuiltInAiCoachAdapter(
  value: BuiltInAiCoachAdapter | CoachingOptions | undefined,
): value is BuiltInAiCoachAdapter {
  return (
    typeof value === 'object' &&
    value !== null &&
    'isAvailable' in value &&
    typeof value.isAvailable === 'function'
  );
}

/**
 * Resolve coaching message with strict deterministic fallback.
 * Supports `(diagnostics, locale, options?)` and `(diagnostics, locale, aiAdapter?, options?)`.
 * If no browser Built-in AI adapter is present or if it fails/times out, returns the authored deterministic copy.
 */
export async function generateCoachingMessage(
  diagnostics: SessionDiagnostics,
  locale: Locale,
  options?: CoachingOptions,
): Promise<CoachingMessage>;
export async function generateCoachingMessage(
  diagnostics: SessionDiagnostics,
  locale: Locale,
  aiAdapter?: BuiltInAiCoachAdapter,
  options?: CoachingOptions,
): Promise<CoachingMessage>;
export async function generateCoachingMessage(
  diagnostics: SessionDiagnostics,
  locale: Locale,
  aiAdapterOrOptions?: BuiltInAiCoachAdapter | CoachingOptions,
  maybeOptions?: CoachingOptions,
): Promise<CoachingMessage> {
  const aiAdapter = isBuiltInAiCoachAdapter(aiAdapterOrOptions) ? aiAdapterOrOptions : undefined;
  const options: CoachingOptions | undefined = isBuiltInAiCoachAdapter(aiAdapterOrOptions)
    ? maybeOptions
    : (aiAdapterOrOptions ?? maybeOptions);

  const fallback = buildDeterministicCoaching(diagnostics, options);
  if (!aiAdapter) return fallback;

  try {
    const available = await aiAdapter.isAvailable();
    if (!available) return fallback;
    const rewritten = await aiAdapter.rewriteSummary(diagnostics, fallback, locale);
    if (!rewritten || rewritten.trim().length < 8 || rewritten.length > 240) {
      return fallback;
    }
    const clean = rewritten.trim();
    return {
      ...fallback,
      advice:
        locale === 'ja'
          ? { ja: clean, en: fallback.advice.en }
          : { ja: fallback.advice.ja, jaRuby: fallback.advice.jaRuby, en: clean },
      source: 'browser-ai',
    };
  } catch {
    return fallback;
  }
}

/**
 * Explicit adapter-enhanced coaching helper delegating to `generateCoachingMessage`
 * with strict deterministic fallback and `CoachingOptions` support.
 */
export async function generateEnhancedCoachingMessage(
  diagnostics: SessionDiagnostics,
  locale: Locale,
  aiAdapter?: BuiltInAiCoachAdapter,
  options?: CoachingOptions,
): Promise<CoachingMessage> {
  return generateCoachingMessage(diagnostics, locale, aiAdapter, options);
}

export interface TakeBreakdownSummary {
  readonly total: number;
  readonly correct: number;
  readonly timing: number; // status === 'early' || status === 'late'
  readonly pitch: number; // status === 'wrong-pitch'
  readonly restOrTie: number; // status === 'false-attack'
  readonly missed: number; // status === 'missed'
  /** Printed event indices (`expected.printedEventIndex`) of all non-perfect evaluations, ordered & deduplicated. */
  readonly issueEventIndices: readonly number[];
}

export interface NoteReviewExplanation {
  readonly status: NoteEvaluationStatus;
  readonly statusLabel: RubyText;
  readonly locationLabel: RubyText; // e.g. "2小節め・3拍め" / "Bar 2, Beat 3"
  readonly detailText: RubyText; // Plain, concrete description of what happened on this exact note/rest
  readonly fixTip: RubyText; // Concrete 1-sentence action on what to change to get better
  readonly timingBadge: string | null; // e.g. "−62ms (早い)", "+48ms (遅い)", "±8ms"
  readonly pitchBadge: string | null; // e.g. "+28¢ (高め)" / "+28¢ sharp"
  readonly valveBadge: string | null; // e.g. "D4 · 1-3" (when treble note has writtenMidi)
}

const POSITIVE_DIAGNOSTIC_TAGS: ReadonlySet<DiagnosticTag> = new Set<DiagnosticTag>([
  'steady-pulse',
  'clean-rests',
  'centered-pitch',
]);

function rubyText(jaRuby: readonly RubySegment[], en: string): RubyText {
  return {
    ja: jaRuby.map((seg) => seg.text).join(''),
    jaRuby,
    en,
  };
}

function solfegeRubySegments(writtenJa: string): readonly RubySegment[] {
  if (writtenJa.startsWith('高い')) {
    return [{ text: '高', rt: 'たか' }, { text: `い${writtenJa.slice(2)}` }];
  }
  if (writtenJa.startsWith('低い')) {
    return [{ text: '低', rt: 'ひく' }, { text: `い${writtenJa.slice(2)}` }];
  }
  return [{ text: writtenJa }];
}

function formatLocationLabel(measureIndex: number, beatInMeasure: number): RubyText {
  const barNum = measureIndex + 1;
  const wholeBeat = Math.floor(beatInMeasure) + 1;
  const frac = beatInMeasure - Math.floor(beatInMeasure);

  if (Math.abs(frac) < 0.01) {
    return rubyText(
      [
        { text: `${barNum}` },
        { text: '小節', rt: 'しょうせつ' },
        { text: `め・${wholeBeat}` },
        { text: '拍', rt: 'はく' },
        { text: 'め' },
      ],
      `Bar ${barNum}, Beat ${wholeBeat}`,
    );
  }

  if (Math.abs(frac - 0.5) < 0.05) {
    return rubyText(
      [
        { text: `${barNum}` },
        { text: '小節', rt: 'しょうせつ' },
        { text: `め・${wholeBeat}` },
        { text: '拍', rt: 'はく' },
        { text: 'めのうら' },
      ],
      `Bar ${barNum}, Beat ${wholeBeat} &`,
    );
  }

  const beatDisplay = Number((beatInMeasure + 1).toFixed(2));
  return rubyText(
    [
      { text: `${barNum}` },
      { text: '小節', rt: 'しょうせつ' },
      { text: `め・${beatDisplay}` },
      { text: '拍', rt: 'はく' },
      { text: 'め' },
    ],
    `Bar ${barNum}, Beat ${beatDisplay}`,
  );
}

/**
 * Summarize overall take timing feel in natural, child-friendly language
 * instead of raw milliseconds.
 */
export function formatOverallTimingFeel(meanAbsOnsetErrorMs: number, locale: Locale): string {
  const abs = Math.abs(Math.round(meanAbsOnsetErrorMs));
  if (abs <= 22) {
    return locale === 'ja' ? 'タイミングばっちり' : 'Spot-on groove';
  }
  if (abs <= 48) {
    return locale === 'ja' ? 'ほぼピッタリ' : 'Nearly spot on';
  }
  if (abs <= 85) {
    return locale === 'ja' ? 'すこしゆれあり' : 'Slightly uneven';
  }
  return locale === 'ja' ? 'テンポがゆれぎみ' : 'Needs steadier pulse';
}

function getTimingIntensity(absMs: number): 'slight' | 'moderate' | 'strong' {
  if (absMs <= 50) return 'slight';
  if (absMs <= 110) return 'moderate';
  return 'strong';
}

function formatTimingBadge(
  status: NoteEvaluationStatus,
  onsetDeltaMs: number | undefined,
  locale: Locale,
  tags: readonly DiagnosticTag[] = [],
  durationRatio?: number,
): string | null {
  if (
    tags.includes('hold-duration-short') ||
    (durationRatio !== undefined && durationRatio > 0 && durationRatio < 0.72)
  ) {
    return locale === 'ja' ? '少し短かった' : 'Not quite long enough';
  }
  if (
    tags.includes('hold-duration-long') ||
    (durationRatio !== undefined && durationRatio > 1.35)
  ) {
    return locale === 'ja' ? '少し長すぎた' : 'Held a bit too long';
  }
  if (onsetDeltaMs === undefined) return null;
  const rounded = Math.round(onsetDeltaMs);
  const abs = Math.abs(rounded);

  if (status === 'correct' && abs <= 18) {
    return locale === 'ja' ? 'ピッタリ！' : 'Spot on';
  }

  const intensity = getTimingIntensity(abs);
  const isEarly = status === 'early' || (status !== 'late' && rounded < 0);

  if (isEarly) {
    if (intensity === 'slight') return locale === 'ja' ? 'すこし早い' : 'Slightly early';
    if (intensity === 'moderate') return locale === 'ja' ? '早め' : 'Early';
    return locale === 'ja' ? 'かなり早い' : 'Very early';
  }

  if (intensity === 'slight') return locale === 'ja' ? 'すこし遅い' : 'Slightly late';
  if (intensity === 'moderate') return locale === 'ja' ? '遅め' : 'Late';
  return locale === 'ja' ? 'かなり遅い' : 'Very late';
}

function formatPitchBadge(centsMean: number | undefined, locale: Locale): string | null {
  if (centsMean === undefined) return null;
  const rounded = Math.round(centsMean);
  const abs = Math.abs(rounded);

  if (abs <= 10) {
    return locale === 'ja' ? `±${abs}¢ (ぴったり)` : `±${abs}¢ in tune`;
  }
  if (rounded > 0) {
    return locale === 'ja' ? `+${rounded}¢ (高め)` : `+${rounded}¢ sharp`;
  }
  return locale === 'ja' ? `−${abs}¢ (低め)` : `−${abs}¢ flat`;
}

function formatValveBadge(evaluation: NoteEvaluation): string | null {
  const { expected } = evaluation;
  if (expected.kind !== 'note' || expected.writtenMidi === undefined) return null;
  const fingering = getValveFingering(expected.writtenMidi);
  if (!fingering) return null;
  const pitchLabel = expected.writtenPitch ?? fingering.writtenPitch;
  return `${pitchLabel} · ${fingering.label}`;
}

/**
 * Summarize per-note evaluation statuses across a take and collect unique, score-ordered
 * printed event indices for every non-perfect note/rest so the UI can jump straight to fixes.
 */
export function summarizeTakeBreakdown(
  evaluations: readonly NoteEvaluation[],
): TakeBreakdownSummary {
  let correct = 0;
  let timing = 0;
  let pitch = 0;
  let restOrTie = 0;
  let missed = 0;
  const issueIndices = new Set<number>();

  for (const ev of evaluations) {
    switch (ev.status) {
      case 'correct':
        correct += 1;
        break;
      case 'early':
      case 'late':
        timing += 1;
        break;
      case 'wrong-pitch':
        pitch += 1;
        break;
      case 'false-attack':
        restOrTie += 1;
        break;
      case 'missed':
        missed += 1;
        break;
    }

    const hasIssueTag = ev.tags.some((tag) => !POSITIVE_DIAGNOSTIC_TAGS.has(tag));
    if (ev.status !== 'correct' || hasIssueTag) {
      issueIndices.add(ev.expected.printedEventIndex);
    }
  }

  return {
    total: evaluations.length,
    correct,
    timing,
    pitch,
    restOrTie,
    missed,
    issueEventIndices: Array.from(issueIndices).sort((a, b) => a - b),
  };
}

/**
 * Produce warm, concrete, Grade-6-friendly bilingual diagnostics for a single evaluated note or rest.
 * Pure and SSR-safe with zero DOM or browser globals.
 */
export function explainNoteEvaluation(
  evaluation: NoteEvaluation,
  locale: Locale = 'ja',
  options?: CoachingOptions,
): NoteReviewExplanation {
  const showFingerings = options?.showFingerings ?? true;
  const { expected, status, onsetDeltaMs, centsMean, durationRatio, detectedConcertMidi, tags } =
    evaluation;
  const hasTag = (tag: DiagnosticTag): boolean => tags.includes(tag);

  const locationLabel = formatLocationLabel(expected.measureIndex, expected.beatInMeasure);
  const timingBadge = formatTimingBadge(
    status,
    onsetDeltaMs,
    locale,
    evaluation.tags,
    evaluation.durationRatio,
  );
  const pitchBadge = formatPitchBadge(centsMean, locale);
  const valveBadge = showFingerings ? formatValveBadge(evaluation) : null;

  const transposeOffset =
    expected.concertMidi !== undefined && expected.writtenMidi !== undefined
      ? expected.concertMidi - expected.writtenMidi
      : BB_TRUMPET_TRANSPOSE_SEMITONES;

  const isPitchedNote = expected.kind === 'note' && expected.writtenMidi !== undefined;
  const pitchLabels =
    isPitchedNote && expected.writtenMidi !== undefined
      ? getPitchDisplayLabels(expected.writtenMidi, transposeOffset)
      : null;
  const fingering =
    isPitchedNote && expected.writtenMidi !== undefined
      ? getValveFingering(expected.writtenMidi, transposeOffset)
      : null;
  const writtenPitchName = expected.writtenPitch ?? pitchLabels?.writtenEn ?? '';
  const valveLabel = showFingerings ? (fingering?.label ?? null) : null;

  const noteNameSegments: readonly RubySegment[] = pitchLabels
    ? [...solfegeRubySegments(pitchLabels.writtenJa), { text: `（${writtenPitchName}）` }]
    : [];

  const absMs = onsetDeltaMs !== undefined ? Math.round(Math.abs(onsetDeltaMs)) : null;
  const roundedCents = centsMean !== undefined ? Math.round(centsMean) : null;

  // 1. False attack (rest vs tied continuation)
  if (status === 'false-attack') {
    const isTie =
      expected.isTiedContinuation ||
      expected.tie === 'continue' ||
      expected.tie === 'end' ||
      hasTag('reclapped-tied-note');

    if (isTie) {
      return {
        status,
        statusLabel: rubyText(
          [
            { text: 'タイで' },
            { text: '叩', rt: 'たた' },
            { text: 'き' },
            { text: '直', rt: 'なお' },
            { text: 'し' },
          ],
          'Re-attacked Tie',
        ),
        locationLabel,
        detailText: rubyText(
          [
            { text: 'タイでつながった2つめの' },
            { text: '音符', rt: 'おんぷ' },
            { text: 'を、もう1' },
            { text: '回', rt: 'かい' },
            { text: '叩', rt: 'たた' },
            { text: 'き' },
            { text: '直', rt: 'なお' },
            { text: 'してしまったよ。' },
          ],
          'You re-attacked the second note of a tie instead of holding smoothly across it.',
        ),
        fixTip: rubyText(
          [
            { text: 'タイのアーチはぜんぶ1つの' },
            { text: '長', rt: 'なが' },
            { text: 'い' },
            { text: '音', rt: 'おと' },
            { text: '！2つめの' },
            { text: '音符', rt: 'おんぷ' },
            { text: 'は' },
            { text: '叩', rt: 'たた' },
            { text: 'き' },
            { text: '直', rt: 'なお' },
            { text: 'さずそのまま' },
            { text: '伸', rt: 'の' },
            { text: 'ばそう。' },
          ],
          'Treat tied notes as one continuous sound—keep holding right through the second notehead.',
        ),
        timingBadge,
        pitchBadge,
        valveBadge,
      };
    }

    return {
      status,
      statusLabel: rubyText(
        [
          { text: '休符', rt: 'きゅうふ' },
          { text: 'で' },
          { text: '鳴', rt: 'な' },
          { text: 'った' },
        ],
        'Played on Rest',
      ),
      locationLabel,
      detailText: rubyText(
        [
          { text: '休符', rt: 'きゅうふ' },
          { text: '（お' },
          { text: '休', rt: 'やす' },
          { text: 'み）の' },
          { text: '拍', rt: 'はく' },
          { text: 'なのに' },
          { text: '音', rt: 'おと' },
          { text: 'が' },
          { text: '出', rt: 'で' },
          { text: 'てしまったよ。' },
        ],
        'A sound slipped into this rest where it should stay silent.',
      ),
      fixTip: rubyText(
        [
          { text: '休符', rt: 'きゅうふ' },
          { text: 'では' },
          { text: '手', rt: 'て' },
          { text: 'をパッとひらいて、' },
          { text: '心', rt: 'こころ' },
          { text: 'の' },
          { text: '中', rt: 'なか' },
          { text: 'で「ウン」と' },
          { text: '言', rt: 'い' },
          { text: 'うとピタッと' },
          { text: '止', rt: 'と' },
          { text: 'まれるよ！' },
        ],
        'Open your hands wide on the rest and silently think "rest" so you stay crisp and quiet.',
      ),
      timingBadge,
      pitchBadge,
      valveBadge,
    };
  }

  // 2. Missed note
  if (status === 'missed') {
    const statusLabel = rubyText(
      [{ text: '音', rt: 'おと' }, { text: 'が' }, { text: '抜', rt: 'ぬ' }, { text: 'けた' }],
      'Missed',
    );

    if (isPitchedNote && pitchLabels) {
      return {
        status,
        statusLabel,
        locationLabel,
        detailText: rubyText(
          [
            ...noteNameSegments,
            ...(valveLabel
              ? [{ text: '（' }, { text: '運指', rt: 'うんし' }, { text: ` ${valveLabel}）` }]
              : []),
            { text: 'の' },
            { text: '音', rt: 'おと' },
            { text: 'が' },
            { text: '入', rt: 'はい' },
            { text: 'らずに' },
            { text: '通', rt: 'とお' },
            { text: 'り' },
            { text: '過', rt: 'す' },
            { text: 'ぎてしまったよ。' },
          ],
          `${writtenPitchName}${valveLabel ? ` (valves ${valveLabel})` : ''} slipped past without being caught.`,
        ),
        fixTip: showFingerings
          ? rubyText(
              [
                { text: 'まずは75%のゆっくりテンポで' },
                { text: '運指', rt: 'うんし' },
                ...(valveLabel ? [{ text: `（${valveLabel}）` }] : []),
                { text: 'を' },
                { text: '確', rt: 'たし' },
                { text: 'かめながら' },
                { text: '吹', rt: 'ふ' },
                { text: 'いてみよう！' },
              ],
              `Practice this bar at 75% tempo and preview valves${valveLabel ? ` (${valveLabel})` : ''} before playing.`,
            )
          : rubyText(
              [
                { text: 'まずは75%のゆっくりテンポでお' },
                { text: '手本', rt: 'てほん' },
                { text: 'の' },
                { text: '音', rt: 'おと' },
                { text: 'を' },
                { text: '聞', rt: 'き' },
                { text: 'きながら、' },
                { text: '頭', rt: 'あたま' },
                { text: 'の' },
                { text: '中', rt: 'なか' },
                { text: 'で' },
                { text: '歌', rt: 'うた' },
                { text: 'って' },
                { text: '吹', rt: 'ふ' },
                { text: 'いてみよう！' },
              ],
              'Practice this bar at 75% tempo—hear the reference tone and sing the note inside before playing.',
            ),
        timingBadge,
        pitchBadge,
        valveBadge,
      };
    }

    return {
      status,
      statusLabel,
      locationLabel,
      detailText: rubyText(
        [
          { text: 'この' },
          { text: '拍', rt: 'はく' },
          { text: 'の' },
          { text: '音符', rt: 'おんぷ' },
          { text: 'を' },
          { text: '叩', rt: 'たた' },
          { text: 'きそびれて' },
          { text: '通', rt: 'とお' },
          { text: 'り' },
          { text: '過', rt: 'す' },
          { text: 'ぎてしまったよ。' },
        ],
        'This beat slipped past without an attack.',
      ),
      fixTip: rubyText(
        [
          { text: 'この' },
          { text: '小節', rt: 'しょうせつ' },
          { text: 'のお' },
          { text: '手本', rt: 'てほん' },
          { text: 'を1' },
          { text: '回聞', rt: 'かいき' },
          { text: 'いてから、75%テンポで' },
          { text: '目', rt: 'め' },
          { text: 'で' },
          { text: '追', rt: 'お' },
          { text: 'いながら' },
          { text: '叩', rt: 'たた' },
          { text: 'いてみよう！' },
        ],
        'Hear this bar once, then clap at 75% tempo while tracking each notehead with your eyes.',
      ),
      timingBadge,
      pitchBadge,
      valveBadge,
    };
  }

  // 3. Wrong pitch
  if (status === 'wrong-pitch') {
    if (hasTag('d4-1-3-sharp-tendency')) {
      const centsJaSegments: readonly RubySegment[] =
        roundedCents !== null
          ? [{ text: `+${Math.abs(roundedCents)}セント` }]
          : [{ text: '少', rt: 'すこ' }, { text: 'し' }];
      const centsEn = roundedCents !== null ? `+${Math.abs(roundedCents)}¢ ` : '';
      return {
        status,
        statusLabel: rubyText(
          [
            { text: '音程', rt: 'おんてい' },
            { text: 'が' },
            { text: '高', rt: 'たか' },
            { text: 'め' },
          ],
          'Too Sharp',
        ),
        locationLabel,
        detailText: showFingerings
          ? rubyText(
              [
                { text: 'レ（D4・' },
                { text: '運指', rt: 'うんし' },
                { text: '1-3）の' },
                { text: '音程', rt: 'おんてい' },
                { text: 'が' },
                ...centsJaSegments,
                { text: '高', rt: 'たか' },
                { text: 'めになったよ。' },
                { text: '楽器', rt: 'がっき' },
                { text: 'のしくみで' },
                { text: '高', rt: 'たか' },
                { text: 'くなりやすい' },
                { text: '音', rt: 'おと' },
                { text: 'なんだ。' },
              ],
              `Written D4 (valves 1-3) ran ${centsEn}sharp—low D naturally leans sharp on B-flat trumpet.`,
            )
          : rubyText(
              [
                { text: 'レ（D4）の' },
                { text: '音程', rt: 'おんてい' },
                { text: 'が' },
                ...centsJaSegments,
                { text: '高', rt: 'たか' },
                { text: 'めになったよ。' },
                { text: '楽器', rt: 'がっき' },
                { text: 'のしくみで' },
                { text: '高', rt: 'たか' },
                { text: 'くなりやすい' },
                { text: '音', rt: 'おと' },
                { text: 'なんだ。' },
              ],
              `Written D4 ran ${centsEn}sharp—low D naturally leans sharp on B-flat trumpet.`,
            ),
        fixTip: showFingerings
          ? rubyText(
              [
                { text: '温', rt: 'あたた' },
                { text: 'かい' },
                { text: '息', rt: 'いき' },
                { text: 'でリラックスして、3' },
                { text: '番抜差管', rt: 'ばんぬきさしかん' },
                { text: 'を' },
                { text: '少', rt: 'すこ' },
                { text: 'し' },
                { text: '伸', rt: 'の' },
                { text: 'ばすと' },
                { text: '真', rt: 'ま' },
                { text: 'ん' },
                { text: '中', rt: 'なか' },
                { text: 'にピタッと' },
                { text: '合', rt: 'あ' },
                { text: 'うよ！' },
              ],
              'Use warm, relaxed air and nudge the 3rd valve slide out slightly to bring D4 right into tune.',
            )
          : rubyText(
              [
                { text: '口元', rt: 'くちもと' },
                { text: 'をリラックスして、' },
                { text: '温', rt: 'あたた' },
                { text: 'かい' },
                { text: '息', rt: 'いき' },
                { text: 'でゆったり' },
                { text: '吹', rt: 'ふ' },
                { text: 'くと' },
                { text: '真', rt: 'ま' },
                { text: 'ん' },
                { text: '中', rt: 'なか' },
                { text: 'にピタッと' },
                { text: '合', rt: 'あ' },
                { text: 'うよ！' },
              ],
              'Keep your embouchure relaxed and blow warm, steady air to settle D4 right into tune.',
            ),
        timingBadge,
        pitchBadge,
        valveBadge,
      };
    }

    if (hasTag('wrong-harmonic-partial')) {
      const detectedWrittenMidi =
        detectedConcertMidi !== undefined ? detectedConcertMidi - transposeOffset : undefined;
      const detectedLabels =
        detectedWrittenMidi !== undefined
          ? getPitchDisplayLabels(detectedWrittenMidi, transposeOffset)
          : null;
      const isHigherPartial =
        detectedWrittenMidi !== undefined &&
        expected.writtenMidi !== undefined &&
        detectedWrittenMidi > expected.writtenMidi;
      const isLowerPartial =
        detectedWrittenMidi !== undefined &&
        expected.writtenMidi !== undefined &&
        detectedWrittenMidi < expected.writtenMidi;

      const dirJaSegments: readonly RubySegment[] = isHigherPartial
        ? [{ text: '上', rt: 'うえ' }, { text: 'の' }]
        : isLowerPartial
          ? [{ text: '下', rt: 'した' }, { text: 'の' }]
          : [
              { text: '上', rt: 'うえ' },
              { text: 'か' },
              { text: '下', rt: 'した' },
              { text: 'の' },
            ];
      const dirEn = isHigherPartial ? 'higher ' : isLowerPartial ? 'lower ' : 'neighboring ';

      const detectedNoteSegments: readonly RubySegment[] = detectedLabels
        ? [
            { text: '（' },
            ...solfegeRubySegments(detectedLabels.writtenJa),
            { text: `・${detectedLabels.writtenEn}）` },
          ]
        : [];
      const detectedEnSuffix = detectedLabels ? ` (${detectedLabels.writtenEn})` : '';

      return {
        status,
        statusLabel: rubyText(
          [{ text: '倍音', rt: 'ばいおん' }, { text: 'ちがい' }],
          'Wrong Partial',
        ),
        locationLabel,
        detailText: showFingerings
          ? rubyText(
              [
                { text: '運指', rt: 'うんし' },
                ...(valveLabel ? [{ text: `（${valveLabel}）` }] : []),
                { text: 'は' },
                { text: '合', rt: 'あ' },
                { text: 'っていたけれど、' },
                { text: '同', rt: 'おな' },
                { text: 'じ' },
                { text: '指', rt: 'ゆび' },
                { text: 'の' },
                ...dirJaSegments,
                { text: '倍音', rt: 'ばいおん' },
                ...detectedNoteSegments,
                { text: 'に' },
                { text: '入', rt: 'はい' },
                { text: 'ったよ。' },
              ],
              `Right valves${valveLabel ? ` (${valveLabel})` : ''}, but the horn slotted into a ${dirEn}harmonic partial${detectedEnSuffix}.`,
            )
          : rubyText(
              [
                ...noteNameSegments,
                { text: 'を' },
                { text: '狙', rt: 'ねら' },
                { text: 'ったけれど、' },
                ...dirJaSegments,
                { text: '倍音', rt: 'ばいおん' },
                ...detectedNoteSegments,
                { text: 'に' },
                { text: '入', rt: 'はい' },
                { text: 'ったよ。' },
              ],
              `Aimed for ${writtenPitchName || 'this note'}, but the horn slotted into a ${dirEn}harmonic partial${detectedEnSuffix}.`,
            ),
        fixTip: isHigherPartial
          ? rubyText(
              [
                { text: '吹', rt: 'ふ' },
                { text: 'く' },
                { text: '前', rt: 'まえ' },
                { text: 'に' },
                ...noteNameSegments,
                { text: 'を' },
                { text: '頭', rt: 'あたま' },
                { text: 'の' },
                { text: '中', rt: 'なか' },
                { text: 'で' },
                { text: '歌', rt: 'うた' },
                { text: 'って、ゆったりした' },
                { text: '息', rt: 'いき' },
                { text: 'のスピードで' },
                { text: '狙', rt: 'ねら' },
                { text: 'おう！' },
              ],
              `Hear ${writtenPitchName || 'the target note'} in your head first and use a warmer, slightly slower airstream to drop into the right partial.`,
            )
          : isLowerPartial
            ? rubyText(
                [
                  { text: '吹', rt: 'ふ' },
                  { text: 'く' },
                  { text: '前', rt: 'まえ' },
                  { text: 'に' },
                  ...noteNameSegments,
                  { text: 'を' },
                  { text: '頭', rt: 'あたま' },
                  { text: 'の' },
                  { text: '中', rt: 'なか' },
                  { text: 'で' },
                  { text: '歌', rt: 'うた' },
                  { text: 'って、' },
                  { text: '唇', rt: 'くちびる' },
                  { text: 'を' },
                  { text: '押', rt: 'お' },
                  { text: 'さずに' },
                  { text: '息', rt: 'いき' },
                  { text: 'のスピードを' },
                  { text: '少', rt: 'すこ' },
                  { text: 'し' },
                  { text: '速', rt: 'はや' },
                  { text: 'めよう！' },
                ],
                `Hear ${writtenPitchName || 'the target note'} in your head first and speed up your airstream slightly without pressing the mouthpiece.`,
              )
            : rubyText(
                [
                  { text: 'お' },
                  { text: '手本', rt: 'てほん' },
                  { text: 'の' },
                  ...noteNameSegments,
                  { text: 'を' },
                  { text: '聞', rt: 'き' },
                  { text: 'いて' },
                  { text: '頭', rt: 'あたま' },
                  { text: 'の' },
                  { text: '中', rt: 'なか' },
                  { text: 'で' },
                  { text: '歌', rt: 'うた' },
                  { text: 'ってから、' },
                  { text: '息', rt: 'いき' },
                  { text: 'のスピードで' },
                  { text: '倍音', rt: 'ばいおん' },
                  { text: 'を' },
                  { text: '合', rt: 'あ' },
                  { text: 'わせよう！' },
                ],
                `Hear ${writtenPitchName || 'the target note'}, hum it inside, and aim your airstream for the target partial.`,
              ),
        timingBadge,
        pitchBadge,
        valveBadge,
      };
    }

    if (hasTag('in-bar-accidental-slip')) {
      return {
        status,
        statusLabel: rubyText(
          [{ text: '臨時記号', rt: 'りんじきごう' }, { text: 'ちがい' }],
          'Accidental Slip',
        ),
        locationLabel,
        detailText: rubyText(
          [
            ...noteNameSegments,
            { text: 'の' },
            { text: '小節内', rt: 'しょうせつない' },
            { text: 'の' },
            { text: '臨時記号', rt: 'りんじきごう' },
            { text: '（♯・♭）を' },
            { text: '見落', rt: 'みお' },
            { text: 'として、' },
            { text: '半音', rt: 'はんおん' },
            { text: 'ずれたよ。' },
          ],
          `Missed the in-bar accidental on ${writtenPitchName || 'this note'} and landed a half-step off.`,
        ),
        fixTip: showFingerings
          ? rubyText(
              [
                { text: '小節', rt: 'しょうせつ' },
                { text: 'の' },
                { text: '終', rt: 'お' },
                { text: 'わりまで' },
                { text: '臨時記号', rt: 'りんじきごう' },
                { text: 'が' },
                { text: '続', rt: 'つづ' },
                { text: 'くよ！' },
                { text: '運指', rt: 'うんし' },
                ...(valveLabel ? [{ text: `（${valveLabel}）` }] : []),
                { text: 'を' },
                { text: '確', rt: 'たし' },
                { text: 'かめてもう1' },
                { text: '回吹', rt: 'かいふ' },
                { text: 'こう。' },
              ],
              `Accidentals stay active until the barline—check valves${valveLabel ? ` (${valveLabel})` : ''} and play this bar once more.`,
            )
          : rubyText(
              [
                { text: '小節', rt: 'しょうせつ' },
                { text: 'の' },
                { text: '終', rt: 'お' },
                { text: 'わりまで' },
                { text: '臨時記号', rt: 'りんじきごう' },
                { text: 'が' },
                { text: '続', rt: 'つづ' },
                { text: 'くよ！お' },
                { text: '手本', rt: 'てほん' },
                { text: 'の' },
                { text: '音程', rt: 'おんてい' },
                { text: 'を' },
                { text: '耳', rt: 'みみ' },
                { text: 'で' },
                { text: '確', rt: 'たし' },
                { text: 'かめてもう1' },
                { text: '回吹', rt: 'かいふ' },
                { text: 'こう。' },
              ],
              'Accidentals stay active until the barline—hear the reference pitch clearly and play this bar once more.',
            ),
        timingBadge,
        pitchBadge,
        valveBadge,
      };
    }

    const isSharp =
      (roundedCents !== null && roundedCents > 0) ||
      (detectedConcertMidi !== undefined &&
        expected.concertMidi !== undefined &&
        detectedConcertMidi > expected.concertMidi);
    const isFlat =
      (roundedCents !== null && roundedCents < 0) ||
      (detectedConcertMidi !== undefined &&
        expected.concertMidi !== undefined &&
        detectedConcertMidi < expected.concertMidi);

    const statusLabel = rubyText(
      [{ text: '音程', rt: 'おんてい' }, { text: 'ちがい' }],
      'Wrong Pitch',
    );

    if (isSharp) {
      const centsJa = roundedCents !== null ? `+${Math.abs(roundedCents)}セント` : '';
      const centsEn = roundedCents !== null ? `+${Math.abs(roundedCents)}¢ ` : '';
      return {
        status,
        statusLabel,
        locationLabel,
        detailText: rubyText(
          [
            ...noteNameSegments,
            { text: 'を' },
            { text: '狙', rt: 'ねら' },
            { text: 'ったけれど、' },
            { text: '音程', rt: 'おんてい' },
            { text: `が${centsJa}` },
            { text: '高', rt: 'たか' },
            { text: 'めにずれたよ。' },
          ],
          `Aimed for ${writtenPitchName || 'this note'}, but the pitch landed ${centsEn}too sharp.`,
        ),
        fixTip: showFingerings
          ? rubyText(
              [
                { text: '運指', rt: 'うんし' },
                ...(valveLabel ? [{ text: `（${valveLabel}）` }] : []),
                { text: 'を' },
                { text: '確', rt: 'たし' },
                { text: 'かめて、' },
                { text: '口元', rt: 'くちもと' },
                { text: 'をゆるめた' },
                { text: '温', rt: 'あたた' },
                { text: 'かい' },
                { text: '息', rt: 'いき' },
                { text: 'で' },
                { text: '少', rt: 'すこ' },
                { text: 'し' },
                { text: '低', rt: 'ひく' },
                { text: 'めに' },
                { text: '狙', rt: 'ねら' },
                { text: 'ってみよう！' },
              ],
              `Double-check valves${valveLabel ? ` (${valveLabel})` : ''} and relax your embouchure with warmer air to bring the pitch down.`,
            )
          : rubyText(
              [
                { text: '口元', rt: 'くちもと' },
                { text: 'をゆるめた' },
                { text: '温', rt: 'あたた' },
                { text: 'かい' },
                { text: '息', rt: 'いき' },
                { text: 'で、お' },
                { text: '手本', rt: 'てほん' },
                { text: 'の' },
                { text: '音', rt: 'おと' },
                { text: 'を' },
                { text: '聴', rt: 'き' },
                { text: 'きながら' },
                { text: '少', rt: 'すこ' },
                { text: 'し' },
                { text: '低', rt: 'ひく' },
                { text: 'めに' },
                { text: '狙', rt: 'ねら' },
                { text: 'ってみよう！' },
              ],
              'Relax your embouchure and blow warmer, steadier air to bring the pitch gently down into tune.',
            ),
        timingBadge,
        pitchBadge,
        valveBadge,
      };
    }

    if (isFlat) {
      const centsJa = roundedCents !== null ? `−${Math.abs(roundedCents)}セント` : '';
      const centsEn = roundedCents !== null ? `−${Math.abs(roundedCents)}¢ ` : '';
      return {
        status,
        statusLabel,
        locationLabel,
        detailText: rubyText(
          [
            ...noteNameSegments,
            { text: 'を' },
            { text: '狙', rt: 'ねら' },
            { text: 'ったけれど、' },
            { text: '音程', rt: 'おんてい' },
            { text: `が${centsJa}` },
            { text: '低', rt: 'ひく' },
            { text: 'めにずれたよ。' },
          ],
          `Aimed for ${writtenPitchName || 'this note'}, but the pitch landed ${centsEn}too flat.`,
        ),
        fixTip: showFingerings
          ? rubyText(
              [
                { text: '運指', rt: 'うんし' },
                ...(valveLabel ? [{ text: `（${valveLabel}）` }] : []),
                { text: 'を' },
                { text: '確', rt: 'たし' },
                { text: 'かめて、お' },
                { text: '腹', rt: 'なか' },
                { text: 'からまっすぐ' },
                { text: '速', rt: 'はや' },
                { text: 'めの' },
                { text: '息', rt: 'いき' },
                { text: 'を' },
                { text: '送', rt: 'おく' },
                { text: 'って' },
                { text: '音', rt: 'おと' },
                { text: 'を' },
                { text: '立', rt: 'た' },
                { text: 'ち' },
                { text: '上', rt: 'あ' },
                { text: 'げよう！' },
              ],
              `Double-check valves${valveLabel ? ` (${valveLabel})` : ''} and support with a firmer, faster airstream to lift the pitch.`,
            )
          : rubyText(
              [
                { text: 'お' },
                { text: '腹', rt: 'なか' },
                { text: 'からまっすぐ' },
                { text: '速', rt: 'はや' },
                { text: 'めの' },
                { text: '息', rt: 'いき' },
                { text: 'を' },
                { text: '送', rt: 'おく' },
                { text: 'って、' },
                { text: '音', rt: 'おと' },
                { text: 'の' },
                { text: '芯', rt: 'しん' },
                { text: 'を' },
                { text: '立', rt: 'た' },
                { text: 'ち' },
                { text: '上', rt: 'あ' },
                { text: 'げよう！' },
              ],
              'Support from your core with a firmer, faster airstream to lift the pitch right into the center.',
            ),
        timingBadge,
        pitchBadge,
        valveBadge,
      };
    }

    return {
      status,
      statusLabel,
      locationLabel,
      detailText: rubyText(
        [
          ...noteNameSegments,
          { text: 'の' },
          { text: '音', rt: 'おと' },
          { text: 'がマイクにはっきり' },
          { text: '届', rt: 'とど' },
          { text: 'かなかったよ。' },
        ],
        `The mic couldn't lock onto a steady pitch for ${writtenPitchName || 'this note'}.`,
      ),
      fixTip: showFingerings
        ? rubyText(
            [
              { text: '運指', rt: 'うんし' },
              ...(valveLabel ? [{ text: `（${valveLabel}）` }] : []),
              { text: 'を' },
              { text: '押', rt: 'お' },
              { text: 'さえて、まっすぐはっきりした' },
              { text: '息', rt: 'いき' },
              { text: 'で1' },
              { text: '音', rt: 'おん' },
              { text: 'ずつ' },
              { text: '鳴', rt: 'な' },
              { text: 'らしてみよう！' },
            ],
            `Set valves${valveLabel ? ` (${valveLabel})` : ''} firmly and blow a clear, steady tone toward the mic.`,
          )
        : rubyText(
            [
              { text: 'まっすぐはっきりした' },
              { text: '息', rt: 'いき' },
              { text: 'で、' },
              { text: '音', rt: 'おと' },
              { text: 'の' },
              { text: '高', rt: 'たか' },
              { text: 'さをイメージしながら1' },
              { text: '音', rt: 'おん' },
              { text: 'ずつ' },
              { text: '鳴', rt: 'な' },
              { text: 'らしてみよう！' },
            ],
            'Hear the target pitch inside and blow a clear, steady tone toward the mic.',
          ),
      timingBadge,
      pitchBadge,
      valveBadge,
    };
  }

  // 4. Early timing
  if (status === 'early') {
    const intensity = absMs !== null ? getTimingIntensity(absMs) : 'slight';
    const earlyJaAdv =
      intensity === 'strong' ? 'かなり' : intensity === 'moderate' ? 'すこし' : 'ほんの少し';
    const earlyEnAdv =
      intensity === 'strong' ? 'very ' : intensity === 'moderate' ? 'a bit ' : 'slightly ';
    const statusLabel = rubyText(
      intensity === 'strong'
        ? [{ text: 'かなり' }, { text: '早', rt: 'はや' }, { text: 'い' }]
        : [{ text: '少', rt: 'すこ' }, { text: 'し' }, { text: '早', rt: 'はや' }, { text: 'い' }],
      intensity === 'strong' ? 'Very early' : 'Slightly early',
    );

    if (hasTag('compressed-dotted-rhythm')) {
      return {
        status,
        statusLabel,
        locationLabel,
        detailText: rubyText(
          [
            { text: '付点音符', rt: 'ふてんおんぷ' },
            { text: 'のあとの' },
            { text: '音', rt: 'おと' },
            { text: `が${earlyJaAdv}` },
            { text: '早', rt: 'はや' },
            { text: 'く' },
            { text: '飛', rt: 'と' },
            { text: 'び' },
            { text: '出', rt: 'だ' },
            { text: 'して、リズムが' },
            { text: '詰', rt: 'つ' },
            { text: 'まったよ。' },
          ],
          `This note jumped in ${earlyEnAdv}early, compressing the dotted rhythm.`,
        ),
        fixTip: rubyText(
          [
            { text: '付点', rt: 'ふてん' },
            { text: 'の' },
            { text: '長', rt: 'なが' },
            { text: 'さを「タ・ア・ア」と' },
            { text: '八分音符', rt: 'はちぶおんぷ' },
            { text: '3つぶん' },
            { text: '待', rt: 'ま' },
            { text: 'ってから' },
            { text: '入', rt: 'はい' },
            { text: 'ろう！' },
          ],
          'Count three full eighth-note pulses ("1 & 2") through the dotted note before entering on the "&".',
        ),
        timingBadge,
        pitchBadge,
        valveBadge,
      };
    }

    if (hasTag('rushing-silent-bar') || expected.isSilentMetronomeBar) {
      return {
        status,
        statusLabel,
        locationLabel,
        detailText: rubyText(
          [
            { text: '消', rt: 'き' },
            { text: 'えるメトロノームの' },
            { text: '小節', rt: 'しょうせつ' },
            { text: `で、${earlyJaAdv}` },
            { text: '早', rt: 'はや' },
            { text: 'く' },
            { text: '走', rt: 'はし' },
            { text: 'ってしまったよ。' },
          ],
          `In the silent-metronome bar, this note rushed ${earlyEnAdv}ahead of the beat.`,
        ),
        fixTip: rubyText(
          [
            { text: '音', rt: 'おと' },
            { text: 'が' },
            { text: '消', rt: 'き' },
            { text: 'えても' },
            { text: '心', rt: 'こころ' },
            { text: 'の' },
            { text: '中', rt: 'なか' },
            { text: 'で「1・と・2・と」とゆったり' },
            { text: '数', rt: 'かぞ' },
            { text: 'えて、' },
            { text: '拍', rt: 'はく' },
            { text: 'を' },
            { text: '待', rt: 'ま' },
            { text: 'とう！' },
          ],
          'Count a calm "1 & 2 &" inside during silent bars so you wait for the true beat.',
        ),
        timingBadge,
        pitchBadge,
        valveBadge,
      };
    }

    return {
      status,
      statusLabel,
      locationLabel,
      detailText: rubyText(
        [
          ...(isPitchedNote ? [...noteNameSegments, { text: 'が' }] : []),
          { text: '拍', rt: 'はく' },
          { text: `より${earlyJaAdv}` },
          { text: '早', rt: 'はや' },
          { text: 'く' },
          { text: '入', rt: 'はい' },
          { text: 'ってしまったよ。' },
        ],
        `${isPitchedNote && writtenPitchName ? `${writtenPitchName} entered ` : 'Entered '}${earlyEnAdv}early ahead of the beat.`,
      ),
      fixTip: rubyText(
        [
          { text: 'メトロノームのクリックをもう' },
          { text: '一瞬', rt: 'いっしゅん' },
          { text: 'だけ' },
          { text: '待', rt: 'ま' },
          { text: 'って、' },
          { text: '拍', rt: 'はく' },
          { text: 'の' },
          { text: '真', rt: 'ま' },
          { text: 'ん' },
          { text: '中', rt: 'なか' },
          { text: 'に' },
          { text: '合', rt: 'あ' },
          { text: 'わせてみよう！' },
        ],
        'Wait a split second longer and aim to land right in the center of the metronome click.',
      ),
      timingBadge,
      pitchBadge,
      valveBadge,
    };
  }

  // 5. Late timing
  if (status === 'late') {
    const intensity = absMs !== null ? getTimingIntensity(absMs) : 'slight';
    const lateJaAdv =
      intensity === 'strong' ? 'かなり' : intensity === 'moderate' ? 'すこし' : 'ほんの少し';
    const lateEnAdv =
      intensity === 'strong' ? 'very ' : intensity === 'moderate' ? 'a bit ' : 'slightly ';
    const statusLabel = rubyText(
      intensity === 'strong'
        ? [{ text: 'かなり' }, { text: '遅', rt: 'おそ' }, { text: 'い' }]
        : [{ text: '少', rt: 'すこ' }, { text: 'し' }, { text: '遅', rt: 'おそ' }, { text: 'い' }],
      intensity === 'strong' ? 'Very late' : 'Slightly late',
    );

    if (hasTag('dragging-silent-bar') || expected.isSilentMetronomeBar) {
      return {
        status,
        statusLabel,
        locationLabel,
        detailText: rubyText(
          [
            { text: '消', rt: 'き' },
            { text: 'えるメトロノームの' },
            { text: '小節', rt: 'しょうせつ' },
            { text: `で、${lateJaAdv}` },
            { text: '遅', rt: 'おく' },
            { text: 'れてしまったよ。' },
          ],
          `In the silent-metronome bar, this note dragged ${lateEnAdv}behind the beat.`,
        ),
        fixTip: rubyText(
          [
            { text: '行進', rt: 'こうしん' },
            { text: 'するみたいに' },
            { text: '一定', rt: 'いってい' },
            { text: 'のテンポを' },
            { text: '体', rt: 'からだ' },
            { text: 'で' },
            { text: '刻', rt: 'きざ' },
            { text: 'み' },
            { text: '続', rt: 'つづ' },
            { text: 'けて、' },
            { text: '前向', rt: 'まえむ' },
            { text: 'きに' },
            { text: '入', rt: 'はい' },
            { text: 'ろう！' },
          ],
          'Keep a steady marching pulse in your body so the silent bar never slows down.',
        ),
        timingBadge,
        pitchBadge,
        valveBadge,
      };
    }

    return {
      status,
      statusLabel,
      locationLabel,
      detailText: rubyText(
        [
          ...(isPitchedNote ? [...noteNameSegments, { text: 'が' }] : []),
          { text: '拍', rt: 'はく' },
          { text: `より${lateJaAdv}` },
          { text: '遅', rt: 'おく' },
          { text: 'れて' },
          { text: '入', rt: 'はい' },
          { text: 'ったよ。' },
        ],
        `${isPitchedNote && writtenPitchName ? `${writtenPitchName} arrived ` : 'Arrived '}${lateEnAdv}late behind the beat.`,
      ),
      fixTip:
        isPitchedNote && valveLabel
          ? rubyText(
              [
                { text: '前', rt: 'まえ' },
                { text: 'の' },
                { text: '拍', rt: 'はく' },
                { text: 'のうちに' },
                { text: '運指', rt: 'うんし' },
                { text: `（${valveLabel}）を` },
                { text: '先', rt: 'さき' },
                { text: 'に' },
                { text: '準備', rt: 'じゅんび' },
                { text: 'しておくと、' },
                { text: '拍', rt: 'はく' },
                { text: 'にピタッと' },
                { text: '間', rt: 'ま' },
                { text: 'に' },
                { text: '合', rt: 'あ' },
                { text: 'うよ！' },
              ],
              `Pre-set your valves (${valveLabel}) a beat early so you can attack right on the click.`,
            )
          : isPitchedNote
            ? rubyText(
                [
                  { text: '次', rt: 'つぎ' },
                  { text: 'の' },
                  { text: '音符', rt: 'おんぷ' },
                  { text: 'を' },
                  { text: '少', rt: 'すこ' },
                  { text: 'し' },
                  { text: '先', rt: 'さき' },
                  { text: 'の' },
                  { text: '目', rt: 'め' },
                  { text: 'で' },
                  { text: '見', rt: 'み' },
                  { text: 'て' },
                  { text: '息', rt: 'いき' },
                  { text: 'を' },
                  { text: '準備', rt: 'じゅんび' },
                  { text: 'しておくと、' },
                  { text: '拍', rt: 'はく' },
                  { text: 'にピタッと' },
                  { text: '間', rt: 'ま' },
                  { text: 'に' },
                  { text: '合', rt: 'あ' },
                  { text: 'うよ！' },
                ],
                'Read one beat ahead with your eyes and prep your breath early so your entrance lands right on the click.',
              )
            : rubyText(
                [
                  { text: '次', rt: 'つぎ' },
                  { text: 'の' },
                  { text: '音符', rt: 'おんぷ' },
                  { text: 'を' },
                  { text: '少', rt: 'すこ' },
                  { text: 'し' },
                  { text: '先', rt: 'さき' },
                  { text: 'の' },
                  { text: '目', rt: 'め' },
                  { text: 'で' },
                  { text: '見', rt: 'み' },
                  { text: 'ておくと、' },
                  { text: '拍', rt: 'はく' },
                  { text: 'にピタッと' },
                  { text: '間', rt: 'ま' },
                  { text: 'に' },
                  { text: '合', rt: 'あ' },
                  { text: 'うよ！' },
                ],
                'Look one beat ahead with your eyes so your hands are ready right on the click.',
              ),
      timingBadge,
      pitchBadge,
      valveBadge,
    };
  }

  // 6. Correct status — check nuance tags first (D4 1-3 sharp, hold duration, breath cut, dotted/silent tags)
  if (hasTag('d4-1-3-sharp-tendency')) {
    const centsJaSegments: readonly RubySegment[] =
      roundedCents !== null
        ? [{ text: `+${Math.abs(roundedCents)}セント` }]
        : [{ text: '少', rt: 'すこ' }, { text: 'し' }];
    const centsEn = roundedCents !== null ? `+${Math.abs(roundedCents)}¢ ` : '';
    return {
      status,
      statusLabel: rubyText(
        [
          { text: 'OK・' },
          { text: '少', rt: 'すこ' },
          { text: 'し' },
          { text: '高', rt: 'たか' },
          { text: 'め' },
        ],
        'Good · Slightly Sharp',
      ),
      locationLabel,
      detailText: showFingerings
        ? rubyText(
            [
              { text: 'レ（D4・' },
              { text: '運指', rt: 'うんし' },
              { text: '1-3）のリズムはバッチリだけど、' },
              { text: '音程', rt: 'おんてい' },
              { text: 'が' },
              ...centsJaSegments,
              { text: '高', rt: 'たか' },
              { text: 'めだったよ。' },
            ],
            `Timing on D4 (valves 1-3) was right on, though the pitch leaned ${centsEn}sharp.`,
          )
        : rubyText(
            [
              { text: 'レ（D4）のリズムはバッチリだけど、' },
              { text: '音程', rt: 'おんてい' },
              { text: 'が' },
              ...centsJaSegments,
              { text: '高', rt: 'たか' },
              { text: 'めだったよ。' },
            ],
            `Timing on D4 was right on, though the pitch leaned ${centsEn}sharp.`,
          ),
      fixTip: showFingerings
        ? rubyText(
            [
              { text: '温', rt: 'あたた' },
              { text: 'かい' },
              { text: '息', rt: 'いき' },
              { text: 'でリラックスして、3' },
              { text: '番抜差管', rt: 'ばんぬきさしかん' },
              { text: 'を' },
              { text: '少', rt: 'すこ' },
              { text: 'し' },
              { text: '伸', rt: 'の' },
              { text: 'ばすと' },
              { text: '真', rt: 'ま' },
              { text: 'ん' },
              { text: '中', rt: 'なか' },
              { text: 'にピタッと' },
              { text: '合', rt: 'あ' },
              { text: 'うよ！' },
            ],
            'Use warm, relaxed air and nudge the 3rd valve slide out slightly to center D4.',
          )
        : rubyText(
            [
              { text: '口元', rt: 'くちもと' },
              { text: 'をリラックスして、' },
              { text: '温', rt: 'あたた' },
              { text: 'かい' },
              { text: '息', rt: 'いき' },
              { text: 'でゆったり' },
              { text: '吹', rt: 'ふ' },
              { text: 'くと' },
              { text: '真', rt: 'ま' },
              { text: 'ん' },
              { text: '中', rt: 'なか' },
              { text: 'にピタッと' },
              { text: '合', rt: 'あ' },
              { text: 'うよ！' },
            ],
            'Keep your embouchure relaxed and blow warm, steady air to center D4 right in tune.',
          ),
      timingBadge,
      pitchBadge,
      valveBadge,
    };
  }

  const durationShortJaSegments: readonly RubySegment[] =
    durationRatio !== undefined
      ? durationRatio < 0.45
        ? [{ text: '（かなり' }, { text: '短', rt: 'みじか' }, { text: 'め）' }]
        : durationRatio < 0.72
          ? [{ text: '（すこし' }, { text: '短', rt: 'みじか' }, { text: 'め）' }]
          : [{ text: '（ほんのすこし' }, { text: '短', rt: 'みじか' }, { text: 'め）' }]
      : [];

  const durationShortEn =
    durationRatio !== undefined
      ? durationRatio < 0.45
        ? ' — much shorter than written'
        : durationRatio < 0.72
          ? ' — not quite long enough'
          : ' — just a touch short'
      : '';

  const durationLongJaSegments: readonly RubySegment[] =
    durationRatio !== undefined
      ? durationRatio > 1.45
        ? [{ text: '（かなり' }, { text: '長', rt: 'なが' }, { text: 'め）' }]
        : durationRatio > 1.2
          ? [{ text: '（すこし' }, { text: '長', rt: 'なが' }, { text: 'め）' }]
          : [{ text: '（ほんのすこし' }, { text: '長', rt: 'なが' }, { text: 'め）' }]
      : [];

  const durationLongEn =
    durationRatio !== undefined
      ? durationRatio > 1.45
        ? ' — much longer than written'
        : durationRatio > 1.2
          ? ' — a little too long'
          : ' — just a touch long'
      : '';

  if (hasTag('early-breath-cut')) {
    return {
      status,
      statusLabel: rubyText(
        [
          { text: 'OK・' },
          { text: '息', rt: 'いき' },
          { text: 'が' },
          { text: '短', rt: 'みじか' },
          { text: 'め' },
        ],
        'Good · Short Breath',
      ),
      locationLabel,
      detailText: rubyText(
        [
          { text: '入', rt: 'はい' },
          { text: 'りはピッタリだったけど、' },
          { text: '息', rt: 'いき' },
          { text: 'が' },
          { text: '途中', rt: 'とちゅう' },
          { text: 'で' },
          { text: '切', rt: 'き' },
          { text: 'れて' },
          { text: '短', rt: 'みじか' },
          { text: 'くなったよ' },
          ...durationShortJaSegments,
          { text: '。' },
        ],
        `Your entrance was right on, but the tone cut off early${durationShortEn}.`,
      ),
      fixTip: rubyText(
        [
          { text: '吹', rt: 'ふ' },
          { text: 'く' },
          { text: '前', rt: 'まえ' },
          { text: 'に' },
          { text: '楽', rt: 'らく' },
          { text: 'にたっぷり' },
          { text: '息', rt: 'いき' },
          { text: 'を' },
          { text: '吸', rt: 'す' },
          { text: 'って、' },
          { text: '次', rt: 'つぎ' },
          { text: 'の' },
          { text: '拍', rt: 'はく' },
          { text: 'の' },
          { text: '直前', rt: 'ちょくぜん' },
          { text: 'までふっくら' },
          { text: '伸', rt: 'の' },
          { text: 'ばそう！' },
        ],
        'Take a calm, full breath before blowing and support the tone right up to the next beat.',
      ),
      timingBadge,
      pitchBadge,
      valveBadge,
    };
  }

  if (hasTag('hold-duration-short')) {
    return {
      status,
      statusLabel: rubyText(
        [
          { text: 'OK・' },
          { text: '少', rt: 'すこ' },
          { text: 'し' },
          { text: '短', rt: 'みじか' },
          { text: 'い' },
        ],
        'Good · Held Short',
      ),
      locationLabel,
      detailText: rubyText(
        [
          { text: '入', rt: 'はい' },
          { text: 'りはバッチリだったけど、' },
          { text: '音', rt: 'おと' },
          { text: 'の' },
          { text: '終', rt: 'お' },
          { text: 'わりより' },
          { text: '少', rt: 'すこ' },
          { text: 'し' },
          { text: '早', rt: 'はや' },
          { text: 'く' },
          { text: '離', rt: 'はな' },
          { text: 'してしまったよ' },
          ...durationShortJaSegments,
          { text: '。' },
        ],
        `Your attack was right on, but you released the note too early${durationShortEn}.`,
      ),
      fixTip: rubyText(
        [
          { text: '「ターー」と' },
          { text: '拍', rt: 'はく' },
          { text: 'のさいごまで' },
          { text: '数', rt: 'かぞ' },
          { text: 'えながら、' },
          { text: '次', rt: 'つぎ' },
          { text: 'の' },
          { text: '拍', rt: 'はく' },
          { text: 'の' },
          { text: '直前', rt: 'ちょくぜん' },
          { text: 'まで' },
          { text: '押', rt: 'お' },
          { text: 'し' },
          { text: '切', rt: 'き' },
          { text: 'ってみよう！' },
        ],
        'Count the full beat value out loud and keep holding until right before the next beat.',
      ),
      timingBadge,
      pitchBadge,
      valveBadge,
    };
  }

  if (hasTag('hold-duration-long')) {
    return {
      status,
      statusLabel: rubyText(
        [
          { text: 'OK・' },
          { text: '少', rt: 'すこ' },
          { text: 'し' },
          { text: '長', rt: 'なが' },
          { text: 'い' },
        ],
        'Good · Held Long',
      ),
      locationLabel,
      detailText: rubyText(
        [
          { text: '入', rt: 'はい' },
          { text: 'りはバッチリだったけど、' },
          { text: '書', rt: 'か' },
          { text: 'かれた' },
          { text: '長', rt: 'なが' },
          { text: 'さより' },
          { text: '少', rt: 'すこ' },
          { text: 'し' },
          { text: '長', rt: 'なが' },
          { text: 'く' },
          { text: '伸', rt: 'の' },
          { text: 'ばしすぎたよ' },
          ...durationLongJaSegments,
          { text: '。' },
        ],
        `Your attack was right on, but you held past its written length${durationLongEn}.`,
      ),
      fixTip: rubyText(
        [
          { text: '音符', rt: 'おんぷ' },
          { text: 'が' },
          { text: '終', rt: 'お' },
          { text: 'わる' },
          { text: '拍', rt: 'はく' },
          { text: 'でパッと' },
          { text: '離', rt: 'はな' },
          { text: 'すと、' },
          { text: '次', rt: 'つぎ' },
          { text: 'の' },
          { text: '休符', rt: 'きゅうふ' },
          { text: 'や' },
          { text: '音符', rt: 'おんぷ' },
          { text: 'がスッキリ' },
          { text: '決', rt: 'き' },
          { text: 'まるよ！' },
        ],
        'Lift off crisply right as the written beat ends so the next rest or note stays clean.',
      ),
      timingBadge,
      pitchBadge,
      valveBadge,
    };
  }

  if (hasTag('compressed-dotted-rhythm')) {
    return {
      status,
      statusLabel: rubyText(
        [
          { text: '付点', rt: 'ふてん' },
          { text: 'が' },
          { text: '詰', rt: 'つ' },
          { text: 'まった' },
        ],
        'Tight Dotted',
      ),
      locationLabel,
      detailText: rubyText(
        [
          { text: '付点音符', rt: 'ふてんおんぷ' },
          { text: 'のあとの' },
          { text: '音', rt: 'おと' },
          { text: 'が' },
          { text: '少', rt: 'すこ' },
          { text: 'し' },
          { text: '縮', rt: 'ちぢ' },
          { text: 'んで、3' },
          { text: '連符', rt: 'れんぷ' },
          { text: 'っぽく' },
          { text: '詰', rt: 'つ' },
          { text: 'まってしまったよ。' },
        ],
        'The dotted rhythm got slightly compressed, squeezing the short note too early.',
      ),
      fixTip: rubyText(
        [
          { text: '頭', rt: 'あたま' },
          { text: 'の' },
          { text: '中', rt: 'なか' },
          { text: 'で「タ・ア・ア」と' },
          { text: '八分音符', rt: 'はちぶおんぷ' },
          { text: 'を3つ' },
          { text: '数', rt: 'かぞ' },
          { text: 'えてから' },
          { text: '次', rt: 'つぎ' },
          { text: 'の' },
          { text: '音', rt: 'おと' },
          { text: 'に' },
          { text: '入', rt: 'はい' },
          { text: 'ろう！' },
        ],
        'Count three full eighth-note pulses ("1 & 2") inside before playing the short "&" note.',
      ),
      timingBadge,
      pitchBadge,
      valveBadge,
    };
  }

  if (hasTag('rushing-silent-bar')) {
    return {
      status,
      statusLabel: rubyText(
        [
          { text: '無音', rt: 'むおん' },
          { text: 'で' },
          { text: '走', rt: 'はし' },
          { text: 'りぎみ' },
        ],
        'Rushing Silent Bar',
      ),
      locationLabel,
      detailText: rubyText(
        [
          { text: 'メトロノームが' },
          { text: '消', rt: 'き' },
          { text: 'えた' },
          { text: '小節', rt: 'しょうせつ' },
          { text: 'で、テンポが' },
          { text: '少', rt: 'すこ' },
          { text: 'し' },
          { text: '前', rt: 'まえ' },
          { text: 'に' },
          { text: '走', rt: 'はし' },
          { text: 'ったよ。' },
        ],
        'You sped up slightly during this silent-metronome bar.',
      ),
      fixTip: rubyText(
        [
          { text: '体', rt: 'からだ' },
          { text: 'の' },
          { text: '中', rt: 'なか' },
          { text: 'で「1・と・2・と」をゆっくり' },
          { text: '感', rt: 'かん' },
          { text: 'じ' },
          { text: '続', rt: 'つづ' },
          { text: 'けて、' },
          { text: '一定', rt: 'いってい' },
          { text: 'のスピードを' },
          { text: '保', rt: 'たも' },
          { text: 'とう！' },
        ],
        'Keep feeling a calm internal "1 & 2 &" pulse so your tempo stays steady without the click.',
      ),
      timingBadge,
      pitchBadge,
      valveBadge,
    };
  }

  if (hasTag('dragging-silent-bar')) {
    return {
      status,
      statusLabel: rubyText(
        [
          { text: '無音', rt: 'むおん' },
          { text: 'で' },
          { text: '遅', rt: 'おく' },
          { text: 'れぎみ' },
        ],
        'Dragging Silent Bar',
      ),
      locationLabel,
      detailText: rubyText(
        [
          { text: 'メトロノームが' },
          { text: '消', rt: 'き' },
          { text: 'えた' },
          { text: '小節', rt: 'しょうせつ' },
          { text: 'で、テンポが' },
          { text: '少', rt: 'すこ' },
          { text: 'しゆっくりになったよ。' },
        ],
        'Your tempo slowed down slightly during this silent-metronome bar.',
      ),
      fixTip: rubyText(
        [
          { text: '行進', rt: 'こうしん' },
          { text: 'するみたいに' },
          { text: '前向', rt: 'まえむ' },
          { text: 'きなビートを' },
          { text: '心', rt: 'こころ' },
          { text: 'の' },
          { text: '中', rt: 'なか' },
          { text: 'で' },
          { text: '刻', rt: 'きざ' },
          { text: 'み' },
          { text: '続', rt: 'つづ' },
          { text: 'けよう！' },
        ],
        'Imagine marching steadily forward to keep the internal pulse moving through the silent bar.',
      ),
      timingBadge,
      pitchBadge,
      valveBadge,
    };
  }

  // Pure celebration for spotless correct notes!
  const perfectStatusLabel = rubyText([{ text: 'ピッタリ！' }], 'Spot On!');

  if (isPitchedNote && pitchLabels) {
    return {
      status,
      statusLabel: perfectStatusLabel,
      locationLabel,
      detailText: rubyText(
        [
          ...noteNameSegments,
          { text: 'の' },
          { text: '入', rt: 'はい' },
          { text: 'りも' },
          { text: '音程', rt: 'おんてい' },
          { text: 'もバッチリ！まっすぐきれいに' },
          { text: '響', rt: 'ひび' },
          { text: 'いたよ。' },
        ],
        `Spot-on timing and centered pitch on ${writtenPitchName}—clear, radiant tone!`,
      ),
      fixTip: rubyText(
        [
          { text: 'この' },
          { text: '気持', rt: 'きも' },
          { text: 'ちいい' },
          { text: '息', rt: 'いき' },
          { text: 'とタイミングの' },
          { text: '感覚', rt: 'かんかく' },
          { text: 'を、つぎの' },
          { text: '音符', rt: 'おんぷ' },
          { text: 'にもつなげよう！' },
        ],
        'Carry this exact relaxed airflow and steady pulse right into the next note!',
      ),
      timingBadge,
      pitchBadge,
      valveBadge,
    };
  }

  return {
    status,
    statusLabel: perfectStatusLabel,
    locationLabel,
    detailText: rubyText(
      [
        { text: 'タイミングがバッチリ' },
        { text: '合', rt: 'あ' },
        { text: 'ったよ！' },
        { text: '気持', rt: 'きも' },
        { text: 'ちいいビートだね。' },
      ],
      'Right on the beat! Crisp, steady rhythm.',
    ),
    fixTip: rubyText(
      [
        { text: 'この' },
        { text: '安定', rt: 'あんてい' },
        { text: 'したテンポのまま、つぎの' },
        { text: '小節', rt: 'しょうせつ' },
        { text: 'も' },
        { text: '自信', rt: 'じしん' },
        { text: 'をもって' },
        { text: '進', rt: 'すす' },
        { text: 'もう！' },
      ],
      'Keep this exact steady groove locked in as you move to the next bar!',
    ),
    timingBadge,
    pitchBadge,
    valveBadge,
  };
}
