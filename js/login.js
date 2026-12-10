
let tipoUsuario = "aluno";

document.getElementById("loginForm").addEventListener("submit", function(event) {
    event.preventDefault();
    login();
});

function selecionarTipo(tipo) {
    tipoUsuario = tipo;

    document.getElementById("alunoBtn").classList.remove("active");
    document.getElementById("professorBtn").classList.remove("active");

    if (tipo === "aluno") {
        document.getElementById("alunoBtn").classList.add("active");
    } else {
        document.getElementById("professorBtn").classList.add("active");
    }
}

async function login() {
    const usuario = document.getElementById("usuario").value.trim();
    const senha = document.getElementById("senha").value;
    const mensagem = document.getElementById("mensagem");

    if (!usuario || !senha) {
        mensagem.textContent = "Preencha todos os campos.";
        return;
    }

    mensagem.textContent = "Verificando login...";

    try {
        const resposta = await fetch("/api/auth/login", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            credentials: "include",
            body: JSON.stringify({
                tipo: tipoUsuario,
                usuario: usuario,
                senha: senha
            })
        });

        const dados = await resposta.json();

        if (!resposta.ok) {
            mensagem.textContent = dados.mensagem || "Erro ao realizar login.";
            return;
        }

        mensagem.textContent = dados.mensagem;

        window.location.href = dados.destino;
    } catch (erro) {
        console.error("Erro no login:", erro);
        mensagem.textContent = "Não foi possível conectar ao servidor.";
    }
}
// Permitir entrar pressionando Enter
["usuario", "senha"].forEach(id => {
    document.getElementById(id).addEventListener("keydown", event => {
        if (event.key === "Enter") {
            event.preventDefault();
            login();
        }
    });
});