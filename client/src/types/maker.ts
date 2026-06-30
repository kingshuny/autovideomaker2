export type AspectRatio = '16:9' | '9:16' | '1:1';
export type VideoResolution = '480p' | '720p' | '1080p';
export type VideoModel = 'runway-gen-2' | 'pika-labs' | 'luma-dream-machine';

export interface ProjectConfig {
    ratio: AspectRatio;
    stylePrompt: string;
    styleImages: string[]; // URLs of uploaded reference images
    voiceId: string;
    imageModel: 'dalle-3' | 'midjourney' | 'stable-diffusion';
    videoModel: VideoModel;
    videoResolution: VideoResolution;
    videoMode: 'lite' | 'pro';
    subtitles: boolean;
}

export interface Cut {
    id: string;
    script: string;
    prompt: string; // Image prompt (English)
    duration: number; // Estimated duration based on voice

    // Assets
    audioUrl?: string;
    imageUrl?: string;
    videoUrl?: string;

    // Status
    status: 'idle' | 'generating_voice' | 'generating_image' | 'generating_video' | 'complete' | 'error';
}

export interface Project {
    id: string;
    title: string;
    status: 'draft' | 'generating' | 'completed' | 'failed';
    config: ProjectConfig;
    cuts: Cut[];
    updatedAt: string;
    finalVideoUrl?: string;
}

export interface AutopilotConfig {
    enabled: boolean;
    autoRender: boolean;
}
