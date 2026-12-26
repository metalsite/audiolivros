"use strict";
/* Audiolivros v9 — layout app-first refeito do zero (Início com prateleiras,
   Buscar, Horror, Autores, Favoritos+Continuar; sidebar no desktop).
   Dados/funções preservados da v5, incl. chaves de localStorage.
   Catálogo completo do LibriVox (índice local em data/*.json).
   Carregamento em etapas: meta + horror + essencial (português + horror)
   renderizam de imediato; os 12 chunks completos chegam em segundo plano
   e são mesclados sem duplicar por id. Se essencial.json falhar, cai para
   o carregamento completo antes de renderizar (comportamento anterior).
   Detalhe/capítulos sob demanda via JSONP (a API não envia cabeçalho CORS;
   format=jsonp&callback= foi testado e funciona). Áudio: listen_url oficial. */
const $ = (s) => document.querySelector(s);
const PAGE = 60;
const LS_FAV = "audiolivros:favoritos";
const LS_PROG = "audiolivros:progresso";
const VIEWS = ["inicio", "buscar", "portugues", "todos", "horror", "autores", "autor", "continuar", "favoritos"];

let catalogo = [];          // livros já carregados (essencial, depois tudo)
let idsCarregados = new Set();
let meta = null;
let extraMeta = null; // títulos PT de fontes livres fora do LibriVox (data/portugues-extra.json)
let view = "inicio";        // inicio | buscar | portugues | todos | horror | autores | autor | continuar | favoritos
let horrorIds = new Set();  // ids da prateleira Horror e terror cósmico
let horrorMeta = null;
let horrorEstado = "carregando"; // carregando | ok | erro
let estadoCompleto = "carregando"; // carregando | completo | parcial
let resultados = [];
let exibidos = 0;
let detalheAtual = null;    // livro (índice) aberto no modal
let secoesAtuais = [];      // capítulos do livro aberto
let tocando = null;         // {livro, secoes, indice}
let sonoTimer = null;
let ultimoSalvo = 0;
let toqueSeq = 0;
let ultimoFoco = null;
let promptInstalar = null;
/* Seção Autores (data/autores.json, carregamento preguiçoso) e página do autor */
let autoresDados = null;        // {lista:[...normalizados], meta:{...}} ou null
let autoresEstado = "nao-carregado"; // nao-carregado | carregando | ok | erro
let autoresPromise = null;
let autoresFiltro = "todos";    // todos | pt | horror | mais (top 100)
let autoresLetra = "";          // "" = todas; "A".."Z"; "#" = fora de A–Z
let autoresOrdem = "livros";    // livros | nome
let autoresResultados = [];
let autoresExibidos = 0;
let autoresScroll = 0;
let autorAtual = null;          // {nome, origem: autores|horror|hash}
let hashEmpurrado = false;      // true se fomos nós que pusemos #autor= no histórico
/* A caixa de busca é uma só, com um texto guardado por contexto. */
let buscaGeral = "", buscaAutores = "", buscaAutor = "";

const audio = $("#audio");
const norm = (s) => (s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const fmtNum = (n) => Number(n || 0).toLocaleString("pt-BR");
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
const chaveId = (id) => /^\d+$/.test(id) ? Number(id) : id;
const ordemRecente = (l) => l.r ?? l.i;
const idiomaPT = (l) => l === "Portuguese" ? "Português" : (l || "Idioma não informado");

/* ---------- favoritos / progresso (localStorage) ---------- */
function lerJSON(chave, padrao) {
  try { return JSON.parse(localStorage.getItem(chave)) ?? padrao; } catch { return padrao; }
}
let favoritos = new Set(lerJSON(LS_FAV, []));
let progresso = lerJSON(LS_PROG, {}); // {id: {cap, pos, tituloCap, atualizado}}
function salvarFavoritos() { try { localStorage.setItem(LS_FAV, JSON.stringify([...favoritos])); } catch {} }
function salvarProgresso() { try { localStorage.setItem(LS_PROG, JSON.stringify(progresso)); } catch {} }

/* ---------- carregamento do catálogo (em etapas) ---------- */
function listaDeLivros(dados) {
  if (Array.isArray(dados)) return dados;
  if (dados && Array.isArray(dados.livros)) return dados.livros;
  if (dados && Array.isArray(dados.items)) return dados.items;
  if (dados && Array.isArray(dados.catalogo)) return dados.catalogo;
  if (dados && Array.isArray(dados.books)) return dados.books;
  return null;
}
function mesclarLivros(livros) {
  let novos = 0;
  for (const l of livros || []) {
    if (!l || l.i == null || idsCarregados.has(l.i)) continue;
    l._busca = norm(l.t + " " + l.a + " " + ((l.x && (l.x.narrador + " " + l.x.fonte)) || ""));
    l._autores = String(l.a || "").split(";").map((x) => x.trim()).filter(Boolean);
    idsCarregados.add(l.i);
    catalogo.push(l);
    novos++;
  }
  return novos;
}
async function buscarJSON(url) {
  const resp = await fetch(url);
  if (!resp.ok) throw new Error(url + " → HTTP " + resp.status);
  return resp.json();
}
async function carregarHorror() {
  horrorEstado = "carregando";
  try {
    horrorMeta = await buscarJSON("data/horror.json?v=9");
    horrorIds = new Set(horrorMeta.ids || []);
    horrorEstado = horrorIds.size ? "ok" : "erro";
  } catch {
    horrorIds = new Set();
    horrorEstado = "erro";
  }
  return horrorEstado === "ok";
}
function atualizarContagens() {
  // Contagens reais vêm do meta/horror, mesmo antes de o catálogo completo chegar.
  const extraTotal = (extraMeta && extraMeta.total) || 0;
  const total = ((meta && meta.total) || catalogo.length) + (meta ? extraTotal : 0);
  const pt = ((meta && meta.idiomas && meta.idiomas.Portuguese) ??
    catalogo.filter((l) => l.l === "Portuguese").length) + (meta ? extraTotal : 0);
  const horrorTotal = (horrorMeta && horrorMeta.total) || horrorIds.size;
  const resumo = $("#resumo-catalogo");
  if (resumo) resumo.textContent =
    `${fmtNum(total)} audiolivros gratuitos · ${fmtNum(pt)} em português`;
  const porId = (id, valor) => { const el = document.getElementById(id); if (el) el.textContent = valor; };
  porId("conta-pt", `(${fmtNum(pt)})`);
  porId("conta-todos", `(${fmtNum(total)})`);
  porId("conta-horror", horrorTotal ? `(${fmtNum(horrorTotal)})` : "");
  porId("stat-total", fmtNum(total));
  porId("stat-pt", fmtNum(pt));
  if (horrorTotal) porId("stat-horror", fmtNum(horrorTotal));
  if (autoresDados) porId("stat-autores", fmtNum(autoresDados.meta.individuais));
  if (meta) {
    const dataColeta = (meta.coletado_em || "").slice(0, 10).split("-").reverse().join("/");
    $("#rodape-meta").textContent =
      `Catálogo LibriVox coletado em ${dataColeta}: ${fmtNum(meta.total)} livros em ${Object.keys(meta.idiomas || {}).length} idiomas` +
      (extraTotal ? `, mais ${fmtNum(extraTotal)} títulos em português (fontes livres em português — ver a ficha de cada livro).` : ".");
  }
}
function mostrarIndicadorCompleto(texto) {
  const el = $("#carregando-completo");
  if (el) {
    if (texto) { el.textContent = texto; el.hidden = false; }
    else { el.textContent = ""; el.hidden = true; }
  }
  const ini = $("#inicio-carregando");
  if (ini) ini.textContent = texto || (catalogo.length
    ? "Catálogo completo carregado. Boa escuta! 🎧" : "");
}
async function carregarCatalogo() {
  const status = $("#status");
  try {
    const [metaRes, horrorOk, essencialRes, extraRes] = await Promise.allSettled([
      buscarJSON("data/meta.json?v=9"),
      carregarHorror(),
      buscarJSON("data/essencial.json?v=9"),
      buscarJSON("data/portugues-extra.json?v=9"),
    ]);
    const extra = extraRes.status === "fulfilled" ? extraRes.value : null;
    if (extra) extraMeta = extra.meta || null;
    if (metaRes.status !== "fulfilled") throw metaRes.reason;
    meta = metaRes.value;
    const chunks = meta.chunks || [];
    const essencial = essencialRes.status === "fulfilled"
      ? listaDeLivros(essencialRes.value) : null;

    montarAutoresHorror();
    atualizarContagens();

    if (essencial && essencial.length) {
      // Etapa 1: português + horror na tela de imediato, contagens reais.
      mesclarLivros(essencial);
      if (extra) mesclarLivros(listaDeLivros(extra) || []);
      montarAutoresHorror(); // contagens dos atalhos já com os extras PT
      montarIdiomas();
      aplicarFiltros();
      // Etapa 2: catálogo completo em segundo plano, sem duplicar por id.
      carregarCompletoEmSegundoPlano(chunks);
    } else {
      // Sem essencial.json: carregamento completo antes de renderizar.
      await carregarCompletoEmSegundoPlano(chunks, true);
      if (extra) mesclarLivros(listaDeLivros(extra) || []);
      montarAutoresHorror();
      montarIdiomas();
      aplicarFiltros();
    }
  } catch (e) {
    status.textContent = "Não foi possível carregar o catálogo. Verifique a conexão e recarregue a página.";
    const ini = $("#inicio-carregando");
    if (ini) ini.textContent = status.textContent;
    mostrarIndicadorCompleto(null);
  }
}
async function carregarCompletoEmSegundoPlano(chunks, aguardarRender = false) {
  let feitos = 0, falhas = 0;
  const totalChunks = chunks.length;
  const atualizar = () => mostrarIndicadorCompleto(
    `Carregando catálogo completo… ${feitos}/${totalChunks} — busca completa em instantes`);
  atualizar();
  await Promise.all(chunks.map(async (nome) => {
    try {
      mesclarLivros(listaDeLivros(await buscarJSON("data/" + nome + "?v=9")) || []);
    } catch { falhas++; }
    feitos++;
    atualizar();
  }));
  if (falhas) {
    estadoCompleto = "parcial";
    mostrarIndicadorCompleto(
      `Não foi possível carregar todo o catálogo (${totalChunks - falhas}/${totalChunks} partes). ` +
      "A busca está limitada aos títulos já carregados — recarregue a página para tentar de novo.");
  } else {
    estadoCompleto = "completo";
    mostrarIndicadorCompleto(null);
  }
  atualizarContagens();
  montarAutoresHorror();
  if (!aguardarRender) {
    montarIdiomas(); // mantém o idioma selecionado
    aplicarFiltros({ manterExibidos: true });
  }
}
function montarIdiomas() {
  const sel = $("#idioma");
  const selecionado = sel.value;
  // Contagens reais do meta (válidas já na etapa essencial); sem meta, conta o carregado.
  let entradas;
  if (meta && meta.idiomas && Object.keys(meta.idiomas).length) {
    entradas = Object.entries(meta.idiomas).map(([l, n]) =>
      [l, n + (l === "Portuguese" ? ((extraMeta && extraMeta.total) || 0) : 0)]).sort((a, b) => b[1] - a[1]);
  } else {
    const contagens = new Map();
    for (const l of catalogo) contagens.set(l.l, (contagens.get(l.l) || 0) + 1);
    entradas = [...contagens.entries()].sort((a, b) => b[1] - a[1]);
  }
  const total = ((meta && meta.total) || catalogo.length) + (meta ? ((extraMeta && extraMeta.total) || 0) : 0);
  sel.innerHTML = `<option value="">Todos (${fmtNum(total)})</option>` +
    entradas.map(([l, n]) =>
      `<option value="${String(l).replace(/"/g, "&quot;")}">${idiomaPT(l)} (${fmtNum(n)})</option>`).join("");
  if ([...sel.options].some((o) => o.value === selecionado)) sel.value = selecionado;
}
function contagemHorrorAutor(nome) {
  // Contagem real no catálogo carregado (inclui o horror em português dos
  // extras, que o mapa `autores` do horror.json não cobre). Só vale com a
  // prateleira de horror inteira carregada; senão, null (usa o mapa).
  if (!horrorIds.size || ![...horrorIds].every((id) => idsCarregados.has(id)))
    return null;
  const exato = ALIAS_AUTOR[nome] || nome;
  return catalogo.filter((l) => horrorIds.has(l.i) &&
    (l._autores || []).includes(exato)).length;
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
    const qtd = contagemHorrorAutor(autor) ?? contagens[autor];
    btn.textContent = qtd ? `${autor} (${fmtNum(qtd)})` : autor;
    btn.addEventListener("click", () => abrirAutor(autor, "horror"));
    nav.appendChild(btn);
  }
  nav.hidden = view !== "horror" || !destaque.length;
}

