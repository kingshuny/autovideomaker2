import { useEffect, useState } from "react";
import { RefreshCw, Trash2, Eraser, Play } from "lucide-react";
import axios from "axios";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://localhost:3000";

export default function MasterDashboard() {
  // ==========================================
  // 🟢 [상단] 상태 관리 (대본 & 젬스)
  // ==========================================
  const [scriptText, setScriptText] = useState("");
  const [gemTitle, setGemTitle] = useState("");
  const [gemInputText, setGemInputText] = useState("");
  const [gems, setGems] = useState<any[]>([
    { id: 1, name: "시니어 드라마", prompt: "50대가 좋아하는 감성으로..." },
  ]);
  const [selectedGemId, setSelectedGemId] = useState<any>(null);

  const handleSelectGem = (gem: any) => {
    setSelectedGemId(gem.id);
    setGemTitle(gem.name);
    setGemInputText(gem.prompt);
  };

  const handleClearGemInput = () => {
    setGemTitle("");
    setGemInputText("");
    setSelectedGemId(null);
  };

  //젬스 조회
  useEffect(() => {
    handleRefreshGems();
  }, [gems.length]);

  //젬스 전체 조회
  const handleRefreshGems = () => {
    axios.get(`${API_BASE_URL}/api/gems`).then((res) => {
      setGems(res.data);
    });
  };

  // 잼스 추가
  const handleAddGem = async () => {
    try {
      await axios.post(`${API_BASE_URL}/api/gems`, {
        name: gemTitle,
        prompt: gemInputText,
      });
      handleRefreshGems();
    } catch (error) {}
  };

  // 잼스 삭제
  const handleDeleteGem = async (id: any) => {
    try {
      await axios.delete(`${API_BASE_URL}/api/gems/${id}`);
      setGems(gems.filter((gem) => gem.id !== id));
    } catch (error) {}
  };

  // ==========================================
  // 🔴 [하단] 상태 관리 (로직 변경용 예비 변수)
  // ==========================================
  const [scripts, setScripts] = useState<any[]>([
    {
      id: 1,
      title: "",
      name: "",
      status: "",
      prompt: "",
    },
  ]);
  const [isLoading] = useState(false);

  // 🚀 [추가] 선택된 언어 상태 (기본값: 한국어)
  const [selectedLangs, setSelectedLangs] = useState(["ko"]);

  const languageOptions = [
    { id: "ko", label: "한국어", flag: "🇰🇷" },
    { id: "en", label: "영어", flag: "🇺🇸" },
    { id: "ja", label: "일어", flag: "🇯🇵" },
    { id: "es", label: "스페인어", flag: "🇪🇸" },
  ];

  const toggleLanguage = (id: any) => {
    setSelectedLangs((prev) =>
      prev.includes(id) ? prev.filter((l) => l !== id) : [...prev, id],
    );
  };

  const [selectedScript, setSelectedScript] = useState<any>({
    title: "",
    generatedScript: "",
  });

  const handleSelectScript = (script: any) => {
    console.log("script", script);
    setSelectedScript(script);
  };

  //대본목록 전체 조회
  const handleRefreshScripts = () => {
    axios.get(`${API_BASE_URL}/api/scripts`).then((res) => {
      setScripts(res.data);
    });
  };
  //대본작업 추가
  const handleAddScript = async () => {
    try {
      console.log("scriptText", scriptText);
      console.log("gemInputText", gemInputText);
      await axios.post(`${API_BASE_URL}/api/scripts`, {
        title: scriptText,
        originalText: scriptText,
        generatedScript: scriptText + "\n\n" + gemInputText,
        gemId: selectedGemId,
      });
      handleRefreshScripts();
    } catch (error) {}
  };

  //대본작업 삭제
  const handleDeleteScript = async (id: any) => {
    try {
      await axios.delete(`${API_BASE_URL}/api/scripts/${id}`);
      setScripts(scripts.filter((script) => script.id !== id));
    } catch (error) {}
  };

  //프로젝트 생성
  const handleCreateProject = async () => {
    try {
      await axios.post(`${API_BASE_URL}/api/projects`, {
        title: scriptText.substring(0, 15) + "...",
        originalText: scriptText,
        generatedScript: scriptText + "\n\n" + gemInputText,
        gemId: selectedGemId,
        exportLanguages: selectedLangs,
      });
      handleRefreshScripts();
    } catch (error) {}
  };

  useEffect(() => {
    handleRefreshScripts();
  }, [scripts.length]);

  return (
    // 전체 화면 컨테이너
    <div className="p-4 flex flex-col gap-4 text-neutral-200 font-sans min-h-full">
      {/* ========================================================= */}
      {/* 🔼 [상단 구역] 1사분면(대본) & 2사분면(젬스) */}
      {/* ========================================================= */}
      <div className="flex flex-row gap-4 h-[41vh] w-full">
        {/* 1사분면 (좌상단) */}
        <div className="w-1/2 bg-[#0a0a0a] border border-[#222] rounded-xl p-4 flex flex-col">
          <div className="flex justify-between items-center mb-3">
            <h2 className="font-medium text-white">대본 입력 (1사분면)</h2>
            <button
              onClick={() => setScriptText("")}
              className="text-xs text-neutral-400 hover:text-white flex items-center bg-[#171717] border border-[#222] px-2 py-1 rounded"
            >
              <Eraser className="w-3 h-3 mr-1" /> 모두 지우기
            </button>
          </div>
          <div className="flex-1 relative border border-[#222] rounded-lg p-3 bg-black focus-within:border-neutral-500 transition-colors">
            <textarea
              value={scriptText}
              onChange={(e) => setScriptText(e.target.value)}
              className="w-full h-full bg-transparent resize-none focus:outline-none text-sm text-neutral-200 leading-relaxed placeholder:text-neutral-700"
              placeholder="여기에 원본 대본을 붙여넣으세요..."
            />
          </div>
        </div>

        {/* 2사분면 (우상단) */}
        <div className="w-1/2 bg-[#0a0a0a] border border-[#222] rounded-xl p-4 flex flex-row gap-4">
          {/* 젬스 입력 (좌) */}
          <div className="w-1/2 flex flex-col relative">
            <div className="flex justify-between items-center mb-3">
              <h2 className="font-medium text-white">젬스 입력</h2>
              <button
                onClick={handleClearGemInput}
                className="text-xs text-neutral-400 hover:text-white flex items-center bg-[#171717] border border-[#222] px-2 py-1 rounded"
              >
                <Eraser className="w-3 h-3 mr-1" /> 비우기
              </button>
            </div>
            <div className="flex-1 flex flex-col border border-[#222] rounded-lg p-3 bg-black focus-within:border-neutral-500 transition-colors">
              <input
                type="text"
                value={gemTitle}
                onChange={(e) => setGemTitle(e.target.value)}
                className="w-full bg-transparent border-b border-[#222] pb-2 mb-2 focus:outline-none focus:border-neutral-500 text-sm font-semibold text-white placeholder:text-neutral-700"
                placeholder="젬스 제목..."
              />
              <textarea
                value={gemInputText}
                onChange={(e) => setGemInputText(e.target.value)}
                className="w-full flex-1 bg-transparent resize-none focus:outline-none text-sm text-neutral-200 leading-relaxed placeholder:text-neutral-700 mt-1"
                placeholder="상세 프롬프트..."
              />
            </div>
            <button
              onClick={handleAddGem}
              className="mt-3 w-full bg-white hover:bg-neutral-200 text-black text-sm py-2 rounded-lg font-medium transition-colors"
            >
              {"새 젬스로 저장"}
            </button>
          </div>
          {/* 젬스 목록 (우) */}
          <div className="w-1/2 flex flex-col">
            <div className="flex justify-between items-center mb-3">
              <h2 className="font-medium text-white">젬스 목록</h2>
              <button className="text-neutral-400 hover:text-white bg-[#171717] border border-[#222] p-1 rounded">
                <RefreshCw className="w-3 h-3" />
              </button>
            </div>
            <div className="flex text-xs text-neutral-500 border-b border-[#222] pb-2 mb-2 pl-2">
              <div className="w-12 text-center">상태</div>
              <div className="flex-1">제목</div>
              <div className="w-10 text-center">삭제</div>
            </div>
            <div className="flex-1 overflow-y-auto space-y-2 pr-1">
              {gems.map((gem) => (
                <div
                  key={gem.id}
                  onClick={() => handleSelectGem(gem)}
                  className={`flex items-center p-2 rounded-lg border text-sm transition-all cursor-pointer ${selectedGemId === gem.id ? "bg-neutral-900 border-neutral-700" : "bg-black border-neutral-800/50 hover:border-neutral-700"}`}
                >
                  <div className="w-12 text-center text-xs text-emerald-400 font-medium">
                    완료
                  </div>
                  <div className="flex-1 truncate text-white pl-2 font-medium">
                    {gem.name}
                  </div>
                  <div className="w-10 text-center">
                    <button
                      className="text-neutral-500 hover:text-red-400"
                      onClick={(e) => { e.stopPropagation(); handleDeleteGem(gem.id); }}
                    >
                      <Trash2 className="w-4 h-4 mx-auto" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* ========================================================= */}
      {/* 🔽 [하단 구역] 3사분면(옵션 세팅용) & 4사분면(작업 목록용) */}
      {/* ========================================================= */}
      <div className="flex flex-row gap-4 h-[41vh] w-full">
        {/* 3사분면 (좌하단 - 다국어 옵션 세팅) */}
        <div className="w-1/2 bg-[#0a0a0a] border border-[#222] rounded-xl p-4 flex flex-col">
          <div className="flex justify-between items-center mb-3">
            <h2 className="font-medium text-white font-sans">
              출력 언어 선택 (Multi-Audio)
            </h2>
            <button
              onClick={() => setSelectedLangs(["ko"])}
              className="text-xs text-neutral-400 hover:text-white flex items-center bg-[#171717] border border-[#222] px-2 py-1 rounded"
            >
              <Eraser className="w-3 h-3 mr-1" /> 초기화
            </button>
          </div>

          <div className="flex-1 grid grid-cols-2 gap-3 p-2">
            {languageOptions.map((lang) => (
              <div
                key={lang.id}
                onClick={() => toggleLanguage(lang.id)}
                className={`flex items-center justify-between p-4 rounded-xl border-2 cursor-pointer transition-all ${
                  selectedLangs.includes(lang.id)
                    ? "bg-neutral-900/50 border-white"
                    : "bg-black border-neutral-800 hover:border-neutral-700 text-neutral-400"
                }`}
              >
                <div className="flex items-center gap-3">
                  <span className="text-2xl">{lang.flag}</span>
                  <span
                    className={`font-semibold ${selectedLangs.includes(lang.id) ? "text-white" : "text-neutral-400"}`}
                  >
                    {lang.label}
                  </span>
                </div>
                {/* 체크 표시 아이콘 (선택 시만 노출) */}
                <div
                  className={`w-5 h-5 rounded-full border-2 flex items-center justify-center ${
                    selectedLangs.includes(lang.id)
                      ? "bg-white border-white"
                      : "border-neutral-800"
                  }`}
                >
                  {selectedLangs.includes(lang.id) && (
                    <div className="w-2 h-2 bg-black rounded-full" />
                  )}
                </div>
              </div>
            ))}
          </div>

          <div className="mt-3 p-3 bg-black rounded-lg border border-neutral-800">
            <p className="text-[11px] text-neutral-500 mb-1 font-semibold uppercase tracking-wider">
              전송 데이터 프리뷰
            </p>
            <p className="text-xs text-neutral-300 font-mono italic">
              export_languages: ["{selectedLangs.join('", "')}"]
            </p>
          </div>
        </div>

        {/* 4사분면 (우하단 - 개조용) */}
        <div className="w-1/2 bg-[#0a0a0a] border border-[#222] rounded-xl p-4 flex flex-row gap-4">
          {/* 구조 복붙 좌측 */}
          <div className="w-1/2 flex flex-col relative">
            <div className="flex justify-between items-center mb-3">
              <h2 className="font-medium text-white">대본 목록</h2>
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
                value={selectedScript?.title || ""}
                onChange={(e) =>
                  setSelectedScript({
                    ...selectedScript,
                    title: e.target.value,
                  })
                }
                className="w-full bg-transparent border-b border-[#222] pb-2 mb-2 focus:outline-none focus:border-neutral-500 text-sm font-semibold text-white placeholder:text-neutral-700"
                placeholder="제목..."
              />
              <textarea
                value={selectedScript?.generatedScript || ""}
                onChange={(e) =>
                  setSelectedScript({
                    ...selectedScript,
                    generatedScript: e.target.value,
                  })
                }
                className="w-full flex-1 bg-transparent resize-none focus:outline-none text-sm text-neutral-200 leading-relaxed placeholder:text-neutral-700 mt-1"
                placeholder="내용..."
              />
            </div>
            <button
              onClick={handleAddScript}
              disabled={isLoading}
              className={`mt-3 w-full text-sm py-2 rounded-lg font-medium transition-colors ${
                isLoading
                  ? "bg-neutral-800 text-neutral-500 cursor-not-allowed" // 🔒 잠겼을 때 칙칙한 색
                  : "bg-white text-black hover:bg-neutral-200" // 🔓 평소 색상
              }`}
            >
              {isLoading ? "대본화 작업 중... ⏳" : "대본화 (생성 액션 버튼)"}
            </button>
          </div>
          {/* 구조 복붙 우측 */}
          <div className="w-1/2 flex flex-col">
            <div className="flex justify-between items-center mb-3">
              <h2 className="font-medium text-white">작업 목록 (4사분면)</h2>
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
              {scripts.map((item) => (
                <div
                  key={item.id}
                  onClick={() => handleSelectScript(item)}
                  className={`flex items-center p-2 rounded-lg border text-sm transition-all cursor-pointer ${selectedScript?.id === item.id ? "bg-neutral-900 border-neutral-700" : "bg-black border-neutral-800/50 hover:border-neutral-700"}`}
                >
                  <div className="w-12 text-center text-xs text-neutral-400 font-bold">
                    {item?.status}
                  </div>
                  <div className="flex-1 truncate text-white pl-2 font-medium">
                    {item?.title}
                  </div>
                  <div className="w-10 text-center flex items-center justify-center gap-1">
                    <button
                      className="text-neutral-500 hover:text-red-400"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <Trash2
                        className="w-4 h-4 mx-auto"
                        onClick={() => handleDeleteScript(item.id)}
                      />
                    </button>
                    <button
                      className="text-neutral-500 hover:text-emerald-400"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <Play
                        className="w-4 h-4 mx-auto"
                        onClick={() => handleCreateProject()}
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
  );
}
