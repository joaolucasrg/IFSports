/* =========================
   CONTATO (PROFESSOR)
   O professor cadastra o celular e o e-mail de contato. O aluno vê
   estes dados em "Fale com o professor".

   API:
   GET /api/professor/contato  -> { celular, email }   (null se ainda não salvou)
   PUT /api/professor/contato  -> { celular, email }   (os dois são obrigatórios)
   ========================= */

// Só professor logado entra (a API também confere a sessão)
verificarAcesso("professor").then(usuario => {

    const nome = document.getElementById("nomeProf");

    if (usuario && nome) {
        nome.textContent = primeiroNome(usuario.nome) || "Professor";
    }
});


/* =========================
   ELEMENTOS
   ========================= */

const API_CONTATO = "/api/professor/contato";

const form = document.getElementById("formContato");
const campos = document.getElementById("camposContato");
const campoCelular = document.getElementById("campoCelular");
const campoEmail = document.getElementById("campoEmail");
const erroCelular = document.getElementById("erroCelular");
const erroEmail = document.getElementById("erroEmail");
const erroContato = document.getElementById("erroContato");
const botaoSalvar = document.getElementById("botaoSalvarContato");
const statusContato = document.getElementById("statusContato");

// Mesmas regras do servidor (o servidor confere de novo)
const CELULAR = /^[1-9][1-9](?:9\d{8}|[2-9]\d{7})$/;
const EMAIL = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;


/* =========================
   MÁSCARA DO CELULAR
   84999998888 -> (84) 99999-8888
   ========================= */

function soDigitos(valor) {

    let digitos = String(valor || "").replace(/\D/g, "");

    // Colou com o código do país (+55 84 99999-8888)
    if (digitos.length > 11 && digitos.startsWith("55")) {
        digitos = digitos.slice(2);
    }

    return digitos.slice(0, 11);
}

function mascararCelular(valor) {

    const d = soDigitos(valor);

    if (d.length === 0) return "";
    if (d.length <= 2) return "(" + d;
    if (d.length <= 6) return "(" + d.slice(0, 2) + ") " + d.slice(2);
    if (d.length <= 10) return "(" + d.slice(0, 2) + ") " + d.slice(2, 6) + "-" + d.slice(6);

    return "(" + d.slice(0, 2) + ") " + d.slice(2, 7) + "-" + d.slice(7);
}

campoCelular.addEventListener("input", function () {

    // Guarda quantos dígitos havia antes do cursor, para não jogar o cursor
    // para o fim quando o professor corrige um número no meio
    const posicao = campoCelular.selectionStart;
    const digitosAntes = campoCelular.value.slice(0, posicao).replace(/\D/g, "").length;

    campoCelular.value = mascararCelular(campoCelular.value);

    let novaPosicao = 0;
    let contados = 0;

    while (novaPosicao < campoCelular.value.length && contados < digitosAntes) {

        if (/\d/.test(campoCelular.value[novaPosicao])) contados++;

        novaPosicao++;
    }

    campoCelular.setSelectionRange(novaPosicao, novaPosicao);
});


/* =========================
   ERROS
   ========================= */

function mostrarErroDoCampo(campo, caixaErro, mensagem) {

    caixaErro.textContent = mensagem;
    caixaErro.hidden = false;

    campo.classList.add("invalido");
    campo.setAttribute("aria-invalid", "true");
}

function limparErroDoCampo(campo, caixa) {

    caixa.hidden = true;
    campo.classList.remove("invalido");
    campo.removeAttribute("aria-invalid");
}

function limparErros() {

    limparErroDoCampo(campoCelular, erroCelular);
    limparErroDoCampo(campoEmail, erroEmail);

    erroContato.hidden = true;
}

// Ao digitar, some só o erro do campo que está sendo corrigido
[[campoCelular, erroCelular], [campoEmail, erroEmail]].forEach(([campo, caixa]) => {
    campo.addEventListener("input", function () {
        limparErroDoCampo(campo, caixa);
        erroContato.hidden = true;
        statusContato.textContent = "";
    });
});

