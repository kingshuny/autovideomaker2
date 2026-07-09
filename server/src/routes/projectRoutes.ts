import { Router, Request, Response } from "express"
import prisma from "../config/prisma"
import axios from "axios"
import path from "path"
import OpenAI from "openai"
import fs from "fs"
const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY || "" })
const router = Router()

router.post("/", async (req: Request, res: Response) => {
    try {
        const { title, originalText, gemId, exportLanguages } = req.body
        if (!originalText || !exportLanguages || exportLanguages.length === 0) {
            return res.status(400).json({ error: "데이터가 부족합니다." })
        }

        const defaultVisual = JSON.stringify({
            engine: "z-image",
            //   engine: "NanoBanana2",
            style: "Ghibli",
            resolution: "1080x1920",
        })
        const defaultRendering = JSON.stringify({ exportLanguages })

        const newProject = await prisma.project.create({
            data: {
                status: "PENDING",
                originalText,
                gemId: Number(gemId) || null,
                visualConfig: defaultVisual,
                renderingConfig: defaultRendering,
                localizations: {
                    create: exportLanguages.map((lang: string) => ({
                        langCode: lang,
                        status: "PENDING",
                        title: title || "신규 프로젝트",
                    })),
                },
            },
            include: { localizations: true },
        })

        console.log(`✅ [주문 접수 완료] ID: ${newProject.id}`)
        res.status(201).json({
            projectId: newProject.id,
            message: "대기열에 등록되었습니다.",
        })
    } catch (error) {
        console.error("🔥 프로젝트 접수 에러:", error)
        res.status(500).json({ error: "접수 실패" })
    }
})

router.get("/", async (req: Request, res: Response) => {
    try {
        const projects = await prisma.project.findMany({
            orderBy: { createdAt: "desc" },
            include: { localizations: true, scenes: true },
        })
        res.json(projects)
    } catch (error) {
        res.status(500).json({ error: "데이터 조회 실패." })
    }
})

router.delete("/:id", async (req: Request, res: Response) => {
    try {
        const projectId = parseInt(req.params.id as string, 10)
        const deletedProject = await prisma.project.delete({
            where: { id: projectId },
        })
        res.json(deletedProject)
    } catch (error) {
        res.status(500).json({ error: "삭제 실패." })
    }
})

