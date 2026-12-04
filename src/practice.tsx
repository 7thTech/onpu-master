import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState, type CSSProperties, type FormEvent } from 'react'
import { Check, ChevronLeft, CircleHelp, Clock3, Headphones, Play, RotateCcw, Sparkles, Star, X } from 'lucide-react'
import { play, speak, stopAudio } from './audio'
import { titleOf, meaningOf } from './cards'
import { modeTitle, modes } from './catalog'
import { db, localDate, type CardProgress, type Mode, type Session } from './database'
import { Piano } from './keyboard'
import { categories, categoryLabels, englishPitch, jpPitch, levelLabels, levels, midi, ticks, type MusicCard } from './music'
import { MusicNotation } from './notation'
import { categoryForMode, createQuestions, eligible, optionDefaults, questionPrompt, type AnswerValue, type Options, type Question } from './questions'
import { isModeEnabled, type Preferences } from './state'
import { Empty, Field, PageHeading, ProgressBar, SoundButton, SpeechButton, Toggle, modeIcons, type PageProps } from './ui'

export type Attempt = { question:Question; value:AnswerValue; correct:boolean|null }
export type Run = {
  id:string; mode:Mode; options:Options; questions:Question[]; index:number; attempts:Attempt[];
  start:number; totalMs:number; deadline?:number;
}
export function newRun(mode: Mode, options: Options, questions: Question[]): Run {
  const now = Date.now()
  return {id:crypto.randomUUID(),mode,options,questions,index:0,attempts:[],start:now,totalMs:0,
    deadline:mode==='test' && options.timed ? now+options.count*30000 : undefined}
}
export function Setup({mode,profile,prefs,progress,onStart}: PageProps & {mode:Mode;progress:CardProgress[];onStart:(run:Run)=>void}) {
  const [options,set] = useState<Options>(() => {
    const base = optionDefaults(profile.difficulty,prefs.count,profile.child)
    return {...base,symbolQuestions:prefs.symbolQuestions,categories:categoryForMode(mode,prefs.symbolQuestions),count:mode==='test' && ![10,20,30].includes(base.count) ? 10 : base.count}
  })
  const [error,setError] = useState('')
  const [showCategories,toggleCategories] = useState(false)
  const update = (change: Partial<Options>) => {set(current=>({...current,...change}));setError('')}
  const listed = categoryForMode(mode,prefs.symbolQuestions)
  const pitchMode = mode==='reading' || mode==='keyboard' || mode==='ear' || mode==='higher'
  const start = (e: FormEvent) => {
    e.preventDefault()
    const questions = createQuestions(mode,options,profile.child,prefs.language,progress)
    if (!questions.length) {setError('この はんいには もんだいが ありません。はんいを ひろげてね。');return}
    onStart(newRun(mode,options,questions))
  }
  const Icon = modeIcons[mode]
  return <>
    <PageHeading title={modeTitle(mode,profile.child)} back="#/learn" icon={<Icon size={28}/>} desc={modes[mode].detail}/>
    <form className="panel settings-panel" onSubmit={start}>
      <div className="form-grid">
        <Field label="むずかしさ"><select value={options.difficulty} onChange={e=>update({difficulty:e.target.value as Options['difficulty']})}>{levels.map(level=><option key={level} value={level}>{levelLabels[level]}</option>)}</select></Field>
        <Field label={mode==='flash'?'カードの まいすう':'もんだいの かず'}><select value={options.count} onChange={e=>update({count:Number(e.target.value)})}>
          {(mode==='test'?[10,20,30]:mode==='flash'?[5,10,20,0]:[5,10,20,...(mode==='reading'?[0]:[])]).map(n=>
            <option value={n} key={n}>{n ? n+(mode==='flash'?' まい':' もん') : mode==='flash'?'すべて':'むせいげん'}</option>)}</select></Field>
        {pitchMode && <>
          <Field label="おんぶきごう"><select value={options.clef} onChange={e=>update({clef:e.target.value as Options['clef']})}>
            <option value="both">トおん・ヘおん</option><option value="treble">トおんきごう</option><option value="bass">ヘおんきごう</option></select></Field>
          <Field label="おとの はんい"><select value={options.range} onChange={e=>update({range:e.target.value as Options['range']})}>
            <option value="level">むずかしさに あわせる</option><option value="full">ぜんぶの おと</option><option value="low">まんなかのド まで</option><option value="high">まんなかのド から</option></select></Field>
        </>}
        {['names','meanings','length','flash'].includes(mode) && <Field label="せんたくし"><select value={options.choiceCount} onChange={e=>update({choiceCount:Number(e.target.value) as 3|4})}><option value={3}>3つ</option><option value={4}>4つ</option></select></Field>}
        {mode==='ear' && <Field label="おとの かず"><select value={options.earSize} onChange={e=>update({earSize:Number(e.target.value) as Options['earSize']})}>
          <option value={3}>ド・レ・ミ</option><option value={5}>ド〜ソ</option><option value={7}>ド〜シ</option></select></Field>}
      </div>
      {['reading','keyboard'].includes(mode) && <Toggle label="かせんの おとを ふくめる" checked={options.ledger} onChange={ledger=>update({ledger})}/>}
      {['reading','keyboard','ear'].includes(mode) && <Toggle label="シャープや フラットを ふくめる" checked={options.accidentals} onChange={accidentals=>update({accidentals})}/>}
      {mode==='reading' && <Toggle label="オクターブまで こたえる" checked={options.octave} onChange={octave=>update({octave})}/>}
      {mode==='keyboard' && <>
        <Toggle label="けんばんの おんめいを みせる" checked={options.keyLabels} onChange={keyLabels=>update({keyLabels})}/>
        <Toggle label="まんなかの ドに しるしを つける" checked={options.middleC} onChange={middleC=>update({middleC})}/>
      </>}
      {mode==='ear' && <Toggle label="はじめに ドを ならす" checked={options.reference} onChange={reference=>update({reference})}/>}
      {mode==='steps' && <Toggle label="うえ・したを こたえる" checked={options.direction} onChange={direction=>update({direction})}/>}
      {mode==='flash' && <>
        <Toggle label="なまえから きごうを えらぶ" checked={options.reverse} onChange={reverse=>update({reverse})}/>
        <Toggle label="カードを ばんごうじゅんに みる" checked={options.ordered} onChange={ordered=>update({ordered})}/>
      </>}
      {mode==='test' && <>
        <Toggle label="せいげんじかんを つける" checked={options.timed} onChange={timed=>update({timed})}/>
        <Toggle label="おとを きく もんだいを ふくめる" checked={options.audioInTest} onChange={audioInTest=>update({audioInTest})}/>
      </>}
      {!pitchMode && mode!=='steps' && <div className="category-filters">
        <button className="button ghost" type="button" aria-expanded={showCategories} onClick={()=>toggleCategories(!showCategories)}>しゅつだい はんい（{options.categories.length}）</button>
        {showCategories && <div className="filter-chips">{listed.map(category=>
          <label key={category} className="filter-chip"><input type="checkbox" checked={options.categories.includes(category)} onChange={e=>
            update({categories:e.target.checked?[...options.categories,category]:options.categories.filter(item=>item!==category)})}/><span>{categoryLabels[category]}</span></label>)}</div>}
      </div>}
      {error && <p role="alert" className="form-error">{error}</p>}
      <button className="button primary wide" type="submit"><Play size={20}/> はじめる</button>
      {mode==='review' && !progress.length && <p className="muted">はじめは まだ やっていない もんだいが でるよ。</p>}
      {!eligible(mode,options).length && <p className="muted">しゅつだい はんいを えらんでね。</p>}
    </form>
  </>
}

