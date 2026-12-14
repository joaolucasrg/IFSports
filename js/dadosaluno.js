
/* =========================
   ACESSO
   ========================= */
verificarAcesso("aluno");

/* =========================
   MENU DA BOLINHA
   ========================= */
function togglePerfil() {
    document.getElementById("perfilMenu").classList.toggle("aberto");
}

document.addEventListener("click", function (event) {
    const perfil = document.querySelector(".perfil-container");
    const menu = document.getElementById("perfilMenu");

    if (perfil && menu && !perfil.contains(event.target)) {
        menu.classList.remove("aberto");
    }
});

function irParaPagina() {
    window.location.href = "index.html";
}

/* =========================
   CONFIGURAÇÃO DOS CAMPOS
   ========================= */
const CAMPOS = {
    nascimento: {
        rotulo: "Data de nascimento",
        placeholder: "dd/mm/aaaa",
        maxlength: 10,
        mascara: v => v.replace(/\D/g, "").slice(0, 8)
            .replace(/(\d{2})(\d)/, "$1/$2")
            .replace(/(\d{2})(\d)/, "$1/$2"),
        validar: v => {
            const m = v.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);

            if (!m) return "Use o formato dd/mm/aaaa.";

            const d = Number(m[1]);
            const mes = Number(m[2]);
            const a = Number(m[3]);

            const data = new Date(a, mes - 1, d);

            const existe =
                data.getFullYear() === a &&
                data.getMonth() === mes - 1 &&
                data.getDate() === d;

            if (!existe || data > new Date()) {
                return "Informe uma data válida.";
            }

            return true;
        }
    },

    email: {
        rotulo: "E-mail",
        placeholder: "nome@email.com",
        maxlength: 100,
        mascara: v => v.trim(),
        validar: v =>
            /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) ||
            "Informe um e-mail válido."
    }
};

/* =========================
   VARIÁVEIS
   ========================= */
let campoPendente = null;
let campoEmEdicao = null;

/* =========================
   CARREGAR DADOS DO BANCO
   ========================= */
async function carregarDadosAluno() {
    try {
        const resp = await fetch("/api/aluno/dados", {
            method: "GET",
            cache: "no-store"
        });

        if (!resp.ok) {
            throw new Error("Não foi possível carregar os dados.");
        }

        const aluno = await resp.json();

        document.getElementById("nomeCompletoAluno").textContent = aluno.nome;
        document.getElementById("nomeAluno").textContent =
            aluno.nome.split(" ")[0];

        const iniciais = aluno.nome
            .split(" ")
            .filter(nome => nome.length > 0)
            .slice(0, 2)
            .map(nome => nome[0])
            .join("")
            .toUpperCase();

        document.getElementById("avatarAluno").textContent = iniciais;

        document.getElementById("matriculaAluno").textContent = aluno.matricula;
        document.getElementById("cpfAluno").textContent = aluno.cpf;
        document.getElementById("nascimentoAluno").textContent = aluno.nascimento;
        document.getElementById("emailAluno").textContent = aluno.email;

    } catch (erro) {
        console.error("Erro ao carregar dados:", erro);

        document.getElementById("nomeCompletoAluno").textContent =
            "Erro ao carregar dados";
    }
}

/* =========================
   SALVAR NO BACKEND
   ========================= */
async function salvarNoBackend(campo, valor) {
    const resp = await fetch("/api/aluno/dados", {
        method: "PATCH",
        headers: {
            "Content-Type": "application/json"
        },
        body: JSON.stringify({ campo, valor })
    });

    const dados = await resp.json();

    if (!resp.ok) {
        throw new Error(dados.mensagem || "Erro ao salvar.");
    }

    return true;
}

/* =========================
   MODAL DE SENHA
   ========================= */
const modalSenha = document.getElementById("modalSenha");
const formSenha = document.getElementById("formSenha");
const inputSenha = document.getElementById("inputSenha");
const inputSenha2 = document.getElementById("inputSenha2");
const erroSenha = document.getElementById("erroSenha");

function abrirModalSenha(campo) {
    if (!CAMPOS[campo]) return;

    if (campoEmEdicao) {
        cancelarEdicao();
    }

    campoPendente = campo;

    document.getElementById("campoAlvo").textContent =
        CAMPOS[campo].rotulo;

    formSenha.reset();
    esconderErroSenha();

    modalSenha.hidden = false;
    modalSenha.classList.add("aberto");
    document.body.classList.add("modal-aberto");

    inputSenha.focus();
}

