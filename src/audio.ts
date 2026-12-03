import { frequency, type AudioExample, type AudioNote } from './music'

let context: AudioContext | undefined
let generation = 0
const active = new Set<OscillatorNode>()
export function stopAudio() {
  generation++
  for (const node of active) { try { node.stop() } catch { /* already stopped */ } }
  active.clear()
  globalThis.speechSynthesis?.cancel()
}
export async function audioContext() {
  if (!context) {
    const Audio = window.AudioContext ?? (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!Audio) throw new Error('このブラウザーでは おとを ならせません。')
    context = new Audio()
  }
  if (context.state !== 'running') await context.resume()
  if (context.state !== 'running') throw new Error('おとを ならせませんでした。もういちど おしてください。')
  return context
}
function tone(ctx: AudioContext, time: number, duration: number, hz: number, volume: number, click = false) {
  if (volume <= 0) return
  const node = ctx.createOscillator()
  const envelope = ctx.createGain()
  const end = time + duration
  const amplitude = Math.max(volume * (click ? 0.25 : 0.4), 0.001)
  node.type = click ? 'sine' : 'triangle'
  node.frequency.value = hz
  envelope.gain.setValueAtTime(0.0001, time)
  envelope.gain.exponentialRampToValueAtTime(amplitude, time + 0.008)
  envelope.gain.exponentialRampToValueAtTime(amplitude * 0.36, time + duration * 0.65)
  envelope.gain.exponentialRampToValueAtTime(0.0001, end + 0.03)
  node.connect(envelope).connect(ctx.destination)
  node.onended = () => { active.delete(node); node.disconnect(); envelope.disconnect() }
  active.add(node)
  node.start(time)
  node.stop(end + 0.04)
}
export function scheduleNotes(ctx: AudioContext, at: number, notes: AudioNote[], volume: number) {
  for (const note of notes) tone(ctx, at + note.time, Math.max(0.04, note.duration), frequency(note.midi), (note.gain ?? 1) * volume)
}
export function metronome(ctx: AudioContext, at: number, pulses: number, interval: number, meter: number, volume: number) {
  for (let n = 0; n < pulses; n++) tone(ctx, at + n * interval, 0.045, n % meter ? 1000 : 1500, volume, true)
}
export async function play(example: AudioExample, volume: number) {
  stopAudio()
  const token = generation
  const ctx = await audioContext()
  if (token !== generation) return false
  const at = ctx.currentTime + 0.035
  scheduleNotes(ctx, at, example.notes, volume)
  if (example.bpm && example.beats) metronome(ctx, at, example.beats, 60 / example.bpm, example.beatsPerBar ?? 4, volume)
  return true
}
export function speak(text: string) {
  if (!window.speechSynthesis) return
  stopAudio()
  const utterance = new SpeechSynthesisUtterance(text)
  utterance.lang = 'ja-JP'
  utterance.voice = window.speechSynthesis.getVoices().find(voice => voice.lang.startsWith('ja')) ?? null
  utterance.rate = 0.88
  window.speechSynthesis.speak(utterance)
}