export function CardDetails({card,profile,prefs,notice,showTitle=true}: PageProps & {card:MusicCard;showTitle?:boolean}) {
  const child = profile.child
  return <div className="card-details">
    {showTitle && <strong>{titleOf(card,child)} {card.pitch && prefs.language!=='jp' && <small>{card.englishName}</small>}</strong>}
    {!child && <span className="muted">よみかた {card.nameKana}</span>}
    <p>{meaningOf(card,child)}</p>
    {card.description && <p className="muted">{card.description}</p>}
    {card.notation.kind==='score' && card.notation.path && <p className="play-order">えんそう じゅん {card.notation.path.join(' → ')}</p>}
    <div className="inline-actions">
      <SpeechButton text={card.nameKana+'。'+card.meaningKana} prefs={prefs}/>
      {card.audioExample && <SoundButton audio={card.audioExample} prefs={prefs} notice={notice} label="おてほんを きく"/>}
    </div>
    {card.pitch && <AnswerPiano target={midi(card.pitch)} playNote={value=>void play({notes:[{midi:value,time:0,duration:.5}]},prefs.volume/100).catch(()=>notice('おとを ならせませんでした。'))} prefs={prefs}/>}
  </div>
}
function AnswerPiano({target,playNote,prefs}: {target:number;playNote:(key:number)=>void;prefs:PageProps['prefs']}) {
  const low = Math.floor(target/12)*12
  return <Piano low={low} high={low+12} target={target} onKey={playNote} labels={true} middle={true} language={prefs.language}/>
}
export function finishRun(run: Run,profileId: string): Session {
  return {id:run.id,profileId,mode:run.mode,date:localDate(),total:run.mode==='test'?run.options.count:run.attempts.length,
    correct:run.attempts.filter(item=>item.correct).length,ms:run.totalMs}
}
export function Practice({run,profile,prefs,notice,progress,onChange,onFinish}: PageProps & {
  run:Run;progress:CardProgress[];onChange:(run:Run)=>void;onFinish:(run:Run)=>Promise<void>
}) {
  const q = run.questions[run.index]
  const prompt = questionPrompt(q.mode,run.options,profile.child,prefs.language)
  const heading = useRef<HTMLHeadingElement>(null)
  useLayoutEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' })
    if (run.index > 0) heading.current?.focus({ preventScroll: true })
  },[run.index])
  const attempt = run.attempts[run.index]
  const [revealed,reveal] = useState(Boolean(attempt))
  const [hint,setHint] = useState(false)
  const [animation,setAnimation] = useState(0)
  const [heard,setHeard] = useState(false)
  const [pressed,press] = useState<number>()
  const [busy,setBusy] = useState(false)
  const lock = useRef(false)
  const activeAt = useRef(Date.now())
  const [now,setNow] = useState(Date.now)
  useEffect(()=>stopAudio,[])
  const test = run.mode==='test'
  const flash = run.mode==='flash'
  const unlimited = run.options.count===0 && !flash
  const flashReverse = flash && run.options.reverse
  const reachedTime = run.deadline !== undefined && now >= run.deadline
  useEffect(() => {
    if (!run.deadline) return
    const timer = window.setInterval(()=>setNow(Date.now()),250)
    return ()=>clearInterval(timer)
  },[run.deadline])
  useEffect(() => {
    if (prefs.autoSpeak && prefs.speech && profile.child) speak(prompt)
  },[prompt,prefs.autoSpeak,prefs.speech,profile.child])
  const complete = async (value:Run) => {
    try {await onFinish(value)}
    catch {notice('きろくを ほぞんできませんでした。もういちど おしてね。')}
  }
  const finishOnTimeout = useEffectEvent(() => {
    if (!run.deadline) return
    void complete({...run,totalMs:Math.max(run.totalMs,run.deadline-run.start)})
  })
  useEffect(() => { if (reachedTime && !busy) finishOnTimeout() },[reachedTime,busy])
  const answer = async (value:AnswerValue, rating?:number) => {
    if (attempt || lock.current || (run.deadline && Date.now() >= run.deadline)) return
    lock.current=true;setBusy(true)
    let correct = flash ? null : value===q.correctAnswer
    const end = Date.now()
    let duration = Math.max(0,end-activeAt.current)
    const answerId = run.id+':'+run.index
    try {
      const saved = await db.record({id:answerId,profileId:profile.id,sessionId:run.id,cardIds:q.sourceCardIds,
        skill:flash?'flash':q.mode,category:q.category,correct,value,questionId:q.id,rating,goal:profile.goal,
        date:localDate(),at:new Date(end).toISOString(),ms:duration})
      if (!saved) {
        const existing = await db.answers.get(answerId)
        if (!existing) throw new Error('プロフィールが見つかりません')
        correct = existing.correct
        value = existing.value ?? value
        duration = existing.ms
      }
      const updated = {...run,attempts:[...run.attempts,{question:q,value,correct}],totalMs:run.totalMs+duration}
      if (!test && correct && q.mode!=='keyboard') {
        if (q.mode==='reading' && q.example) void play(q.example,prefs.volume/100).catch(()=>notice('おとを ならせませんでした。'))
        else if (prefs.effects) void play({notes:[{midi:79,time:0,duration:.13,gain:.3},{midi:84,time:.13,duration:.2,gain:.25}]},prefs.volume/100).catch(()=>{})
      }
      if (test || flash) {
        if (run.index+1 >= run.questions.length && !unlimited) {
          onChange(updated)
          await complete(updated)
        } else next(updated)
      } else onChange(updated)
    } catch {notice('こたえを ほぞんできませんでした。もういちど おしてね。')}
    finally {lock.current=false;setBusy(false)}
  }
  const next = (value:Run) => {
    const nextIndex = value.index+1
    const more = unlimited && nextIndex>=value.questions.length ?
      createQuestions(run.mode,run.options,profile.child,prefs.language,progress,Math.random,q.card?.id,1) : []
    onChange({...value,index:nextIndex,questions:[...value.questions,...more]})
  }
  const playNote = (value:number) => {
    press(value)
    return play({notes:[{midi:value,time:0,duration:.45}]},prefs.volume/100).catch(()=>notice('おとを ならせませんでした。'))
  }
  const playAnswer = (value:number) => {
    if (busy || test || !attempt) {
      if (!busy && !attempt && !reachedTime) {
        void playNote(value)
        void answer(value)
      }
    } else void playNote(value)
  }
  const lastQuestion = !unlimited && run.index+1 === run.questions.length
  const symbolQuestion = q.mode==='names'||q.mode==='meanings'
  const correctness = attempt?.correct
  const noteTarget = q.pitches?.length===1 ? midi(q.pitches[0]) : undefined
  return <div className="practice">
    <div className="practice-top">
      <a className="back-link" href="#/"><ChevronLeft size={19}/> もどる</a>
      <strong>{modeTitle(run.mode,profile.child)}</strong>
      <span>{run.index+1} / {unlimited?'∞':run.questions.length}</span>
    </div>
    {!unlimited && <ProgressBar value={run.attempts.length} max={run.questions.length} label="もんだいの すすみぐあい"/>}
    <div className="panel question-panel">
      {run.deadline && <p className="time-label"><Clock3 size={17}/> あと {Math.max(0,Math.ceil((run.deadline-now)/1000))} びょう</p>}
      <div className="question-title"><h1 ref={heading} tabIndex={-1}>{prompt}</h1><SpeechButton text={prompt} label="もんだいを よみあげる" prefs={prefs} compact/></div>
      {reachedTime ? <Empty><p>じかんに なりました。</p><button className="button primary" onClick={()=>void complete(run)}>けっかを みる</button></Empty> : <>
        {flash ? <>
          {flashReverse && q.card && <p className="reverse-title">{titleOf(q.card,profile.child)} {q.card.pitch && q.card.englishName}</p>}
          {flashReverse && !revealed && <div className="answers reverse-answers">{q.choices?.map(choice => <button type="button" className="choice" key={choice.value} aria-label="きごうの せんたくし" onClick={()=>{reveal(true);setHint(choice.value!==q.correctAnswer)}}>
            {choice.notation && <MusicNotation notation={choice.notation} label="きごう"/>}</button>)}</div>}
          {!flashReverse && q.notation && <button type="button" className="flash-face" aria-expanded={revealed} onClick={()=>reveal(!revealed)}>
            <MusicNotation notation={q.notation} expanded/><span>{revealed?'カードを とじる':'タップして めくる'}</span></button>}
          {revealed && q.card && <>
            {flashReverse
              ? <div className="notation-area"><MusicNotation notation={q.card.notation}/></div>
              : <p className="flash-answer"><strong>{titleOf(q.card,profile.child)}</strong> {q.card.pitch && prefs.language!=='jp' && <small>{q.card.englishName}</small>}</p>}
            <div className="question-actions">
              {attempt ? <button className="button primary" onClick={()=>void complete(run)}>けっかを みる</button>
                : <div className="ratings">{['まだ おぼえていない','もうすこし','おぼえた'].map((label,index)=>
                  <button type="button" className="button ghost" key={label} disabled={busy} onClick={()=>void answer(index+1,index+1)}>{label}</button>)}</div>}
            </div>
            {hint && <p className="form-error">こたえを みて おぼえよう。</p>}
            <CardDetails card={q.card} profile={profile} prefs={prefs} notice={notice} showTitle={false}/>
          </>}
        </> : <>
          {q.notation && <div className="notation-area"><MusicNotation notation={q.notation} expanded/></div>}
          {q.audio && <div className="listening"><div className="listen-icon"><Headphones size={28}/></div>
            <SoundButton audio={q.audio} prefs={prefs} notice={notice} label={heard?'もういちど きく':'おとを きく'} className="button primary" onPlay={()=>setHeard(true)}/></div>}
          {q.keyboard && <Piano {...q.keyboard} labels={run.options.keyLabels} middle={run.options.middleC} language={prefs.language}
            target={attempt&&!test ? Number(q.correctAnswer) : undefined} pressed={pressed} onKey={playAnswer} locked={busy}/>}
          {q.choices && <div className={'answers '+((q.mode==='reading'||q.mode==='ear')&&q.choices.length>=5?'note-answers':symbolQuestion?'spoken-answers':'')}>
            {q.choices.map(choice=><div key={choice.value} className="answer-row">
              <button type="button" className={'choice'+(!test&&attempt&&choice.value===q.correctAnswer?' right':'')+(!test&&attempt&&choice.value===attempt.value&&!correctness?' wrong':'')}
                disabled={Boolean(attempt)||busy||(Boolean(q.audio)&&!heard)} onClick={()=>void answer(choice.value)}>
                <span>{choice.label}</span>{!test&&attempt&&choice.value===q.correctAnswer&&<Check size={19}/>}
                {!test&&attempt&&choice.value===attempt.value&&!correctness&&<X size={19}/>}
              </button>
              {symbolQuestion && <SpeechButton text={choice.label} prefs={prefs} compact label={choice.label+' を よみあげる'}/>}
            </div>)}
          </div>}
          {attempt && !test && <div className="question-actions">
            <button className="button primary" type="button" onClick={()=>lastQuestion?void complete(run):next(run)}>
              {lastQuestion?'けっかを みる':'つぎの もんだい'}
            </button>
          </div>}
          {!attempt && !test && <div className="inline-actions"><button type="button" className="button ghost" aria-expanded={hint} onClick={()=>setHint(!hint)}><CircleHelp size={19}/> ヒント</button></div>}
          {hint && !attempt && <p className="hint">{q.card?.pitch && q.notation ? (q.card.category==='treble'?'トおんきごうの 2ほんめの せんは ソ。':'ヘおんきごうの 4ほんめの せんは ファ。') : q.audio ? 'もういちど きいて、おとの ちがいを くらべよう。' : q.card ? categoryLabels[q.card.category]+' の もんだいだよ。' : 'よく みて くらべよう。'}</p>}
          {attempt && !test && <section className={'feedback '+(correctness?'good':'try')} aria-live="polite">
            <h2>{correctness?<><Star className="celebrate" size={24}/> せいかい！</>:<><CircleHelp size={24}/> もういちど おぼえよう</>}</h2>
            <p>{q.explanation}</p>
            {symbolQuestion ? <p><strong>{q.card && titleOf(q.card,profile.child)}</strong></p> : null}
            {noteTarget!==undefined && !q.keyboard && !correctness && <AnswerPiano target={noteTarget} playNote={value=>void playNote(value)} prefs={prefs}/>}
            {q.mode==='steps' && q.pitches?.length===2 && <div className="step-motion" aria-label={q.explanation}>
              <span>{jpPitch(q.pitches[0])}</span><span className="motion-line" style={{'--lift':midi(q.pitches[1])>midi(q.pitches[0])?'-12px':midi(q.pitches[1])<midi(q.pitches[0])?'12px':'0px'} as CSSProperties}>⟶</span><span>{englishPitch(q.pitches[1])}</span>
            </div>}
            {q.mode==='length' && q.card?.duration && <div key={animation} className={'length-demo '+(q.category==='rest'?'silent':'')}
              style={{'--duration':ticks[q.card.duration]/480+'s'} as CSSProperties} aria-label={q.correctLabel+(q.category==='rest'?' おやすみ':' ながさ')}>
              <span/>{q.correctLabel}{q.category==='rest'?' おやすみ':''}</div>}
            <div className="inline-actions">
              {q.example && <SoundButton audio={q.example} prefs={prefs} notice={notice} label="おてほんを きく" onPlay={()=>setAnimation(value=>value+1)}/>}
              <SpeechButton text={q.explanation} prefs={prefs}/>
            </div>
          </section>}
        </>}
        {attempt && test && !reachedTime && <button className="button primary wide" onClick={()=>void complete(run)}>けっかを みる</button>}
        {unlimited && run.attempts.length>0 && <button className="button ghost wide" type="button" onClick={()=>void complete(run)}>ここまでの けっかを みる</button>}
      </>}
    </div>
  </div>
}

