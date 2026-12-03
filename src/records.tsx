import { Award, ChartNoAxesColumn, Flame, Star, Target } from 'lucide-react'
import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { titleOf } from './cards'
import type { Stats } from './catalog'
import { localDate, type Answer, type Profile } from './database'
import { categories, categoryLabels } from './music'
import { Empty, PageHeading, ProgressBar } from './ui'

export function Records({stats,profile,answers}: {stats:Stats;profile:Profile;answers:Answer[]}) {
  const data=Array.from({length:7},(_,index)=>{
    const date=new Date();date.setDate(date.getDate()-6+index)
    const row=stats.days.get(localDate(date))
    return {day:(date.getMonth()+1)+'/'+date.getDate(),count:row?.count??0,accuracy:row?.judged?Math.round(row.correct/row.judged*100):null}
  })
  const tiles=[
    {icon:Flame,value:stats.days.size+' にち',label:'がくしゅうした ひ'},
    {icon:Target,value:answers.length+' もん',label:'こたえた かず'},
    {icon:Award,value:stats.mastered.size+' まい',label:'おぼえた カード'},
    {icon:Star,value:stats.stars+' こ',label:'スター · レベル '+stats.level},
  ]
  return <>
    <PageHeading title={profile.child?'がくしゅうの きろく':'学習記録'} back="#/" icon={<ChartNoAxesColumn size={27}/>} desc={`がくしゅう じかん ${Math.round(stats.totalMs/60000)}ふん ・ せいかいりつ ${stats.judged?Math.round(stats.correct/stats.judged*100):0}%`}/>
    <div className="records-grid">{tiles.map(({icon:Icon,value,label})=><div key={label} className="daily-card small"><span className="daily-icon purple"><Icon size={22}/></span><div><strong>{value}</strong><span>{label}</span></div></div>)}</div>
    <div className="chart-grid">
      <section className="panel"><h2>ひごとの がくしゅう</h2><div className="chart" role="img" aria-label={data.map(row=>row.day+' '+row.count+'もん').join('、')}>
        <ResponsiveContainer><BarChart data={data}><CartesianGrid strokeDasharray="2 5" vertical={false}/><XAxis dataKey="day" tickLine={false}/><YAxis allowDecimals={false} width={33}/><Tooltip/><Bar dataKey="count" name="がくしゅう" fill="#8068ce" radius={[5,5,0,0]}/></BarChart></ResponsiveContainer>
      </div></section>
      <section className="panel"><h2>せいかいりつ（%）</h2><div className="chart" role="img" aria-label={data.map(row=>row.day+' '+(row.accuracy??'きろくなし')).join('、')}>
        <ResponsiveContainer><LineChart data={data}><CartesianGrid strokeDasharray="2 5" vertical={false}/><XAxis dataKey="day" tickLine={false}/><YAxis domain={[0,100]} width={33}/><Tooltip/><Line dataKey="accuracy" name="せいかいりつ" type="monotone" stroke="#6244b7" strokeWidth={3} connectNulls/></LineChart></ResponsiveContainer>
      </div></section>
    </div>
    <div className="chart-grid">
      <section className="panel"><h2>しゅるいごとの おぼえぐあい</h2><ul className="plain-list progress-list">{categories.map(key=>{
        const group=stats.categories.get(key)!
        return <li key={key}><span>{categoryLabels[key]}</span><ProgressBar value={group.mastered} max={group.total} label={categoryLabels[key]}/><strong>{group.mastered}/{group.total}</strong></li>
      })}</ul></section>
      <section className="panel"><h2>にがてな カード</h2>{stats.weak.length?<ul className="plain-list">
        {stats.weak.slice(0,8).map(card=><li key={card.id}><a href={'#/library/'+card.id}>{titleOf(card,profile.child)}</a><small>{categoryLabels[card.category]}</small></li>)}</ul>:<Empty>ふくしゅうする カードは まだ ありません。</Empty>}
        <a className="button ghost" href="#/setup/review">ふくしゅうする</a></section>
    </div>
    <section className="panel badges"><h2>バッジ</h2><div className="badge-grid">{stats.badges.map(badge=><div className={badge.earned?'earned':''} key={badge.name}>
      <Award size={25}/><span>{badge.name}</span><small>{badge.earned?'ゲット！':'まだ'}</small></div>)}</div></section>
  </>
}
