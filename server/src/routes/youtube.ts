import { Router, Request, Response } from "express"
import { YoutubeTranscript } from "youtube-transcript"

const router = Router()

router.get("/transcript/:videoId", async (req: Request, res: Response) => {
    try {
        const { videoId } = req.params

        // 1. 유튜브 자막 데이터만 다이렉트로 가져오기
        const transcriptData = await YoutubeTranscript.fetchTranscript(
            videoId as string,
        )

        // 2. 타임스탬프 등 메타데이터 제외하고 순수 텍스트만 추출 후 결합
        const fullScript = transcriptData.map((item) => item.text).join(" ")

        res.json({
            videoId,
            script: fullScript,
            segmentCount: transcriptData.length,
        })
    } catch (err: any) {
        res.status(404).json({
            error: "자막을 찾을 수 없습니다: " + err.message,
        })
    }
})

export default router
