"use strict";
/* Audiolivros — catálogo completo do LibriVox (índice local em data/*.json).
   Detalhe/capítulos sob demanda via JSONP (a API não envia cabeçalho CORS;
   format=jsonp&callback= foi testado e funciona). Áudio: listen_url oficial. */
const $ = (s) => document.querySelector(s);
const PAGE = 60;
const LS_FAV = "audiolivros:favoritos";
const LS_PROG = "audiolivros:progresso";

let catalogo = [];          // todos os livros do índice
let meta = null;
let view = "portugues";     // portugues | todos | horror | continuar | favoritos
let horrorIds = new Set();  // ids da prateleira Horror e terror cósmico
let horrorMeta = null;
let resultados = [];
let exibidos = 0;
let detalheAtual = null;    // livro (índice) aberto no modal
let secoesAtuais = [];      // capítulos do livro aberto
let tocando = null;         // {livro, secoes, indice}
let sonoTimer = null;
let ultimoSalvo = 0;
let toqueSeq = 0;
let ultimoFoco = null;

const audio = $("#audio");
const norm = (s) => (s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const fmtNum = (n) => n.toLocaleString("pt-BR");
function fmtTempo(seg) {
  if (!isFinite(seg) || seg < 0) seg = 0;
  seg = Math.floor(seg);
  const h = Math.floor(seg / 3600), m = Math.floor((seg % 3600) / 60), s = seg % 60;
  return h > 0 ? `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`
               : `${m}:${String(s).padStart(2, "0")}`;
}
function duracaoTexto(livro) {
  if (livro.s > 0) {
    const h = Math.floor(livro.s / 3600), m = Math.round((livro.s % 3600) / 60);
    if (h > 0) return `${h}h${m ? " " + m + "min" : ""}`;
    return `${Math.max(1, m)}min`;
  }
  return livro.d || "";
}
const idiomaPT = (l) => l === "Portuguese" ? "Português" : (l || "Idioma não informado");

/* ---------- favoritos / progresso (localStorage) ---------- */
function lerJSON(chave, padrao) {
  try { return JSON.parse(localStorage.getItem(chave)) ?? padrao; } catch { return padrao; }
}
let favoritos = new Set(lerJSON(LS_FAV, []));
let progresso = lerJSON(LS_PROG, {}); // {id: {cap, pos, tituloCap, atualizado}}
function salvarFavoritos() { try { localStorage.setItem(LS_FAV, JSON.stringify([...favoritos])); } catch {} }
function salvarProgresso() { try { localStorage.setItem(LS_PROG, JSON.stringify(progresso)); } catch {} }

/* ---------- carregamento do catálogo ---------- */
async function carregarCatalogo() {
  const status = $("#status");
  try {
    meta = await (await fetch("data/meta.json")).json();
    const chunks = meta.chunks || [];
    let feitos = 0;
    const partes = await Promise.all(chunks.map(async (nome) => {
      const dados = await (await fetch("data/" + nome)).json();
      feitos++;
      status.textContent = `Carregando o catálogo completo… (${feitos}/${chunks.length})`;
      return dados;
    }));
    catalogo = partes.flat();
    for (const l of catalogo) l._busca = norm(l.t + " " + l.a);
    try {
      horrorMeta = await (await fetch("data/horror.json")).json();
      horrorIds = new Set(horrorMeta.ids || []);
    } catch { horrorIds = new Set(); }
    montarIdiomas();
    montarAutoresHorror();
    const pt = catalogo.filter((l) => l.l === "Portuguese").length;
    $("#resumo-catalogo").textContent =
      `${fmtNum(catalogo.length)} audiolivros gratuitos · ${fmtNum(pt)} em português`;
    $("#conta-pt").textContent = `(${fmtNum(pt)})`;
    $("#conta-todos").textContent = `(${fmtNum(catalogo.length)})`;
    $("#conta-horror").textContent = horrorIds.size ? `(${fmtNum(horrorIds.size)})` : "";
    const dataColeta = (meta.coletado_em || "").slice(0, 10).split("-").reverse().join("/");
    $("#rodape-meta").textContent =
      `Catálogo coletado em ${dataColeta}: ${fmtNum(meta.total)} livros em ${Object.keys(meta.idiomas || {}).length} idiomas.`;
    aplicarFiltros();
  } catch (e) {
    status.textContent = "Não foi possível carregar o catálogo. Verifique a conexão e recarregue a página.";
  }
}
function montarIdiomas() {
  const sel = $("#idioma");
  const contagens = new Map();
  for (const l of catalogo) contagens.set(l.l, (contagens.get(l.l) || 0) + 1);
  const ordenados = [...contagens.entries()].sort((a, b) => b[1] - a[1]);
  sel.innerHTML = `<option value="">Todos (${fmtNum(catalogo.length)})</option>` +
    ordenados.map(([l, n]) =>
      `<option value="${l.replace(/"/g, "&quot;")}">${idiomaPT(l)} (${fmtNum(n)})</option>`).join("");
}

function montarAutoresHorror() {
  const nav = $("#horror-autores");
  const destaque = (horrorMeta && horrorMeta.autores_destaque) || [];
  const contagens = (horrorMeta && horrorMeta.autores) || {};
  nav.innerHTML = "";
  for (const autor of destaque) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "chip-autor";
    btn.textContent = contagens[autor] ? `${autor} (${fmtNum(contagens[autor])})` : autor;
    btn.addEventListener("click", () => {
      $("#busca").value = autor;
      aplicarFiltros();
    });
    nav.appendChild(btn);
  }
}

