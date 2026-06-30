import { create } from 'zustand';
import { persist } from 'zustand/middleware';

// [수정] 'google-genai' 추가
export type ApiService =
    | 'youtube'
    | 'openai'
    | 'anthropic'
    | 'z-image-turbo'
    | 'nanobanana'
    | 'inworld-tts'
    | 'seedance-v1'
    | 'ghat-gpt-5-nano'
    | 'google-genai'; // ✅ 추가됨

export interface ApiKey {
    id: string;
    service: ApiService;
    name: string;
    key: string;
    isActive: boolean;
}

interface SettingsStore {
    apiKeys: ApiKey[];
    addKey: (key: Omit<ApiKey, 'id' | 'isActive'>) => void;
    removeKey: (id: string) => void;
    setActiveKey: (id: string) => void;
    getKey: (service: ApiService) => string | undefined;
}

export const useSettingsStore = create<SettingsStore>()(
    persist(
        (set, get) => ({
            apiKeys: [],
            addKey: (key) => set((state) => ({
                apiKeys: [...state.apiKeys, { ...key, id: crypto.randomUUID(), isActive: true }]
            })),
            removeKey: (id) => set((state) => ({
                apiKeys: state.apiKeys.filter((k) => k.id !== id)
            })),
            setActiveKey: (id) => set((state) => ({
                apiKeys: state.apiKeys.map((k) => ({
                    ...k,
                    isActive: k.id === id ? true : k.service === k.service ? false : k.isActive
                }))
            })),
            getKey: (service) => {
                const keys = get().apiKeys.filter(k => k.service === service);
                return keys.length > 0 ? keys[0].key : undefined;
            }
        }),
        {
            name: 'settings-storage',
        }
    )
);