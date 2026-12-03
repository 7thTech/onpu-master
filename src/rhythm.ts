import { midi, pitch, ticks, TICKS, type AudioNote, type Difficulty, type Duration, type Score } from './music'

export type RhythmEvent = { duration: Duration; rest?: boolean; tied?: boolean }
export type RhythmPattern = { id: string; meter: string; bars: RhythmEvent[][] }
export const barTicks = (meter: string) => {
  const [top,bottom] = meter.split('/').map(Number)
  return top * TICKS * 4 / bottom
}
const event = (token: string): RhythmEvent => ({
  duration: token.replace(/r|t/g,'') as Duration, rest: token.includes('r'), tied: token.includes('t'),
})
const bar = (s: string) => s.split(' ').map(event)
export const patterns: Record<Difficulty, RhythmPattern[]> = {
  beginner: [
    {id:'walk',meter:'4/4',bars:[bar('q q qr q'),bar('h q q')]},
    {id:'long',meter:'4/4',bars:[bar('w'),bar('q qr h')]},
    {id:'three',meter:'3/4',bars:[bar('q h'),bar('q qr q')]},
  ],
  intermediate: [
    {id:'eighths',meter:'4/4',bars:[bar('8 8 q qd 8'),bar('qr 8 8 h')]},
    {id:'dotted',meter:'3/4',bars:[bar('qd 8 q'),bar('8 8 h')]},
    {id:'pairs',meter:'2/4',bars:[bar('8 q 8'),bar('q 8r 8'),bar('q q')]},
  ],
  advanced: [
    {id:'across',meter:'4/4',bars:[bar('q 8 16 16 qr q'),bar('qt 8 8 h')]},
    {id:'compound',meter:'6/8',bars:[bar('8 16 16 8 qd'),bar('8 8r 8 8 q')]},
    {id:'short',meter:'3/8',bars:[bar('16 16 8 8'),bar('8d 16 8')]},
  ],
}
export function compiledRhythm(pattern: RhythmPattern, bpm: number) {
  const secondsPerTick = 60 / bpm / TICKS
  const notes: AudioNote[] = []
  const restWindows: [number,number][] = []
  const connections: NonNullable<Score['connections']> = []
  let elapsed = 0
  let glyph = 0
  const bars = pattern.bars.map(line => ({
    notes: line.map(item => {
      const time = elapsed * secondsPerTick
      const duration = ticks[item.duration] * secondsPerTick
      if (item.rest) restWindows.push([time,time+duration])
      else if (item.tied && notes.length) {
        notes[notes.length-1].duration += duration
        connections.push({from:glyph-1,to:glyph,type:'tie'})
      } else notes.push({time,duration,midi:midi(pitch('G4'))})
      elapsed += ticks[item.duration]
      glyph++
      return {duration:item.duration,pitches:item.rest ? undefined : [pitch('G4')]}
    }),
  }))
  const pulse = pattern.meter === '6/8' ? TICKS * 1.5 : pattern.meter === '3/8' ? TICKS/2 : TICKS
  return {
    notes, restWindows, times: notes.map(note => note.time), duration: elapsed * secondsPerTick,
    pulseSeconds: pulse * secondsPerTick, pulsesPerBar: barTicks(pattern.meter) / pulse,
    score: {kind:'score',clef:'treble',bars,meter:pattern.meter,connections} satisfies Score,
  }
}
export function judgeTaps(times: number[], taps: number[], rests: [number,number][], difficulty: Difficulty) {
  const max = {beginner:.25,intermediate:.15,advanced:.1}[difficulty]
  const windows = times.map((time, index) => Math.min(max,
    ((times[index+1] ?? Infinity)-time)*.49, (time-(times[index-1] ?? -Infinity))*.49,
  ))
  const errors = new Map<number,number>()
  let extra = 0
  for (const tap of taps) {
    if (rests.some(([from,to]) => tap >= from && tap < to)) { extra++; continue }
    const i = times.findIndex((time,index) => Math.abs(time-tap) <= windows[index])
    if (i === -1) { extra++; continue }
    const difference = tap-times[i]
    if (!errors.has(i)) errors.set(i,difference)
    else {
      if (Math.abs(difference) < Math.abs(errors.get(i) ?? Infinity)) errors.set(i,difference)
      extra++
    }
  }
  const missed = times.length-errors.size
  return { hits:errors.size,missed,extra,errors:[...errors.values()],percent:Math.round(errors.size / Math.max(1,times.length+extra)*100) }
}
