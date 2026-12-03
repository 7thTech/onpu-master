import type { ReactNode } from 'react'
import { AudioLines, BookOpen, Check, ChevronLeft, CircleHelp, Disc3, Headphones, KeyboardMusic, Music2, Music4, Piano, Settings2, Shapes, Star, Timer, Volume2 } from 'lucide-react'
import type { Mode, Profile } from './database'
import type { Preferences } from './state'
import { play, speak } from './audio'
import type { AudioExample } from './music'

export type PageProps = { profile: Profile; prefs: Preferences; notice: (message: string) => void }
export const groupIcons = {read:Music2,symbols:Shapes,keys:Piano,rhythm:AudioLines,ears:Headphones,test:Star}
export const modeIcons = {
  reading:Music2, flash:BookOpen, names:Shapes, meanings:CircleHelp, keyboard:KeyboardMusic, length:Timer,
  rhythm:AudioLines, ear:Headphones, higher:Disc3, steps:Music4, review:Star, test:Check,
} satisfies Record<Mode,typeof Star>
export function PageHeading({ title, desc, back, icon }: {title:string;desc?:string;back?:string;icon?:ReactNode}) {
  return <div className="page-heading">
    {back && <a className="back-link" href={back}><ChevronLeft size={19}/> もどる</a>}
    {icon && <span className="heading-icon" aria-hidden="true">{icon}</span>}
    <h1>{title}</h1>{desc && <p>{desc}</p>}
  </div>
}
export function SpeechButton({ text, prefs, label = 'よみあげ', compact = false }: {text:string;prefs:Preferences;label?:string;compact?:boolean}) {
  if (!prefs.speech || typeof window === 'undefined' || !('speechSynthesis' in window)) return null
  return <button type="button" className={compact?'icon-button':'button ghost'} onClick={() => speak(text)} aria-label={label}>
    <Volume2 size={19}/>{!compact && label}
  </button>
}
export function SoundButton({audio,prefs,notice,label='おとを きく',className='button ghost',onPlay}: {
  audio:AudioExample;prefs:Preferences;notice:PageProps['notice'];label?:string;className?:string;onPlay?:()=>void
}) {
  return <button type="button" className={className} onClick={() => {
    void play(audio,prefs.volume/100).then(started => {if (started) onPlay?.()}).catch(() => notice('おとを ならせませんでした。おとが でる せっていを たしかめてね。'))
  }}><Volume2 size={20}/>{label}</button>
}
export function ProgressBar({value,max,label}: {value:number;max:number;label:string}) {
  return <progress className="progress-bar" max={Math.max(1,max)} value={Math.min(max,value)} aria-label={label}/>
}
export function Field({ label, children }: {label:string;children:ReactNode}) {
  return <label className="field"><span>{label}</span>{children}</label>
}
export function Toggle({ label, checked, onChange }: {label:string;checked:boolean;onChange:(value:boolean)=>void}) {
  return <label className="toggle"><span>{label}</span><input type="checkbox" checked={checked} onChange={e=>onChange(e.target.checked)}/><span className="switch" aria-hidden="true"/></label>
}
export function Empty({children}: {children:ReactNode}) { return <div className="empty">{children}</div> }
export function SettingsIcon() { return <Settings2 size={23}/> }
