import {
    createBrowserRouter,
    Navigate,
    type RouteObject,
} from "react-router-dom"
import { MainLayout } from "../../MainLayout"
import DiscoveryPage from "@/pages/discovery/DiscoveryPage"
import ScriptPage from "@/pages/scriptPage/ScriptPage"
import ProjectPage from "@/pages/projectPage/ProjectPage"

export const baseUrl = "/ui/app"

const publicRouter: RouteObject[] = [
    { id: "login", path: "login", element: <>test</> },
    { path: "*", element: <Navigate to={"/login"} /> },
]

const privateRouter: RouteObject[] = [
    {
        id: "main",
        path: baseUrl,
        element: <MainLayout />,
        children: [
            { index: true, element: <Navigate to="ScriptPage" replace /> },
            // {
            //     id: "home",
            //     path: "home",
            //     element: <>home</>,
            // },
            {
                id: "DiscoveryPage",
                path: "DiscoveryPage",
                element: <DiscoveryPage />,
            },
            {
                id: "ScriptPage",
                path: "ScriptPage",
                element: <ScriptPage />,
            },
            {
                id: "ProjectPage",
                path: "ProjectPage",
                element: <ProjectPage />,
            },
            // {
            //     id: "SettingPage",
            //     path: "SettingPage",
            //     element: <>SettingPage</>,
            // },
        ],
    },
    { path: "start", element: "start" },
    { path: "*", element: <Navigate to={baseUrl} /> },
]

const routerConfig = {
    publicRouter: createBrowserRouter(publicRouter, {
        future: {
            v7_relativeSplatPath: true,
        },
    }),
    privateRouter: createBrowserRouter(privateRouter, {
        future: {
            v7_relativeSplatPath: true,
        },
    }),
}

export { privateRouter, publicRouter, routerConfig }
