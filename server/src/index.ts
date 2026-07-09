import { setGlobalDispatcher, Agent } from "undici"
setGlobalDispatcher(new Agent({ bodyTimeout: 0, headersTimeout: 0 }))

import "dotenv/config"
import express from "express"
const path = require("path")
import cors from "cors"

// 설정 및 부서(라우터) 수입
import { initDB } from "./config/initDB"
import gemRoutes from "./routes/gemRoutes"
import scriptRoutes from "./routes/scriptRoutes"
import projectRoutes from "./routes/projectRoutes"
import youtube from "./routes/youtube"

// 워커 가동 (기존 파일 경로 연결)
import "./workers/videoWorker"

const app = express()

app.use(cors())
app.use(express.json())
app.use("/assets", express.static(path.join(process.cwd(), "public/assets")))

// 🛣️ 트래픽 교통정리 (API 간판 달기)
app.use("/api/gems", gemRoutes)
app.use("/api/scripts", scriptRoutes)
app.use("/api/projects", projectRoutes)
app.use("/api/youtube", youtube)

async function startServer() {
    await initDB() // DB부터 준비

    app.listen(3000, () => {
        console.log(
            "🚀 Prisma + TypeScript V2 백엔드 서버 가동 완료! (Port: 3000)",
        )
    })
}

startServer()
