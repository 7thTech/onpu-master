export type Difficulty = 'beginner' | 'intermediate' | 'advanced'
export const levels: Difficulty[] = ['beginner', 'intermediate', 'advanced']
export const levelLabels = { beginner: 'しょきゅう', intermediate: 'ちゅうきゅう', advanced: 'じょうきゅう' }
export const categoryLabels = {
  treble: 'トおんきごう', bass: 'ヘおんきごう', note: 'おんぷ', rest: 'きゅうふ', dynamic: 'きょうじゃく',
  accidental: 'へんかきごう', articulation: 'えんそうきごう', tempo: 'そくどきごう', repeat: 'はんぷくきごう',
  timeSignature: 'ひょうし', basic: 'がくふのきほん',
} as const
export type Category = keyof typeof categoryLabels
export const categories = Object.keys(categoryLabels) as Category[]
export type Clef = 'treble' | 'bass'
export type Accidental = '#' | 'b' | 'n' | '##' | 'bb'
export type Duration = 'w' | 'h' | 'q' | '8' | '16' | 'hd' | 'qd' | '8d'
export const TICKS = 480
export const ticks: Record<Duration, number> = { w: 1920, h: 960, q: 480, '8': 240, '16': 120, hd: 1440, qd: 720, '8d': 360 }
export const letters = ['C', 'D', 'E', 'F', 'G', 'A', 'B'] as const
export const japaneseNotes = ['ド', 'レ', 'ミ', 'ファ', 'ソ', 'ラ', 'シ'] as const
export type Letter = typeof letters[number]
export type Pitch = { letter: Letter; octave: number; accidental?: Accidental }
export type ScoreNote = { pitches?: Pitch[]; duration: Duration; mark?: string }
export type Bar = { notes: ScoreNote[]; start?: 'repeat'; end?: 'repeat' | 'double' | 'final'; label?: string }
export type Score = {
  kind: 'score'; clef?: Clef; bars: Bar[]; meter?: string; grand?: boolean;
  connections?: { from: number; to: number; type: 'tie' | 'slur' }[];
  brackets?: { bar: number; label: string }[]; path?: number[];
  focus?: { bar: number; anchor: 'start' | 'end' | 'label' | 'bracket' };
}
export type Notation = Score | { kind: 'symbol'; text: string; glyph?: string; hairpin?: 'up' | 'down' }
export type AudioNote = { midi: number; time: number; duration: number; gain?: number }
export type AudioExample = { notes: AudioNote[]; length?: number; bpm?: number; beats?: number; beatsPerBar?: number }
export type MusicCard = {
  id: string; category: Category; difficulty: Difficulty; name: string; nameKana: string;
  englishName?: string; meaning: string; meaningKana: string; description?: string; aliases?: string[];
  tags: string[]; notation: Notation; audioExample?: AudioExample; pitch?: Pitch; duration?: Duration;
}
export const pitch = (value: string): Pitch => {
  const [, letter, accidental, octave] = /^([A-G])(##|bb|#|b|n)?(\d+)$/.exec(value)!
  return { letter: letter as Letter, octave: Number(octave), accidental: accidental as Accidental | undefined }
}
export const midi = (p: Pitch) => (p.octave + 1) * 12 + [0, 2, 4, 5, 7, 9, 11][letters.indexOf(p.letter)] +
  (p.accidental ? { '#': 1, b: -1, n: 0, '##': 2, bb: -2 }[p.accidental] : 0)
export const frequency = (m: number) => 440 * 2 ** ((m - 69) / 12)
export const diatonic = (p: Pitch) => p.octave * 7 + letters.indexOf(p.letter)
export const pitchAt = (step: number): Pitch => ({ letter: letters[step % 7], octave: Math.floor(step / 7) })
export const staffIndex = (p: Pitch, clef: Clef) => diatonic(p) - diatonic(pitch(clef === 'treble' ? 'E4' : 'G2'))
export const ledgerLines = (p: Pitch, clef: Clef) => Math.max(0, Math.floor(-staffIndex(p, clef) / 2), Math.floor((staffIndex(p, clef) - 8) / 2))
export const englishPitch = (p: Pitch) => p.letter + (p.accidental === 'n' ? '♮' : p.accidental?.replaceAll('#', '♯').replaceAll('b', '♭') ?? '') + p.octave
export const jpPitch = (p: Pitch) => japaneseNotes[letters.indexOf(p.letter)] + (p.accidental ? { '#': '♯', b: '♭', n: '♮', '##': '𝄪', bb: '♭♭' }[p.accidental] : '')
export const oneNote = (p: Pitch, clef: Clef, duration: Duration = 'q'): Score => ({
  kind: 'score', clef, bars: [{ notes: [{ pitches: [p], duration }] }],
})
export const phrase = (pitches: Pitch[], interval = 0.55, length = 0.43): AudioExample => ({
  notes: pitches.map((p, i) => ({ midi: midi(p), time: i * interval, duration: length })),
})
export function pitchDescription(p: Pitch, clef: Clef, child: boolean) {
  const step = staffIndex(p, clef)
  const number = Math.floor(Math.min(Math.abs(step), Math.abs(step - 8)) / 2)
  if (step < 0 || step > 8) {
    const side = step < 0 ? '下' : '上'
    const sideKana = step < 0 ? 'した' : 'うえ'
    if (step % 2 === 0) return child ? `ごせんの${sideKana}、${number}ほんめの かせんの うえ。` : `五線の${side}、第${number}加線の上。`
    if (!number) return child ? `ごせんの すぐ${sideKana}。` : `五線のすぐ${side}。`
    return child ? `ごせんの${sideKana}、${number}ほんめの かせんより ひとつそと。` : `五線の${side}、第${number}加線のすぐ外側。`
  }
  return step % 2 === 0
    ? (child ? `したから ${step / 2 + 1}ほんめの せんの うえ。` : `下から第${step / 2 + 1}線の上。`)
    : (child ? `したから ${(step + 1) / 2}ばんめの すきま。` : `下から第${(step + 1) / 2}間。`)
}
export const withinLevel = (lower: Difficulty, target: Difficulty) => levels.indexOf(lower) <= levels.indexOf(target)
