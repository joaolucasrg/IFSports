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

// Coloque true para trabalhar na tela sem backend/banco (usa ESPORTES_MOCK).
const USAR_MOCK = false;

const URL_ESPORTES = "/api/aluno/esportes";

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
const ESPORTES_MOCK = [
    {
        id: 1, slug: "futsal", nome: "Futsal",
        grupos: [
            { nome: "Masculino", dias: [4, 5] },
            { nome: "Feminino",  dias: [1, 3] }
        ]
    },
    {
        id: 4, slug: "basquete", nome: "Basquete",
        grupos: [
            { nome: "Manhã", dias: [5] },
            { nome: "Tarde", dias: [3, 4] }
        ]
    },
    {
        id: 3, slug: "handebol", nome: "Handebol",
        grupos: [
            { nome: "Noite", dias: [3, 4, 5] }
        ]
    },
    { id: 5, slug: "volei", nome: "Vôlei", grupos: [] },
    { id: 8, slug: "tenis-de-mesa", nome: "Tênis de mesa", grupos: [] }
];

// Devolve a lista de esportes, ou null se a sessão caiu (e já redirecionou).
async function buscarEsportes() {

    if (USAR_MOCK) {
        await new Promise(resolver => setTimeout(resolver, 700));
        return ESPORTES_MOCK;
    }

    const resposta = await fetch(URL_ESPORTES, {
        credentials: "include",
        cache: "no-store"
    });

    if (resposta.status === 401 || resposta.status === 403) {
        window.location.href = "index.html";
        return null;
    }

    if (!resposta.ok) {
        throw new Error("Resposta " + resposta.status);
    }

    return resposta.json();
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

    const link = criar("a", "btn-primary", "Ver modalidades");
    link.href = "aluno.html#modalidades";

    mostrar(criarEstadoCheio(
        "🏅",
        "Nenhum esporte por aqui ainda",
        "As modalidades vinculadas à sua conta aparecem aqui, junto com os dias de treino de cada uma.",
        link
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
async function carregarEsportes() {

    mostrarCarregando();

    try {

        const esportes = await buscarEsportes();

        if (esportes === null) return;   // sessão expirada: já redirecionou

        if (!Array.isArray(esportes)) {
            throw new Error("Resposta fora do formato esperado.");
        }

        if (esportes.length === 0) {
            mostrarVazio();
        } else {
            mostrarEsportes(esportes);
        }

    } catch (erro) {

        console.error("Erro ao carregar esportes:", erro);
        mostrarErro();

    } finally {

        conteudo.removeAttribute("aria-busy");
    }
}

carregarEsportes();
