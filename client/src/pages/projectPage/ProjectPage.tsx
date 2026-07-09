import { useEffect, useState } from "react"
import { RefreshCw, Trash2, Eraser, Loader2, ImageOff } from "lucide-react"
import axios from "axios"

const API_BASE_URL =
    import.meta.env.VITE_API_BASE_URL || "http://localhost:3000"

export default function ProjectPage() {
    // ==========================================
    // 🔴 [하단] 상태 관리 (로직 변경용 예비 변수)
    // ==========================================
    const [projects, setProjects] = useState<any[]>([
        {
            id: 1,
            title: "",
            name: "",
            status: "",
            prompt: "",
        },
    ])

    const [selectedProject, setSelectedProject] = useState<any>({
        title: "",
        generatedScript: "",
    })

    // 🆕 미리보기 상태
    const [preview, setPreview] = useState<{
        masterVideoUrl: string | null
        firstSceneImageUrl: string | null
    } | null>(null)
    const [previewLoading, setPreviewLoading] = useState(false)

    const handleSelectProject = (project: any) => {
        console.log("project", project)
        setSelectedProject(project)

        // 🆕 프로젝트 선택 시 미리보기 정보 조회
        if (project?.id) {
            setPreviewLoading(true)
            setPreview(null)
            axios
                .get(`${API_BASE_URL}/api/projects/${project.id}/preview`)
                .then((res) => setPreview(res.data))
                .catch(() => setPreview(null))
                .finally(() => setPreviewLoading(false))
        }
    }

    console.log("preview", preview)
    //프로젝트목록 전체 조회
    const handleRefreshProjects = () => {
        axios.get(`${API_BASE_URL}/api/projects`).then((res) => {
            console.log("응답 데이터 확인", res.data)
            setProjects(res.data)
        })
    }
    //대본작업 추가
    const handleAddScript = async () => {
        console.log("프로젝트 열기", selectedProject)
    }

    //대본작업 삭제
    const handleDeleteScript = async (id: any) => {
        try {
            await axios.delete(`${API_BASE_URL}/api/projects/${id}`)
            setProjects(projects.filter((project) => project.id !== id))
        } catch (error) {}
    }

    useEffect(() => {
        handleRefreshProjects()
    }, [projects.length])

    return (
        // 전체 화면 컨테이너
        <div className="p-4 flex flex-col gap-4 text-neutral-200 font-sans min-h-full">
            {/* ========================================================= */}
            {/* 🔽 [하단 구역] 3사분면(옵션 세팅용) & 4사분면(작업 목록용) */}
            {/* ========================================================= */}
            <div className="flex flex-row gap-4 h-[41vh] w-full">
                {/* 3사분면 (좌하단 - 프로젝트 미리보기) */}
                <div className="w-1/2 bg-[#0a0a0a] border border-[#222] rounded-xl p-4 flex flex-col">
                    <h3 className="text-sm font-bold text-neutral-400 mb-3 shrink-0">
                        프로젝트 미리보기
                    </h3>

                    {!selectedProject?.id ? (
                        // 프로젝트 미선택
                        <div className="flex-1 flex items-center justify-center text-neutral-600 text-sm">
                            프로젝트를 선택하세요
                        </div>
                    ) : previewLoading ? (
                        // 로딩 중
                        <div className="flex-1 flex items-center justify-center text-neutral-500">
                            <Loader2 className="animate-spin" size={28} />
                        </div>
                    ) : preview?.masterVideoUrl ? (
                        // 1순위: 마스터 비디오 재생
                        <div className="flex-1 min-h-0">
                            <video
                                key={preview.masterVideoUrl}
                                src={`${API_BASE_URL}${preview.masterVideoUrl}`}
                                controls
                                className="w-full h-full object-contain rounded-lg bg-black"
                            />
                        </div>
                    ) : preview?.firstSceneImageUrl ? (
                        // 2순위: 1씬 이미지
                        <div className="flex-1 flex items-center justify-center min-h-0">
                            <img
                                src={`${API_BASE_URL}${preview.firstSceneImageUrl}`}
                                alt="1씬 썸네일"
                                className="max-w-full max-h-full object-contain rounded-lg"
                            />
                        </div>
                    ) : (
                        // 3순위: 노 썸네일
                        <div className="flex-1 flex flex-col items-center justify-center gap-2 text-neutral-600">
                            <ImageOff size={40} strokeWidth={1.5} />
                            <span className="text-sm">노 썸네일</span>
                        </div>
                    )}
                </div>
                {/* 4사분면 (우하단 - 개조용) */}
                <div className="w-1/2 bg-[#0a0a0a] border border-[#222] rounded-xl p-4 flex flex-row gap-4">
                    {/* 구조 복붙 좌측 */}
                    <div className="w-1/2 flex flex-col relative">
                        <div className="flex justify-between items-center mb-3">
                            <h2 className="font-medium text-white">
                                프로젝트 상태
                            </h2>
                            <button
                                onClick={() => {}}
                                className="text-xs text-neutral-400 hover:text-white flex items-center bg-[#171717] border border-[#222] px-2 py-1 rounded"
                            >
                                <Eraser className="w-3 h-3 mr-1" /> 비우기
                            </button>
                        </div>
                        <div className="flex-1 flex flex-col border border-[#222] rounded-lg p-3 bg-black focus-within:border-neutral-500 transition-colors">
                            <input
                                type="text"
                                value={selectedProject?.originalText || ""}
                                onChange={(e) =>
                                    setSelectedProject({
                                        ...selectedProject,
                                        originalText: e.target.value,
                                    })
                                }
                                className="w-full bg-transparent border-b border-[#222] pb-2 mb-2 focus:outline-none focus:border-neutral-500 text-sm font-semibold text-white placeholder:text-neutral-700"
                                placeholder="제목..."
                            />
                            <textarea
                                value={selectedProject?.originalText || ""}
                                onChange={(e) =>
                                    setSelectedProject({
                                        ...selectedProject,
                                        originalText: e.target.value,
                                    })
                                }
                                className="w-full flex-1 bg-transparent resize-none focus:outline-none text-sm text-neutral-200 leading-relaxed placeholder:text-neutral-700 mt-1"
                                placeholder="내용..."
                            />
                        </div>
                        <button
                            onClick={handleAddScript}
                            className="mt-3 w-full bg-white hover:bg-neutral-200 text-black text-sm py-2 rounded-lg font-medium transition-colors"
                        >
                            프로젝트 열기
                        </button>
                    </div>
                    {/* 구조 복붙 우측 */}
                    <div className="w-1/2 flex flex-col">
                        <div className="flex justify-between items-center mb-3">
                            <h2 className="font-medium text-white">
                                프로젝트 목록
                            </h2>
                            <button className="text-neutral-400 hover:text-white bg-[#171717] border border-[#222] p-1 rounded">
                                <RefreshCw className="w-3 h-3" />
                            </button>
                        </div>
                        <div className="flex text-xs text-neutral-500 border-b border-[#222] pb-2 mb-2 pl-2">
                            <div className="w-12 text-center">상태</div>
                            <div className="flex-1">프로젝트명</div>
                            <div className="w-10 text-center">삭제</div>
                        </div>
                        <div className="flex-1 overflow-y-auto space-y-2 pr-1">
                            {projects.map((item) => (
                                <div
                                    key={item.id}
                                    onClick={() => handleSelectProject(item)}
                                    className={`flex items-center p-2 rounded-lg border text-sm transition-all cursor-pointer ${selectedProject?.id === item.id ? "bg-neutral-900 border-neutral-700" : "bg-black border-neutral-800/50 hover:border-neutral-700"}`}
                                >
                                    <div className="w-20 text-center text-xs text-neutral-400 font-bold">
                                        {item?.status}
                                    </div>
                                    <div className="flex-1 truncate text-white pl-2 font-medium">
                                        {item?.originalText}
                                    </div>
                                    <div className="w-10 text-center">
                                        <button
                                            className="text-neutral-500 hover:text-red-400"
                                            onClick={(e) => e.stopPropagation()}
                                        >
                                            <Trash2
                                                className="w-4 h-4 mx-auto"
                                                onClick={() =>
                                                    handleDeleteScript(item.id)
                                                }
                                            />
                                        </button>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    )
}
