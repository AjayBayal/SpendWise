import { create } from 'zustand';
import type { ExpenseSuggestion } from '../domain/assisted';
import { markNotifications, notificationGroups, type NotificationGroup } from '../domain/demo';
import { finance } from '../repositories/fixtures';

type Service = 'gmail' | 'bills';
type Services = Record<Service, { enabled: boolean; checked?: string }>;
type Draft = ExpenseSuggestion & { id: string; source: 'Assistant' | 'Voice' };
type DemoState = {
  active: boolean; session: 'guest' | 'mock'; generation: number;
  draft?: Draft; read: ReadonlySet<string>; notifications: readonly NotificationGroup[];
  services: Services; privatePreview: boolean; resetComplete: boolean;
  enter: (session?: DemoState['session']) => void; logout: () => void; reset: () => void;
  setDraft: (draft?: Draft) => void;
  markRead: (ids: readonly string[]) => void;
  toggleNotifications: (group: NotificationGroup) => void;
  setService: (service: Service, state: Services[Service]) => void;
  setPrivatePreview: (enabled: boolean) => void; dismissResetNotice: () => void;
};

const initialServices = (): Services => ({ gmail: { enabled: false }, bills: { enabled: false } });
const initialDemo = () => ({ draft: undefined, read: new Set<string>(), notifications: notificationGroups,
  services: initialServices(), privatePreview: true, resetComplete: false });

export const createDemoStore = (resetFinance: () => void) => create<DemoState>(set => ({
  ...initialDemo(), active: false, session: 'guest', generation: 0,
  enter: (session = 'guest') => set({ active: true, session }),
  logout: () => set(state => ({ ...initialDemo(), active: false, session: 'guest', generation: state.generation + 1 })),
  reset() {
    resetFinance();
    set(state => ({ ...initialDemo(), generation: state.generation + 1, resetComplete: true }));
  },
  setDraft: draft => set({ draft }),
  markRead: ids => set(state => ({ read: markNotifications(state.read, ids) })),
  toggleNotifications: group => set(state => ({ notifications: state.notifications.includes(group) ?
    state.notifications.filter(value => value !== group) : [...state.notifications, group] })),
  setService: (service, value) => set(state => ({ services: { ...state.services, [service]: value } })),
  setPrivatePreview: privatePreview => set({ privatePreview }),
  dismissResetNotice: () => set({ resetComplete: false }),
}));

export const useDemo = createDemoStore(finance.resetDemo);
