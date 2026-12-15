const form = document.getElementById("formCadastro");
const mensagem = document.getElementById("mensagem");
const campoCpf = document.getElementById("cpf");

campoCpf.addEventListener("input", () => {
    let v = campoCpf.value.replace(/\D/g, "").slice(0, 11);

    v = v.replace(/(\d{3})(\d)/, "$1.$2")
         .replace(/(\d{3})(\d)/, "$1.$2")
         .replace(/(\d{3})(\d{1,2})$/, "$1-$2");

    campoCpf.value = v;
});

function cpfValido(cpf) {
    cpf = cpf.replace(/\D/g, "");

    if (cpf.length !== 11 || /^(\d)\1{10}$/.test(cpf)) {
        return false;
    }

    for (let t = 9; t < 11; t++) {
        let soma = 0;

        for (let i = 0; i < t; i++) {
            soma += cpf[i] * (t + 1 - i);
        }

        const digito = ((soma * 10) % 11) % 10;

        if (digito != cpf[t]) return false;
    }

    return true;
}

/* =========================
   DATA DE NASCIMENTO E MATRÍCULA
   As regras ficam em js/validacoes.js (as mesmas do backend).
   Aqui só há o feedback rápido enquanto a pessoa digita.
   ========================= */
const campoMatricula = document.getElementById("matricula");
const campoNascimento = document.getElementById("nascimento");

// min = 01/01/2000 e max = 31/12 do ano atual (calculado a cada abertura da página)
const limitesNascimento = Validacoes.limitesNascimento();
campoNascimento.min = limitesNascimento.min;
campoNascimento.max = limitesNascimento.max;

// Matrícula: só números, no máximo 14
campoMatricula.addEventListener("input", () => {
    campoMatricula.value = campoMatricula.value.replace(/\D/g, "").slice(0, 14);
    campoMatricula.classList.remove("erro");
});

// Avisa na hora (sem esperar o envio) quando o campo sai do padrão
function avisarSeInvalido(campo, validar) {
    const resultado = validar(campo.value);

    // Campo vazio não é erro enquanto a pessoa ainda está preenchendo
    if (!campo.value.trim() || resultado.valido) {
        campo.classList.remove("erro");
        if (mensagem.dataset.campo === campo.id) {
            mensagem.textContent = "";
            delete mensagem.dataset.campo;
        }
        return;
    }

    erro(resultado.mensagem, campo);
    mensagem.dataset.campo = campo.id;
}

campoMatricula.addEventListener("blur", () =>
    avisarSeInvalido(campoMatricula, Validacoes.validarMatricula));

// O input de data aceita digitar o ano com até 6 dígitos; valida a cada mudança
["input", "change", "blur"].forEach(evento =>
    campoNascimento.addEventListener(evento, () =>
        avisarSeInvalido(campoNascimento, Validacoes.validarDataNascimento)));

function erro(texto, elemento) {
    mensagem.className = "";
    mensagem.textContent = texto;

    if (elemento) elemento.classList.add("erro");
}

form.addEventListener("submit", async (e) => {
    e.preventDefault();

    form.querySelectorAll(".erro").forEach(el =>
        el.classList.remove("erro")
    );

    const nome = form.nome.value.trim();
    const matricula = form.matricula.value.trim();
    const nascimento = form.nascimento.value;
    const email = form.email.value.trim();
    const cpf = form.cpf.value;
    const senha = form.senha.value;
    const repsenha = form.repsenha.value;

    const modalidades = [
        ...form.querySelectorAll('input[name="modalidades"]:checked')
    ].map(c => c.value);

    if (nome.split(/\s+/).length < 2)
        return erro("Digite seu nome completo.", form.nome);

    const validacaoMatricula = Validacoes.validarMatricula(matricula);

    if (!validacaoMatricula.valido)
        return erro(validacaoMatricula.mensagem, form.matricula);

    const validacaoNascimento = Validacoes.validarDataNascimento(nascimento);

    if (!validacaoNascimento.valido)
        return erro(validacaoNascimento.mensagem, form.nascimento);

    if (!email || !form.email.checkValidity())
        return erro("Digite um e-mail válido.", form.email);

    if (!cpfValido(cpf))
        return erro("CPF inválido. Confira os números.", form.cpf);

    if (senha.length < 8)
        return erro("A senha deve ter pelo menos 8 caracteres.", form.senha);

    if (senha !== repsenha)
        return erro("As senhas não são iguais.", form.repsenha);

    if (modalidades.length === 0)
        return erro("Escolha pelo menos uma modalidade.",
            form.querySelector(".modalidades"));

    
    mensagem.className = "";
    mensagem.textContent = "";

    const documento = document.getElementById("documento").files[0];
    const botao = form.querySelector('button[type="submit"]');

    if (!documento)
        return erro("Envie seu documento de identificação.");

    const tiposPermitidos = [
        "application/pdf",
        "image/jpeg",
        "image/png"
    ];

    if (!tiposPermitidos.includes(documento.type))
        return erro("Envie um arquivo PDF, JPG ou PNG.");

    if (documento.size > 5 * 1024 * 1024)
        return erro("O documento deve ter no máximo 5 MB.");

    const formulario = new FormData();

    formulario.append("nome", nome);
    formulario.append("matricula", matricula);
    formulario.append("nascimento", nascimento);
    formulario.append("email", email);
    formulario.append("cpf", cpf);
    formulario.append("senha", senha);
    formulario.append("documento", documento);

    modalidades.forEach(modalidade => {
        formulario.append("modalidades", modalidade);
    });

    try {
        botao.disabled = true;
        botao.innerHTML = '<span class="spinner"></span>';

        const resposta = await fetch("/api/cadastro/aluno", {
            method: "POST",
            body: formulario
        });

        const dados = await resposta.json();

        if (!resposta.ok) {
            mensagem.textContent = dados.mensagem;
            botao.disabled = false;
            botao.textContent = "Criar conta";
            return;
        }

        form.reset();
        window.location.href = "index.html";

    } catch (erro) {
        console.error(erro);
        mensagem.textContent = "Não foi possível conectar ao servidor.";

        botao.disabled = false;
        botao.textContent = "Criar conta";
    }
});