/* ---------- busca / filtros / ordenação ---------- */
function aplicarFiltros(opcoes = {}) {
  if (view === "inicio") { renderizarInicio(); return; }
  if (view === "autores") { renderizarAutores(opcoes); return; }
  const exibidosAntes = exibidos;
  // Busca só filtra onde a caixa está visível (Favoritos/Continuar não têm caixa).
  const q = ["favoritos", "continuar"].includes(view) ? "" : norm($("#busca").value.trim());
  const termos = q ? q.split(/\s+/) : [];

  // Defesa: prateleira de horror sem ids nunca vira "catálogo inteiro".
  if (view === "horror" && !horrorIds.size) {
    resultados = [];
    exibidos = 0;
    const grade = $("#grade");
    grade.innerHTML = "";
    const aviso = document.createElement("div");
    aviso.className = "aviso vazio";
    const texto = document.createElement("p");
    texto.textContent = horrorEstado === "carregando"
      ? "Carregando a prateleira de horror e terror cósmico…"
      : "Não foi possível carregar a prateleira de horror e terror cósmico agora. Confira a conexão e tente de novo.";
    aviso.appendChild(texto);
    if (horrorEstado !== "carregando") {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "btn-mais";
      btn.textContent = "Tentar de novo";
      btn.addEventListener("click", async () => {
        btn.disabled = true;
        btn.textContent = "Tentando…";
        const ok = await carregarHorror();
        if (ok) {
          // Garante os livros da prateleira mesmo se o essencial tiver falhado.
          const faltando = [...horrorIds].some((id) => !idsCarregados.has(id));
          if (faltando && estadoCompleto !== "completo") {
            try { mesclarLivros(listaDeLivros(await buscarJSON("data/essencial.json?v=9")) || []); } catch {}
          }
          montarAutoresHorror();
          atualizarContagens();
        }
        aplicarFiltros();
      });
      aviso.appendChild(btn);
    }
    grade.appendChild(aviso);
    $("#mostrar-mais").hidden = true;
    $("#status").textContent = horrorEstado === "carregando"
      ? "Carregando a prateleira de horror e terror cósmico…"
      : "Prateleira de horror indisponível no momento.";
    return;
  }

  let lista;
  if (view === "favoritos") lista = catalogo.filter((l) => favoritos.has(l.i));
  else if (view === "continuar") {
    const ids = Object.entries(progresso)
      .sort((a, b) => (b[1].atualizado || 0) - (a[1].atualizado || 0))
      .map(([id]) => chaveId(id));
    const porId = new Map(catalogo.map((l) => [l.i, l]));
    lista = ids.map((id) => porId.get(id)).filter(Boolean);
  } else if (view === "autor" && autorAtual) {
    lista = catalogo.filter((l) => (l._autores || []).includes(autorAtual.nome));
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
    else if (ord === "recentes") lista.sort((a, b) => ordemRecente(b) - ordemRecente(a));
    else if (ord === "curtos") lista.sort((a, b) => (a.s || Infinity) - (b.s || Infinity));
    else if (ord === "longos") lista.sort((a, b) => (b.s || 0) - (a.s || 0));
  }
  resultados = lista;
  exibidos = 0;
  $("#grade").innerHTML = "";
  renderizarMais();
  if (opcoes.manterExibidos) {
    while (exibidos < exibidosAntes && exibidos < resultados.length) renderizarMais();
  }
  const rotulos = { buscar: "no catálogo", portugues: "em português", todos: "em todos os idiomas",
                    horror: "de horror e terror cósmico",
                    favoritos: "nos favoritos", continuar: "para continuar ouvindo" };
  const rotulo = view === "autor" && autorAtual
    ? `de ${nomeExibicaoAutor(autorAtual.nome)}`
    : (rotulos[view] || "no catálogo"); // nunca "undefined"
  const notaParcial = estadoCompleto === "carregando"
    ? " Catálogo completo ainda carregando: a busca cobre os títulos já carregados."
    : estadoCompleto === "parcial"
      ? " Busca limitada aos títulos carregados (parte do catálogo não chegou)."
      : "";
  $("#status").textContent = (resultados.length
    ? `${fmtNum(resultados.length)} ${resultados.length === 1 ? "audiolivro" : "audiolivros"} ${rotulo}` +
      (q ? ` para “${$("#busca").value.trim()}”` : "") + "."
    : (view === "favoritos" ? "Nenhum favorito ainda. Toque no coração de um livro para guardá-lo aqui."
      : view === "continuar" ? "Nada por aqui ainda. Comece um audiolivro e ele aparece nesta lista."
      : view === "autor" && estadoCompleto === "carregando"
        ? "Carregando o catálogo completo para mostrar todos os livros deste autor…"
        : view === "autor"
          ? "Nenhum audiolivro deste autor com esses critérios."
          : "Nenhum audiolivro encontrado com esses critérios.")) + notaParcial;
  if (view === "autor") renderizarCabecalhoAutor();
  if (view === "favoritos") renderizarContinuarFavoritos();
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
  if (livro.x) {
    const seloFonte = document.createElement("span");
    seloFonte.className = "selo selo-fonte";
    seloFonte.textContent = livro.x.fonte;
    card.querySelector(".meta-linha").appendChild(seloFonte);
  }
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
  wrap.setAttribute("role", "button");
  wrap.setAttribute("tabindex", "0");
  wrap.setAttribute("aria-label", `Abrir detalhes de ${livro.t}`);
  wrap.addEventListener("click", () => abrirDetalhe(livro));
  wrap.addEventListener("keydown", (ev) => {
    if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); abrirDetalhe(livro); }
  });
  card.querySelector(".btn-fav").addEventListener("click", (ev) => {
    const btn = ev.currentTarget;
    if (favoritos.has(livro.i)) favoritos.delete(livro.i); else favoritos.add(livro.i);
    salvarFavoritos();
    btn.setAttribute("aria-pressed", String(favoritos.has(livro.i)));
    btn.setAttribute("aria-label",
      `${favoritos.has(livro.i) ? "Remover dos favoritos" : "Adicionar aos favoritos"}: ${livro.t}`);
    if (view === "favoritos" || view === "inicio") aplicarFiltros();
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

  if (livro.x) { // externo: capítulos embutidos, sem rede
    secoesAtuais = (livro.x.capitulos || []).map((c, idx) => ({
      title: c.t || `Capítulo ${idx + 1}`,
      listen_url: c.u,
      playtime: c.s ? fmtTempo(c.s) : "",
      readers: livro.x.narrador ? [{ display_name: livro.x.narrador }] : [],
    }));
    renderizarDetalhe(livro, { description: livro.x.descricao || "" });
    return;
  }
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
    const statusEl = conteudo.querySelector(".status");
    if (statusEl) statusEl.outerHTML =
      `<div class="aviso">Não foi possível carregar os capítulos agora (conexão ou API fora do ar).
       Tente de novo em instantes. Ficha oficial:
       <a href="https://librivox.org/search?title=${encodeURIComponent(livro.t)}" target="_blank" rel="noopener">buscar no LibriVox</a>.</div>`;
  }
}
function renderizarDetalhe(livro, det) {
  const conteudo = $("#detalhe-conteudo");
  const descricao = textoDaDescricao(det.description);
  const prog = progresso[livro.i];
  const links = livro.x ? [
    livro.x.url_fonte && ["Ficha oficial na fonte", livro.x.url_fonte],
  ].filter(Boolean) : [
    det.url_librivox && ["Ficha oficial no LibriVox", det.url_librivox],
    det.url_zip_file && ["Baixar o livro inteiro (ZIP)", det.url_zip_file],
    det.url_rss && ["RSS dos capítulos", det.url_rss],
    det.url_text_source && ["Texto original", det.url_text_source],
  ].filter(Boolean);
  const topo = conteudo.querySelector(".detalhe-topo");
  const resto = document.createElement("div");
  resto.innerHTML = `
    <div class="detalhe-acoes">
      ${secoesAtuais.length ? `<button type="button" class="btn-ouvir-agora">${prog ? `▶ Continuar do capítulo ${prog.cap + 1}` : "▶ Ouvir agora"}</button>` : ""}
      <button type="button" class="btn-fav" aria-pressed="${favoritos.has(livro.i)}"
        aria-label="${favoritos.has(livro.i) ? "Remover dos favoritos" : "Adicionar aos favoritos"}: ${livro.t.replace(/"/g, "&quot;")}">♥</button>
    </div>
    ${descricao ? `<p class="descricao"></p>` : ""}
    <div class="links-oficiais">${links.map(([rotulo, url]) =>
      `<a href="${url.replace(/"/g, "&quot;")}" target="_blank" rel="noopener">${rotulo}</a>`).join("")}</div>
    <p class="meta-linha fonte-linha"></p>
    ${secoesAtuais.length
      ? `<h3>Capítulos (${secoesAtuais.length})</h3><ol class="capitulos"></ol>`
      : `<div class="aviso">Este livro não tem capítulos de áudio disponíveis na API do LibriVox no momento.
         Use os links oficiais acima para conferir a ficha completa.</div>`}`;
  // (aviso acima só aparece sem capítulos; externos sempre têm capítulos embutidos)
  if (descricao) resto.querySelector(".descricao").textContent = descricao;
  resto.querySelector(".fonte-linha").textContent = livro.x
    ? `Fonte: ${livro.x.fonte}${livro.x.narrador ? " · Narrador: " + livro.x.narrador : ""} · ${livro.x.licenca}`
    : "Fonte: LibriVox · leitura de voluntários · áudio hospedado no Archive.org.";
  const btnOuvir = resto.querySelector(".btn-ouvir-agora");
  if (btnOuvir) btnOuvir.addEventListener("click", () => {
    const idx = prog && prog.cap < secoesAtuais.length ? prog.cap : 0;
    tocarCapitulo(livro, secoesAtuais, idx, prog && idx === prog.cap ? prog.pos : 0);
    definirPlayerExpandido(true);
  });
  const btnFavDet = resto.querySelector(".btn-fav");
  if (btnFavDet) btnFavDet.addEventListener("click", () => {
    if (favoritos.has(livro.i)) favoritos.delete(livro.i); else favoritos.add(livro.i);
    salvarFavoritos();
    btnFavDet.setAttribute("aria-pressed", String(favoritos.has(livro.i)));
    if (view === "favoritos" || view === "inicio") aplicarFiltros();
  });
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
function atualizarEspacamentoPlayer() {
  const player = $("#player");
  const altura = player && !player.hidden ? player.offsetHeight : 0;
  document.documentElement.style.setProperty("--player-altura", altura + "px");
}
function definirPlayerExpandido(expandido) {
  const player = $("#player");
  player.classList.toggle("expandido", expandido);
  const btn = $("#player-expandir");
  btn.setAttribute("aria-expanded", String(expandido));
  btn.setAttribute("aria-label", expandido ? "Recolher player" : "Expandir player");
  atualizarEspacamentoPlayer();
}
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
  $("#btn-proximo").disabled = indice + 1 >= secoes.length;
  $("#player-aviso").textContent = "Carregando o áudio… (pode demorar alguns segundos)";
  audio.src = sec.listen_url;
  audio.playbackRate = Number($("#velocidade").value) || 1;
  const aoCarregar = () => {
    if (meuToque !== toqueSeq) { audio.removeEventListener("loadedmetadata", aoCarregar); return; }
    if (posicaoInicial > 5 && isFinite(audio.duration) && posicaoInicial < audio.duration - 5) {
      audio.currentTime = posicaoInicial;
    }
    $("#tempo-total").textContent = fmtTempo(audio.duration);
    atualizarMediaSession();
    audio.removeEventListener("loadedmetadata", aoCarregar);
  };
  audio.addEventListener("loadedmetadata", aoCarregar);
  audio.play().catch(() => {
    $("#player-aviso").textContent = "Toque no botão de play para começar a ouvir.";
  });
  registrarProgresso(true);
  atualizarMediaSession();
  renderizarCapitulosPlayer();
  atualizarEspacamentoPlayer();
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
function capituloAnterior() {
  if (!tocando) return;
  if (tocando.indice > 0) tocarCapitulo(tocando.livro, tocando.secoes, tocando.indice - 1, 0);
  else audio.currentTime = 0;
}
function proximoCapitulo() {
  if (tocando && tocando.indice + 1 < tocando.secoes.length)
    tocarCapitulo(tocando.livro, tocando.secoes, tocando.indice + 1, 0);
}

/* Media Session: controles na tela de bloqueio / notificação (quando suportado) */
function atualizarMediaSession() {
  try {
    if (!("mediaSession" in navigator) || !tocando) return;
    const sec = tocando.secoes[tocando.indice];
    navigator.mediaSession.metadata = new MediaMetadata({
      title: sec && sec.title ? sec.title : tocando.livro.t,
      artist: tocando.livro.a || (tocando.livro.x && tocando.livro.x.fonte) || "LibriVox",
      album: tocando.livro.t,
      artwork: tocando.livro.c
        ? [{ src: tocando.livro.c, sizes: "512x512", type: "image/jpeg" }] : [],
    });
    navigator.mediaSession.playbackState = audio.paused ? "paused" : "playing";
    if (isFinite(audio.duration) && audio.duration > 0 &&
        typeof navigator.mediaSession.setPositionState === "function") {
      navigator.mediaSession.setPositionState({
        duration: audio.duration,
        playbackRate: audio.playbackRate || 1,
        position: Math.min(audio.currentTime || 0, audio.duration),
      });
    }
  } catch {}
}
function registrarMediaSession() {
  try {
    if (!("mediaSession" in navigator)) return;
    const ms = navigator.mediaSession;
    ms.setActionHandler("play", () => { audio.play().catch(() => {}); });
    ms.setActionHandler("pause", () => audio.pause());
    ms.setActionHandler("previoustrack", capituloAnterior);
    ms.setActionHandler("nexttrack", proximoCapitulo);
    ms.setActionHandler("seekto", (detalhes) => {
      if (detalhes && isFinite(detalhes.seekTime)) {
        audio.currentTime = detalhes.seekTime;
        atualizarMediaSession();
      }
    });
    ms.setActionHandler("seekbackward", (detalhes) => {
      audio.currentTime = Math.max(0, (audio.currentTime || 0) - ((detalhes && detalhes.seekOffset) || 10));
    });
    ms.setActionHandler("seekforward", (detalhes) => {
      const destino = (audio.currentTime || 0) + ((detalhes && detalhes.seekOffset) || 10);
      audio.currentTime = isFinite(audio.duration) ? Math.min(destino, audio.duration) : destino;
    });
  } catch {}
}

let ultimaPosicaoMedia = 0;
audio.addEventListener("play", () => {
  $("#btn-play").textContent = "⏸";
  $("#btn-play").setAttribute("aria-label", "Pausar");
  $("#player-aviso").textContent = "";
  atualizarMediaSession();
  atualizarEspacamentoPlayer();
});
audio.addEventListener("pause", () => {
  $("#btn-play").textContent = "▶";
  $("#btn-play").setAttribute("aria-label", "Tocar");
  registrarProgresso(true);
  atualizarMediaSession();
});
audio.addEventListener("timeupdate", () => {
  if (isFinite(audio.duration) && audio.duration > 0) {
    $("#progresso").value = String(Math.round((audio.currentTime / audio.duration) * 1000));
  }
  $("#tempo-atual").textContent = fmtTempo(audio.currentTime);
  $("#progresso").setAttribute("aria-valuetext", `${fmtTempo(audio.currentTime)} de ${fmtTempo(audio.duration)}`);
  registrarProgresso();
  const agora = Date.now();
  if (agora - ultimaPosicaoMedia > 5000) { ultimaPosicaoMedia = agora; atualizarMediaSession(); }
});
audio.addEventListener("loadedmetadata", () => {
  $("#tempo-total").textContent = fmtTempo(audio.duration);
});
audio.addEventListener("seeked", atualizarMediaSession);
audio.addEventListener("ended", () => {
  if (tocando && tocando.indice + 1 < tocando.secoes.length) {
    proximoCapitulo();
  } else {
    $("#player-aviso").textContent = "Fim do audiolivro. 🎧";
    if (tocando) { delete progresso[tocando.livro.i]; salvarProgresso(); }
    atualizarMediaSession();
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
$("#btn-anterior").addEventListener("click", capituloAnterior);
$("#btn-proximo").addEventListener("click", proximoCapitulo);
$("#progresso").addEventListener("input", (ev) => {
  if (isFinite(audio.duration) && audio.duration > 0)
    audio.currentTime = (Number(ev.target.value) / 1000) * audio.duration;
});
$("#velocidade").addEventListener("change", (ev) => {
  audio.playbackRate = Number(ev.target.value) || 1;
  try { localStorage.setItem("audiolivros:velocidade", ev.target.value); } catch {}
  atualizarMediaSession();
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
$("#player-expandir").addEventListener("click", () =>
  definirPlayerExpandido(!$("#player").classList.contains("expandido")));
$("#player-info").addEventListener("click", () => {
  // Tocar no mini-player (capa/título) expande no celular.
  if (window.matchMedia && window.matchMedia("(max-width: 720px)").matches &&
      !$("#player").classList.contains("expandido")) {
    definirPlayerExpandido(true);
  }
});
if (typeof ResizeObserver === "function") {
  new ResizeObserver(atualizarEspacamentoPlayer).observe($("#player"));
}
window.addEventListener("resize", atualizarEspacamentoPlayer);
window.addEventListener("beforeunload", () => registrarProgresso(true));
window.addEventListener("pagehide", () => registrarProgresso(true));
document.addEventListener("visibilitychange", () => { if (document.hidden) registrarProgresso(true); });

/* ---------- seção Autores + página do autor ----------
   data/autores.json é gerado por tools/collect_autores.py e só é buscado
   ao abrir a seção Autores (ou uma página de autor): não pesa a abertura.
   A leitura é defensiva (nomes de campo podem variar levemente).
   Regra de autoria: um livro pertence ao autor se o nome aparece EXATO
   entre os nomes separados por ";" no campo `a` (coautorias contam para
   cada autor; substring nunca conta). Coletivos do catálogo (Various,
   Anonymous, Unknown) aparecem com rótulo honesto em português e selo
   "coletivo", fora da contagem de autores individuais. */
const COLETIVOS = {
  "Various": "Coletâneas",
  "Anonymous": "Anônimos",
  "Unknown": "Autor desconhecido",
};
const ehColetivoNome = (nome) => Object.prototype.hasOwnProperty.call(COLETIVOS, nome);
const nomeExibicaoAutor = (nome) => COLETIVOS[nome] || nome;
const TOP_MAIS_LIVROS = 100; // filtro "Mais livros": os 100 autores com mais livros

function numeroDe(...valores) {
  for (const v of valores) {
    const n = Number(v);
    if (v != null && v !== "" && isFinite(n)) return n;
  }
  return 0;
}
function idiomasNormalizados(bruto) {
  // Aceita {English: 16, ...}, [["English",16],...] ou [{idioma|l|nome, n|total}]
  const saida = [];
  if (!bruto) return saida;
  if (Array.isArray(bruto)) {
    for (const item of bruto) {
      if (Array.isArray(item) && item.length >= 2) saida.push([String(item[0]), numeroDe(item[1])]);
      else if (item && typeof item === "object") {
        const nome = item.idioma || item.l || item.nome || item.name || item.language;
        if (nome) saida.push([String(nome), numeroDe(item.n, item.total, item.quantidade, item.count, item.livros)]);
      } else if (typeof item === "string") saida.push([item, 0]);
    }
  } else if (typeof bruto === "object") {
    for (const [nome, n] of Object.entries(bruto)) saida.push([nome, numeroDe(n)]);
  }
  return saida.filter(([nome]) => nome).sort((a, b) => b[1] - a[1]);
}
function normalizarAutores(dados) {
  const listaBruta = Array.isArray(dados) ? dados
    : (dados && (dados.autores || dados.authors || dados.lista || dados.items)) || [];
  const metaBruta = (dados && (dados.meta || dados.metadados || dados.resumo)) || dados || {};
  const lista = [];
  for (const item of listaBruta) {
    if (!item || typeof item !== "object") continue;
    const nome = String(item.nome || item.name || item.autor || item.a || item.n || "").trim();
    if (!nome) continue;
    const idiomas = idiomasNormalizados(item.idiomas || item.languages || item.idioma || item.l);
    const ptDoMapa = (idiomas.find(([l]) => l === "Portuguese") || [])[1] || 0;
    // tp (contrato real): coletivo | dupla | instituicao | versao = não-pessoa.
    const tipo = String(item.tp || item.tipo || "").trim() ||
      ((item.coletivo === true || item.collective === true || item.eh_coletivo === true ||
        ehColetivoNome(nome)) ? "coletivo" : "");
    const coletivo = tipo === "coletivo";
    lista.push({
      nome,
      exibicao: nomeExibicaoAutor(nome),
      livros: numeroDe(item.livros, item.total, item.q, item.quantidade, item.count, item.livros_total),
      idiomas,
      pt: numeroDe(item.portugues, item.pt, item.p, item.livros_pt, item.em_portugues, ptDoMapa),
      horror: numeroDe(item.horror, item.h, item.livros_horror, item.horror_total),
      capa: item.capa || item.cover || item.c || "",
      coletivo,
      tipo, // "" = pessoa; senão coletivo|dupla|instituicao|versao
      inicial: inicialDoNome(nome),
      busca: norm(nome + " " + nomeExibicaoAutor(nome)),
    });
  }
  const individuais = lista.filter((a) => !a.tipo); // pessoas; não-pessoas fora
  const meta = {
    // Contagens calculadas da própria lista: nunca divergem do que é exibido.
    individuais: individuais.length,
    naoPessoas: lista.length - individuais.length,
    pt: numeroDe(metaBruta.autores_pt, metaBruta.pt) ||
      individuais.filter((a) => a.pt > 0).length,
    horror: numeroDe(metaBruta.autores_horror, metaBruta.horror) ||
      individuais.filter((a) => a.horror > 0).length,
  };
  // "Mais livros": top 100 por nº de livros (coletivos fora do ranking).
  const top = new Set([...individuais]
    .sort((a, b) => b.livros - a.livros || a.nome.localeCompare(b.nome, "pt-BR"))
    .slice(0, TOP_MAIS_LIVROS).map((a) => a.nome));
  for (const a of lista) a.maisLivros = top.has(a.nome);
  return { lista, meta, porNome: new Map(lista.map((a) => [a.nome, a])) };
}
function inicialDoNome(nome) {
  const letra = norm(nome).trim().charAt(0).toUpperCase();
  return /^[A-Z]$/.test(letra) ? letra : "#";
}
function garantirAutores() {
  if (autoresEstado === "ok") return Promise.resolve(true);
  if (autoresPromise) return autoresPromise;
  autoresEstado = "carregando";
  autoresPromise = buscarJSON("data/autores.json?v=9")
    .then((dados) => {
      autoresDados = normalizarAutores(dados);
      autoresEstado = autoresDados.lista.length ? "ok" : "erro";
      autoresPromise = null;
      atualizarContagens();
      if (view === "autores") renderizarAutores({ manterExibidos: true });
      if (view === "autor") renderizarCabecalhoAutor();
      return autoresEstado === "ok";
    })
    .catch(() => {
      autoresEstado = "erro";
      autoresPromise = null;
      if (view === "autores") renderizarAutores();
      if (view === "autor") renderizarCabecalhoAutor();
      return false;
    });
  return autoresPromise;
}
function montarLetrasAutores() {
  const caixa = $("#autores-letras");
  if (!caixa || caixa.children.length) return;
  const opcoes = [["", "Todas"], ..."ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("").map((l) => [l, l]), ["#", "#"]];
  for (const [valor, rotulo] of opcoes) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "letra-btn";
    btn.dataset.letra = valor;
    btn.textContent = rotulo;
    btn.setAttribute("aria-pressed", String(valor === autoresLetra));
    btn.setAttribute("aria-label", valor === "" ? "Todas as letras"
      : valor === "#" ? "Nomes que não começam com letra" : `Autores com a letra ${valor}`);
    btn.addEventListener("click", () => {
      autoresLetra = valor;
      caixa.querySelectorAll(".letra-btn").forEach((b) =>
        b.setAttribute("aria-pressed", String(b.dataset.letra === autoresLetra)));
      renderizarAutores();
    });
    caixa.appendChild(btn);
  }
}
function selosAutor(autor) {
  const selos = [];
  if (autor.pt > 0) selos.push(`<span class="selo selo-pt">Em português (${fmtNum(autor.pt)})</span>`);
  if (autor.horror > 0) selos.push(`<span class="selo selo-horror">Horror (${fmtNum(autor.horror)})</span>`);
  const rotulosTipo = { coletivo: "coletivo", dupla: "dupla",
    instituicao: "instituição", versao: "versão" };
  if (autor.tipo) selos.push(`<span class="selo selo-coletivo">${rotulosTipo[autor.tipo] || autor.tipo}</span>`);
  return selos.join(" ");
}
function idiomasTexto(autor, maximo = 3) {
  return autor.idiomas.slice(0, maximo)
    .map(([l, n]) => n > 0 ? `${idiomaPT(l)} (${fmtNum(n)})` : idiomaPT(l)).join(" · ");
}
function avatarAutor(autor, classe) {
  if (autor && autor.capa) {
    return `<img class="${classe}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" src="${String(autor.capa).replace(/"/g, "&quot;")}">`;
  }
  const letra = (autor ? autor.exibicao : "?").trim().charAt(0).toUpperCase() || "?";
  return `<span class="${classe} autor-inicial" aria-hidden="true">${letra}</span>`;
}
function renderizarAutores(opcoes = {}) {
  montarLetrasAutores();
  const listaEl = $("#lista-autores");
  const resumo = $("#autores-resumo");
  const titulo = $("#autores-titulo");
  const btnMais = $("#autores-mais");
  document.querySelectorAll("[data-autores-filtro]").forEach((btn) =>
    btn.setAttribute("aria-pressed", String(btn.dataset.autoresFiltro === autoresFiltro)));

  if (autoresEstado !== "ok" || !autoresDados) {
    titulo.textContent = "Autores";
    listaEl.innerHTML = "";
    btnMais.hidden = true;
    if (autoresEstado === "erro") {
      resumo.textContent = "Não foi possível carregar a lista de autores agora.";
      $("#status").textContent = "Lista de autores indisponível no momento.";
      const aviso = document.createElement("div");
      aviso.className = "aviso vazio";
      aviso.innerHTML = "<p>Confira a conexão e tente de novo.</p>";
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "btn-mais";
      btn.textContent = "Tentar de novo";
      btn.addEventListener("click", () => { garantirAutores(); renderizarAutores(); });
      aviso.appendChild(btn);
      listaEl.appendChild(aviso);
    } else {
      resumo.textContent = "Carregando a lista de autores…";
      $("#status").textContent = "Carregando a lista de autores…";
    }
    return;
  }

  const { meta } = autoresDados;
  titulo.textContent = `Autores (${fmtNum(meta.individuais)})`;
  resumo.textContent =
    `${fmtNum(meta.individuais)} autores individuais · ${fmtNum(meta.pt)} com livros em português · ` +
    `${fmtNum(meta.horror)} de horror e terror cósmico` +
    (meta.naoPessoas ? ` · ${fmtNum(meta.naoPessoas)} nomes não-pessoa (coletâneas, instituições e versões)` : "") + ".";

  const termos = norm($("#busca").value.trim()).split(/\s+/).filter(Boolean);
  let lista = autoresDados.lista;
  // Filtros rápidos são só de pessoas (contagens batem com o resumo da seção);
  // não-pessoas aparecem em "Todos", na busca e na letra, com selo próprio.
  if (autoresFiltro !== "todos") lista = lista.filter((a) => !a.tipo);
  if (autoresFiltro === "pt") lista = lista.filter((a) => a.pt > 0);
  else if (autoresFiltro === "horror") lista = lista.filter((a) => a.horror > 0);
  else if (autoresFiltro === "mais") lista = lista.filter((a) => a.maisLivros);
  if (autoresLetra) lista = lista.filter((a) => a.inicial === autoresLetra);
  if (termos.length) lista = lista.filter((a) => termos.every((t) => a.busca.includes(t)));
  lista = [...lista].sort(autoresOrdem === "nome" && autoresFiltro !== "mais"
    ? (a, b) => a.nome.localeCompare(b.nome, "pt-BR")
    // Pessoas primeiro; não-pessoas (Coletâneas etc.) não lideram a lista.
    : (a, b) => (!!a.tipo - !!b.tipo) || b.livros - a.livros ||
        a.nome.localeCompare(b.nome, "pt-BR"));
  autoresResultados = lista;

  const exibidosAntes = opcoes.manterExibidos ? autoresExibidos : 0;
  autoresExibidos = 0;
  listaEl.innerHTML = "";
  if (!lista.length) {
    listaEl.innerHTML = `<div class="aviso vazio"><p>Nenhum autor encontrado com esses critérios.</p></div>`;
  }
  renderizarMaisAutores();
  while (autoresExibidos < exibidosAntes && autoresExibidos < autoresResultados.length) {
    renderizarMaisAutores();
  }
  const rotulosFiltro = { todos: "autores", pt: "autores com livros em português",
    horror: "autores de horror e terror cósmico", mais: `autores com mais livros (top ${TOP_MAIS_LIVROS})` };
  $("#status").textContent =
    `${fmtNum(lista.length)} ${lista.length === 1 ? "autor" : "autores"}` +
    (autoresFiltro !== "todos" ? ` — ${rotulosFiltro[autoresFiltro]}` : "") +
    (autoresLetra ? ` · letra ${autoresLetra}` : "") +
    (termos.length ? ` para “${$("#busca").value.trim()}”` : "") + ".";
  btnMais.hidden = autoresExibidos >= autoresResultados.length;
  if (!btnMais.hidden) {
    btnMais.textContent = `Mostrar mais autores (${fmtNum(autoresResultados.length - autoresExibidos)} restantes)`;
  }
}
function renderizarMaisAutores() {
  const listaEl = $("#lista-autores");
  const fatia = autoresResultados.slice(autoresExibidos, autoresExibidos + PAGE);
  const frag = document.createDocumentFragment();
  for (const autor of fatia) frag.appendChild(criarCardAutor(autor));
  listaEl.appendChild(frag);
  autoresExibidos += fatia.length;
  const btn = $("#autores-mais");
  btn.hidden = autoresExibidos >= autoresResultados.length;
  if (!btn.hidden) {
    btn.textContent = `Mostrar mais autores (${fmtNum(autoresResultados.length - autoresExibidos)} restantes)`;
  }
}
function criarCardAutor(autor) {
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "autor-card";
  btn.dataset.autor = autor.nome;
  btn.setAttribute("aria-label",
    `Ver os ${fmtNum(autor.livros)} audiolivros de ${autor.exibicao}`);
  btn.innerHTML = `
    ${avatarAutor(autor, "autor-avatar")}
    <span class="autor-card-textos">
      <span class="autor-card-nome"></span>
      <span class="autor-card-meta"></span>
      <span class="autor-card-selos">${selosAutor(autor)}</span>
    </span>
    <span class="autor-card-seta" aria-hidden="true">›</span>`;
  btn.querySelector(".autor-card-nome").textContent = autor.exibicao;
  btn.querySelector(".autor-card-meta").textContent =
    [`${fmtNum(autor.livros)} ${autor.livros === 1 ? "livro" : "livros"}`,
     idiomasTexto(autor),
     autor.exibicao !== autor.nome ? `no catálogo: “${autor.nome}”` : ""].filter(Boolean).join(" · ");
  const img = btn.querySelector("img.autor-avatar");
  if (img) img.onerror = () => { img.outerHTML = avatarAutor({ ...autor, capa: "" }, "autor-avatar"); };
  btn.addEventListener("click", () => abrirAutor(autor.nome, "autores"));
  return btn;
}

