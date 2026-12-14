import { computeRetrievability, isCardDue } from './fsrs';
import type {
  ContentPack,
  FsrsCardState,
  PracticeModality,
  PracticeScopeMode,
  SkillAtom,
  ThroughLineStage,
} from './types';

/**
 * Dual-pillar SkillAtom prerequisite graph.
 * Rhythm & Score-Reading Literacy (Pillar A) accounts for >50% of atoms
 * and gates new Trumpet Pitch stages (Pillar B).
 */
export const CORE_SKILL_ATOMS: readonly SkillAtom[] = [
  // === PILLAR A: Rhythm-Only Clapping & Pure Notation-Reading Literacy (19 atoms) ===
  {
    id: 'rhythm:quarter-pulse',
    pillar: 'rhythm-reading',
    category: 'rhythm-pulse',
    name: {
      ja: '四分音符のビート（タン）',
      jaRuby: [{ text: '四分音符', rt: 'しぶおんぷ' }, { text: 'のビート（タン）' }],
      en: 'Quarter-Note Pulse',
    },
    description: {
      ja: '一定のテンポで四分音符を手拍子できる',
      jaRuby: [
        { text: '一定', rt: 'いってい' },
        { text: 'のテンポで' },
        { text: '四分音符', rt: 'しぶおんぷ' },
        { text: 'を' },
        { text: '手拍子', rt: 'てびょうし' },
        { text: 'できる' },
      ],
      en: 'Clap a steady quarter-note pulse in time.',
    },
    prerequisites: [],
    stageTier: 1,
    modalities: ['clap-read', 'silent-valve', 'trumpet-mic'],
    targetRecallMs: 800,
  },
  {
    id: 'rhythm:half-whole-sustain',
    pillar: 'rhythm-reading',
    category: 'rhythm-pulse',
    name: {
      ja: '二分音符・全音符ののばし（ターー）',
      jaRuby: [
        { text: '二分音符', rt: 'にぶおんぷ' },
        { text: '・' },
        { text: '全音符', rt: 'ぜんおんぷ' },
        { text: 'ののばし（ターー）' },
      ],
      en: 'Half & Whole Note Sustain',
    },
    description: {
      ja: '2拍・4拍の長さを正確に数えてのばせる',
      jaRuby: [
        { text: '2' },
        { text: '拍', rt: 'はく' },
        { text: '・4' },
        { text: '拍', rt: 'はく' },
        { text: 'の' },
        { text: '長', rt: 'なが' },
        { text: 'さを' },
        { text: '正確', rt: 'せいかく' },
        { text: 'に' },
        { text: '数', rt: 'かぞ' },
        { text: 'えてのばせる' },
      ],
      en: 'Hold half and whole notes for their full 2-beat and 4-beat durations.',
    },
    prerequisites: ['rhythm:quarter-pulse'],
    stageTier: 1,
    modalities: ['clap-read', 'silent-valve', 'trumpet-mic'],
  },
  {
    id: 'rhythm:quarter-rest',
    pillar: 'rhythm-reading',
    category: 'rhythm-rest-tie',
    name: {
      ja: '四分休符（ウン）',
      jaRuby: [{ text: '四分休符', rt: 'しぶきゅうふ' }, { text: '（ウン）' }],
      en: 'Quarter Rest Silence',
    },
    description: {
      ja: '四分休符で手を止め、心の中で「ウン」と数えられる',
      jaRuby: [
        { text: '四分休符', rt: 'しぶきゅうふ' },
        { text: 'で' },
        { text: '手', rt: 'て' },
        { text: 'を' },
        { text: '止', rt: 'と' },
        { text: 'め、' },
        { text: '心', rt: 'こころ' },
        { text: 'の' },
        { text: '中', rt: 'なか' },
        { text: 'で「ウン」と' },
        { text: '数', rt: 'かぞ' },
        { text: 'えられる' },
      ],
      en: 'Observe complete silence on quarter rests without clapping.',
    },
    prerequisites: ['rhythm:quarter-pulse'],
    stageTier: 1,
    modalities: ['clap-read', 'silent-valve', 'trumpet-mic'],
  },
  {
    id: 'rhythm:beamed-eighths',
    pillar: 'rhythm-reading',
    category: 'rhythm-subdivision',
    name: {
      ja: '連桁の八分音符（タタ）',
      jaRuby: [
        { text: '連桁', rt: 'れんこう' },
        { text: 'の' },
        { text: '八分音符', rt: 'はちぶおんぷ' },
        { text: '（タタ）' },
      ],
      en: 'Beamed Eighth-Note Pairs',
    },
    description: {
      ja: '1拍を均等に2つに分けて「タタ」と手拍子できる',
      jaRuby: [
        { text: '1' },
        { text: '拍', rt: 'はく' },
        { text: 'を' },
        { text: '均等', rt: 'きんとう' },
        { text: 'に2つに' },
        { text: '分', rt: 'わ' },
        { text: 'けて「タタ」と' },
        { text: '手拍子', rt: 'てびょうし' },
        { text: 'できる' },
      ],
      en: 'Subdivide each beat evenly into paired eighth notes (1 &).',
    },
    prerequisites: ['rhythm:quarter-pulse'],
    stageTier: 1,
    modalities: ['clap-read', 'silent-valve', 'trumpet-mic'],
  },
  {
    id: 'rhythm:half-whole-rest',
    pillar: 'rhythm-reading',
    category: 'rhythm-rest-tie',
    name: {
      ja: '二分休符・全休符のカウント',
      jaRuby: [
        { text: '二分休符', rt: 'にぶきゅうふ' },
        { text: '・' },
        { text: '全休符', rt: 'ぜんきゅうふ' },
        { text: 'のカウント' },
      ],
      en: 'Half & Whole Rest Counting',
    },
    description: {
      ja: '長い休みでも拍を失わずに次の小節へ入れる',
      jaRuby: [
        { text: '長', rt: 'なが' },
        { text: 'い' },
        { text: '休', rt: 'やす' },
        { text: 'みでも' },
        { text: '拍', rt: 'はく' },
        { text: 'を' },
        { text: '失', rt: 'うしな' },
        { text: 'わずに' },
        { text: '次', rt: 'つぎ' },
        { text: 'の' },
        { text: '小節', rt: 'しょうせつ' },
        { text: 'へ' },
        { text: '入', rt: 'はい' },
        { text: 'れる' },
      ],
      en: 'Count steadily across 2-beat and full-measure rests.',
    },
    prerequisites: ['rhythm:quarter-rest'],
    stageTier: 2,
    modalities: ['clap-read', 'silent-valve', 'trumpet-mic'],
  },
  {
    id: 'rhythm:meter-4-4-vs-2-4',
    pillar: 'rhythm-reading',
    category: 'roadmap-reading',
    name: {
      ja: '4/4拍子と2/4拍子の小節読み',
      jaRuby: [
        { text: '4/4' },
        { text: '拍子', rt: 'びょうし' },
        { text: 'と2/4' },
        { text: '拍子', rt: 'びょうし' },
        { text: 'の' },
        { text: '小節読', rt: 'しょうせつよ' },
        { text: 'み' },
      ],
      en: '4/4 vs 2/4 Barline Reading',
    },
    description: {
      ja: '拍子記号を見て1小節の拍数を正しく数えられる',
      jaRuby: [
        { text: '拍子記号', rt: 'ひょうしきごう' },
        { text: 'を' },
        { text: '見', rt: 'み' },
        { text: 'て1' },
        { text: '小節', rt: 'しょうせつ' },
        { text: 'の' },
        { text: '拍数', rt: 'はくすう' },
        { text: 'を' },
        { text: '正', rt: 'ただ' },
        { text: 'しく' },
        { text: '数', rt: 'かぞ' },
        { text: 'えられる' },
      ],
      en: 'Read time signatures and track barlines in 4/4 and 2/4.',
    },
    prerequisites: ['rhythm:quarter-pulse', 'rhythm:quarter-rest'],
    stageTier: 2,
    modalities: ['clap-read', 'silent-valve'],
  },
  {
    id: 'rhythm:meter-3-4-waltz',
    pillar: 'rhythm-reading',
    category: 'roadmap-reading',
    name: {
      ja: '3/4拍子ワルツの揺れ（1・2・3）',
      jaRuby: [
        { text: '3/4' },
        { text: '拍子', rt: 'びょうし' },
        { text: 'ワルツの' },
        { text: '揺', rt: 'ゆ' },
        { text: 'れ（1・2・3）' },
      ],
      en: '3/4 Waltz Meter Pulse',
    },
    description: {
      ja: '3拍子の強・弱・弱のリズムと付点二分音符を感じられる',
      jaRuby: [
        { text: '3' },
        { text: '拍子', rt: 'びょうし' },
        { text: 'の' },
        { text: '強', rt: 'きょう' },
        { text: '・' },
        { text: '弱', rt: 'じゃく' },
        { text: '・' },
        { text: '弱', rt: 'じゃく' },
        { text: 'のリズムと' },
        { text: '付点二分音符', rt: 'ふてんにぶおんぷ' },
        { text: 'を' },
        { text: '感', rt: 'かん' },
        { text: 'じられる' },
      ],
      en: 'Feel the 3/4 waltz pulse and dotted-half sustain.',
    },
    prerequisites: ['rhythm:half-whole-sustain'],
    stageTier: 2,
    modalities: ['clap-read', 'silent-valve', 'trumpet-mic'],
  },
  {
    id: 'staff:treble-c4-g4',
    pillar: 'rhythm-reading',
    category: 'staff-reading',
    name: {
      ja: 'ト音記号のド〜ソ読み',
      jaRuby: [
        { text: 'ト' },
        { text: '音記号', rt: 'おんきごう' },
        { text: 'のド〜ソ' },
        { text: '読', rt: 'よ' },
        { text: 'み' },
      ],
      en: 'Treble Staff C4-G4 Reading',
    },
    description: {
      ja: '五線譜のド・レ・ミ・ファ・ソの位置をすぐに見分けられる',
      jaRuby: [
        { text: '五線譜', rt: 'ごせんふ' },
        { text: 'のド・レ・ミ・ファ・ソの' },
        { text: '位置', rt: 'いち' },
        { text: 'をすぐに' },
        { text: '見分', rt: 'みわ' },
        { text: 'けられる' },
      ],
      en: 'Recognize written C4 through G4 on the treble staff fluently.',
    },
    prerequisites: ['rhythm:quarter-pulse'],
    stageTier: 2,
    modalities: ['clap-read', 'silent-valve', 'trumpet-mic'],
    targetRecallMs: 900,
  },
  {
    id: 'rhythm:tie-across-beat',
    pillar: 'rhythm-reading',
    category: 'rhythm-rest-tie',
    name: {
      ja: 'タイのつなぎ（叩き直さない！）',
      jaRuby: [
        { text: 'タイのつなぎ（' },
        { text: '叩', rt: 'たた' },
        { text: 'き' },
        { text: '直', rt: 'なお' },
        { text: 'さない！）' },
      ],
      en: 'Ties Across Beats & Barlines',
    },
    description: {
      ja: 'タイで結ばれた2つ目の音を叩き直さず、1つの音として伸ばせる',
      jaRuby: [
        { text: 'タイで' },
        { text: '結', rt: 'むす' },
        { text: 'ばれた2つ' },
        { text: '目', rt: 'め' },
        { text: 'の' },
        { text: '音', rt: 'おと' },
        { text: 'を' },
        { text: '叩', rt: 'たた' },
        { text: 'き' },
        { text: '直', rt: 'なお' },
        { text: 'さず、1つの' },
        { text: '音', rt: 'おと' },
        { text: 'として' },
        { text: '伸', rt: 'の' },
        { text: 'ばせる' },
      ],
      en: 'Hold tied notes continuously without re-clapping or re-tonguing.',
    },
    prerequisites: ['rhythm:half-whole-sustain', 'rhythm:beamed-eighths'],
    stageTier: 3,
    modalities: ['clap-read', 'silent-valve', 'trumpet-mic'],
  },
  {
    id: 'rhythm:disappearing-metronome',
    pillar: 'rhythm-reading',
    category: 'rhythm-pulse',
    name: {
      ja: '消えるメトロノーム（体内テンポ）',
      jaRuby: [
        { text: '消', rt: 'き' },
        { text: 'えるメトロノーム（' },
        { text: '体内', rt: 'たいない' },
        { text: 'テンポ）' },
      ],
      en: 'Disappearing Metronome Internal Pulse',
    },
    description: {
      ja: 'クリックが消えた小節でも走らず・遅れずに拍を保てる',
      jaRuby: [
        { text: 'クリックが' },
        { text: '消', rt: 'き' },
        { text: 'えた' },
        { text: '小節', rt: 'しょうせつ' },
        { text: 'でも' },
        { text: '走', rt: 'はし' },
        { text: 'らず・' },
        { text: '遅', rt: 'おく' },
        { text: 'れずに' },
        { text: '拍', rt: 'はく' },
        { text: 'を' },
        { text: '保', rt: 'たも' },
        { text: 'てる' },
      ],
      en: 'Keep steady tempo across silent bars when the metronome mutes.',
    },
    prerequisites: ['rhythm:beamed-eighths', 'rhythm:half-whole-rest'],
    stageTier: 3,
    modalities: ['clap-read', 'silent-valve', 'trumpet-mic'],
  },
  {
    id: 'roadmap:repeat-barline',
    pillar: 'rhythm-reading',
    category: 'roadmap-reading',
    name: {
      ja: 'リピート記号（くり返し）',
      jaRuby: [
        { text: 'リピート' },
        { text: '記号', rt: 'きごう' },
        { text: '（くり' },
        { text: '返', rt: 'かえ' },
        { text: 'し）' },
      ],
      en: 'Repeat Barlines',
    },
    description: {
      ja: 'くり返し記号を見て迷わず最初の小節へ戻って続けられる',
      jaRuby: [
        { text: 'くり' },
        { text: '返', rt: 'かえ' },
        { text: 'し' },
        { text: '記号', rt: 'きごう' },
        { text: 'を' },
        { text: '見', rt: 'み' },
        { text: 'て' },
        { text: '迷', rt: 'まよ' },
        { text: 'わず' },
        { text: '最初', rt: 'さいしょ' },
        { text: 'の' },
        { text: '小節', rt: 'しょうせつ' },
        { text: 'へ' },
        { text: '戻', rt: 'もど' },
        { text: 'って' },
        { text: '続', rt: 'つづ' },
        { text: 'けられる' },
      ],
      en: 'Navigate repeat barlines seamlessly without breaking pulse.',
    },
    prerequisites: ['rhythm:meter-4-4-vs-2-4'],
    stageTier: 3,
    modalities: ['clap-read', 'silent-valve', 'trumpet-mic'],
  },
  {
    id: 'staff:treble-a4-c5',
    pillar: 'rhythm-reading',
    category: 'staff-reading',
    name: {
      ja: 'ト音記号のラ〜高いド読み',
      jaRuby: [
        { text: 'ト' },
        { text: '音記号', rt: 'おんきごう' },
        { text: 'のラ〜' },
        { text: '高', rt: 'たか' },
        { text: 'いド' },
        { text: '読', rt: 'よ' },
        { text: 'み' },
      ],
      en: 'Treble Staff A4-C5 Reading',
    },
    description: {
      ja: '五線譜の上半分（ラ・シ・高いド）をすばやく読める',
      jaRuby: [
        { text: '五線譜', rt: 'ごせんふ' },
        { text: 'の' },
        { text: '上半分', rt: 'うえはんぶん' },
        { text: '（ラ・シ・' },
        { text: '高', rt: 'たか' },
        { text: 'いド）をすばやく' },
        { text: '読', rt: 'よ' },
        { text: 'める' },
      ],
      en: 'Read written A4, B4, and C5 quickly on the upper treble staff.',
    },
    prerequisites: ['staff:treble-c4-g4'],
    stageTier: 3,
    modalities: ['clap-read', 'silent-valve', 'trumpet-mic'],
    targetRecallMs: 900,
  },
  {
    id: 'rhythm:dotted-quarter-eighth',
    pillar: 'rhythm-reading',
    category: 'rhythm-subdivision',
    name: {
      ja: '付点四分音符＋八分音符（ターン・タ）',
      jaRuby: [
        { text: '付点四分音符', rt: 'ふてんしぶおんぷ' },
        { text: '＋' },
        { text: '八分音符', rt: 'はちぶおんぷ' },
        { text: '（ターン・タ）' },
      ],
      en: 'Dotted-Quarter + Eighth Hook',
    },
    description: {
      ja: '1.5拍＋0.5拍の弾むリズムを三連符にせず正確に刻める',
      jaRuby: [
        { text: '1.5' },
        { text: '拍', rt: 'はく' },
        { text: '＋0.5' },
        { text: '拍', rt: 'はく' },
        { text: 'の' },
        { text: '弾', rt: 'はず' },
        { text: 'むリズムを' },
        { text: '三連符', rt: 'さんれんぷ' },
        { text: 'にせず' },
        { text: '正確', rt: 'せいかく' },
        { text: 'に' },
        { text: '刻', rt: 'きざ' },
        { text: 'める' },
      ],
      en: 'Perform dotted-quarter + eighth hooks accurately without compressing into triplets.',
    },
    prerequisites: ['rhythm:tie-across-beat'],
    stageTier: 4,
    modalities: ['clap-read', 'silent-valve', 'trumpet-mic'],
  },
  {
    id: 'rhythm:upbeat-eighth-rest',
    pillar: 'rhythm-reading',
    category: 'rhythm-rest-tie',
    name: {
      ja: '八分休符と裏拍（ウ・タ）',
      jaRuby: [
        { text: '八分休符', rt: 'はちぶきゅうふ' },
        { text: 'と' },
        { text: '裏拍', rt: 'うらはく' },
        { text: '（ウ・タ）' },
      ],
      en: 'Upbeat Eighth Rests & Syncopation',
    },
    description: {
      ja: '拍の表を休んで裏拍（＆）から軽やかに入れる',
      jaRuby: [
        { text: '拍', rt: 'はく' },
        { text: 'の' },
        { text: '表', rt: 'おもて' },
        { text: 'を' },
        { text: '休', rt: 'やす' },
        { text: 'んで' },
        { text: '裏拍', rt: 'うらはく' },
        { text: 'から' },
        { text: '軽', rt: 'かろ' },
        { text: 'やかに' },
        { text: '入', rt: 'はい' },
        { text: 'れる' },
      ],
      en: 'Rest cleanly on downbeats and enter lightly on the upbeat (&).',
    },
    prerequisites: ['rhythm:beamed-eighths', 'rhythm:quarter-rest'],
    stageTier: 4,
    modalities: ['clap-read', 'silent-valve', 'trumpet-mic'],
  },
  {
    id: 'rhythm:dynamic-clap-contrast',
    pillar: 'rhythm-reading',
    category: 'rhythm-dynamics',
    name: {
      ja: '強弱とアクセントの手拍子（p と f）',
      jaRuby: [
        { text: '強弱', rt: 'きょうじゃく' },
        { text: 'とアクセントの' },
        { text: '手拍子', rt: 'てびょうし' },
        { text: '（p と f）' },
      ],
      en: 'Dynamic Contrast & Accents (p vs f)',
    },
    description: {
      ja: 'p（やさしく）と f・アクセント（くっきり）を音量差で表現できる',
      jaRuby: [
        { text: 'p（やさしく）と f・アクセント（くっきり）を' },
        { text: '音量差', rt: 'おんりょうさ' },
        { text: 'で' },
        { text: '表現', rt: 'ひょうげん' },
        { text: 'できる' },
      ],
      en: 'Express soft (p) vs strong (f / accent) dynamic markings clearly.',
    },
    prerequisites: ['rhythm:beamed-eighths'],
    stageTier: 4,
    modalities: ['clap-read', 'trumpet-mic'],
  },
  {
    id: 'staff:ledger-a3-c4',
    pillar: 'rhythm-reading',
    category: 'staff-reading',
    name: {
      ja: '下加線の読み（低いラ・シ・ド）',
      jaRuby: [
        { text: '下加線', rt: 'したかせん' },
        { text: 'の' },
        { text: '読', rt: 'よ' },
        { text: 'み（' },
        { text: '低', rt: 'ひく' },
        { text: 'いラ・シ・ド）' },
      ],
      en: 'Lower Ledger Line Reading (A3-C4)',
    },
    description: {
      ja: '五線の下の加線（低いラ・シ・ド）を落ち着いて読める',
      jaRuby: [
        { text: '五線', rt: 'ごせん' },
        { text: 'の' },
        { text: '下', rt: 'した' },
        { text: 'の' },
        { text: '加線', rt: 'かせん' },
        { text: '（' },
        { text: '低', rt: 'ひく' },
        { text: 'いラ・シ・ド）を' },
        { text: '落', rt: 'お' },
        { text: 'ち' },
        { text: '着', rt: 'つ' },
        { text: 'いて' },
        { text: '読', rt: 'よ' },
        { text: 'める' },
      ],
      en: 'Read lower ledger-line pickups (A3, B3, C4) smoothly.',
    },
    prerequisites: ['staff:treble-c4-g4'],
    stageTier: 4,
    modalities: ['clap-read', 'silent-valve', 'trumpet-mic'],
  },
  {
    id: 'rhythm:triplet-fanfare',
    pillar: 'rhythm-reading',
    category: 'rhythm-subdivision',
    name: {
      ja: '三連符ファンファーレ（タタタ）',
      jaRuby: [{ text: '三連符', rt: 'さんれんぷ' }, { text: 'ファンファーレ（タタタ）' }],
      en: 'Triplet Fanfare Subdivision',
    },
    description: {
      ja: '1拍を均等に3つに分ける三連符を華やかに刻める',
      jaRuby: [
        { text: '1' },
        { text: '拍', rt: 'はく' },
        { text: 'を' },
        { text: '均等', rt: 'きんとう' },
        { text: 'に3つに' },
        { text: '分', rt: 'わ' },
        { text: 'ける' },
        { text: '三連符', rt: 'さんれんぷ' },
        { text: 'を' },
        { text: '華', rt: 'はな' },
        { text: 'やかに' },
        { text: '刻', rt: 'きざ' },
        { text: 'める' },
      ],
      en: 'Clap and tongue even 3:2 fanfare triplets cleanly.',
    },
    prerequisites: ['rhythm:dotted-quarter-eighth'],
    stageTier: 5,
    modalities: ['clap-read', 'silent-valve', 'trumpet-mic'],
  },
  {
    id: 'roadmap:volta-1-2',
    pillar: 'rhythm-reading',
    category: 'roadmap-reading',
    name: {
      ja: '1番カッコ・2番カッコの進行',
      jaRuby: [
        { text: '1' },
        { text: '番', rt: 'ばん' },
        { text: 'カッコ・2' },
        { text: '番', rt: 'ばん' },
        { text: 'カッコの' },
        { text: '進行', rt: 'しんこう' },
      ],
      en: '1st & 2nd Volta Endings',
    },
    description: {
      ja: '1回目は1番カッコ、2回目は2番カッコへ正しく飛べる',
      jaRuby: [
        { text: '1' },
        { text: '回目', rt: 'かいめ' },
        { text: 'は1' },
        { text: '番', rt: 'ばん' },
        { text: 'カッコ、2' },
        { text: '回目', rt: 'かいめ' },
        { text: 'は2' },
        { text: '番', rt: 'ばん' },
        { text: 'カッコへ' },
        { text: '正', rt: 'ただ' },
        { text: 'しく' },
        { text: '飛', rt: 'と' },
        { text: 'べる' },
      ],
      en: 'Follow 1st and 2nd ending brackets accurately across repeats.',
    },
    prerequisites: ['roadmap:repeat-barline'],
    stageTier: 5,
    modalities: ['clap-read', 'silent-valve', 'trumpet-mic'],
  },
  {
    id: 'roadmap:ds-al-coda',
    pillar: 'rhythm-reading',
    category: 'roadmap-reading',
    name: {
      ja: 'D.S. al Coda（ダル・セーニョとコーダ）',
      jaRuby: [{ text: 'D.S. al Coda（ダル・セーニョとコーダ）' }],
      en: 'D.S. al Coda Score Roadmap',
    },
    description: {
      ja: 'セーニョへ戻ってコーダへ飛ぶ本番の楽譜ロードマップを読める',
      jaRuby: [
        { text: 'セーニョへ' },
        { text: '戻', rt: 'もど' },
        { text: 'ってコーダへ' },
        { text: '飛', rt: 'と' },
        { text: 'ぶ' },
        { text: '本番', rt: 'ほんばん' },
        { text: 'の' },
        { text: '楽譜', rt: 'がくふ' },
        { text: 'ロードマップを' },
        { text: '読', rt: 'よ' },
        { text: 'める' },
      ],
      en: 'Navigate Segno returns and Coda jumps across a full concert score.',
    },
    prerequisites: ['roadmap:volta-1-2'],
    stageTier: 5,
    modalities: ['clap-read', 'silent-valve', 'trumpet-mic'],
  },

  // === PILLAR B: Trumpet Pitch, Valve Mechanics, Partials & Performance (16 atoms) ===
  {
    id: 'pitch:c4-open',
    pillar: 'trumpet-pitch',
    category: 'pitch-core',
    name: {
      ja: '記譜 ド（C4 / 開放 0）',
      jaRuby: [
        { text: '記譜', rt: 'きふ' },
        { text: ' ド（C4 / ' },
        { text: '開放', rt: 'かいほう' },
        { text: ' 0）' },
      ],
      en: 'Written C4 (Open 0 / Concert Bb3)',
    },
    description: {
      ja: '開放（0）でまっすぐ温かいド（実音 B♭3）を響かせる',
      jaRuby: [
        { text: '開放', rt: 'かいほう' },
        { text: '（0）でまっすぐ' },
        { text: '温', rt: 'あたた' },
        { text: 'かいド（' },
        { text: '実音', rt: 'じつおん' },
        { text: ' B♭3）を' },
        { text: '響', rt: 'ひび' },
        { text: 'かせる' },
      ],
      en: 'Center a warm, steady written C4 (Concert Bb3) on open valves.',
    },
    prerequisites: ['rhythm:quarter-pulse'],
    stageTier: 1,
    modalities: ['trumpet-mic', 'silent-valve'],
  },
  {
    id: 'pitch:g4-open',
    pillar: 'trumpet-pitch',
    category: 'pitch-core',
    name: {
      ja: '記譜 ソ（G4 / 開放 0）',
      jaRuby: [
        { text: '記譜', rt: 'きふ' },
        { text: ' ソ（G4 / ' },
        { text: '開放', rt: 'かいほう' },
        { text: ' 0）' },
      ],
      en: 'Written G4 (Open 0 / Concert F4)',
    },
    description: {
      ja: '息のスピードを少し上げて開放（0）のソをクリアに出す',
      jaRuby: [
        { text: '息', rt: 'いき' },
        { text: 'のスピードを' },
        { text: '少', rt: 'すこ' },
        { text: 'し' },
        { text: '上', rt: 'あ' },
        { text: 'げて' },
        { text: '開放', rt: 'かいほう' },
        { text: '（0）のソをクリアに' },
        { text: '出', rt: 'だ' },
        { text: 'す' },
      ],
      en: 'Play written G4 (Concert F4) cleanly on the second open partial.',
    },
    prerequisites: ['pitch:c4-open'],
    stageTier: 1,
    modalities: ['trumpet-mic', 'silent-valve'],
  },
  {
    id: 'pitch:d4-1-3',
    pillar: 'trumpet-pitch',
    category: 'valve-mechanics',
    name: {
      ja: '記譜 レ（D4 / 運指 1-3）',
      jaRuby: [
        { text: '記譜', rt: 'きふ' },
        { text: ' レ（D4 / ' },
        { text: '運指', rt: 'うんし' },
        { text: ' 1-3）' },
      ],
      en: 'Written D4 (Valves 1-3 / Concert C4)',
    },
    description: {
      ja: '1番と3番ピストンをしっかり押してレ（実音 C4）を鳴らす',
      jaRuby: [
        { text: '1' },
        { text: '番', rt: 'ばん' },
        { text: 'と3' },
        { text: '番', rt: 'ばん' },
        { text: 'ピストンをしっかり' },
        { text: '押', rt: 'お' },
        { text: 'してレ（' },
        { text: '実音', rt: 'じつおん' },
        { text: ' C4）を' },
        { text: '鳴', rt: 'な' },
        { text: 'らす' },
      ],
      en: 'Play written D4 (Concert C4) with clean 1-3 piston coordination.',
    },
    prerequisites: ['pitch:c4-open', 'staff:treble-c4-g4'],
    stageTier: 2,
    modalities: ['trumpet-mic', 'silent-valve'],
  },
  {
    id: 'intonation:d4-1-3-slide',
    pillar: 'trumpet-pitch',
    category: 'intonation',
    name: {
      ja: 'D4（1-3）のピッチ調整',
      jaRuby: [{ text: 'D4（1-3）のピッチ' }, { text: '調整', rt: 'ちょうせい' }],
      en: 'D4 (1-3) Intonation Centering',
    },
    description: {
      ja: '高くなりやすいD4（1-3）をゆったりした息と3番管で真ん中に合わせる',
      jaRuby: [
        { text: '高', rt: 'たか' },
        { text: 'くなりやすいD4（1-3）をゆったりした' },
        { text: '息', rt: 'いき' },
        { text: 'と3' },
        { text: '番管', rt: 'ばんかん' },
        { text: 'で' },
        { text: '真', rt: 'ま' },
        { text: 'ん' },
        { text: '中', rt: 'なか' },
        { text: 'に' },
        { text: '合', rt: 'あ' },
        { text: 'わせる' },
      ],
      en: 'Relax airstream and extend the 3rd slide to keep D4 (1-3) from running sharp.',
    },
    prerequisites: ['pitch:d4-1-3'],
    stageTier: 2,
    modalities: ['trumpet-mic'],
  },
  {
    id: 'pitch:e4-1-2',
    pillar: 'trumpet-pitch',
    category: 'valve-mechanics',
    name: {
      ja: '記譜 ミ（E4 / 運指 1-2）',
      jaRuby: [
        { text: '記譜', rt: 'きふ' },
        { text: ' ミ（E4 / ' },
        { text: '運指', rt: 'うんし' },
        { text: ' 1-2）' },
      ],
      en: 'Written E4 (Valves 1-2 / Concert D4)',
    },
    description: {
      ja: '1-2ピストンで五線譜の1番下の線「ミ」を安定して吹く',
      jaRuby: [
        { text: '1-2ピストンで' },
        { text: '五線譜', rt: 'ごせんふ' },
        { text: 'の1' },
        { text: '番下', rt: 'ばんした' },
        { text: 'の' },
        { text: '線', rt: 'せん' },
        { text: '「ミ」を' },
        { text: '安定', rt: 'あんてい' },
        { text: 'して' },
        { text: '吹', rt: 'ふ' },
        { text: 'く' },
      ],
      en: 'Play written E4 (Concert D4) steadily using valves 1-2.',
    },
    prerequisites: ['pitch:d4-1-3'],
    stageTier: 2,
    modalities: ['trumpet-mic', 'silent-valve'],
  },
  {
    id: 'pitch:f4-1',
    pillar: 'trumpet-pitch',
    category: 'valve-mechanics',
    name: {
      ja: '記譜 ファ（F4 / 運指 1）',
      jaRuby: [
        { text: '記譜', rt: 'きふ' },
        { text: ' ファ（F4 / ' },
        { text: '運指', rt: 'うんし' },
        { text: ' 1）' },
      ],
      en: 'Written F4 (Valve 1 / Concert Eb4)',
    },
    description: {
      ja: '1番ピストンで温かいファ（実音 E♭4）を吹く',
      jaRuby: [
        { text: '1' },
        { text: '番', rt: 'ばん' },
        { text: 'ピストンで' },
        { text: '温', rt: 'あたた' },
        { text: 'かいファ（' },
        { text: '実音', rt: 'じつおん' },
        { text: ' E♭4）を' },
        { text: '吹', rt: 'ふ' },
        { text: 'く' },
      ],
      en: 'Center written F4 (Concert Eb4) cleanly on valve 1.',
    },
    prerequisites: ['pitch:e4-1-2'],
    stageTier: 2,
    modalities: ['trumpet-mic', 'silent-valve'],
  },
  {
    id: 'partial:open-c4-g4',
    pillar: 'trumpet-pitch',
    category: 'harmonic-partial',
    name: {
      ja: '開放倍音シフト（ド ↔ ソ）',
      jaRuby: [{ text: '開放倍音', rt: 'かいほうばいおん' }, { text: 'シフト（ド ↔ ソ）' }],
      en: 'Open Partial Shift (C4 <-> G4)',
    },
    description: {
      ja: '指を変えずに息の速さだけでドとソを正確に切り替えられる',
      jaRuby: [
        { text: '指', rt: 'ゆび' },
        { text: 'を' },
        { text: '変', rt: 'か' },
        { text: 'えずに' },
        { text: '息', rt: 'いき' },
        { text: 'の' },
        { text: '速', rt: 'はや' },
        { text: 'さだけでドとソを' },
        { text: '正確', rt: 'せいかく' },
        { text: 'に' },
        { text: '切', rt: 'き' },
        { text: 'り' },
        { text: '替', rt: 'か' },
        { text: 'えられる' },
      ],
      en: 'Shift cleanly between open C4 and G4 partials with airstream control.',
    },
    prerequisites: ['pitch:g4-open', 'rhythm:meter-4-4-vs-2-4'],
    stageTier: 2,
    modalities: ['trumpet-mic'],
  },
  {
    id: 'pitch:a4-1-2',
    pillar: 'trumpet-pitch',
    category: 'valve-mechanics',
    name: {
      ja: '記譜 ラ（A4 / 運指 1-2）',
      jaRuby: [
        { text: '記譜', rt: 'きふ' },
        { text: ' ラ（A4 / ' },
        { text: '運指', rt: 'うんし' },
        { text: ' 1-2）' },
      ],
      en: 'Written A4 (Valves 1-2 / Concert G4)',
    },
    description: {
      ja: '1-2ピストンの上の倍音で明るいラ（実音 G4）を鳴らす',
      jaRuby: [
        { text: '1-2ピストンの' },
        { text: '上', rt: 'うえ' },
        { text: 'の' },
        { text: '倍音', rt: 'ばいおん' },
        { text: 'で' },
        { text: '明', rt: 'あか' },
        { text: 'るいラ（' },
        { text: '実音', rt: 'じつおん' },
        { text: ' G4）を' },
        { text: '鳴', rt: 'な' },
        { text: 'らす' },
      ],
      en: 'Play written A4 (Concert G4) on the upper 1-2 partial.',
    },
    prerequisites: ['pitch:g4-open', 'staff:treble-a4-c5'],
    stageTier: 3,
    modalities: ['trumpet-mic', 'silent-valve'],
  },
  {
    id: 'pitch:b4-2',
    pillar: 'trumpet-pitch',
    category: 'valve-mechanics',
    name: {
      ja: '記譜 シ（B4 / 運指 2）',
      jaRuby: [
        { text: '記譜', rt: 'きふ' },
        { text: ' シ（B4 / ' },
        { text: '運指', rt: 'うんし' },
        { text: ' 2）' },
      ],
      en: 'Written B4 (Valve 2 / Concert A4)',
    },
    description: {
      ja: '2番ピストンでチューニングの基準になるシ（実音 A4 = 442Hz）を吹く',
      jaRuby: [
        { text: '2' },
        { text: '番', rt: 'ばん' },
        { text: 'ピストンでチューニングの' },
        { text: '基準', rt: 'きじゅん' },
        { text: 'になるシ（' },
        { text: '実音', rt: 'じつおん' },
        { text: ' A4 = 442Hz）を' },
        { text: '吹', rt: 'ふ' },
        { text: 'く' },
      ],
      en: 'Play written B4 (Concert A4 tuning pitch) on valve 2.',
    },
    prerequisites: ['pitch:a4-1-2'],
    stageTier: 3,
    modalities: ['trumpet-mic', 'silent-valve'],
  },
  {
    id: 'pitch:c5-open',
    pillar: 'trumpet-pitch',
    category: 'pitch-core',
    name: {
      ja: '記譜 高いド（C5 / 開放 0）',
      jaRuby: [
        { text: '記譜', rt: 'きふ' },
        { text: ' ' },
        { text: '高', rt: 'たか' },
        { text: 'いド（C5 / ' },
        { text: '開放', rt: 'かいほう' },
        { text: ' 0）' },
      ],
      en: 'Written C5 (Open 0 / Concert Bb4)',
    },
    description: {
      ja: '1オクターブのB♭音階を完成させる輝く高いドを吹く',
      jaRuby: [
        { text: '1オクターブのB♭' },
        { text: '音階', rt: 'おんかい' },
        { text: 'を' },
        { text: '完成', rt: 'かんせい' },
        { text: 'させる' },
        { text: '輝', rt: 'かがや' },
        { text: 'く' },
        { text: '高', rt: 'たか' },
        { text: 'いドを' },
        { text: '吹', rt: 'ふ' },
        { text: 'く' },
      ],
      en: 'Complete the 1-octave Concert Bb scale with a resonant written C5.',
    },
    prerequisites: ['pitch:b4-2', 'partial:open-c4-g4', 'rhythm:tie-across-beat'],
    stageTier: 3,
    modalities: ['trumpet-mic', 'silent-valve'],
  },
  {
    id: 'partial:c4-g4-c5',
    pillar: 'trumpet-pitch',
    category: 'harmonic-partial',
    name: {
      ja: '開放ファンファーレ倍音（C4-G4-C5）',
      jaRuby: [
        { text: '開放', rt: 'かいほう' },
        { text: 'ファンファーレ' },
        { text: '倍音', rt: 'ばいおん' },
        { text: '（C4-G4-C5）' },
      ],
      en: 'Open Fanfare Partials (C4-G4-C5)',
    },
    description: {
      ja: 'すべて開放（0）のままド・ソ・高いドを美しく跳躍する',
      jaRuby: [
        { text: 'すべて' },
        { text: '開放', rt: 'かいほう' },
        { text: '（0）のままド・ソ・' },
        { text: '高', rt: 'たか' },
        { text: 'いドを' },
        { text: '美', rt: 'うつく' },
        { text: 'しく' },
        { text: '跳躍', rt: 'ちょうやく' },
        { text: 'する' },
      ],
      en: 'Leap across the open harmonic series (C4, G4, C5) accurately.',
    },
    prerequisites: ['pitch:c5-open'],
    stageTier: 3,
    modalities: ['trumpet-mic'],
  },
  {
    id: 'partial:e4-a4',
    pillar: 'trumpet-pitch',
    category: 'harmonic-partial',
    name: {
      ja: '1-2倍音コントロール（E4 ↔ A4）',
      jaRuby: [
        { text: '1-2' },
        { text: '倍音', rt: 'ばいおん' },
        { text: 'コントロール（E4 ↔ A4）' },
      ],
      en: '1-2 Valve Partial Control (E4 <-> A4)',
    },
    description: {
      ja: '同じ1-2運指のミとラを狙った高さで正確に当てる',
      jaRuby: [
        { text: '同', rt: 'おな' },
        { text: 'じ1-2' },
        { text: '運指', rt: 'うんし' },
        { text: 'のミとラを' },
        { text: '狙', rt: 'ねら' },
        { text: 'った' },
        { text: '高', rt: 'たか' },
        { text: 'さで' },
        { text: '正確', rt: 'せいかく' },
        { text: 'に' },
        { text: '当', rt: 'あ' },
        { text: 'てる' },
      ],
      en: 'Distinguish E4 and A4 partials cleanly on the shared 1-2 fingering.',
    },
    prerequisites: ['pitch:e4-1-2', 'pitch:a4-1-2'],
    stageTier: 3,
    modalities: ['trumpet-mic'],
  },
  {
    id: 'pitch:low-a3-b3',
    pillar: 'trumpet-pitch',
    category: 'pitch-core',
    name: {
      ja: '低いラ・シのピックアップ（A3・B3）',
      jaRuby: [{ text: '低', rt: 'ひく' }, { text: 'いラ・シのピックアップ（A3・B3）' }],
      en: 'Warm Lower Pickups (A3 & B3)',
    },
    description: {
      ja: '低いラ（1-2）・シ（2）から温かい息でフレーズを始める',
      jaRuby: [
        { text: '低', rt: 'ひく' },
        { text: 'いラ（1-2）・シ（2）から' },
        { text: '温', rt: 'あたた' },
        { text: 'かい' },
        { text: '息', rt: 'いき' },
        { text: 'でフレーズを' },
        { text: '始', rt: 'はじ' },
        { text: 'める' },
      ],
      en: 'Launch phrases warmly from lower-neighbor A3 (1-2) and B3 (2).',
    },
    prerequisites: ['pitch:c4-open', 'staff:ledger-a3-c4'],
    stageTier: 4,
    modalities: ['trumpet-mic', 'silent-valve'],
  },
  {
    id: 'pitch:d5-1',
    pillar: 'trumpet-pitch',
    category: 'pitch-core',
    name: {
      ja: '記譜 高いレ（D5 / 運指 1）',
      jaRuby: [
        { text: '記譜', rt: 'きふ' },
        { text: ' ' },
        { text: '高', rt: 'たか' },
        { text: 'いレ（D5 / ' },
        { text: '運指', rt: 'うんし' },
        { text: ' 1）' },
      ],
      en: 'Written D5 (Valve 1 / Concert C5)',
    },
    description: {
      ja: '押しつけずに速い息で1番ピストンの高いレを輝かせる',
      jaRuby: [
        { text: '押', rt: 'お' },
        { text: 'しつけずに' },
        { text: '速', rt: 'はや' },
        { text: 'い' },
        { text: '息', rt: 'いき' },
        { text: 'で1' },
        { text: '番', rt: 'ばん' },
        { text: 'ピストンの' },
        { text: '高', rt: 'たか' },
        { text: 'いレを' },
        { text: '輝', rt: 'かがや' },
        { text: 'かせる' },
      ],
      en: 'Reach written D5 (Concert C5) on valve 1 with effortless air speed.',
    },
    prerequisites: ['pitch:c5-open', 'rhythm:dotted-quarter-eighth'],
    stageTier: 4,
    modalities: ['trumpet-mic', 'silent-valve'],
  },
  {
    id: 'articulation:staccato-tenuto',
    pillar: 'trumpet-pitch',
    category: 'articulation',
    name: {
      ja: 'スタッカートとテヌートの吹き分け',
      jaRuby: [
        { text: 'スタッカートとテヌートの' },
        { text: '吹', rt: 'ふ' },
        { text: 'き' },
        { text: '分', rt: 'わ' },
        { text: 'け' },
      ],
      en: 'Staccato vs Tenuto Articulation',
    },
    description: {
      ja: '軽やかなスタッカートと豊かなテヌートを息と舌で表現する',
      jaRuby: [
        { text: '軽', rt: 'かろ' },
        { text: 'やかなスタッカートと' },
        { text: '豊', rt: 'ゆた' },
        { text: 'かなテヌートを' },
        { text: '息', rt: 'いき' },
        { text: 'と' },
        { text: '舌', rt: 'した' },
        { text: 'で' },
        { text: '表現', rt: 'ひょうげん' },
        { text: 'する' },
      ],
      en: 'Contrast buoyant staccato articulation with full-value tenuto.',
    },
    prerequisites: ['rhythm:dynamic-clap-contrast', 'pitch:c5-open'],
    stageTier: 4,
    modalities: ['trumpet-mic'],
  },
  {
    id: 'pitch:e5-open-climax',
    pillar: 'trumpet-pitch',
    category: 'pitch-core',
    name: {
      ja: 'クライマックスの高いミ（E5 / 開放 0）',
      jaRuby: [
        { text: 'クライマックスの' },
        { text: '高', rt: 'たか' },
        { text: 'いミ（E5 / ' },
        { text: '開放', rt: 'かいほう' },
        { text: ' 0）' },
      ],
      en: 'Climax Fanfare E5 (Open 0 / Concert D5)',
    },
    description: {
      ja: 'フィナーレの頂点で高いミ（開放 0）を無理なく響かせ、休符で休める',
      jaRuby: [
        { text: 'フィナーレの' },
        { text: '頂点', rt: 'ちょうてん' },
        { text: 'で' },
        { text: '高', rt: 'たか' },
        { text: 'いミ（' },
        { text: '開放', rt: 'かいほう' },
        { text: ' 0）を' },
        { text: '無理', rt: 'むり' },
        { text: 'なく' },
        { text: '響', rt: 'ひび' },
        { text: 'かせ、' },
        { text: '休符', rt: 'きゅうふ' },
        { text: 'で' },
        { text: '休', rt: 'やす' },
        { text: 'める' },
      ],
      en: 'Deliver short heroic E5 climax peaks followed by embouchure recovery rests.',
    },
    prerequisites: ['pitch:d5-1', 'roadmap:volta-1-2'],
    stageTier: 5,
    modalities: ['trumpet-mic', 'silent-valve'],
  },
];

