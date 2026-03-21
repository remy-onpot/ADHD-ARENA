import { StateCreator } from 'zustand';

export interface UserPreferences {
  defaultMaxTurns: number;
  autoScroll: boolean;
  soundEnabled: boolean;
  compactMode: boolean;
  showTimestamps: boolean;
}

export interface UserSlice {
  // State
  userId: string | null;
  userName: string | null;
  preferences: UserPreferences;
  
  // Actions
  setUser: (id: string, name: string) => void;
  clearUser: () => void;
  updatePreferences: (preferences: Partial<UserPreferences>) => void;
  resetPreferences: () => void;
}

const defaultPreferences: UserPreferences = {
  defaultMaxTurns: 10,
  autoScroll: true,
  soundEnabled: false,
  compactMode: false,
  showTimestamps: true,
};

export const createUserSlice: StateCreator<UserSlice> = (set) => ({
  // Initial state
  userId: null,
  userName: null,
  preferences: { ...defaultPreferences },
  
  // Actions
  setUser: (id, name) => set({ userId: id, userName: name }),
  
  clearUser: () => set({ userId: null, userName: null }),
  
  updatePreferences: (newPreferences) => set((state) => ({
    preferences: { ...state.preferences, ...newPreferences },
  })),
  
  resetPreferences: () => set({ preferences: { ...defaultPreferences } }),
});
