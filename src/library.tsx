import { useMemo, useState } from 'react'
import { BookOpen, Search } from 'lucide-react'
import { cardById, cards, meaningOf, titleOf } from './cards'
import type { Stats } from './catalog'
import { categories, categoryLabels, levelLabels, levels, type Category, type Difficulty } from './music'
import { MusicNotation } from './notation'
import { CardDetails } from './practice'
import { Empty, Field, PageHeading, type PageProps } from './ui'

export function Library(props: PageProps & {id?:string;stats:Stats}) {
  const {id,profile,stats}=props
  const [search,setSearch] = useState('')
  const [category,setCategory] = useState<Category|'all'>('all')
  const [level,setLevel] = useState<Difficulty|'all'>('all')
  const [mastery,setMastery] = useState('all')
  const [limit,setLimit] = useState(24)
  const card = id ? cardById.get(id) : undefined
  const matches = useMemo(() => {
    const normalize=(text:string)=>text.normalize('NFKC').toLowerCase().replace(/[ァ-ヶ]/g,c=>String.fromCharCode(c.charCodeAt(0)-96))
    const query = normalize(search.trim())
    return cards.filter(item => (category==='all'||item.category===category) && (level==='all'||item.difficulty===level) &&
      (mastery==='all'||(mastery==='mastered'?stats.mastered.has(item.id):mastery==='new'?!stats.progressByCard.has(item.id):stats.progressByCard.has(item.id)&&!stats.mastered.has(item.id))) &&
      normalize([item.name,item.nameKana,item.englishName,item.meaning,item.meaningKana,...item.tags,...(item.aliases??[])].join(' ')).includes(query))
  },[search,category,level,mastery,stats])
  if (card) return <>
    <PageHeading title={titleOf(card,profile.child)} desc={categoryLabels[card.category]} back="#/library" icon={<BookOpen size={28}/>}/>
    <div className="panel detail-panel">
      <div className="notation-area"><MusicNotation notation={card.notation} label={titleOf(card,profile.child)} expanded/></div>
      <CardDetails {...props} card={card}/>
      <span className="mastery-pill">{stats.mastered.has(card.id)?'おぼえた':stats.progressByCard.has(card.id)?'れんしゅうちゅう':'まだ がくしゅうしていない'}</span>
    </div>
  </>
  if (id) return <Empty>カードが みつかりません。<a className="button ghost" href="#/library">カードずかん</a></Empty>
  return <>
    <PageHeading title={profile.child?'カードずかん':'カード図鑑'} back="#/" icon={<BookOpen size={28}/>} desc={`${cards.length}まいの おんぷと きごうを みてみよう。`}/>
    <section className="panel library-controls">
      <label className="search-field"><Search size={20}/><input type="search" aria-label="カードを さがす" placeholder="カードを さがす" value={search} onChange={e=>{setSearch(e.target.value);setLimit(24)}}/></label>
      <div className="form-grid three">
        <Field label="しゅるい"><select value={category} onChange={e=>{setCategory(e.target.value as typeof category);setLimit(24)}}><option value="all">すべて</option>{categories.map(item=><option key={item} value={item}>{categoryLabels[item]}</option>)}</select></Field>
        <Field label="むずかしさ"><select value={level} onChange={e=>{setLevel(e.target.value as typeof level);setLimit(24)}}><option value="all">すべて</option>{levels.map(item=><option key={item} value={item}>{levelLabels[item]}</option>)}</select></Field>
        <Field label="おぼえぐあい"><select value={mastery} onChange={e=>{setMastery(e.target.value);setLimit(24)}}><option value="all">すべて</option><option value="new">これから</option><option value="learning">れんしゅうちゅう</option><option value="mastered">おぼえた</option></select></Field>
      </div>
    </section>
    <p className="muted library-count" role="status">{matches.length}まい</p>
    {matches.length ? <div className="library-grid">
      {matches.slice(0,limit).map(item=><a className="library-card panel" key={item.id} href={'#/library/'+item.id}>
        <div className="card-preview"><MusicNotation notation={item.notation} label={titleOf(item,profile.child)}/></div>
        <strong>{titleOf(item,profile.child)} {item.pitch&&item.englishName}</strong>
        <span>{meaningOf(item,profile.child)}</span>
      </a>)}
    </div> : <Empty>カードが みつかりません。</Empty>}
    {matches.length>limit&&<button className="button ghost wide" onClick={()=>setLimit(limit+24)}>もっと みる</button>}
  </>
}
