import { useEffect, useRef, useState } from 'react'
import { AudioLines, Hand, Play, RotateCcw, Star } from 'lucide-react'
import { audioContext, metronome, stopAudio } from './audio'
import { db, localDate } from './database'
import { levelLabels, levels } from './music'
import { MusicNotation } from './notation'
import { compiledRhythm, judgeTaps, patterns } from './rhythm'
import { Field, PageHeading, SoundButton, type PageProps } from './ui'

export function RhythmPage({profile,prefs,notice,onSaved}: PageProps & {onSaved:()=>void}) {
  const [level,setLevel] = useState(profile.difficulty)
  const [patternIndex,setPatternIndex] = useState(0)
  const [bpm,setBpm] = useState(60)
  const [phase,setPhase] = useState<'ready'|'loading'|'active'|'result'>('ready')
  const [elapsed,setElapsed] = useState(-4)
  const [numTaps,setNumTaps] = useState(0)
  const [result,setResult] = useState<ReturnType<typeof judgeTaps>>()
  const clock = useRef<{ctx:AudioContext;start:number}|undefined>(undefined)
  const pending = useRef(false)
  const taps = useRef<number[]>([])
  const frame = useRef(0)
  const token = useRef(0)
  const exercise = patterns[level][patternIndex]
  const compiled = compiledRhythm(exercise,bpm)
  const {notes,times,restWindows,pulseSeconds,pulsesPerBar,duration} = compiled
  const cancel = () => {
    token.current++
    pending.current=false
    stopAudio()
    cancelAnimationFrame(frame.current)
    clock.current=undefined
  }
  useEffect(()=>{
    const background = () => {
      if (document.hidden && pending.current) {
        cancel()
        setPhase('ready')
      }
    }
    document.addEventListener('visibilitychange',background)
    return ()=>{cancel();document.removeEventListener('visibilitychange',background)}
  },[])
  const start = async () => {
    if (pending.current) return
    cancel()
    const owned = token.current
    pending.current=true
    setPhase('loading');setResult(undefined);setNumTaps(0);taps.current=[]
    try {
      const ctx = await audioContext()
      if (owned!==token.current) return
      const countBegin = ctx.currentTime+.12
      const at = countBegin+pulsesPerBar*pulseSeconds
      clock.current={ctx,start:at}
      const numberOfClicks = Math.round(duration/pulseSeconds)+pulsesPerBar
      metronome(ctx,countBegin,numberOfClicks,pulseSeconds,pulsesPerBar,prefs.volume/100)
      const id = crypto.randomUUID()
      const absoluteStart = Date.now()
      setElapsed(ctx.currentTime-at)
      setPhase('active')
      const update = async () => {
        if (owned!==token.current) return
        const time=ctx.currentTime-at
        setElapsed(time)
        if (time < duration+Math.abs(prefs.latency)/1000+.25) {
          frame.current=requestAnimationFrame(()=>void update());return
        }
        const data=judgeTaps(times,taps.current,restWindows,level)
        const correct=data.hits===times.length && !data.missed && !data.extra
        pending.current=false
        clock.current=undefined
        setResult(data);setPhase('result')
        try {
          const date=localDate()
          const ms=Date.now()-absoluteStart
          await db.record({id:id+':0',profileId:profile.id,sessionId:id,cardIds:[],skill:'rhythm',
            category:'note',correct,date,goal:profile.goal,at:new Date().toISOString(),ms})
          await db.finish({id,profileId:profile.id,mode:'rhythm',date,total:1,correct:Number(correct),ms})
          onSaved()
        } catch {notice('リズムの きろくを ほぞんできませんでした。')}
      }
      frame.current=requestAnimationFrame(()=>void update())
    } catch {
      if (owned!==token.current) return
      pending.current=false
      setPhase('ready');notice('おとを ならせませんでした。')
    }
  }
  const tap = () => {
    const current=clock.current
    if (!current) return
    const corrected=current.ctx.currentTime-current.start-prefs.latency/1000
    if (corrected < -.28) return
    taps.current.push(corrected);setNumTaps(taps.current.length)
  }
  const active = phase==='active' || phase==='loading'
  const pulse = Math.floor(elapsed/pulseSeconds)
  return <>
    <PageHeading title={profile.child?'リズムタップ':'リズム練習'} back="#/learn/rhythm" icon={<AudioLines size={28}/>} desc="おてほんを きいて、ビートに あわせて タップしよう。"/>
    <section className="panel rhythm-panel">
      <div className="form-grid">
        <Field label="むずかしさ"><select disabled={active} value={level} onChange={e=>{setLevel(e.target.value as typeof level);setPatternIndex(0);setResult(undefined);setPhase('ready')}}>
          {levels.map(item=><option key={item} value={item}>{levelLabels[item]}</option>)}</select></Field>
        <Field label={'はやさ　'+bpm+' BPM'}><input type="range" min={40} max={160} value={bpm} disabled={active} onChange={e=>setBpm(e.target.valueAsNumber)}/></Field>
      </div>
      <div className="notation-area"><MusicNotation notation={compiled.score} expanded/></div>
      <div className="rhythm-dots" role="status" aria-label={elapsed<0?'カウントイン':'ビート'}>
        {Array.from({length:pulsesPerBar},(_,i)=><span key={i} className={active && ((pulse%pulsesPerBar+pulsesPerBar)%pulsesPerBar===i)?'lit':''}/>)}
      </div>
      {active ? <>
        <p className="rhythm-status" aria-live="off">{phase==='loading'?'おとを じゅんびちゅう':elapsed<0?'カウントイン　'+Math.min(pulsesPerBar,Math.ceil(-elapsed/pulseSeconds)):numTaps+' タップ'}</p>
        <button className="button primary tap-button" type="button" onClick={event=>{if(event.detail===0)tap()}} onPointerDown={e=>{if(e.isPrimary)tap()}} onKeyDown={e=>{
          if (!e.repeat && (e.key===' ' || e.key==='Enter')) {e.preventDefault();tap()}
        }}><Hand size={27}/> タップ！</button>
        <button type="button" className="button ghost" onClick={()=>{cancel();setPhase('ready')}}>やめる</button>
      </> : <>
        <div className="inline-actions">
          <SoundButton audio={{notes,bpm:60/pulseSeconds,beats:Math.round(duration/pulseSeconds),beatsPerBar:pulsesPerBar}} prefs={prefs} notice={notice} label="おてほんを きく"/>
          <button className="button primary" type="button" onClick={()=>void start()}><Play size={20}/> {result?'もういちど':'はじめる'}</button>
          <button className="button ghost" type="button" onClick={()=>{setPatternIndex((patternIndex+1)%patterns[level].length);setResult(undefined);setPhase('ready')}}><RotateCcw size={18}/> べつの リズム</button>
        </div>
        {result && <div className="feedback good" role="status"><h2><Star size={22}/> {result.percent}% ぴったり</h2>
          <p>{result.hits}かい せいかい · {result.missed}かい タップなし · {result.extra}かい よぶん</p></div>}
      </>}
    </section>
  </>
}
