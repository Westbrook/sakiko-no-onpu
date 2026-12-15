import type { RubySegment, RubyText, ThroughLineStage } from '@sakiko/pedagogy';

/**
 * Helper to construct a RubyText entry where ja is derived cleanly from
 * jaRuby segments so plain Japanese and <ruby> markup can never drift.
 */
export function rubyText(jaRuby: readonly RubySegment[], en: string): RubyText {
  return {
    ja: jaRuby.map((segment) => segment.text).join(''),
    jaRuby,
    en,
  };
}

/**
 * Plain RubyText helper for short strings that only use Grade-6 or kana words.
 */
export function plainText(ja: string, en: string): RubyText {
  return { ja, en };
}

/** Reusable furigana segments for specialized music terminology (Grade-6 safe). */
export const MUSIC_RUBY = {
  tebyoushi: { text: '手拍子', rt: 'てびょうし' },
  hachibuKyuufu: { text: '八分休符', rt: 'はちぶきゅうふ' },
  shibuKyuufu: { text: '四分休符', rt: 'しぶきゅうふ' },
  nibuKyuufu: { text: '二分休符', rt: 'にぶきゅうふ' },
  hachibuOnpu: { text: '八分音符', rt: 'はちぶおんぷ' },
  futenshibuOnpu: { text: '付点四分音符', rt: 'ふてんしぶおんぷ' },
  futenNibuOnpu: { text: '付点二分音符', rt: 'ふてんにぶおんぷ' },
  unshi: { text: '運指', rt: 'うんし' },
  jitsuon: { text: '実音', rt: 'じつおん' },
  kifu: { text: '記譜', rt: 'きふ' },
  henroChouchou: { text: '変ロ長調', rt: 'へんろちょうちょう' },
  dokufu: { text: '読譜', rt: 'どくふ' },
  hyoushi: { text: '拍子', rt: 'ひょうし' },
  baion: { text: '倍音', rt: 'ばいおん' },
  urabaku: { text: '裏拍', rt: 'うらはく' },
  sanrenpu: { text: '三連符', rt: 'さんれんぷ' },
  shousetsu: { text: '小節', rt: 'しょうせつ' },
  kyoujaku: { text: '強弱', rt: 'きょうじゃく' },
  kassou: { text: '合奏', rt: 'がっそう' },
  yokuyou: { text: '抑揚', rt: 'よくよう' },
} as const satisfies Record<string, RubySegment>;

/** Canonical 5-stage telescoping names shared across Through-Line songs. */
export const STAGE_NAMES: Readonly<Record<ThroughLineStage, RubyText>> = {
  1: plainText('ステージ1：リズムのタネ', 'Stage 1: Pulse Seed'),
  2: plainText('ステージ2：はじまりの音', 'Stage 2: First Spark'),
  3: rubyText(
    [{ text: 'ステージ3：メロディの' }, { text: '骨格', rt: 'こっかく' }],
    'Stage 3: Core Melody',
  ),
  4: plainText('ステージ4：へんしんフレーズ', 'Stage 4: Transform Phrase'),
  5: rubyText(
    [{ text: 'ステージ5：フィナーレ' }, { text: '本番', rt: 'ほんばん' }],
    'Stage 5: Grand Finale',
  ),
};

/** Pack-level metadata copy (Japanese-first with English toggle). */
export const PACK_COPY = {
  name: plainText('プリズム・ファンファーレ', 'Prism Fanfare'),
  description: rubyText(
    [
      { text: 'キラキラの' },
      MUSIC_RUBY.tebyoushi,
      { text: '＆' },
      MUSIC_RUBY.dokufu,
      { text: 'と、' },
      MUSIC_RUBY.jitsuon,
      MUSIC_RUBY.henroChouchou,
      { text: '（B♭）のトランペットで' },
      { text: '5段階', rt: 'ごだんかい' },
      { text: 'レベルアップするオリジナル' },
      { text: '教材', rt: 'きょうざい' },
      { text: 'パック。' },
    ],
    'An original 5-stage coursework pack pairing sparkling hand-clap & score-reading literacy with natural B♭ trumpet melodies (written C major, sounding Concert B♭).',
  ),
} as const;
