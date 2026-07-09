import fs from "fs"
import path from "path"
import axios from "axios"
import { GoogleGenerativeAI } from "@google/generative-ai"
import OpenAI from "openai"
import pLimit from "p-limit"
import prisma from "../config/prisma"
import mime from "mime"
import { GoogleGenAI } from "@google/genai"
import { execSync } from "child_process" // FFmpeg 명령 실행용

const CLOUD_NAME = "dl36niqmy"
const UPLOAD_PRESET = "imgpreset"

// =====================================================================
// 🛠️ 유틸: 앞뒤 무음(Silence) 균등 패딩 삽입 (사장님 센터링 로직)
// =====================================================================

const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

function formatSrtTime(ms: number): string {
    const date = new Date(ms)
    const hours = String(date.getUTCHours()).padStart(2, "0")
    const minutes = String(date.getUTCMinutes()).padStart(2, "0")
    const seconds = String(date.getUTCSeconds()).padStart(2, "0")
    const milliseconds = String(date.getUTCMilliseconds()).padStart(3, "0")
    return `${hours}:${minutes}:${seconds},${milliseconds}`
}

// 🚨 사장님의 Gemini API 키 (반드시 .env 파일에 GEMINI_API_KEY 가 있어야 합니다)
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY1 || "")
const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY || "" })
const ai = new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY1 || "",
})

const API_KEYS = [
    process.env.GEMINI_API_KEY1,
    process.env.GEMINI_API_KEY2,
    process.env.GEMINI_API_KEY3,
    process.env.GEMINI_API_KEY4,
    process.env.GEMINI_API_KEY5,
    process.env.GEMINI_API_KEY6,
    process.env.GEMINI_API_KEY7,
    process.env.GEMINI_API_KEY8,
].filter(Boolean)

let currentKeyIndex = 0

// 🔥 핵심: 키 자동 회전 TTS 호출 함수
async function generateTTSWithRotation(fullText: string) {
    const maxAttempts = API_KEYS.length

    for (let attempt = 0; attempt < maxAttempts; attempt++) {
        const apiKey = API_KEYS[currentKeyIndex]
        const ai = new GoogleGenAI({
            apiKey,
            httpOptions: { timeout: 3600000 },
        })

        try {
            console.log(
                `🔑 key ${currentKeyIndex} 시도 (텍스트 ${fullText.length}자)`,
            )

            for (let retry = 0; retry < 3; retry++) {
                try {
                    console.log(
                        `   📡 API 호출 시작... (${new Date().toISOString()})`,
                    )

                    const response = await ai.models.generateContentStream({
                        model: "gemini-3.1-flash-tts-preview",
                        config: {
                            responseModalities: ["audio"],
                            speechConfig: {
                                voiceConfig: {
                                    prebuiltVoiceConfig: {
                                        voiceName: "Zubenelgenubi",
                                    },
                                },
                            },
                        },
                        contents: [
                            {
                                role: "user",
                                parts: [{ text: fullText }],
                            },
                        ],
                    })

                    console.log(`   📡 스트림 연결됨, 청크 수신 시작...`)

                    let audioBuffer = Buffer.alloc(0)
                    let mimeType = ""
                    let chunkCount = 0

                    for await (const chunk of response) {
                        chunkCount++
                        const part = chunk?.candidates?.[0]?.content?.parts?.[0]

                        if (part?.inlineData?.data) {
                            audioBuffer = Buffer.concat([
                                audioBuffer,
                                Buffer.from(part.inlineData.data, "base64"),
                            ])

                            if (!mimeType && part.inlineData.mimeType) {
                                mimeType = part.inlineData.mimeType
                            }
                        }

                        // 10청크마다 진행 로그
                        if (chunkCount % 10 === 0) {
                            console.log(
                                `   📦 ${chunkCount}청크 수신 (${(audioBuffer.length / 1024).toFixed(0)}KB)`,
                            )
                        }
                    }

                    console.log(
                        `   📦 수신 완료: 총 ${chunkCount}청크, ${(audioBuffer.length / 1024).toFixed(0)}KB`,
                    )

                    if (audioBuffer.length < 1000) {
                        throw new Error("오디오 생성 실패 (크기 부족)")
                    }

                    console.log(`✅ 성공 key ${currentKeyIndex}`)
                    return { audioBuffer, mimeType }
                } catch (streamErr: any) {
                    console.error(
                        `   ❌ 스트림 에러: ${streamErr.message} (status: ${streamErr?.status || "없음"})`,
                    )

                    if (
                        streamErr?.status === 503 ||
                        String(streamErr).includes("UNAVAILABLE")
                    ) {
                        console.warn(`   ⚠️ 503 → 30초 대기 (${retry + 1}/3)`)
                        await new Promise((r) => setTimeout(r, 30000))
                        continue
                    }
                    throw streamErr
                }
            }

            throw new Error("503 3회 연속 실패")
        } catch (e: any) {
            console.error(`   ❌ key ${currentKeyIndex} 실패: ${e.message}`)

            if (e?.status === 429 || String(e).includes("RESOURCE_EXHAUSTED")) {
                console.log(`   ⚠️ key ${currentKeyIndex} 쿼터 초과 → 다음 키`)
                currentKeyIndex = (currentKeyIndex + 1) % API_KEYS.length
                continue
            }
            throw e
        }
    }

    throw new Error("❌ 모든 키 실패")
}
// =====================================================================
// 🚀 [메인 통제실] 공장 전체를 순차적으로 지휘하는 오케스트레이터
// =====================================================================
export async function runVideoFactory(projectId: number) {
    try {
        console.log(
            `\n🏭 [프로젝트 ${projectId}] 비디오 공장 메인 전원 ON! (스마트 재가동 모드)`,
        )

        await prisma.project.update({
            where: { id: projectId },
            data: { status: "PROCESSING" },
        })

        // 🔍 [상태 진단] 현재 어디까지 진행되었는지 파악
        const project = await prisma.project.findUnique({
            where: { id: projectId },
            include: { scenes: true, localizations: true },
        })

        if (!project) throw new Error("프로젝트를 찾을 수 없습니다.")
        // 설정된 타겟 언어 파악
        const renderingConfig = JSON.parse(
            (project.renderingConfig as string) || "{}",
        )
        const targetLangs: string[] = renderingConfig.exportLanguages || ["ko"]

        const hasScenes = project.scenes.length > 0
        const hasAllPrompts =
            hasScenes && project.scenes.every((s) => !!s.imagePrompt)
        const hasAllImages =
            hasScenes && project.scenes.every((s) => !!s.imageUrl)
        const hasAllVideos =
            hasScenes && project.scenes.every((s) => !!s.videoUrl)
        const hasAudioSync =
            hasScenes && project.scenes.every((s) => s.endMs > 0)

        // 🚀 [NEW] 4공정 패스 조건: 타겟 언어 개수만큼 비디오(videoUrl)와 자막(subtitleUrl)이 전부 DB에 있는가?
        const completedLocalizations = project.localizations.filter(
            (loc) => loc.videoUrl && loc.subtitleUrl,
        )
        const hasAllFinalRenders =
            completedLocalizations.length >= targetLangs.length
        // ✂️ [1공정] 작두 컷팅
        if (!hasScenes) {
            await step1_cutScripts(projectId)
        } else {
            console.log(
                `⏩ [1공정 PASS] 이미 분할된 씬이 존재합니다. 건너뜁니다.`,
            )
        }

        // 🎨 [2공정] 영문 프롬프트 추출
        if (!hasAllPrompts) {
            await step2_generateVisualPrompts(projectId)
        } else {
            console.log(
                `⏩ [2공정 PASS] 영문 프롬프트가 모두 존재합니다. 건너뜁니다.`,
            )
        }

        // 🖼️ [3-1공정] 이미지 생성
        if (!hasAllImages) {
            await step3_1_generateImages(projectId)
        } else {
            console.log(
                `⏩ [3공정-1 PASS] 모든 이미지가 이미 생성되었습니다. 건너뜁니다.`,
            )
        }

        // 🎬 [3-3공정] 비디오 생성 (I2V) - 이미지 생성 직후에 배치
        if (!hasAllVideos) {
            await step3_3_generateVideosFromImages(projectId)
        } else {
            console.log(
                `⏩ [3공정-3 PASS] 모든 비디오(MP4)가 이미 생성되었습니다. 건너뜁니다.`,
            )
        }

        // 🎙️ [3-2공정] TTS + Whisper 정밀 씽크
        if (!hasAudioSync) {
            await step3_2_generateTTSAndPrecisionSync(projectId)
        } else {
            console.log(
                `⏩ [3공정-2 PASS] 통짜 오디오 및 씽크 매핑이 이미 완료되었습니다. 건너뜁니다.`,
            )
        }

        // 📦 [4공정] 최종 렌더링 및 자막 추출
        if (!hasAllFinalRenders) {
            await step4_renderFinalVideoAndSubtitles(projectId)
        } else {
            console.log(
                `⏩ [4공정 PASS] 모든 언어의 최종 비디오 및 자막이 이미 렌더링되었습니다.`,
            )
        }

        // [최종 완료]
        await prisma.project.update({
            where: { id: projectId },
            data: { status: "COMPLETED", progress: 100 },
        })
        console.log(
            `\n🎉 [프로젝트 ${projectId}] 공정 완벽 종료! 영상 합성을 위한 모든 자산 확보 완료.`,
        )
    } catch (error) {
        console.error(
            `\n🔥 [프로젝트 ${projectId}] 공장 가동 중 에러 발생:`,
            error,
        )
        await prisma.project.update({
            where: { id: projectId },
            data: { status: "FAILED" },
        })
    }
}

