import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import IAguara from "../design/IAguara";
import { useFonteIA } from "../ia/contexto";
import katex from "katex";
import "katex/dist/katex.min.css";
import Icone from "./Icone";
import FolhaCaneta, { type ControleFolha, type MotivoMudanca } from "./caneta/FolhaCaneta";
import {
  assinatura,
  imagemDaLinha,
  inserirLinhaDepois,
  lerTintaGuardada,
  linhaDoTraco,
  paraGuardarTinta,
  removerLinha as removerLinhaDaTinta,
  tracosPorLinha,
  type Traco,
} from "./caneta/tinta";
import {
  fotoDisponivel,
  iaDeTeste,
  leitorDeLetra,
  leituraSuspeita,
  lerFotoDaPagina,
  leituraPedeEntrar,
  ligarLeituraDoServidor,
} from "./ia/leitura";
import {
  ATRASO_CONFIRMACAO_MS,
  erroOcultoPorConfirmacao,
  estadoVisivelDaLinha,
  linhaComErroPendente,
  precisaConfirmarLeitura,
  type LeituraCaneta,
} from "./confirmacaoLeitura";
import MarcaLinha, { type EstadoMarca } from "./MarcaLinha";
import CartaoDica from "./CartaoDica";
import { Ouvir } from "../voz";
import { mensagemFinal } from "./dicas";
import { DICA_SEM_ERRO } from "../../../api/src/dicas-prontas";
import { api, ErroServidor } from "../escola/api";
import { emDemonstracao } from "../escola/estadoDemonstracao";
import { LIMITE_CARACTERES, LIMITE_LINHAS, paraGuardar, resultadoGuardado, useQuestaoGuardada, type Envio } from "./guardar";
import { observarProgressoVerificador, prepararVerificador, verificarLinhas } from "./cas/casCliente";
import { textoProgressoVerificador } from "./cas/progresso";
import type { ProgressoVerificador, Resultado } from "./cas/tipos";
import { PROBLEMAS } from "../problemas";
import { ComConceitos } from "../conceitos/Conceito";
import { registrar } from "../aluno/historico";
import { instrucaoCaneta } from "./textos";
import { comConta, contaDisponivel } from "../conta/sessao";
import { PAUSA_DIGITACAO_VIVO_MS, pareceCompleta } from "./aoVivo";
import "./caderno.css";
import RevisaoIAguara from "./RevisaoIAguara";
import { avisoDeSentido } from "./sentido";

/* ==========================================================================
   Caderno inteligente: resolução digitada, uma conta por linha.
   O verificador simbólico (SymPy, no próprio navegador) confere cada linha
   contra a anterior e aponta o PRIMEIRO erro com uma dica.

   Dois modos:
   - livre (problemas de exemplo ou enunciado colado): nada sai do aparelho;
   - atividade (questão publicada pelo professor): a resolução é guardada no
     servidor (guardar.ts), a dica vem do servidor e a resposta final é conferida
     lá, porque o gabarito nunca vem para o aparelho do aluno.
   ========================================================================== */

type Situacao = "carregando" | "pronto" | "conferindo" | "falhou";

interface Rascunho {
  linhas: string[];
  enunciado: string;
}

const LINHAS_INICIAIS = [""];
const chaveRascunho = (problemaId: string | null) => `atlas-caderno:${problemaId ?? "livre"}`;

function lerRascunho(problemaId: string | null): Rascunho | null {
  try {
    const salvo = JSON.parse(localStorage.getItem(chaveRascunho(problemaId)) ?? "null") as Rascunho | null;
    if (salvo && Array.isArray(salvo.linhas) && salvo.linhas.length) return salvo;
  } catch {
    /* rascunho corrompido: começa do zero */
  }
  return null;
}

/* Caneta ou teclado: escolha guardada neste aparelho; em tela de toque começa na caneta. */
type Modo = "caneta" | "teclado";
const CHAVE_MODO = "atlas-caderno:modo";
const CHAVE_LINHAS = "atlas-caderno:linhas-grandes";
const toque = () => typeof matchMedia !== "undefined" && matchMedia("(pointer: coarse)").matches;
function lerPreferencia(chave: string): string | null {
  try {
    return localStorage.getItem(chave);
  } catch {
    return null;
  }
}
function gravarPreferencia(chave: string, valor: string) {
  try {
    localStorage.setItem(chave, valor);
  } catch {
    /* sem armazenamento: vale só nesta visita */
  }
}

/* A tinta fica só neste aparelho (nunca vai para o servidor). */
const chaveTinta = (problemaId: string | null, questaoId: string | null) =>
  questaoId ? `atlas-caderno:tinta:questao:${questaoId}` : `atlas-caderno:tinta:${problemaId ?? "livre"}`;
function lerTinta(chave: string): Traco[] {
  try {
    return lerTintaGuardada(JSON.parse(localStorage.getItem(chave) ?? "null"));
  } catch {
    return [];
  }
}

/* Conferência ao vivo no modo caneta: a linha só é conferida quando a caneta muda de linha
   ou fica parada um tempo (uma pausa no meio da linha não pode virar veredito de meia linha). */
const PAUSA_TROCA_DE_LINHA_MS = 150;
const PAUSA_LINHA_MS = 2200;
const PAUSA_BORRACHA_MS = 900;
const PAUSA_DIGITACAO_MS = 600;

const NOTAS: Record<string, string> = {
  arredondamento: "Certo, com arredondamento de centavos.",
  descartou_raiz_falsa: "Certo: você descartou a raiz que não serve.",
  substituicao: "Substituição de valores: confira se os dados batem com o enunciado.",
  integral: "Integral conferida derivando o resultado.",
  conta_ao_lado: "Conta ao lado: certa.",
  conta_certa: "Conta certa.",
  nova_conta: "Conta nova: certa.",
  confere_enunciado: "Confere com a equação do enunciado.",
};

/** Dica quando a linha 1 não é a equação do enunciado (cópia errada). */
const DICA_COPIA = "Compare a linha 1 com a equação do enunciado: cada número e cada sinal estão iguais?";

function marcarLinhasComTinta(tracos: Traco[]): boolean[] {
  const com: boolean[] = [];
  for (const t of tracos) com[linhaDoTraco(t)] = true;
  return com;
}

function linhasIguais(a: readonly string[], b: readonly string[]): boolean {
  return a.length === b.length && a.every((l, i) => l === b[i]);
}

function notaDaLinha(r: Resultado["linhas"][number] | undefined): string | null {
  if (!r) return null;
  if (r.motivo) return r.motivo;
  if (r.nota === "continua_linha" && r.continua) return `Certo: continua a conta da linha ${r.continua}.`;
  return (r.nota && NOTAS[r.nota]) || null;
}

function Formula({ latex, texto }: { latex: string | null; texto: string }) {
  const html = useMemo(() => {
    if (!latex) return null;
    try {
      return katex.renderToString(latex, { throwOnError: false, trust: false, strict: "ignore" });
    } catch {
      return null;
    }
  }, [latex]);
  if (!html) return <span className="caderno-previa caderno-previa--texto">{texto}</span>;
  // KaTeX gera HTML seguro (trust: false impede links e comandos perigosos).
  return <span className="caderno-previa" dangerouslySetInnerHTML={{ __html: html }} />;
}

const AVISO_ENVIO: Record<Envio, string> = {
  guardado: "Guardado",
  guardando: "Guardando...",
  sem_rede: "Sem internet: guardado neste aparelho",
  conflito: "Escolha qual versão manter",
  erro: "Não foi possível guardar",
  fechada: "Atividade encerrada: só leitura",
};

interface Props {
  problemaId: string | null;
  atividadeId?: string | null;
  questaoId?: string | null;
}

