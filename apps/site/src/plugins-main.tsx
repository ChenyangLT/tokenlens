import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { PluginsDocs } from "./PluginsDocs";
import "./styles/base.css";
import "./styles/docs.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <PluginsDocs />
  </StrictMode>,
);
