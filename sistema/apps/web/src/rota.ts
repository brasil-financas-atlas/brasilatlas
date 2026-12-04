import { useEffect, useState } from "react";

/** Rotas pelo "#" do endereço: #/caderno?problema=juros-1. Funciona em hospedagem estática. */
export interface Rota {
  caminho: string;
  parametros: URLSearchParams;
}

function lerRota(): Rota {
  const bruto = window.location.hash.replace(/^#/, "") || "/";
  const [caminho = "/", consulta = ""] = bruto.split("?");
  return { caminho, parametros: new URLSearchParams(consulta) };
}

export function useRota(): Rota {
  const [rota, setRota] = useState(lerRota);
  useEffect(() => {
    const aoMudar = () => setRota(lerRota());
    window.addEventListener("hashchange", aoMudar);
    return () => window.removeEventListener("hashchange", aoMudar);
  }, []);
  return rota;
}
