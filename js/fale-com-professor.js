/* =========================
   FALE COM O PROFESSOR (ALUNO)
   Lista os professores e o contato que cada um salvou na página
   "Contato" do professor.

   API:
   GET /api/aluno/professores -> [{ nome, celular, email }]
   (celular e e-mail vêm null quando o professor ainda não cadastrou)
   ========================= */

// Só aluno logado entra (a API também confere a sessão)
verificarAcesso("aluno");


/* =========================
   ELEMENTOS E REGRAS
   ========================= */

const API_PROFESSORES = "/api/aluno/professores";

const lista = document.getElementById("listaProfessores");

// Os dados vêm do banco: só viram link se tiverem o formato certo
const CELULAR = /^\d{10,11}$/;
const EMAIL = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;

function criar(tag, classe, texto) {

    const elemento = document.createElement(tag);

    if (classe) elemento.className = classe;
    if (texto !== undefined) elemento.textContent = texto;

    return elemento;
}


/* =========================
   FORMATAÇÃO
   ========================= */

// "Alex" -> "Prof. Alex" (não repete se já começa com Prof./Professor)
function nomeComTitulo(nome) {

    const limpo = String(nome || "").trim();

    return /^prof(\.|essora?)?\s/i.test(limpo) ? limpo : "Prof. " + limpo;
}

function inicialDoNome(nome) {

    const semTitulo = String(nome || "").trim().replace(/^prof(\.|essora?)?\s+/i, "");

    return (semTitulo.charAt(0) || "?").toUpperCase();
}

// 84999998888 -> (84) 99999-8888 | 9999999999 -> (99) 9999-9999
function formatarCelular(digitos) {

    if (digitos.length === 11) {
        return "(" + digitos.slice(0, 2) + ") " + digitos.slice(2, 7) + "-" + digitos.slice(7);
    }

    return "(" + digitos.slice(0, 2) + ") " + digitos.slice(2, 6) + "-" + digitos.slice(6);
}


/* =========================
   CARDS
   ========================= */

function criarBotao(classe, texto, href, rotulo, novaAba, svg) {

    const link = criar("a", "contato-botao " + classe);

    // svg: ícone fixo do código (js/icones.js); o texto entra como texto puro
    if (svg) link.innerHTML = svg + " ";

    link.append(texto);

    link.href = href;
    link.setAttribute("aria-label", rotulo);

    if (novaAba) {
        link.target = "_blank";
        link.rel = "noopener noreferrer";
    }

    return link;
}

function criarItemCelular(celular, titulo) {

    const item = criar("div", "contato-item");

    item.appendChild(criar("span", "contato-rotulo", "Celular"));

    if (!CELULAR.test(celular)) {
        item.appendChild(criar("span", "contato-valor", celular));
        return item;
    }

    item.appendChild(criar("span", "contato-valor", formatarCelular(celular)));

    item.appendChild(criarBotao(
        "whatsapp",
        "Chamar no WhatsApp",
        "https://wa.me/55" + celular,
        "Chamar " + titulo + " no WhatsApp (abre em nova aba)",
        true,
        ICONES.conversa
    ));

    return item;
}

function criarItemEmail(email, titulo) {

    const item = criar("div", "contato-item");

    item.appendChild(criar("span", "contato-rotulo", "E-mail"));
    item.appendChild(criar("span", "contato-valor", email));

    if (EMAIL.test(email)) {
        item.appendChild(criarBotao(
            "email",
            "Enviar e-mail",
            "mailto:" + email,
            "Enviar e-mail para " + titulo,
            false,
            ICONES.email
        ));
    }

    return item;
}

function criarCardDoProfessor(professor) {

    const titulo = nomeComTitulo(professor.nome);

    const card = criar("article", "professor-card");

    const topo = criar("div", "professor-topo");

    const avatar = criar("div", "professor-avatar", inicialDoNome(professor.nome));

    avatar.setAttribute("aria-hidden", "true");

    topo.append(avatar, criar("h2", "professor-nome", titulo));

    card.appendChild(topo);

    const contatos = criar("div", "professor-contatos");

    if (professor.celular) contatos.appendChild(criarItemCelular(String(professor.celular), titulo));
    if (professor.email) contatos.appendChild(criarItemEmail(String(professor.email), titulo));

    if (!professor.celular && !professor.email) {
        contatos.appendChild(criar(
            "p",
            "professor-sem-contato",
            "Este professor ainda não cadastrou um contato."
        ));
    }

    card.appendChild(contatos);

    return card;
}


/* =========================
   ESTADOS
   ========================= */

function criarAviso(icone, titulo, texto, botao) {

    const caixa = criar("div", "esportes-vazio");
    const caixaIcone = criar("div", "esportes-vazio-icone");
    caixaIcone.innerHTML = icone;   // emoji/SVG fixos do código

    caixaIcone.setAttribute("aria-hidden", "true");

    caixa.append(caixaIcone, criar("h2", "", titulo), criar("p", "", texto));

    if (botao) caixa.appendChild(botao);

    return caixa;
}

function mostrarCarregando() {

    const aviso = criar("p", "sr-only", "Carregando professores...");

    aviso.setAttribute("role", "status");

    const grade = criar("div", "professores-grid");

    grade.setAttribute("aria-hidden", "true");

    for (let i = 0; i < 3; i++) {
        grade.appendChild(criar("div", "sk professor-skeleton"));
    }

    lista.replaceChildren(aviso, grade);
}

function mostrarErro() {

    const botao = criar("button", "btn-primary", "Tentar novamente");

    botao.type = "button";
    botao.addEventListener("click", carregarProfessores);

    lista.replaceChildren(criarAviso(
        ICONES.alerta,
        "Não foi possível carregar os professores",
        "Verifique sua conexão e tente de novo.",
        botao
    ));
}

async function carregarProfessores() {

    mostrarCarregando();

    try {

        const resposta = await fetch(API_PROFESSORES, {
            credentials: "include",
            cache: "no-store"
        });

        if (resposta.status === 401 || resposta.status === 403) {
            window.location.href = "index.html";
            return;
        }

        if (!resposta.ok) {
            throw new Error("Resposta " + resposta.status);
        }

        const professores = await resposta.json();

        if (!Array.isArray(professores)) {
            throw new Error("Resposta fora do formato esperado.");
        }

        if (professores.length === 0) {
            lista.replaceChildren(criarAviso(
                ICONES.professor,
                "Nenhum professor cadastrado",
                "Quando houver professores no sistema, eles aparecem aqui."
            ));
            return;
        }

        const grade = criar("div", "professores-grid");

        professores.forEach(professor => grade.appendChild(criarCardDoProfessor(professor)));

        lista.replaceChildren(grade);

    } catch (erro) {

        console.error("Erro ao carregar professores:", erro);
        mostrarErro();
    }
}

carregarProfessores();
