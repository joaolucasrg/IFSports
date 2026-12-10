/* =========================
   MEUS ESPORTES
   ========================= */

// Só aluno logado entra (mesmo padrão de aluno.js e dadosaluno.js).
// A proteção de verdade está na API: /api/aluno/esportes devolve 401 sem sessão.
verificarAcesso("aluno");


/* =========================
   MENU DA BOLINHA
   ========================= */
function togglePerfil() {
    const menu = document.getElementById("perfilMenu");
    const aberto = menu.classList.toggle("aberto");

    document.getElementById("perfilBtn").setAttribute("aria-expanded", String(aberto));
}

function fecharPerfil() {
    document.getElementById("perfilMenu").classList.remove("aberto");
    document.getElementById("perfilBtn").setAttribute("aria-expanded", "false");
}

document.addEventListener("click", function (event) {
    const perfil = document.querySelector(".perfil-container");

    if (perfil && !perfil.contains(event.target)) {
        fecharPerfil();
    }
});

document.addEventListener("keydown", function (event) {
    if (event.key === "Escape") fecharPerfil();
});


/* =========================
   CONFIGURAÇÃO
   ========================= */

// Coloque true para trabalhar na tela sem backend/banco (usa CATALOGO_MOCK).
const USAR_MOCK = false;

const URL_ESPORTES = "/api/aluno/esportes";
const URL_MODALIDADES = "/api/aluno/modalidades";

// Convenção do banco (vw_horarios): 1 = segunda ... 7 = domingo
const DIAS_SEMANA = {
    1: { abrev: "Seg", nome: "Segunda-feira" },
    2: { abrev: "Ter", nome: "Terça-feira" },
    3: { abrev: "Qua", nome: "Quarta-feira" },
    4: { abrev: "Qui", nome: "Quinta-feira" },
    5: { abrev: "Sex", nome: "Sexta-feira" },
    6: { abrev: "Sáb", nome: "Sábado" },
    7: { abrev: "Dom", nome: "Domingo" }
};

// Mesmos emojis de aluno.html / modal.js.
// A chave é o slug sem hífens, então "tenis-de-mesa" e "tenismesa" funcionam.
const ICONES_ESPORTE = {
    futsal:      "⚽",
    futebol:     "⚽",
    handebol:    "🤾",
    basquete:    "🏀",
    volei:       "🏐",
    natacao:     "🏊‍♂️",
    atletismo:   "🏃‍♂️",
    tenisdemesa: "🏓",
    tenismesa:   "🏓"
};

const ICONE_PADRAO = "🏅";

function iconeDoEsporte(slug) {
    const chave = String(slug || "").toLowerCase().replace(/[^a-z]/g, "");

    return ICONES_ESPORTE[chave] || ICONE_PADRAO;
}


/* =========================
   DADOS
   Formato que a API devolve (GET /api/aluno/esportes):
   [{ id, slug, nome, grupos: [{ nome: string|null, dias: [1..7] }] }]
   "grupos" vem vazio quando a modalidade ainda não tem horários.
   ========================= */

// Catálogo de teste: as mesmas 8 modalidades do banco (ids do script SQL)
const CATALOGO_MOCK = [
    {
        id: 1, slug: "futsal", nome: "Futsal",
        grupos: [
            { nome: "Masculino", dias: [4, 5] },
            { nome: "Feminino",  dias: [1, 3] }
        ]
    },
    { id: 2, slug: "futebol", nome: "Futebol Society", grupos: [] },
    {
        id: 3, slug: "handebol", nome: "Handebol",
        grupos: [
            { nome: "Noite", dias: [3, 4, 5] }
        ]
    },
    {
        id: 4, slug: "basquete", nome: "Basquete",
        grupos: [
            { nome: "Manhã", dias: [5] },
            { nome: "Tarde", dias: [3, 4] }
        ]
    },
    { id: 5, slug: "volei", nome: "Vôlei", grupos: [] },
    { id: 6, slug: "natacao", nome: "Natação", grupos: [] },
    { id: 7, slug: "atletismo", nome: "Atletismo", grupos: [] },
    { id: 8, slug: "tenis-de-mesa", nome: "Tênis de mesa", grupos: [] }
];

// Esportes do aluno no modo de teste (muda quando ele salva)
let idsMock = [1, 3, 4, 5, 8];

function porNome(a, b) {
    return a.nome.localeCompare(b.nome, "pt-BR");
}

function esportesDoMock() {
    return CATALOGO_MOCK.filter(m => idsMock.includes(m.id)).sort(porNome);
}

function esperar(ms) {
    return new Promise(resolver => setTimeout(resolver, ms));
}

