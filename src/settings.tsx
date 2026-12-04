import { useState, type FormEvent } from 'react'
import { Download, Plus, Settings2, Trash2, Upload } from 'lucide-react'
import { db, defaultProfile, parseBackup, type Backup, type Profile } from './database'
import { levelLabels, levels } from './music'
import { usePreferences } from './state'
import { Field, PageHeading, Toggle, type PageProps } from './ui'

const avatars=['🐰','🐱','🐻','🐼','🐶','🦊','🐥','🐸']
export function Settings({profile,profiles,prefs,notice,level,onClear}: PageProps & {profiles:Profile[];level:number;onClear:(all:boolean)=>void}) {
  const select=usePreferences(state=>state.select)
  const update=usePreferences(state=>state.update)
  const [name,setName]=useState(profile.name)
  const [avatar,setAvatar]=useState(profile.avatar)
  const [creating,setCreating]=useState(false)
  const [newName,setNewName]=useState('')
  const [confirm,setConfirm]=useState<Backup|'clear'>()
  const [busy,setBusy]=useState(false)
  const setProfile = async (change:Partial<Profile>) => {
    try {await db.profiles.update(profile.id,change)}
    catch {notice('プロフィールを ほぞんできませんでした。')}
  }
  const saveProfile=(e:FormEvent)=>{
    e.preventDefault()
    if (name.trim()) void setProfile({name:name.trim(),avatar})
  }
  const saveNew=async (e:FormEvent)=>{
    e.preventDefault()
    if (!newName.trim() || busy) return
    setBusy(true)
    try {
      const id=crypto.randomUUID()
      await db.profiles.add({...defaultProfile,id,name:newName.trim()})
      select(id)
    } catch {notice('プロフィールを つくれませんでした。')}
    finally {setBusy(false)}
  }
  const exportData=async ()=>{
    try {
      const data=await db.backup()
      const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}))
      const link=document.createElement('a')
      link.href=url;link.download='onpu-master-backup.json'
      document.body.append(link);link.click();link.remove()
      window.setTimeout(()=>URL.revokeObjectURL(url),1000)
    } catch {notice('バックアップを つくれませんでした。')}
  }
  const apply=async ()=>{
    if (!confirm || busy) return
    setBusy(true)
    try {
      if (confirm==='clear') {await db.clearHistory(profile.id);onClear(false);notice('きろくを けしました。')}
      else {
        await db.restore(confirm)
        onClear(true)
        select(confirm.profiles[0].id)
        notice('バックアップを よみこみました。')
      }
      setConfirm(undefined)
    } catch {notice('データを へんこうできませんでした。')}
    finally {setBusy(false)}
  }
  return <>
    <PageHeading title={profile.child?'せってい':'設定'} back="#/" icon={<Settings2 size={27}/>}/>
    <section className="panel settings-panel">
      <h2>プロフィール</h2>
      <Field label="つかう ひと"><select value={profile.id} onChange={e=>select(e.target.value)}>
        {profiles.map(item=><option value={item.id} key={item.id}>{item.avatar} {item.name}</option>)}
      </select></Field>
      <form onSubmit={saveProfile}>
        <Field label="ニックネーム"><input value={name} required maxLength={24} onChange={e=>setName(e.target.value)}/></Field>
        <fieldset className="avatar-list"><legend>アイコン</legend>{avatars.map(item=>
          <button type="button" aria-label={item} aria-pressed={item===avatar} key={item} onClick={()=>setAvatar(item)}>{item}</button>)}</fieldset>
        <button type="submit" className="button ghost">プロフィールを ほぞん</button>
      </form>
      <button type="button" className="button ghost" onClick={()=>setCreating(!creating)} aria-expanded={creating}><Plus size={18}/> プロフィールを つくる</button>
      {creating&&<form onSubmit={e=>void saveNew(e)} className="inline-form">
        <Field label="あたらしい ニックネーム"><input value={newName} onChange={e=>setNewName(e.target.value)} maxLength={24} required/></Field>
        <button type="submit" className="button primary" disabled={busy}>つくる</button>
      </form>}
    </section>
    <section className="panel settings-panel">
      <h2>がくしゅう</h2>
      <Toggle label="こどもモード" checked={profile.child} onChange={child=>void setProfile({child})}/>
      <Toggle label={profile.child?'きごうの もんだいを だす':'記号問題を出す'} checked={prefs.symbolQuestions} onChange={symbolQuestions=>update(profile.id,{symbolQuestions})}/>
      <Toggle label={profile.child?'あんきカードを だす':'暗記カードを表示する'} checked={prefs.flashcards} onChange={flashcards=>update(profile.id,{flashcards})}/>
      <div className="form-grid">
        <Field label="おんめいの ひょうじ"><select value={prefs.language} onChange={e=>update(profile.id,{language:e.target.value as typeof prefs.language})}>
          <option value="both">ドレミ と CDE</option><option value="jp">ドレミ</option><option value="en">CDE</option></select></Field>
        <Field label="むずかしさの しょきち"><select value={profile.difficulty} onChange={e=>void setProfile({difficulty:e.target.value as Profile['difficulty']})}>
          {levels.map(level=><option value={level} key={level}>{levelLabels[level]}</option>)}</select></Field>
        <Field label="もんだいすうの しょきち"><select value={prefs.count} onChange={e=>update(profile.id,{count:Number(e.target.value)})}>
          {[5,10,20].map(n=><option key={n} value={n}>{n} もん</option>)}</select></Field>
        <Field label="1にちの もくひょう"><select value={profile.goal} onChange={e=>void setProfile({goal:Number(e.target.value)})}>
          {[...new Set([5,10,15,20,30,profile.goal])].sort((a,b)=>a-b).map(n=><option key={n} value={n}>{n} もん</option>)}</select></Field>
        <Field label="テーマカラー"><select value={prefs.theme} onChange={e=>update(profile.id,{theme:e.target.value})}>
          <option value="lilac">ラベンダー</option><option value="mint" disabled={level<2}>ミント{level<2?'（レベル2で かいほう）':''}</option><option value="rose" disabled={level<3}>ローズ{level<3?'（レベル3で かいほう）':''}</option>
        </select></Field>
      </div>
    </section>
    <section className="panel settings-panel">
      <h2>おと</h2>
      <Toggle label="せいかいの こうかおん" checked={prefs.effects} onChange={effects=>update(profile.id,{effects})}/>
      <Toggle label="よみあげ" checked={prefs.speech} onChange={speech=>update(profile.id,{speech})}/>
      {prefs.speech && <Toggle label="こどもモードで もんだいを じどうで よむ" checked={prefs.autoSpeak} onChange={autoSpeak=>update(profile.id,{autoSpeak})}/>}
      <div className="form-grid">
        <Field label={'おんりょう　'+prefs.volume+'%'}><input type="range" min={0} max={100} value={prefs.volume} onChange={e=>update(profile.id,{volume:e.target.valueAsNumber})}/></Field>
        <Field label={'リズムの ずれを ほせい　'+prefs.latency+' ms'}><input type="range" min={-250} max={400} step={10} value={prefs.latency} onChange={e=>update(profile.id,{latency:e.target.valueAsNumber})}/></Field>
      </div>
      <p className="muted">おとが おくれて きこえるときは、リズムの ほせいを プラスに うごかしてね。</p>
    </section>
    <section className="panel settings-panel">
      <h2>がくしゅうデータ</h2>
      <div className="inline-actions">
        <button type="button" className="button ghost" onClick={()=>void exportData()}><Download size={19}/> バックアップ</button>
        <label className="button ghost file-action"><Upload size={19}/> バックアップを よみこむ
          <input type="file" accept=".json,application/json" aria-label="バックアップを よみこむ" onChange={async e=>{
            const file=e.currentTarget.files?.[0];e.currentTarget.value=''
            if (!file) return
            try {setConfirm(parseBackup(await file.text()))} catch {notice('この ファイルは よみこめません。おんぷマスターの JSONを えらんでね。')}
          }}/>
        </label>
        <button type="button" className="button danger" onClick={()=>setConfirm('clear')}><Trash2 size={18}/> きろくを けす</button>
      </div>
      {confirm && <div className="confirm-panel" role="alertdialog" aria-label="データへんこうの かくにん">
        <p>{confirm==='clear'?`${profile.name}さんの がくしゅうきろくを すべて けしますか？`:'すべての プロフィールと がくしゅうきろくが、バックアップの ないように おきかわります。'}</p>
        <div className="inline-actions"><button className="button danger" type="button" disabled={busy} onClick={()=>void apply()}>{confirm==='clear'?'きろくを けす':'おきかえる'}</button>
          <button className="button ghost" type="button" disabled={busy} onClick={()=>setConfirm(undefined)}>キャンセル</button></div>
      </div>}
    </section>
  </>
}
