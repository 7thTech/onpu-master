import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import type { Mode } from './database'

export type Preferences = {
  volume: number; effects: boolean; speech: boolean; autoSpeak: boolean; language: 'jp' | 'en' | 'both';
  count: number; latency: number; theme: string;
}
export const defaults: Preferences = { volume: 70, effects: true, speech: true, autoSpeak: false, language: 'both', count: 10, latency: 0, theme: 'lilac' }
type State = {
  profileId: string; settings: Record<string, Preferences>; previous: Record<string, Mode>;
  select: (id: string) => void; update: (id: string, prefs: Partial<Preferences>) => void; remember: (id: string, mode: Mode) => void;
}
export const usePreferences = create<State>()(persist(
  set => ({
    profileId: 'local', settings: {}, previous: {},
    select: profileId => set({ profileId }),
    update: (id, prefs) => set(state => ({ settings: { ...state.settings, [id]: { ...(state.settings[id] ?? defaults), ...prefs } } })),
    remember: (id, mode) => set(state => ({ previous: { ...state.previous, [id]: mode } })),
  }),
  { name: 'onpu-preferences', storage: createJSONStorage(() => localStorage) },
))
