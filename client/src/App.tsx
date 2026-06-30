import { RouterProvider } from "react-router-dom";
import { routerConfig } from "./router/routerConfig";
import "./App.css";

function App() {
  const router = true ? routerConfig.privateRouter : routerConfig.privateRouter;

  return (
    <>
      <RouterProvider router={router} />
    </>
  );
}

export default App;