// =====================================================================
// ✂️ [1공정] 작두 컷팅 (기존 로직 유지)
// =====================================================================
async function step1_cutScripts(projectId: number) {
    console.log(`⏳ [1공정] 작두 컷팅 가동...`)
    try {
        const project = await prisma.project.findUnique({
            where: { id: projectId },
        })

        if (!project || !project.originalText) {
            throw new Error("프로젝트를 찾을 수 없거나 원본 대본이 없습니다.")
        }

        const renderingConfig = JSON.parse(
            (project.renderingConfig as string) || "{}",
        )
        const targetLangs = renderingConfig.exportLanguages || [
            "ko",
            "en",
            "ja",
            "es",
        ]

        const visualConfig = JSON.parse(
            (project.visualConfig as string) || "{}",
        )
        const baseLang = visualConfig.baseLanguage || "ko"

        console.log(
            `⏳ [1공정] 작두 컷팅 및 다국어 동기화 번역 중... (타겟: ${targetLangs.join(", ")})`,
        )

        const model = genAI.getGenerativeModel({
            model: "gemini-2.5-flash",
            generationConfig: {
                temperature: 0.0,
                maxOutputTokens: 65536,
            },
            thinkingConfig: {
                thinkingBudget: 0,
            },
        } as any)

        // ----------------------------------------------------------------
        // 대본 분할: 2000자 이하면 한 방, 초과하면 균등 2등분
        // ----------------------------------------------------------------
        const originalText = project.originalText
        const SPLIT_THRESHOLD = 2000
        let chunks: string[] = []

        if (originalText.length <= SPLIT_THRESHOLD) {
            chunks = [originalText]
        } else {
            const sentences = originalText.match(/[^.!?。]+[.!?。\s]*/g) || [
                originalText,
            ]
            const halfLen = Math.ceil(originalText.length / 2)
            let current = ""

            for (const sentence of sentences) {
                if (current.length >= halfLen && current.length > 0) {
                    chunks.push(current.trim())
                    current = ""
                }
                current += sentence
            }
            if (current.trim()) chunks.push(current.trim())
        }

        console.log(
            `📦 대본 ${originalText.length}자 → ${chunks.length}개 청크`,
        )

        // ----------------------------------------------------------------
        // 청크별 Gemini 호출
        // ----------------------------------------------------------------
        let allScenes: any[] = []
        let sceneIndex = 1

        for (let i = 0; i < chunks.length; i++) {
            const prompt = `
너는 영상 편집 공장의 '정밀 텍스트 재단기'다.
아래 [원본 대본]을 타겟 언어로 번역하고 씬(Scene) 단위로 분할해라.

[원본 대본]
"${chunks[i]}"

[절대 준수 규칙 - 위반 시 시스템 파괴]
1. 원본 훼손 절대 금지 (Strict No-Modification): 기준 언어(${baseLang}) 대사는 사용자가 준 [원본 대본]에서 단 한 글자도, 토씨 하나도 빼거나 더하지 마라. 오직 "어디서 자를지"만 결정해서 원본 그대로를 출력해라.
2. 30자 제약 (Hard Limit): ${baseLang} 기준, 한 씬의 대사는 공백 포함 '최대 30자'를 절대 넘지 마라.
3. 의미 단위 분할: 30자 이내에서 가장 말이 자연스럽게 끊기는 곳(마침표, 쉼표, 띄어쓰기)에서만 잘라라.
4. 줄바꿈 강제 (Line Break): ${baseLang} 글자 수가 15자를 초과하면 시각적 가독성을 위해 가장 자연스러운 위치에 줄바꿈 기호('\\n')를 1회 삽입해라.(경고: 실제 줄바꿈/Enter키를 절대 누르지 마라! 오직 '\\n' 이라는 영문자와 기호를 그대로 텍스트 안에 적어라.)
5. 다국어 동기화 번역: 나머지 언어는 기준 언어(${baseLang})로 잘린 씬의 의미와 길이에 완벽하게 맞춰서 번역해라. 기준 언어 씬이 끝나면 타겟 언어 씬도 의미가 완전히 끝나야 한다.
6. index는 ${sceneIndex}부터 시작해라.

[출력 형식]
반드시 아래 JSON Array 형식으로만 출력해라. 마크다운(\`\`\`json) 절대 금지.
[
  {
    "index": ${sceneIndex},
    ${targetLangs.map((lang: string) => `"${lang}": "..."`).join(",\n    ")}
  }
]
`

            let scenes: any[] | null = null

            for (let attempt = 0; attempt < 2; attempt++) {
                try {
                    const result = await model.generateContent(prompt)
                    const cleanJson = result.response
                        .text()
                        .replace(/```json/g, "")
                        .replace(/```/g, "")
                        .trim()
                    scenes = JSON.parse(cleanJson)
                    break
                } catch (e) {
                    if (attempt === 0) {
                        console.warn(`⚠️ 청크 ${i + 1} 파싱 실패, 재시도...`)
                    } else {
                        throw new Error(
                            `❌ 청크 ${i + 1}/${chunks.length} 파싱 2회 연속 실패: ${e}`,
                        )
                    }
                }
            }

            if (!scenes || scenes.length === 0) {
                throw new Error(
                    `❌ 청크 ${i + 1}에서 씬이 생성되지 않았습니다.`,
                )
            }

            // index 강제 순차 재정렬 (모델이 번호를 틀릴 수 있으므로)
            for (const scene of scenes) {
                scene.index = sceneIndex++
            }

            allScenes.push(...scenes)
            console.log(
                `   ✅ 청크 ${i + 1}/${chunks.length} → ${scenes.length}개 씬 (누적: ${allScenes.length}개)`,
            )
        }

        const sceneSkeletons = allScenes

        console.log(
            `✅ [1공정 완료] 총 ${sceneSkeletons.length}개 씬 분할 성공! DB 저장 시작...`,
        )

        // ----------------------------------------------------------------
        // DB 저장
        // ----------------------------------------------------------------
        for (const scene of sceneSkeletons) {
            const scriptsJson: any = {}
            targetLangs.forEach((lang: string) => {
                scriptsJson[lang] = scene[lang]
            })

            await prisma.scene.create({
                data: {
                    projectId: project.id,
                    index: scene.index,
                    scripts: JSON.stringify(scriptsJson),
                    targetType: "IMAGE",
                },
            })
        }

        console.log(`🎉 프로젝트 ${projectId} 모든 공정(1) 완료!`)
    } catch (error) {
        console.error(`🔥 프로젝트 ${projectId} 실패:`, error)
        await prisma.project.update({
            where: { id: projectId },
            data: { status: "FAILED" },
        })
        throw error
    }
    console.log(`✅ [1공정] 완료`)
}