// Chamada à API: devolve o JSON, ou null se a sessão caiu (e já redirecionou).
// Em erro lança Error; "amigavel" é a mensagem do servidor, pronta para mostrar.
async function chamarApi(url, opcoes) {

    const resposta = await fetch(url, {
        credentials: "include",
        cache: "no-store",
        ...opcoes
    });

    if (resposta.status === 401 || resposta.status === 403) {
        window.location.href = "index.html";
        return null;
    }

    let corpo = null;

    try {
        corpo = await resposta.json();
    } catch (e) {
        // resposta sem corpo JSON
    }

    if (!resposta.ok) {
        const erro = new Error("Resposta " + resposta.status);

        erro.amigavel = corpo && corpo.mensagem ? corpo.mensagem : null;

        throw erro;
    }

    return corpo;
}

// Os esportes do aluno
async function buscarEsportes() {

    if (USAR_MOCK) {
        await esperar(700);
        return esportesDoMock();
    }

    return chamarApi(URL_ESPORTES);
}

// Todas as modalidades do sistema (para escolher no editor)
async function buscarModalidades() {

    if (USAR_MOCK) {
        await esperar(400);
        return CATALOGO_MOCK.map(({ id, slug, nome }) => ({ id, slug, nome })).sort(porNome);
    }

    return chamarApi(URL_MODALIDADES);
}

// Troca os esportes do aluno. Devolve a lista nova, no mesmo formato de buscarEsportes().
async function salvarEsportes(ids) {

    if (USAR_MOCK) {
        await esperar(500);
        idsMock = [...ids];
        return esportesDoMock();
    }

    return chamarApi(URL_ESPORTES, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ modalidades: ids })
    });
}


/* =========================
   RENDERIZAÇÃO
   (textContent em tudo que vem do banco: nada de innerHTML com dados)
   ========================= */
const conteudo = document.getElementById("esportesConteudo");

function criar(tag, classe, texto) {
    const elemento = document.createElement(tag);

    if (classe) elemento.className = classe;
    if (texto !== undefined) elemento.textContent = texto;

    return elemento;
}

function mostrar(...elementos) {
    conteudo.replaceChildren(...elementos);
}

// ---- Loading: cards em esqueleto ----
function mostrarCarregando() {

    conteudo.setAttribute("aria-busy", "true");

    const aviso = criar("p", "sr-only", "Carregando seus esportes...");
    aviso.setAttribute("role", "status");

    const grade = criar("div", "esportes-grid");
    grade.setAttribute("aria-hidden", "true");

    for (let i = 0; i < 3; i++) {

        const card = criar("div", "esporte-card esporte-skeleton");
        const topo = criar("div", "esporte-topo");

        topo.append(
            criar("div", "sk sk-icone"),
            criar("div", "sk sk-linha sk-nome")
        );

        const dias = criar("div", "esporte-dias");

        dias.append(
            criar("div", "sk sk-linha sk-rotulo"),
            criar("div", "sk sk-linha sk-dias")
        );

        card.append(topo, dias);
        grade.appendChild(card);
    }

    mostrar(aviso, grade);
}

// ---- Dias de treino de um esporte ----
function criarListaDeDias(dias) {

    const lista = criar("ul", "dias-lista");

    // remove repetidos e valores fora de 1..7, e põe em ordem de semana
    const diasValidos = [...new Set(dias)]
        .filter(dia => DIAS_SEMANA[dia])
        .sort((a, b) => a - b);

    diasValidos.forEach(dia => {

        const item = criar("li");
        const sigla = criar("abbr", "", DIAS_SEMANA[dia].abrev);

        sigla.title = DIAS_SEMANA[dia].nome;

        item.appendChild(sigla);
        lista.appendChild(item);
    });

    return lista;
}

function criarBlocoDeDias(esporte) {

    const bloco = criar("div", "esporte-dias");

    bloco.appendChild(criar("small", "esporte-dias-titulo", "Dias de treino"));

    const grupos = (esporte.grupos || [])
        .filter(grupo => Array.isArray(grupo.dias) && grupo.dias.length > 0);

    if (grupos.length === 0) {
        bloco.appendChild(
            criar("p", "esporte-sem-dias", "Ainda não há horários cadastrados.")
        );
        return bloco;
    }

    // Só mostra o nome do grupo (Masculino, Tarde...) quando há mais de um,
    // porque o banco não guarda em qual grupo o aluno está.
    const mostrarNomeDoGrupo = grupos.length > 1;

    grupos.forEach(grupo => {

        const linha = criar("div", "esporte-grupo");

        if (mostrarNomeDoGrupo && grupo.nome) {
            linha.appendChild(criar("span", "esporte-grupo-nome", grupo.nome));
        }

        linha.appendChild(criarListaDeDias(grupo.dias));
        bloco.appendChild(linha);
    });

    return bloco;
}

