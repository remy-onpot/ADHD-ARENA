import { create } from 'zustand';
import { devtools, persist } from 'zustand/middleware';
import { createChatSlice, ChatSlice } from './slices/chat-slice';
import { createUISlice, UISlice } from './slices/ui-slice';
import { createUserSlice, UserSlice } from './slices/user-slice';

export type RootStore = ChatSlice & UISlice & UserSlice;

export const useStore = create<RootStore>()(
  devtools(
    persist(
      (...args) => ({
        ...createChatSlice(...args),
        ...createUISlice(...args),
        ...createUserSlice(...args),
      }),
      {
        name: 'adhd-learning-arena',
        partialize: (state) => ({
          // Only persist user preferences and settings, not transient state
          theme: state.theme,
          preferences: state.preferences,
          isSidebarOpen: state.isSidebarOpen,
          // Don't persist events - fetch from server
          // Don't persist activeSessionId - let user start fresh
        }),
      }
    ),
    { name: 'ADHD Learning Arena' }
  )
);

// Selector hooks for better performance
export const useChatStore = () => useStore((state) => ({
  activeSessionId: state.activeSessionId,
  isProcessing: state.isProcessing,
  currentTurn: state.currentTurn,
  maxTurns: state.maxTurns,
  setActiveSession: state.setActiveSession,
  setProcessing: state.setProcessing,
  setTurnInfo: state.setTurnInfo,
  addEvent: state.addEvent,
  getCurrentSessionEvents: state.getCurrentSessionEvents,
}));

export const useUIStore = () => useStore((state) => ({
  toasts: state.toasts,
  isSidebarOpen: state.isSidebarOpen,
  theme: state.theme,
  addToast: state.addToast,
  removeToast: state.removeToast,
  toggleSidebar: state.toggleSidebar,
  setTheme: state.setTheme,
}));

export const useUserStore = () => useStore((state) => ({
  userId: state.userId,
  userName: state.userName,
  preferences: state.preferences,
  setUser: state.setUser,
  updatePreferences: state.updatePreferences,
}));
