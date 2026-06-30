import axios, { type AxiosInstance } from "axios";
import { useApiKeyStore } from "@/core/store/useApiKeyStore";

export const createApiClient = (
  baseUrl: string,
  serviceType: "YOUTUBE" | "OPENAI" | "ELEVENLABS" | "RUNWAY" = "YOUTUBE",
): AxiosInstance => {
  const instance = axios.create({
    baseURL: baseUrl,
    headers: {
      "Content-Type": "application/json",
    },
  });

  instance.interceptors.request.use(
    (config) => {
      const store = useApiKeyStore.getState();
      let activeKey = store.getActiveKey();

      // Fallback to Env var if no active key is selected
      if (!activeKey) {
        activeKey = import.meta.env.VITE_YOUTUBE_API_KEY;
      }

      if (serviceType === "YOUTUBE" && activeKey) {
        config.params = { ...config.params, key: activeKey };
      } else if (serviceType === "YOUTUBE" && !activeKey) {
        console.warn(
          "⚠️ [API Warning] No active YouTube API Key found. Please check .env or Settings.",
        );
      }

      if (serviceType !== "YOUTUBE" && activeKey) {
        config.headers["Authorization"] = `Bearer ${activeKey}`;
      }

      return config;
    },
    (error) => {
      return Promise.reject(error);
    },
  );

  return instance;
};

export const youtubeClient = createApiClient(
  "https://www.googleapis.com/youtube/v3",
  "YOUTUBE",
);
