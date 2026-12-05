/*
 * Caderno em modo atividade: guarda a resolução no servidor enquanto o aluno escreve.
 *
 * - Cada mudança vai primeiro para este aparelho (localStorage) e depois para o servidor.
 *   Sem internet, fica marcada como "pendente" e é reenviada quando a conexão volta.
 * - Cada envio leva a versão que o aparelho tinha. Se outro aparelho gravou antes, o
 *   servidor recusa e devolve o que tem; o aluno escolhe com qual ficar (nada se perde
 *   sem ele decidir).
 * - Os envios saem um de cada vez, na ordem: dois envios ao mesmo tempo com a mesma
 *   versão dariam conflito falso.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { api, ErroServidor, type AtividadeAluno, type LinhaGuardada, type QuestaoAluno } from "../escola/api";
import type { Resultado, TipoErro } from "./cas/tipos";

const PREFIXO = "atlas-caderno:questao:";
export const LIMITE_LINHAS = 60;
export const LIMITE_CARACTERES = 300;

interface Local {
  versao: number;
  linhas: LinhaGuardada[];
  /** Ainda não chegou ao servidor. */
  pendente: boolean;
}

function lerLocal(questaoId: string): Local | null {
  try {
    const v = JSON.parse(localStorage.getItem(PREFIXO + questaoId) ?? "null") as Local | null;
    return v && Array.isArray(v.linhas) && typeof v.versao === "number" ? v : null;
  } catch {
    return null;
  }
}

function gravarLocal(questaoId: string, dados: Local) {
  try {
    localStorage.setItem(PREFIXO + questaoId, JSON.stringify(dados));
  } catch {
    /* armazenamento cheio ou bloqueado: segue só com o servidor */
  }
}

/** Para comparar resoluções sem depender da ordem das chaves. */
const canonico = (linhas: LinhaGuardada[]) => JSON.stringify(linhas.map((l) => [l.texto, l.estado, l.tipo ?? null]));

/** O que está no editor, no formato guardado. Linhas vazias no fim não contam. */
export function paraGuardar(linhas: string[], resultado: Resultado | null): LinhaGuardada[] {
  let fim = linhas.length;
  while (fim > 0 && !linhas[fim - 1]!.trim()) fim--;
  return linhas.slice(0, Math.min(fim, LIMITE_LINHAS)).map((bruto, i) => {
    const texto = bruto.slice(0, LIMITE_CARACTERES);
    const r = resultado?.linhas[i];
    // Sem conferência para este texto: "indeciso" (o painel mostra só "fazendo").
    const estado = !texto.trim() ? "vazia" : r && r.estado !== "vazia" ? r.estado : "indeciso";
    return { texto, estado, tipo: estado === "indeciso" || estado === "vazia" ? null : (r?.tipo ?? null) };
  });
}

/** Refaz as marcas das linhas a partir do que foi guardado (sem precisar conferir de novo). */
export function resultadoGuardado(linhas: LinhaGuardada[]): Resultado | null {
  if (!linhas.some((l) => l.estado !== "indeciso" && l.estado !== "vazia")) return null;
  const i = linhas.findIndex((l) => l.estado === "erro");
  return {
    linhas: linhas.map((l, k) => ({
      linha: k + 1,
      estado: l.estado === "indeciso" ? "vazia" : l.estado,
      tipo: l.tipo as TipoErro | null,
      nota: null,
      latex: null,
    })),
    primeiro_erro: i < 0 ? null : i + 1,
    tipo_erro: i < 0 ? null : (linhas[i]!.tipo as TipoErro | null),
    final: "sem_gabarito",
  };
}

/**
 * Envia tudo o que ficou pendente neste aparelho (antes de sair, num aparelho compartilhado).
 * Devolve quantas resoluções continuam sem chegar ao servidor.
 */
export async function enviarPendentes(): Promise<number> {
  let faltam = 0;
  for (const chave of Object.keys(localStorage)) {
    if (!chave.startsWith(PREFIXO)) continue;
    const questaoId = chave.slice(PREFIXO.length);
    const local = lerLocal(questaoId);
    if (!local?.pendente) continue;
    try {
      const r = await api.salvarResolucao(questaoId, local.versao, local.linhas);
      if ("versao" in r) gravarLocal(questaoId, { versao: r.versao, linhas: local.linhas, pendente: false });
      else faltam++;
    } catch {
      faltam++;
    }
  }
  return faltam;
}