/* ----- página do autor ----- */
function dadosDoAutor(nome) {
  return (autoresDados && autoresDados.porNome.get(nome)) || null;
}
function renderizarCabecalhoAutor() {
  if (!autorAtual) return;
  const caixa = $("#autor-cabecalho");
  const nome = autorAtual.nome;
  const dados = dadosDoAutor(nome);
  const livrosCarregados = catalogo.filter((l) => (l._autores || []).includes(nome));
  const total = dados ? dados.livros : livrosCarregados.length;
  const idiomas = dados ? idiomasTexto(dados, 4) : "";
  const coletivo = dados ? dados.coletivo : ehColetivoNome(nome);
  const tipo = dados ? dados.tipo : (coletivo ? "coletivo" : "");
  const autorParaAvatar = dados || { nome, exibicao: nomeExibicaoAutor(nome), capa: (livrosCarregados.find((l) => l.c) || {}).c || "" };
  caixa.innerHTML = `
    ${avatarAutor(autorParaAvatar, "autor-avatar-grande")}
    <div class="autor-cabecalho-textos">
      <h2 id="autor-nome" tabindex="-1"></h2>
      <p class="autor-cabecalho-meta"></p>
      <p class="autor-card-selos">${dados ? selosAutor(dados) : (coletivo ? '<span class="selo selo-coletivo">coletivo</span>' : "")}</p>
      ${coletivo ? `<p class="meta-linha">Nome coletivo do catálogo (“${nome}”): reúne obras de vários autores, anônimas ou sem autor identificado — não é uma pessoa.</p>`
        : tipo ? `<p class="meta-linha">Nome não-pessoa do catálogo (${{ dupla: "dupla de autores", instituicao: "instituição", versao: "versão/tradução" }[tipo] || tipo}): as obras abaixo estão catalogadas sob esse nome.</p>` : ""}
      ${!dados && autoresEstado === "carregando" ? `<p class="meta-linha">Carregando os dados do autor…</p>` : ""}
      ${estadoCompleto === "carregando" ? `<p class="meta-linha">Catálogo completo ainda carregando: a grade completa assim que ele chegar.</p>` : ""}
    </div>`;
  caixa.querySelector("#autor-nome").textContent = nomeExibicaoAutor(nome);
  caixa.querySelector(".autor-cabecalho-meta").textContent =
    [`${fmtNum(total)} ${total === 1 ? "audiolivro" : "audiolivros"} no catálogo (incl. coautorias)`,
     idiomas].filter(Boolean).join(" · ");
  const img = caixa.querySelector("img.autor-avatar-grande");
  if (img) img.onerror = () => { img.outerHTML = avatarAutor({ ...autorParaAvatar, capa: "" }, "autor-avatar-grande"); };
}
function contextoAtual() {
  return view === "autores" ? "autores" : view === "autor" ? "autor" : "geral";
}
function guardarBuscaAtual() {
  const valor = $("#busca").value;
  const ctx = contextoAtual();
  if (ctx === "autores") buscaAutores = valor;
  else if (ctx === "autor") buscaAutor = valor;
  else buscaGeral = valor;
}
function restaurarBusca(ctx) {
  const input = $("#busca");
  if (ctx === "autores") {
    input.value = buscaAutores;
    input.placeholder = "Buscar autor pelo nome…";
  } else if (ctx === "autor" && autorAtual) {
    input.value = buscaAutor;
    input.placeholder = `Buscar nos livros de ${nomeExibicaoAutor(autorAtual.nome)}…`;
  } else {
    input.value = buscaGeral;
    input.placeholder = "Buscar título ou autor em todo o catálogo…";
  }
}
function atualizarPressed() {
  const mapa = { portugues: "buscar", todos: "buscar", continuar: "favoritos" };
  let ativo = mapa[view] || view;
  if (view === "autor") {
    const origem = autorAtual && autorAtual.origem;
    ativo = origem === "horror" ? "horror" : origem === "inicio" ? "inicio" : "autores";
  }
  document.querySelectorAll(".nav-btn[data-view], .side-btn[data-view]").forEach((btn) =>
    btn.setAttribute("aria-pressed", String(btn.dataset.view === ativo)));
  document.querySelectorAll("#escopo-chips .chip[data-view]").forEach((btn) =>
    btn.setAttribute("aria-pressed", String(btn.dataset.view === view ||
      (view === "buscar" && btn.dataset.view === "todos"))));
}
function atualizarSecoes() {
  $("#inicio").hidden = view !== "inicio";
  $("#secao-autores").hidden = view !== "autores";
  $("#biblioteca").hidden = view === "inicio" || view === "autores";
  $("#autor-pagina").hidden = view !== "autor";
  $("#horror-hero").hidden = view !== "horror";
  $("#bib-topo").hidden = view === "autor" || view === "horror";
  $("#escopo-chips").hidden = !["buscar", "portugues", "todos"].includes(view);
  $("#fav-continuar").hidden = view !== "favoritos";
  $("#busca-wrap").hidden = ["inicio", "favoritos", "continuar"].includes(view);
  const atalhos = $("#horror-autores");
  atalhos.hidden = view !== "horror" || !atalhos.children.length;
  const titulos = {
    buscar: ["Buscar", "Todo o catálogo: título, autor, idioma e duração."],
    portugues: ["Em português", "Os clássicos da língua portuguesa no catálogo."],
    todos: ["Todos os idiomas", "O catálogo completo: LibriVox + fontes livres em português."],
    horror: ["", ""], autor: ["", ""],
    continuar: ["Continuar ouvindo", "Retome exatamente de onde parou."],
    favoritos: ["Favoritos", "Sua biblioteca pessoal neste aparelho."],
  };
  const [titulo, sub] = titulos[view] || ["", ""];
  $("#bib-titulo").textContent = titulo;
  $("#bib-sub").textContent = sub;
  document.body.dataset.view = view;
}
/* Grafias curadas (ex.: atalhos do Horror) -> nome exato no catálogo. */
const ALIAS_AUTOR = { "Sheridan Le Fanu": "Joseph Sheridan Le Fanu", "Machado de Assis": "Joaquim Maria Machado de Assis" };
function abrirAutor(nome, origem = "autores", opcoes = {}) {
  nome = ALIAS_AUTOR[nome] || nome;
  guardarBuscaAtual();
  if (view === "autores") autoresScroll = window.scrollY || 0;
  autorAtual = { nome, origem };
  view = "autor";
  buscaAutor = "";
  restaurarBusca("autor");
  atualizarPressed();
  atualizarSecoes();
  renderizarCabecalhoAutor();
  aplicarFiltros();
  garantirAutores(); // enriquece o cabeçalho; a grade não depende dele
  if (opcoes.push !== false) {
    const hash = "#autor=" + encodeURIComponent(nome);
    if (window.location.hash !== hash) {
      try { history.pushState(null, "", hash); hashEmpurrado = true; } catch {}
    }
  }
  window.scrollTo({ top: 0, behavior: "auto" });
  const titulo = $("#autor-nome");
  if (titulo && opcoes.focar !== false) titulo.focus({ preventScroll: true });
}
function fecharAutor() {
  const origem = autorAtual ? autorAtual.origem : "autores";
  const nome = autorAtual ? autorAtual.nome : "";
  guardarBuscaAtual();
  autorAtual = null;
  hashEmpurrado = false;
  if (origem === "horror" || origem === "inicio") {
    selecionarView(origem, { rolarTopo: true });
    return;
  }
  selecionarView("autores", { manterExibidos: true });
  requestAnimationFrame(() => {
    window.scrollTo({ top: autoresScroll, behavior: "auto" });
    const card = document.querySelector(`.autor-card[data-autor="${CSS.escape(nome)}"]`);
    if (card) card.focus({ preventScroll: true });
  });
}
function voltarAutor() {
  if (hashEmpurrado && /^#autor=/.test(window.location.hash)) {
    history.back(); // o hashchange fecha e restaura a lista/origem
    return;
  }
  try { history.replaceState(null, "", window.location.pathname + window.location.search); } catch {}
  fecharAutor();
}
window.addEventListener("hashchange", () => {
  const m = /^#autor=(.+)$/.exec(window.location.hash);
  if (m) {
    let nome = m[1];
    try { nome = decodeURIComponent(m[1]); } catch {}
    if (!autorAtual || autorAtual.nome !== nome) {
      abrirAutor(nome, autorAtual ? autorAtual.origem : "hash", { push: false });
    }
  } else if (view === "autor") {
    fecharAutor();
  }
});
function autorDoHashInicial() {
  const m = /^#autor=(.+)$/.exec(window.location.hash);
  if (!m) return null;
  try { return decodeURIComponent(m[1]); } catch { return m[1]; }
}

