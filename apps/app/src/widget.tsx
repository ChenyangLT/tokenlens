import React from "react";
import { createRoot } from "react-dom/client";
import { AppProvider } from "./store";
import WidgetView from "./components/WidgetView";
import "./styles.css";

const params = new URLSearchParams(window.location.search);
if (params.get("preview") === "1") document.body.classList.add("widget-preview");

const container = document.getElementById("root");
if (!container) throw new Error("Root element #root not found");

createRoot(container).render(
  <React.StrictMode>
    <AppProvider>
      <WidgetView />
    </AppProvider>
  </React.StrictMode>,
);
