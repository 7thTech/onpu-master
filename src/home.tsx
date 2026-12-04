import { BookOpen, ChevronRight, CirclePlay, Flame, Music, Music2, Sparkles, Star, Target } from 'lucide-react'
import { groups, modeTitle, type Stats } from './catalog'
import type { Mode, Profile } from './database'
import { isModeEnabled, type Preferences } from './state'
import { groupIcons, PageHeading, ProgressBar } from './ui'

function Illustration() {
  return <div className="hero-illustration" aria-hidden="true">
    <div className="hero-orbit orbit-one"/><div className="hero-orbit orbit-two"/>
    <div className="floating-note note-one"><Music2 size={40} strokeWidth={2.4}/></div>
    <div className="floating-note note-two"><Music size={40} strokeWidth={2.4}/></div>
    <Sparkles className="hero-sparkle sparkle-one" size={35}/>
    <Sparkles className="hero-sparkle sparkle-two" size={26}/>
    <div className="mini-piano">
      <div className="mini-white">{Array.from({length:7},(_,i)=><span key={i}/>)}</div>
      {[1,2,4,5,6].map(key=><i key={key} style={{left:`${key*100/7}%`}}/>)}
    </div>
  </div>
}
function GroupCards({child,prefs}: {child:boolean;prefs:Preferences}) {
  return <div className="category-grid">
    {groups.filter(group=>group.modes.some(mode=>isModeEnabled(mode,prefs))).map(group => {
      const Icon = groupIcons[group.id as keyof typeof groupIcons]
      return <a className={'category-card '+group.tone} href={'#/learn/'+group.id} key={group.id}>
        <span className="category-icon"><Icon size={30} strokeWidth={2}/></span>
        <span className="category-text"><strong>{child?group.child:group.adult}</strong><span>{child?group.simple:group.detail}</span></span>
        <ChevronRight className="category-chevron" size={19} aria-hidden="true"/>
      </a>
    })}
  </div>
}
export function Home({profile,prefs,stats,previous,canResume}: {profile:Profile;prefs:Preferences;stats:Stats;previous?:Mode;canResume:boolean}) {
  return <>
    <section className="hero">
      <div className="hero-copy">
        <span className="hero-greeting"><span aria-hidden="true">✦</span> こんにちは、{profile.name}さん</span>
        {profile.child?<h1>おんがくの<br/>ぼうけん、<em>はじめよう！</em></h1>:<h1>楽譜と音の<br/><em>基礎を学ぼう</em></h1>}
        {profile.child?<p>がくふを みて、おとを きいて。<br/>きょうは なにを れんしゅうする？</p>:<p>楽譜を読み、音を聴き、鍵盤とリズムを練習できます。</p>}
        <a className="button primary hero-button" href={canResume?'#/resume':previous?`#/setup/${previous}`:'#/setup/reading'}>
          <CirclePlay size={22}/>{canResume?'つづきから':previous?`もういちど ${modeTitle(previous,profile.child)}`:'おんぷを よんでみる'}
        </a>
      </div>
      <Illustration/>
    </section>
    <div className="daily-grid">
      <section className="daily-card daily-target" aria-label="きょうの もくひょう">
        <div className="daily-head"><span className="daily-icon purple"><Target size={21}/></span><h2>きょうの もくひょう</h2><strong>{stats.today}<span> / {profile.goal} もん</span></strong></div>
        <ProgressBar value={stats.today} max={profile.goal} label="きょうの もくひょう"/>
      </section>
      <div className="daily-card small"><span className="daily-icon orange"><Flame size={22}/></span><div><strong>{stats.streak}<small> にち</small></strong><span>れんぞく</span></div></div>
      <div className="daily-card small"><span className="daily-icon gold"><Star size={22}/></span><div><strong>{stats.stars}<small> こ</small></strong><span>あつめたスター</span></div></div>
    </div>
    <section className="home-categories" aria-labelledby="group-heading">
      <div className="section-heading"><h2 id="group-heading">なにを まなぶ？</h2><a className="text-link" href="#/library"><BookOpen size={18}/> カードずかん</a></div>
      <GroupCards child={profile.child} prefs={prefs}/>
    </section>
    <a className="review-link" href="#/setup/review"><span className="category-icon"><Sparkles size={25}/></span><span><strong>{modeTitle('review',profile.child)}</strong><small>{stats.weak.length ? `${stats.weak.length}まいの カードを ふくしゅう` : 'もういちど といて、できることを ふやそう。'}</small></span><ChevronRight size={20}/></a>
  </>
}
export function Learn({id,profile,prefs}: {id?:string;profile:Profile;prefs:Preferences}) {
  const group = groups.find(item=>item.id===id)
  const available = group?.modes.filter(mode=>isModeEnabled(mode,prefs))
  return group && available?.length ? <>
    <PageHeading title={profile.child?group.child:group.adult} back="#/learn" desc={profile.child?group.simple:group.detail}/>
    <div className="mode-list">{available.map(mode=><a key={mode} className={'category-card '+group.tone} href={'#/setup/'+mode}>
      <span className="category-icon"><Music2 size={29}/></span><span className="category-text"><strong>{modeTitle(mode,profile.child)}</strong></span><ChevronRight size={20}/>
    </a>)}</div>
  </> : <><PageHeading title="れんしゅうを えらぼう" back="#/" /><GroupCards child={profile.child} prefs={prefs}/></>
}
