import Dexie, { type Table } from 'dexie'
import { z } from 'zod'
import { categories, type Category } from './music'

export const modeKeys = ['flash', 'reading', 'names', 'meanings', 'keyboard', 'length', 'rhythm', 'ear', 'higher', 'steps', 'review', 'test'] as const
export type Mode = typeof modeKeys[number]
const difficultySchema = z.enum(['beginner', 'intermediate', 'advanced'])
const profileSchema = z.object({
  id: z.string().min(1), name: z.string().trim().min(1).max(24), avatar: z.string().min(1).max(12),
  child: z.boolean(), difficulty: difficultySchema, goal: z.number().int().min(1).max(100),
})
export type Profile = z.infer<typeof profileSchema>
const answerSchema = z.object({
  id: z.string().min(1), profileId: z.string().min(1), sessionId: z.string().min(1),
  cardIds: z.array(z.string().min(1)), skill: z.enum(modeKeys), category: z.enum(categories),
  correct: z.boolean().nullable(), value: z.union([z.number(),z.string()]).optional(), questionId: z.string().optional(), rating: z.number().int().min(1).max(3).optional(), goal: z.number().int().min(1).max(100).optional(),
  date: z.string().regex(/^\d{4}-\d\d-\d\d$/), at: z.iso.datetime(), ms: z.number().nonnegative(),
}).refine(a => a.correct === null ? a.rating !== undefined && a.skill === 'flash' : a.rating === undefined)
export type Answer = z.infer<typeof answerSchema>
const sessionSchema = z.object({
  id: z.string().min(1), profileId: z.string().min(1), mode: z.enum(modeKeys),
  date: z.string().regex(/^\d{4}-\d\d-\d\d$/), total: z.number().int().positive(),
  correct: z.number().int().nonnegative(), ms: z.number().nonnegative(),
}).refine(session => session.correct <= session.total)
export type Session = z.infer<typeof sessionSchema>
export type CardProgress = {
  profileId: string; cardId: string; skillId: Mode; attempts: number; correctCount: number; incorrectCount: number;
  correctStreak: number; masteryLevel: number; lastReviewedAt: string | null; nextReviewAt: string | null;
  lastResult: 'correct' | 'incorrect' | 'unknown';
}
export const defaultProfile: Profile = { id: 'local', name: 'おんがくたい', avatar: '🐰', child: true, difficulty: 'beginner', goal: 10 }
export function localDate(date = new Date()) {
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()].map(n => String(n).padStart(2, '0')).join('-')
}
export const intervals = [0, 600000, 86400000, 259200000, 604800000, 1209600000]
class MusicDatabase extends Dexie {
  profiles!: Table<Profile, string>
  answers!: Table<Answer, string>
  sessions!: Table<Session, string>
  progress!: Table<CardProgress, [string, string, Mode]>
  constructor(name = 'onpu-master') {
    super(name)
    this.version(1).stores({
      profiles: '&id', answers: '&id,profileId,sessionId,[profileId+date]',
      sessions: '&id,profileId', progress: '&[profileId+cardId+skillId],profileId,cardId',
    })
  }
  async ready() {
    await this.transaction('rw', this.profiles, async () => {
      if (!(await this.profiles.count())) await this.profiles.add(defaultProfile)
    })
  }
  async record(answer: Answer) {
    return this.transaction('rw', this.profiles, this.answers, this.progress, async () => {
      if (!await this.profiles.get(answer.profileId) || await this.answers.get(answer.id)) return false
      await this.addAnswer(answer)
      return true
    })
  }
  private async addAnswer(answer: Answer) {
    await this.answers.add(answer)
    for (const cardId of new Set(answer.cardIds)) {
      const old = await this.progress.get([answer.profileId, cardId, answer.skill])
      const masteryLevel = answer.correct === null
        ? answer.rating ?? 1
        : Math.min(5, Math.max(0, (old?.masteryLevel ?? 0) + (answer.correct ? 1 : -1)))
      const delay = answer.correct === false ? Math.min(intervals[masteryLevel], intervals[1]) : intervals[masteryLevel]
      await this.progress.put({
        profileId: answer.profileId, cardId, skillId: answer.skill, masteryLevel,
        attempts: (old?.attempts ?? 0) + Number(answer.correct !== null),
        correctCount: (old?.correctCount ?? 0) + Number(answer.correct === true),
        incorrectCount: (old?.incorrectCount ?? 0) + Number(answer.correct === false),
        correctStreak: answer.correct === true ? (old?.correctStreak ?? 0) + 1 : 0,
        lastReviewedAt: answer.at, nextReviewAt: new Date(Date.parse(answer.at) + delay).toISOString(),
        lastResult: answer.correct === null ? 'unknown' : answer.correct ? 'correct' : 'incorrect',
      })
    }
  }
  async finish(session: Session) {
    return this.transaction('rw', this.profiles, this.sessions, async () => {
      if (!await this.profiles.get(session.profileId) || await this.sessions.get(session.id)) return
      await this.sessions.add(session)
    })
  }
  async clearHistory(profileId: string) {
    await this.transaction('rw', this.answers, this.sessions, this.progress, async () => {
      for (const table of [this.answers, this.sessions, this.progress]) await table.where('profileId').equals(profileId).delete()
    })
  }
  async backup() {
    return this.transaction('r', this.profiles, this.answers, this.sessions, async () => ({
      version: 1 as const, profiles: await this.profiles.toArray(), answers: await this.answers.toArray(), sessions: await this.sessions.toArray(),
    }))
  }
  async restore(data: Backup) {
    await this.transaction('rw', this.profiles, this.answers, this.sessions, this.progress, async () => {
      for (const table of [this.answers, this.sessions, this.progress, this.profiles]) await table.clear()
      await this.profiles.bulkAdd(data.profiles)
      for (const answer of [...data.answers].sort((a, b) => a.at.localeCompare(b.at))) await this.addAnswer(answer)
      await this.sessions.bulkAdd(data.sessions)
    })
  }
}
const backupSchema = z.object({
  version: z.literal(1), profiles: z.array(profileSchema).min(1), answers: z.array(answerSchema), sessions: z.array(sessionSchema),
}).superRefine((data, ctx) => {
  const profiles = new Set(data.profiles.map(p => p.id))
  for (const list of [data.profiles, data.answers, data.sessions]) {
    if (new Set(list.map(row => row.id)).size !== list.length) ctx.addIssue({ code: 'custom', message: 'duplicate ID' })
  }
  const sessions = new Map(data.sessions.map(s => [s.id, s]))
  for (const row of [...data.answers, ...data.sessions]) {
    if (!profiles.has(row.profileId)) ctx.addIssue({ code: 'custom', message: 'missing profile' })
    if ('sessionId' in row && sessions.has(row.sessionId) && sessions.get(row.sessionId)?.profileId !== row.profileId)
      ctx.addIssue({ code: 'custom', message: 'session belongs to another profile' })
  }
})
export type Backup = z.infer<typeof backupSchema>
export const parseBackup = (text: string) => backupSchema.parse(JSON.parse(text))
export const db = new MusicDatabase()
export { MusicDatabase }

export function reviewPriority(rows: CardProgress[], now = Date.now()) {
  if (!rows.length) return 1
  if (rows.some(row => row.lastResult === 'incorrect')) return 4
  if (rows.some(row => row.attempts > 0 && row.correctCount / row.attempts < 0.7)) return 3
  if (rows.some(row => row.nextReviewAt && Date.parse(row.nextReviewAt) <= now)) return 2
  return 0
}
export function groupProgress(rows: CardProgress[]) {
  const grouped = new Map<string, CardProgress[]>()
  for (const row of rows) grouped.set(row.cardId, [...(grouped.get(row.cardId) ?? []), row])
  return grouped
}
export type CategoryCount = Record<Category, number>