export function Results({run,profile,prefs,dailyBonus,onRetry}: {run:Run;profile:PageProps['profile'];prefs:Preferences;dailyBonus:boolean;onRetry:(wrongOnly:boolean)=>void}) {
  useEffect(()=>stopAudio,[])
  const right = run.attempts.filter(answer=>answer.correct===true).length
  const wrong = run.attempts.filter(answer=>answer.correct===false)
  const total = run.mode==='test'?run.options.count:run.attempts.length
  const canRetry = isModeEnabled(run.mode,prefs)
  const judged = run.mode!=='flash'
  const percent = Math.round(right/Math.max(total,1)*100)
  const group = new Map<string,{right:number; total:number}>()
  run.questions.slice(0,total).forEach((q,index)=>{
    const stats = group.get(q.category) ?? {right:0,total:0}
    stats.total++; if (run.attempts[index]?.correct) stats.right++
    group.set(q.category,stats)
  })
  return <>
    <PageHeading title={judged?'れんしゅうの けっか':'カードの れんしゅう おしまい！'} icon={<Sparkles size={27}/>} back="#/"/>
    <div className="panel result-panel">
      <div className="result-medal"><Star size={42} fill="currentColor"/></div>
      <h2>{judged?`${right} / ${total} せいかい`:`${total}まい がくしゅう`}</h2>
      <p>{judged?percent+'% せいかい · '+wrong.length+'もん まちがい':'おつかれさま！'} · {Math.round(run.totalMs/1000)}びょう</p>
      {(judged||dailyBonus) && <p className="stars-earned"><Star size={19}/> +{right+(right>0&&right===total?3:0)+(dailyBonus?5:0)} スター</p>}
      {dailyBonus&&<p>きょうの もくひょう クリア！</p>}
      {run.mode==='test' && <ul className="plain-list">{[...group].map(([category,result])=>
        <li key={category}><span>{categoryLabels[category as keyof typeof categoryLabels]}</span><strong>{result.right} / {result.total}</strong></li>)}
        {run.attempts.length<total&&<li><span>みかいとう</span><strong>{total-run.attempts.length}</strong></li>}</ul>}
      {wrong.length>0&&<div className="result-wrong"><h3>まちがえた もんだい</h3><ul className="plain-list">{wrong.map((item,i)=>
        <li key={i}><span>{item.question.card?titleOf(item.question.card,profile.child):item.question.prompt}<small className="wrong-response">こたえた おと・きごう {item.question.choices?.find(choice=>choice.value===item.value)?.label??item.value}</small></span><strong>{item.question.correctLabel}</strong></li>)}</ul></div>}
      <div className="inline-actions result-actions">
        {canRetry&&<button className="button primary" onClick={()=>onRetry(false)}><RotateCcw size={19}/> もういちど</button>}
        {canRetry&&wrong.some(item=>isModeEnabled(item.question.mode,prefs))&&<button className="button ghost" onClick={()=>onRetry(true)}>まちがいを ふくしゅう</button>}
        <a className="button ghost" href="#/">ホーム</a>
      </div>
    </div>
  </>
}
export const defaultCategories = categories