// =====================================================================
// 🎨 [2공정] 영문 프롬프트 생성 (기존 로직 유지)
// =====================================================================
async function step2_generateVisualPrompts(projectId: number) {
    console.log(`⏳ [2공정] GPT-5-mini 프롬프트 추출...`)
    const project = await prisma.project.findUnique({
        where: { id: projectId },
        include: { scenes: true },
    })

    console.log("project", project)

    if (!project || project.scenes.length === 0) {
        throw new Error("프로젝트가 없거나 1공정 씬 데이터가 없습니다.")
    }

    const gem = await prisma.gem.findUnique({
        where: { id: project.gemId || 0 },
    })

    const artDirectorPrompt =
        gem?.prompt || "Cinematic, high-quality, realistic style."
    const styleName = gem?.name || "Default"

    console.log(`🖌️ 적용된 아트 디렉터: [${styleName}]`)

    const limit = pLimit(10)

    const tasks = project.scenes.map((scene) =>
        limit(async () => {
            const scripts = JSON.parse(scene.scripts as string)
            const baseText = scripts.ko || ""

            const systemPrompt = `
너는 NanoBanana2와 Midjourney를 다루는 세계 최고의 1타 프롬프트 엔지니어다.
아래 [장면 대사]가 말해지는 순간의 '시각적 상황(Visual Scene)'을 상상하여, 이미지 생성기가 완벽하게 알아먹을 수 있는 고품질 영문 프롬프트를 작성해라.

[요구 화풍 (Style)]
"${artDirectorPrompt}"

[절대 규칙]
1. 반드시 영어(English) 키워드로만 작성해라. (문장이 아닌 쉼표로 구분된 단어 나열 방식 선호)
2. 대사를 있는 그대로 번역하지 말고, 상황을 그려라.
3. 요구 화풍에 명시된 화풍과 분위기를 프롬프트 전체에 녹여낼 것.
4. 부연 설명, 마크다운 기호 금지. 오직 생성된 '영문 프롬프트 문자열'만 뱉어라.
      `

            const userPrompt = `[장면 대사]\n"${baseText}"`

            try {
                const response = await openai.chat.completions.create({
                    model: "gpt-5-mini",
                    messages: [
                        { role: "system", content: systemPrompt },
                        { role: "user", content: userPrompt },
                    ],
                    temperature: 1, // 🚨 에러 원인 해결: 최신 모델 규칙에 맞춰 1로 강제 고정!
                })

                const imagePrompt =
                    response.choices[0].message.content?.trim() || ""

                // DB 업데이트
                await prisma.scene.update({
                    where: { id: scene.id },
                    data: { imagePrompt: imagePrompt },
                })

                console.log(`✅ [씬 ${scene.index}] GPT 프롬프트 생성 완료!`)
            } catch (err: any) {
                // 🚨 [핵심] 실패 로그만 찍고 넘어가는 게 아니라, 폭탄을 던져서 메인 엔진을 터뜨립니다!
                console.error(
                    `❌ [씬 ${scene.index}] GPT 생성 실패:`,
                    err?.message || err,
                )
                throw new Error(
                    `씬 ${scene.index} 프롬프트 생성 중 치명적 오류 발생. 전체 공정 중단!`,
                )
            }
        }),
    )

    // Promise.all은 tasks 중 하나라도 throw Error를 뱉으면, 즉시 중단되고 catch로 넘어갑니다.
    await Promise.all(tasks)

    console.log(
        `\n🎉 [2공정 완료] 총 ${project.scenes.length}개 씬의 영문 프롬프트 세팅이 완료되었습니다!`,
    )
}