/* ---------- navegação: chips (desktop) e barra inferior (celular) ---------- */
function selecionarView(novaView, opcoes = {}) {
  guardarBuscaAtual();
  if (view === "autor" && novaView !== "autor") {
    // Sair da página do autor pela navegação limpa o #autor= da URL.
    autorAtual = null;
    hashEmpurrado = false;
    if (/^#autor=/.test(window.location.hash)) {
      try { history.replaceState(null, "", window.location.pathname + window.location.search); } catch {}
    }
  }
  view = VIEWS.includes(novaView) ? novaView : "inicio";
  atualizarPressed();
  if (view === "portugues") $("#idioma").value = "";
  atualizarSecoes();
  restaurarBusca(contextoAtual());
  if (view === "autores") {
    garantirAutores(); // preguiçoso: só busca autores.json ao abrir a seção
    renderizarAutores(opcoes);
  } else {
    aplicarFiltros(opcoes);
  }
  if (opcoes.limparBusca) { buscaGeral = ""; if (contextoAtual() === "geral") $("#busca").value = ""; aplicarFiltros(opcoes); }
  if (opcoes.focarBusca) {
    const input = $("#busca");
    if (input) setTimeout(() => input.focus({ preventScroll: true }), 60);
  }
  if (opcoes.rolarTopo) {
    const suave = !(window.matchMedia &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches);
    window.scrollTo({ top: 0, behavior: suave ? "smooth" : "auto" });
  }
}
document.querySelectorAll("[data-view]").forEach((btn) => {
  // Navegação principal abre a seção limpa; chips de escopo mantêm a busca.
  const principal = btn.classList.contains("nav-btn") || btn.classList.contains("side-btn");
  btn.addEventListener("click", () =>
    selecionarView(btn.dataset.view, { rolarTopo: true, limparBusca: principal }));
});
document.querySelectorAll("[data-ir]").forEach((btn) => {
  btn.addEventListener("click", () => {
    const destino = btn.dataset.ir;
    if (destino === "recentes") {
      $("#ordenar").value = "recentes";
      selecionarView("todos", { rolarTopo: true, limparBusca: true });
    } else selecionarView(destino, { rolarTopo: true, limparBusca: true });
  });
});
$("#atalho-busca").addEventListener("click", () =>
  selecionarView("buscar", { rolarTopo: true, focarBusca: true }));
