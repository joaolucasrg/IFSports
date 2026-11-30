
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

    if (!matricula)
        return erro("Informe sua matrícula.", form.matricula);

    if (!nascimento)
        return erro("Informe sua data de nascimento.", form.nascimento);

    if (!email || !form.email.checkValidity())
        return erro("Digite um e-mail válido.", form.email);

    if (!cpfValido(cpf))
        return erro("CPF inválido. Confira os números.", form.cpf);

    if (senha.length < 6)
        return erro("A senha deve ter pelo menos 6 caracteres.", form.senha);

    if (senha !== repsenha)
        return erro("As senhas não são iguais.", form.repsenha);

    if (modalidades.length === 0)
        return erro("Escolha pelo menos uma modalidade.",
            form.querySelector(".modalidades"));

    mensagem.className = "";
    mensagem.textContent = "Criando sua conta...";

    try {
        const resposta = await fetch(
            "http://localhost:3000/api/cadastro/aluno",
            {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    nome,
                    matricula,
                    nascimento,
                    email,
                    cpf,
                    senha,
                    modalidades
                })
            }
        );

        const dados = await resposta.json();

        if (!resposta.ok) {
            mensagem.textContent = dados.mensagem;
            return;
        }

        mensagem.className = "sucesso";
        mensagem.textContent = dados.mensagem;

        form.reset();

    } catch (erro) {
        console.error(erro);
        mensagem.textContent = "Não foi possível conectar ao servidor.";
    }
});
