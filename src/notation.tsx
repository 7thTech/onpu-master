import { useEffect, useRef, useState } from 'react'
import { Accidental, Articulation, BarlineType, Beam, Curve, Dot, Formatter, Fraction, Renderer, Stave, StaveConnector, StaveNote, StaveTie, Stroke, VexFlow, Voice } from 'vexflow/core'
import type { Notation, Score, ScoreNote } from './music'

const glyphs: Record<string,string> = {segno:'\uE047',coda:'\uE048'}
const endings = { repeat: BarlineType.REPEAT_END, double: BarlineType.DOUBLE, final: BarlineType.END }
const key = (p: NonNullable<ScoreNote['pitches']>[number]) => p.letter.toLowerCase() + '/' + p.octave
async function prepareFont() {
  await document.fonts.load('30px Bravura', '\uE050')
  VexFlow.setFonts('Bravura')
}
export function renderScore(host: HTMLDivElement, score: Score) {
  const size = Math.max(230,score.bars.length * 122 + (score.clef ? 55 : 12))
  const width = Math.min(660,size)
  const height = score.grand ? 223 : 128
  const renderer = new Renderer(host,Renderer.Backends.SVG)
  renderer.resize(width,height)
  const context = renderer.getContext()
  const y = 23
  let x = 17
  const full = width-34
  const firstExtra = score.clef ? (score.meter ? 41 : 26) : 0
  const barWidth = (full-firstExtra)/score.bars.length
  const drawn: StaveNote[] = []
  const svg = host.querySelector('svg')!
  host.style.removeProperty('width')
  host.style.removeProperty('height')
  svg.style.removeProperty('width')
  svg.style.removeProperty('height')
  svg.style.maxWidth = Math.max(305,width)+'px'
  svg.setAttribute('viewBox',`0 0 ${width} ${height}`)
  svg.removeAttribute('width')
  svg.removeAttribute('height')
  svg.setAttribute('aria-hidden','true')
  const label = (value: string, lx: number, ly: number, font = 'system-ui', fontSize = '12') => {
    const node = document.createElementNS('http://www.w3.org/2000/svg','text')
    node.setAttribute('x',String(lx)); node.setAttribute('y',String(ly))
    node.setAttribute('fill','#24223b'); node.setAttribute('font-family',font); node.setAttribute('font-size',fontSize)
    node.textContent = value; svg.append(node)
  }
  score.bars.forEach((bar,i) => {
    const w = barWidth + (i === 0 ? firstExtra : 0)
    if (score.focus?.bar === i) {
      const marker = document.createElementNS('http://www.w3.org/2000/svg','rect')
      const {anchor} = score.focus
      const vertical = anchor==='start'||anchor==='end'
      const offset = anchor==='end'?w-18:anchor==='start'?(score.clef?24:0):2
      marker.setAttribute('x',String(x+offset));marker.setAttribute('y',String(y+(vertical?36:0)))
      marker.setAttribute('width',String(vertical?24:w-6));marker.setAttribute('height',String(vertical?50:29))
      marker.setAttribute('rx','4');marker.setAttribute('fill','#efe6ff');svg.append(marker)
    }
    const stave = new Stave(x,y,w)
    if (i === 0 && score.clef) stave.addClef(score.clef)
    if (i === 0 && score.meter) stave.addTimeSignature(score.meter)
    if (i === 0 && bar.start) stave.setBegBarType(BarlineType.REPEAT_BEGIN)
    if (bar.end) stave.setEndBarType(endings[bar.end])
    stave.setContext(context).draw()
    if (score.grand) {
      const lower = new Stave(x,y+87,w).addClef('bass')
      lower.setContext(context).draw()
      new StaveConnector(stave,lower).setType(StaveConnector.type.BRACE).setContext(context).draw()
      new StaveConnector(stave,lower).setType(StaveConnector.type.SINGLE_LEFT).setContext(context).draw()
    }
    if (bar.notes.length) {
      const notes = bar.notes.map(item => {
        const note = new StaveNote({
          keys: item.pitches?.map(key) ?? [score.clef === 'bass' ? 'd/3' : 'b/4'],
          clef: score.clef ?? 'treble', duration: item.duration.replace('d','') + (item.pitches ? '' : 'r'),
          dots: item.duration.endsWith('d') ? 1 : 0, autoStem: true,
        })
        item.pitches?.forEach((p,index) => { if (p.accidental) note.addModifier(new Accidental(p.accidental),index) })
        if (item.duration.endsWith('d')) Dot.buildAndAttach([note],{all:true})
        if (item.mark === 'arpeggio') note.addModifier(new Stroke(Stroke.Type.ROLL_UP),0)
        else if (item.mark && item.mark !== 'a,') note.addModifier(new Articulation(item.mark),0)
        return note
      })
      const voice = new Voice({numBeats:4,beatValue:4}).setStrict(false).addTickables(notes)
      const groups: Record<string,Fraction> = { '2/4':new Fraction(1,4),'3/4':new Fraction(1,4),'4/4':new Fraction(1,4),
        '6/8':new Fraction(3,8),'3/8':new Fraction(3,8),'2/2':new Fraction(1,2) }
      const beams = score.meter ? Beam.generateBeams(notes,{groups:[groups[score.meter] ?? new Fraction(1,4)]}) : []
      new Formatter().joinVoices([voice]).formatToStave([voice],stave)
      voice.draw(context,stave)
      beams.forEach(beam => beam.setContext(context).draw())
      for (const [index,item] of bar.notes.entries()) {
        if (item.mark === 'a,') label('\uE4CE',notes[index].getAbsoluteX()+16,y+24,'Bravura','34')
      }
      drawn.push(...notes)
    }
    if (bar.label) {
      if (bar.label.startsWith('glyph:')) label(glyphs[bar.label.slice(6)],x+7,y+19,'Bravura','31')
      else label(bar.label,x+6,y+16)
    }
    const bracket = score.brackets?.find(mark => mark.bar === i)
    if (bracket) {
      const line = document.createElementNS('http://www.w3.org/2000/svg','path')
      line.setAttribute('d',`M${x},${y+13} V${y+3} H${x+w-3}`); line.setAttribute('fill','none'); line.setAttribute('stroke','currentColor')
      svg.append(line); label(bracket.label,x+5,y+17)
    }
    x += w
  })
  for (const {from,to,type} of score.connections ?? []) {
    const first = drawn[from], last = drawn[to]
    if (!first || !last) continue
    if (type === 'tie') {
      new StaveTie({firstNote:first,lastNote:last,firstIndexes:[0],lastIndexes:[0]}).setContext(context).draw()
    } else new Curve(first,last,{cps:[{x:0,y:9},{x:0,y:9}]}).setContext(context).draw()
  }
}
export function MusicNotation({ notation, label = '楽譜', expanded = false }: {notation: Notation; label?: string; expanded?: boolean}) {
  const host = useRef<HTMLDivElement>(null)
  const [error,setError] = useState(false)
  useEffect(() => {
    if (notation.kind !== 'score' || !host.current) return
    const element = host.current
    let cancelled = false
    prepareFont().then(() => {
      if (!cancelled) {
        element.replaceChildren()
        renderScore(element, notation)
        setError(false)
      }
    }).catch((err: unknown) => {
      if (!cancelled) { console.error(err); element.replaceChildren(); setError(true) }
    })
    return () => { cancelled = true; element.replaceChildren() }
  },[notation])
  if (notation.kind === 'symbol') return (
    <span className="symbol" role="img" aria-label={label}>
      {notation.hairpin && (
        <svg viewBox="0 0 112 38" width="112" height="38" aria-hidden="true">
          <path d={notation.hairpin === 'up' ? 'M 6,19 L 106,4 M 6,19 L 106,34' : 'M 6,4 L 106,19 M 6,34 L 106,19'} fill="none" stroke="currentColor" strokeWidth="2"/>
        </svg>
      )}
      <span className={notation.glyph ? 'smufl' : 'music-text'} aria-hidden="true">{notation.glyph || notation.text}</span>
    </span>
  )
  return <div className={expanded ? 'score score-wide' : 'score'}>
    <div ref={host} role="img" aria-label={label} />
    {error && <p role="alert">がくふを ひょうじできませんでした。</p>}
  </div>
}