export type Envio = "guardado" | "guardando" | "sem_rede" | "conflito" | "erro" | "fechada";

export interface QuestaoGuardada {
  carregando: boolean;
  erro: string;
  atividade: AtividadeAluno | null;
  questao: QuestaoAluno | null;
  envio: Envio;
  mensagemEnvio: string;
  /** O que está no servidor quando outro aparelho gravou antes. */
  conflito: LinhaGuardada[] | null;
  /** Guarda depois de uma pausa na digitação. */
  agendar: (linhas: LinhaGuardada[]) => void;
  /** Guarda já; devolve se chegou ao servidor. */
  salvarAgora: (linhas: LinhaGuardada[]) => Promise<boolean>;
  ficarComEste: () => void;
  usarGuardado: () => void;
}

const PAUSA_MS = 1200;
const NOVA_TENTATIVA_MS = 20_000;

export function useQuestaoGuardada(
  atividadeId: string | null,
  questaoId: string | null,
  aoCarregar: (linhas: LinhaGuardada[], situacao: QuestaoAluno["situacao"] | null) => void,
): QuestaoGuardada {
  const [carregando, setCarregando] = useState(!!questaoId);
  const [erro, setErro] = useState("");
  const [atividade, setAtividade] = useState<AtividadeAluno | null>(null);
  const [envio, setEnvio] = useState<Envio>("guardado");
  const [mensagemEnvio, setMensagemEnvio] = useState("");
  const [conflito, setConflito] = useState<{ versao: number; linhas: LinhaGuardada[] } | null>(null);

  const versao = useRef(0);
  const ultimoEnviado = useRef("[]");
  const ultimas = useRef<LinhaGuardada[] | null>(null);
  const fila = useRef<Promise<unknown>>(Promise.resolve());
  const relogio = useRef<number | null>(null);
  const emConflito = useRef(false);
  const fechada = useRef(false);
  const aoCarregarRef = useRef(aoCarregar);
  aoCarregarRef.current = aoCarregar;

  const enviar = useCallback(
    (linhas: LinhaGuardada[]): Promise<boolean> => {
      if (!questaoId) return Promise.resolve(false);
      ultimas.current = linhas;
      const trabalho = async (): Promise<boolean> => {
        if (emConflito.current || fechada.current) return false;
        const texto = canonico(linhas);
        if (texto === ultimoEnviado.current) {
          gravarLocal(questaoId, { versao: versao.current, linhas, pendente: false });
          setEnvio("guardado");
          return true;
        }
        gravarLocal(questaoId, { versao: versao.current, linhas, pendente: true });
        setEnvio("guardando");
        try {
          const r = await api.salvarResolucao(questaoId, versao.current, linhas);
          if ("versao" in r) {
            versao.current = r.versao;
            ultimoEnviado.current = texto;
            // Só marca como enviado se nada mais novo foi escrito enquanto isso.
            if (ultimas.current === linhas) gravarLocal(questaoId, { versao: r.versao, linhas, pendente: false });
            setEnvio("guardado");
            setMensagemEnvio("");
            return true;
          }
          emConflito.current = true;
          setConflito(r.conflito);
          setEnvio("conflito");
          return false;
        } catch (falha) {
          if (falha instanceof ErroServidor && falha.status === 403) {
            fechada.current = true;
            setEnvio("fechada");
          } else {
            setEnvio(falha instanceof ErroServidor && falha.status === 0 ? "sem_rede" : "erro");
          }
          setMensagemEnvio(falha instanceof ErroServidor ? falha.message : "Não foi possível guardar.");
          return false;
        }
      };
      const vez = fila.current.then(trabalho, trabalho);
      fila.current = vez;
      return vez;
    },
    [questaoId],
  );

  // Carrega a questão do servidor e junta com o que estiver pendente neste aparelho.
  useEffect(() => {
    if (!atividadeId || !questaoId) return;
    let vivo = true;
    setCarregando(true);
    api
      .atividadeDoAluno(atividadeId)
      .then((a) => {
        if (!vivo) return;
        const q = a.questoes.find((x) => x.id === questaoId);
        if (!q) throw new ErroServidor(404, "Questão não encontrada nesta atividade.");
        setAtividade(a);
        fechada.current = !a.aberta;
        if (!a.aberta) setEnvio("fechada");
        versao.current = q.versao;
        ultimoEnviado.current = canonico(q.linhas);
        const local = lerLocal(questaoId);
        if (a.aberta && local?.pendente && canonico(local.linhas) !== canonico(q.linhas)) {
          aoCarregarRef.current(local.linhas, null);
          if (local.versao === q.versao) {
            void enviar(local.linhas);
          } else {
            // Este aparelho tem algo que não chegou e o servidor tem uma versão mais nova.
            versao.current = local.versao;
            emConflito.current = true;
            ultimas.current = local.linhas;
            setConflito({ versao: q.versao, linhas: q.linhas });
            setEnvio("conflito");
          }
        } else {
          gravarLocal(questaoId, { versao: q.versao, linhas: q.linhas, pendente: false });
          aoCarregarRef.current(q.linhas, q.situacao);
        }
      })
      .catch((falha: unknown) => {
        if (!vivo) return;
        if (falha instanceof ErroServidor && falha.status === 401) {
          window.location.hash = "#/aluno/entrar";
          return;
        }
        setErro(falha instanceof ErroServidor ? falha.message : "Não foi possível abrir a questão.");
      })
      .finally(() => vivo && setCarregando(false));
    return () => {
      vivo = false;
    };
  }, [atividadeId, questaoId, enviar]);

  const agendar = useCallback(
    (linhas: LinhaGuardada[]) => {
      ultimas.current = linhas;
      // Já fica no aparelho: fechar a aba antes da pausa não perde nada.
      if (questaoId && !emConflito.current && !fechada.current && canonico(linhas) !== ultimoEnviado.current) {
        gravarLocal(questaoId, { versao: versao.current, linhas, pendente: true });
      }
      if (relogio.current) window.clearTimeout(relogio.current);
      relogio.current = window.setTimeout(() => void enviar(linhas), PAUSA_MS);
    },
    [enviar, questaoId],
  );

  const salvarAgora = useCallback(
    (linhas: LinhaGuardada[]) => {
      if (relogio.current) window.clearTimeout(relogio.current);
      return enviar(linhas);
    },
    [enviar],
  );

  // Sem internet: tenta de novo quando a conexão volta e, por garantia, de tempos em tempos.
  useEffect(() => {
    if (envio !== "sem_rede" && envio !== "erro") return;
    const tentar = () => ultimas.current && void enviar(ultimas.current);
    window.addEventListener("online", tentar);
    const intervalo = window.setInterval(tentar, NOVA_TENTATIVA_MS);
    return () => {
      window.removeEventListener("online", tentar);
      window.clearInterval(intervalo);
    };
  }, [envio, enviar]);

  // Ao sair da página com algo agendado, envia na hora.
  useEffect(
    () => () => {
      if (relogio.current && ultimas.current) {
        window.clearTimeout(relogio.current);
        void enviar(ultimas.current);
      }
    },
    [enviar],
  );

  const ficarComEste = useCallback(() => {
    if (!conflito) return;
    versao.current = conflito.versao;
    emConflito.current = false;
    setConflito(null);
    if (ultimas.current) void enviar(ultimas.current);
  }, [conflito, enviar]);

  const usarGuardado = useCallback(() => {
    if (!conflito || !questaoId) return;
    versao.current = conflito.versao;
    ultimoEnviado.current = canonico(conflito.linhas);
    ultimas.current = conflito.linhas;
    emConflito.current = false;
    gravarLocal(questaoId, { versao: conflito.versao, linhas: conflito.linhas, pendente: false });
    aoCarregarRef.current(conflito.linhas, null);
    setConflito(null);
    setEnvio("guardado");
  }, [conflito, questaoId]);

  return {
    carregando,
    erro,
    atividade,
    questao: atividade?.questoes.find((q) => q.id === questaoId) ?? null,
    envio,
    mensagemEnvio,
    conflito: conflito?.linhas ?? null,
    agendar,
    salvarAgora,
    ficarComEste,
    usarGuardado,
  };
}