router.post("/:id/regenerate-images", async (req, res) => {
    try {
        const projectId = parseInt(req.params.id)
        const sceneIndexes = req.body?.sceneIndexes
        const refreshPrompt = req.body?.refreshPrompt || false

        if (
            !sceneIndexes ||
            !Array.isArray(sceneIndexes) ||
            sceneIndexes.length === 0
        ) {
            return res
                .status(400)
                .json({ error: "sceneIndexes 배열이 필요합니다" })
        }

        console.log(
            `📥 재생성 요청: 프로젝트 ${projectId}, 씬 ${sceneIndexes.join(",")}, 프롬프트 갱신: ${refreshPrompt}`,
        )

        const project = await prisma.project.findUnique({
            where: { id: projectId },
            include: { scenes: true },
        })
        if (!project) return res.status(404).json({ error: "프로젝트 없음" })

        const gem = await prisma.gem.findUnique({
            where: { id: project.gemId || 0 },
        })
        const artDirectorPrompt =
            gem?.prompt || "Cinematic, high-quality, realistic style."

        const targetScenes = project.scenes.filter((s) =>
            sceneIndexes.includes(s.index),
        )

        if (targetScenes.length === 0) {
            return res.status(400).json({ error: "해당 씬을 찾을 수 없습니다" })
        }

        // 즉시 응답 (백그라운드 처리)
        res.json({ message: `씬 ${sceneIndexes.join(", ")} 재생성 시작` })

        const visualConfig = JSON.parse(
            (project.visualConfig as string) || "{}",
        )
        const currentEngine = visualConfig.engine || "nano-banana-2"
        const imageDir = path.join(
            process.cwd(),
            "public",
            "assets",
            "images",
            String(projectId),
        )

        for (const scene of targetScenes) {
            const scripts = JSON.parse(scene.scripts as string)
            const baseText = scripts.ko || ""

            // 1️⃣ 프롬프트 재생성 (요청 시)
            if (refreshPrompt) {
                console.log(`🔄 [씬 ${scene.index}] 프롬프트 재생성...`)
                const response = await openai.chat.completions.create({
                    model: "gpt-5-mini",
                    messages: [
                        {
                            role: "system",
                            content: `너는 NanoBanana2와 Midjourney를 다루는 세계 최고의 1타 프롬프트 엔지니어다.
아래 [장면 대사]가 말해지는 순간의 '시각적 상황(Visual Scene)'을 상상하여, 이미지 생성기가 완벽하게 알아먹을 수 있는 고품질 영문 프롬프트를 작성해라.

[요구 화풍 (Style)]
"${artDirectorPrompt}"

[절대 규칙]
1. 반드시 영어(English) 키워드로만 작성해라. (문장이 아닌 쉼표로 구분된 단어 나열 방식 선호)
2. 대사를 있는 그대로 번역하지 말고, 상황을 그려라.
3. 요구 화풍에 명시된 화풍과 분위기를 프롬프트 전체에 녹여낼 것.
4. 부연 설명, 마크다운 기호 금지. 오직 생성된 '영문 프롬프트 문자열'만 뱉어라.`,
                        },
                        { role: "user", content: `[장면 대사]\n"${baseText}"` },
                    ],
                    temperature: 1,
                })

                const newPrompt =
                    response.choices[0].message.content?.trim() || ""
                await prisma.scene.update({
                    where: { id: scene.id },
                    data: { imagePrompt: newPrompt },
                })
                console.log(
                    `✅ [씬 ${scene.index}] 새 프롬프트: ${newPrompt.substring(0, 50)}...`,
                )
            }

            // 2️⃣ 이미지 재생성
            const updatedScene = await prisma.scene.findUnique({
                where: { id: scene.id },
            })
            if (!updatedScene?.imagePrompt) {
                console.error(`❌ [씬 ${scene.index}] 프롬프트 없음, 스킵`)
                continue
            }

            console.log(`🎨 [씬 ${scene.index}] 이미지 재생성...`)
            const fileName = `scene_${scene.index}.png`
            const filePath = path.join(imageDir, fileName)

            if (currentEngine === "z-image") {
                const imgRes = await fetch(
                    "https://fal.run/fal-ai/z-image/turbo",
                    {
                        method: "POST",
                        headers: {
                            Authorization: `Key ${process.env.Z_IMAGE_API_KEY}`,
                            "Content-Type": "application/json",
                        },
                        body: JSON.stringify({
                            prompt: updatedScene.imagePrompt,
                            image_size: "landscape_16_9",
                            num_inference_steps: 4,
                            enable_safety_checker: false,
                        }),
                    },
                )

                if (!imgRes.ok) {
                    const errBody = await imgRes.text()
                    console.error(
                        `❌ [씬 ${scene.index}] 이미지 실패: ${errBody}`,
                    )
                    continue
                }

                const data = await imgRes.json()
                const imageRes = await axios.get(data.images[0].url, {
                    responseType: "arraybuffer",
                })
                fs.writeFileSync(filePath, imageRes.data)
            }

            await prisma.scene.update({
                where: { id: scene.id },
                data: {
                    imageUrl: `/assets/images/${projectId}/${fileName}`,
                    videoUrl: null, // 비디오도 초기화 (이미지 바뀌었으니)
                    status: "IMAGE_READY",
                },
            })

            console.log(`✅ [씬 ${scene.index}] 이미지 재생성 완료!`)
        }

        console.log(`🎉 씬 ${sceneIndexes.join(", ")} 재생성 완료`)
    } catch (err: any) {
        console.error("❌ regenerate 에러:", err)
    }
})

router.get("/:id/preview", async (req: Request, res: Response) => {
    try {
        const projectId = parseInt(req.params.id as string)

        const project = await prisma.project.findUnique({
            where: { id: projectId },
            include: {
                scenes: { orderBy: { index: "asc" }, take: 1 },
            },
        })
        if (!project) {
            return res.status(404).json({ error: "프로젝트 없음" })
        }

        // 기본 언어 결정 (ko > en > es > ja 우선순위)
        const renderingConfig = JSON.parse(
            (project.renderingConfig as string) || "{}",
        )
        const targetLangs: string[] = renderingConfig.exportLanguages || ["ko"]
        const LANG_PRIORITY = ["ko", "en", "es", "ja"]
        const primaryLang =
            LANG_PRIORITY.find((l) => targetLangs.includes(l)) || targetLangs[0]

        // 마스터 비디오 확인 (합본 우선 → 무음 원본)
        const exportDir = path.join(
            process.cwd(),
            "public",
            "assets",
            "exports",
            String(projectId),
        )

        let masterVideoUrl: string | null = null
        const withAudioPath = path.join(
            exportDir,
            `master_video_${primaryLang}.mp4`,
        )
        const silentPath = path.join(exportDir, "master_video.mp4")

        if (fs.existsSync(withAudioPath)) {
            masterVideoUrl = `/assets/exports/${projectId}/master_video_${primaryLang}.mp4`
        } else if (fs.existsSync(silentPath)) {
            masterVideoUrl = `/assets/exports/${projectId}/master_video.mp4`
        }

        console.log("masterVideoUrl", masterVideoUrl)
        console.log("imageUrl", project.scenes[0]?.imageUrl)

        res.json({
            projectId,
            masterVideoUrl, // 1순위
            firstSceneImageUrl: project.scenes[0]?.imageUrl || null, // 2순위
        })
    } catch (err: any) {
        res.status(500).json({ error: err.message })
    }
})
export default router
