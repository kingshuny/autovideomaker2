import { create } from 'zustand';
import { persist, createJSONStorage, StateStorage } from 'zustand/middleware';
import { Project, Cut, ProjectConfig } from '@/types/maker';
import { get, set, del } from 'idb-keyval'; // ★ 추가

// 1. [추가] IndexedDB 전용 스토리지 엔진 (로직 유지용)
const idbRawStorage: PersistStorage<any> = {
    getItem: async (name: string) => {
        const value = await get(name);
        if (!value) return null;

        // 💡 [호환성 가드] 기존에 문자열(createJSONStorage)로 저장되어 있던 과거 데이터도 살려냅니다.
        if (typeof value === 'string') {
            try { return JSON.parse(value); }
            catch { return null; }
        }
        return value; // 새 방식으로 저장된 순수 객체 반환
    },
    setItem: async (name: string, value: any) => {
        // 🚀 JSON.stringify를 생략하고, Zustand의 객체(value)를 통째로 IndexedDB에 꽂아 넣습니다.
        // 이로써 RangeError(문자열 길이 초과)가 원천적으로 차단됩니다.
        await set(name, value);
    },
    removeItem: async (name: string) => {
        await del(name);
    },
};
// const idbStorage: StateStorage = {
//     getItem: async (name: string): Promise<string | null> => {
//         const value = await get(name);
//         return value || null;
//     },
//     setItem: async (name: string, value: string): Promise<void> => {
//         await set(name, value); // 로컬스토리지 5MB 제한 돌파
//     },
//     removeItem: async (name: string): Promise<void> => {
//         await del(name);
//     },
// };

export interface StyleDef {
    id: string;
    name: string;
    prompt: string;
    imageUrl?: string;
}

export interface VoiceDef {
    id: string;
    name: string;
    gender: 'male' | 'female';
    lang: string;
    previewUrl?: string;
}

interface MakerStore {
    projects: Project[];
    currentProjectId: string | null;
    project: Project | null;
    customStyles: StyleDef[];
    addCustomStyle: (style: StyleDef) => void;
    deleteCustomStyle: (id: string) => void;
    customVoices: VoiceDef[];
    addCustomVoice: (voice: VoiceDef) => void;
    deleteCustomVoice: (id: string) => void;
    createProject: () => string;
    deleteProject: (id: string) => void;
    setCurrentProject: (id: string) => void;
    updateProjectConfig: (config: Partial<ProjectConfig>) => void;
    setCuts: (cuts: Cut[]) => void;
    activeStep: number;
    setActiveStep: (step: number) => void;
    isAutopilot: boolean;
    setAutopilot: (status: boolean) => void;
    setFinalVideoUrl: (url: string) => void;
    reset: () => void;
}

const DEFAULT_CONFIG: ProjectConfig = {
    ratio: '16:9',
    stylePrompt: '',
    styleImages: [],
    voiceId: 'ko-KR-Standard-A',
    imageModel: 'stable-diffusion',
    videoModel: 'runway-gen-2',
    videoResolution: '480',
    videoMode: 'lite',
    subtitles: true
};

export const useMakerStore = create<MakerStore>()(
    persist(
        (set, get) => ({
            projects: [],
            currentProjectId: null,
            project: null,
            activeStep: 1,
            isAutopilot: false,

            customStyles: [],
            addCustomStyle: (style) => set((state) => ({ customStyles: [...state.customStyles, style] })),
            deleteCustomStyle: (id) => set((state) => ({ customStyles: state.customStyles.filter(s => s.id !== id) })),

            customVoices: [],
            addCustomVoice: (voice) => set((state) => ({ customVoices: [...state.customVoices, voice] })),
            deleteCustomVoice: (id) => set((state) => ({ customVoices: state.customVoices.filter(v => v.id !== id) })),

            createProject: () => {
                const newProject: Project = {
                    id: crypto.randomUUID(),
                    title: 'New Project',
                    status: 'draft',
                    config: { ...DEFAULT_CONFIG },
                    cuts: [],
                    updatedAt: new Date().toISOString()
                };

                set((state) => ({
                    projects: [newProject, ...state.projects],
                    currentProjectId: newProject.id,
                    project: newProject,
                    activeStep: 1
                }));
                return newProject.id;
            },

            deleteProject: (id) => set((state) => ({
                projects: state.projects.filter(p => p.id !== id),
                project: state.currentProjectId === id ? null : state.project,
                currentProjectId: state.currentProjectId === id ? null : state.currentProjectId
            })),

            setCurrentProject: (id) => {
                const state = get();
                const found = state.projects.find(p => p.id === id);
                if (found) {
                    set({ currentProjectId: id, project: found, activeStep: 1 });
                }
            },

            updateProjectConfig: (config) => set((state) => {
                if (!state.project) return {};
                const updatedProject = {
                    ...state.project,
                    config: { ...state.project.config, ...config },
                    updatedAt: new Date().toISOString()
                };
                const updatedProjects = state.projects.map(p =>
                    p.id === updatedProject.id ? updatedProject : p
                );
                return { project: updatedProject, projects: updatedProjects };
            }),

            setCuts: (cuts) => set((state) => {
                if (!state.project) return {};
                const updatedProject = {
                    ...state.project,
                    cuts,
                    updatedAt: new Date().toISOString()
                };
                const updatedProjects = state.projects.map(p =>
                    p.id === updatedProject.id ? updatedProject : p
                );
                return { project: updatedProject, projects: updatedProjects };
            }),

            setActiveStep: (step) => set({ activeStep: step }),
            setAutopilot: (status) => set({ isAutopilot: status }),
            setFinalVideoUrl: (url) => set((state) => {
                if (!state.project) return {};
                const updatedProject = { ...state.project, finalVideoUrl: url, status: 'completed' as const };
                return {
                    project: updatedProject,
                    projects: state.projects.map(p => p.id === updatedProject.id ? updatedProject : p)
                };
            }),
            reset: () => set({ project: null, currentProjectId: null, activeStep: 1, isAutopilot: false }),
        }),
        {
            name: 'maker-storage',
            // storage: createJSONStorage(() => idbStorage),
            storage: idbRawStorage,
            partialize: (state) => ({
                projects: state.projects,
                currentProjectId: state.currentProjectId,
                project: state.project,
                customStyles: state.customStyles,
                customVoices: state.customVoices,
                activeStep: state.activeStep,
                isAutopilot: state.isAutopilot,
            }),
            // ★ 아래 내용을 추가하세요 (앱 로드 시 null 데이터를 즉시 박멸합니다)
            onRehydrateStorage: () => (state) => {
                if (state && state.projects) {
                    // null인 프로젝트를 필터링해서 정상적인 것만 남깁니다.
                    const cleanProjects = state.projects.filter(p => p !== null);

                    if (cleanProjects.length !== state.projects.length) {
                        state.projects = cleanProjects;
                        // 현재 선택된 프로젝트가 null이면 초기화
                        if (state.project === null && state.currentProjectId) {
                            state.currentProjectId = null;
                        }
                        console.log(`🧹 [System] 좀비 데이터 ${state.projects.length - cleanProjects.length}개를 청소했습니다.`);
                    }
                }
            },
        }
    )
);