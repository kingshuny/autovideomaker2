// store/useSettingsStore.ts (예시)
import { create } from "zustand";

export type ApiService =
  | "youtube"
  | "openai"
  | "anthropic"
  | "z-image-turbo"
  | "inworld-tts"
  | "seedance-v1"
  | "ghat-gpt-5-nano"
  | "google-genai"
  | string;

interface SettingsStore {
  apiKeys: any[];
  // 🚨 새롭게 추가될 백엔드 통신 함수들
  fetchKeysFromServer: () => Promise<void>;
  addKeyToServer: (newKey: any) => Promise<void>;
  removeKeyFromServer: (id: string) => Promise<void>;
}

export const useSettingsStore = create<SettingsStore>((set) => ({
  apiKeys: [],

  // 1. [초기 로딩] 백엔드에서 키 목록 싹 다 가져오기
  fetchKeysFromServer: async () => {
    try {
      const res = await fetch("/api/keys"); // 사장님의 백엔드 주소
      const data = await res.json();
      set({ apiKeys: data }); // 가져와서 Zustand 장바구니에 덮어쓰기!
    } catch (error) {
      console.error("🚨 서버에서 키를 못 가져왔습니다.");
    }
  },

  // 2. [추가] 백엔드 DB에 먼저 쑤셔넣고, 성공하면 Zustand 업데이트
  addKeyToServer: async (newKey) => {
    try {
      const res = await fetch("/api/keys", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(newKey),
      });
      const savedKey = await res.json(); // 백엔드가 DB에 넣고 ID까지 붙여서 돌려준 진짜 데이터

      // Zustand 장바구니에 방금 저장된 진짜 데이터를 추가
      set((state) => ({ apiKeys: [...state.apiKeys, savedKey] }));
      alert("✅ API 키가 안전하게 금고에 저장되었습니다!");
    } catch (error) {
      alert("🚨 서버 저장 실패! 키를 다시 확인하세요.");
    }
  },

  // 3. [삭제] 백엔드 DB에서 날려버리고, 성공하면 Zustand에서도 삭제
  removeKeyFromServer: async (id) => {
    try {
      await fetch(`/api/keys/${id}`, { method: "DELETE" });
      set((state) => ({ apiKeys: state.apiKeys.filter((k) => k.id !== id) }));
    } catch (error) {
      alert("🚨 서버에서 삭제 실패!");
    }
  },
}));
