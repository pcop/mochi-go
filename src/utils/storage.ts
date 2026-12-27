import type { AudioSettings } from '../audio/soundEngine';
import type { MentorTipId } from '../data/mentorTips';
import type { AIDifficulty, GameMode, GameState, StoneColor } from '../engine/types';

const STORAGE_KEY = 'mochi_go_v1';

export interface AppPreferences {
  audio: AudioSettings;
  showAllLiberties: boolean;
  showTerritory: boolean;
  showPotentialLinks: boolean;
  autoHint: boolean;
  pvpAssistEnabled: boolean;
  confirmTapMode: boolean;
}

export interface SavedSession {
  gameState: GameState;
  mode: GameMode;
  difficulty: AIDifficulty;
  playerColor: StoneColor;
}

export interface PersistedData {
  preferences: AppPreferences;
  completedTutorials: string[];
  seenTips: MentorTipId[];
  savedSession: SavedSession | null;
}

export const DEFAULT_PREFERENCES: AppPreferences = {
  audio: {
    bgmVolume: 0.35,
    sfxVolume: 0.72,
    bgmMuted: false,
    sfxMuted: false,
  },
  showAllLiberties: false,
  showTerritory: false,
  showPotentialLinks: true,
  autoHint: false,
  pvpAssistEnabled: false,
  confirmTapMode: false,
};

export function loadPersistedData(): PersistedData {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return {
        preferences: { ...DEFAULT_PREFERENCES, audio: { ...DEFAULT_PREFERENCES.audio } },
        completedTutorials: [],
        seenTips: [],
        savedSession: null,
      };
    }
    const parsed = JSON.parse(raw) as Partial<PersistedData>;
    const mergedPrefs: AppPreferences = {
      ...DEFAULT_PREFERENCES,
      ...(parsed.preferences ?? {}),
      audio: {
        ...DEFAULT_PREFERENCES.audio,
        ...(parsed.preferences?.audio ?? {}),
      },
    };
    return {
      preferences: mergedPrefs,
      completedTutorials: Array.isArray(parsed.completedTutorials) ? parsed.completedTutorials : [],
      seenTips: Array.isArray(parsed.seenTips) ? parsed.seenTips : [],
      savedSession: parsed.savedSession ?? null,
    };
  } catch {
    return {
      preferences: { ...DEFAULT_PREFERENCES, audio: { ...DEFAULT_PREFERENCES.audio } },
      completedTutorials: [],
      seenTips: [],
      savedSession: null,
    };
  }
}

export function savePersistedData(data: PersistedData): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota or private browsing errors
  }
}
