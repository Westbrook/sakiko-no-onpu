import type { InstrumentId, RubyText } from './types';

export const SUPPORTED_INSTRUMENTS: readonly InstrumentId[] = [
  'trumpet',
  'trombone',
  'harp',
  'voice',
] as const;

export interface InstrumentProfile {
  readonly id: InstrumentId;
  /** Semitones added to written MIDI to produce sounding concert MIDI (-2 for B♭ trumpet, 0 for concert-pitch harp/voice). */
  readonly transposeSemitones: number;
  /** Concert key corresponding to written C major ('Bb' for B♭ trumpet, 'C' for harp & voice). */
  readonly concertKey: 'Bb' | 'C';
  /** Whether the instrument uses 3-piston trumpet valve fingerings. */
  readonly supportsFingerings: boolean;
  /** Whether the instrument transposes from written pitch to a different concert pitch. */
  readonly isTransposing: boolean;
  readonly displayName: RubyText;
  readonly shortName: RubyText;
  readonly modePlayLabel: RubyText;
  readonly staffBadge: RubyText;
  readonly staffAriaDescription: RubyText;
  readonly playStartCta: RubyText;
  readonly tunerIdleHint: RubyText;
  readonly tunerFlatHint: RubyText;
  readonly tunerSharpHint: RubyText;
  readonly tunerStarLabel: RubyText;
  readonly fluencyLabel: RubyText;
  readonly gemLabel: RubyText;
  readonly practiceCta: RubyText;
  readonly clapDojoIntro: RubyText;
  readonly clapDojoTip: RubyText;
  readonly spotlightHornFreeTag: RubyText;
}

