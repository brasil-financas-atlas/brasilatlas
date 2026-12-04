// Brasil Atlas: comportamento do site da empresa.
// O caderno inteligente é uma prévia encenada com exemplos prontos.

(function () {
  "use strict";

  var semMovimento = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var temObservador = "IntersectionObserver" in window;

  /* Menu no celular */
  var menuBotao = document.querySelector(".menu-botao");
  var menu = document.getElementById("menu");
  if (menuBotao && menu) {
    menuBotao.addEventListener("click", function () {
      var aberto = menu.classList.toggle("aberto");
      menuBotao.setAttribute("aria-expanded", String(aberto));
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && menu.classList.contains("aberto")) {
        menu.classList.remove("aberto");
        menuBotao.setAttribute("aria-expanded", "false");
        menuBotao.focus();
      }
    });
    menu.addEventListener("click", function (e) {
      if (e.target.tagName === "A") {
        menu.classList.remove("aberto");
        menuBotao.setAttribute("aria-expanded", "false");
      }
    });
  }

  /* Caderno inteligente: prévia encenada com exemplos prontos.
     Nada aqui lê a escrita de verdade. Quando o modelo estiver no ar, a
     conferência de cada linha passa a vir do servidor. */
  var paginas = [
    {
      enunciado: "Você aplica R$ 1.000 a juros compostos de 10% ao ano. Quanto terá depois de 2 anos?",
      linhas: [
        { t: "C = 1000 ;  i = 10% ;  t = 2", ok: true },
        { t: "M = 1000 · (1,10)<sup>2</sup>", ok: true },
        { t: "M = 1000 · 1,20", ok: false, nota: "1,10<sup>2</sup> = ?" },
        { t: "M = 1200", depois: true }
      ],
      alerta: "Linha 3: confira essa potência antes de seguir.",
      pergunta: "Por que a linha 3 está errada?",
      resposta: "Elevar ao quadrado é multiplicar 1,10 por ele mesmo, e não somar 10% duas vezes. Quanto dá 1,10 × 1,10?",
      correcao: { t: "M = 1000 · 1,21 = 1210" },
      fim: "Agora sim. Com juros compostos, os juros do 2º ano rendem sobre os juros do 1º."
    },
    {
      enunciado: "Um produto de R$ 200 subiu 10% e depois teve um desconto de 10%. Qual é o preço final?",
      linhas: [
        { t: "200 · 1,10 = 220", ok: true },
        { t: "+10% − 10% = 0%", ok: false, nota: "sobre qual valor?" },
        { t: "preço final = 200", depois: true }
      ],
      alerta: "Linha 2: as duas porcentagens não são calculadas sobre o mesmo valor.",
      pergunta: "Mas 10% menos 10% não dá zero?",
      resposta: "Só se fossem sobre o mesmo valor. O desconto é sobre os R$ 220 do aumento. Quanto é 10% de 220?",
      correcao: { t: "220 · 0,90 = 198" },
      fim: "Isso. Aumentos e descontos seguidos se multiplicam: 1,10 × 0,90 = 0,99."
    },
    {
      enunciado: "Um investimento rendeu 12% no ano e a inflação foi de 5%. Qual foi o ganho real?",
      linhas: [
        { t: "(1 + r) = 1,12 / 1,05", ok: true },
        { t: "(1 + r) ≈ 1,0667", ok: true },
        { t: "r ≈ 6,67% ao ano", ok: true }
      ],
      fim: "Tudo certo. Você descontou a inflação dividindo, e não subtraindo 12% − 5%."
    }
  ];

  var caderno = document.getElementById("caderno");
  if (caderno) {
    var abasPaginas = caderno.querySelectorAll(".caderno__paginas button");
    var botoesModo = caderno.querySelectorAll(".caderno__modos button");
    var enunciadoCaderno = document.getElementById("caderno-enunciado");
    var linhasCaderno = document.getElementById("caderno-linhas");
    var conversa = document.getElementById("tutor-conversa");
    var perguntar = document.getElementById("tutor-perguntar");
    var statusCaderno = document.getElementById("caderno-status");
    var repetir = document.getElementById("caderno-repetir");
    var quadro = document.getElementById("quadro");
    var reduzido = semMovimento;
    var paginaAtual = 0;
    var relogios = [];
    var visto = false;
    // Passa sozinho pelas páginas até a pessoa mexer no caderno
    var automatico = !reduzido;
    var folha = document.getElementById("folha-caderno");
    var caneta = document.createElement("div");
    caneta.className = "caneta";
    caneta.setAttribute("aria-hidden", "true");
    caneta.innerHTML = '<svg viewBox="0 0 38 38"><path d="M3 35l2.2-7.4L27.6 5.2a2.6 2.6 0 0 1 3.7 0l1.5 1.5a2.6 2.6 0 0 1 0 3.7L10.4 32.8z" fill="#fff" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M24.4 8.4l5.2 5.2" stroke="currentColor" stroke-width="2"/><path d="M3 35l2.2-7.4 5.2 5.2z" fill="currentColor"/></svg>';
    folha.appendChild(caneta);
    var animCaneta = null;
    var barra = caderno.querySelector(".caderno__barra");
    var progresso = document.createElement("div");
    progresso.className = "caderno__progresso";
    progresso.setAttribute("aria-hidden", "true");
    progresso.innerHTML = "<i></i>";
    barra.insertAdjacentElement("afterend", progresso);
    var animProgresso = null;

    var esconderCaneta = function () {
      caneta.classList.remove("ativa");
    };
    // A ponta da caneta acompanha a linha enquanto ela é escrita
    var moverCaneta = function (texto, segundos) {
      if (reduzido || !caneta.animate) return;
      var rf = folha.getBoundingClientRect();
      var rt = texto.getBoundingClientRect();
      var x0 = rt.left - rf.left - 3;
      var y0 = rt.top - rf.top + rt.height * 0.72 - 35;
      var quadros = [];
      for (var k = 0; k <= 16; k++) {
        var y = y0 + (k % 2 ? -4 : 2) * (k > 0 && k < 16 ? 1 : 0);
        quadros.push({ transform: "translate(" + (x0 + rt.width * k / 16) + "px," + y + "px)" });
      }
      if (animCaneta) animCaneta.cancel();
      caneta.classList.add("ativa");
      animCaneta = caneta.animate(quadros, { duration: segundos * 1000, easing: "linear", fill: "forwards" });
    };

    var sinalCerto = '<svg class="sinal" viewBox="0 0 30 30" role="img" aria-label="Linha correta"><path d="M6 16l6 6L25 8" fill="none" stroke="#1F7A4D" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    var sinalErro = '<svg class="sinal" viewBox="0 0 30 30" role="img" aria-label="Erro nesta linha"><path d="M15 6v11" fill="none" stroke="#B3261E" stroke-width="3.4" stroke-linecap="round"/><path d="M15 23v.5" fill="none" stroke="#B3261E" stroke-width="4" stroke-linecap="round"/></svg>';

    var esperar = function (ms, fn) { relogios.push(setTimeout(fn, reduzido ? 0 : ms)); };
    var parar = function () {
      relogios.forEach(clearTimeout);
      relogios = [];
      esconderCaneta();
      perguntar.classList.remove("chamando");
      if (animProgresso) { animProgresso.cancel(); animProgresso = null; }
    };
    var pausar = document.getElementById("caderno-pausar");
    var mostrarPausa = function () {
      pausar.setAttribute("aria-pressed", String(!automatico));
      pausar.querySelector("span").textContent = automatico ? "Pausar" : "Passar sozinho";
    };
    var assumir = function () { automatico = false; mostrarPausa(); };
    if (reduzido) pausar.hidden = true;
    pausar.addEventListener("click", function () {
      if (automatico) {
        assumir();
        parar();
        statusCaderno.textContent = "Pausado";
      } else {
        automatico = true;
        mostrarPausa();
        mudarModo("exemplo");
        tocar(paginaAtual);
      }
    });

    var balao = function (tipo, html) {
      var vazio = conversa.querySelector(".tutor__vazio");
      if (vazio) vazio.remove();
      var p = document.createElement("p");
      p.className = "balao balao--" + tipo;
      p.innerHTML = html;
      conversa.appendChild(p);
    };
    var digitando = function () {
      var d = document.createElement("div");
      d.className = "digitando";
      d.innerHTML = "<i></i><i></i><i></i>";
      conversa.appendChild(d);
      return d;
    };

    var escreverLinha = function (linha, depois) {
      var li = document.createElement("li");
      var duracao = Math.max(0.7, linha.t.replace(/<[^>]+>/g, "").length * 0.055);
      li.innerHTML = '<span class="texto" style="--duracao:' + duracao + 's">' + linha.t + "</span>";
      linhasCaderno.appendChild(li);
      requestAnimationFrame(function () {
        li.classList.add(reduzido ? "escrita-feita" : "escrevendo");
        moverCaneta(li.querySelector(".texto"), duracao);
      });
      esperar(duracao * 1000 + 150, function () { esconderCaneta(); depois(li); });
    };

    var marcar = function (li, linha) {
      if (linha.ok) {
        li.insertAdjacentHTML("beforeend", sinalCerto);
        return;
      }
      var largura = li.querySelector(".texto").offsetWidth;
      li.classList.add("erro");
      li.querySelector(".texto").insertAdjacentHTML("beforeend", '<svg class="rabisco" width="' + largura + '" viewBox="0 0 ' + largura + ' 12" preserveAspectRatio="none" aria-hidden="true"><path d="' + rabisco(largura) + '" fill="none" stroke="#B3261E" stroke-width="2.4" stroke-linecap="round"/></svg>');
      li.insertAdjacentHTML("beforeend", sinalErro + '<span class="nota-margem">' + linha.nota + "</span>");
    };

    var rabisco = function (w) {
      var d = "M2 6";
      for (var x = 2; x < w - 8; x += 8) d += " Q" + (x + 4) + " " + (x % 16 ? 11 : 1) + " " + (x + 8) + " 6";
      return d;
    };

    var tocar = function (indice) {
      parar();
      paginaAtual = indice;
      var pg = paginas[indice];
      abasPaginas.forEach(function (a, i) { a.setAttribute("aria-pressed", String(i === indice)); });
      enunciadoCaderno.textContent = pg.enunciado;
      linhasCaderno.innerHTML = "";
      conversa.innerHTML = '<p class="tutor__vazio">Quando uma linha tiver erro, você pode perguntar por quê.</p>';
      perguntar.hidden = true;
      statusCaderno.textContent = "Conferindo enquanto escreve";

      var i = 0;
      var proxima = function () {
        var linha = pg.linhas[i];
        if (!linha) return terminar(pg);
        escreverLinha(linha, function (li) {
          if (linha.depois) {
            li.classList.add("apagada");
            return;
          }
          esperar(250, function () {
            marcar(li, linha);
            i++;
            if (linha.ok === false) {
              statusCaderno.textContent = "Erro encontrado na linha " + i;
              esperar(500, function () {
                balao("alerta", pg.alerta);
                perguntar.hidden = false;
                // a linha seguinte continua escrita, mas fica apagada: o erro veio antes
                var resto = pg.linhas[i];
                if (resto && resto.depois) escreverLinha(resto, function (l) { l.classList.add("apagada"); });
                // sozinho, o caderno faz a pergunta que o aluno faria
                if (automatico) {
                  esperar(1800, function () { perguntar.classList.add("chamando"); });
                  esperar(3400, fazerPergunta);
                }
              });
              return;
            }
            esperar(300, proxima);
          });
        });
      };
      esperar(400, proxima);
    };

    var terminar = function (pg) {
      statusCaderno.textContent = "Página conferida";
      esperar(300, function () { balao("certo", pg.fim); });
      if (!automatico) return;
      esperar(900, function () {
        var duracao = 5200;
        if (progresso.firstChild.animate) {
          animProgresso = progresso.firstChild.animate([{ transform: "scaleX(0)" }, { transform: "scaleX(1)" }], { duration: duracao, easing: "linear" });
        }
        esperar(duracao, function () { tocar((paginaAtual + 1) % paginas.length); });
      });
    };

    var fazerPergunta = function () {
      if (perguntar.hidden) return;
      var pg = paginas[paginaAtual];
      perguntar.classList.remove("chamando");
      perguntar.hidden = true;
      balao("aluno", pg.pergunta);
      var d = digitando();
      esperar(1100, function () {
        d.remove();
        balao("tutor", pg.resposta);
        esperar(1600, function () {
          // o aluno corrige a linha com a dica
          linhasCaderno.querySelectorAll("li.apagada").forEach(function (l) { l.remove(); });
          escreverLinha(pg.correcao, function (li) {
            esperar(250, function () {
              li.insertAdjacentHTML("beforeend", sinalCerto);
              terminar(pg);
            });
          });
        });
      });
    };
    perguntar.addEventListener("click", function () {
      assumir();
      fazerPergunta();
    });

    abasPaginas.forEach(function (a) {
      a.addEventListener("click", function () { assumir(); mudarModo("exemplo"); tocar(Number(a.dataset.pagina)); });
    });
    repetir.addEventListener("click", function () { assumir(); mudarModo("exemplo"); tocar(paginaAtual); });

    /* Modo "Escreva você": desenho livre, sem leitura de verdade nesta prévia */
    var canvas = document.getElementById("quadro-canvas");
    var ctx = canvas.getContext("2d");
    var dicaQuadro = document.getElementById("quadro-dica");
    var avisoQuadro = document.getElementById("quadro-aviso");
    var desenhando = false;
    var ajustarCanvas = function () {
      var r = canvas.getBoundingClientRect();
      var escala = window.devicePixelRatio || 1;
      canvas.width = r.width * escala;
      canvas.height = r.height * escala;
      ctx.setTransform(escala, 0, 0, escala, 0, 0);
      ctx.lineWidth = 2.6;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.strokeStyle = "#1D2B53";
    };
    window.addEventListener("resize", function () { if (!quadro.hidden) ajustarCanvas(); });
    var ponto = function (e) {
      var r = canvas.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    };
    canvas.addEventListener("pointerdown", function (e) {
      desenhando = true;
      dicaQuadro.hidden = true;
      canvas.setPointerCapture(e.pointerId);
      var p = ponto(e);
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
    });
    canvas.addEventListener("pointermove", function (e) {
      if (!desenhando) return;
      var p = ponto(e);
      ctx.lineTo(p.x, p.y);
      ctx.stroke();
    });
    ["pointerup", "pointercancel", "pointerleave"].forEach(function (ev) {
      canvas.addEventListener(ev, function () { desenhando = false; });
    });
    document.getElementById("quadro-limpar").addEventListener("click", function () {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      dicaQuadro.hidden = false;
      avisoQuadro.hidden = true;
    });
    document.getElementById("quadro-conferir").addEventListener("click", function () { avisoQuadro.hidden = false; });

    var mudarModo = function (modo) {
      var escrever = modo === "escrever";
      botoesModo.forEach(function (b) {
        var ativo = b.dataset.modo === modo;
        b.classList.toggle("ativo", ativo);
        b.setAttribute("aria-pressed", String(ativo));
      });
      quadro.hidden = !escrever;
      linhasCaderno.hidden = escrever;
      enunciadoCaderno.hidden = escrever;
      if (escrever) {
        parar();
        ajustarCanvas();
        statusCaderno.textContent = "Prévia: escreva à vontade";
      }
    };
    botoesModo.forEach(function (b) {
      b.addEventListener("click", function () {
        assumir();
        mudarModo(b.dataset.modo);
        if (b.dataset.modo === "exemplo") tocar(paginaAtual);
      });
    });

    // Começa a escrever quando o caderno aparece na tela
    enunciadoCaderno.textContent = paginas[0].enunciado;
    // Fora da tela ou com a aba escondida, o ciclo automático para e recomeça na volta
    var emTela = false;
    var retomar = function () {
      if (!visto) { visto = true; tocar(0); return; }
      if (automatico) tocar(paginaAtual);
    };
    if (temObservador) {
      new IntersectionObserver(function (entradas) {
        emTela = entradas[0].isIntersecting;
        if (emTela && !document.hidden) retomar();
        else if (!emTela && automatico) parar();
      }, { threshold: 0.35 }).observe(caderno);
      document.addEventListener("visibilitychange", function () {
        if (document.hidden) { if (automatico) parar(); }
        else if (emTela && automatico) tocar(paginaAtual);
      });
    } else {
      tocar(0);
    }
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
  var entregaram = turma.filter(function (a) { return a[1]; }).length;
  var listaErros = document.getElementById("erros-comuns");
  if (listaErros) {
    listaErros.innerHTML = erros.map(function (e) {
      return "<li>" + e[0] + " <strong>(" + e[1] + (e[1] === 1 ? " aluno" : " alunos") + ")</strong><div><i style=\"width:" + Math.round(e[1] / entregaram * 100) + "%\"></i></div></li>";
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
  /* Animações da página: cartão da abertura, números e seções surgindo */

  var cartao = document.querySelector(".cartao-demo");
  if (cartao && !semMovimento) {
    var itens = cartao.querySelectorAll(".linhas-mini li");
    var dica = cartao.querySelector(".dica");
    // Roda uma vez cada vez que o cartão entra na tela; não fica em ciclo
    var relogiosCartao = [];
    var depoisDe = function (ms, fn) { relogiosCartao.push(setTimeout(fn, ms)); };
    var mostrarTudo = function () {
      relogiosCartao.forEach(clearTimeout);
      relogiosCartao = [];
      itens.forEach(function (li) { li.classList.add("visivel", "marcada"); });
      dica.classList.add("visivel");
    };
    var rodar = function () {
      relogiosCartao.forEach(clearTimeout);
      relogiosCartao = [];
      itens.forEach(function (li) { li.classList.remove("visivel", "marcada"); });
      dica.classList.remove("visivel");
      var t = 300;
      itens.forEach(function (li) {
        depoisDe(t, function () { li.classList.add("visivel"); });
        if (li.classList.contains("erro")) depoisDe(t + 500, function () { li.classList.add("marcada"); });
        t += li.classList.contains("erro") ? 1300 : 750;
      });
      depoisDe(t, function () { dica.classList.add("visivel"); });
    };
    if (temObservador) {
      new IntersectionObserver(function (entradas) {
        if (entradas[0].isIntersecting) rodar(); else mostrarTudo();
      }, { threshold: 0.5 }).observe(cartao);
    } else {
      mostrarTudo();
    }
  }

  var numeros = document.querySelectorAll(".numeros strong");
  var contar = function (el) {
    var alvo = el.textContent;
    var m = alvo.match(/^(\D*)([\d.]+)(.*)$/);
    if (!m) return;
    var fim = Number(m[2].replace(/\./g, ""));
    var formatar = function (n) { return n.toLocaleString("pt-BR"); };
    var inicio = performance.now();
    var passo = function (agora) {
      var p = Math.min(1, (agora - inicio) / 1600);
      var suave = 1 - Math.pow(1 - p, 3);
      el.textContent = m[1] + formatar(Math.round(fim * suave)) + m[3];
      if (p < 1) requestAnimationFrame(passo);
    };
    el.textContent = m[1] + "0" + m[3];
    requestAnimationFrame(passo);
  };
  if (numeros.length && temObservador && !semMovimento) {
    var obsNumeros = new IntersectionObserver(function (entradas) {
      if (!entradas[0].isIntersecting) return;
      obsNumeros.disconnect();
      numeros.forEach(contar);
    }, { threshold: 0.6 });
    obsNumeros.observe(numeros[0].closest(".numeros"));
  }

  if (temObservador && !semMovimento) {
    var grades = ".grade-3, .recursos, .passos, .equipe";
    var alvos = document.querySelectorAll(".secao .largura > *, .grade-3 > *, .recursos > *, .passos > *, .equipe > *");
    document.documentElement.classList.add("js-revelar");
    var obsSecoes = new IntersectionObserver(function (entradas) {
      entradas.forEach(function (e) {
        if (!e.isIntersecting) return;
        e.target.classList.add("revelado");
        obsSecoes.unobserve(e.target);
      });
    }, { threshold: 0.12, rootMargin: "0px 0px -40px 0px" });
    alvos.forEach(function (el) {
      if (el.matches(grades)) return;
      if (el.parentElement.matches(grades)) {
        el.style.setProperty("--atraso", [0, 0.05, 0.09, 0.12][Array.prototype.indexOf.call(el.parentElement.children, el) % 4] + "s");
      }
      el.classList.add("revelar");
      obsSecoes.observe(el);
    });
  }
})();
