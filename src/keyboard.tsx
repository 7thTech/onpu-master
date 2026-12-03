import { useEffect, useRef } from 'react'
import { englishPitch, jpPitch, type Pitch } from './music'
import { fromMidi } from './questions'
import type { Preferences } from './state'

export function Piano({ low, high, target, pressed, labels, middle, language, onKey, locked = false }: {
  low: number; high: number; target?: number; pressed?: number; labels: boolean; middle: boolean;
  language: Preferences['language']; onKey: (midi: number) => void; locked?: boolean;
}) {
  const notes = Array.from({length:high-low+1},(_,i) => ({midi:low+i,p:fromMidi(low+i)}))
  const white = notes.filter(note => !note.p.accidental)
  const blacks = notes.filter(note => note.p.accidental)
  const scroll = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const area = scroll.current
    if (!area || target === undefined) return
    const element = area.querySelector<HTMLButtonElement>(`[data-midi="${target}"]`)
    if (element) area.scrollLeft = element.offsetLeft - (area.clientWidth-element.offsetWidth)/2
  },[target,low,high])
  const label = (p: Pitch) => language === 'en' ? englishPitch(p) : jpPitch(p)
  const keyButton = (note: typeof notes[number], dark = false) => {
    const position = white.findIndex(key => key.midi === note.midi-1)
    const classes = ['piano-key',dark?'black-key':'white-key',note.midi===target?'target':'',note.midi===pressed?'pressed':'',middle && note.midi===60?'middle':''].join(' ')
    return <button key={note.midi} className={classes} data-midi={note.midi}
      style={dark ? {left:`${(position+1)*100/white.length}%`} : undefined}
      aria-label={(labels ? englishPitch(note.p)+' '+jpPitch(note.p) : 'けんばん '+(note.midi-low+1)) + (note.midi===target?' せいかい':'')}
      onClick={() => onKey(note.midi)} aria-disabled={locked}>
      {labels ? label(note.p) : middle && note.midi===60 ? '●' : ''}
    </button>
  }
  return <div className="piano-scroll" ref={scroll} aria-label="ピアノけんばん">
    <div className="piano" style={{minWidth:Math.max(260,white.length*44)}}>
      <div className="white-keys">{white.map(note => keyButton(note))}</div>
      {blacks.map(note => keyButton(note,true))}
    </div>
  </div>
}