export default function CadernoPage({ problemaId, atividadeId = null, questaoId = null }: Props) {
  const modoAtividade = !!(atividadeId && questaoId);
  const problema = useMemo(
    () => (modoAtividade ? null : (PROBLEMAS.find((p) => p.id === problemaId) ?? null)),
    [problemaId, modoAtividade],
  );
  const gabarito = problema?.gabarito ?? null;

  const [enunciado, setEnunciado] = useState("");
  const [linhas, setLinhas] = useState<string[]>(LINHAS_INICIAIS);
  const [resultado, setResultado] = useState<Resultado | null>(null);
  // Conferência ao vivo (teclado): a cada Enter, as linhas prontas são conferidas sem o veredito final.
  const [parcial, setParcial] = useState<{ linhas: string[]; resultado: Resultado } | null>(null);
  const geracaoParcialRef = useRef(0);
  const [situacao, setSituacao] = useState<Situacao>("carregando");
  const [progressoVerificador, setProgressoVerificador] = useState<ProgressoVerificador | null>(null);
  const [mensagemErro, setMensagemErro] = useState("");
  const campos = useRef<(HTMLInputElement | null)[]>([]);
  const botoesLinha = useRef<(HTMLButtonElement | null)[]>([]);
  const focoPendente = useRef<number | null>(null);
  const focoBotaoPendente = useRef<number | null>(null);
  // Modo atividade: resposta final conferida no servidor e dica que veio de lá.
  const [finalServidor, setFinalServidor] = useState<"confere" | "nao_confere" | null>(null);
  const [dicaServidor, setDicaServidor] = useState<{ linha: number; texto: string; ajuda: boolean } | null>(null);
  const [terminando, setTerminando] = useState(false);

  // Caneta.
  const [modo, setModo] = useState<Modo>(() => {
    const salvo = lerPreferencia(CHAVE_MODO);
    return salvo === "caneta" || salvo === "teclado" ? salvo : toque() ? "caneta" : "teclado";
  });
  const [linhasGrandes, setLinhasGrandes] = useState(() => {
    const salvo = lerPreferencia(CHAVE_LINHAS);
    return salvo ? salvo === "sim" : toque();
  });
  const [borracha, setBorracha] = useState(false);
  const [editando, setEditando] = useState<number | null>(null);
  const folha = useRef<ControleFolha>(null);
  const chaveDaTinta = chaveTinta(problemaId, modoAtividade ? questaoId : null);
  const tinta = useRef<Traco[]>([]);
  const [tintaInicial, setTintaInicial] = useState<{ chave: string; tracos: Traco[]; vez: number }>({
    chave: "",
    tracos: [],
    vez: 0,
  });
  const [linhasComTinta, setLinhasComTinta] = useState<boolean[]>([]);
  const [leiturasCaneta, setLeiturasCaneta] = useState<(LeituraCaneta | undefined)[]>([]);
  const leiturasCanetaRef = useRef(leiturasCaneta);
  leiturasCanetaRef.current = leiturasCaneta;
  const [interacaoCaneta, setInteracaoCaneta] = useState(0);
  const linhasRef = useRef(linhas);
  linhasRef.current = linhas;
  const geracaoConferenciaRef = useRef(0);
  const linhasDoResultadoRef = useRef<string[] | null>(null);

  const guardada = useQuestaoGuardada(atividadeId, questaoId, (salvas, situacao) => {
    const textos = salvas.length ? salvas.map((l) => l.texto) : [""];
    const guardado = resultadoGuardado(salvas);
    geracaoConferenciaRef.current += 1;
    linhasDoResultadoRef.current = guardado ? textos.slice() : null;
    setLinhas(textos);
    setResultado(guardado);
    setFinalServidor(situacao === "conferida" ? "confere" : situacao === "nao_confere" ? "nao_confere" : null);
    setDicaServidor(null);
    setSituacao((s) => (s === "conferindo" ? "pronto" : s));
  });
  const somenteLeitura = modoAtividade && (guardada.envio === "fechada" || !!guardada.conflito || guardada.carregando);

  // Modo atividade: cada mudança vai para o servidor depois de uma pausa.
  const { agendar } = guardada;
  useEffect(() => {
    if (!modoAtividade || guardada.carregando || guardada.erro) return;
    agendar(paraGuardar(linhas, resultado));
  }, [modoAtividade, guardada.carregando, guardada.erro, linhas, resultado, agendar]);

  // Carrega o rascunho guardado neste aparelho (modo livre).
  const conferirAoAbrir = useRef(false);
  useEffect(() => {
    if (modoAtividade) return;
    const salvo = lerRascunho(problemaId);
    conferirAoAbrir.current = !!salvo;
    geracaoConferenciaRef.current += 1;
    linhasDoResultadoRef.current = null;
    setLinhas(salvo ? salvo.linhas : [""]);
    setEnunciado(salvo?.enunciado ?? "");
    setResultado(null);
    setParcial(null);
    setLeiturasCaneta([]);
    setSituacao((s) => (s === "conferindo" ? "pronto" : s));
  }, [problemaId, modoAtividade]);

  // Guarda o rascunho a cada mudança (modo livre).
  useEffect(() => {
    // Antes de o rascunho ser lido, a lista é a inicial: gravá-la apagaria o rascunho (o React, em
    // desenvolvimento, roda os efeitos duas vezes, e a segunda leitura encontraria a lista vazia).
    if (modoAtividade || linhas === LINHAS_INICIAIS) return;
    try {
      localStorage.setItem(chaveRascunho(problemaId), JSON.stringify({ linhas, enunciado } satisfies Rascunho));
    } catch {
      /* armazenamento cheio ou bloqueado: segue sem rascunho */
    }
  }, [linhas, enunciado, problemaId, modoAtividade]);

  // Liga o verificador em segundo plano assim que o caderno abre, com progresso em texto.
  const iniciarVerificador = useCallback(() => {
    setSituacao("carregando");
    setProgressoVerificador(null);
    return prepararVerificador();
  }, []);
  useEffect(() => {
    let vivo = true;
    const parar = observarProgressoVerificador((p) => {
      if (vivo) setProgressoVerificador(p);
    });
    iniciarVerificador()
      .then(() => vivo && setSituacao("pronto"))
      .catch(() => vivo && setSituacao("falhou"));
    return () => {
      vivo = false;
      parar();
    };
  }, [iniciarVerificador]);

  // Leitura de letra: só quando o servidor tem um leitor ligado (LEITURA_IA). Na demonstração, nunca.
  const [iaLigada, setIaLigada] = useState(false);
  // O servidor pediu conta para ler a letra: a tela para de prometer a leitura e ensina a conferir digitando.
  const [pedeEntrar, setPedeEntrar] = useState(() => leituraPedeEntrar());
  // Dica do erro escrita pela IA no caderno livre (só texto), mesmo com a leitura de letra desligada.
  const [dicaIa, setDicaIa] = useState(false);
  useEffect(() => {
    if (emDemonstracao()) return;
    let vivo = true;
    void ligarLeituraDoServidor().then((ligou) => {
      if (!vivo) return;
      setIaLigada(ligou);
      setDicaIa(iaDeTeste());
    });
    return () => {
      vivo = false;
    };
  }, []);

  const guardarTinta = useRef<ReturnType<typeof setTimeout> | null>(null);
  const tintaPendente = useRef<{ chave: string; tracos: Traco[] } | null>(null);
  const gravarTintaAgora = useCallback(() => {
    if (guardarTinta.current) {
      clearTimeout(guardarTinta.current);
      guardarTinta.current = null;
    }
    const pendente = tintaPendente.current;
    if (!pendente) return;
    tintaPendente.current = null;
    try {
      if (pendente.tracos.length) localStorage.setItem(pendente.chave, JSON.stringify(paraGuardarTinta(pendente.tracos)));
      else localStorage.removeItem(pendente.chave);
    } catch {
      /* armazenamento cheio: a tinta vale só nesta visita */
    }
  }, []);

  // Grava tinta pendente antes de sair da página, trocar de problema ou desmontar.
  useEffect(() => {
    const aoOcultar = () => {
      if (document.visibilityState === "hidden") gravarTintaAgora();
    };
    window.addEventListener("pagehide", gravarTintaAgora);
    document.addEventListener("visibilitychange", aoOcultar);
    return () => {
      window.removeEventListener("pagehide", gravarTintaAgora);
      document.removeEventListener("visibilitychange", aoOcultar);
      gravarTintaAgora();
    };
  }, [chaveDaTinta, gravarTintaAgora]);

  // Tinta guardada neste aparelho para este problema ou questão.
  useEffect(() => {
    const tracos = lerTinta(chaveDaTinta);
    tinta.current = tracos;
    setTintaInicial((t) => ({ chave: chaveDaTinta, tracos, vez: t.vez + 1 }));
    setLinhasComTinta(marcarLinhasComTinta(tracos));
  }, [chaveDaTinta]);

  const salvarTinta = useCallback(
    (tracos: Traco[]) => {
      tinta.current = tracos;
      setLinhasComTinta(marcarLinhasComTinta(tracos));
      tintaPendente.current = { chave: chaveDaTinta, tracos };
      if (guardarTinta.current) clearTimeout(guardarTinta.current);
      guardarTinta.current = setTimeout(gravarTintaAgora, 500);
    },
    [chaveDaTinta, gravarTintaAgora],
  );

  const enunciadoAtual = (problema?.enunciado ?? guardada.questao?.enunciado ?? enunciado) || null;
  const enunciadoRef = useRef(enunciadoAtual);
  enunciadoRef.current = enunciadoAtual;

  /* ---------- Conferência ao vivo (modo caneta) ----------
     Uma de cada vez; a mais nova pendente roda em seguida. O resultado só aparece quando a caneta
     sobe: nada na página muda com a caneta no papel. */
  const aoVivo = useRef({ relogio: null as ReturnType<typeof setTimeout> | null, rodando: false, denovo: false });
  const lidas = useRef<{ assinatura: string; texto: string }[]>([]);

  /** Leitura de letra das linhas cuja tinta mudou (só com um leitor ligado; desligado por padrão). */
  // Qual linha a IA está lendo agora (para o aluno ver que ela está trabalhando).
  const [lendoLinha, setLendoLinha] = useState<number | null>(null);
  const [falhaLeitura, setFalhaLeitura] = useState(false);
  // Uma leitura de cada vez; um pedido no meio dela roda logo depois (a linha nova pode ter terminado).
  const leituraEmCurso = useRef<Promise<void> | null>(null);
  const lerDeNovo = useRef(false);
  const lerLinhasNovas = useCallback(async (): Promise<void> => {
    if (leituraEmCurso.current) {
      lerDeNovo.current = true;
      return leituraEmCurso.current;
    }
    const rodada = lerUmaVez().finally(() => {
      leituraEmCurso.current = null;
      if (lerDeNovo.current) {
        lerDeNovo.current = false;
        void lerLinhasNovas();
      }
    });
    leituraEmCurso.current = rodada;
    return rodada;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const lerUmaVez = async () => {
    const leitor = leitorDeLetra();
    const controle = folha.current;
    if (!leitor || !controle) return;
    const altura = controle.alturaLinha();
    const porLinha = tracosPorLinha(controle.tracos(), Math.max(60, linhasRef.current.length));
    const ativa = controle.linhaAtiva();
    const linhasAtuais = linhasRef.current.slice();
    for (let r = 0; r < porLinha.length; r++) {
      const tracos = porLinha[r]!;
      const sig = assinatura(tracos);
      const antes = lidas.current[r];
      if (r === ativa || (antes ? antes.assinatura === sig : !tracos.length)) continue;
      const imagem = await imagemDaLinha(tracos, altura);
      const anteriores = linhasAtuais.slice(0, r).filter((l) => l.trim()).slice(-6);
      let texto: string;
      let suspeita = false;
      try {
        setLendoLinha(r + 1);
        if (imagem) {
          const pedido = {
            linha: r,
            imagem,
            tracos: tracos.length,
            ...(enunciadoRef.current ? { enunciado: enunciadoRef.current } : {}),
            ...(anteriores.length ? { linhasAnteriores: anteriores } : {}),
          };
          if (leitor.lerLinhaDetalhada) {
            const det = await leitor.lerLinhaDetalhada(pedido, new AbortController().signal);
            texto = det.latex;
            suspeita = det.suspeita || leituraSuspeita(texto, tracos.length);
          } else {
            texto = await leitor.lerLinha(pedido, new AbortController().signal);
            suspeita = leituraSuspeita(texto, tracos.length);
          }
        } else {
          texto = "";
        }
        setFalhaLeitura(false);
      } catch {
        if (leituraPedeEntrar()) {
          setPedeEntrar(true);
          setIaLigada(false);
        } else setFalhaLeitura(true);
        // Leitor fora do ar ou limite: a linha fica como o aluno digitou e só é relida quando a tinta mudar.
        lidas.current[r] = { assinatura: sig, texto: linhasRef.current[r] ?? "" };
        if (!leitorDeLetra()) {
          setLendoLinha(null);
          return;
        }
        continue;
      }
      lidas.current[r] = { assinatura: sig, texto };
      while (linhasAtuais.length <= r) linhasAtuais.push("");
      const aplicar = !antes || linhasAtuais[r] === antes.texto || !linhasAtuais[r];
      const mudouTexto = aplicar && linhasAtuais[r] !== texto;
      if (aplicar) linhasAtuais[r] = texto;
      setLinhas((atual) => {
        const novo = [...atual];
        while (novo.length <= r) novo.push("");
        // A correção do aluno vale até a tinta da linha mudar.
        if (!antes || novo[r] === antes.texto || !novo[r]) novo[r] = texto;
        return novo;
      });
      if (mudouTexto) {
        geracaoConferenciaRef.current += 1;
        linhasDoResultadoRef.current = null;
        setResultado(null);
      }
      if (aplicar) {
        setLeiturasCaneta((atual) => {
          const novo = [...atual];
          while (novo.length <= r) novo.push(undefined);
          novo[r] = texto.trim() ? { texto, suspeita, confirmada: false } : undefined;
          return novo;
        });
      }
    }
    setLendoLinha(null);
  };

  // A linha que o aluno acabou de deixar é lida logo, sem esperar a pausa da conferência ao vivo.
  const relogioLeitura = useRef<ReturnType<typeof setTimeout> | null>(null);
  const agendarLeitura = useCallback(() => {
    if (!leitorDeLetra()) return;
    if (relogioLeitura.current) clearTimeout(relogioLeitura.current);
    relogioLeitura.current = setTimeout(() => void lerLinhasNovas(), 250);
  }, [lerLinhasNovas]);

  const rodarAoVivo = useCallback(async () => {
    const c = aoVivo.current;
    if (c.rodando) {
      c.denovo = true;
      return;
    }
    c.rodando = true;
    try {
      await lerLinhasNovas();
      await new Promise((ok) => setTimeout(ok, 0)); // deixa o texto lido chegar ao estado
      const pedido = linhasRef.current.slice();
      if (!pedido.some((l) => l.trim())) return;
      const geracao = geracaoConferenciaRef.current;
      const novo = await verificarLinhas(pedido, gabarito, enunciadoRef.current);
      await folha.current?.esperarCanetaSubir();
      // Se o texto mudou enquanto conferia, esta conferência já é velha: a mudança agendou outra.
      if (geracaoConferenciaRef.current === geracao && linhasIguais(pedido, linhasRef.current)) {
        linhasDoResultadoRef.current = pedido;
        setResultado(novo);
      }
    } catch {
      /* ao vivo fica quieto; o botão Conferir mostra o que deu errado */
    } finally {
      c.rodando = false;
      if (c.denovo) {
        c.denovo = false;
        void rodarAoVivo();
      }
    }
  }, [gabarito, lerLinhasNovas]);

  const agendarAoVivo = useCallback(
    (espera: number) => {
      const c = aoVivo.current;
      if (c.relogio) clearTimeout(c.relogio);
      c.relogio = setTimeout(() => void rodarAoVivo(), espera);
    },
    [rodarAoVivo],
  );

  useEffect(() => () => {
    if (aoVivo.current.relogio) clearTimeout(aoVivo.current.relogio);
  }, []);

  // Rascunho reaberto: confere uma vez o que já estava escrito, para as marcas voltarem sem o aluno
  // precisar mexer. Só no modo livre (na atividade o resultado guardado vem do servidor).
  // (verificarLinhas espera o verificador ficar pronto, então pode ser agendada logo.)
  useEffect(() => {
    if (!conferirAoAbrir.current || linhas === LINHAS_INICIAIS) return;
    conferirAoAbrir.current = false;
    if (linhas.some((l) => l.trim())) agendarAoVivo(0);
  }, [linhas, agendarAoVivo]);

  const aoMudarTinta = useCallback(
    (tracos: Traco[], motivo: MotivoMudanca) => {
      salvarTinta(tracos);
      setInteracaoCaneta((n) => n + 1);
      // Escrever numa linha além do texto cria as linhas de texto até ela.
      const ultima = tracos.reduce((m, t) => Math.max(m, linhaDoTraco(t)), -1);
      if (ultima >= linhasRef.current.length) {
        setLinhas((atual) => (atual.length > ultima ? atual : [...atual, ...Array<string>(ultima + 1 - atual.length).fill("")]));
      }
      agendarAoVivo(motivo === "traco" ? PAUSA_LINHA_MS : PAUSA_BORRACHA_MS);
      // Só lê linhas fora da ativa: se o traço foi numa linha nova, a anterior já pode ser lida.
      if (motivo === "traco") agendarLeitura();
    },
    [salvarTinta, agendarAoVivo, agendarLeitura],
  );
  const aoTrocarDeLinha = useCallback(() => {
    agendarLeitura();
    agendarAoVivo(PAUSA_TROCA_DE_LINHA_MS);
  }, [agendarAoVivo, agendarLeitura]);

  const [lendoFoto, setLendoFoto] = useState(false);
  const [avisoFoto, setAvisoFoto] = useState("");
  /** Foto da página inteira: as linhas lidas entram no modo teclado e são conferidas na hora. */
  const aoEscolherFoto = async (arquivo: File | undefined) => {
    if (!arquivo || lendoFoto) return;
    setLendoFoto(true);
    setAvisoFoto("");
    try {
      const pagina = await lerFotoDaPagina(arquivo);
      if (!pagina.linhas.length) {
        setAvisoFoto("Não achei contas na foto. Tente com mais luz e a folha inteira no enquadramento.");
        return;
      }
      const novoEnunciado = !problema && !modoAtividade && pagina.enunciado && !enunciado.trim() ? pagina.enunciado : null;
      if (novoEnunciado) setEnunciado(novoEnunciado);
      const novas = pagina.linhas.slice(0, LIMITE_LINHAS).map((l) => l.slice(0, LIMITE_CARACTERES));
      const geracao = ++geracaoConferenciaRef.current;
      linhasDoResultadoRef.current = null;
      setLinhas(novas);
      setLeiturasCaneta([]);
      trocarModo("teclado");
      setAvisoFoto(`Li ${novas.length} ${novas.length === 1 ? "linha" : "linhas"} da foto. Confira se está tudo certo e corrija o que precisar.`);
      const novo = await verificarLinhas(novas, gabarito, novoEnunciado ?? enunciadoAtual);
      if (geracaoConferenciaRef.current === geracao && linhasIguais(novas, linhasRef.current)) {
        linhasDoResultadoRef.current = novas;
        setResultado(novo);
      }
    } catch (falha) {
      setAvisoFoto(falha instanceof Error ? falha.message : "Não deu para ler a foto agora.");
    } finally {
      setLendoFoto(false);
    }
  };

  const trocarModo = (novo: Modo) => {
    if (novo === "teclado") {
      gravarTintaAgora();
    } else {
      setTintaInicial((t) => (t.chave === chaveDaTinta ? { ...t, tracos: tinta.current.slice() } : t));
    }
    setModo(novo);
    setEditando(null);
    gravarPreferencia(CHAVE_MODO, novo);
  };
  const trocarLinhas = () => {
    setLinhasGrandes((v) => {
      gravarPreferencia(CHAVE_LINHAS, v ? "nao" : "sim");
      return !v;
    });
  };

  // Ctrl+Z desfaz o último traço (fora dos campos de texto).
  useEffect(() => {
    if (modo !== "caneta") return;
    const tecla = (ev: globalThis.KeyboardEvent) => {
      const alvo = ev.target;
      const digitando = alvo instanceof Element && alvo.closest("input, textarea, [contenteditable]") !== null;
      if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === "z" && !digitando) {
        ev.preventDefault();
        folha.current?.desfazer();
      }
    };
    document.addEventListener("keydown", tecla);
    return () => document.removeEventListener("keydown", tecla);
  }, [modo]);

  useEffect(() => {
    if (focoPendente.current !== null) {
      campos.current[focoPendente.current]?.focus();
      focoPendente.current = null;
    }
    if (focoBotaoPendente.current !== null) {
      botoesLinha.current[focoBotaoPendente.current]?.focus();
      focoBotaoPendente.current = null;
    }
  });

  /** O resultado antigo não vale mais para o texto novo. */
  const invalidar = () => {
    geracaoConferenciaRef.current += 1;
    linhasDoResultadoRef.current = null;
    setResultado(null);
    setFinalServidor(null);
    setDicaServidor(null);
    setSituacao((s) => (s === "conferindo" ? "pronto" : s));
  };

  // Conferência ao vivo enquanto digita: numa pausa curta, a linha é conferida se parecer completa.
  const relogioDigitacao = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (relogioDigitacao.current) clearTimeout(relogioDigitacao.current);
    },
    [],
  );
  const mudarLinha = (i: number, valor: string) => {
    if (relogioDigitacao.current) clearTimeout(relogioDigitacao.current);
    relogioDigitacao.current = setTimeout(() => {
      if (pareceCompleta(linhasRef.current[i] ?? "")) void conferirAoVivo(i);
    }, PAUSA_DIGITACAO_VIVO_MS);
    setLinhas((atual) => {
      const novo = [...atual];
      while (novo.length <= i) novo.push("");
      novo[i] = valor;
      return novo;
    });
    // Linha editada/digitada pelo aluno não pede confirmação de leitura.
    setLeiturasCaneta((atual) => {
      if (!atual[i]) return atual;
      const novo = [...atual];
      novo[i] = undefined;
      return novo;
    });
    invalidar();
    if (modo === "caneta") agendarAoVivo(PAUSA_DIGITACAO_MS);
  };

  const confirmarLeitura = useCallback((i: number) => {
    setLeiturasCaneta((atual) => {
      const item = atual[i];
      if (!item || item.confirmada) return atual;
      const novo = [...atual];
      novo[i] = { ...item, confirmada: true };
      return novo;
    });
  }, []);

  const corrigirLeitura = (i: number) => {
    setEditando(i);
  };

  // No teclado, criar ou apagar uma linha leva a tinta junto, para cada linha continuar com a sua escrita.
  const inserirDepois = (i: number) => {
    if (somenteLeitura) return;
    setLinhas((atual) => [...atual.slice(0, i + 1), "", ...atual.slice(i + 1)]);
    setLeiturasCaneta((atual) => (atual.length > i ? [...atual.slice(0, i + 1), undefined, ...atual.slice(i + 1)] : atual));
    if (tinta.current.length) salvarTinta(inserirLinhaDepois(tinta.current, i));
    invalidar();
    focoPendente.current = i + 1;
  };

  const removerLinha = (i: number) => {
    if (somenteLeitura) return;
    setLinhas((atual) => (atual.length === 1 ? [""] : atual.filter((_, k) => k !== i)));
    setLeiturasCaneta((atual) => atual.filter((_, k) => k !== i));
    if (tinta.current.length) salvarTinta(removerLinhaDaTinta(tinta.current, i));
    invalidar();
    focoPendente.current = Math.max(0, i - 1);
  };

  const aoTeclar = (evento: KeyboardEvent<HTMLInputElement>, i: number) => {
    if (evento.key === "Enter") {
      evento.preventDefault();
      inserirDepois(i);
      void conferirAoVivo(i);
    } else if (evento.key === "Backspace" && linhas[i] === "" && linhas.length > 1) {
      evento.preventDefault();
      removerLinha(i);
    } else if (evento.key === "ArrowUp" && i > 0) {
      evento.preventDefault();
      campos.current[i - 1]?.focus();
    } else if (evento.key === "ArrowDown" && i < linhas.length - 1) {
      evento.preventDefault();
      campos.current[i + 1]?.focus();
    }
  };

  const temTexto = linhas.some((l) => l.trim());

  /** Confere as linhas 1..ate+1 sem gabarito: marca as contas na hora, o veredito final fica para o botão. */
  const conferirAoVivo = async (ate: number) => {
    if (somenteLeitura) return;
    const pedido = linhasRef.current.slice(0, ate + 1);
    if (!pedido[ate]?.trim()) return;
    const geracao = ++geracaoParcialRef.current;
    try {
      const novo = await verificarLinhas(pedido, null, enunciadoRef.current);
      if (geracao === geracaoParcialRef.current) setParcial({ linhas: pedido, resultado: novo });
    } catch {
      /* sem marca ao vivo; o botão Conferir continua valendo */
    }
  };

  /** Pede a dica ao servidor (que registra o que o aluno viu); sem resposta, fica a dica pronta deste aparelho. */
  const buscarDica = async (
    linha: number,
    tipo: Resultado["tipo_erro"],
    ajuda: boolean,
    geracao = geracaoConferenciaRef.current,
  ) => {
    if (!questaoId) return;
    try {
      const { texto } = await api.pedirDica(questaoId, linha, tipo);
      if (geracaoConferenciaRef.current !== geracao) return;
      setDicaServidor({ linha, texto, ajuda });
    } catch {
      if (geracaoConferenciaRef.current !== geracao) return;
      if (ajuda) setDicaServidor({ linha, texto: DICA_SEM_ERRO, ajuda });
    }
  };

  const conferir = async (): Promise<Resultado | null> => {
    const pedido = linhasRef.current.slice();
    if (!pedido.some((l) => l.trim())) return null;
    const geracao = ++geracaoConferenciaRef.current;
    const aindaAtual = () =>
      geracaoConferenciaRef.current === geracao && linhasIguais(pedido, linhasRef.current);
    setSituacao("conferindo");
    setMensagemErro("");
    try {
      const novo = await verificarLinhas(pedido, gabarito, enunciadoRef.current);
      if (!aindaAtual()) return null;
      linhasDoResultadoRef.current = pedido;
      setResultado(novo);
      registrar({
        problemaId: problema?.id ?? null,
        tema: problema?.tema ?? guardada.questao?.tema ?? null,
        tipoErro: novo.tipo_erro,
        confere: novo.final === "confere",
      });
      setDicaServidor(null);
      if (modoAtividade) {
        // Guarda já (com o resultado das linhas) e, se houver erro confirmado/digitado, pede a dica.
        const chegou = await guardada.salvarAgora(paraGuardar(pedido, novo));
        if (!aindaAtual()) return null;
        const pendente = linhaComErroPendente(novo, leiturasCanetaRef.current);
        if (chegou && novo.primeiro_erro && pendente === null) {
          await buscarDica(novo.primeiro_erro, novo.tipo_erro, false, geracao);
        }
      }
      return aindaAtual() ? novo : null;
    } catch (erro) {
      if (aindaAtual()) {
        setMensagemErro(
          erro instanceof Error && erro.message === "demorou"
            ? "A conferência demorou demais. Tente dividir a conta em passos menores."
            : "Não foi possível conferir agora. Verifique a conexão e tente de novo.",
        );
      }
      return null;
    } finally {
      if (geracaoConferenciaRef.current === geracao) {
        setSituacao("pronto");
      }
    }
  };

  const pedirAjuda = async () => {
    const guardadas = paraGuardar(linhas, resultado);
    if (!guardadas.length) return;
    setMensagemErro("");
    const geracao = geracaoConferenciaRef.current;
    const chegou = await guardada.salvarAgora(guardadas);
    if (geracaoConferenciaRef.current !== geracao) return;
    if (chegou) await buscarDica(guardadas.length, null, true, geracao);
    else setDicaServidor({ linha: guardadas.length, texto: DICA_SEM_ERRO, ajuda: true });
  };

  /** "Terminei": confere as linhas, guarda e manda a última linha para o servidor conferir com o gabarito. */
  const terminar = async () => {
    if (!questaoId) return;
    setTerminando(true);
    setMensagemErro("");
    try {
      const pedido = linhasRef.current.slice();
      const resultadoAtual =
        resultado && linhasDoResultadoRef.current && linhasIguais(linhasDoResultadoRef.current, pedido)
          ? resultado
          : null;
      const r = resultadoAtual ?? (await conferir());
      if (!r || !linhasIguais(pedido, linhasRef.current)) return;
      if (r.primeiro_erro) {
        setMensagemErro(`Antes de terminar, confira a linha ${r.primeiro_erro}.`);
        return;
      }
      const ultima = [...pedido].reverse().find((l) => l.trim());
      if (!ultima) return;
      const geracao = geracaoConferenciaRef.current;
      const chegou = await guardada.salvarAgora(paraGuardar(pedido, r));
      if (geracaoConferenciaRef.current !== geracao || !linhasIguais(pedido, linhasRef.current)) return;
      if (!chegou) {
        setMensagemErro("A resolução ainda não chegou ao servidor. A resposta final é conferida quando a conexão voltar.");
        return;
      }
      const { final } = await api.terminar(questaoId, ultima.trim());
      if (geracaoConferenciaRef.current !== geracao || !linhasIguais(pedido, linhasRef.current)) return;
      setFinalServidor(final);
      if (final === "nao_confere") {
        const ultimaLinha = Math.max(1, pedido.findLastIndex((l) => l.trim()) + 1);
        await buscarDica(ultimaLinha, "interpretacao", false, geracao);
      }
    } catch (falha) {
      setMensagemErro(falha instanceof ErroServidor ? falha.message : "Não foi possível conferir a resposta final.");
    } finally {
      setTerminando(false);
    }
  };

  const recomecar = () => {
    geracaoConferenciaRef.current += 1;
    linhasDoResultadoRef.current = null;
    setLinhas([""]);
    setResultado(null);
    setParcial(null);
    geracaoParcialRef.current += 1;
    setFinalServidor(null);
    setDicaServidor(null);
    setSituacao((s) => (s === "conferindo" ? "pronto" : s));
    setLeiturasCaneta([]);
    lidas.current = [];
    salvarTinta([]);
    setTintaInicial((t) => ({ chave: chaveDaTinta, tracos: [], vez: t.vez + 1 }));
    setEditando(null);
    focoPendente.current = modo === "teclado" ? 0 : null;
  };

  // O resultado do botão vale sobre o ao vivo; o ao vivo só vale enquanto as linhas conferidas não mudaram.
  const parcialValido =
    !resultado && parcial && parcial.linhas.every((l, k) => (linhas[k] ?? "") === l) ? parcial.resultado : null;
  const visto = resultado ?? parcialValido;
  const primeiroErro = visto?.primeiro_erro ?? null;
  const erroPendenteIdx = useMemo(() => linhaComErroPendente(visto, leiturasCaneta), [visto, leiturasCaneta]);
  const primeiroErroVisivel = erroPendenteIdx !== null ? null : primeiroErro;

  // O IAguará do canto da tela lê o caderno na hora da pergunta: enunciado, linhas e o erro marcado (nunca o gabarito).
  const naTela = useRef({ enunciado, linhas, linhaErro: primeiroErroVisivel, erro: visto?.tipo_erro ?? null });
  naTela.current = { enunciado: enunciadoAtual ?? "", linhas, linhaErro: primeiroErroVisivel, erro: primeiroErroVisivel ? (visto?.tipo_erro ?? null) : null };
  useFonteIA(
    modoAtividade ? null : { tipo: "caderno", titulo: problema?.tema ?? "caderno livre", ler: () => ({ ...naTela.current }) },
    `${modoAtividade ? "atividade" : (problema?.id ?? "livre")}`,
  );

  // Se o aluno não clicar em Sim nem Corrigir em alguns segundos, o erro pendente aparece sozinho.
  useEffect(() => {
    if (erroPendenteIdx === null || editando !== null) return;
    const t = setTimeout(() => confirmarLeitura(erroPendenteIdx), ATRASO_CONFIRMACAO_MS);
    return () => clearTimeout(t);
  }, [erroPendenteIdx, editando, interacaoCaneta, confirmarLeitura]);

  const estadoDaLinha = (i: number): EstadoMarca | null => {
    const r = visto?.linhas[i];
    if (!r) return null;
    const bruto: EstadoMarca = r.estado === "erro" && r.linha !== primeiroErro ? "erro_depois" : r.estado;
    return estadoVisivelDaLinha(bruto, leiturasCaneta[i], r.estado);
  };
  const marcas = useMemo(
    () =>
      (visto?.linhas ?? []).map((r, i): EstadoMarca | null => {
        if (erroOcultoPorConfirmacao(leiturasCaneta[i], r.estado)) return null;
        return r.estado === "erro" && r.linha !== visto?.primeiro_erro ? "erro_depois" : r.estado;
      }),
    [visto, leiturasCaneta],
  );
  // No modo caneta, a lista mostra só as linhas com tinta ou texto.
  const linhasVisiveis = Array.from(
    { length: Math.max(linhas.length, linhasComTinta.length, (editando ?? -1) + 1) },
    (_, i) => ({ texto: linhas[i] ?? "", i }),
  ).filter(({ texto, i }) => texto.trim() || linhasComTinta[i] || editando === i);

  let resumo: string | null = null;
  let resumoAtencao = false;
  if (visto) {
    if (primeiroErroVisivel) {
      resumo = `Há um erro na linha ${primeiroErroVisivel}.`;
    } else if (resultado && erroPendenteIdx === null) {
      const naoConferidas = resultado.linhas.filter((l) => l.estado === "indeciso" || l.estado === "ilegivel").length;
      const finalErrado = modoAtividade ? finalServidor === "nao_confere" : resultado.final === "nao_confere";
      // Um veredito só: com a resposta final errada, não aparece o "nenhum erro" verde ao lado do aviso.
      resumo = finalErrado
        ? "As contas estão certas, mas a resposta final não responde ao enunciado."
        : "Nenhum erro encontrado nas linhas que deu para conferir.";
      if (naoConferidas) resumo += ` ${naoConferidas} linha(s) não puderam ser conferidas.`;
      resumoAtencao = finalErrado;
    }
  }
  const aviso = !primeiroErroVisivel && erroPendenteIdx === null ? visto?.linhas.find((l) => l.estado === "aviso") : undefined;

  // Só com o servidor de teste da IA (desenvolvimento): no caderno livre, a dica do erro vem do modelo.
  const tipoDoErro = visto?.tipo_erro ?? null;
  const notaDoErro = primeiroErroVisivel ? visto?.linhas[primeiroErroVisivel - 1]?.nota : undefined;
  const erroInterpretacao =
    !primeiroErroVisivel &&
    erroPendenteIdx === null &&
    (modoAtividade ? finalServidor === "nao_confere" : resultado?.final === "nao_confere");
  const ultimaLinhaPreenchida = Math.max(1, linhas.findLastIndex((l) => l.trim()) + 1);
  // Senso do caderno (caderno/sentido.ts): com as contas certas, o raciocínio responde ao enunciado?
  const conferido = !!resultado && !primeiroErroVisivel && erroPendenteIdx === null;
  const sentido =
    conferido && !modoAtividade
      ? avisoDeSentido({
          enunciado: enunciadoAtual ?? "",
          linhas,
          final: resultado.final === "confere" || resultado.final === "nao_confere" ? resultado.final : null,
          gabarito,
          armadilhas: problema?.armadilhas,
        })
      : null;
  const linhaDicaIA = primeiroErroVisivel ?? (erroInterpretacao ? ultimaLinhaPreenchida : null);
  const tipoDicaIA = primeiroErroVisivel ? tipoDoErro : erroInterpretacao ? "interpretacao" : null;
  const textoSentido = sentido?.texto ?? null;
  useEffect(() => {
    if (modoAtividade || !linhaDicaIA || notaDoErro === "enunciado" || !iaDeTeste()) return;
    // A regra já explica o erro de raciocínio: não gasta a IA.
    if (tipoDicaIA === "interpretacao" && textoSentido) return;
    const controle = new AbortController();
    void comConta({
      method: "POST",
      headers: { "content-type": "application/json" },
      signal: controle.signal,
      body: JSON.stringify({
        enunciado: enunciadoRef.current ?? "",
        linhas: linhasRef.current.slice(0, 60).map((l) => l.slice(0, 300)),
        linha: linhaDicaIA,
        tipoErro: tipoDicaIA,
      }),
    })
      .then((init) => fetch("/v1/caderno/dica-teste", init))
      .then((r) => (r.ok ? (r.json() as Promise<{ texto: string; origem: string }>) : null))
      .then((d) => {
        if (d?.origem === "gerada") setDicaServidor({ linha: linhaDicaIA, texto: d.texto, ajuda: false });
      })
      .catch(() => {
        /* fica a dica pronta */
      });
    return () => controle.abort();
  }, [modoAtividade, linhaDicaIA, tipoDicaIA, notaDoErro, textoSentido]);
  const textoFinal = modoAtividade
    ? finalServidor === "confere"
      ? "Resposta final confere. Questão conferida."
      : finalServidor === "nao_confere"
        ? mensagemFinal("nao_confere")
        : null
    : resultado
      ? mensagemFinal(resultado.final)
      : null;
  const finalOk = modoAtividade ? finalServidor === "confere" : resultado?.final === "confere";
  const { atividade, questao } = guardada;
  const indice = atividade && questao ? atividade.questoes.findIndex((q) => q.id === questao.id) : -1;
  const vizinha = (passo: number) => {
    const q = atividade?.questoes[indice + passo];
    return q ? `#/caderno?atividade=${atividade!.id}&questao=${q.id}` : null;
  };
  const anterior = vizinha(-1);
  const proxima = vizinha(1);

  if (modoAtividade && guardada.erro) {
    return (
      <main className="caderno-pagina">
        <h1>Atividade</h1>
        <p className="caderno-resumo caderno-resumo--erro" role="alert">
          {guardada.erro}
        </p>
        <a className="caderno-link" href="#/aluno">
          Voltar para o início
        </a>
      </main>
    );
  }

  return (
    <main className="caderno-pagina">
      <header className="caderno-cabecalho">
        {modoAtividade ? (
          <nav className="caderno-trilha" aria-label="Atividade">
            <a href={atividade ? `#/aluno/atividade?id=${atividade.id}` : "#/aluno"}>
              <Icone nome="voltar" tamanho={16} />
              {atividade?.titulo ?? "Atividade"}
            </a>
            {indice >= 0 && atividade && (
              <span>
                Questão {indice + 1} de {atividade.questoes.length}
              </span>
            )}
          </nav>
        ) : (
          <p className="caderno-sobretitulo">Caderno inteligente</p>
        )}
        <h1>Resolva passo a passo</h1>
        {modo === "caneta" ? (
          <p className="caderno-instrucao">{instrucaoCaneta(iaLigada, pedeEntrar)}</p>
        ) : (
          // Só a primeira frase fica aberta: no celular, o resto empurrava a folha para fora da tela.
          <details className="caderno-instrucao caderno-instrucao--dobra">
            <summary>
              Escreva uma conta por linha, como na calculadora. <span>Como escrever</span>
            </summary>
            <p>
              Exemplos: <code>2x + 3 = 7</code>, <code>1000 * 1,01^24</code>, <code>x = 2 ou x = -3</code>. Uma linha que
              começa com <code>=</code> continua a conta de cima. Use vírgula nos decimais e <code>%</code> para
              porcentagem. Enter cria a próxima linha.
            </p>
          </details>
        )}
      </header>

      <section className="caderno-enunciado" aria-label="Enunciado">
        {modoAtividade ? (
          questao ? (
            <>
              {questao.tema && <div className="caderno-enunciado__origem">{questao.tema}</div>}
              <p>
                <ComConceitos texto={questao.enunciado} />
              </p>
              <Ouvir texto={questao.enunciado} rotulo="Ouvir o enunciado" />
            </>
          ) : (
            <div className="esqueleto" role="status" aria-label="Carregando">
              <span />
              <span />
            </div>
          )
        ) : problema ? (
          <>
            <div className="caderno-enunciado__origem">
              {problema.tema}
              {problema.nivel === "desafio" && <span className="caderno-desafio">Desafio</span>}
            </div>
            <p>
              <ComConceitos texto={problema.enunciado} />
            </p>
            <Ouvir texto={problema.enunciado} rotulo="Ouvir o enunciado" />
            <a className="caderno-link" href="#/problemas">
              Escolher outro problema
            </a>
          </>
        ) : (
          <label className="caderno-campo-enunciado">
            <span>Enunciado (opcional)</span>
            <textarea
              rows={2}
              value={enunciado}
              onChange={(e) => setEnunciado(e.target.value)}
              placeholder="Cole aqui o problema que você está resolvendo"
            />
          </label>
        )}
      </section>

      {guardada.conflito && (
        <div className="caderno-conflito" role="alert">
          <p>
            <strong>Esta questão também foi mexida em outro aparelho.</strong> Escolha qual resolução manter. A outra é
            descartada.
          </p>
          <ol className="caderno-conflito__linhas" aria-label="Resolução guardada no servidor">
            {guardada.conflito.length === 0 ? <li>(vazia)</li> : guardada.conflito.map((l, i) => <li key={i}>{l.texto || " "}</li>)}
          </ol>
          <div className="caderno-acoes">
            <button type="button" className="caderno-botao" onClick={guardada.ficarComEste}>
              Ficar com a deste aparelho
            </button>
            <button type="button" className="caderno-botao caderno-botao--secundario" onClick={guardada.usarGuardado}>
              Usar a do outro aparelho (acima)
            </button>
          </div>
        </div>
      )}
      {modoAtividade && guardada.envio === "fechada" && (
        <p className="caderno-fechada" role="note">
          <Icone nome="cadeado" tamanho={16} />
          Esta atividade está encerrada. Dá para ver o que você fez, mas não para mudar.
        </p>
      )}

      <div className="caderno-modos">
        <div className="caderno-segmento" role="group" aria-label="Como escrever">
          <button type="button" aria-pressed={modo === "caneta"} onClick={() => trocarModo("caneta")}>
            <Icone nome="caneta" tamanho={16} />
            Caneta
          </button>
          <button type="button" aria-pressed={modo === "teclado"} onClick={() => trocarModo("teclado")}>
            <Icone nome="teclado" tamanho={16} />
            Teclado
          </button>
        </div>
        {!somenteLeitura &&
          (iaLigada && fotoDisponivel() ? (
            <label className={`caderno-ferramenta caderno-foto${lendoFoto ? " caderno-foto--lendo" : ""}`} title="Tirar ou enviar uma foto da resolução no papel">
              <Icone nome="camera" />
              {lendoFoto ? "Lendo a foto..." : "Foto do caderno"}
              <input
                type="file"
                accept="image/*"
                capture="environment"
                className="visualmente-oculto"
                disabled={lendoFoto}
                onChange={(e) => {
                  void aoEscolherFoto(e.target.files?.[0]);
                  e.target.value = "";
                }}
              />
            </label>
          ) : (
            <button
              type="button"
              className="caderno-ferramenta caderno-foto caderno-foto--desligada"
              onClick={() =>
                setAvisoFoto(
                  "A leitura de foto ainda não está ligada neste endereço. Por enquanto, escreva com a caneta ou com o teclado.",
                )
              }
            >
              <Icone nome="camera" />
              Foto do caderno
            </button>
          ))}
        {modo === "caneta" && (
          <div className="caderno-ferramentas" role="toolbar" aria-label="Ferramentas da caneta">
            <button
              type="button"
              className="caderno-ferramenta"
              aria-pressed={!borracha}
              onClick={() => setBorracha(false)}
              title="Caneta"
            >
              <Icone nome="caneta" />
              <span className="visualmente-oculto">Caneta</span>
            </button>
            <button
              type="button"
              className="caderno-ferramenta"
              aria-pressed={borracha}
              onClick={() => setBorracha(true)}
              title="Borracha (a ponta de trás da caneta também apaga)"
            >
              <Icone nome="borracha" />
              <span className="visualmente-oculto">Borracha</span>
            </button>
            <button
              type="button"
              className="caderno-ferramenta"
              onClick={() => folha.current?.desfazer()}
              disabled={somenteLeitura}
              title="Desfazer (Ctrl+Z)"
            >
              <Icone nome="desfazer" />
              <span className="visualmente-oculto">Desfazer</span>
            </button>
            <button type="button" className="caderno-ferramenta" aria-pressed={linhasGrandes} onClick={trocarLinhas}>
              <Icone nome="pauta" />
              {linhasGrandes ? "Linhas menores" : "Linhas maiores"}
            </button>
          </div>
        )}
      </div>

      {avisoFoto && (
        <p className="caderno-aviso-foto" role="status">
          {avisoFoto}
        </p>
      )}

      {modo === "caneta" ? (
        <section aria-label="Sua resolução">
          {tintaInicial.chave === chaveDaTinta && (
            <FolhaCaneta
              key={`${tintaInicial.chave}:${tintaInicial.vez}`}
              ref={folha}
              tracosIniciais={tintaInicial.tracos}
              totalTextos={linhas.length}
              limite={LIMITE_LINHAS}
              marcas={marcas}
              somenteLeitura={somenteLeitura}
              borracha={borracha}
              linhasGrandes={linhasGrandes}
              aoMudarTinta={aoMudarTinta}
              aoTrocarDeLinha={aoTrocarDeLinha}
            />
          )}
          <div className="caderno-transcricao">
            <h2>O que está escrito em cada linha</h2>
            <p>
              {iaLigada
                ? "A inteligência artificial lê cada linha quando você passa para a próxima. Toque numa linha para corrigir o que ela leu."
                : "Toque numa linha para digitar ou corrigir. A conferência usa este texto."}
            </p>
            {lendoLinha !== null && (
              <p className="caderno-ia-status" role="status">
                Lendo a letra da linha {lendoLinha}...
              </p>
            )}
            {pedeEntrar && (
              <p className="caderno-ia-status" role="status">
                Para a caneta ler a sua letra, entre na sua conta.
                {contaDisponivel() && (
                  <a className="caderno-entrar-link" href={`#/conta?volta=${encodeURIComponent(window.location.hash)}`}>
                    Entrar
                  </a>
                )}{" "}
                Enquanto isso, toque numa linha e digite: a conferência é na hora.
              </p>
            )}
            {lendoLinha === null && falhaLeitura && !pedeEntrar && (
              <p className="caderno-ia-status caderno-ia-status--falha" role="status">
                A inteligência artificial não conseguiu ler uma linha agora. Toque nela para digitar.
              </p>
            )}
            {linhasVisiveis.length > 0 && (
              <ol className="caderno-linhas caderno-folha">
                {linhasVisiveis.map(({ texto, i }) => {
                  const r = visto?.linhas[i];
                  const estado = estadoDaLinha(i);
                  const nota = notaDaLinha(r);
                  return (
                    <li key={i} className={`caderno-linha${estado === "erro" ? " caderno-linha--erro" : estado === "aviso" ? " caderno-linha--aviso" : ""}`}>
                      <span className="caderno-numero" aria-hidden="true">
                        {i + 1}
                      </span>
                      <div className="caderno-linha__conteudo">
                        {editando === i ? (
                          <input
                            autoFocus
                            className="caderno-entrada"
                            value={texto}
                            onChange={(e) => mudarLinha(i, e.target.value)}
                            onBlur={() => {
                              setEditando(null);
                              void conferirAoVivo(linhasRef.current.findLastIndex((l) => l.trim()));
                            }}
                            onKeyDown={(e) => {
                              if (e.key === "Enter" || e.key === "Escape") {
                                focoBotaoPendente.current = i;
                                setEditando(null);
                                if (e.key === "Enter") void conferirAoVivo(linhasRef.current.findLastIndex((l) => l.trim()));
                              }
                            }}
                            readOnly={somenteLeitura}
                            maxLength={modoAtividade ? LIMITE_CARACTERES : undefined}
                            aria-label={`Texto da linha ${i + 1}`}
                            placeholder="ex.: 2x + 3 = 7"
                            autoComplete="off"
                            autoCapitalize="off"
                            spellCheck={false}
                          />
                        ) : (
                          <button
                            ref={(el) => {
                              botoesLinha.current[i] = el;
                            }}
                            type="button"
                            className="caderno-tocar"
                            onClick={() => !somenteLeitura && setEditando(i)}
                            aria-label={`Linha ${i + 1}: ${texto.trim() ? texto : "sem texto"}. Toque para editar.`}
                          >
                            {texto.trim() ? (
                              <Formula latex={r?.latex ?? null} texto={texto} />
                            ) : (
                              <span className="caderno-tocar__vazia">Toque para digitar o que você escreveu</span>
                            )}
                          </button>
                        )}
                        {nota && estado !== null && <span className={`caderno-nota${estado === "aviso" ? " caderno-nota--aviso" : ""}`}>{nota}</span>}
                        {editando !== i && precisaConfirmarLeitura(leiturasCaneta[i], r?.estado) && (
                          <div className="caderno-confirmacao" role="status">
                            <span className="caderno-confirmacao__texto">
                              Li: <strong>{texto}</strong>. Está certo?
                            </span>
                            <div className="caderno-confirmacao__acoes">
                              <button
                                type="button"
                                className="caderno-confirmacao__botao caderno-confirmacao__botao--sim"
                                onClick={() => confirmarLeitura(i)}
                              >
                                Sim
                              </button>
                              <button
                                type="button"
                                className="caderno-confirmacao__botao caderno-confirmacao__botao--corrigir"
                                onClick={() => corrigirLeitura(i)}
                              >
                                Corrigir
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                      <MarcaLinha estado={estado} />
                      <span aria-hidden="true" />
                    </li>
                  );
                })}
              </ol>
            )}
            <button
              type="button"
              className="caderno-link"
              disabled={somenteLeitura}
              onClick={() => setEditando(Math.max(linhas.findLastIndex((l) => l.trim()) + 1, 0))}
            >
              + Digitar uma linha
            </button>
          </div>
        </section>
      ) : (
      <section className="caderno-folha" aria-label="Sua resolução">
        <ol className="caderno-linhas">
          {linhas.map((texto, i) => {
            const r = visto?.linhas[i];
            const estado = estadoDaLinha(i);
            const nota = notaDaLinha(r);
            return (
              <li key={i} className={`caderno-linha${estado === "erro" ? " caderno-linha--erro" : estado === "aviso" ? " caderno-linha--aviso" : ""}`}>
                <span className="caderno-numero" aria-hidden="true">
                  {i + 1}
                </span>
                <div className="caderno-linha__conteudo">
                  <input
                    ref={(el) => {
                      campos.current[i] = el;
                    }}
                    className="caderno-entrada"
                    value={texto}
                    onChange={(e) => mudarLinha(i, e.target.value)}
                    onKeyDown={(e) => aoTeclar(e, i)}
                    readOnly={somenteLeitura}
                    maxLength={modoAtividade ? LIMITE_CARACTERES : undefined}
                    aria-label={`Linha ${i + 1}`}
                    aria-invalid={estado === "erro" || undefined}
                    aria-describedby={nota ? `caderno-nota-${i}` : undefined}
                    placeholder={i === 0 && linhas.length === 1 ? "Escreva aqui a primeira conta" : ""}
                    autoComplete="off"
                    autoCapitalize="off"
                    spellCheck={false}
                  />
                  {r?.latex && <Formula latex={r.latex} texto={texto} />}
                  {nota && (
                    <span id={`caderno-nota-${i}`} className={`caderno-nota${estado === "aviso" ? " caderno-nota--aviso" : ""}`}>
                      {nota}
                    </span>
                  )}
                </div>
                <MarcaLinha estado={estado} />
                <button
                  type="button"
                  disabled={somenteLeitura}
                  className="caderno-remover"
                  onClick={() => removerLinha(i)}
                  aria-label={`Apagar linha ${i + 1}`}
                  title="Apagar linha"
                >
                  <Icone nome="lixeira" tamanho={16} />
                </button>
              </li>
            );
          })}
        </ol>
        <button
          type="button"
          className="caderno-link caderno-nova-linha"
          disabled={somenteLeitura}
          onClick={() => inserirDepois(linhas.length - 1)}
        >
          + Nova linha
        </button>
      </section>
      )}

      {modo === "caneta" && !temTexto && linhasComTinta.some(Boolean) && !leitorDeLetra() && (
        <p className="caderno-caneta-aviso" role="note">
          Para conferir, toque em cada linha que você escreveu e digite a conta. Cada linha digitada é conferida na hora.
        </p>
      )}
      <div className="caderno-acoes">
        <button
          type="button"
          className="caderno-botao"
          onClick={() => void conferir()}
          disabled={situacao !== "pronto" || !temTexto || somenteLeitura}
        >
          <Icone nome="conferir" />
          {situacao === "conferindo" ? "Conferindo..." : "Conferir resolução"}
        </button>
        {modoAtividade ? (
          <>
            <button
              type="button"
              className="caderno-botao caderno-botao--secundario"
              onClick={() => void terminar()}
              disabled={situacao !== "pronto" || !temTexto || somenteLeitura || terminando}
            >
              <Icone nome="enviar" />
              {terminando ? "Conferindo a resposta..." : "Terminei"}
            </button>
            <button
              type="button"
              className="caderno-link"
              onClick={() => void pedirAjuda()}
              disabled={!temTexto || somenteLeitura || !!primeiroErro}
            >
              Pedir uma dica
            </button>
          </>
        ) : (
          <button type="button" className="caderno-botao caderno-botao--secundario" onClick={recomecar}>
            Começar de novo
          </button>
        )}
        <span className="caderno-situacao" role="status" aria-live="polite">
          {situacao === "carregando" && textoProgressoVerificador(progressoVerificador)}
          {situacao === "conferindo" && "Conferindo resolução..."}
          {situacao === "falhou" && (
            <>
              Não foi possível carregar o verificador. Confira a internet e{" "}
              <button
                type="button"
                className="caderno-link"
                onClick={() => {
                  iniciarVerificador()
                    .then(() => setSituacao("pronto"))
                    .catch(() => setSituacao("falhou"));
                }}
              >
                tente de novo
              </button>
              .
            </>
          )}
          {mensagemErro}
        </span>
        {modoAtividade && !guardada.carregando && guardada.envio !== "fechada" && (
          <span className={`caderno-envio caderno-envio--${guardada.envio}`} role="status" aria-live="polite" title={guardada.mensagemEnvio || undefined}>
            <Icone nome={guardada.envio === "guardado" ? "conferir" : guardada.envio === "guardando" ? "nuvem" : "alerta"} tamanho={14} />
            {AVISO_ENVIO[guardada.envio]}
          </span>
        )}
      </div>

      <section aria-live="polite" aria-label="Resultado da conferência" className="caderno-resultado">
        {resumo && (
          <p className={`caderno-resumo${primeiroErroVisivel ? " caderno-resumo--erro" : resumoAtencao ? " caderno-resumo--atencao" : ""}`}>{resumo}</p>
        )}
        {primeiroErroVisivel && visto && (
          <CartaoDica
            key={`${primeiroErroVisivel}-${visto.tipo_erro}`}
            linha={primeiroErroVisivel}
            tipo={visto.tipo_erro}
            contexto={{ enunciado: enunciadoAtual ?? "", linhas, ia: !modoAtividade && dicaIa }}
            texto={
              dicaServidor && !dicaServidor.ajuda && dicaServidor.linha === primeiroErroVisivel
                ? dicaServidor.texto
                : visto.linhas[primeiroErroVisivel - 1]?.nota === "enunciado"
                  ? DICA_COPIA
                  : undefined
            }
          />
        )}
        {!primeiroErroVisivel && erroPendenteIdx === null && dicaServidor?.ajuda && (
          <CartaoDica linha={dicaServidor.linha} tipo={null} texto={dicaServidor.texto} titulo="Dica" />
        )}
        {aviso && aviso.tipo && <CartaoDica linha={aviso.linha} tipo={aviso.tipo} />}
        {textoFinal && !primeiroErroVisivel && erroPendenteIdx === null && (modoAtividade || resultado) && !(erroInterpretacao && textoSentido) && (
          <p className={`caderno-final caderno-final--${finalOk ? "ok" : "atencao"}`}>
            {finalOk && <IAguara expressao="comemorando" tamanho={44} />}
            <span>{textoFinal}</span>
          </p>
        )}
        {erroInterpretacao && (
          <CartaoDica
            key={`interpretacao-${ultimaLinhaPreenchida}`}
            linha={ultimaLinhaPreenchida}
            tipo="interpretacao"
            titulo="Dica sobre o enunciado"
            contexto={{ enunciado: enunciadoAtual ?? "", linhas, ia: !modoAtividade && dicaIa }}
            texto={
              textoSentido ??
              (dicaServidor && !dicaServidor.ajuda && dicaServidor.linha === ultimaLinhaPreenchida ? dicaServidor.texto : undefined)
            }
          />
        )}
        {conferido && !erroInterpretacao && !finalOk && textoSentido && (
          <CartaoDica key={`sentido-${textoSentido}`} linha={ultimaLinhaPreenchida} tipo="interpretacao" titulo="Confira o enunciado" texto={textoSentido} />
        )}
        {conferido && !modoAtividade && dicaIa && !erroInterpretacao && !finalOk && !textoSentido && (enunciadoAtual ?? "").trim() && (
          <RevisaoIAguara key={linhas.join("\n")} enunciado={enunciadoAtual ?? ""} linhas={linhas} />
        )}
        {!modoAtividade && problema && resultado?.final === "confere" && (
          <p className="caderno-seguir">
            <a className="caderno-botao" href="#/jornada">
              Ver o próximo passo com o tutor
              <Icone nome="seta" />
            </a>
          </p>
        )}
        {modoAtividade && finalServidor === "confere" && (
          <p className="caderno-seguir">
            {proxima ? (
              <a className="caderno-botao" href={proxima}>
                Próxima questão
                <Icone nome="seta" />
              </a>
            ) : (
              <a className="caderno-botao" href={atividade ? `#/aluno/atividade?id=${atividade.id}` : "#/aluno"}>
                Voltar para a atividade
              </a>
            )}
          </p>
        )}
      </section>

      {modoAtividade && (anterior || proxima) && (
        <nav className="caderno-paginacao" aria-label="Outras questões">
          {anterior ? (
            <a className="caderno-link" href={anterior}>
              Questão anterior
            </a>
          ) : (
            <span />
          )}
          {proxima && (
            <a className="caderno-link" href={proxima}>
              Próxima questão
            </a>
          )}
        </nav>
      )}

      <p className="caderno-rodape">
        {modoAtividade
          ? "A conferência das linhas roda neste aparelho. A resolução fica guardada na escola: você e seu professor podem ver. A resposta certa não vem para este aparelho; a resposta final é conferida no servidor."
          : iaLigada
            ? "Versão de teste com inteligência artificial: a imagem de cada linha escrita com a caneta e as linhas com erro vão para um modelo de IA de fora, que lê a letra e escreve a dica. Não escreva seu nome nem dados pessoais. A conferência das contas continua neste aparelho."
            : dicaIa
              ? "Versão de teste com inteligência artificial: quando uma linha tem erro, o enunciado e as linhas da conta (só o texto, sem imagem) vão para um modelo de IA de fora do Brasil (Claude, da Anthropic), que escreve a dica em forma de pergunta. Não escreva seu nome nem dados pessoais. A conferência das contas continua neste aparelho."
              : "A conferência roda neste aparelho e nada do que você escreve é enviado. Ela prova erros de conta e de álgebra e aponta alguns erros de montagem, como um dado do enunciado que ficou de fora; o resto depende do professor."}
      </p>
    </main>
  );
}