export class SkillDag {
  private readonly atomMap: ReadonlyMap<string, SkillAtom>;

  constructor(atoms: readonly SkillAtom[] = CORE_SKILL_ATOMS) {
    const map = new Map<string, SkillAtom>();
    for (const atom of atoms) {
      if (map.has(atom.id)) {
        throw new Error(`Duplicate SkillAtom id: ${atom.id}`);
      }
      map.set(atom.id, atom);
    }
    this.atomMap = map;
    this.assertAcyclicAndValid();
  }

  private assertAcyclicAndValid(): void {
    const visiting = new Set<string>();
    const visited = new Set<string>();

    const visit = (id: string): void => {
      if (visited.has(id)) return;
      if (visiting.has(id)) {
        throw new Error(`Cycle detected in SkillDag at atom "${id}"`);
      }
      const atom = this.atomMap.get(id);
      if (!atom) {
        throw new Error(`Missing prerequisite SkillAtom "${id}"`);
      }
      visiting.add(id);
      for (const prereq of atom.prerequisites) {
        if (!this.atomMap.has(prereq)) {
          throw new Error(`SkillAtom "${id}" references unknown prerequisite "${prereq}"`);
        }
        visit(prereq);
      }
      visiting.delete(id);
      visited.add(id);
    };

    for (const id of this.atomMap.keys()) {
      visit(id);
    }
  }

