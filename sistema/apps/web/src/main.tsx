import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./base.css";
import App from "./App";
import { registrarServiceWorker } from "./swRegistro";

void registrarServiceWorker();

const raiz = document.getElementById("raiz");
if (!raiz) throw new Error("Elemento #raiz não encontrado");
createRoot(raiz).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
