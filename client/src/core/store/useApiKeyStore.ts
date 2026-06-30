import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';

export type ApiKeyType = 'YOUTUBE' | 'OTHER';

export interface ApiKey {
    id: string;
    name: string;
    key: string;
    type: ApiKeyType;
    createdAt: string;
}

interface ApiKeyStore {
    keys: ApiKey[];
    activeKeyId: string | null;

    addKey: (key: Omit<ApiKey, 'id' | 'createdAt'>) => void;
    removeKey: (id: string) => void;
    setActiveKey: (id: string | null) => void;
    getActiveKey: () => string | undefined;
}

export const useApiKeyStore = create<ApiKeyStore>()(
    persist(
        (set, get) => ({
            keys: [],
            activeKeyId: null,

            addKey: (newKey) =>
                set((state) => ({
                    keys: [
                        ...state.keys,
                        {
                            ...newKey,
                            id: crypto.randomUUID(),
                            createdAt: new Date().toISOString(),
                        },
                    ],
                })),

            removeKey: (id) =>
                set((state) => ({
                    keys: state.keys.filter((k) => k.id !== id),
                    activeKeyId: state.activeKeyId === id ? null : state.activeKeyId,
                })),

            setActiveKey: (id) => set({ activeKeyId: id }),

            getActiveKey: () => {
                const state = get();
                return state.keys.find((k) => k.id === state.activeKeyId)?.key;
            },
        }),
        {
            name: 'api-key-storage',
            storage: createJSONStorage(() => localStorage),
            onRehydrateStorage: () => (state) => {
                const envKey = import.meta.env.VITE_YOUTUBE_API_KEY;
                if (state && state.keys.length === 0 && envKey) {
                    state.addKey({
                        name: 'Default Env Key',
                        key: envKey,
                        type: 'YOUTUBE',
                    });
                }
            }
        }
    )
);
