import {
  categoryLabels, diatonic, englishPitch, jpPitch, ledgerLines, midi, oneNote, phrase, pitch, pitchAt,
  pitchDescription, ticks, type AudioExample, type Bar, type Category, type Clef, type Difficulty,
  type Duration, type MusicCard, type Notation, type Score, type ScoreNote,
} from './music'

const B: Difficulty = 'beginner', I: Difficulty = 'intermediate', A: Difficulty = 'advanced'
const score = (notes: ScoreNote[], clef?: Clef): Score => ({ kind: 'score', clef, bars: [{ notes }] })
const symbol = (text: string, glyph?: string): Notation => ({ kind: 'symbol', text, glyph })
const n = (s: string, duration: Duration = 'q', mark?: string): ScoreNote => ({ pitches: [pitch(s)], duration, mark })
const sequence = (values: string[]) => values.map(value => n(value))
const sound = (values: string[], speed?: number) => phrase(values.map(pitch), speed, speed ? speed * .85 : undefined)
const variations = (gains: number[], times = gains.map((_, i) => i * .42)): AudioExample => ({
  notes: gains.map((gain, i) => ({ midi: 60 + (i % 3) * 2, gain, time: times[i], duration: .25 })),
})
type Entry = [id: string, name: string, kana: string, meaning: string, kanaMeaning: string, difficulty: Difficulty,
  notation: Notation, audio?: AudioExample, description?: string, aliases?: string[]]
const entries = (category: Category, rows: Entry[]): MusicCard[] => rows.map(
  ([id, name, nameKana, meaning, meaningKana, difficulty, notation, audioExample, description, aliases]) => ({
    id: category + '-' + id, category, name, nameKana, meaning, meaningKana, difficulty, notation, audioExample,
    description, aliases, tags: [categoryLabels[category]], englishName: notation.kind === 'symbol' ? notation.text : undefined,
  }),
)