/* ---------- busca / filtros / ordenação ---------- */
function aplicarFiltros() {
  const q = norm($("#busca").value.trim());
  const termos = q ? q.split(/\s+/) : [];
  let lista;
  if (view === "favoritos") lista = catalogo.filter((l) => favoritos.has(l.i));
  else if (view === "continuar") {
    const ids = Object.entries(progresso)
      .sort((a, b) => (b[1].atualizado || 0) - (a[1].atualizado || 0))
      .map(([id]) => Number(id));
    const porId = new Map(catalogo.map((l) => [l.i, l]));
    lista = ids.map((id) => porId.get(id)).filter(Boolean);
  } else if (view === "portugues") lista = catalogo.filter((l) => l.l === "Portuguese");
  else if (view === "horror") lista = catalogo.filter((l) => horrorIds.has(l.i));
  else lista = catalogo.slice();

  const idioma = $("#idioma").value;
  if (idioma && view !== "portugues") lista = lista.filter((l) => l.l === idioma);
  if (termos.length) lista = lista.filter((l) => termos.every((t) => l._busca.includes(t)));

  const ord = $("#ordenar").value;
  if (view !== "continuar") {
    if (ord === "titulo") lista.sort((a, b) => a.t.localeCompare(b.t, "pt-BR"));
    else if (ord === "autor") lista.sort((a, b) => (a.a || "").localeCompare(b.a || "", "pt-BR") || a.t.localeCompare(b.t, "pt-BR"));
    else if (ord === "recentes") lista.sort((a, b) => b.i - a.i);
    else if (ord === "curtos") lista.sort((a, b) => (a.s || Infinity) - (b.s || Infinity));
    else if (ord === "longos") lista.sort((a, b) => (b.s || 0) - (a.s || 0));
  }
  resultados = lista;
  exibidos = 0;
  $("#grade").innerHTML = "";
  renderizarMais();
  const rotulo = { portugues: "em português", todos: "em todos os idiomas",
                   horror: "de horror e terror cósmico",
                   favoritos: "nos favoritos", continuar: "para continuar ouvindo" }[view];
  $("#status").textContent = resultados.length
    ? `${fmtNum(resultados.length)} ${resultados.length === 1 ? "audiolivro" : "audiolivros"} ${rotulo}` +
      (q ? ` para “${$("#busca").value.trim()}”` : "") + "."
    : (view === "favoritos" ? "Nenhum favorito ainda. Toque no coração de um livro para guardá-lo aqui."
      : view === "continuar" ? "Nada por aqui ainda. Comece um audiolivro e ele aparece nesta lista."
      : "Nenhum audiolivro encontrado com esses critérios.");
}
function renderizarMais() {
  const grade = $("#grade");
  const fatia = resultados.slice(exibidos, exibidos + PAGE);
  const frag = document.createDocumentFragment();
  for (const livro of fatia) frag.appendChild(criarCard(livro));
  grade.appendChild(frag);
  exibidos += fatia.length;
  const btn = $("#mostrar-mais");
  btn.hidden = exibidos >= resultados.length;
  if (!btn.hidden) btn.textContent = `Mostrar mais (${fmtNum(resultados.length - exibidos)} restantes)`;
}
function criarCard(livro) {
  const card = document.createElement("article");
  card.className = "card";
  const prog = progresso[livro.i];
  card.innerHTML = `
    <div class="capa-wrap"></div>
    <div class="card-corpo">
      <h3></h3><p class="autor"></p>
      <p class="meta-linha"><span class="selo"></span></p>
      <p class="meta-linha dur"></p>
      ${prog ? `<p class="progresso-salvo">Continuar: capítulo ${prog.cap + 1} · ${fmtTempo(prog.pos)}</p>` : ""}
      <div class="card-acoes">
        <button type="button" class="btn-abrir">${prog ? "Continuar" : "Ouvir"}</button>
        <button type="button" class="btn-fav" aria-pressed="${favoritos.has(livro.i)}"
          aria-label="${favoritos.has(livro.i) ? "Remover dos favoritos" : "Adicionar aos favoritos"}: ${livro.t.replace(/"/g, "&quot;")}">♥</button>
      </div>
    </div>`;
  card.querySelector("h3").textContent = livro.t;
  card.querySelector(".autor").textContent = livro.a || "Autor não informado";
  card.querySelector(".selo").textContent = idiomaPT(livro.l);
  card.querySelector(".dur").textContent =
    [duracaoTexto(livro), livro.n ? `${livro.n} ${livro.n === 1 ? "capítulo" : "capítulos"}` : ""]
      .filter(Boolean).join(" · ");
  const wrap = card.querySelector(".capa-wrap");
  const fallback = () => {
    wrap.innerHTML = `<div class="capa-fallback"><span class="letra"></span><span class="cf-titulo"></span></div>`;
    wrap.querySelector(".letra").textContent = (livro.t || "?").trim().charAt(0).toUpperCase();
    wrap.querySelector(".cf-titulo").textContent = livro.t;
  };
  if (livro.c) {
    const img = document.createElement("img");
    img.src = livro.c; img.alt = `Capa de ${livro.t}`;
    img.loading = "lazy"; img.decoding = "async"; img.referrerPolicy = "no-referrer";
    img.onerror = fallback;
    wrap.appendChild(img);
  } else fallback();
  card.querySelector(".btn-abrir").addEventListener("click", () => abrirDetalhe(livro));
  card.querySelector(".btn-fav").addEventListener("click", (ev) => {
    const btn = ev.currentTarget;
    if (favoritos.has(livro.i)) favoritos.delete(livro.i); else favoritos.add(livro.i);
    salvarFavoritos();
    btn.setAttribute("aria-pressed", String(favoritos.has(livro.i)));
    if (view === "favoritos") aplicarFiltros();
  });
  return card;
}

