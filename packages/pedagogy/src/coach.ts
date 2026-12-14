import type { DiagnosticTag, Locale, RubyText, SessionDiagnostics } from './types';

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
      ja: 'サイレント運指でその小節の指使いだけ2回なぞってみよう！',
      jaRuby: [
        { text: 'サイレント' },
        { text: '運指', rt: 'うんし' },
        { text: 'でその' },
        { text: '小節', rt: 'しょうせつ' },
        { text: 'の' },
        { text: '指使', rt: 'ゆびづか' },
        { text: 'いだけ2' },
        { text: '回', rt: 'かい' },
        { text: 'なぞってみよう！' },
      ],
      en: 'Finger that measure silently twice before blowing it again.',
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

/**
 * Deterministic, zero-AI bilingual encouraging senpai coach.
 * Always produces warm, Grade-6-friendly feedback keyed to structured diagnostic tags.
 */
export function buildDeterministicCoaching(diagnostics: SessionDiagnostics): CoachingMessage {
  const keyTag: DiagnosticTag =
    diagnostics.primaryIssue ??
    (diagnostics.tags.includes('centered-pitch')
      ? 'centered-pitch'
      : diagnostics.tags.includes('clean-rests')
        ? 'clean-rests'
        : 'steady-pulse');

  const entry = DIAGNOSTIC_COPY[keyTag];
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

/**
 * Resolve coaching message with strict deterministic fallback.
 * If no browser Built-in AI adapter is present or if it fails/times out, returns the authored deterministic copy.
 */
export async function generateCoachingMessage(
  diagnostics: SessionDiagnostics,
  locale: Locale,
  aiAdapter?: BuiltInAiCoachAdapter,
): Promise<CoachingMessage> {
  const fallback = buildDeterministicCoaching(diagnostics);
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