// ---- Card de um esporte ----
function criarCardDoEsporte(esporte) {

    const card = criar("article", "esporte-card");
    const topo = criar("div", "esporte-topo");

    const icone = criar("div", "esporte-icone", iconeDoEsporte(esporte.slug));
    icone.setAttribute("aria-hidden", "true");

    topo.append(icone, criar("h2", "esporte-nome", esporte.nome));

    card.append(topo, criarBlocoDeDias(esporte));

    return card;
}

function mostrarEsportes(esportes) {

    const grade = criar("div", "esportes-grid");

    esportes.forEach(esporte => grade.appendChild(criarCardDoEsporte(esporte)));

    mostrar(grade);
}

// ---- Vazio e erro (mesma moldura, textos diferentes) ----
function criarEstadoCheio(icone, titulo, texto, acao) {

    const estado = criar("div", "esportes-vazio");
    const caixaIcone = criar("div", "esportes-vazio-icone", icone);

    caixaIcone.setAttribute("aria-hidden", "true");

    estado.append(caixaIcone, criar("h2", "", titulo), criar("p", "", texto));

    if (acao) estado.appendChild(acao);

    return estado;
}

function mostrarVazio() {

    const botao = criar("button", "btn-primary", "Escolher esportes");
    botao.type = "button";
    botao.addEventListener("click", abrirEditorEsportes);

    mostrar(criarEstadoCheio(
        "🏅",
        "Nenhum esporte por aqui ainda",
        "Escolha as modalidades que você pratica e os dias de treino de cada uma aparecem aqui.",
        botao
    ));
}

function mostrarErro() {

    const botao = criar("button", "btn-primary", "Tentar novamente");
    botao.type = "button";
    botao.addEventListener("click", carregarEsportes);

    mostrar(criarEstadoCheio(
        "⚠️",
        "Não foi possível carregar seus esportes",
        "Verifique sua conexão e tente de novo.",
        botao
    ));
}


/* =========================
   CARREGAR
   ========================= */

const botaoEditar = document.getElementById("botaoEditarEsportes");

// Estado da tela: os esportes que o aluno tem agora
let esportesDoAluno = [];

function exibirEsportes(esportes) {

    if (esportes.length === 0) {
        mostrarVazio();
    } else {
        mostrarEsportes(esportes);
    }
}

async function carregarEsportes() {

    mostrarCarregando();
    botaoEditar.hidden = true;

    try {

        const esportes = await buscarEsportes();

        if (esportes === null) return;   // sessão expirada: já redirecionou

        if (!Array.isArray(esportes)) {
            throw new Error("Resposta fora do formato esperado.");
        }

        esportesDoAluno = esportes;
        botaoEditar.hidden = false;

        exibirEsportes(esportes);

    } catch (erro) {

        console.error("Erro ao carregar esportes:", erro);
        mostrarErro();

    } finally {

        conteudo.removeAttribute("aria-busy");
    }
}


/* =========================
   EDITAR ESPORTES
   O aluno marca e desmarca as modalidades dele, sempre com pelo menos uma.
   Salva com PUT /api/aluno/esportes e a lista da tela é trocada pela resposta.
   ========================= */

const MSG_MINIMO = "Você deve manter pelo menos um esporte selecionado.";
const MSG_MINIMO_TROCA = MSG_MINIMO + " Para trocar, marque o novo antes de desmarcar este.";
const MSG_ZERO_AO_SALVAR = "Selecione pelo menos um esporte para salvar.";

const SVG_MARCA = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>';

const modalEditar = document.getElementById("modalEditarEsportes");
const formEditar = document.getElementById("formEditarEsportes");
const grupoOpcoes = document.getElementById("grupoOpcoesEsportes");
const listaOpcoes = document.getElementById("listaOpcoesEsportes");
const contadorEsportes = document.getElementById("contadorEsportes");
const avisoRemocao = document.getElementById("avisoRemocaoEsportes");
const erroEditar = document.getElementById("erroEditarEsportes");
const botaoSalvarEsportes = document.getElementById("botaoSalvarEsportes");
const botaoCancelarEsportes = document.getElementById("cancelarEditarEsportes");
const botaoFecharEsportes = document.getElementById("fecharEditarEsportes");
const toastEsportes = document.getElementById("esportesStatus");

