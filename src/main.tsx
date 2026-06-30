import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import App from "./App";
import { ServiceWorkerRegister } from "./components/ServiceWorkerRegister";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ServiceWorkerRegister />
    <App />
  </StrictMode>
);
