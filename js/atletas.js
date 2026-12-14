/* =========================
   ATLETAS (PROFESSOR)
   1) o professor escolhe uma modalidade (cards)
   2) vê os atletas inscritos nela (tabela)

   API:
   GET /api/professor/modalidades                  -> [{ id, slug, nome, atletas }]
   GET /api/professor/modalidades/:id/atletas      -> { modalidade, atletas: [{ matricula, nome, cpf, nascimento, email }] }
   ========================= */

// Só professor logado entra (a API também confere a sessão)
verificarAcesso("professor").then(usuario => {

    if (usuario && usuario.nome) {
        document.getElementById("nomeProf").textContent = primeiroNome(usuario.nome);
    }
});


/* =========================
   CONFIGURAÇÃO
   ========================= */

const API_MODALIDADES = "/api/professor/modalidades";

// Mesmos emojis do resto do site. A chave é o slug sem hífens.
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
   FORMATAÇÃO
   (a data é formatada como texto, sem Date, para o fuso horário
   não "voltar um dia")
   ========================= */

// 12345678909 -> 123.456.789-09
function formatarCpf(valor) {

    const digitos = String(valor == null ? "" : valor).replace(/\D/g, "");

    if (digitos.length !== 11) return digitos || "—";

    return digitos.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, "$1.$2.$3-$4");
}

// 2008-05-12 -> 12/05/2008
function formatarData(iso) {

    const partes = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || ""));

    return partes ? partes[3] + "/" + partes[2] + "/" + partes[1] : "—";
}

function contarAtletas(total) {

    if (total === 0) return "Nenhum atleta";

    return total + (total === 1 ? " atleta" : " atletas");
}


/* =========================
   AJUDANTES
   ========================= */

const visaoModalidades = document.getElementById("visaoModalidades");
const visaoAtletas = document.getElementById("visaoAtletas");
const gradeModalidades = document.getElementById("gradeModalidades");
const areaAtletas = document.getElementById("areaAtletas");
const tituloAtletas = document.getElementById("tituloAtletas");
const resumoAtletas = document.getElementById("resumoAtletas");
const iconeAtletas = document.getElementById("iconeAtletas");

function criar(tag, classe, texto) {

    const elemento = document.createElement(tag);

    if (classe) elemento.className = classe;
    if (texto !== undefined) elemento.textContent = texto;

    return elemento;
}