let buscaTimer = null;
$("#busca").addEventListener("input", () => {
  clearTimeout(buscaTimer);
  buscaTimer = setTimeout(aplicarFiltros, 180);
});
$("#idioma").addEventListener("change", () => {
  if ($("#idioma").value && view === "portugues") {
    selecionarView("todos");
    return;
  }
  aplicarFiltros();
});
$("#ordenar").addEventListener("change", aplicarFiltros);
$("#mostrar-mais").addEventListener("click", renderizarMais);
document.querySelectorAll("[data-autores-filtro]").forEach((btn) => {
  btn.addEventListener("click", () => {
    autoresFiltro = btn.dataset.autoresFiltro;
    renderizarAutores();
  });
});
$("#autores-ordem").addEventListener("change", (ev) => {
  autoresOrdem = ev.target.value;
  renderizarAutores();
});
$("#autores-mais").addEventListener("click", renderizarMaisAutores);
$("#autor-voltar").addEventListener("click", voltarAutor);
$("#detalhe-fechar").addEventListener("click", fecharDetalhe);
$("#detalhe-fundo").addEventListener("click", (ev) => {
  if (ev.target === ev.currentTarget) fecharDetalhe();
});
document.addEventListener("keydown", (ev) => {
  const fundo = $("#detalhe-fundo");
  if (ev.key === "Escape") {
    if (!fundo.hidden) fecharDetalhe();
    else if ($("#player").classList.contains("expandido")) definirPlayerExpandido(false);
    return;
  }
  if (ev.key === "Tab" && !fundo.hidden) {
    // Mantém o foco dentro do diálogo enquanto ele está aberto.
    const focaveis = fundo.querySelectorAll(
      'button:not([disabled]), a[href], select, input, [tabindex]:not([tabindex="-1"])');
    if (!focaveis.length) return;
    const primeiro = focaveis[0], ultimo = focaveis[focaveis.length - 1];
    if (ev.shiftKey && document.activeElement === primeiro) {
      ev.preventDefault(); ultimo.focus();
    } else if (!ev.shiftKey && document.activeElement === ultimo) {
      ev.preventDefault(); primeiro.focus();
    }
  }
});

