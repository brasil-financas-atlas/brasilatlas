// Brasil Atlas: comportamento do site da empresa.
// A demonstração do corretor usa exemplos prontos. Quando o modelo de correção
// estiver no ar, a função corrigir() passa a chamar o servidor em vez de ler
// o campo "correcao" de cada exercício.

(function () {
  "use strict";

  /* Menu no celular */
  var menuBotao = document.querySelector(".menu-botao");
  var menu = document.getElementById("menu");
  if (menuBotao && menu) {
    menuBotao.addEventListener("click", function () {
      var aberto = menu.classList.toggle("aberto");
      menuBotao.setAttribute("aria-expanded", String(aberto));
    });
    menu.addEventListener("click", function (e) {
      if (e.target.tagName === "A") {
        menu.classList.remove("aberto");
        menuBotao.setAttribute("aria-expanded", "false");
      }
    });
  }

  /* Exercícios de exemplo do corretor */
  var exercicios = [
    {
      enunciado: "Você aplica R$ 1.000 a juros compostos de 10% ao ano. Quanto terá depois de 2 anos?",
      linhas: [
        "M = C · (1 + i)<sup>t</sup>",
        "M = 1000 · (1 + 0,10)<sup>2</sup>",
        "M = 1000 · 1,20",
        "M = 1200"
      ],
      erroNaLinha: 3,
      dica: "Na linha 3, confira quanto dá 1,10 elevado ao quadrado.",
      professor: "<strong>Erro de conceito na linha 3.</strong> Calculou (1,10)² como 1,20, o mesmo que juros simples. Resposta certa: R$ 1.210. <br><strong>Tema:</strong> juros simples e compostos. <br><strong>Sugestão:</strong> revisar a aula de juros compostos (Matemática, módulo 2)."
    },
    {
      enunciado: "Um produto de R$ 200 subiu 10% e depois teve um desconto de 10%. Qual é o preço final?",
      linhas: [
        "Depois do aumento: 200 · 1,10 = 220",
        "Desconto: +10% − 10% = 0%",
        "Preço final = R$ 200"
      ],
      erroNaLinha: 2,
      dica: "Na linha 2, o desconto de 10% é calculado sobre qual valor: 200 ou 220?",
      professor: "<strong>Erro de raciocínio na linha 2.</strong> Somou porcentagens aplicadas sobre valores diferentes. Resposta certa: R$ 198. <br><strong>Tema:</strong> porcentagem e variação. <br><strong>Sugestão:</strong> exercícios de aumentos e descontos sucessivos."
    },
    {
      enunciado: "Um investimento rendeu 12% no ano e a inflação foi de 5%. Qual foi o ganho real?",
      linhas: [
        "(1 + r) = (1 + 0,12) / (1 + 0,05)",
        "(1 + r) = 1,12 / 1,05",
        "(1 + r) ≈ 1,0667",
        "r ≈ 6,67% ao ano"
      ],
      erroNaLinha: null,
      dica: "Tudo certo. Você descontou a inflação do jeito correto, dividindo em vez de subtrair.",
      professor: "<strong>Resolução correta.</strong> Usou a relação entre juros nominais, inflação e juros reais. <br><strong>Tema:</strong> inflação e juros reais. <br><strong>Sugestão:</strong> pode avançar para comparação de investimentos."
    }
  ];

  var abas = document.querySelectorAll(".corretor__abas button");
  var enunciado = document.getElementById("enunciado");
  var listaLinhas = document.getElementById("linhas");
  var botaoCorrigir = document.getElementById("corrigir");
  var botaoRecomecar = document.getElementById("recomecar");
  var retornoAluno = document.getElementById("retorno-aluno");
  var retornoProfessor = document.getElementById("retorno-professor");
  var atual = 0;
  var temporizadores = [];

  var iconeCerto = '<svg class="marca-linha" viewBox="0 0 24 24" aria-label="Linha correta"><circle cx="12" cy="12" r="11" fill="#1F7A4D"/><path d="M7 12.5l3.2 3.2L17 9" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  var iconeErro = '<svg class="marca-linha" viewBox="0 0 24 24" aria-label="Erro nesta linha"><circle cx="12" cy="12" r="11" fill="#B3261E"/><path d="M12 6.5v7" stroke="#fff" stroke-width="2.6" stroke-linecap="round"/><circle cx="12" cy="17.3" r="1.5" fill="#fff"/></svg>';

  function limparTemporizadores() {
    temporizadores.forEach(clearTimeout);
    temporizadores = [];
  }

  function mostrar(indice) {
    limparTemporizadores();
    atual = indice;
    var ex = exercicios[indice];
    enunciado.textContent = ex.enunciado;
    listaLinhas.innerHTML = ex.linhas.map(function (l) { return "<li><span>" + l + "</span></li>"; }).join("");
    retornoAluno.innerHTML = '<p class="retorno__titulo">O que o aluno recebe</p><p class="retorno__vazio">A dica aparece aqui depois da correção.</p>';
    retornoProfessor.innerHTML = '<p class="retorno__titulo">O que o professor recebe</p><p class="retorno__vazio">O resumo do erro aparece aqui.</p>';
    botaoCorrigir.hidden = false;
    botaoCorrigir.disabled = false;
    botaoRecomecar.hidden = true;
    abas.forEach(function (a, i) { a.setAttribute("aria-selected", String(i === indice)); });
  }

  function corrigir() {
    var ex = exercicios[atual];
    var itens = listaLinhas.querySelectorAll("li");
    botaoCorrigir.disabled = true;
    var parar = ex.erroNaLinha === null ? itens.length : ex.erroNaLinha;
    var passo = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 550;

    itens.forEach(function (li, i) {
      if (i >= parar) return;
      temporizadores.push(setTimeout(function () {
        li.classList.add("lendo");
        temporizadores.push(setTimeout(function () {
          li.classList.remove("lendo");
          var errada = ex.erroNaLinha !== null && i === ex.erroNaLinha - 1;
          li.classList.add(errada ? "erro" : "ok");
          li.insertAdjacentHTML("beforeend", errada ? iconeErro : iconeCerto);
        }, passo * 0.6));
      }, passo * i));
    });

    temporizadores.push(setTimeout(function () {
      itens.forEach(function (li, i) { if (i >= parar) li.classList.add("ignorada"); });
      retornoAluno.innerHTML = '<p class="retorno__titulo">O que o aluno recebe</p><p>' + ex.dica + "</p>";
      retornoProfessor.innerHTML = '<p class="retorno__titulo">O que o professor recebe</p><p>' + ex.professor + "</p>";
      botaoCorrigir.hidden = true;
      botaoRecomecar.hidden = false;
    }, passo * parar + 200));
  }

  if (listaLinhas) {
    abas.forEach(function (a) {
      a.addEventListener("click", function () { mostrar(Number(a.dataset.exercicio)); });
    });
    botaoCorrigir.addEventListener("click", corrigir);
    botaoRecomecar.addEventListener("click", function () { mostrar(atual); });
    mostrar(0);
  }

  /* Painel do professor com turma fictícia */
  var turma = [
    ["Aluno 01", true, 92, "—"],
    ["Aluno 02", true, 81, "Inflação e juros reais"],
    ["Aluno 03", true, 45, "Juros compostos"],
    ["Aluno 04", false, 0, "Não entregou"],
    ["Aluno 05", true, 67, "Juros compostos"],
    ["Aluno 06", true, 58, "Porcentagem sucessiva"],
    ["Aluno 07", true, 74, "Juros compostos"],
    ["Aluno 08", true, 33, "Porcentagem sucessiva"]
  ];
  var tabela = document.getElementById("tabela-turma");
  if (tabela) {
    tabela.innerHTML = turma.map(function (a) {
      var nivel = a[2] < 50 ? "baixa" : a[2] < 75 ? "media" : "";
      var barra = a[1] ? '<span class="barra ' + nivel + '"><i style="width:' + a[2] + '%"></i></span>' + a[2] + "%" : "—";
      var entregue = a[1] ? "Sim" : '<span class="status-nao">Não</span>';
      return "<tr><td>" + a[0] + "</td><td>" + entregue + "</td><td>" + barra + "</td><td>" + a[3] + "</td></tr>";
    }).join("");
  }

  var erros = [
    ["Juros compostos: potência calculada como multiplicação", 3],
    ["Porcentagens sucessivas somadas", 2],
    ["Inflação subtraída em vez de descontada", 1]
  ];
  var listaErros = document.getElementById("erros-comuns");
  if (listaErros) {
    listaErros.innerHTML = erros.map(function (e) {
      return "<li>" + e[0] + " <strong>(" + e[1] + (e[1] === 1 ? " aluno" : " alunos") + ")</strong><div><i style=\"width:" + Math.round(e[1] / 7 * 100) + "%\"></i></div></li>";
    }).join("");
  }

  /* Equipe: espaços reservados até chegarem nomes e fotos */
  var equipe = document.getElementById("equipe-lista");
  if (equipe) {
    var silhueta = '<svg viewBox="0 0 88 88" aria-hidden="true"><circle cx="44" cy="44" r="44" fill="#E3E8EF"/><circle cx="44" cy="35" r="15" fill="#B7C2D0"/><path d="M16 76c4-15 15-23 28-23s24 8 28 23" fill="#B7C2D0"/></svg>';
    var funcoes = ["Fundador", "Fundador", "Conteúdo de finanças", "Conteúdo de matemática", "Tecnologia", "Inteligência artificial", "Design", "Parcerias com escolas"];
    equipe.innerHTML = funcoes.map(function (f) {
      return '<div class="pessoa">' + silhueta + "<strong>Nome do integrante</strong><span>" + f + "</span></div>";
    }).join("");
  }
})();