const INSTRUMENT_PROFILES: Readonly<Record<InstrumentId, InstrumentProfile>> = {
  trumpet: {
    id: 'trumpet',
    transposeSemitones: -2,
    concertKey: 'Bb',
    supportsFingerings: true,
    isTransposing: true,
    displayName: {
      ja: 'B♭トランペット',
      jaRuby: [{ text: 'B♭トランペット' }],
      en: 'B♭ Trumpet',
    },
    shortName: { ja: 'ラッパ', en: 'Trumpet' },
    modePlayLabel: { ja: 'ラッパ', en: 'Trumpet' },
    staffBadge: {
      ja: 'ト音記号 · 記譜C / 実音B♭',
      en: 'Treble · Written C / Concert B♭',
    },
    staffAriaDescription: {
      ja: 'ト音記号5線譜（記譜C・実音B♭）',
      en: '5-line treble staff (Written C / Concert B♭)',
    },
    playStartCta: { ja: 'スタート／ふく！', en: 'Start / Play!' },
    tunerIdleHint: {
      ja: 'まっすぐな息でスターをキャッチ！',
      en: 'Blow steady air to catch the star!',
    },
    tunerFlatHint: {
      ja: 'すこし低め → 息をまっすぐ速く',
      en: 'Slightly flat -> faster air',
    },
    tunerSharpHint: {
      ja: 'すこし高め → 口元をリラックス',
      en: 'Slightly sharp -> relax embouchure',
    },
    tunerStarLabel: { ja: 'まっすぐ息スター', en: 'Steady Air Star' },
    fluencyLabel: { ja: 'トランペット演奏力', en: 'Trumpet Pitch & Tone' },
    gemLabel: { ja: 'トランペットの宝石', en: 'Trumpet Gem' },
    practiceCta: { ja: 'ラッパ演奏へ', en: 'Practice Trumpet' },
    clapDojoIntro: {
      ja: 'トランペットなしで、手拍子・ホールド・楽譜読みの★3マスターをめざそう！',
      jaRuby: [
        { text: 'トランペットなしで、' },
        { text: '手拍子', rt: 'てびょうし' },
        { text: '・ホールド・' },
        { text: '楽譜', rt: 'がくふ' },
        { text: '読', rt: 'よ' },
        { text: 'みの★3マスターをめざそう！' },
      ],
      en: 'No instrument needed — master hand-clapping, holds, and score reading for 3 stars!',
    },
    clapDojoTip: {
      ja: '音を出せない夜もOK！手拍子で★3を集めると、トランペットもぐんぐん上達するよ！',
      jaRuby: [
        { text: '音', rt: 'おと' },
        { text: 'を' },
        { text: '出', rt: 'だ' },
        { text: 'せない' },
        { text: '夜', rt: 'よる' },
        { text: 'もOK！' },
        { text: '手拍子', rt: 'てびょうし' },
        { text: 'で★3を' },
        { text: '集', rt: 'あつ' },
        { text: 'めると、トランペットもぐんぐん' },
        { text: '上達', rt: 'じょうたつ' },
        { text: 'するよ！' },
      ],
      en: 'Quiet night practice? Earning 3 stars in Clap Dojo makes your trumpet sight-reading super fast!',
    },
    spotlightHornFreeTag: { ja: 'ラッパ', en: 'Horn' },
  },
  trombone: {
    id: 'trombone',
    transposeSemitones: -12,
    concertKey: 'C',
    supportsFingerings: false,
    isTransposing: false,
    displayName: {
      ja: 'トロンボーン',
      jaRuby: [{ text: 'トロンボーン' }],
      en: 'Trombone',
    },
    shortName: { ja: 'トロンボーン', en: 'Trombone' },
    modePlayLabel: { ja: 'トロンボーン', en: 'Trombone' },
    staffBadge: {
      ja: 'トロンボーン · 実音C（1オクターブ下）',
      en: 'Trombone · Concert C (8vb)',
    },
    staffAriaDescription: {
      ja: 'トロンボーン用譜面（実音C・1オクターブ下）',
      en: 'Trombone staff (Concert C, sounding one octave lower)',
    },
    playStartCta: { ja: 'スタート／ふく！', en: 'Start / Play!' },
    tunerIdleHint: {
      ja: 'ゆたかな息とスライドでスターをキャッチ！',
      en: 'Blow warm air and center your slide to catch the star!',
    },
    tunerFlatHint: {
      ja: 'すこし低め → スライドを少しだけ引いてみよう',
      en: 'Slightly flat -> pull the slide in a tiny bit',
    },
    tunerSharpHint: {
      ja: 'すこし高め → スライドを少しだけ伸ばしてみよう',
      en: 'Slightly sharp -> extend the slide a tiny bit',
    },
    tunerStarLabel: { ja: 'ゆたか息スター', en: 'Warm Brass Star' },
    fluencyLabel: { ja: 'トロンボーン演奏力', en: 'Trombone Pitch & Slide' },
    gemLabel: { ja: 'トロンボーンの宝石', en: 'Trombone Gem' },
    practiceCta: { ja: 'トロンボーン演奏へ', en: 'Practice Trombone' },
    clapDojoIntro: {
      ja: 'トロンボーンなしで、手拍子・ホールド・楽譜読みの★3マスターをめざそう！',
      jaRuby: [
        { text: 'トロンボーンなしで、' },
        { text: '手拍子', rt: 'てびょうし' },
        { text: '・ホールド・' },
        { text: '楽譜', rt: 'がくふ' },
        { text: '読', rt: 'よ' },
        { text: 'みの★3マスターをめざそう！' },
      ],
      en: 'No trombone needed — master hand-clapping, holds, and score reading for 3 stars!',
    },
    clapDojoTip: {
      ja: '音を出せない夜もOK！手拍子で★3を集めると、トロンボーンのスライドもバッチリ決まるよ！',
      jaRuby: [
        { text: '音', rt: 'おと' },
        { text: 'を' },
        { text: '出', rt: 'だ' },
        { text: 'せない' },
        { text: '夜', rt: 'よる' },
        { text: 'もOK！' },
        { text: '手拍子', rt: 'てびょうし' },
        { text: 'で★3を' },
        { text: '集', rt: 'あつ' },
        { text: 'めると、トロンボーンのスライドもバッチリ' },
        { text: '決', rt: 'き' },
        { text: 'まるよ！' },
      ],
      en: 'Quiet night practice? Earning 3 stars in Clap Dojo makes your trombone rhythm rock-solid!',
    },
    spotlightHornFreeTag: { ja: 'トロンボーン', en: 'Trombone' },
  },
  harp: {
    id: 'harp',
    transposeSemitones: 0,
    concertKey: 'C',
    supportsFingerings: false,
    isTransposing: false,
    displayName: {
      ja: 'ハープ',
      jaRuby: [{ text: 'ハープ' }],
      en: 'Harp',
    },
    shortName: { ja: 'ハープ', en: 'Harp' },
    modePlayLabel: { ja: 'ハープ', en: 'Harp' },
    staffBadge: {
      ja: 'ト音記号 · 実音C（ハープ）',
      en: 'Treble · Concert C (Harp)',
    },
    staffAriaDescription: {
      ja: 'ト音記号5線譜（ハープ・実音C）',
      en: '5-line treble staff (Harp · Concert C)',
    },
    playStartCta: { ja: 'スタート／ひく！', en: 'Start / Pluck!' },
    tunerIdleHint: {
      ja: 'きれいな音で弦をはじいてスターをキャッチ！',
      en: 'Pluck a clear string to catch the star!',
    },
    tunerFlatHint: {
      ja: 'すこし低め → 弦のチューニングやレバーを確認',
      en: 'Slightly flat -> check string tuning or lever',
    },
    tunerSharpHint: {
      ja: 'すこし高め → やさしくはじいて響かせよう',
      en: 'Slightly sharp -> pluck gently for clear resonance',
    },
    tunerStarLabel: { ja: 'きらめき響きスター', en: 'Resonance Star' },
    fluencyLabel: { ja: 'ハープ演奏力', en: 'Harp Pitch & Resonance' },
    gemLabel: { ja: 'ハープの宝石', en: 'Harp Gem' },
    practiceCta: { ja: 'ハープ演奏へ', en: 'Practice Harp' },
    clapDojoIntro: {
      ja: 'ハープなしで、手拍子・ホールド・楽譜読みの★3マスターをめざそう！',
      jaRuby: [
        { text: 'ハープなしで、' },
        { text: '手拍子', rt: 'てびょうし' },
        { text: '・ホールド・' },
        { text: '楽譜', rt: 'がくふ' },
        { text: '読', rt: 'よ' },
        { text: 'みの★3マスターをめざそう！' },
      ],
      en: 'No harp needed — master hand-clapping, holds, and score reading for 3 stars!',
    },
    clapDojoTip: {
      ja: '楽器がない時もOK！手拍子で★3を集めると、ハープの読譜もぐんぐん上達するよ！',
      jaRuby: [
        { text: '楽器', rt: 'がっき' },
        { text: 'がない' },
        { text: '時', rt: 'とき' },
        { text: 'もOK！' },
        { text: '手拍子', rt: 'てびょうし' },
        { text: 'で★3を' },
        { text: '集', rt: 'あつ' },
        { text: 'めると、ハープの' },
        { text: '読譜', rt: 'どくふ' },
        { text: 'もぐんぐん' },
        { text: '上達', rt: 'じょうたつ' },
        { text: 'するよ！' },
      ],
      en: 'Away from your harp? Earning 3 stars in Clap Dojo makes your harp sight-reading effortless!',
    },
    spotlightHornFreeTag: { ja: 'ハープ', en: 'Harp' },
  },
  voice: {
    id: 'voice',
    transposeSemitones: 0,
    concertKey: 'C',
    supportsFingerings: false,
    isTransposing: false,
    displayName: {
      ja: 'うた（ボーカル）',
      jaRuby: [{ text: 'うた（ボーカル）' }],
      en: 'Voice',
    },
    shortName: { ja: 'うた', en: 'Voice' },
    modePlayLabel: { ja: 'うた', en: 'Voice' },
    staffBadge: {
      ja: 'ト音記号 · 実音C（うた）',
      en: 'Treble · Concert C (Voice)',
    },
    staffAriaDescription: {
      ja: 'ト音記号5線譜（うた・実音C）',
      en: '5-line treble staff (Voice · Concert C)',
    },
    playStartCta: { ja: 'スタート／うたう！', en: 'Start / Sing!' },
    tunerIdleHint: {
      ja: 'のびやかな声でうたってスターをキャッチ！',
      en: 'Sing a clear, steady tone to catch the star!',
    },
    tunerFlatHint: {
      ja: 'すこし低め → 息をささえて明るくうたおう',
      en: 'Slightly flat -> support your breath and lift the vowel',
    },
    tunerSharpHint: {
      ja: 'すこし高め → 肩の力をぬいてやさしくうたおう',
      en: 'Slightly sharp -> relax your shoulders and ease into pitch',
    },
    tunerStarLabel: { ja: 'のびやか声スター', en: 'Steady Voice Star' },
    fluencyLabel: { ja: 'うた・音程表現力', en: 'Vocal Pitch & Tone' },
    gemLabel: { ja: 'うたの宝石', en: 'Voice Gem' },
    practiceCta: { ja: 'うた練習へ', en: 'Practice Voice' },
    clapDojoIntro: {
      ja: '声を出せない時も、手拍子・ホールド・楽譜読みの★3マスターをめざそう！',
      jaRuby: [
        { text: '声', rt: 'こえ' },
        { text: 'を' },
        { text: '出', rt: 'だ' },
        { text: 'せない' },
        { text: '時', rt: 'とき' },
        { text: 'も、' },
        { text: '手拍子', rt: 'てびょうし' },
        { text: '・ホールド・' },
        { text: '楽譜', rt: 'がくふ' },
        { text: '読', rt: 'よ' },
        { text: 'みの★3マスターをめざそう！' },
      ],
      en: 'Quiet practice? Master hand-clapping, holds, and sight-reading for 3 stars!',
    },
    clapDojoTip: {
      ja: '夜でもOK！手拍子でリズム感をきたえると、うたのメロディもバッチリ決まるよ！',
      jaRuby: [
        { text: '夜', rt: 'よる' },
        { text: 'でもOK！' },
        { text: '手拍子', rt: 'てびょうし' },
        { text: 'でリズム' },
        { text: '感', rt: 'かん' },
        { text: 'をきたえると、うたのメロディもバッチリ' },
        { text: '決', rt: 'き' },
        { text: 'まるよ！' },
      ],
      en: 'Practicing quietly? Earning 3 stars in Clap Dojo makes your singing rhythm rock-solid!',
    },
    spotlightHornFreeTag: { ja: 'うた', en: 'Voice' },
  },
};

