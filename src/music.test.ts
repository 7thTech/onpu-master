import 'fake-indexeddb/auto'
import { describe, expect, it } from 'vitest'
import { cardById, cards } from './cards'
import { defaultProfile, localDate, MusicDatabase, parseBackup, reviewPriority, type Answer } from './database'
import { stats } from './catalog'
import { categories, englishPitch, frequency, ledgerLines, midi, pitch, pitchDescription, staffIndex, ticks } from './music'
import { categoryForMode, createQuestions, eligible, optionDefaults, seededRandom } from './questions'
import { barTicks, compiledRhythm, judgeTaps, patterns } from './rhythm'
import { modeKeys } from './database'

describe('音楽データ', () => {
  it('110枚の一意なカードと各カテゴリーの枚数を検証する', () => {
    expect(cards).toHaveLength(110)
    expect(cardById.size).toBe(110)
    expect(categories.map(category=>cards.filter(card=>card.category===category).length)).toEqual([15,15,8,8,10,5,10,12,9,6,12])
    for (const card of cards) {
      expect(card.name && card.nameKana && card.meaning && card.meaningKana && card.tags.length).toBeTruthy()
      expect(card.notation.kind).toMatch(/^(score|symbol)$/)
    }
  })
  it('ト音・ヘ音それぞれ15音の位置と加線、A440を検証する', () => {
    const trebles=cards.filter(card=>card.category==='treble').map(card=>card.pitch!)
    const basses=cards.filter(card=>card.category==='bass').map(card=>card.pitch!)
    expect(trebles.map(p=>staffIndex(p,'treble'))).toEqual(Array.from({length:15},(_,i)=>i-2))
    expect(basses.map(p=>staffIndex(p,'bass'))).toEqual(Array.from({length:15},(_,i)=>i-4))
    expect(staffIndex(pitch('G4'),'treble')).toBe(2)
    expect(staffIndex(pitch('F3'),'bass')).toBe(6)
    expect(ledgerLines(pitch('C4'),'treble')).toBe(1)
    expect(ledgerLines(pitch('C4'),'bass')).toBe(1)
    expect(ledgerLines(pitch('C6'),'treble')).toBe(2)
    expect(pitchDescription(pitch('G4'),'treble',false)).toContain('第2線')
    expect(pitchDescription(pitch('F3'),'bass',false)).toContain('第4線')
    expect(midi(pitch('C4'))).toBe(60)
    expect(frequency(60)).toBeCloseTo(261.63,2)
    expect(frequency(midi(pitch('A4')))).toBe(440)
    expect(midi(pitch('B#3'))).toBe(60)
    expect(midi(pitch('Cb4'))).toBe(59)
    expect(midi(pitch('C##4'))).toBe(62)
    expect(englishPitch(pitch('Dbb4'))).toBe('D♭♭4')
  })
  it('休符・付点の音価とタイの単一発音を検証する', () => {
    expect(Object.values(ticks)).toEqual([240,120,1920,960,480,1440,720,360])
    for(const card of cards.filter(card=>card.duration)) {
      const audio=card.audioExample!
      expect(audio.length).toBe(ticks[card.duration!]/480)
      expect(audio.notes.length).toBe(card.category==='note'?1:0)
    }
    expect(cardById.get('articulation-tie')?.audioExample?.notes).toHaveLength(1)
  })
})
describe('問題生成',()=>{
  it('各モードと各難易度で正解が一意、同じ問題が連続しない',()=>{
    for(const mode of modeKeys.filter(mode=>mode!=='rhythm')) {
      for(const difficulty of ['beginner','intermediate','advanced'] as const) {
        const options={...optionDefaults(difficulty,20,true),categories:categoryForMode(mode),accidentals:true}
        const qs=createQuestions(mode,options,true,'both',[],seededRandom(73))
        expect(qs.length,`${mode} ${difficulty}`).toBeGreaterThan(1)
        qs.forEach((q,i)=>{
          if(q.choices){
            expect(q.choices.filter(c=>c.value===q.correctAnswer)).toHaveLength(1)
            expect(new Set(q.choices.map(c=>c.label)).size).toBe(q.choices.length)
          }
          if(q.keyboard){
            expect(Number(q.correctAnswer)).toBeGreaterThanOrEqual(q.keyboard.low)
            expect(Number(q.correctAnswer)).toBeLessThanOrEqual(q.keyboard.high)
          }
          if(i && mode!=='steps' && mode!=='higher')expect(q.card?.id).not.toBe(qs[i-1].card?.id)
        })
      }
    }
  })
  it('音域・音部記号・加線と総合テストの範囲を守る',()=>{
    const o={...optionDefaults('advanced',30,false),clef:'bass' as const,range:'low' as const,ledger:false,octave:true}
    expect(eligible('reading',o).every(card=>card.category==='bass'&&midi(card.pitch!)<=60&&!card.tags.includes('ledger-line'))).toBe(true)
    const filtered={...o,categories:['dynamic','note'] as ('dynamic'|'note')[],audioInTest:false}
    const test=createQuestions('test',filtered,false,'jp',[],seededRandom(8))
    expect(test).toHaveLength(30)
    expect([...new Set(test.map(q=>q.category))].sort()).toEqual(['dynamic','note'])
    expect(test.every(q=>!q.audio)).toBe(true)
    expect(createQuestions('reading',{...o,categories:[]},true,'jp')).toEqual([])
  })
  it('シードを指定すると同じ出題になる',()=>{
    const o=optionDefaults('intermediate',20,true)
    expect(createQuestions('test',o,true,'both',[],seededRandom(12))).toEqual(createQuestions('test',o,true,'both',[],seededRandom(12)))
  })
})
describe('リズム',()=>{
  it('全パターンで小節の拍数を守り、タイを再発音しない',()=>{
    for(const pattern of Object.values(patterns).flat()){
      pattern.bars.forEach(bar=>expect(bar.reduce((sum,n)=>sum+ticks[n.duration],0)).toBe(barTicks(pattern.meter)))
      const result=compiledRhythm(pattern,160)
      expect(result.times).toHaveLength(pattern.bars.flat().filter(n=>!n.rest&&!n.tied).length)
      expect(result.duration).toBeCloseTo(barTicks(pattern.meter)/480*60/160*pattern.bars.length)
    }
    const tied=compiledRhythm(patterns.advanced[0],60)
    expect(tied.score.connections).toHaveLength(1)
    expect(tied.notes[4].duration).toBe(2)
  })
  it('休符、重複、密集した音符、レベルごとの許容差を判定する',()=>{
    expect(judgeTaps([0,.125,.25],[.05,.06,.12,.25],[], 'beginner')).toMatchObject({hits:3,missed:0,extra:1})
    expect(judgeTaps([0,1],[.2,.95],[[.7,1]],'intermediate')).toMatchObject({hits:0,missed:2,extra:2})
    expect(judgeTaps([0],[.151],[],'intermediate').hits).toBe(0)
    expect(judgeTaps([0],[.15],[],'intermediate').hits).toBe(1)
    expect(judgeTaps([0],[.1],[],'advanced').hits).toBe(1)
    expect(judgeTaps([0],[.101],[],'advanced').hits).toBe(0)
    expect(judgeTaps([0],[.25],[],'beginner').hits).toBe(1)
  })
})
describe('履歴と復習',()=>{
  it('重複・プロフィール分離、カード単位の復習予定、バックアップを検証する',async()=>{
    const db=new MusicDatabase('onpu-test-'+crypto.randomUUID())
    await db.ready()
    await db.profiles.add({...defaultProfile,id:'other',name:'テスト'})
    const at=new Date().toISOString()
    const row:Answer={id:'1',profileId:'local',sessionId:'a',cardIds:['dynamic-f'],skill:'names',category:'dynamic',
      correct:true,at,date:localDate(),ms:300,goal:1}
    expect(await Promise.all([db.record(row),db.record(row)])).toEqual([true,false])
    expect(await db.answers.count()).toBe(1)
    const right=await db.progress.get(['local','dynamic-f','names'])
    expect(right).toMatchObject({masteryLevel:1,correctCount:1})
    expect(Date.parse(right!.nextReviewAt!)-Date.parse(at)).toBe(600000)
    await db.record({...row,id:'2',skill:'meanings',correct:false})
    await db.record({...row,id:'3',profileId:'other',sessionId:'b',skill:'flash',correct:null,rating:3})
    await db.finish({id:'a',profileId:'local',mode:'names',date:localDate(),total:1,correct:1,ms:300})
    await db.finish({id:'a',profileId:'local',mode:'names',date:localDate(),total:1,correct:1,ms:300})
    expect(await db.sessions.count()).toBe(1)
    const progress=await db.progress.where('profileId').equals('local').toArray()
    expect(reviewPriority(progress)).toBe(4)
    expect((await db.progress.where('profileId').equals('other').toArray())[0]).toMatchObject({masteryLevel:3,attempts:0})
    const adjusted=stats({...defaultProfile,goal:20},await db.answers.where('profileId').equals('local').toArray(),await db.sessions.toArray(),progress)
    expect(adjusted.stars).toBe(9)
    const before=parseBackup(JSON.stringify(await db.backup()))
    expect(()=>parseBackup(JSON.stringify({...before,profiles:[]}))).toThrow()
    expect(()=>parseBackup(JSON.stringify({...before,answers:[...before.answers,{...row,id:'4',profileId:'missing'}]}))).toThrow()
    await db.clearHistory('local')
    expect(await db.answers.toArray()).toHaveLength(1)
    await db.restore(before)
    expect(await db.backup()).toEqual(before)
    expect(await db.progress.where('profileId').equals('local').toArray()).toEqual(progress)
    await db.delete()
  })
})