const pitchCards = (['treble', 'bass'] as const).flatMap((clef: Clef) => {
  const lowest = clef === 'treble' ? 'C4' : 'C2'
  return Array.from({ length: 15 }, (_, i): MusicCard => {
    const p = pitchAt(diatonic(pitch(lowest)) + i)
    const name = jpPitch(p), englishName = englishPitch(p)
    return {
      id: clef + '-' + englishName.toLowerCase(), category: clef, difficulty: (clef === 'treble' ? i <= 7 : i >= 7) ? B : I,
      name, nameKana: name.replace(/[ァ-ヶ]/g, c => String.fromCharCode(c.charCodeAt(0) - 96)), englishName,
      meaning: midi(p) === 60 ? '中央のド' : pitchDescription(p, clef, false),
      meaningKana: midi(p) === 60 ? 'まんなかの ど' : pitchDescription(p, clef, true),
      pitch: p, notation: oneNote(p, clef), tags: ['pitch', ...(ledgerLines(p, clef) ? ['ledger-line', '加線'] : [])],
      audioExample: phrase([p]),
    }
  })
})
const durationNames: Record<Duration, [string, string]> = {
  w: ['全','ぜん'], h: ['2分','2ぶん'], q: ['4分','4ぶん'], '8': ['8分','8ぶん'],
  '16': ['16分','16ぶん'], hd: ['付点2分','ふてん2ぶん'], qd: ['付点4分','ふてん4ぶん'], '8d': ['付点8分','ふてん8ぶん'],
}
const durationCards = (['note', 'rest'] as const).flatMap(category => (Object.keys(durationNames) as Duration[]).map(duration => {
  const [prefix, kana] = durationNames[duration]
  const rest = category === 'rest'
  const wholeRest = rest && duration === 'w'
  const beats = ticks[duration] / 480
  return {
    id: category + '-' + duration, category, difficulty: ['w','h','q','8'].includes(duration) ? B : I,
    name: prefix + (rest ? '休符' : '音符'), nameKana: kana + (rest ? 'きゅうふ' : 'おんぷ'),
    meaning: wholeRest ? '4拍分、または1小節全体の休み' : beats + (rest ? '拍分休む' : '拍分の長さ'),
    meaningKana: wholeRest ? '4はくぶん、または 1しょうせつ ぜんぶ おやすみ' : beats + (rest ? 'はくぶん おやすみ' : 'はくぶんの ながさ'),
    tags: ['長さ'], duration, notation: score([rest ? { duration } : n('B4', duration)], 'treble'),
    audioExample: { bpm: 60, beats: Math.ceil(beats), length: beats, notes: rest ? [] : [{ midi: 60, time: 0, duration: beats }] },
  }
}))
const dynamics = entries('dynamic', [
  ['pp','ピアニッシモ','ぴあにっしも','とても弱く','とても よわく',B,symbol('pp','\uE52B'),variations([.1,.1,.1])],
  ['p','ピアノ','ぴあの','弱く','よわく',B,symbol('p','\uE520'),variations([.2,.2,.2])],
  ['mp','メゾピアノ','めぞぴあの','やや弱く','やや よわく',B,symbol('mp','\uE52C'),variations([.34,.34,.34])],
  ['mf','メゾフォルテ','めぞふぉるて','やや強く','やや つよく',B,symbol('mf','\uE52D'),variations([.52,.52,.52])],
  ['f','フォルテ','ふぉるて','強く','つよく',B,symbol('f','\uE522'),variations([.74,.74,.74])],
  ['ff','フォルティッシモ','ふぉるてぃっしも','とても強く','とても つよく',B,symbol('ff','\uE52F'),variations([1,1,1])],
  ['cresc','クレッシェンド','くれっしぇんど','だんだん強く','だんだん つよく',I,{kind:'symbol',text:'cresc.',hairpin:'up'},variations([.1,.25,.45,.65,.95]),undefined,['crescendo']],
  ['decresc','デクレッシェンド','でくれっしぇんど','だんだん弱く','だんだん よわく',I,{kind:'symbol',text:'decresc.',hairpin:'down'},variations([.95,.65,.45,.25,.1]),undefined,['decrescendo','diminuendo']],
  ['sfz','スフォルツァンド','すふぉるつぁんど','その音を特に強く','その おとを とくに つよく',I,symbol('sfz','\uE539'),variations([.32,1,.32])],
  ['fp','フォルテピアノ','ふぉるてぴあの','強く弾いた直後に弱く','つよく ひいた すぐあとに よわく',I,symbol('fp','\uE534'),variations([1,.22,.22])],
])
const accidentals = entries('accidental', [
  ['sharp','シャープ','しゃーぷ','半音上げる','はんおん あげる',B,symbol('♯','\uE262'),sound(['C4','C#4'])],
  ['flat','フラット','ふらっと','半音下げる','はんおん さげる',B,symbol('♭','\uE260'),sound(['D4','Db4'])],
  ['natural','ナチュラル','なちゅらる','変化記号による変化を取り消す','もとの おとの たかさに もどす',B,symbol('♮','\uE261'),sound(['C#4','C4'])],
  ['double-sharp','ダブルシャープ','だぶるしゃーぷ','全音上げる','ぜんおん あげる',A,symbol('𝄪','\uE263'),sound(['C4','C##4'])],
  ['double-flat','ダブルフラット','だぶるふらっと','全音下げる','ぜんおん さげる',A,symbol('𝄫','\uE264'),sound(['D4','Dbb4'])],
])
const marked = (mark: string) => score([n('A4','q',mark)], 'treble')
const connected = (type: 'tie' | 'slur'): Score => ({
  ...score(sequence(type === 'tie' ? ['E4','E4'] : ['E4','G4','A4']), 'treble'),
  connections: [{type, from: 0, to: type === 'tie' ? 1 : 2}],
})
const articulations = entries('articulation', [
  ['staccato','スタッカート','すたっかーと','音を短く切る','おとを みじかく きる',B,marked('a.'),phrase(['C4','D4','E4'].map(pitch),.43,.12)],
  ['tenuto','テヌート','てぬーと','音の長さを十分に保つ','おとの ながさを じゅうぶんに たもつ',I,marked('a-'),phrase(['C4','D4','E4'].map(pitch),.44,.43)],
  ['accent','アクセント','あくせんと','音の出だしを強調する','おとの はじまりを つよく',I,marked('a>'),variations([.4,.95,.4])],
  ['marcato','マルカート','まるかーと','音をはっきり際立たせる','おとを はっきり きかせる',A,marked('a^'),{notes:[{midi:64,time:0,duration:.29,gain:1},{midi:64,time:.48,duration:.29,gain:.9}]}],
  ['fermata','フェルマータ','ふぇるまーた','音や休みを適度に伸ばす','おとや おやすみを ながめにする',I,marked('a@a'),{notes:[{midi:64,time:0,duration:1.5}]}],
  ['slur','スラー','すらー','複数の音をなめらかにつなぐ','いくつかの おとを なめらかに つなぐ',B,connected('slur'),phrase(['E4','G4','A4'].map(pitch),.39,.43)],
  ['tie','タイ','たい','同じ高さの音を音価ぶんつなぐ','おなじ たかさの おとの ながさを たす',B,connected('tie'),{notes:[{midi:64,time:0,duration:1.1}]}],
  ['staccatissimo','スタッカティッシモ','すたっかてぃっしも','音をきわめて短く切る','おとを とても みじかく きる',A,marked('av'),phrase(['C4','D4','E4'].map(pitch),.43,.06)],
  ['breath','ブレス記号','ぶれすきごう','短く間をとって息を吸う','すこし やすんで いきを すう',A,score([n('E4','q','a,'),n('F4')],'treble'),phrase(['E4','F4'].map(pitch),.85,.42)],
  ['arpeggio','アルペジオ','あるぺじお','和音の音を順番に鳴らす','わおんの おとを じゅんばんに ならす',A,score([{pitches:['C4','E4','G4'].map(pitch),duration:'h',mark:'arpeggio'}],'treble'),phrase(['C4','E4','G4'].map(pitch),.09,.65)],
])
const tempoRows: [string,string,string,string,string,number,Difficulty][] = [
  ['Largo','ラルゴ','らるご','幅広くとても遅く','ゆったり とても おそく',44,I],
  ['Lento','レント','れんと','遅く','おそく',52,I],
  ['Adagio','アダージョ','あだーじょ','落ち着いてゆっくり','おちついて ゆっくり',64,I],
  ['Andante','アンダンテ','あんだんて','歩くような速さで','あるくような はやさで',80,I],
  ['Andantino','アンダンティーノ','あんだんてぃーの','アンダンテに近い速さで','あるく はやさに ちかく',94,A],
  ['Moderato','モデラート','もでらーと','中くらいの速さで','ちゅうくらいの はやさで',104,I],
  ['Allegretto','アレグレット','あれぐれっと','やや速く','やや はやく',116,A],
  ['Allegro','アレグロ','あれぐろ','速く','はやく',132,I],
  ['Vivace','ヴィヴァーチェ','ゔぃゔぁーちぇ','活発に速く','いきいきと はやく',152,A],
  ['Presto','プレスト','ぷれすと','とても速く','とても はやく',184,A],
]
const tempos = entries('tempo', [
  ...tempoRows.map(([id, name, kana, meaning, simple, bpm, difficulty]): Entry => [
    id.toLowerCase(),name,kana,meaning,simple,difficulty,symbol(id),sound(['C4','D4','E4','G4'],60/bpm),`この おてほんは ${bpm} BPM。`,
  ]),
  ['rit','リタルダンド','りたるだんど','だんだん遅く','だんだん おそく',I,symbol('rit.'),variations([.6,.6,.6,.6],[0,.27,.66,1.3])],
  ['accel','アッチェレランド','あっちぇれらんど','だんだん速く','だんだん はやく',I,symbol('accel.'),variations([.6,.6,.6,.6],[0,.63,1.02,1.29])],
])
const barExample = (bars: Bar[], path: number[], brackets?: Score['brackets']): Score => ({
  kind:'score', clef:'treble', bars, path, brackets,
})
const bars = (...labels: (string | undefined)[]) => ['C4','E4','G4','F4'].slice(0, labels.length).map((note, i): Bar => ({notes:[n(note,'w')],label:labels[i]}))
const repeated = bars(undefined,undefined)
repeated[0].start = 'repeat'; repeated[1].end = 'repeat'
const endings = bars(undefined,undefined,undefined)
endings[0].start = 'repeat'; endings[1].end = 'repeat'
const daCapo = barExample(bars(undefined,'Fine','D.C. al Fine'),[1,2,3,1,2])
const dalSegno = barExample(bars(undefined,'glyph:segno','Fine','D.S. al Fine'),[1,2,3,4,2,3])
const coda = barExample(bars('glyph:segno','To Coda','D.S. al Coda','glyph:coda'),[1,2,3,1,2,4])
const repeatStart = {...barExample(repeated,[1,2,1,2]),focus:{bar:0,anchor:'start'}} satisfies Score
const repeatEnd = {...repeatStart,focus:{bar:1,anchor:'end'}} satisfies Score
const endingScore = barExample(endings,[1,2,1,3],[{bar:1,label:'1.'},{bar:2,label:'2.'}])
function repeatAudio(example: Score) {
  return phrase((example.path ?? []).flatMap(index => example.bars[index - 1].notes.flatMap(note => note.pitches ?? [])), .8, .63)
}
const repeats = entries('repeat', [
  ['start','反復開始記号','はんぷく かいしきごう','繰り返しの始まり','くりかえしの はじまり',I,repeatStart,repeatAudio(repeatStart),'ひだりの きごうが もどる ばしょ。'],
  ['end','反復終了記号','はんぷく しゅうりょうきごう','繰り返しの開始位置へ戻る','くりかえしの はじまりへ もどる',I,repeatEnd,repeatAudio(repeatEnd),'みぎの きごうで ひだりへ もどる。'],
  ['first','1番括弧','1ばん かっこ','1回目に通る区間','1かいめに えんそうする ところ',I,{...endingScore,focus:{bar:1,anchor:'bracket'}},repeatAudio(endingScore)],
  ['second','2番括弧','2ばん かっこ','2回目に通る区間','2かいめに えんそうする ところ',I,{...endingScore,focus:{bar:2,anchor:'bracket'}},repeatAudio(endingScore)],
  ['dc','ダ・カーポ','だ・かーぽ','曲の最初へ戻る','きょくの はじめへ もどる',I,{...daCapo,focus:{bar:2,anchor:'label'}},repeatAudio(daCapo)],
  ['ds','ダル・セーニョ','だる・せーにょ','セーニョまで戻る','せーにょまで もどる',A,{...dalSegno,focus:{bar:3,anchor:'label'}},repeatAudio(dalSegno)],
  ['segno','セーニョ','せーにょ','D.S.で戻る目印','だる・せーにょで もどる しるし',A,{...dalSegno,focus:{bar:1,anchor:'label'}},repeatAudio(dalSegno)],
  ['coda','コーダ','こーだ','曲の終結部分へ移る目印','おわりの ぶぶんへ すすむ しるし',A,{...coda,focus:{bar:3,anchor:'label'}},repeatAudio(coda)],
  ['fine','フィーネ','ふぃーね','曲を終える位置','きょくが おわる ばしょ',I,{...daCapo,focus:{bar:1,anchor:'label'}},repeatAudio(daCapo)],
])
const meterRows = [
  ['2/4','4分音符2つ分','4ぶんおんぷ ふたつぶん',B],['3/4','4分音符3つ分','4ぶんおんぷ みっつぶん',B],
  ['4/4','4分音符4つ分','4ぶんおんぷ よっつぶん',B],['3/8','8分音符3つ分','8ぶんおんぷ みっつぶん',I],
  ['6/8','8分音符6つ分、ふつうは付点4分音符で2拍','8ぶんおんぷ むっつぶん。ふつうは ふてん4ぶんおんぷで 2はく',A],
  ['2/2','2分音符2つ分','2ぶんおんぷ ふたつぶん',I],
] as const
const timeSignatures = entries('timeSignature', meterRows.map(([meter, meaning, kana, difficulty]): Entry => {
  const [top,bottom] = meter.split('/')
  return [meter.replace('/','-'),bottom+'分の'+top+'拍子',bottom+'ぶんの'+top+'びょうし',meaning,kana,difficulty,
    { ...score(Array.from({length: Number(top)}, () => n('G4',bottom === '8' ? '8' : bottom === '2' ? 'h' : 'q')),'treble'), meter }]
}))
const basics = entries('basic', [
  ['treble','ト音記号','とおんきごう','下から第2線がソ（G4）','したから 2ほんめが そ',B,score([n('G4')],'treble'),sound(['G4'])],
  ['bass','ヘ音記号','へおんきごう','下から第4線がファ（F3）','したから 4ほんめが ふぁ',B,score([n('F3')],'bass'),sound(['F3'])],
  ['staff','五線譜','ごせんふ','5本の線と間に音符を書く','5ほんの せんと、その あいだに おんぷを かく',B,score([])],
  ['ledger','加線','かせん','五線の外の音を書くために足す短い線','ごせんの そとの おとを かく みじかい せん',B,score([n('C4')],'treble'),sound(['C4'])],
  ['bar','小節線','しょうせつせん','小節を区切る線','しょうせつを わける せん',B,{kind:'score',clef:'treble',bars:[{notes:[n('G4','w')]},{notes:[n('E4','w')]}]}],
  ['double-bar','複縦線','ふくじゅうせん','曲の区切りを示す2本線','きょくの くぎりを しめす 2ほんの せん',I,{...score([n('G4','w')],'treble'),bars:[{notes:[n('G4','w')],end:'double'}]}],
  ['final','終止線','しゅうしせん','曲の終わりを示す太い線を含む2本線','きょくの おわりを しめす ふとい せんと ほそい せん',B,{...score([n('C4','w')],'treble'),bars:[{notes:[n('C4','w')],end:'final'}]}],
  ['grand','大譜表','だいふひょう','ト音とヘ音の五線譜をひと組にしたもの','とおんと へおんの ごせんふを ひとくみに したもの',I,{...score([n('G4')],'treble'),grand:true}],
  ['same','同音','どうおん','同じ高さの音へ進む','おなじ たかさの おとが つづく',B,score(sequence(['E4','E4']),'treble'),sound(['E4','E4'])],
  ['step','ステップ','すてっぷ','隣り合う音名に進む','となりの おとへ すすむ',B,score(sequence(['E4','F4']),'treble'),sound(['E4','F4'])],
  ['skip','スキップ','すきっぷ','音名を飛び越えて進む','とちゅうの おとを とびこえる',B,score(sequence(['E4','G4']),'treble'),sound(['E4','G4'])],
  ['octave','オクターブ','おくたーぶ','同じ音名の上下8度','おなじ なまえで 8つぶん はなれた おと',I,score(sequence(['C4','C5']),'treble'),sound(['C4','C5'])],
])
export const cards: MusicCard[] = [
  ...pitchCards, ...durationCards, ...dynamics, ...accidentals, ...articulations, ...tempos, ...repeats, ...timeSignatures, ...basics,
]
export const cardById = new Map(cards.map(card => [card.id,card]))
export const titleOf = (card: MusicCard, child: boolean) => child ? card.nameKana : card.name
export const meaningOf = (card: MusicCard, child: boolean) => child ? card.meaningKana : card.meaning