let catalogo = null;           // todas as modalidades (busca só na primeira vez)
let botaoOrigem = null;        // quem abriu o editor (para devolver o foco)
let aberturaAtual = 0;         // ignora respostas de uma abertura que já fechou
let salvando = false;
let timerAviso = null;

// "Futsal", "Futsal e Vôlei", "Futsal, Vôlei e Natação"
function juntar(nomes) {

    if (nomes.length <= 1) return nomes.join("");

    return nomes.slice(0, -1).join(", ") + " e " + nomes[nomes.length - 1];
}

function idsSelecionados() {
    return [...listaOpcoes.querySelectorAll('input[type="checkbox"]:checked')]
        .map(input => Number(input.value));
}

function primeiroCheckbox() {
    return listaOpcoes.querySelector('input[type="checkbox"]');
}

function mostrarErroEditor(mensagem) {
    erroEditar.textContent = mensagem;
    erroEditar.hidden = false;
}

function esconderErroEditor() {
    erroEditar.hidden = true;
}

function avisarSucesso(texto) {

    toastEsportes.textContent = texto;

    clearTimeout(timerAviso);
    timerAviso = setTimeout(() => { toastEsportes.textContent = ""; }, 5000);
}

// "3 de 8 selecionados" + aviso do que acontece com o que foi desmarcado
function atualizarResumo() {

    const marcados = idsSelecionados();

    contadorEsportes.textContent =
        marcados.length + " de " + catalogo.length +
        (marcados.length === 1 ? " selecionado" : " selecionados");

    const removidos = esportesDoAluno
        .filter(esporte => !marcados.includes(esporte.id))
        .map(esporte => esporte.nome);

    if (removidos.length === 0) {
        avisoRemocao.hidden = true;
        return;
    }

    avisoRemocao.textContent =
        "Ao remover " + juntar(removidos) + ", suas inscrições nos próximos treinos " +
        (removidos.length === 1 ? "dessa modalidade" : "dessas modalidades") +
        " serão canceladas.";

    avisoRemocao.hidden = false;
}

function criarOpcao(modalidade, marcada) {

    const rotulo = criar("label", "esporte-opcao");

    const input = criar("input", "esporte-opcao-input");
    input.type = "checkbox";
    input.value = String(modalidade.id);
    input.checked = marcada;

    const caixa = criar("span", "esporte-opcao-caixa");

    const icone = criar("span", "esporte-opcao-icone", iconeDoEsporte(modalidade.slug));
    icone.setAttribute("aria-hidden", "true");

    const nome = criar("span", "esporte-opcao-nome", modalidade.nome);

    const marca = criar("span", "esporte-opcao-marca");
    marca.setAttribute("aria-hidden", "true");
    marca.innerHTML = SVG_MARCA;   // texto fixo do código, não vem de fora

    caixa.append(icone, nome, marca);
    rotulo.append(input, caixa);

    return rotulo;
}

function mostrarOpcoesCarregando() {

    const textoCarregando = criar("p", "sr-only", "Carregando modalidades...");
    textoCarregando.setAttribute("role", "status");

    const esqueletos = [];

    for (let i = 0; i < 6; i++) {
        esqueletos.push(criar("div", "sk esporte-opcao-skeleton"));
    }

    listaOpcoes.replaceChildren(textoCarregando, ...esqueletos);
}

function mostrarErroDasOpcoes() {

    const botao = criar("button", "btn-primary", "Tentar novamente");
    botao.type = "button";
    botao.addEventListener("click", prepararOpcoes);

    const caixa = criar("div", "esportes-opcoes-erro");

    caixa.append(
        criar("p", "", "Não foi possível carregar as modalidades. Verifique sua conexão e tente de novo."),
        botao
    );

    listaOpcoes.replaceChildren(caixa);
}

// Busca as modalidades (se ainda não tem) e desenha as opções com as do aluno marcadas
async function prepararOpcoes() {

    const abertura = aberturaAtual;

    esconderErroEditor();
    avisoRemocao.hidden = true;
    contadorEsportes.textContent = "";
    botaoSalvarEsportes.disabled = true;

    try {

        if (catalogo === null) {

            mostrarOpcoesCarregando();

            const lista = await buscarModalidades();

            if (abertura !== aberturaAtual || lista === null) return;

            if (!Array.isArray(lista) || lista.length === 0) {
                throw new Error("Lista de modalidades fora do formato esperado.");
            }

            catalogo = lista;
        }

        const idsDoAluno = esportesDoAluno.map(esporte => esporte.id);

        listaOpcoes.replaceChildren(
            ...catalogo.map(modalidade => criarOpcao(modalidade, idsDoAluno.includes(modalidade.id)))
        );

        atualizarResumo();
        botaoSalvarEsportes.disabled = false;

        // Se o foco ainda está no botão de fechar, leva para a primeira opção
        if (document.activeElement === botaoFecharEsportes) {
            primeiroCheckbox().focus();
        }

    } catch (erro) {

        if (abertura !== aberturaAtual) return;

        console.error("Erro ao carregar modalidades:", erro);
        mostrarErroDasOpcoes();
    }
}