/* ---------- instalar o app (PWA) ---------- */
function jaInstalado() {
  return (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches) ||
    navigator.standalone === true;
}
function atualizarInstalacao() {
  const btn = $("#btn-instalar"), dica = $("#instalar-dica");
  if (jaInstalado()) { btn.hidden = true; dica.hidden = true; return; }
  btn.hidden = !promptInstalar;      // botão só quando o navegador oferece instalar
  dica.hidden = !!promptInstalar;    // senão, instrução discreta no rodapé
}
window.addEventListener("beforeinstallprompt", (ev) => {
  ev.preventDefault();
  promptInstalar = ev;
  atualizarInstalacao();
});
window.addEventListener("appinstalled", () => {
  promptInstalar = null;
  atualizarInstalacao();
});
$("#btn-instalar").addEventListener("click", async () => {
  if (!promptInstalar) return;
  const prompt = promptInstalar;
  promptInstalar = null;
  try {
    prompt.prompt();
    await prompt.userChoice;
  } catch {}
  atualizarInstalacao();
});
atualizarInstalacao();

/* ---------- PWA / service worker ---------- */
if ("serviceWorker" in navigator) {
  // O guard inline do index.html já registra/atualiza o SW e recarrega uma
  // vez se um SW novo assumir (anti-mistura de versões); aqui só reforçamos
  // a checagem de atualização ao carregar, sem cache HTTP do sw.js.
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("sw.js", { updateViaCache: "none" })
      .then((registro) => registro.update().catch(() => {}))
      .catch(() => {});
  });
}
registrarMediaSession();
atualizarPressed();
atualizarSecoes();
if (/AudiolivrosAndroid/.test(navigator.userAgent) || window.AudiolivrosAndroid) {
  document.querySelectorAll(".apk-linha, .apk-dica, .btn-apk-side").forEach((el) => { el.hidden = true; });
}
const autorInicial = autorDoHashInicial();
if (autorInicial) abrirAutor(autorInicial, "hash", { push: false });
carregarCatalogo();

