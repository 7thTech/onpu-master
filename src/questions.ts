import { cardById, cards, meaningOf, titleOf } from './cards'
import { groupProgress, reviewPriority, type CardProgress, type Mode } from './database'
import {
  categories, englishPitch, japaneseNotes, jpPitch, letters, midi, oneNote, phrase,
  pitch, pitchAt, pitchDescription, ticks, withinLevel, type Accidental, type AudioExample, type Category, type Clef,
  type Difficulty, type MusicCard, type Notation, type Pitch,
} from './music'
import type { Preferences } from './state'

export type AnswerValue = string | number
export type Choice = { value: AnswerValue; label: string; notation?: Notation }
export type Question = {
  id: string; mode: Mode; category: Category; sourceCardIds: string[]; prompt: string; notation?: Notation; choices?: Choice[];
  correctAnswer: AnswerValue; correctLabel: string; explanation: string; audio?: AudioExample; example?: AudioExample;
  card?: MusicCard; pitches?: Pitch[]; keyboard?: { low: number; high: number };
}
export type Options = {
  difficulty: Difficulty; count: number; categories: Category[]; clef: Clef | 'both'; range: 'level' | 'full' | 'low' | 'high';
  ledger: boolean; accidentals: boolean; octave: boolean; choiceCount: 3 | 4; direction: boolean;
  reverse: boolean; ordered: boolean; keyLabels: boolean; middleC: boolean; reference: boolean; earSize: 3 | 5 | 7;
  timed: boolean; audioInTest: boolean; symbolQuestions?: boolean;
}
export const optionDefaults = (difficulty: Difficulty, count: number, child: boolean): Options => ({
  difficulty, count, categories: [...categories], clef: 'both', range: 'level', ledger: true, accidentals: false,
  octave: false, choiceCount: child ? 3 : 4, direction: false, reverse: false, ordered: false, keyLabels: true, middleC: true,
  reference: true, earSize: 3, timed: false, audioInTest: true,
})
export const categoryForMode = (mode: Mode, symbolQuestions = true): Category[] => {
  if (!symbolQuestions && (mode === 'test' || mode === 'review')) return ['treble','bass','note','rest']
  if (mode === 'reading' || mode === 'keyboard' || mode === 'ear' || mode === 'higher') return ['treble','bass']
  if (mode === 'steps') return ['basic']
  if (mode === 'length') return ['note','rest']
  if (mode === 'names' || mode === 'meanings') return symbolQuestions ? categories.filter(c => c !== 'treble' && c !== 'bass') : []
  return categories
}
export function questionPrompt(mode: Mode, options: Options, child: boolean, language: Preferences['language']) {
  const noteNames = language === 'en' ? 'C・D・E' : 'ド・レ・ミ'
  switch (mode) {
    case 'reading':
      if (options.octave) return child ? 'おんめいと オクターブを えらぼう' : '音名とオクターブを選ぼう'
      return child ? `おとの なまえ（${noteNames}）を えらぼう` : `音名（${noteNames}）を選ぼう`
    case 'ear': return child ? 'きこえた おとの なまえを えらぼう' : '聞こえた音の名前を選ぼう'
    case 'keyboard': return child ? 'おんぷと おなじ おとの けんばんを おそう' : '楽譜と同じ音の鍵盤を押そう'
    case 'higher': return child ? '2つめの おとは たかい？ ひくい？' : '2つ目の音は高い？ 低い？'
    case 'names': return child ? 'この きごうの なまえを えらぼう' : 'この記号の名前を選ぼう'
    case 'meanings': return child ? 'この きごうの いみを えらぼう' : 'この記号の意味を選ぼう'
    case 'length': return child ? 'ながさは なんはく？' : '長さは何拍？'
    case 'steps': return options.direction
      ? (child ? 'おとは うえへ？ したへ？' : '音の動く向きを選ぼう')
      : (child ? 'おなじ おと？ ステップ？ スキップ？' : '同じ音、ステップ、スキップのどれ？')
    case 'flash': return options.reverse
      ? (child ? 'なまえに あう きごうを えらぼう' : '名前に合う記号を選ぼう')
      : (child ? 'カードを めくって なまえを みよう' : 'カードをめくって名前を確認しよう')
    default: return child ? 'こたえを えらぼう' : '答えを選ぼう'
  }
}
type Random = () => number
export function seededRandom(seed: number): Random {
  return () => {
    seed = (Math.imul(seed,1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}
export function shuffle<T>(list: T[], rng: Random) {
  const order = [...list]
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[order[i],order[j]] = [order[j],order[i]]
  }
  return order
}
const choose = <T,>(list: T[], rng: Random) => list[Math.floor(rng() * list.length)]
export function eligible(mode: Mode, options: Options) {
  return cards.filter(card => {
    if (!options.categories.includes(card.category) || !categoryForMode(mode,options.symbolQuestions).includes(card.category)) return false
    if (!withinLevel(card.difficulty, options.difficulty) && !(options.range !== 'level' && card.pitch && ['reading','keyboard','ear','test','higher'].includes(mode))) return false
    if (!card.pitch || ['flash','review'].includes(mode)) return true
    if (mode === 'test') return options.ledger || !card.tags.includes('ledger-line')
    if (options.clef !== 'both' && card.category !== options.clef) return false
    if (options.range === 'low' && midi(card.pitch) > 60) return false
    if (options.range === 'high' && midi(card.pitch) < 60) return false
    return options.ledger || !card.tags.includes('ledger-line')
  })
}
const reviewable = (card: MusicCard, rows: CardProgress[], symbolQuestions = true) => {
  if (card.pitch) return 'reading'
  if (!symbolQuestions) return 'length'
  const last = [...rows].sort((a,b) => (b.lastReviewedAt ?? '').localeCompare(a.lastReviewedAt ?? '')).find(row => row.lastResult === 'incorrect' && ['names','meanings','length'].includes(row.skillId))
  return last?.skillId ?? (card.duration ? 'length' : 'meanings')
}
const shapeKey = (notation: Notation) => JSON.stringify(notation)
const labelsFor = (p: Pitch, language: Preferences['language']) => language === 'en' ? englishPitch(p) : language === 'jp' ? jpPitch(p) + ' ' + p.octave : jpPitch(p) + ' / ' + englishPitch(p)
export const fromMidi = (value: number): Pitch => {
  const notes = ['C','C#','D','D#','E','F','F#','G','G#','A','A#','B']
  return pitch(notes[value % 12] + (Math.floor(value / 12) - 1))
}
const signatureQuestion = (card: MusicCard): Notation => {
  const focus: Record<string, string> = {
    'repeat-start': '\uE040', 'repeat-end': '\uE041', 'repeat-segno': '\uE047', 'repeat-coda': '\uE048',
  }
  if (focus[card.id]) return {kind:'symbol',text:'',glyph:focus[card.id]}
  const text: Record<string,string> = { 'repeat-first':'1.', 'repeat-second':'2.', 'repeat-dc':'D.C.', 'repeat-ds':'D.S.', 'repeat-fine':'Fine' }
  if (text[card.id]) return {kind:'symbol',text:text[card.id]}
  return card.notation
}
function decoratedPitch(p: Pitch, options: Options, rng: Random): Pitch {
  if (!options.accidentals || rng() > .58) return p
  return { ...p, accidental: choose<Accidental>(['#','b'], rng) }
}
export function makeQuestion(mode: Mode, card: MusicCard, options: Options, child: boolean, language: Preferences['language'],
  pool: MusicCard[], id: string, rng: Random): Question {
  const q: Question = {
    id, mode, category: card.category, sourceCardIds: [card.id], card, prompt: questionPrompt(mode,options,child,language),
    notation: signatureQuestion(card), correctAnswer: card.id, correctLabel: titleOf(card, child),
    explanation: meaningOf(card,child), example: card.audioExample,
  }
  const setChoices = (correct: Choice, candidates: Choice[], count: number) => {
    const unique = new Map<AnswerValue, Choice>()
    const names = new Set([correct.label])
    const shapes = correct.notation ? new Set([shapeKey(correct.notation)]) : new Set<string>()
    for (const item of candidates) {
      const shape = item.notation ? shapeKey(item.notation) : ''
      if (item.value === correct.value || names.has(item.label) || (shape && shapes.has(shape))) continue
      unique.set(item.value,item)
      names.add(item.label)
      if (shape) shapes.add(shape)
    }
    q.choices = shuffle([correct,...[...unique.values()].slice(0,count-1)],rng)
    q.correctAnswer = correct.value
    q.correctLabel = correct.label
  }
  if ((mode === 'reading' || mode === 'keyboard' || mode === 'ear') && card.pitch) {
    const clef = card.category as Clef
    let p = decoratedPitch(card.pitch,options,rng)
    if (mode === 'ear' && options.accidentals) {
      const black = ['C#','D#','F#','G#','A#'].includes(p.letter + (p.accidental ?? ''))
      if (!black) p = card.pitch
    }
    q.pitches = [p]
    q.notation = mode === 'ear' ? undefined : oneNote(p,clef)
    q.example = phrase([p])
    q.explanation = (child ? 'こたえは ' : '答えは') + labelsFor(p,language) + '。' + (mode === 'ear' ? '' : pitchDescription(p,clef,child))
    if (mode === 'keyboard') {
      const span = {beginner:12,intermediate:24,advanced:48}[options.difficulty]
      const note = midi(p)
      const low = Math.max(24,Math.min(84 - span,Math.floor((note - (span > 12 ? 12 : 0))/12)*12))
      q.keyboard = {low,high:low+span}
      q.correctAnswer = note
      q.correctLabel = labelsFor(p,language)
    } else if (mode === 'ear') {
      const reference = pitch('C'+p.octave)
      q.audio = options.reference ? phrase([reference,p],.78,.42) : phrase([p])
      const naturals = letters.slice(0,options.earSize)
      const values = naturals.map(letter => ({letter,octave:p.octave}))
      const blackValues = options.accidentals ? ['C#','D#','F#','G#','A#'].filter(key => naturals.some(letter => key[0] === letter)).map(key => pitch(key+p.octave)) : []
      const label = (value: Pitch) => language === 'en' ? englishPitch(value).slice(0,-1) : jpPitch(value)
      const choices = [...values,...blackValues].map(value => ({value:midi(value)%12,label:label(value)}))
      setChoices({value:midi(p)%12,label:label(p)},choices,choices.length)
    } else if (options.octave) {
      const other = shuffle(pool.filter(item => item.pitch && item.category === card.category),rng).map(item => item.pitch!)
      const choice = (value: Pitch) => ({value:englishPitch(value),label:labelsFor(value,language)})
      setChoices(choice(p),[...other.filter(item => item.letter === p.letter),...other].map(choice),options.choiceCount)
    } else {
      const label = (letter: Pitch['letter']) => language === 'en' ? letter : japaneseNotes[letters.indexOf(letter)]
      setChoices({value:p.letter,label:label(p.letter)},letters.map(value => ({value,label:label(value)})),7)
      q.choices?.sort((a,b) => letters.indexOf(a.value as Pitch['letter']) - letters.indexOf(b.value as Pitch['letter']))
    }
    return q
  }
  if (mode === 'higher') {
    const first = midi(card.pitch ?? pitch('C4'))
    const permitted = pool.flatMap(item => item.pitch ? [midi(item.pitch)] : [])
    const span = options.difficulty === 'beginner' ? 4 : options.difficulty === 'intermediate' ? 2 : 1
    const sign = choose([-1,0,1],rng)
    const inDirection = permitted.filter(value => Math.sign(value-first) === sign && (sign === 0 || Math.abs(value-first) >= span))
    const nearby = inDirection.filter(value => Math.abs(value-first) <= (options.difficulty === 'advanced' ? 2 : options.difficulty === 'intermediate' ? 5 : 12))
    const second = choose(nearby.length ? nearby : inDirection,rng)
      ?? choose(permitted.filter(value => sign !== 0 && Math.abs(value-first) >= span),rng) ?? first
    const answers = [{value:1,label:'つぎの おとのほうが たかい'},{value:-1,label:'つぎの おとのほうが ひくい'},{value:0,label:'おなじ おと'}]
    setChoices(answers.find(answer => answer.value === Math.sign(second-first))!,answers,3)
    q.notation = undefined
    q.sourceCardIds = []
    q.category = card.category
    q.audio = q.example = phrase([fromMidi(first),fromMidi(second)],.68,.43)
    q.explanation = q.correctLabel + '。'
    return q
  }
  if (mode === 'steps') {
    const base = 28 + Math.floor(rng()*8)
    const offset = choose(options.direction ? [-3,-2,-1,1,2,3] : [-3,-2,-1,0,1,2,3],rng)
    const pair = [pitchAt(base),pitchAt(base+offset)]
    const kind = Math.min(2,Math.abs(offset))
    const basic = ['basic-same','basic-step','basic-skip'][kind]
    const answers = options.direction ?
      [{value:-1,label:'したへ'},{value:1,label:'うえへ'}] :
      [{value:0,label:'おなじ おと'},{value:1,label:'ステップ（となり）'},{value:2,label:'スキップ（とんだ）'}]
    setChoices(answers.find(answer => answer.value === (options.direction ? Math.sign(offset) : kind))!,answers,answers.length)
    q.notation = {kind:'score',clef:'treble',bars:[{notes:pair.map(p => ({pitches:[p],duration:'q'}))}]}
    q.sourceCardIds = [basic]
    q.category = 'basic'
    q.pitches = pair
    q.example = phrase(pair)
    q.explanation = (offset === 0 ? 'たかさは おなじ。' : (offset > 0 ? 'うえへ ' : 'したへ ') + (kind === 1 ? 'ステップ。' : 'スキップ。'))
    return q
  }
  if (mode === 'length' && card.duration) {
    const choice = (value: number) => ({value,label:`${value/480} はく`})
    const candidates = [...new Set(pool.flatMap(item => item.duration ? [ticks[item.duration]] : []))]
    setChoices(choice(ticks[card.duration]),shuffle(candidates,rng).map(choice),options.choiceCount)
    return q
  }
  const same = shuffle(pool.filter(item => item.category === card.category && item.id !== card.id),rng)
  const other = shuffle(pool.filter(item => item.category !== card.category && !item.pitch),rng)
  if (mode === 'flash') {
    q.notation = card.notation
    if (options.reverse) {
      q.notation = undefined
      setChoices({value:card.id,label:titleOf(card, child),notation:signatureQuestion(card)}, [...same,...other].map(
        item => ({value:item.id,label:item.englishName ?? titleOf(item,child),notation:signatureQuestion(item)})),options.choiceCount)
    }
    return q
  }
  const label = (item: MusicCard) => mode === 'names' ? titleOf(item,child) : meaningOf(item,child)
  setChoices({value:card.id,label:label(card)},[...same,...other].filter(item =>
    shapeKey(signatureQuestion(item)) !== shapeKey(q.notation!)).map(item => ({value:item.id,label:label(item)})),options.choiceCount)
  return q
}
export function createQuestions(mode: Mode, options: Options, child: boolean, language: Preferences['language'],
  history: CardProgress[] = [], rng = Math.random, startAfter?: string, size?: number): Question[] {
  let pool = eligible(mode,options)
  if (mode === 'ear') pool = pool.filter(card => letters.indexOf(card.pitch!.letter) < options.earSize)
  if (mode === 'steps') pool = pool.filter(card => ['basic-same','basic-step','basic-skip'].includes(card.id))
  if (!pool.length) return []
  const sortedHistory = groupProgress(history)
  const count = size ?? (options.count === 0 ? (mode === 'flash' ? pool.length : 1) : mode === 'flash' ? Math.min(options.count,pool.length) : options.count)
  let previous = startAfter
  let order: MusicCard[] = []
  const categoriesUsed = [...new Set(pool.map(card => card.category))]
  let categoryOrder: Category[] = []
  let priorCategory: Category | undefined
  return Array.from({length:count}, (_,i) => {
    if (!order.length) {
      order = options.ordered && mode === 'flash' ? [...pool] : shuffle(pool,rng)
      if (mode === 'review') order.sort((a,b) => reviewPriority(sortedHistory.get(b.id) ?? []) - reviewPriority(sortedHistory.get(a.id) ?? []))
      if (order[0]?.id === previous && order.length > 1) order.push(order.shift()!)
    }
    let card = order.shift()!
    if (mode === 'test') {
      if (!categoryOrder.length) {
        categoryOrder = shuffle(categoriesUsed,rng)
        if (categoryOrder[0] === priorCategory && categoryOrder.length > 1) categoryOrder.push(categoryOrder.shift()!)
      }
      priorCategory = categoryOrder.shift()!
      const subset = pool.filter(item => item.category === priorCategory)
      const unseen = subset.filter(item => item.id !== previous)
      card = choose(unseen.length ? unseen : subset,rng)
    }
    previous = card.id
    const actual = mode === 'review' ? reviewable(card,sortedHistory.get(card.id) ?? [],options.symbolQuestions) :
      mode === 'test' ? (card.pitch ? (options.audioInTest && rng() < .3 ? 'ear' : 'reading') : card.duration ? 'length' : choose<Mode>(['names','meanings'],rng)) : mode
    const candidates = actual === 'names' || actual === 'meanings'
      ? [...pool,...cards.filter(item => !item.pitch && withinLevel(item.difficulty,options.difficulty) && !pool.includes(item))]
      : actual === 'length' ? eligible('length',{...options,categories:['note','rest']}) : pool
    return makeQuestion(actual,card,actual === 'ear' && mode === 'test' ? {...options,earSize:7} : options,child,language,candidates,`${i}-${card.id}`,rng)
  })
}
export const sourceOf = (q: Question) => cardById.get(q.sourceCardIds[0])
