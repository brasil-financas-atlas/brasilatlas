import { useCallback, useEffect, useState, type FormEvent } from "react";
import Icone from "../caderno/Icone";
import { Faixa } from "./Faixa";
import { api, ErroServidor, NOMES_ETAPA, NOMES_PAPEL, type Convite, type Etapa, type Eu, type Membro, type Turma } from "./api";
import { emDemonstracao } from "./estadoDemonstracao";
import "./escola.css";

/* Área da escola: aceitar convites, escolher a escola, turmas e (para a direção) convites. */

type Estado =
  | { tipo: "carregando" }
  | { tipo: "sem_login" }
  | { tipo: "erro"; mensagem: string }
  | { tipo: "pronto"; eu: Eu };

const mensagem = (falha: unknown) => (falha instanceof ErroServidor ? falha.message : "Algo deu errado. Tente de novo.");

export default function EscolaPage() {
  const [estado, setEstado] = useState<Estado>({ tipo: "carregando" });

  const recarregar = useCallback(async () => {
    try {
      const eu = await api.eu();
      // Uma escola só e nenhuma escolhida: escolhe sozinho.
      if (!eu.escolaAtual && eu.escolas.length === 1 && eu.convites.length === 0) {
        await api.escolher(eu.escolas[0]!.id);
        eu.escolaAtual = eu.escolas[0]!.id;
      }
      setEstado({ tipo: "pronto", eu });
    } catch (falha) {
      if (falha instanceof ErroServidor && falha.status === 401) setEstado({ tipo: "sem_login" });
      else setEstado({ tipo: "erro", mensagem: mensagem(falha) });
    }
  }, []);

  useEffect(() => {
    void recarregar();
  }, [recarregar]);

  if (estado.tipo === "carregando") {
    return (
      <main className="escola-pagina">
        <div className="esqueleto" role="status" aria-label="Carregando">
          <span />
          <span />
          <span />
        </div>
      </main>
    );
  }
  if (estado.tipo === "sem_login") {
    return (
      <main className="escola-pagina escola-pagina--estreita">
        <h1>Área da escola</h1>
        <p>Para continuar, entre com o e-mail em que recebeu o convite.</p>
        <a className="escola-botao" href="#/entrar">
          Entrar
        </a>
      </main>
    );
  }
  if (estado.tipo === "erro") {
    return (
      <main className="escola-pagina escola-pagina--estreita">
        <h1>Área da escola</h1>
        <p className="escola-erro" role="alert">
          {estado.mensagem}
        </p>
        <div className="escola-acoes">
          <a className="escola-botao" href="#/demonstracao">
            Ver demonstração
          </a>
          <a className="escola-botao escola-botao--secundario" href="#/">
            Voltar ao início
          </a>
        </div>
      </main>
    );
  }

  const { eu } = estado;
  const escola = eu.escolas.find((e) => e.id === eu.escolaAtual);

  const sair = async () => {
    try {
      await api.sair();
    } finally {
      window.location.hash = emDemonstracao() ? "#/demonstracao" : "#/entrar";
    }
  };

  return (
    <main className="escola-pagina">
      <Faixa
        sobretitulo={escola ? escola.nome : "Área da escola"}
        titulo={eu.nome ? `Olá, ${eu.nome.split(" ")[0]}` : "Bem-vindo"}
        detalhe={
          <span>
            {eu.email}
            {escola && ` · ${escola.papeis.map((p) => NOMES_PAPEL[p]).join(", ")}`}
          </span>
        }
        acoes={
          <button type="button" className="escola-botao escola-botao--secundario" onClick={sair}>
            <Icone nome="sair" />
            Sair
          </button>
        }
        atalhos={
          escola
            ? [
                { rotulo: "Minhas turmas", icone: "turma", alvo: "turmas" },
                { rotulo: "Nova turma", icone: "mais", alvo: "nova-turma", destaque: true },
                ...(escola.papeis.includes("direcao")
                  ? [
                      { rotulo: "Importar planilha", icone: "planilha" as const, href: "#/escola/importar" },
                      { rotulo: "Convidar professores", icone: "envelope" as const, alvo: "convites-escola" },
                    ]
                  : []),
                { rotulo: "Relatório por habilidade", icone: "barras", href: "#/escola/habilidades" },
                { rotulo: "Banco de problemas", icone: "grade", href: "#/problemas" },
                { rotulo: "Abrir o caderno", icone: "caderno", href: "#/caderno" },
              ]
            : undefined
        }
      />

      {eu.convites.length > 0 && <ConvitesParaMim eu={eu} aoMudar={recarregar} />}

      {!escola && eu.escolas.length > 0 && <EscolherEscola eu={eu} aoMudar={recarregar} />}

      {eu.escolas.length === 0 && eu.convites.length === 0 && (
        <p className="escola-cartao">Sua conta ainda não faz parte de nenhuma escola. Peça um convite à direção.</p>
      )}

      {escola && (
        <>
          {eu.escolas.length > 1 && (
            <button type="button" className="escola-link" onClick={() => setEstado({ tipo: "pronto", eu: { ...eu, escolaAtual: null } })}>
              Trocar de escola
            </button>
          )}
          <Painel key={escola.id} ehDirecao={escola.papeis.includes("direcao")} />
        </>
      )}
    </main>
  );
}