function fecharModalSenha() {
    modalSenha.hidden = true;
    modalSenha.classList.remove("aberto");
    document.body.classList.remove("modal-aberto");

    formSenha.reset();
    campoPendente = null;
}

function mostrarErroSenha(msg) {
    erroSenha.textContent = msg;
    erroSenha.hidden = false;

    inputSenha.classList.add("invalido");
    inputSenha2.classList.add("invalido");
}

function esconderErroSenha() {
    erroSenha.hidden = true;

    inputSenha.classList.remove("invalido");
    inputSenha2.classList.remove("invalido");
}

/* =========================
   CONFIRMAR SENHA
   ========================= */
formSenha.addEventListener("submit", async function (event) {
    event.preventDefault();

    const senha = inputSenha.value;
    const repetir = inputSenha2.value;

    if (!senha || !repetir) {
        mostrarErroSenha("Preencha os dois campos de senha.");
        return;
    }

    if (senha !== repetir) {
        mostrarErroSenha("As senhas não conferem.");
        return;
    }

    const botao = formSenha.querySelector(".btn-confirmar");
    botao.disabled = true;

    try {
        const resp = await fetch("/api/aluno/confirmar-senha", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({ senha })
        });

        const dados = await resp.json();

        if (!resp.ok) {
            mostrarErroSenha(dados.mensagem || "Senha incorreta.");
            return;
        }

        const campo = campoPendente;

        fecharModalSenha();

        iniciarEdicao(campo);

    } catch (erro) {
        console.error("Erro ao confirmar senha:", erro);

        mostrarErroSenha(
            "Não foi possível confirmar a senha. Tente novamente."
        );

    } finally {
        botao.disabled = false;
    }
});

[inputSenha, inputSenha2].forEach(input => {
    input.addEventListener("input", esconderErroSenha);
});

/* =========================
   FECHAR MODAL
   ========================= */
modalSenha.addEventListener("click", function (event) {
    if (event.target === modalSenha) {
        fecharModalSenha();
    }
});

document.addEventListener("keydown", function (event) {
    if (event.key !== "Escape") return;

    if (!modalSenha.hidden) {
        fecharModalSenha();
    } else if (campoEmEdicao) {
        cancelarEdicao();
    }
});

/* =========================
   INICIAR EDIÇÃO
   ========================= */
function iniciarEdicao(campo) {
    const config = CAMPOS[campo];

    if (!config) return;

    const item = document.querySelector(`[data-campo="${campo}"]`);

    if (!item) {
        console.error("Campo não encontrado:", campo);
        return;
    }

    const valorAtual = item.querySelector(".dados-valor").textContent;

    campoEmEdicao = campo;
    item.classList.add("editando");

    const area = document.createElement("div");
    area.className = "dados-edicao";

    area.innerHTML = `
        <label class="campo-label" for="inputEdicao">
            ${config.rotulo}
        </label>

        <input
            class="campo-input"
            id="inputEdicao"
            type="${campo === "email" ? "email" : "text"}"
            maxlength="${config.maxlength}"
            placeholder="${config.placeholder}"
        >

        <p class="campo-erro" id="erroEdicao" role="alert" hidden></p>

        <div class="form-acoes">
            <button type="button" class="btn-cancelar">
                Cancelar
            </button>

            <button type="button" class="btn-salvar">
                Salvar
            </button>
        </div>
    `;

    item.appendChild(area);

    const input = area.querySelector("#inputEdicao");

    input.value = valorAtual;

    input.addEventListener("input", function () {
        input.value = config.mascara(input.value);

        input.classList.remove("invalido");
        area.querySelector("#erroEdicao").hidden = true;
    });

    input.addEventListener("keydown", function (event) {
        if (event.key === "Enter") {
            salvarEdicao();
        }
    });

    area.querySelector(".btn-cancelar")
        .addEventListener("click", cancelarEdicao);

    area.querySelector(".btn-salvar")
        .addEventListener("click", salvarEdicao);

    input.focus();
    input.select();
}

/* =========================
   ENCERRAR EDIÇÃO
   ========================= */
function encerrarEdicao() {
    if (!campoEmEdicao) return;

    const item = document.querySelector(
        `[data-campo="${campoEmEdicao}"]`
    );

    item.classList.remove("editando");

    const area = item.querySelector(".dados-edicao");

    if (area) {
        area.remove();
    }

    campoEmEdicao = null;
}

function cancelarEdicao() {
    encerrarEdicao();
}

/* =========================
   SALVAR EDIÇÃO
   ========================= */
