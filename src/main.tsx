import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { BookOpen, ChartNoAxesColumn, Download, House, Music2, Settings2, Star, X } from 'lucide-react'
import { liveQuery } from 'dexie'
import { useRegisterSW } from 'virtual:pwa-register/react'
import { stopAudio } from './audio'
import { stats } from './catalog'
import { db, modeKeys, type Answer, type CardProgress, type Mode, type Profile, type Session } from './database'
import { Home, Learn } from './home'
import { Library } from './library'
import { finishRun, newRun, Practice, Results, Setup, type Run } from './practice'
import { createQuestions } from './questions'
import { RhythmPage } from './rhythm-page'
import { Settings } from './settings'
import { defaults, isModeEnabled, usePreferences } from './state'
import { Empty } from './ui'
import './style.css'

type InstallPrompt = Event & { prompt: () => Promise<void>; userChoice: Promise<{outcome:string}> }
const draftPrefix = 'onpu-draft:v1:'
const Records = lazy(() => import('./records').then(module => ({default:module.Records})))
function loadDraft(id:string):Run|undefined {
  try {
    const draft = JSON.parse(localStorage.getItem(draftPrefix+id) ?? 'null') as Run | null
    return draft?.questions?.[draft.index] ? draft : undefined
  } catch {return undefined}
}
function useRoute() {
  const [route,setRoute] = useState(()=>location.hash.slice(2))
  useEffect(()=>{
    const changed=()=>{stopAudio();setRoute(location.hash.slice(2))}
    const hidden=()=>{if(document.hidden)stopAudio()}
    window.addEventListener('hashchange',changed)
    document.addEventListener('visibilitychange',hidden)
    return ()=>{window.removeEventListener('hashchange',changed);document.removeEventListener('visibilitychange',hidden)}
  },[])
  useEffect(()=>{window.scrollTo({top:0,behavior:'instant'})},[route])
  return route.split('/')
}
function PwaStatus({inPractice}: {inPractice:boolean}) {
  const {needRefresh:[needRefresh,setNeedRefresh],offlineReady:[offlineReady,setOfflineReady],updateServiceWorker}=useRegisterSW()
  useEffect(()=>{
    if (!offlineReady) return
    const timeout=window.setTimeout(()=>setOfflineReady(false),5000)
    return ()=>window.clearTimeout(timeout)
  },[offlineReady,setOfflineReady])
  return <>{!inPractice&&(needRefresh||offlineReady)&&<div className="pwa-banner" role="status">
    <span>{needRefresh?'あたらしい バージョンが あります。':'オフラインでも つかえます。'}</span>
    {needRefresh&&<button type="button" className="button primary" onClick={()=>void updateServiceWorker(true)}>こうしん</button>}
    <button type="button" className="icon-button" aria-label="とじる" onClick={()=>{setNeedRefresh(false);setOfflineReady(false)}}><X size={19}/></button>
  </div>}</>
}
function App() {
  const [route,detail] = useRoute()
  const [profiles,setProfiles] = useState<Profile[]>([])
  const [error,setError] = useState(false)
  const selected=usePreferences(state=>state.profileId)
  const profile=profiles.find(item=>item.id===selected) ?? profiles[0]
  useEffect(()=>{
    void db.ready().catch(error=>{console.error(error);setError(true)})
    const subscription=liveQuery(()=>db.profiles.toArray())
      .subscribe({next:setProfiles,error:error=>{console.error(error);setError(true)}})
    return ()=>subscription.unsubscribe()
  },[])
  if(error)return <main className="shell"><Empty>がくしゅうきろくを ひらけません。この ブラウザーの ほぞんせっていを たしかめてね。</Empty></main>
  if(!profile)return <main className="shell"><Empty>おんぷマスターを ひらいています…</Empty></main>
  return <Workspace key={profile.id} profile={profile} profiles={profiles} route={route} detail={detail}/>
}
function Workspace({profile,profiles,route,detail}: {profile:Profile;profiles:Profile[];route:string;detail?:string}) {
  const savedPrefs=usePreferences(state=>state.settings[profile.id])
  const prefs=useMemo(()=>({...defaults,...savedPrefs}),[savedPrefs])
  const previous=usePreferences(state=>state.previous[profile.id])
  const remember=usePreferences(state=>state.remember)
  const [data,setData]=useState<{answers:Answer[];sessions:Session[];progress:CardProgress[]}>({answers:[],sessions:[],progress:[]})
  const [noticeText,setNotice]=useState('')
  const [_day,setDay]=useState(()=>new Date().toDateString())
  const [run,setRun]=useState<Run|undefined>(()=>loadDraft(profile.id))
  const [done,setDone]=useState<Run>()
  const [install,setInstall]=useState<InstallPrompt>()
  const [showInstall,setShowInstall]=useState(false)
  const finishLock=useRef(false)
  const notice=useCallback((message:string)=>setNotice(message),[])
  useEffect(()=>{
    const sub=liveQuery(async()=>({
      answers:await db.answers.where('profileId').equals(profile.id).toArray(),
      sessions:await db.sessions.where('profileId').equals(profile.id).toArray(),
      progress:await db.progress.where('profileId').equals(profile.id).toArray(),
    })).subscribe({next:setData,error:()=>notice('がくしゅうきろくを よみこめませんでした。')})
    return ()=>sub.unsubscribe()
  },[profile.id,notice])
  useEffect(()=>{
    const prompt=(event:Event)=>{event.preventDefault();setInstall(event as InstallPrompt)}
    const installed=()=>{setInstall(undefined);setShowInstall(false)}
    window.addEventListener('beforeinstallprompt',prompt)
    window.addEventListener('appinstalled',installed)
    return()=>{window.removeEventListener('beforeinstallprompt',prompt);window.removeEventListener('appinstalled',installed)}
  },[])
  useEffect(()=>{
    const timer=window.setInterval(()=>setDay(new Date().toDateString()),30000)
    return ()=>window.clearInterval(timer)
  },[])
  const metrics=useMemo(()=>stats(profile,data.answers,data.sessions,data.progress),[profile,data,_day])
  const storeRun=(value:Run)=>{
    setRun(value)
    try {localStorage.setItem(draftPrefix+profile.id,JSON.stringify(value))}
    catch {notice('ブラウザーの ほぞんが いっぱいです。この がくしゅうは ひらいている あいだ つづけられます。')}
  }
  const start=(value:Run)=>{
    stopAudio();setDone(undefined);storeRun(value);remember(profile.id,value.mode);location.hash='#/practice'
  }
  const clearDraft=(all=false)=>{
    for (const key of Object.keys(localStorage)) {
      if (key===draftPrefix+profile.id || all&&key.startsWith(draftPrefix)) localStorage.removeItem(key)
    }
    setRun(undefined);setDone(undefined)
  }
  const finish=async (value:Run)=>{
    if(finishLock.current)return
    finishLock.current=true
    try {
      if(value.attempts.length || value.mode==='test') await db.finish(finishRun(value,profile.id))
      stopAudio();clearDraft();setDone(value);location.hash='#/result'
    } finally {finishLock.current=false}
  }
  const retry=(wrongOnly:boolean)=>{
    if(!done || !isModeEnabled(done.mode,prefs))return
    const missed=done.attempts.filter(item=>item.correct===false && isModeEnabled(item.question.mode,prefs))
    const options = {...done.options,symbolQuestions:prefs.symbolQuestions,count:wrongOnly ? missed.length : done.options.count}
    const questions=wrongOnly ? missed.map(item=>item.question) :
      createQuestions(done.mode,options,profile.child,prefs.language,data.progress)
    if(questions.length)start(newRun(done.mode,options,questions))
    else if (!wrongOnly) location.hash='#/setup/'+done.mode
  }
  const props={profile,prefs,notice}
  const mode = modeKeys.includes(detail as Mode) ? detail as Mode : undefined
  const practiceRoute = route==='practice'||route==='resume'
  const availableRun = run && isModeEnabled(run.mode,prefs) && run.questions.slice(run.index).every(question=>isModeEnabled(question.mode,prefs)) ? run : undefined
  const inPractice = practiceRoute && Boolean(availableRun)
  const previousMode = previous && isModeEnabled(previous,prefs) ? previous : undefined
  let panel:ReactNode
  if (route==='learn') panel=<Learn id={detail} profile={profile} prefs={prefs}/>
  else if ((route==='setup' && mode && !isModeEnabled(mode,prefs)) || (practiceRoute && run && !availableRun)) {
    panel=<Empty><p>{profile.child?'この れんしゅうは せっていで オフに なっています。':'この練習は設定でオフになっています。'}</p><a className="button ghost" href="#/settings">{profile.child?'せっていを ひらく':'設定を開く'}</a></Empty>
  }
  else if(route==='setup' && mode==='rhythm') panel=<RhythmPage {...props} onSaved={()=>remember(profile.id,'rhythm')}/>
  else if(route==='setup' && mode) panel=<Setup key={mode} {...props} mode={mode} progress={data.progress} onStart={start}/>
  else if(practiceRoute && availableRun) panel=<Practice key={availableRun.id+'-'+availableRun.index} {...props} run={availableRun}
    progress={data.progress} onChange={storeRun} onFinish={finish}/>
  else if(route==='result'&&done) panel=<Results run={done} profile={profile} prefs={prefs} dailyBonus={metrics.bonusSessions.has(done.id)} onRetry={retry}/>
  else if(route==='library') panel=<Library {...props} id={detail} stats={metrics}/>
  else if(route==='records') panel=<Records stats={metrics} profile={profile} answers={data.answers}/>
  else if(route==='settings') panel=<Settings {...props} profiles={profiles} level={metrics.level} onClear={clearDraft}/>
  else panel=<Home profile={profile} prefs={prefs} stats={metrics} previous={previousMode} canResume={Boolean(availableRun)}/>
  const child=profile.child
  const tabs=[
    {path:'',label:'ホーム',icon:House,active:!route},
    {path:'learn',label:child?'れんしゅう':'学習',icon:Music2,active:['learn','setup','practice','resume','result'].includes(route)},
    {path:'library',label:child?'カード':'図鑑',icon:BookOpen,active:route==='library'},
    {path:'records',label:child?'きろく':'記録',icon:ChartNoAxesColumn,active:route==='records'},
    {path:'settings',label:child?'せってい':'設定',icon:Settings2,active:route==='settings'},
  ]
  const installed=matchMedia('(display-mode: standalone)').matches || Boolean((navigator as Navigator & {standalone?:boolean}).standalone)
  return <div className={'app'+(inPractice?' in-practice':'')} data-theme={prefs.theme==='mint'&&metrics.level>=2||prefs.theme==='rose'&&metrics.level>=3?prefs.theme:'lilac'}>
    <header className="site-header"><div className="header-inner">
      <a className="brand" href="#/"><span><Music2 size={24} strokeWidth={2.5}/></span><strong>おんぷマスター</strong></a>
      <nav className="desktop-nav" aria-label="メインメニュー">{tabs.map(tab=><a aria-current={tab.active?'page':undefined} key={tab.path} href={'#/'+tab.path}>{tab.label}</a>)}</nav>
      <div className="header-actions"><a className="header-stars" href="#/records" aria-label={metrics.stars+' スター'}><Star size={19} fill="currentColor"/><strong>{metrics.stars}</strong></a>
        <a className="avatar" href="#/settings" aria-label={'プロフィール '+profile.name}>{profile.avatar}</a></div>
    </div></header>
    <main className={'shell '+(!route?'home-shell':inPractice?'inner-shell practice-shell':'inner-shell')} id="main-content"><Suspense fallback={<Empty>よみこみちゅう…</Empty>}>{panel}</Suspense></main>
    <footer className="site-footer"><span>おんぷマスター</span>
      {!installed&&<button className="button ghost" onClick={async()=>{
        if(install){await install.prompt();if((await install.userChoice).outcome==='accepted')setInstall(undefined)}
        else setShowInstall(!showInstall)
      }}><Download size={17}/> アプリを いれる</button>}
    </footer>
    {showInstall&&<div className="pwa-banner" role="status"><span>ブラウザーの メニューから「ホーム画面に追加」または「アプリをインストール」を えらんでね。iPhoneでは Safariの 共有メニューから ついかできます。</span>
      <button type="button" className="icon-button" aria-label="とじる" onClick={()=>setShowInstall(false)}><X size={19}/></button></div>}
    <nav className="mobile-nav" aria-label="メインメニュー">{tabs.map(({path,label,icon:Icon,active})=>
      <a key={path} aria-current={active?'page':undefined} href={'#/'+path}><Icon size={22}/><span>{label}</span></a>)}</nav>
    {noticeText&&<div className="toast" role="alert"><span>{noticeText}</span><button type="button" className="icon-button" aria-label="おしらせを とじる" onClick={()=>setNotice('')}><X size={19}/></button></div>}
    <PwaStatus inPractice={inPractice}/>
  </div>
}

createRoot(document.getElementById('root')!).render(<App/>)