/* ---------- Início: prateleiras (layout v6) ---------- */
function livrosContinuar() {
  const ids = Object.entries(progresso)
    .sort((a, b) => (b[1].atualizado || 0) - (a[1].atualizado || 0))
    .map(([id]) => chaveId(id));
  const porId = new Map(catalogo.map((l) => [l.i, l]));
  return ids.map((id) => porId.get(id)).filter(Boolean);
}
function encherPrateleira(id, livros) {
  const el = document.getElementById(id);
  if (!el) return;
  el.innerHTML = "";
  const frag = document.createDocumentFragment();
  for (const livro of livros) frag.appendChild(criarCard(livro));
  el.appendChild(frag);
}
function renderizarContinuarFavoritos() {
  const livros = livrosContinuar();
  const wrap = $("#fav-continuar");
  if (!wrap) return;
  // A seção só aparece se houver algo para continuar.
  wrap.hidden = view !== "favoritos" || !livros.length;
  if (livros.length) encherPrateleira("fav-continuar-lista", livros.slice(0, 18));
}
function renderizarInicio() {
  if (!catalogo.length) return; // prateleiras chegam com o essencial
  const continuar = livrosContinuar();
  $("#prat-continuar-wrap").hidden = !continuar.length;
  if (continuar.length) encherPrateleira("prat-continuar", continuar.slice(0, 18));
  const pt = catalogo.filter((l) => l.l === "Portuguese")
    .sort((a, b) => ((b.a || "").includes("Machado de Assis") - (a.a || "").includes("Machado de Assis")) ||
      (b.s || 0) - (a.s || 0));
  encherPrateleira("prat-pt", pt.slice(0, 18));
  const ordemHorror = new Map(((horrorMeta && horrorMeta.autores_destaque) || [])
    .map((n, i) => [ALIAS_AUTOR[n] || n, i]));
  const pesoHorror = (l) => Math.min(...(l._autores || []).map((a) =>
    ordemHorror.has(a) ? ordemHorror.get(a) : 99), 99);
  const horror = catalogo.filter((l) => horrorIds.has(l.i))
    .sort((a, b) => pesoHorror(a) - pesoHorror(b) || a.t.localeCompare(b.t, "pt-BR"));
  encherPrateleira("prat-horror", horror.slice(0, 18));
  const recentes = [...catalogo].sort((a, b) => ordemRecente(b) - ordemRecente(a));
  encherPrateleira("prat-recentes", recentes.slice(0, 18));
  renderizarAutoresDestaque();
}
function renderizarAutoresDestaque() {
  const el = $("#prat-autores");
  if (!el || el.children.length) return;
  const contagens = (horrorMeta && horrorMeta.autores) || {};
  const destaque = [
    ["Machado de Assis", null],
    ...((horrorMeta && horrorMeta.autores_destaque) || [])
      .map((n) => [n, contagemHorrorAutor(n) ?? contagens[n]]),
  ];
  for (const [nome, qtd] of destaque) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "autor-destaque";
    const livro = catalogo.find((l) => l.c && (l._autores || []).includes(ALIAS_AUTOR[nome] || nome));
    btn.innerHTML = `${livro
      ? `<img class="autor-avatar" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" src="${String(livro.c).replace(/"/g, "&quot;")}">`
      : `<span class="autor-avatar autor-inicial" aria-hidden="true">${nome.trim().charAt(0).toUpperCase()}</span>`}
      <strong></strong><span></span>`;
    btn.querySelector("strong").textContent = nome;
    btn.querySelector("span:last-child").textContent = qtd
      ? `${fmtNum(qtd)} de horror` : "em português";
    btn.setAttribute("aria-label", `Ver os audiolivros de ${nome}`);
    const img = btn.querySelector("img");
    if (img) img.onerror = () => {
      img.outerHTML = `<span class="autor-avatar autor-inicial" aria-hidden="true">${nome.trim().charAt(0).toUpperCase()}</span>`;
    };
    btn.addEventListener("click", () => abrirAutor(nome, "inicio"));
    el.appendChild(btn);
  }
}
/* Capítulos dentro do player expandido (padrão Audible/Spotify). */
function renderizarCapitulosPlayer() {
  const lista = $("#player-capitulos");
  if (!lista || !tocando) return;
  lista.innerHTML = "";
  tocando.secoes.forEach((sec, idx) => {
    const li = document.createElement("li");
    const narradores = (sec.readers || []).map((r) => r.display_name).filter(Boolean).join(", ");
    li.innerHTML = `<button type="button" class="capitulo${idx === tocando.indice ? " atual" : ""}"
        aria-label="Ouvir capítulo ${idx + 1}: ${(sec.title || "").replace(/"/g, "&quot;")}">
      <span class="num">${idx + 1}</span>
      <span class="cap-textos"><span class="cap-titulo"></span><span class="cap-meta"></span></span>
      <span class="tocar" aria-hidden="true">${idx === tocando.indice && !audio.paused ? "⏸" : "▶"}</span></button>`;
    li.querySelector(".cap-titulo").textContent = sec.title || `Capítulo ${idx + 1}`;
    li.querySelector(".cap-meta").textContent =
      [sec.playtime || "", narradores ? "Narrador: " + narradores : ""].filter(Boolean).join(" · ");
    li.querySelector("button").addEventListener("click", () =>
      tocarCapitulo(tocando.livro, tocando.secoes, idx, 0));
    lista.appendChild(li);
  });
}
