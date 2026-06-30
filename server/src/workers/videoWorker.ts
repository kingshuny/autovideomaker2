// server/worker/videoWorker.ts
import cron from "node-cron";

import { PrismaClient } from "@prisma/client";
import { runVideoFactory } from "../services/videoService";

const prisma = new PrismaClient();

// 전역 변수로 현재 작업 중인지 상태를 체크 (1건씩만 처리하기 위한 잠금장치)
let isWorking = false;

// 🚀 매 1분마다 실행되는 무한 루프
cron.schedule("*/10 * * * * *", async () => {
  console.log("🔍 [Worker] 미처리 프로젝트 스캔 중...");

  // 1. 잠금 확인: 이미 영상 만들고 있으면 이번 턴은 스킵 (서버 터짐 방지)
  if (isWorking) {
    console.log("⏳ [Worker] 현재 다른 영상을 렌더링 중입니다. 패스!");
    return;
  }

  try {
    // 2. 사장님 아이디어 적용: 'PENDING' 상태인 작업 중 가장 오래된(asc) 1건 선별
    const targetProject = await prisma.project.findFirst({
      where: {
        status: { in: ["PENDING", "FAILED"] },
      },
      orderBy: { createdAt: "asc" },
    });

    console.log("targetProject", targetProject);

    // 일거리가 없으면 조용히 종료
    if (!targetProject) return;

    // 3. 일거리 발견! 즉시 상태를 'PROCESSING(작업중)'으로 변경하여 다른 워커가 건들지 못하게 잠금
    await prisma.project.update({
      where: { id: targetProject.id },
      data: { status: "PROCESSING" },
    });

    isWorking = true; // 공장 가동 상태로 락(Lock) 걸기
    console.log(`🎬 [Worker] 프로젝트 ${targetProject.id} 작업 시작!`);

    // 4. 진짜 영상 제작 로직 실행 (대본 쪼개기 -> TTS -> 렌더링)
    await runVideoFactory(targetProject.id);
  } catch (error) {
    console.error("🔥 [Worker] 크론 스케줄러 에러:", error);
  } finally {
    isWorking = false; // 성공하든 실패하든 다음 1분 뒤에 다른 일거리를 잡을 수 있도록 락 해제
  }
});
