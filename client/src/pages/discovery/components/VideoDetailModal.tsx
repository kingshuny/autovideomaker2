import {
    Dialog,
    DialogPanel,
    DialogTitle,
    Transition,
    TransitionChild,
} from "@headlessui/react"
import { Fragment } from "react"
import { type AnalyzedVideo } from "@/types/youtube"
import { Button } from "@/common/ui/button"
import { X, Copy, FileText } from "lucide-react"
import { fetchComments } from "../api/fetchComments"
import { useNavigate } from "react-router-dom"

const API_BASE_URL =
    import.meta.env.VITE_API_BASE_URL || "http://localhost:3000"

interface VideoDetailModalProps {
    isOpen: boolean
    onClose: () => void
    video: AnalyzedVideo | null
}

export default function VideoDetailModal({
    isOpen,
    onClose,
    video,
}: VideoDetailModalProps) {
    if (!video) return null
    const navigate = useNavigate() // 화면 이동 엔진 장착

    const handleCopyComments = async () => {
        const comments = await fetchComments(video.id)
        const text = comments.join("\n\n")
        navigator.clipboard.writeText(text)
        alert("Comments copied to clipboard!")
    }
    const handleCopyScript = async () => {
        try {
            const res = await fetch(
                `${API_BASE_URL}/api/youtube/transcript/${video.id}`,
            )
            if (!res.ok) throw new Error("자막 없음")

            const data = await res.json()

            // 💡 핵심 공정: '>>' 기호와 그 뒤의 공백을 진짜 줄바꿈(\n)으로 완벽하게 치환
            const formattedScript = data.script.replace(/>>\s*/g, "\n").trim()

            // 세탁이 끝난 정갈한 텍스트를 클립보드에 복사
            await navigator.clipboard.writeText(formattedScript)

            alert(
                "전체 스크립트가 클립보드에 복사되었습니다! 화면을 이동시킵니다",
            )
            navigate("/ui/app/ScriptPage")
        } catch (err) {
            alert("이 영상은 자막이 없거나 가져올 수 없습니다.")
        }
    }

    return (
        <Transition appear show={isOpen} as={Fragment}>
            <Dialog as="div" className="relative z-50" onClose={onClose}>
                <TransitionChild
                    as={Fragment}
                    enter="ease-out duration-300"
                    enterFrom="opacity-0"
                    enterTo="opacity-100"
                    leave="ease-in duration-200"
                    leaveFrom="opacity-100"
                    leaveTo="opacity-0"
                >
                    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm" />
                </TransitionChild>

                <div className="fixed inset-0 overflow-y-auto">
                    <div className="flex min-h-full items-center justify-center p-4">
                        <TransitionChild
                            as={Fragment}
                            enter="ease-out duration-300"
                            enterFrom="opacity-0 scale-95"
                            enterTo="opacity-100 scale-100"
                            leave="ease-in duration-200"
                            leaveFrom="opacity-100 scale-100"
                            leaveTo="opacity-0 scale-95"
                        >
                            <DialogPanel className="w-full max-w-2xl transform overflow-hidden rounded-2xl bg-neutral-900 border border-neutral-800 p-6 text-left align-middle shadow-xl transition-all text-white">
                                <div className="flex justify-between items-start mb-4">
                                    <DialogTitle
                                        as="h3"
                                        className="text-lg font-bold leading-6 text-white pr-8"
                                    >
                                        {video.title}
                                    </DialogTitle>
                                    <button
                                        onClick={onClose}
                                        className="p-1 rounded-full hover:bg-neutral-800"
                                    >
                                        <X className="w-5 h-5 text-neutral-400" />
                                    </button>
                                </div>

                                <div className="aspect-video bg-neutral-950 rounded-lg overflow-hidden mb-6 border border-neutral-800">
                                    <img
                                        src={video.thumbnailUrl}
                                        alt={video.title}
                                        className="w-full h-full object-cover"
                                    />
                                </div>

                                <div className="grid grid-cols-2 gap-4 mb-6">
                                    <div className="p-4 bg-neutral-950 border border-neutral-800 rounded-lg">
                                        <h4 className="font-semibold text-sm mb-2 text-neutral-400">
                                            Video Stats
                                        </h4>
                                        <div className="space-y-1">
                                            <div className="flex justify-between text-sm">
                                                <span>Views</span>
                                                <span className="font-mono text-neutral-300">
                                                    {video.viewCount.toLocaleString()}
                                                </span>
                                            </div>
                                            <div className="flex justify-between text-sm">
                                                <span>Likes</span>
                                                <span className="font-mono text-neutral-300">
                                                    {video.likeCount.toLocaleString()}
                                                </span>
                                            </div>
                                        </div>
                                    </div>
                                    <div className="p-4 bg-neutral-950 border border-neutral-800 rounded-lg">
                                        <h4 className="font-semibold text-sm mb-2 text-neutral-400">
                                            Channel Stats
                                        </h4>
                                        <div className="space-y-1">
                                            <div className="flex justify-between text-sm">
                                                <span>Subscribers</span>
                                                <span className="font-mono text-neutral-300">
                                                    {video.subscriberCount.toLocaleString()}
                                                </span>
                                            </div>
                                            <div className="flex justify-between text-sm">
                                                <span>Total Videos</span>
                                                <span className="font-mono text-neutral-300">
                                                    {video.totalVideoCount.toLocaleString()}
                                                </span>
                                            </div>
                                            <div className="flex justify-between text-sm">
                                                <span>Total Views</span>
                                                <span className="font-mono text-neutral-300">
                                                    {video.channelTotalViews.toLocaleString()}
                                                </span>
                                            </div>
                                            <div className="flex justify-between text-sm">
                                                <span>Created</span>
                                                <span className="font-mono text-neutral-300">
                                                    {new Date(
                                                        video.channelCreatedAt,
                                                    ).toLocaleDateString()}
                                                </span>
                                            </div>
                                            <div className="pt-2 border-t border-neutral-800 mt-2 space-y-1">
                                                <div className="flex justify-between text-sm font-medium text-white">
                                                    <span>Avg Views</span>
                                                    <span className="font-mono text-neutral-300">
                                                        {video.avgViews?.toLocaleString() ??
                                                            "N/A"}
                                                    </span>
                                                </div>
                                                <div className="flex justify-between text-sm font-medium text-neutral-400">
                                                    <span>Avg Likes</span>
                                                    <span className="font-mono text-neutral-300">
                                                        {video.avgLikes?.toLocaleString() ??
                                                            "N/A"}
                                                    </span>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                <div className="flex gap-3">
                                    <Button
                                        onClick={handleCopyComments}
                                        variant="outline"
                                        className="flex-1 border-neutral-800 text-white bg-transparent hover:bg-neutral-800"
                                    >
                                        <Copy className="w-4 h-4 mr-2" />
                                        Copy All Comments
                                    </Button>
                                    <Button
                                        onClick={handleCopyScript}
                                        className="flex-1 bg-white text-black hover:bg-neutral-200"
                                    >
                                        <FileText className="w-4 h-4 mr-2" />
                                        Copy Clean Script
                                    </Button>
                                </div>
                            </DialogPanel>
                        </TransitionChild>
                    </div>
                </div>
            </Dialog>
        </Transition>
    )
}