// Devolve o primeiro campo com problema (ou null se está tudo certo)
function validar() {

    const celular = soDigitos(campoCelular.value);
    const email = campoEmail.value.trim();

    let primeiro = null;

    if (celular === "") {
        mostrarErroDoCampo(campoCelular, erroCelular, "Digite seu celular.");
        primeiro = campoCelular;
    } else if (!CELULAR.test(celular)) {
        mostrarErroDoCampo(campoCelular, erroCelular, "Digite o celular com DDD. Ex.: (84) 99999-8888.");
        primeiro = campoCelular;
    }

    if (email === "") {
        mostrarErroDoCampo(campoEmail, erroEmail, "Digite seu e-mail.");
        primeiro = primeiro || campoEmail;
    } else if (!EMAIL.test(email) || email.length > 254) {
        mostrarErroDoCampo(campoEmail, erroEmail, "Digite um e-mail válido. Ex.: nome@email.com.");
        primeiro = primeiro || campoEmail;
    }

    return primeiro;
}


/* =========================
   CARREGAR O CONTATO SALVO
   ========================= */

function preencher(contato) {

    campoCelular.value = contato && contato.celular ? mascararCelular(contato.celular) : "";
    campoEmail.value = contato && contato.email ? contato.email : "";
}

async function carregarContato() {

    try {

        const resposta = await fetch(API_CONTATO, {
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

        preencher(await resposta.json());

    } catch (erro) {

        console.error("Erro ao carregar contato:", erro);

        // O formulário continua utilizável: salvar grava os dados digitados
        erroContato.textContent =
            "Não foi possível carregar o contato salvo. Você ainda pode preencher e salvar.";
        erroContato.hidden = false;

    } finally {

        campos.disabled = false;
        botaoSalvar.disabled = false;
    }
}


/* =========================
   SALVAR
   ========================= */

let timerSalvo = null;

form.addEventListener("submit", async function (event) {

    event.preventDefault();

    limparErros();
    statusContato.textContent = "";

    const invalido = validar();

    if (invalido) {
        invalido.focus();
        return;
    }

    botaoSalvar.disabled = true;
    botaoSalvar.textContent = "Salvando...";

    try {

        const resposta = await fetch(API_CONTATO, {
            method: "PUT",
            credentials: "include",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                celular: soDigitos(campoCelular.value),
                email: campoEmail.value.trim()
            })
        });

        if (resposta.status === 401 || resposta.status === 403) {
            window.location.href = "index.html";
            return;
        }

        let corpo = null;

        try {
            corpo = await resposta.json();
        } catch (e) {
            // resposta sem corpo JSON
        }

        if (!resposta.ok) {
            const falha = new Error("Resposta " + resposta.status);

            // Mensagem do servidor, pronta para mostrar (ex.: "E-mail inválido.")
            falha.amigavel = corpo && corpo.mensagem ? corpo.mensagem : null;

            throw falha;
        }

        // Mostra exatamente o que ficou salvo (e-mail em minúsculas, celular formatado)
        preencher(corpo);

        statusContato.textContent = "Contato salvo. Os alunos já podem ver estas informações.";

        // Confirmação no próprio botão, que volta ao normal depois de um instante
        botaoSalvar.classList.add("salvo");
        botaoSalvar.textContent = "✓ Salvo";

        clearTimeout(timerSalvo);

        timerSalvo = setTimeout(function () {
            botaoSalvar.classList.remove("salvo");
            botaoSalvar.textContent = "Salvar";
        }, 2500);

    } catch (erro) {

        console.error("Erro ao salvar contato:", erro);

        erroContato.textContent = erro.amigavel || "Não foi possível salvar. Tente novamente.";
        erroContato.hidden = false;

        botaoSalvar.textContent = "Salvar";

    } finally {

        botaoSalvar.disabled = false;
    }
});

carregarContato();