export function isInstrumentId(value: unknown): value is InstrumentId {
  return value === 'trumpet' || value === 'trombone' || value === 'harp' || value === 'voice';
}

export function getInstrumentProfile(instrument: InstrumentId = 'trumpet'): InstrumentProfile {
  return INSTRUMENT_PROFILES[instrument] ?? INSTRUMENT_PROFILES.trumpet;
}

export interface StageModalityProfile {
  readonly stage: 1 | 2 | 3 | 4 | 5;
  readonly allowClap: boolean;
  readonly allowInstrument: boolean;
  readonly defaultModality: 'clap-read' | 'trumpet-mic';
  readonly badgeJa: string;
  readonly badgeEn: string;
}

const STAGE_MODALITY_PROFILES: Readonly<Record<1 | 2 | 3 | 4 | 5, StageModalityProfile>> = {
  1: {
    stage: 1,
    allowClap: true,
    allowInstrument: false,
    defaultModality: 'clap-read',
    badgeJa: 'リズム集中',
    badgeEn: 'Rhythm Focus',
  },
  2: {
    stage: 2,
    allowClap: false,
    allowInstrument: true,
    defaultModality: 'trumpet-mic',
    badgeJa: 'メロディ挑戦',
    badgeEn: 'Melody Focus',
  },
  3: {
    stage: 3,
    allowClap: true,
    allowInstrument: true,
    defaultModality: 'clap-read',
    badgeJa: 'リズム＋演奏',
    badgeEn: 'Clap + Play',
  },
  4: {
    stage: 4,
    allowClap: false,
    allowInstrument: true,
    defaultModality: 'trumpet-mic',
    badgeJa: 'フレーズ演奏',
    badgeEn: 'Phrase Focus',
  },
  5: {
    stage: 5,
    allowClap: false,
    allowInstrument: true,
    defaultModality: 'trumpet-mic',
    badgeJa: 'フィナーレ演奏',
    badgeEn: 'Grand Finale',
  },
};

export function getStageModalityProfile(stage: 1 | 2 | 3 | 4 | 5): StageModalityProfile {
  return STAGE_MODALITY_PROFILES[stage] ?? STAGE_MODALITY_PROFILES[1];
}
