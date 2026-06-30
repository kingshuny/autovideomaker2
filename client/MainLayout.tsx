import { Outlet, NavLink, useNavigate } from "react-router-dom"
import { privateRouter, baseUrl } from "./src/router/routerConfig"
import { Home, Compass, FileText, Layers, Settings } from "lucide-react"

// Helper function to return the correct icon for each route path
const getMenuIcon = (path: string) => {
    switch (path.toLowerCase()) {
        case "home":
            return <Home size={16} />
        case "discoverypage":
            return <Compass size={16} />
        case "scriptpage":
            return <FileText size={16} />
        case "projectpage":
            return <Layers size={16} />
        case "settingpage":
            return <Settings size={16} />
        default:
            return <FileText size={16} />
    }
}

// Helper to format menu titles beautifully
const getMenuLabel = (path: string) => {
    switch (path.toLowerCase()) {
        case "home":
            return "Home"
        case "discoverypage":
            return "Material Discovery"
        case "scriptpage":
            return "Script Studio"
        case "projectpage":
            return "Projects"
        case "settingpage":
            return "Settings"
        default:
            return path
    }
}

export function MainLayout() {
    // 1. privateRouter 배열에서 id가 'main'인 객체를 찾고, 그 안의 children(방 목록)만 빼옵니다.
    const mainRouteConfig = privateRouter.find((route) => route.id === "main")
    const menuList = mainRouteConfig?.children || []
    const navigate = useNavigate()

    return (
        <div className="container">
            <header className="main-section-header">
                <h1 onClick={() => navigate(`${baseUrl}/home`)}>
                    <span className="logo-icon">▲</span>
                    <span>VIDEO MAKER V2</span>
                </h1>
            </header>
            <section className="main-section-frame">
                <nav className="main-section-navi">
                    {/* 2. 빼온 방 목록(menuList)을 컨베이어 벨트에 올려 map으로 돌립니다. */}
                    {menuList.map((menu) => {
                        // 🚀 핵심 예외 처리: path가 없거나(index: true), 에러 페이지(*)인 경우는 버튼을 만들지 않고 패스합니다.
                        if (!menu.path || menu.path === "*") return null

                        return (
                            <NavLink
                                key={menu.id || menu.path} // 고유 식별자 부여
                                to={`${baseUrl}/${menu.path}`} // 실제 이동할 풀 주소 (예: /ui/app/home)
                                className={({ isActive }) =>
                                    isActive ? "menu-btn active" : "menu-btn"
                                }
                            >
                                {getMenuIcon(menu.path)}
                                <span>{getMenuLabel(menu.path)}</span>
                            </NavLink>
                        )
                    })}
                </nav>
                <div className="main-section">
                    <div className="main-section-content-container">
                        <Outlet />
                    </div>
                    <div className={`main-section-footer tab-horizontal`}></div>
                </div>
            </section>
        </div>
    )
}