// =====================================================================
// 🖼️ [3-1공정] 하이브리드 이미지 생성 (z-image & NanoBanana2)
// =====================================================================
async function step3_1_generateImages(projectId: number) {
    console.log(`\n🖼️ [3공정-1] 하이브리드 이미지 생성 엔진 가동...`)
    const project = await prisma.project.findUnique({
        where: { id: projectId },
        include: { scenes: true },
    })
    if (!project) throw new Error("프로젝트 없음")

    const visualConfig = JSON.parse((project.visualConfig as string) || "{}")
    const currentEngine = visualConfig.engine || "nano-banana-2"

    const imageDir = path.join(
        process.cwd(),
        "public",
        "assets",
        "images",
        String(projectId),
    )
    if (!fs.existsSync(imageDir)) fs.mkdirSync(imageDir, { recursive: true })

    // ✅ 핵심 수정 1: imageUrl이 없는 씬만 대상
    const targetScenes = project.scenes.filter(
        (s) => s.imagePrompt && !s.imageUrl,
    )

    if (targetScenes.length === 0) {
        console.log(`⏩ [3공정-1 PASS] 모든 이미지가 이미 존재합니다.`)
        return
    }

    console.log(
        `🖼️ 총 ${project.scenes.length}개 씬 중 ${targetScenes.length}개 미생성 → 작업 시작`,
    )

    const limit = pLimit(5)

    // ✅ 핵심 수정 2: 개별 씬 실패를 { status, error }로 수집 (Promise.all 폭탄 방지)
    const results = await Promise.allSettled(
        targetScenes.map((scene) =>
            limit(async () => {
                const fileName = `scene_${scene.index}.png`
                const filePath = path.join(imageDir, fileName)

                try {
                    if (currentEngine === "z-image") {
                        console.log(
                            `🎨 [씬 ${scene.index}] z-image (fal.ai) 생성 중...`,
                        )
                        const res = await fetch(
                            "https://fal.run/fal-ai/z-image/turbo",
                            {
                                method: "POST",
                                headers: {
                                    Authorization: `Key ${process.env.Z_IMAGE_API_KEY}`,
                                    "Content-Type": "application/json",
                                },
                                body: JSON.stringify({
                                    prompt: scene.imagePrompt,
                                    image_size: "landscape_16_9",
                                    num_inference_steps: 4,
                                    enable_safety_checker: false,
                                }),
                            },
                        )
                        if (!res.ok) {
                            const errorBody = await res.text()
                            throw new Error(
                                `z-image API ${res.status}: ${errorBody}`,
                            )
                        }

                        const data = await res.json()

                        const imageRes = await axios.get(data.images[0].url, {
                            responseType: "arraybuffer",
                        })
                        fs.writeFileSync(filePath, imageRes.data)
                    } else {
                        console.log(
                            `🎨 [씬 ${scene.index}] NanoBanana2 (Gemini Image) 생성 중...`,
                        )
                        const url = `https://generativelanguage.googleapis.com/v1beta/models/imagen-3.0-generate-001:predict?key=${process.env.GEMINI_API_KEY}`
                        const res = await axios.post(url, {
                            instances: [{ prompt: scene.imagePrompt }],
                            parameters: { sampleCount: 1, aspectRatio: "16:9" },
                        })

                        if (
                            !res.data.predictions ||
                            res.data.predictions.length === 0
                        )
                            throw new Error("NanoBanana2 결과 없음")

                        const base64Image =
                            res.data.predictions[0].bytesBase64Encoded
                        fs.writeFileSync(
                            filePath,
                            Buffer.from(base64Image, "base64"),
                        )
                    }

                    await prisma.scene.update({
                        where: { id: scene.id },
                        data: {
                            imageUrl: `/assets/images/${projectId}/${fileName}`,
                            status: "IMAGE_READY",
                        },
                    })
                    console.log(`✅ [씬 ${scene.index}] 이미지 저장 완료.`)
                } catch (err: any) {
                    console.error(
                        `❌ [씬 ${scene.index}] 이미지 생성 실패: ${err.message}`,
                    )
                    // ✅ 실패해도 throw 안 함 → 다른 씬은 계속 진행
                    throw err
                }
            }),
        ),
    )

    // ✅ 핵심 수정 3: 전체 완료 후 실패 씬만 재시도
    const failedResults = results.filter((r) => r.status === "rejected")

    if (failedResults.length > 0) {
        console.log(
            `\n⚠️ ${failedResults.length}개 씬 실패 → 10초 대기 후 재시도...`,
        )
        await delay(10000)

        // DB에서 최신 상태 다시 조회 (백그라운드에서 완료됐을 수 있으므로)
        const refreshed = await prisma.scene.findMany({
            where: { projectId, imageUrl: null, imagePrompt: { not: null } },
        })

        if (refreshed.length > 0) {
            console.log(`🔄 재시도 대상: ${refreshed.length}개 씬`)

            const retryResults = await Promise.allSettled(
                refreshed.map((scene) =>
                    limit(async () => {
                        const fileName = `scene_${scene.index}.png`
                        const filePath = path.join(imageDir, fileName)

                        if (currentEngine === "z-image") {
                            const res = await fetch(
                                "https://fal.run/fal-ai/z-image/turbo",
                                {
                                    method: "POST",
                                    headers: {
                                        Authorization: `Key ${process.env.Z_IMAGE_API_KEY}`,
                                        "Content-Type": "application/json",
                                    },
                                    body: JSON.stringify({
                                        prompt: scene.imagePrompt,
                                        image_size: "landscape_16_9",
                                        num_inference_steps: 4,
                                        enable_safety_checker: false,
                                    }),
                                },
                            )
                            if (!res.ok) {
                                const errorBody = await res.text()
                                throw new Error(
                                    `z-image API ${res.status}: ${errorBody}`,
                                )
                            }

                            const data = await res.json()
                            const imageRes = await axios.get(
                                data.images[0].url,
                                {
                                    responseType: "arraybuffer",
                                },
                            )
                            fs.writeFileSync(filePath, imageRes.data)
                        }
                        // NanoBanana2도 필요하면 동일하게

                        await prisma.scene.update({
                            where: { id: scene.id },
                            data: {
                                imageUrl: `/assets/images/${projectId}/${fileName}`,
                                status: "IMAGE_READY",
                            },
                        })
                        console.log(`✅ [씬 ${scene.index}] 재시도 성공!`)
                    }),
                ),
            )

            const stillFailed = retryResults.filter(
                (r) => r.status === "rejected",
            ).length
            if (stillFailed > 0) {
                throw new Error(
                    `❌ ${stillFailed}개 씬이 재시도 후에도 실패. 공정 중단.`,
                )
            }
        }
    }

    console.log(`\n🎉 [3공정-1 완료] 모든 이미지 자산 확보 완료!`)
}
// =====================================================================
// 🎙️ [3-2공정] Gemini 3.1 Flash TTS 생성 및 Whisper 초정밀 씽크 매핑
// =====================================================================
// ==========================================================
// 🛠️ 패딩 함수 (FFmpeg 타임스탬프 붕괴를 막는 무결성 샌드위치 기법)
// ==========================================================
function padCenter(input: string, output: string, pad: number) {
    if (pad < 0.05) {
        fs.copyFileSync(input, output)
        return
    }

    // 🚀 GPT의 adelay 대신, 진짜 묵음(anullsrc) 덩어리를 만들어 물리적으로 이어붙입니다.
    // 규격을 무조건 44100Hz 모노로 강제 고정하여 concat 시 묵음 버그를 원천 차단합니다.
    execSync(
        `ffmpeg -y -f lavfi -t ${pad} -i anullsrc=r=44100:cl=mono ` +
            `-i "${input}" ` +
            `-f lavfi -t ${pad} -i anullsrc=r=44100:cl=mono ` +
            `-filter_complex "[0:a][1:a][2:a]concat=n=3:v=0:a=1[out]" ` +
            `-map "[out]" -ar 44100 -ac 1 -c:a pcm_s16le "${output}" -loglevel error`,
    )
}

// ==========================================================
// 🔇 묵음 감지 (동일)
// ==========================================================
function detectSilences(
    wavPath: string,
    minDuration = 0.2,
    noiseDB = -35,
): Array<{ start: number; end: number; mid: number; duration: number }> {
    const output = execSync(
        `ffmpeg -i "${wavPath}" -af silencedetect=noise=${noiseDB}dB:d=${minDuration} -f null - 2>&1`,
    ).toString()

    const silences: Array<{
        start: number
        end: number
        mid: number
        duration: number
    }> = []
    const lines = output.split("\n")
    let currentStart: number | null = null

    for (const line of lines) {
        const startMatch = line.match(/silence_start:\s*([\d.]+)/)
        const endMatch = line.match(
            /silence_end:\s*([\d.]+).*silence_duration:\s*([\d.]+)/,
        )

        if (startMatch) currentStart = parseFloat(startMatch[1])
        if (endMatch && currentStart !== null) {
            const end = parseFloat(endMatch[1])
            silences.push({
                start: currentStart,
                end,
                mid: (currentStart + end) / 2,
                duration: parseFloat(endMatch[2]),
            })
            currentStart = null
        }
    }

    return silences
}

