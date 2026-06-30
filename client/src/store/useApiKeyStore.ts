import { create } from "zustand";
import { persist } from "zustand/middleware";

// 1. 사장님의 조종석에 들어갈 API 키 카테고리 명세서
interface ApiKeyStore {
  imageKey: string;
  videoKey: string;
  audioKey: string;
  otherKey: string;

  // 2. 각 키를 업데이트하는 직관적인 함수들
  setImageKey: (key: string) => void;
  setVideoKey: (key: string) => void;
  setAudioKey: (key: string) => void;
  setOtherKey: (key: string) => void;
}

// 3. 브라우저 하드디스크(localStorage)에 영구 박제하는 상태 저장소
export const useApiKeyStore = create<ApiKeyStore>()(
  persist(
    (set) => ({
      // 초기값은 모두 빈칸
      imageKey: "",
      videoKey: "",
      audioKey: "",
      otherKey: "",

      // 사장님이 화면에서 입력칸(Input)에 타이핑할 때마다 실행될 함수들
      setImageKey: (key) => set({ imageKey: key }),
      setVideoKey: (key) => set({ videoKey: key }),
      setAudioKey: (key) => set({ audioKey: key }),
      setOtherKey: (key) => set({ otherKey: key }),
    }),
    {
      name: "v2-api-keys", // 로컬 스토리지에 저장될 이름 (F5 방어막)
    },
  ),
);
