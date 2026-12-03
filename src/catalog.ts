import { cards } from './cards'
import { groupProgress, localDate, reviewPriority, type Answer, type CardProgress, type Mode, type Profile, type Session } from './database'

export const modes: Record<Mode,{child:string; adult:string; detail:string}> = {
  reading:{child:'おんぷよみクイズ',adult:'音符読みクイズ',detail:'五線の音符をドレミで答える'},
  flash:{child:'あんきカード',adult:'暗記カード',detail:'カードをめくって楽譜のきほんを覚える'},
  names:{child:'きごうの なまえ',adult:'記号の名前当て',detail:'楽譜に出てくる記号の名前を答える'},
  meanings:{child:'きごうの いみ',adult:'記号の意味当て',detail:'記号が教えてくれる弾き方を知る'},
  keyboard:{child:'けんばんクイズ',adult:'ピアノ鍵盤クイズ',detail:'楽譜と同じ音の鍵盤を押す'},
  length:{child:'おとの ながさ',adult:'音符・休符の長さクイズ',detail:'音符や休符の長さを拍で答える'},
  rhythm:{child:'リズムタップ',adult:'リズム練習',detail:'メトロノームに合わせてタップする'},
  ear:{child:'おとあてクイズ',adult:'音当てクイズ',detail:'聞こえた音をドレミで答える'},
  higher:{child:'たかい？ ひくい？',adult:'音の高低クイズ',detail:'2つの音を耳でくらべる'},
  steps:{child:'ステップ・スキップ',adult:'ステップ・スキップ練習',detail:'五線の上で音の動きを見てみる'},
  review:{child:'にがてを れんしゅう',adult:'苦手克服',detail:'間違えた問題や復習の時期が来た問題を練習する'},
  test:{child:'そうごうテスト',adult:'総合テスト',detail:'いろんな問題にまとめて挑戦する'},
}
export const groups: {id:string;child:string;adult:string;detail:string;simple:string;modes:Mode[];tone:string}[] = [
  {id:'read',child:'おんぷを よむ',adult:'音符を読む',detail:'五線の上で、ドレミを見つけよう。',simple:'ごせんの うえで、ドレミを みつけよう。',modes:['reading','steps'],tone:'blue'},
  {id:'symbols',child:'おんがくきごう',adult:'音楽記号',detail:'楽譜にかくれた、しるしの意味。',simple:'がくふに かくれた、しるしの いみ。',modes:['flash','names','meanings'],tone:'peach'},
  {id:'keys',child:'ピアノけんばん',adult:'ピアノ鍵盤',detail:'鍵盤をならして、音をたしかめよう。',simple:'けんばんを ならしてみよう。',modes:['keyboard'],tone:'mint'},
  {id:'rhythm',child:'リズムれんしゅう',adult:'リズム練習',detail:'おとの長さを知って、リズムをタップ。',simple:'おとの ながさに あわせて タップ。',modes:['length','rhythm'],tone:'pink'},
  {id:'ears',child:'おとを きく',adult:'音を聴く',detail:'よく聞いて、音のちがいを見つけよう。',simple:'よく きいて、おとの ちがいを さがそう。',modes:['ear','higher'],tone:'lilac'},
  {id:'test',child:'そうごうテスト',adult:'総合テスト',detail:'覚えたことを、試してみよう。',simple:'おぼえたことを、ためしてみよう。',modes:['test'],tone:'yellow'},
]
export const modeTitle = (mode: Mode, child: boolean) => child ? modes[mode].child : modes[mode].adult

export function stats(profile: Profile, answers: Answer[], sessions: Session[], progress: CardProgress[], now = new Date()) {
  const days = new Map<string,{ date:string; count:number; correct:number; judged:number; goalReached:boolean }>()
  const bonusSessions = new Set<string>()
  let longestCorrect = 0, correctRun = 0, correct = 0, judged = 0
  for (const answer of [...answers].sort((a,b) => a.at.localeCompare(b.at))) {
    const row = days.get(answer.date) ?? {date:answer.date,count:0,correct:0,judged:0,goalReached:false}
    row.count++
    if (!row.goalReached && row.count >= (answer.goal ?? profile.goal)) {
      row.goalReached = true
      bonusSessions.add(answer.sessionId)
    }
    if (answer.correct !== null) {
      row.judged++; judged++
      if (answer.correct) { row.correct++; correct++; correctRun++ } else correctRun = 0
      longestCorrect = Math.max(longestCorrect,correctRun)
    }
    days.set(answer.date,row)
  }
  let streak = 0
  const date = new Date(now)
  if (!days.has(localDate(date))) date.setDate(date.getDate()-1)
  while (days.has(localDate(date))) { streak++; date.setDate(date.getDate()-1) }
  let longestDayStreak = streak
  for (const key of [...days.keys()].sort()) {
    const cursor = new Date(key+'T12:00:00')
    let length = 0
    while (days.has(localDate(cursor))) { length++; cursor.setDate(cursor.getDate()-1) }
    longestDayStreak = Math.max(length,longestDayStreak)
  }
  const correctStars = correct
  const perfectStars = sessions.filter(session => session.mode !== 'flash' && session.total > 0 && session.correct === session.total).length*3
  const dailyStars = [...days.values()].filter(day => day.goalReached).length*5
  const stars = correctStars+perfectStars+dailyStars
  const progressByCard = groupProgress(progress)
  const mastered = new Set(progress.filter(row => row.skillId !== 'flash' && row.masteryLevel === 5).map(row => row.cardId))
  const categories = cards.reduce((counts,card) => {
    const entry = counts.get(card.category) ?? {total:0,mastered:0}
    entry.total++
    if (mastered.has(card.id)) entry.mastered++
    counts.set(card.category,entry)
    return counts
  },new Map<string,{total:number;mastered:number}>())
  const complete = (category: string) => categories.get(category)?.total === categories.get(category)?.mastered
  const badges = [
    {name:'はじめてのべんきょう',earned:answers.length>0},
    {name:'ドレミマスター',earned:cards.filter(card => card.category==='treble' && card.difficulty==='beginner').every(card=>mastered.has(card.id))},
    {name:'トおんきごうマスター',earned:complete('treble')},
    {name:'ヘおんきごうマスター',earned:complete('bass')},
    {name:'リズムマスター',earned:answers.filter(row => row.skill==='rhythm' && row.correct).length>=5},
    {name:'きごうマスター',earned:['dynamic','accidental','articulation','tempo','repeat'].every(complete)},
    {name:'10もんれんぞくせいかい',earned:longestCorrect>=10},
    {name:'3にちれんぞくがくしゅう',earned:longestDayStreak>=3},
    {name:'7にちれんぞくがくしゅう',earned:longestDayStreak>=7},
    {name:'ぜんカードマスター',earned:mastered.size===cards.length},
  ]
  const weak = cards.filter(card => progressByCard.has(card.id) && reviewPriority(progressByCard.get(card.id)!) >= 2)
    .sort((a,b) => reviewPriority(progressByCard.get(b.id)!) - reviewPriority(progressByCard.get(a.id)!))
  return {days, today:days.get(localDate(now))?.count ?? 0, streak, stars, level:1+Math.floor(stars/20), mastered, categories,
    badges, weak, correct, judged, progressByCard, bonusSessions, totalMs:answers.reduce((sum,answer) => sum+answer.ms,0)}
}
export type Stats = ReturnType<typeof stats>