// ==========================================================
// 🎯 핵심 변경: 비율 힌트 → 가장 가까운 묵음에 스냅
// ==========================================================
function findSceneBoundaries(
    silences: Array<{
        start: number
        end: number
        mid: number
        duration: number
    }>,
    sceneTexts: string[], // 각 씬의 대사 텍스트 배열
    totalDuration: number,
): number[] {
    const sceneCount = sceneTexts.length
    if (sceneCount <= 1 || silences.length === 0) return []

    // 글자 수 기반으로 "대략 이 시간쯤이 경계일 것이다" 추정
    const totalChars = sceneTexts.reduce((sum, t) => sum + t.length, 0)
    const estimates: number[] = []
    let cumChars = 0

    for (let i = 0; i < sceneCount - 1; i++) {
        cumChars += sceneTexts[i].length
        estimates.push((cumChars / totalChars) * totalDuration)
    }

    // 각 추정 위치에서 가장 가까운 묵음을 찾아 스냅
    const usedIndices = new Set<number>()
    const cutPoints: number[] = []

    for (const est of estimates) {
        let bestIdx = -1
        let bestDist = Infinity

        for (let i = 0; i < silences.length; i++) {
            if (usedIndices.has(i)) continue
            const dist = Math.abs(silences[i].mid - est)
            if (dist < bestDist) {
                bestDist = dist
                bestIdx = i
            }
        }

        if (bestIdx >= 0) {
            // 묵음 시작 + 0.08초 지점에서 자름 (앞 씬 여운 보존)
            cutPoints.push(silences[bestIdx].start + 0.08)
            usedIndices.add(bestIdx)
        } else {
            // 묵음을 못 찾으면 추정치 그대로 사용 (폴백)
            cutPoints.push(est)
        }
    }

    // ✅ 마지막에 추가: 역전 방지
    for (let i = 1; i < cutPoints.length; i++) {
        if (cutPoints[i] <= cutPoints[i - 1]) {
            cutPoints[i] = cutPoints[i - 1] + 0.1 // 최소 0.1초 간격 보장
        }
    }

    return cutPoints
}