  getAtom(id: string): SkillAtom | undefined {
    return this.atomMap.get(id);
  }

  hasAtom(id: string): boolean {
    return this.atomMap.has(id);
  }

  getAllAtoms(): readonly SkillAtom[] {
    return Array.from(this.atomMap.values());
  }

  /** Collect an atom and all of its transitive prerequisites. */
  getAncestorClosure(seedAtomIds: readonly string[]): ReadonlySet<string> {
    const closure = new Set<string>();
    const stack = [...seedAtomIds];
    while (stack.length > 0) {
      const current = stack.pop();
      if (!current || closure.has(current)) continue;
      const atom = this.atomMap.get(current);
      if (!atom) continue;
      closure.add(current);
      for (const prereq of atom.prerequisites) {
        if (!closure.has(prereq)) stack.push(prereq);
      }
    }
    return closure;
  }

  /**
   * Determine whether an atom is unlocked given mastered atom IDs.
   * An atom is unlocked when all of its prerequisites are mastered.
   */
  isUnlocked(atomId: string, masteredIds: ReadonlySet<string>): boolean {
    const atom = this.atomMap.get(atomId);
    if (!atom) return false;
    return atom.prerequisites.every((prereq) => masteredIds.has(prereq));
  }

  /** Compute mastered atom IDs from FSRS cards (stability >= 2 days and reps >= 1). */
  getMasteredAtomIds(cards: ReadonlyMap<string, FsrsCardState>): ReadonlySet<string> {
    const mastered = new Set<string>();
    for (const [id, card] of cards.entries()) {
      if (card.reps >= 1 && card.stability >= 2) {
        mastered.add(id);
      }
    }
    return mastered;
  }
}