/* ---------- detalhe via JSONP ---------- */
let jsonpSeq = 0;
function buscarDetalhe(id) {
  return new Promise((resolve, reject) => {
    const cb = "__audiolivros_cb_" + (++jsonpSeq);
    const script = document.createElement("script");
    const timer = setTimeout(() => { limpar(); reject(new Error("tempo esgotado")); }, 25000);
    function limpar() { clearTimeout(timer); delete window[cb]; script.remove(); }
    window[cb] = (dados) => { limpar(); resolve(dados); };
    script.onerror = () => { limpar(); reject(new Error("falha de rede")); };
    script.src = `https://librivox.org/api/feed/audiobooks?id=${encodeURIComponent(id)}&format=jsonp&callback=${cb}&extended=1&coverart=1`;
    document.head.appendChild(script);
  });
}
function textoDaDescricao(html) {
  if (!html) return "";
  const doc = new DOMParser().parseFromString(html.replace(/<br\s*\/?>/gi, "\n"), "text/html");
  return (doc.body.textContent || "").replace(/\n{3,}/g, "\n\n").trim();
}
async function abrirDetalhe(livro) {
  ultimoFoco = document.activeElement;
  detalheAtual = livro;
  secoesAtuais = [];
  const fundo = $("#detalhe-fundo"), conteudo = $("#detalhe-conteudo");
  fundo.hidden = false;
  document.body.style.overflow = "hidden";
  conteudo.innerHTML = `<div class="detalhe-topo">
      ${livro.c ? `<img class="detalhe-capa" alt="" referrerpolicy="no-referrer">` : ""}
      <div><h2 id="detalhe-titulo"></h2><p class="autor"></p>
      <p class="meta-linha"></p></div></div>
    <p class="status">Carregando capítulos…</p>`;
  conteudo.querySelector("h2").textContent = livro.t;
  conteudo.querySelector(".autor").textContent = livro.a || "Autor não informado";
  conteudo.querySelector(".meta-linha").textContent =
    [idiomaPT(livro.l), duracaoTexto(livro), livro.n ? `${livro.n} capítulos` : ""].filter(Boolean).join(" · ");
  const img = conteudo.querySelector(".detalhe-capa");
  if (img) { img.src = livro.c; img.onerror = () => img.remove(); }
  $("#detalhe-fechar").focus();

  try {
    const dados = await buscarDetalhe(livro.i);
    const det = (dados.books || [])[0];
    if (!det) throw new Error("livro não encontrado na API");
    if (detalheAtual !== livro) return; // usuário já abriu outro
    secoesAtuais = (det.sections || [])
      .filter((s) => s.listen_url)
      .sort((a, b) => (Number(a.section_number) || 0) - (Number(b.section_number) || 0));
    renderizarDetalhe(livro, det);
  } catch (e) {
    if (detalheAtual !== livro) return;
    conteudo.querySelector(".status").outerHTML =
      `<div class="aviso">Não foi possível carregar os capítulos agora (conexão ou API fora do ar).
       Tente de novo em instantes. Ficha oficial:
       <a href="https://librivox.org/search?title=${encodeURIComponent(livro.t)}" target="_blank" rel="noopener">buscar no LibriVox</a>.</div>`;
  }
}
function renderizarDetalhe(livro, det) {
  const conteudo = $("#detalhe-conteudo");
  const descricao = textoDaDescricao(det.description);
  const prog = progresso[livro.i];
  const links = [
    det.url_librivox && ["Ficha oficial no LibriVox", det.url_librivox],
    det.url_zip_file && ["Baixar o livro inteiro (ZIP)", det.url_zip_file],
    det.url_rss && ["RSS dos capítulos", det.url_rss],
    det.url_text_source && ["Texto original", det.url_text_source],
  ].filter(Boolean);
  const topo = conteudo.querySelector(".detalhe-topo");
  const resto = document.createElement("div");
  resto.innerHTML = `
    ${descricao ? `<p class="descricao"></p>` : ""}
    <div class="links-oficiais">${links.map(([rotulo, url]) =>
      `<a href="${url.replace(/"/g, "&quot;")}" target="_blank" rel="noopener">${rotulo}</a>`).join("")}</div>
    <p class="meta-linha">Fonte: LibriVox · leitura de voluntários · áudio hospedado no Archive.org.</p>
    ${secoesAtuais.length
      ? `<h3>Capítulos (${secoesAtuais.length})</h3><ol class="capitulos"></ol>`
      : `<div class="aviso">Este livro não tem capítulos de áudio disponíveis na API do LibriVox no momento.
         Use os links oficiais acima para conferir a ficha completa.</div>`}`;
  if (descricao) resto.querySelector(".descricao").textContent = descricao;
  conteudo.replaceChildren(topo, resto);
  const lista = resto.querySelector(".capitulos");
  if (lista) {
    secoesAtuais.forEach((sec, idx) => {
      const li = document.createElement("li");
      const narradores = (sec.readers || []).map((r) => r.display_name).filter(Boolean).join(", ");
      const atual = tocando && tocando.livro.i === livro.i && tocando.indice === idx;
      li.innerHTML = `<button type="button" class="capitulo${atual ? " atual" : ""}"
          aria-label="Ouvir capítulo ${idx + 1}: ${(sec.title || "").replace(/"/g, "&quot;")}">
        <span class="num">${idx + 1}</span>
        <span class="cap-textos"><span class="cap-titulo"></span>
        <span class="cap-meta"></span></span>
        <span class="tocar" aria-hidden="true">${atual && !audio.paused ? "⏸" : "▶"}</span></button>`;
      li.querySelector(".cap-titulo").textContent = sec.title || `Capítulo ${idx + 1}`;
      li.querySelector(".cap-meta").textContent =
        [sec.playtime || "", narradores ? "Narrador: " + narradores : "",
         prog && prog.cap === idx ? `parou em ${fmtTempo(prog.pos)}` : ""].filter(Boolean).join(" · ");
      li.querySelector("button").addEventListener("click", () =>
        tocarCapitulo(livro, secoesAtuais, idx,
          prog && prog.cap === idx ? prog.pos : 0));
      lista.appendChild(li);
    });
  }
}
function fecharDetalhe() {
  $("#detalhe-fundo").hidden = true;
  document.body.style.overflow = "";
  detalheAtual = null;
  if (ultimoFoco && ultimoFoco.focus) ultimoFoco.focus();
}

/* ---------- player ---------- */
function tocarCapitulo(livro, secoes, indice, posicaoInicial = 0) {
  const sec = secoes[indice];
  if (!sec || !sec.listen_url) return;
  const meuToque = ++toqueSeq;
  tocando = { livro, secoes, indice };
  $("#player").hidden = false;
  $("#player-livro").textContent = livro.t;
  $("#player-capitulo").textContent =
    `Capítulo ${indice + 1} de ${secoes.length} · ${sec.title || ""}`;
  const capa = $("#player-capa");
  if (livro.c) { capa.src = livro.c; capa.hidden = false; capa.onerror = () => { capa.hidden = true; }; }
  else capa.hidden = true;
  $("#player-aviso").textContent = "Carregando o áudio… (o Archive.org pode demorar alguns segundos)";
  audio.src = sec.listen_url;
  audio.playbackRate = Number($("#velocidade").value) || 1;
  const aoCarregar = () => {
    if (meuToque !== toqueSeq) { audio.removeEventListener("loadedmetadata", aoCarregar); return; }
    if (posicaoInicial > 5 && isFinite(audio.duration) && posicaoInicial < audio.duration - 5) {
      audio.currentTime = posicaoInicial;
    }
    audio.removeEventListener("loadedmetadata", aoCarregar);
  };
  audio.addEventListener("loadedmetadata", aoCarregar);
  audio.play().catch(() => {
    $("#player-aviso").textContent = "Toque no botão de play para começar a ouvir.";
  });
  registrarProgresso(true);
  if (detalheAtual && detalheAtual.i === livro.i && secoesAtuais.length) {
    // atualiza o destaque do capítulo atual sem recarregar a API
    document.querySelectorAll(".capitulo").forEach((el, i) =>
      el.classList.toggle("atual", i === indice));
  }
}
function registrarProgresso(forcar = false) {
  if (!tocando) return;
  const agora = Date.now();
  if (!forcar && agora - ultimoSalvo < 5000) return;
  ultimoSalvo = agora;
  progresso[tocando.livro.i] = {
    cap: tocando.indice,
    pos: Math.floor(audio.currentTime || 0),
    tituloCap: tocando.secoes[tocando.indice]?.title || "",
    atualizado: agora,
  };
  salvarProgresso();
}
audio.addEventListener("play", () => { $("#btn-play").textContent = "⏸"; $("#player-aviso").textContent = ""; });
audio.addEventListener("pause", () => { $("#btn-play").textContent = "▶"; registrarProgresso(true); });
audio.addEventListener("timeupdate", () => {
  if (isFinite(audio.duration) && audio.duration > 0) {
    $("#progresso").value = String(Math.round((audio.currentTime / audio.duration) * 1000));
  }
  $("#tempo-atual").textContent = fmtTempo(audio.currentTime);
  $("#progresso").setAttribute("aria-valuetext", `${fmtTempo(audio.currentTime)} de ${fmtTempo(audio.duration)}`);
  registrarProgresso();
});
audio.addEventListener("loadedmetadata", () => {
  $("#tempo-total").textContent = fmtTempo(audio.duration);
});
audio.addEventListener("ended", () => {
  if (tocando && tocando.indice + 1 < tocando.secoes.length) {
    tocarCapitulo(tocando.livro, tocando.secoes, tocando.indice + 1, 0);
  } else {
    $("#player-aviso").textContent = "Fim do audiolivro. 🎧";
    if (tocando) { delete progresso[tocando.livro.i]; salvarProgresso(); }
  }
});
audio.addEventListener("error", () => {
  if (audio.src) $("#player-aviso").textContent =
    "Este capítulo não carregou. Confira a conexão ou tente o próximo capítulo.";
});
$("#btn-play").addEventListener("click", () => {
  if (!tocando) return;
  if (audio.paused) audio.play().catch(() => {}); else audio.pause();
});
$("#btn-anterior").addEventListener("click", () => {
  if (tocando && tocando.indice > 0) tocarCapitulo(tocando.livro, tocando.secoes, tocando.indice - 1, 0);
  else if (tocando) audio.currentTime = 0;
});
$("#btn-proximo").addEventListener("click", () => {
  if (tocando && tocando.indice + 1 < tocando.secoes.length)
    tocarCapitulo(tocando.livro, tocando.secoes, tocando.indice + 1, 0);
});
$("#progresso").addEventListener("input", (ev) => {
  if (isFinite(audio.duration) && audio.duration > 0)
    audio.currentTime = (Number(ev.target.value) / 1000) * audio.duration;
});
$("#velocidade").addEventListener("change", (ev) => {
  audio.playbackRate = Number(ev.target.value) || 1;
  try { localStorage.setItem("audiolivros:velocidade", ev.target.value); } catch {}
});
try {
  const velSalva = localStorage.getItem("audiolivros:velocidade");
  if (velSalva && [...$("#velocidade").options].some((o) => o.value === velSalva))
    $("#velocidade").value = velSalva;
} catch {}
$("#sono").addEventListener("change", (ev) => {
  clearTimeout(sonoTimer);
  const min = Number(ev.target.value);
  if (min > 0) {
    $("#player-aviso").textContent = `O áudio pausa em ${min} minutos. Boa noite! 🌙`;
    sonoTimer = setTimeout(() => {
      audio.pause();
      $("#player-aviso").textContent = "Temporizador de sono: áudio pausado. Seu progresso está salvo.";
      ev.target.value = "0";
    }, min * 60 * 1000);
  }
});
window.addEventListener("beforeunload", () => registrarProgresso(true));
window.addEventListener("pagehide", () => registrarProgresso(true));
document.addEventListener("visibilitychange", () => { if (document.hidden) registrarProgresso(true); });

/* ---------- controles da lista ---------- */
document.querySelectorAll(".chip").forEach((chip) => {
  chip.addEventListener("click", () => {
    view = chip.dataset.view;
    document.querySelectorAll(".chip").forEach((c) =>
      c.setAttribute("aria-pressed", String(c === chip)));
    if (view === "portugues") $("#idioma").value = "";
    $("#horror-autores").hidden = view !== "horror";
    aplicarFiltros();
  });
});
let buscaTimer = null;
$("#busca").addEventListener("input", () => {
  clearTimeout(buscaTimer);
  buscaTimer = setTimeout(aplicarFiltros, 180);
});
$("#idioma").addEventListener("change", () => {
  if ($("#idioma").value && view === "portugues") {
    view = "todos";
    document.querySelectorAll(".chip").forEach((c) =>
      c.setAttribute("aria-pressed", String(c.dataset.view === "todos")));
    $("#horror-autores").hidden = true;
  }
  aplicarFiltros();
});
$("#ordenar").addEventListener("change", aplicarFiltros);
$("#mostrar-mais").addEventListener("click", renderizarMais);
$("#detalhe-fechar").addEventListener("click", fecharDetalhe);
$("#detalhe-fundo").addEventListener("click", (ev) => {
  if (ev.target === ev.currentTarget) fecharDetalhe();
});
document.addEventListener("keydown", (ev) => {
  if (ev.key === "Escape" && !$("#detalhe-fundo").hidden) fecharDetalhe();
});

/* ---------- PWA ---------- */
if ("serviceWorker" in navigator) {
  window.addEventListener("load", () =>
    navigator.serviceWorker.register("sw.js").catch(() => {}));
}
carregarCatalogo();