// ==========================================================
// 🎙️ 메인 함수
// ==========================================================
export async function step3_2_generateTTSAndPrecisionSync(projectId: number) {
    console.log(`\n🎙️ [3공정-2] 청크 단위 TTS + 정밀 동기화 시작`)

    const project = await prisma.project.findUnique({
        where: { id: projectId },
        include: { scenes: { orderBy: { index: "asc" } } },
    })
    if (!project) throw new Error("프로젝트 없음")

    const renderingConfig = JSON.parse(
        (project.renderingConfig as string) || "{}",
    )
    const targetLangs = renderingConfig.exportLanguages || ["ko"]
    const audioDir = path.join(
        process.cwd(),
        "public",
        "assets",
        "audios",
        String(projectId),
    )
    if (!fs.existsSync(audioDir)) fs.mkdirSync(audioDir, { recursive: true })

    const CHUNK_SCENES = 10
    const SAMPLE_RATE = 44100

    // ==========================================================
    // 1️⃣ 청크 단위 TTS 생성 + 경계 탐지
    // ==========================================================
    const sceneChunks: (typeof project.scenes)[] = []
    for (let i = 0; i < project.scenes.length; i += CHUNK_SCENES) {
        sceneChunks.push(project.scenes.slice(i, i + CHUNK_SCENES))
    }

    console.log(
        `📦 ${project.scenes.length}씬 → ${sceneChunks.length}개 청크 (${CHUNK_SCENES}씬씩)`,
    )

    // sceneDurations[sceneId][lang] = 해당 언어의 실제 발화 길이(초)
    const sceneDurations: Record<number, Record<string, number>> = {}
    for (const scene of project.scenes) sceneDurations[scene.id] = {}

    for (const lang of targetLangs) {
        console.log(`\n⏳ [${lang.toUpperCase()}] 청크 단위 TTS + 경계 분석...`)

        for (let chunkIdx = 0; chunkIdx < sceneChunks.length; chunkIdx++) {
            const chunk = sceneChunks[chunkIdx]
            const chunkWav = path.join(
                audioDir,
                `chunk_${lang}_${chunkIdx}.wav`,
            )

            const activeScenes: {
                scene: (typeof project.scenes)[0]
                text: string
            }[] = []

            for (const scene of chunk) {
                const text =
                    JSON.parse(scene.scripts as string)[lang]?.trim() || ""
                if (text) {
                    activeScenes.push({ scene, text })
                } else {
                    sceneDurations[scene.id][lang] = 0
                }
            }

            if (activeScenes.length === 0) continue

            // TTS 생성 (이미 있으면 스킵) — fade 없이 순수 변환만
            if (!fs.existsSync(chunkWav)) {
                const chunkText = activeScenes
                    .map((e) => e.text)
                    .join("\n\n")
                    .trim()
                console.log(
                    `🎙️ [${lang.toUpperCase()}] 청크 ${chunkIdx + 1}/${sceneChunks.length} (${activeScenes.length}씬, ${chunkText.length}자)`,
                )

                const { audioBuffer } = await generateTTSWithRotation(chunkText)
                const rawPath = path.join(
                    audioDir,
                    `temp_${lang}_${chunkIdx}.raw`,
                )
                fs.writeFileSync(rawPath, audioBuffer)
                execSync(
                    `ffmpeg -y -f s16le -ar 24000 -ac 1 -i "${rawPath}" ` +
                        `-ar ${SAMPLE_RATE} -ac 1 -c:a pcm_s16le "${chunkWav}" -loglevel error`,
                )
                fs.unlinkSync(rawPath)
            }

            // 청크 전체 길이 측정
            const chunkDur = parseFloat(
                execSync(
                    `ffprobe -v error -show_entries format=duration ` +
                        `-of default=noprint_wrappers=1:nokey=1 "${chunkWav}"`,
                )
                    .toString()
                    .trim(),
            )

            // 씬별 길이 계산
            if (activeScenes.length === 1) {
                sceneDurations[activeScenes[0].scene.id][lang] = chunkDur
            } else {
                const silences = detectSilences(chunkWav, 0.2, -35)
                const texts = activeScenes.map((e) => e.text)
                const boundaries = findSceneBoundaries(
                    silences,
                    texts,
                    chunkDur,
                )
                const cutPoints = [0, ...boundaries, chunkDur]

                for (let s = 0; s < activeScenes.length; s++) {
                    const segStart = cutPoints[s]
                    const segEnd = cutPoints[s + 1]
                    sceneDurations[activeScenes[s].scene.id][lang] = Math.max(
                        0.1,
                        segEnd - segStart,
                    )
                }
            }
        }
    }

    // ==========================================================
    // 2️⃣ 씬별: 최장 언어 선택 → 대표 길이 확정 → 센터링
    // ==========================================================
    console.log(`\n✂️ 씬별 최장 언어 선택 + 센터링...`)
    let currentStartMs = 0

    for (let chunkIdx = 0; chunkIdx < sceneChunks.length; chunkIdx++) {
        const chunk = sceneChunks[chunkIdx]

        for (const scene of chunk) {
            const durs = sceneDurations[scene.id] || {}
            const validDurs = Object.values(durs).filter((d) => d > 0)

            // 씬 대표 길이 = 최장 언어 + 0.05초 마진
            const maxDur = validDurs.length ? Math.max(...validDurs) : 3.0
            const targetSamples = Math.ceil((maxDur + 0.05) * SAMPLE_RATE)
            const targetDur = targetSamples / SAMPLE_RATE
            const finalMs = Math.round(targetDur * 1000)

            // DB에 타이밍 저장
            await prisma.scene.update({
                where: { id: scene.id },
                data: {
                    startMs: currentStartMs,
                    endMs: currentStartMs + finalMs,
                    duration: parseFloat((finalMs / 1000).toFixed(3)),
                },
            })

            // 각 언어별로 센터링 패딩 적용
            for (const lang of targetLangs) {
                const dur = durs[lang] || 0
                const padded = path.join(
                    audioDir,
                    `pad_${lang}_${scene.index}.wav`,
                )

                // 대사 없는 씬 → 대표 길이만큼 묵음
                if (dur <= 0) {
                    execSync(
                        `ffmpeg -y -f lavfi -t ${targetDur} -i anullsrc=r=${SAMPLE_RATE}:cl=mono ` +
                            `-ar ${SAMPLE_RATE} -ac 1 -c:a pcm_s16le "${padded}" -loglevel error`,
                    )
                    execSync(
                        `ffmpeg -y -i "${padded}" -af "apad=whole_len=${targetSamples}" -t ${targetDur} ` +
                            `-ar ${SAMPLE_RATE} -ac 1 -c:a pcm_s16le "${padded}.fix.wav" -loglevel error`,
                    )
                    fs.renameSync(`${padded}.fix.wav`, padded)
                    continue
                }

                // 청크 WAV에서 해당 씬 구간 컷
                const chunkWav = path.join(
                    audioDir,
                    `chunk_${lang}_${chunkIdx}.wav`,
                )
                const chopped = path.join(
                    audioDir,
                    `cut_${lang}_${scene.index}.wav`,
                )

                // 이 씬의 청크 내 시작 위치 계산
                const activeInChunk: { sceneId: number; dur: number }[] = []
                for (const s of chunk) {
                    const d = sceneDurations[s.id]?.[lang] || 0
                    if (d > 0) activeInChunk.push({ sceneId: s.id, dur: d })
                }

                let startInChunk = 0
                for (const item of activeInChunk) {
                    if (item.sceneId === scene.id) break
                    startInChunk += item.dur
                }

                // 씬 오디오 컷 (앞뒤 0.02초 fade로 팝 노이즈 방지)
                execSync(
                    `ffmpeg -y -ss ${startInChunk} -i "${chunkWav}" -t ${dur} ` +
                        `-af "afade=t=in:st=0:d=0.02,afade=t=out:st=${Math.max(0, dur - 0.02)}:d=0.02" ` +
                        `-ar ${SAMPLE_RATE} -ac 1 -c:a pcm_s16le "${chopped}" -loglevel error`,
                )

                // 센터링: (대표길이 - 이 언어 길이) / 2 를 앞뒤에 묵음으로
                const diff = targetDur - dur
                const pad = diff > 0 ? diff / 2 : 0
                padCenter(chopped, padded, pad)

                // 샘플 수 강제 맞춤: 모든 언어가 정확히 같은 샘플 수
                execSync(
                    `ffmpeg -y -i "${padded}" -af "apad=whole_len=${targetSamples}" -t ${targetDur} ` +
                        `-ar ${SAMPLE_RATE} -ac 1 -c:a pcm_s16le "${padded}.fix.wav" -loglevel error`,
                )
                fs.renameSync(`${padded}.fix.wav`, padded)
            }

            currentStartMs += finalMs
        }
    }

    // ==========================================================
    // 3️⃣ 최종 병합: 모든 씬의 padded를 이어붙여 언어별 mp3 생성
    // ==========================================================
    console.log(`\n📦 최종 병합...`)

    for (const lang of targetLangs) {
        const listPath = path.join(audioDir, `list_${lang}.txt`)
        const finalPath = path.join(audioDir, `full_audio_${lang}.mp3`)
        let txt = ""

        for (const scene of project.scenes) {
            const file = path.join(audioDir, `pad_${lang}_${scene.index}.wav`)
            if (fs.existsSync(file)) txt += `file '${file}'\n`
        }

        if (!txt) throw new Error(`❌ ${lang} 오디오 없음`)
        fs.writeFileSync(listPath, txt)

        execSync(
            `ffmpeg -y -f concat -safe 0 -i "${listPath}" ` +
                `-c:a libmp3lame -b:a 128k -ar ${SAMPLE_RATE} -ac 1 "${finalPath}" -loglevel error`,
        )

        const finalDur = execSync(
            `ffprobe -v error -show_entries format=duration ` +
                `-of default=noprint_wrappers=1:nokey=1 "${finalPath}"`,
        )
            .toString()
            .trim()
        console.log(`✅ [${lang.toUpperCase()}] 완성! (${finalDur}초)`)

        // cut, pad 임시파일 정리
        fs.unlinkSync(listPath)
        for (const scene of project.scenes) {
            const cutFile = path.join(
                audioDir,
                `cut_${lang}_${scene.index}.wav`,
            )
            const padFile = path.join(
                audioDir,
                `pad_${lang}_${scene.index}.wav`,
            )
            if (fs.existsSync(cutFile)) fs.unlinkSync(cutFile)
            if (fs.existsSync(padFile)) fs.unlinkSync(padFile)
        }
    }

    // 청크 WAV는 보존 (다음 실행 시 TTS 재호출 없이 재활용)
}
/**
 * 🎬 [3-3공정] 이미지를 비디오로 변환 (시차 분산 병렬 + 불사조 자동 재시도)
 */