// Chamada à API: devolve o JSON, ou null se a sessão caiu (e já redirecionou)
async function chamarApi(url) {

    const resposta = await fetch(url, {
        credentials: "include",
        cache: "no-store"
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

// Caixa de aviso (vazio ou erro), no mesmo estilo das outras telas
function criarAviso(icone, titulo, texto, botao) {

    const caixa = criar("div", "esportes-vazio");
    const caixaIcone = criar("div", "esportes-vazio-icone", icone);

    caixaIcone.setAttribute("aria-hidden", "true");

    caixa.append(caixaIcone, criar("h2", "", titulo), criar("p", "", texto));

    if (botao) caixa.appendChild(botao);

    return caixa;
}

function criarBotaoTentarDeNovo(aoClicar) {

    const botao = criar("button", "btn-primary", "Tentar novamente");

    botao.type = "button";
    botao.addEventListener("click", aoClicar);

    return botao;
}

function criarCarregando(texto) {

    const aviso = criar("p", "sr-only", texto);

    aviso.setAttribute("role", "status");

    return aviso;
}


/* =========================
   1) MODALIDADES
   ========================= */

let modalidades = [];
let ultimaModalidadeAberta = null;   // para devolver o foco ao voltar

function criarCardDaModalidade(modalidade) {

    const card = criar("button", "modalidade-card");

    card.type = "button";
    card.dataset.id = String(modalidade.id);

    const icone = criar("span", "modalidade-card-icone", iconeDoEsporte(modalidade.slug));

    icone.setAttribute("aria-hidden", "true");

    const texto = criar("span", "modalidade-card-texto");

    texto.append(
        criar("span", "modalidade-card-nome", modalidade.nome),
        criar("span", "modalidade-card-total", contarAtletas(modalidade.atletas))
    );

    const seta = criar("span", "modalidade-card-seta", "›");

    seta.setAttribute("aria-hidden", "true");

    card.append(icone, texto, seta);

    card.addEventListener("click", function () {
        ultimaModalidadeAberta = modalidade.id;
        navegouNaPagina = true;
        location.hash = "modalidade-" + modalidade.id;
    });

    return card;
}

function mostrarGrade() {

    const grade = criar("div", "modalidades-grid");

    modalidades.forEach(modalidade => grade.appendChild(criarCardDaModalidade(modalidade)));

    gradeModalidades.replaceChildren(grade);
}

function mostrarModalidadesCarregando() {

    const grade = criar("div", "modalidades-grid");

    grade.setAttribute("aria-hidden", "true");

    for (let i = 0; i < 6; i++) {
        grade.appendChild(criar("div", "sk modalidade-skeleton"));
    }

    gradeModalidades.replaceChildren(
        criarCarregando("Carregando modalidades..."),
        grade
    );
}

async function carregarModalidades() {

    mostrarModalidadesCarregando();

    try {

        const lista = await chamarApi(API_MODALIDADES);

        if (lista === null) return;   // sessão expirada: já redirecionou

        if (!Array.isArray(lista)) {
            throw new Error("Resposta fora do formato esperado.");
        }

        modalidades = lista;

        if (lista.length === 0) {
            gradeModalidades.replaceChildren(criarAviso(
                "🏅",
                "Nenhuma modalidade cadastrada",
                "Quando houver modalidades no sistema, elas aparecem aqui."
            ));
        } else {
            mostrarGrade();
        }

        aplicarRota();

    } catch (erro) {

        console.error("Erro ao carregar modalidades:", erro);

        gradeModalidades.replaceChildren(criarAviso(
            "⚠️",
            "Não foi possível carregar as modalidades",
            "Verifique sua conexão e tente de novo.",
            criarBotaoTentarDeNovo(carregarModalidades)
        ));
    }
}


/* =========================
   2) ATLETAS DE UMA MODALIDADE
   ========================= */

let carregamentoAtual = 0;   // ignora respostas de uma modalidade que já foi trocada

function criarCelula(texto, classe, rotulo) {

    const celula = criar("td", classe, texto);

    celula.setAttribute("role", "cell");
    celula.dataset.label = rotulo;

    return celula;
}



async function abrirDocumento(matricula, botao) {

    const janela = window.open("about:blank", "_blank");

    if (!janela) {
        alert("Permita pop-ups para abrir o documento.");
        return;
    }

    janela.opener = null;

    botao.disabled = true;
    botao.textContent = "Abrindo...";

    try {

        const resposta = await fetch(
            `/api/professor/atletas/${encodeURIComponent(matricula)}/documento`,
            {
                credentials: "include",
                cache: "no-store"
            }
        );

        if (!resposta.ok) {
            const dados = await resposta.json().catch(() => ({}));

            throw new Error(
                dados.mensagem || "Não foi possível abrir o documento."
            );
        }

        const arquivo = await resposta.blob();

        const url = URL.createObjectURL(arquivo);

        janela.location.href = url;

        setTimeout(() => URL.revokeObjectURL(url), 10 * 60 * 1000);

    } catch (erro) {

        janela.close();
        alert(erro.message);

    } finally {

        botao.disabled = false;
        botao.textContent = "Abrir documento";
    }
}


function criarTabela(modalidade, atletas) {

    const tabela = criar("table", "atletas-tabela");

    tabela.setAttribute("role", "table");

    const legenda = criar(
        "caption",
        "sr-only",
        "Atletas inscritos em " + modalidade.nome
    );

    const cabecalho = criar("thead");
    const linhaCabecalho = criar("tr");

    linhaCabecalho.setAttribute("role", "row");

    [
        "Nome completo",
        "Matrícula",
        "CPF",
        "Data de nascimento",
        "E-mail",
        "Documento"
    ].forEach(titulo => {
        const th = criar("th", "", titulo);
        th.scope = "col";
        th.setAttribute("role", "columnheader");
        linhaCabecalho.appendChild(th);
    });

    cabecalho.appendChild(linhaCabecalho);

    const corpo = criar("tbody");

    atletas.forEach(atleta => {

        const linha = criar("tr");
        linha.setAttribute("role", "row");

        const celulaDocumento = criar("td", "atleta-documento");

        celulaDocumento.dataset.label = "Documento";

        if (Number(atleta.tem_documento) === 1) {

            const botao = criar(
                "button",
                "btn-primary",
                "Abrir documento"
            );

            botao.type = "button";

            botao.addEventListener("click", () => {
                abrirDocumento(atleta.matricula, botao);
            });

            celulaDocumento.appendChild(botao);

        } else {
            celulaDocumento.textContent = "Não enviado";
        }

        linha.append(
            criarCelula(atleta.nome, "atleta-nome", "Nome completo"),
            criarCelula(atleta.matricula, "atleta-numero", "Matrícula"),
            criarCelula(formatarCpf(atleta.cpf), "atleta-numero", "CPF"),
            criarCelula(formatarData(atleta.nascimento), "atleta-numero", "Data de nascimento"),
            criarCelula(atleta.email || "—", "atleta-email", "E-mail"),
            celulaDocumento
        );

        corpo.appendChild(linha);
    });

    tabela.append(legenda, cabecalho, corpo);

    const caixa = criar("div", "atletas-tabela-caixa");

    caixa.appendChild(tabela);

    return caixa;
}


function mostrarAtletasCarregando() {

    const esqueletos = criar("div", "atletas-tabela-caixa");

    esqueletos.setAttribute("aria-hidden", "true");

    for (let i = 0; i < 4; i++) {
        esqueletos.appendChild(criar("div", "sk atleta-skeleton"));
    }

    areaAtletas.replaceChildren(
        criarCarregando("Carregando atletas..."),
        esqueletos
    );
}

function definirCabecalhoDaModalidade(modalidade, total) {

    tituloAtletas.textContent = modalidade.nome;
    iconeAtletas.textContent = iconeDoEsporte(modalidade.slug);

    if (total === null) {
        resumoAtletas.textContent = "";
    } else if (total === 0) {
        resumoAtletas.textContent = "Nenhum atleta inscrito";
    } else {
        resumoAtletas.textContent = total + (total === 1 ? " atleta inscrito" : " atletas inscritos");
    }
}

async function abrirAtletas(id) {

    const carregamento = ++carregamentoAtual;
    const conhecida = modalidades.find(modalidade => modalidade.id === id);

    visaoModalidades.hidden = true;
    visaoAtletas.hidden = false;

    // Se a página abriu direto no link, ainda não sabemos o nome: o servidor devolve
    definirCabecalhoDaModalidade(conhecida || { nome: "Carregando...", slug: "" }, null);
    mostrarAtletasCarregando();

    tituloAtletas.focus();

    try {

        const dados = await chamarApi(API_MODALIDADES + "/" + id + "/atletas");

        if (carregamento !== carregamentoAtual || dados === null) return;

        if (!dados || !dados.modalidade || !Array.isArray(dados.atletas)) {
            throw new Error("Resposta fora do formato esperado.");
        }

        definirCabecalhoDaModalidade(dados.modalidade, dados.atletas.length);

        if (dados.atletas.length === 0) {
            areaAtletas.replaceChildren(criarAviso(
                dados.modalidade.slug ? iconeDoEsporte(dados.modalidade.slug) : "🏅",
                "Nenhum atleta inscrito",
                "Ninguém se inscreveu em " + dados.modalidade.nome + " ainda."
            ));
        } else {
            areaAtletas.replaceChildren(criarTabela(dados.modalidade, dados.atletas));
        }

    } catch (erro) {

        if (carregamento !== carregamentoAtual) return;

        console.error("Erro ao carregar atletas:", erro);

        areaAtletas.replaceChildren(criarAviso(
            "⚠️",
            "Não foi possível carregar os atletas",
            erro.amigavel || "Verifique sua conexão e tente de novo.",
            criarBotaoTentarDeNovo(() => abrirAtletas(id))
        ));
    }
}

function voltarParaModalidades() {

    carregamentoAtual++;   // descarta uma resposta que ainda esteja a caminho

    visaoAtletas.hidden = true;
    visaoModalidades.hidden = false;

    // Devolve o foco ao card que o professor tinha aberto
    const card = ultimaModalidadeAberta === null ? null :
        gradeModalidades.querySelector('.modalidade-card[data-id="' + ultimaModalidadeAberta + '"]');

    if (card) card.focus();
}


/* =========================
   NAVEGAÇÃO (#modalidade-ID)
   O endereço guarda a modalidade aberta: o botão "voltar" do navegador
   volta para os cards e o link pode ser copiado.
   ========================= */

let navegouNaPagina = false;

function idDaRota() {

    const partes = /^#modalidade-(\d+)$/.exec(location.hash);

    return partes ? Number(partes[1]) : null;
}

function aplicarRota() {

    const id = idDaRota();

    if (id === null) {
        voltarParaModalidades();
    } else {
        ultimaModalidadeAberta = id;
        abrirAtletas(id);
    }
}

window.addEventListener("hashchange", aplicarRota);

document.getElementById("voltarModalidades").addEventListener("click", function () {

    if (navegouNaPagina) {
        history.back();
        return;
    }

    // Abriu direto pelo link: não há "página anterior" dentro do site
    history.replaceState(null, "", location.pathname + location.search);
    aplicarRota();
});

carregarModalidades();