function abrirEditorEsportes() {

    botaoOrigem = document.activeElement;
    aberturaAtual++;

    modalEditar.hidden = false;
    modalEditar.classList.remove("aberto");
    void modalEditar.offsetWidth;   // reinicia a animação
    modalEditar.classList.add("aberto");

    document.body.classList.add("modal-aberto");

    // A página fica "congelada" por trás: sem Tab nem clique nela
    document.querySelector("header").inert = true;
    document.querySelector("main").inert = true;

    botaoFecharEsportes.focus();

    prepararOpcoes();
}

function fecharEditorEsportes() {

    if (modalEditar.hidden || salvando) return;

    aberturaAtual++;

    modalEditar.hidden = true;
    modalEditar.classList.remove("aberto");

    document.body.classList.remove("modal-aberto");

    document.querySelector("header").inert = false;
    document.querySelector("main").inert = false;

    // Quem abriu pode ter saído da tela (ex.: botão do estado vazio)
    const destino = botaoOrigem && document.contains(botaoOrigem) ? botaoOrigem : botaoEditar;

    destino.focus();
}

botaoEditar.addEventListener("click", abrirEditorEsportes);
botaoFecharEsportes.addEventListener("click", fecharEditorEsportes);
botaoCancelarEsportes.addEventListener("click", fecharEditorEsportes);

// Marcar / desmarcar. O último esporte marcado não deixa desmarcar.
listaOpcoes.addEventListener("change", function (event) {

    const input = event.target;

    if (!input.matches('input[type="checkbox"]')) return;

    if (idsSelecionados().length === 0) {
        input.checked = true;
        mostrarErroEditor(MSG_MINIMO_TROCA);
        return;
    }

    esconderErroEditor();
    atualizarResumo();
});

formEditar.addEventListener("submit", async function (event) {

    event.preventDefault();

    if (salvando || catalogo === null) return;

    const ids = idsSelecionados();

    if (ids.length === 0) {
        mostrarErroEditor(MSG_ZERO_AO_SALVAR);
        primeiroCheckbox().focus();
        return;
    }

    const atuais = esportesDoAluno.map(esporte => esporte.id);
    const semMudanca = ids.length === atuais.length && ids.every(id => atuais.includes(id));

    if (semMudanca) {
        fecharEditorEsportes();
        return;
    }

    esconderErroEditor();

    salvando = true;
    grupoOpcoes.disabled = true;
    botaoSalvarEsportes.disabled = true;
    botaoCancelarEsportes.disabled = true;
    botaoFecharEsportes.disabled = true;
    botaoSalvarEsportes.textContent = "Salvando...";

    let salvou = false;

    try {

        const lista = await salvarEsportes(ids);

        if (lista === null) return;   // sessão expirada: já redirecionou

        salvou = true;

        if (Array.isArray(lista)) {
            esportesDoAluno = lista;
            exibirEsportes(lista);       // a tela muda na hora
        } else {
            carregarEsportes();          // resposta estranha: busca de novo no servidor
        }

    } catch (erro) {

        console.error("Erro ao salvar esportes:", erro);

        mostrarErroEditor(erro.amigavel || "Não foi possível salvar. Tente novamente.");

    } finally {

        salvando = false;
        grupoOpcoes.disabled = false;
        botaoSalvarEsportes.disabled = false;
        botaoCancelarEsportes.disabled = false;
        botaoFecharEsportes.disabled = false;
        botaoSalvarEsportes.textContent = "Salvar Alterações";
    }

    if (salvou) {
        fecharEditorEsportes();
        avisarSucesso("Esportes atualizados.");
    }
});

// Fechar clicando fora, mas só se o clique também COMEÇOU fora da caixa
let cliqueComecouNoFundo = false;

modalEditar.addEventListener("mousedown", function (event) {
    cliqueComecouNoFundo = event.target === modalEditar;
});

modalEditar.addEventListener("click", function (event) {
    if (event.target === modalEditar && cliqueComecouNoFundo) {
        fecharEditorEsportes();
    }
});

document.addEventListener("keydown", function (event) {
    if (event.key === "Escape" && !modalEditar.hidden) {
        fecharEditorEsportes();
    }
});


carregarEsportes();