export async function step3_3_generateVideosFromImages(projectId: number) {
    console.log(`\n🎬 [3공정-3] Kie.ai 동시 20 슬롯 파이프라인 시작...`)

    const project = await prisma.project.findUnique({
        where: { id: projectId },
        include: { scenes: { orderBy: { index: "asc" } } },
    })

    if (!project) throw new Error("프로젝트 없음")

    const videoResolution = "480p"

    const targetScenes = project.scenes.filter(
        (scene) => scene.imageUrl && !scene.videoUrl,
    )
    if (targetScenes.length === 0) {
        console.log(`⏩ [3공정-3 PASS] 모든 비디오가 이미 존재합니다.`)
        return
    }

    console.log(`🎬 총 ${targetScenes.length}개 씬, 동시 20 슬롯`)

    // ==========================================================
    // 글로벌 쿨다운 (로그 스팸 방지)
    // ==========================================================
    let cooldownUntil = 0

    async function waitForCooldown() {
        const now = Date.now()
        if (cooldownUntil > now) {
            const waitSec = Math.ceil((cooldownUntil - now) / 1000)
            // 한 번만 찍고 통째로 대기
            await delay(cooldownUntil - now)
        }
    }

    function triggerCooldown(seconds: number) {
        const newCooldown = Date.now() + seconds * 1000
        if (newCooldown > cooldownUntil) {
            cooldownUntil = newCooldown
            console.log(`🧊 글로벌 쿨다운 발동! ${seconds}초간 전체 일시정지`)
        }
    }

    async function createTaskWithRetry(
        scene: (typeof targetScenes)[0],
        safeImageUrl: string,
    ): Promise<string | null> {
        for (let attempt = 1; attempt <= 10; attempt++) {
            await waitForCooldown()

            const createRes = await fetch(
                "https://api.kie.ai/api/v1/jobs/createTask",
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                        Authorization: `Bearer ${process.env.KIE_API_KEY}`,
                    },
                    body: JSON.stringify({
                        // model: "bytedance/v1-lite-image-to-video",
                        model: "bytedance/v1-pro-image-to-video",
                        // model: "bytedance/seedance-2-fast",
                        input: {
                            prompt:
                                scene.imagePrompt ||
                                "Cinematic movement, high quality",
                            image_url: safeImageUrl,
                            resolution: videoResolution,
                            duration: "5",
                            camera_fixed: false,
                            seed: -1,
                            enable_safety_checker: false,
                            nsfw_checker: false,
                        },
                    }),
                },
            )

            const createData = await createRes.json()

            if (createData.code === 429) {
                const coolSec = Math.min(60 + attempt * 30, 180) // 90초, 120초, 150초... 최대 3분
                console.warn(
                    `⚠️ [씬 ${scene.index}] 429 (시도 ${attempt}/10) → ${coolSec}초 쿨다운`,
                )
                triggerCooldown(coolSec)
                await waitForCooldown()
                continue
            }

            if (!createRes.ok) {
                console.error(
                    `❌ [씬 ${scene.index}] Task 생성 HTTP ${createRes.status}:`,
                    JSON.stringify(createData),
                )
                throw new Error(
                    `Task 생성 ${createRes.status}: ${JSON.stringify(createData)}`,
                )
            }

            const taskId = createData.data?.taskId
            if (taskId) return taskId

            console.error(
                `❌ [씬 ${scene.index}] 응답 OK인데 taskId 없음:`,
                JSON.stringify(createData, null, 2),
            )
        }

        return null
    }

    // ==========================================================
    // 메인 파이프라인
    // ==========================================================
    const pool = pLimit(20)
    let completed = 0

    const results = await Promise.allSettled(
        targetScenes.map((scene, idx) =>
            pool(async () => {
                // 최초 20개는 2초 간격으로 시작 (20개 × 2초 = 40초에 걸쳐 분산)
                if (idx < 20) {
                    await delay(idx * 2000)
                }

                try {
                    // 1️⃣ Cloudinary 업로드
                    const absoluteImagePath = path.join(
                        process.cwd(),
                        "public",
                        scene.imageUrl as string,
                    )
                    const imageBuffer = fs.readFileSync(absoluteImagePath)
                    const base64DataUri = `data:image/png;base64,${imageBuffer.toString("base64")}`

                    const formData = new FormData()
                    formData.append("file", base64DataUri)
                    formData.append("upload_preset", UPLOAD_PRESET)

                    const uploadRes = await fetch(
                        `https://api.cloudinary.com/v1_1/${CLOUD_NAME}/image/upload`,
                        { method: "POST", body: formData },
                    )

                    const uploadData = await uploadRes.json()
                    if (!uploadRes.ok) {
                        throw new Error(
                            uploadData.error?.message || "Cloudinary 실패",
                        )
                    }

                    const safeImageUrl = uploadData.secure_url

                    // 2️⃣ Task 생성
                    const taskId = await createTaskWithRetry(
                        scene,
                        safeImageUrl,
                    )
                    if (!taskId) throw new Error("Task 생성 10회 실패")

                    console.log(`✅ [씬 ${scene.index}] Task 생성 완료`)

                    // 3️⃣ 폴링
                    let pollCount = 0
                    let lastState = "unknown"

                    while (pollCount < 200) {
                        pollCount++
                        await delay(3000)

                        try {
                            const statusRes = await fetch(
                                `https://api.kie.ai/api/v1/jobs/recordInfo?taskId=${taskId}`,
                                {
                                    headers: {
                                        Authorization: `Bearer ${process.env.KIE_API_KEY}`,
                                    },
                                },
                            )

                            if (!statusRes.ok) continue

                            console.log("statusRes", statusRes)

                            const statusData = await statusRes.json()
                            lastState = statusData.data?.state || "unknown"

                            if (lastState === "success") {
                                const resultJson = JSON.parse(
                                    statusData.data.resultJson,
                                )
                                const externalVideoUrl =
                                    resultJson.resultUrls?.[0]
                                if (!externalVideoUrl)
                                    throw new Error("URL 없음")

                                const videoFileName = `scene_video_${scene.index}.mp4`
                                const videoDirPath = path.join(
                                    process.cwd(),
                                    "public",
                                    "assets",
                                    "videos",
                                    String(projectId),
                                )
                                if (!fs.existsSync(videoDirPath))
                                    fs.mkdirSync(videoDirPath, {
                                        recursive: true,
                                    })

                                const localVideoPath = path.join(
                                    videoDirPath,
                                    videoFileName,
                                )
                                const videoRes = await axios.get(
                                    externalVideoUrl,
                                    {
                                        responseType: "arraybuffer",
                                    },
                                )
                                fs.writeFileSync(localVideoPath, videoRes.data)

                                await prisma.scene.update({
                                    where: { id: scene.id },
                                    data: {
                                        videoUrl: `/assets/videos/${projectId}/${videoFileName}`,
                                        status: "VIDEO_READY",
                                    },
                                })

                                completed++
                                console.log(
                                    `✅ [씬 ${scene.index}] 완성! (${completed}/${targetScenes.length})`,
                                )
                                return
                            }

                            if (lastState === "fail") {
                                console.error(
                                    `💀 [씬 ${scene.index}] 렌더 실패:`,
                                    JSON.stringify(statusData.data, null, 2),
                                )
                                throw new Error(
                                    statusData.data.failMsg || "internal error",
                                )
                            }
                        } catch (err: any) {
                            if (
                                err.message.includes("internal error") ||
                                err.message.includes("URL 없음")
                            )
                                throw err
                            continue
                        }
                    }

                    throw new Error(
                        `타임아웃 (${pollCount * 3}초, 마지막: ${lastState})`,
                    )
                } catch (err: any) {
                    console.error(`❌ [씬 ${scene.index}] 실패: ${err.message}`)
                    throw err
                }
            }),
        ),
    )

    const failed = results.filter((r) => r.status === "rejected").length

    console.log(`\n📊 [최종] 성공: ${completed}개, 실패: ${failed}개`)

    if (failed > 0) {
        throw new Error(
            `❌ ${failed}개 씬 실패. 재시작하면 완료된 씬은 건너뜁니다.`,
        )
    }

    console.log(`\n🎉 [3공정-3 완료] 모든 비디오 자산 확보 완료!`)
}
// =====================================================================
// 🎞️ [4공정] 최종 렌더링 (마스터 비디오 + 언어별 오디오 + 기본언어 합본)
// =====================================================================
async function step4_renderFinalVideoAndSubtitles(projectId: number) {
    console.log(`\n🎞️ [4공정] 최종 렌더링 가동...`)

    const project = await prisma.project.findUnique({
        where: { id: projectId },
        include: { scenes: { orderBy: { index: "asc" } } },
    })
    if (!project) throw new Error("프로젝트 없음")

    const renderingConfig = JSON.parse(
        (project.renderingConfig as string) || "{}",
    )
    const targetLangs: string[] = renderingConfig.exportLanguages || ["ko"]

    // 기본 언어 우선순위: ko > en > 나머지 순서대로
    const LANG_PRIORITY = ["ko", "en", "es", "ja"]
    const primaryLang =
        LANG_PRIORITY.find((l) => targetLangs.includes(l)) || targetLangs[0]

    console.log(`🥇 기본 언어(영상 합본 대상): ${primaryLang.toUpperCase()}`)

    const videoDir = path.join(
        process.cwd(),
        "public",
        "assets",
        "videos",
        String(projectId),
    )
    const audioDir = path.join(
        process.cwd(),
        "public",
        "assets",
        "audios",
        String(projectId),
    )
    const exportDir = path.join(
        process.cwd(),
        "public",
        "assets",
        "exports",
        String(projectId),
    )
    if (!fs.existsSync(exportDir)) fs.mkdirSync(exportDir, { recursive: true })

    // ==========================================================
    // 1️⃣ 씬별 비디오를 duration에 맞춰 트림/루프 후 병합 (무음 마스터)
    // ==========================================================
    const masterPath = path.join(exportDir, "master_video.mp4")

    if (!fs.existsSync(masterPath)) {
        console.log(`🎬 마스터 비디오(무음) 조립 중...`)

        const listPath = path.join(exportDir, "video_list.txt")
        let listTxt = ""

        for (const scene of project.scenes) {
            if (!scene.videoUrl) {
                throw new Error(
                    `❌ 씬 ${scene.index} 비디오 없음. 3-3공정 미완료.`,
                )
            }

            const srcPath = path.join(
                process.cwd(),
                "public",
                scene.videoUrl as string,
            )
            const trimmedPath = path.join(exportDir, `trim_${scene.index}.mp4`)

            const targetDur = (scene.duration as number) || 5

            if (!fs.existsSync(trimmedPath)) {
                // 원본(5초)보다 길면 루프, 짧으면 트림
                execSync(
                    `ffmpeg -y -stream_loop -1 -i "${srcPath}" -t ${targetDur} ` +
                        `-an -c:v libx264 -preset fast -crf 23 -r 30 ` +
                        `-vf "scale=1920:1080:force_original_aspect_ratio=decrease,pad=1920:1080:(ow-iw)/2:(oh-ih)/2" ` +
                        `"${trimmedPath}" -loglevel error`,
                )
            }

            listTxt += `file '${trimmedPath}'\n`
        }

        fs.writeFileSync(listPath, listTxt)

        execSync(
            `ffmpeg -y -f concat -safe 0 -i "${listPath}" ` +
                `-c:v libx264 -preset fast -crf 23 -an "${masterPath}" -loglevel error`,
        )

        fs.unlinkSync(listPath)
        console.log(`✅ 마스터 비디오(무음) 완성: ${masterPath}`)
    } else {
        console.log(`⏩ 마스터 비디오 이미 존재, 건너뜁니다.`)
    }

    // ==========================================================
    // 2️⃣ 언어별 오디오 트랙 복사 (다국어 트랙 업로드용)
    // ==========================================================
    for (const lang of targetLangs) {
        const srcAudio = path.join(audioDir, `full_audio_${lang}.mp3`)
        const destAudio = path.join(exportDir, `audio_${lang}.mp3`)

        if (!fs.existsSync(srcAudio)) {
            throw new Error(`❌ ${lang} 오디오 없음. 3-2공정 미완료.`)
        }

        if (!fs.existsSync(destAudio)) {
            fs.copyFileSync(srcAudio, destAudio)
            console.log(`✅ [${lang.toUpperCase()}] 오디오 트랙 복사 완료`)
        }
    }

    // ==========================================================
    // 3️⃣ 🆕 기본 언어 오디오를 마스터 비디오에 합성 (유튜브 업로드용)
    // ==========================================================
    const primaryAudioPath = path.join(exportDir, `audio_${primaryLang}.mp3`)
    const finalWithAudioPath = path.join(
        exportDir,
        `master_video_${primaryLang}.mp4`,
    )

    if (!fs.existsSync(finalWithAudioPath)) {
        console.log(
            `🔊 기본 언어(${primaryLang.toUpperCase()}) 오디오 합성 중...`,
        )

        execSync(
            `ffmpeg -y -i "${masterPath}" -i "${primaryAudioPath}" ` +
                `-c:v copy -c:a aac -b:a 192k ` +
                `-map 0:v:0 -map 1:a:0 -shortest ` +
                `"${finalWithAudioPath}" -loglevel error`,
        )

        console.log(`✅ 기본 언어 합본 완성: master_video_${primaryLang}.mp4`)
    } else {
        console.log(`⏩ 기본 언어 합본 이미 존재, 건너뜁니다.`)
    }

    // ==========================================================
    // 4️⃣ 언어별 자막 파일(.srt) 생성
    // ==========================================================
    for (const lang of targetLangs) {
        const srtPath = path.join(exportDir, `subtitle_${lang}.srt`)

        if (!fs.existsSync(srtPath)) {
            let srtContent = ""
            let srtIndex = 1

            for (const scene of project.scenes) {
                const scripts = JSON.parse(scene.scripts as string)
                const text = (scripts[lang] || "").replace(/\\n/g, "\n").trim()
                if (!text) continue

                const startMs = scene.startMs as number
                const endMs = scene.endMs as number

                srtContent += `${srtIndex}\n`
                srtContent += `${msToSrtTime(startMs)} --> ${msToSrtTime(endMs)}\n`
                srtContent += `${text}\n\n`
                srtIndex++
            }

            fs.writeFileSync(srtPath, srtContent)
            console.log(`✅ [${lang.toUpperCase()}] 자막 생성 완료`)
        }
    }

    // ==========================================================
    // 5️⃣ 프로젝트 완료 처리
    // ==========================================================
    await prisma.project.update({
        where: { id: projectId },
        data: { status: "COMPLETED", progress: 100 },
    })

    console.log(`\n🎉 [4공정 완료] 최종 출력물:`)
    console.log(`   📹 master_video.mp4 (무음 원본)`)
    console.log(`   📹 master_video_${primaryLang}.mp4 (기본 언어 합본) 🆕`)
    console.log(
        `   🔊 audio_{lang}.mp3 × ${targetLangs.length}개 (다국어 트랙)`,
    )
    console.log(`   📝 subtitle_{lang}.srt × ${targetLangs.length}개 (자막)`)
}

// SRT 시간 포맷 변환 (ms → 00:00:00,000)
function msToSrtTime(ms: number): string {
    const h = Math.floor(ms / 3600000)
    const m = Math.floor((ms % 3600000) / 60000)
    const s = Math.floor((ms % 60000) / 1000)
    const msRemain = ms % 1000
    return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")},${String(msRemain).padStart(3, "0")}`
}