export interface PracticeQueueOptions {
  readonly scopeMode: PracticeScopeMode;
  readonly modality: PracticeModality;
  readonly nowIso: string;
  readonly throughLineId?: string | null;
  readonly pack?: ContentPack;
  readonly maxStage?: ThroughLineStage;
  readonly limit?: number;
}

export interface ScheduledAtomItem {
  readonly atom: SkillAtom;
  readonly card: FsrsCardState | null;
  readonly isDue: boolean;
  readonly priorityScore: number;
}

/**
 * Filter and prioritize due + frontier SkillAtoms according to the active scope mode:
 * - `'through-line'` (1曲集中): scopes exclusively to the chosen song's atoms + prerequisites.
 * - `'rhythm-only'` (手拍子だけ): scopes exclusively to Pillar A (`rhythm-reading`) atoms.
 * - `'all-unlocked'` (ぜんぶミックス): all unlocked atoms across both pillars.
 *
 * Guarantees Pillar A (`rhythm-reading`) accounts for at least 50% of scheduled items
 * whenever both pillars are eligible.
 */
export function buildPracticeQueue(
  dag: SkillDag,
  cards: ReadonlyMap<string, FsrsCardState>,
  options: PracticeQueueOptions,
): readonly ScheduledAtomItem[] {
  const { scopeMode, modality, nowIso, throughLineId, pack, maxStage = 5, limit = 10 } = options;

  let allowedIds: ReadonlySet<string> | null = null;
  if (scopeMode === 'through-line' && throughLineId && pack) {
    const song = pack.throughLines.find((s) => s.id === throughLineId);
    if (song) {
      const songAtomIds: string[] = [];
      for (const stage of song.stages) {
        if (stage.stage <= maxStage) {
          songAtomIds.push(
            ...stage.targetAtoms,
            ...stage.rhythmExercise.skillAtomIds,
            ...stage.trumpetExercise.skillAtomIds,
          );
        }
      }
      allowedIds = dag.getAncestorClosure(songAtomIds);
    }
  }

  const mastered = dag.getMasteredAtomIds(cards);
  const candidates: ScheduledAtomItem[] = [];

  for (const atom of dag.getAllAtoms()) {
    if (atom.stageTier > maxStage) continue;
    if (scopeMode === 'rhythm-only' && atom.pillar !== 'rhythm-reading') continue;
    if (modality === 'clap-read' && atom.pillar !== 'rhythm-reading') continue;
    if (!atom.modalities.includes(modality)) continue;
    if (allowedIds !== null && !allowedIds.has(atom.id)) continue;

    const card = cards.get(atom.id) ?? null;
    const unlocked = card !== null || dag.isUnlocked(atom.id, mastered);
    if (!unlocked) continue;

    const due = card === null ? true : isCardDue(card, nowIso);
    const elapsedDays = card?.lastReviewAt
      ? Math.max(0, (Date.parse(nowIso) - Date.parse(card.lastReviewAt)) / 86_400_000)
      : 0;
    const retrievability =
      card && card.stability > 0 ? computeRetrievability(elapsedDays, card.stability) : 0.85;

    // Higher score = more urgent: due reviews with low retrievability first, then new frontier atoms.
    let priorityScore = due ? 100 + (1 - retrievability) * 100 : (1 - retrievability) * 50;
    if (card === null) priorityScore += 20;
    if (atom.pillar === 'rhythm-reading') priorityScore += 5;

    candidates.push({
      atom,
      card,
      isDue: due,
      priorityScore,
    });
  }

  candidates.sort((a, b) => {
    if (b.priorityScore !== a.priorityScore) return b.priorityScore - a.priorityScore;
    if (a.atom.stageTier !== b.atom.stageTier) return a.atom.stageTier - b.atom.stageTier;
    return a.atom.id.localeCompare(b.atom.id);
  });

  if (scopeMode === 'rhythm-only' || modality === 'clap-read') {
    return candidates.slice(0, limit);
  }

  // Enforce >=50% rhythm-reading literacy balance when both pillars are present.
  const rhythmPool = candidates.filter((item) => item.atom.pillar === 'rhythm-reading');
  const trumpetPool = candidates.filter((item) => item.atom.pillar === 'trumpet-pitch');

  const minRhythmQuota = Math.ceil(limit / 2);
  const selected: ScheduledAtomItem[] = [];
  let rIdx = 0;
  let tIdx = 0;

  // Interleave rhythm and trumpet, starting with rhythm so rhythm >= 50% for any limit >= 1.
  while (selected.length < limit && (rIdx < rhythmPool.length || tIdx < trumpetPool.length)) {
    const rhythmCount = selected.filter((s) => s.atom.pillar === 'rhythm-reading').length;
    const remainingSlots = limit - selected.length;
    const neededRhythm = Math.max(0, minRhythmQuota - rhythmCount);

    if (
      rIdx < rhythmPool.length &&
      (neededRhythm >= remainingSlots || tIdx >= trumpetPool.length)
    ) {
      selected.push(rhythmPool[rIdx++]);
    } else if (rIdx < rhythmPool.length && tIdx < trumpetPool.length) {
      if (
        selected.length % 2 === 0 ||
        rhythmPool[rIdx].priorityScore >= trumpetPool[tIdx].priorityScore
      ) {
        selected.push(rhythmPool[rIdx++]);
      } else {
        selected.push(trumpetPool[tIdx++]);
      }
    } else if (tIdx < trumpetPool.length) {
      selected.push(trumpetPool[tIdx++]);
    }
  }

  return selected;
}

/** Create a SkillDag combining core atoms with any custom atoms defined in a ContentPack. */
export function createSkillDagForPack(pack?: ContentPack): SkillDag {
  if (!pack?.customAtoms || pack.customAtoms.length === 0) {
    return new SkillDag(CORE_SKILL_ATOMS);
  }
  return new SkillDag([...CORE_SKILL_ATOMS, ...pack.customAtoms]);
}