function ConvitesParaMim({ eu, aoMudar }: { eu: Eu; aoMudar: () => Promise<void> }) {
  const [erro, setErro] = useState("");
  const aceitar = async (id: string) => {
    setErro("");
    try {
      await api.aceitar(id);
      await aoMudar();
    } catch (falha) {
      setErro(mensagem(falha));
    }
  };
  return (
    <section className="escola-secao" aria-labelledby="convites-meus">
      <h2 id="convites-meus">Convites para você</h2>
      <ul className="escola-lista">
        {eu.convites.map((c) => (
          <li key={c.id} className="escola-item">
            <Icone nome="envelope" />
            <div>
              <strong>{c.escola}</strong>
              <span className="escola-ajuda"> como {NOMES_PAPEL[c.papel].toLowerCase()}</span>
            </div>
            <button type="button" className="escola-botao" onClick={() => aceitar(c.id)}>
              Aceitar
              <span className="visualmente-oculto"> convite de {c.escola}</span>
            </button>
          </li>
        ))}
      </ul>
      {erro && (
        <p className="escola-erro" role="alert">
          {erro}
        </p>
      )}
    </section>
  );
}

function EscolherEscola({ eu, aoMudar }: { eu: Eu; aoMudar: () => Promise<void> }) {
  const escolher = async (id: string) => {
    await api.escolher(id);
    await aoMudar();
  };
  return (
    <section className="escola-secao" aria-labelledby="escolher">
      <h2 id="escolher">Em qual escola você vai trabalhar agora?</h2>
      <ul className="escola-lista">
        {eu.escolas.map((e) => (
          <li key={e.id}>
            <button type="button" className="escola-item escola-item--botao" onClick={() => escolher(e.id)}>
              <Icone nome="escola" />
              <span>
                <strong>{e.nome}</strong>
                <span className="escola-ajuda"> · {e.papeis.map((p) => NOMES_PAPEL[p]).join(", ")}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Painel({ ehDirecao }: { ehDirecao: boolean }) {
  const [turmas, setTurmas] = useState<Turma[] | null>(null);
  const [professores, setProfessores] = useState<Membro[]>([]);
  const [erro, setErro] = useState("");

  const carregar = useCallback(async () => {
    try {
      setTurmas((await api.turmas()).turmas);
      if (ehDirecao) setProfessores((await api.membros()).membros.filter((m) => m.papel === "professor"));
    } catch (falha) {
      setErro(mensagem(falha));
    }
  }, [ehDirecao]);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  return (
    <>
      <section className="escola-secao" aria-labelledby="turmas">
        <div className="escola-barra" style={{ marginBottom: ".75rem" }}>
          <h2 id="turmas" style={{ margin: 0 }}>
            {ehDirecao ? "Turmas da escola" : "Minhas turmas"}
          </h2>
          {ehDirecao && (
            <a className="escola-botao" href="#/escola/importar">
              <Icone nome="planilha" />
              Importar planilha de alunos
            </a>
          )}
        </div>
        {erro && (
          <p className="escola-erro" role="alert">
            {erro}
          </p>
        )}
        {!turmas && !erro && (
          <div className="esqueleto" role="status" aria-label="Carregando as turmas">
            <span />
            <span />
          </div>
        )}
        {turmas && turmas.length === 0 && <p className="escola-ajuda">Nenhuma turma ainda. Crie a primeira abaixo.</p>}
        {turmas && turmas.length > 0 && (
          <ul className="escola-lista">
            {turmas.map((t, i) => (
              <li key={t.id} className="escola-item surgir" style={{ ["--i" as string]: i }}>
                <Icone nome="turma" />
                <div>
                  <a className="escola-turma-link" href={`#/escola/turma?id=${encodeURIComponent(t.id)}`}>
                    {t.nome}
                  </a>
                  <span className="escola-ajuda">
                    {" "}
                    · {t.serie} · {NOMES_ETAPA[t.etapa]} · {t.anoLetivo}
                  </span>
                </div>
                {ehDirecao && professores.length > 0 && <PorProfessor turma={t} professores={professores} />}
                <a className="escola-botao escola-botao--secundario" href={`#/escola/turma?id=${encodeURIComponent(t.id)}`}>
                  Alunos
                  <span className="visualmente-oculto"> de {t.nome}</span>
                  <Icone nome="seta" />
                </a>
              </li>
            ))}
          </ul>
        )}
        <NovaTurma aoCriar={carregar} />
      </section>
      {ehDirecao && <ConvitesDaEscola aoMudar={carregar} />}
    </>
  );
}

function NovaTurma({ aoCriar }: { aoCriar: () => Promise<void> }) {
  const anoAtual = new Date().getFullYear();
  const [nome, setNome] = useState("");
  const [serie, setSerie] = useState("");
  const [etapa, setEtapa] = useState<Etapa>("anos_finais");
  const [anoLetivo, setAnoLetivo] = useState(anoAtual);
  const [erro, setErro] = useState("");

  const criar = async (e: FormEvent) => {
    e.preventDefault();
    setErro("");
    try {
      await api.criarTurma({ nome: nome.trim(), serie: serie.trim(), etapa, anoLetivo });
      setNome("");
      setSerie("");
      await aoCriar();
    } catch (falha) {
      setErro(mensagem(falha));
    }
  };

  return (
    <form id="nova-turma" className="escola-form escola-form--linha" onSubmit={criar} aria-label="Nova turma">
      <label>
        <span>Nome da turma</span>
        <input
          required
          maxLength={100}
          value={nome}
          onChange={(e) => setNome(e.target.value)}
          placeholder="7º A"
          aria-invalid={erro ? true : undefined}
          aria-describedby={erro ? "nova-turma-erro" : undefined}
        />
      </label>
      <label>
        <span>Série</span>
        <input
          required
          maxLength={50}
          value={serie}
          onChange={(e) => setSerie(e.target.value)}
          placeholder="7º ano"
          aria-invalid={erro ? true : undefined}
          aria-describedby={erro ? "nova-turma-erro" : undefined}
        />
      </label>
      <label>
        <span>Etapa</span>
        <select value={etapa} onChange={(e) => setEtapa(e.target.value as Etapa)}>
          {Object.entries(NOMES_ETAPA).map(([valor, texto]) => (
            <option key={valor} value={valor}>
              {texto}
            </option>
          ))}
        </select>
      </label>
      <label>
        <span>Ano letivo</span>
        <input
          type="number"
          min={2020}
          max={2100}
          required
          value={anoLetivo}
          onChange={(e) => setAnoLetivo(Number(e.target.value))}
          aria-invalid={erro ? true : undefined}
          aria-describedby={erro ? "nova-turma-erro" : undefined}
        />
      </label>
      <button type="submit" className="escola-botao">
        Criar turma
      </button>
      {erro && (
        <p id="nova-turma-erro" className="escola-erro" role="alert">
          {erro}
        </p>
      )}
    </form>
  );
}

function PorProfessor({ turma, professores }: { turma: Turma; professores: Membro[] }) {
  const [pessoaId, setPessoaId] = useState("");
  const [aviso, setAviso] = useState("");
  const por = async () => {
    if (!pessoaId) return;
    try {
      await api.porProfessor(turma.id, pessoaId);
      setAviso("Professor na turma.");
    } catch (falha) {
      setAviso(mensagem(falha));
    }
  };
  return (
    <div className="escola-por">
      <label className="visualmente-oculto" htmlFor={`prof-${turma.id}`}>
        Professor para {turma.nome}
      </label>
      <select id={`prof-${turma.id}`} value={pessoaId} onChange={(e) => setPessoaId(e.target.value)}>
        <option value="">Pôr professor...</option>
        {professores.map((p) => (
          <option key={p.pessoaId} value={p.pessoaId}>
            {p.nome}
          </option>
        ))}
      </select>
      <button type="button" className="escola-botao escola-botao--secundario" onClick={por} disabled={!pessoaId}>
        Pôr
        <span className="visualmente-oculto"> professor em {turma.nome}</span>
      </button>
      {aviso && (
        <span className="escola-ajuda" role="status">
          {aviso}
        </span>
      )}
    </div>
  );
}

function ConvitesDaEscola({ aoMudar }: { aoMudar: () => Promise<void> }) {
  const [convites, setConvites] = useState<Convite[]>([]);
  const [email, setEmail] = useState("");
  const [nome, setNome] = useState("");
  const [papel, setPapel] = useState<"professor" | "direcao">("professor");
  const [erro, setErro] = useState("");
  const [aviso, setAviso] = useState("");

  const carregar = useCallback(async () => {
    try {
      setConvites((await api.convites()).convites);
    } catch (falha) {
      setErro(mensagem(falha));
    }
  }, []);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  const convidar = async (e: FormEvent) => {
    e.preventDefault();
    setErro("");
    setAviso("");
    try {
      const c = await api.convidar({ email: email.trim(), nome: nome.trim(), papel });
      setAviso(`Convite enviado para ${c.email}.`);
      setEmail("");
      setNome("");
      await carregar();
    } catch (falha) {
      setErro(mensagem(falha));
    }
  };

  const cancelar = async (id: string) => {
    try {
      await api.cancelarConvite(id);
      await carregar();
      await aoMudar();
    } catch (falha) {
      setErro(mensagem(falha));
    }
  };

  const situacoes = { aberto: "Em aberto", aceito: "Aceito", vencido: "Vencido" } as const;

  return (
    <section className="escola-secao" aria-labelledby="convites-escola">
      <h2 id="convites-escola">Convidar professores e direção</h2>
      <form className="escola-form escola-form--linha" onSubmit={convidar} aria-label="Novo convite">
        <label>
          <span>Nome</span>
          <input
            required
            maxLength={200}
            value={nome}
            onChange={(e) => setNome(e.target.value)}
            aria-invalid={erro ? true : undefined}
            aria-describedby={erro ? "convite-erro" : undefined}
          />
        </label>
        <label>
          <span>E-mail</span>
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            aria-invalid={erro ? true : undefined}
            aria-describedby={erro ? "convite-erro" : undefined}
          />
        </label>
        <label>
          <span>Papel</span>
          <select value={papel} onChange={(e) => setPapel(e.target.value as "professor" | "direcao")}>
            <option value="professor">Professor</option>
            <option value="direcao">Direção</option>
          </select>
        </label>
        <button type="submit" className="escola-botao">
          <Icone nome="envelope" />
          Convidar
        </button>
      </form>
      {aviso && (
        <p className="escola-ajuda" role="status">
          {aviso}
        </p>
      )}
      {erro && (
        <p id="convite-erro" className="escola-erro" role="alert">
          {erro}
        </p>
      )}
      {convites.length > 0 && (
        <ul className="escola-lista">
          {convites.map((c) => (
            <li key={c.id} className="escola-item">
              <div>
                <strong>{c.nome}</strong>
                <span className="escola-ajuda">
                  {" "}
                  · {c.email} · {NOMES_PAPEL[c.papel]}
                </span>
              </div>
              <span className={`escola-selo escola-selo--${c.situacao}`}>{situacoes[c.situacao]}</span>
              {c.situacao === "aberto" && (
                <button type="button" className="escola-link" onClick={() => cancelar(c.id)}>
                  Cancelar
                  <span className="visualmente-oculto"> convite de {c.nome}</span>
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