async function salvarEdicao() {
    if (!campoEmEdicao) return;

    const campo = campoEmEdicao;
    const config = CAMPOS[campo];

    const item = document.querySelector(`[data-campo="${campo}"]`);
    const input = item.querySelector("#inputEdicao");
    const erro = item.querySelector("#erroEdicao");
    const botao = item.querySelector(".btn-salvar");

    const novoValor = config.mascara(input.value);
    const resultado = config.validar(novoValor);

    if (resultado !== true) {
        erro.textContent = resultado;
        erro.hidden = false;

        input.classList.add("invalido");
        input.focus();

        return;
    }

    botao.disabled = true;
    botao.textContent = "Salvando...";

    try {
        await salvarNoBackend(campo, novoValor);

        item.querySelector(".dados-valor").textContent = novoValor;

        encerrarEdicao();

    } catch (erroSalvar) {
        console.error("Erro ao salvar:", erroSalvar);

        erro.textContent = erroSalvar.message ||
            "Não foi possível salvar. Tente novamente.";

        erro.hidden = false;

        botao.disabled = false;
        botao.textContent = "Salvar";
    }
}


/* =========================
   DOCUMENTO DO ALUNO
   ========================= */

const inputDocumentoAluno = document.getElementById("documentoArquivoAluno");
const botaoDocumentoAluno = document.getElementById("selecionarDocumentoAluno");
const statusDocumentoAluno = document.getElementById("statusDocumentoAluno");
const nomeDocumentoAluno = document.getElementById("nomeDocumentoAluno");
const abrirDocumentoAluno = document.getElementById("abrirDocumentoAluno");
const erroDocumentoAluno = document.getElementById("erroDocumentoAluno");

// Consultar documento atual
async function carregarDocumentoAluno() {
    try {
        const resposta = await fetch("/api/aluno/documento", {
            cache: "no-store"
        });

        const dados = await resposta.json();

        if (!resposta.ok) {
            throw new Error(dados.mensagem || "Erro ao consultar documento.");
        }

        statusDocumentoAluno.textContent = dados.temDocumento
            ? "Documento cadastrado"
            : "Nenhum documento enviado";

        nomeDocumentoAluno.textContent = dados.nome || "";

        abrirDocumentoAluno.hidden = !dados.temDocumento;

    } catch (erro) {
        console.error("Erro ao carregar documento:", erro);
        statusDocumentoAluno.textContent = "Erro ao carregar documento.";
    }
}

// Abrir seletor de arquivos
botaoDocumentoAluno.addEventListener("click", () => {
    inputDocumentoAluno.click();
});

// Enviar ou substituir documento
inputDocumentoAluno.addEventListener("change", async () => {
    const arquivo = inputDocumentoAluno.files[0];

    if (!arquivo) return;

    const tiposPermitidos = [
        "application/pdf",
        "image/jpeg",
        "image/png"
    ];

    erroDocumentoAluno.hidden = true;

    if (!tiposPermitidos.includes(arquivo.type)) {
        erroDocumentoAluno.textContent = "Envie um PDF, JPG ou PNG.";
        erroDocumentoAluno.hidden = false;
        inputDocumentoAluno.value = "";
        return;
    }

    if (arquivo.size > 5 * 1024 * 1024) {
        erroDocumentoAluno.textContent = "O arquivo deve ter no máximo 5 MB.";
        erroDocumentoAluno.hidden = false;
        inputDocumentoAluno.value = "";
        return;
    }

    if (!confirm("Deseja enviar este documento? Ele substituirá o atual, caso exista.")) {
        inputDocumentoAluno.value = "";
        return;
    }

    const formulario = new FormData();
    formulario.append("documento", arquivo);

    botaoDocumentoAluno.disabled = true;
    botaoDocumentoAluno.textContent = "Enviando...";

    try {
        const resposta = await fetch("/api/aluno/documento", {
            method: "PUT",
            body: formulario
        });

        const dados = await resposta.json();

        if (!resposta.ok) {
            throw new Error(dados.mensagem || "Erro ao enviar documento.");
        }

        await carregarDocumentoAluno();

        alert("Documento atualizado com sucesso!");

    } catch (erro) {
        console.error("Erro ao enviar documento:", erro);

        erroDocumentoAluno.textContent = erro.message;
        erroDocumentoAluno.hidden = false;

    } finally {
        botaoDocumentoAluno.disabled = false;
        botaoDocumentoAluno.textContent = "Enviar / substituir documento";
        inputDocumentoAluno.value = "";
    }
});

/* =========================
   INICIALIZAÇÃO
   ========================= */

carregarDadosAluno();
carregarDocumentoAluno();
