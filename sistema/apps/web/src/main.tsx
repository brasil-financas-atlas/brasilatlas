import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./base.css";
import App from "./App";

const raiz = document.getElementById("raiz");
if (!raiz) throw new Error("Elemento #raiz não encontrado");
createRoot(raiz).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
