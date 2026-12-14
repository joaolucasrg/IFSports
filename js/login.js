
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

// NOVO: liga/desliga o estado de carregamento do botão
function setCarregando(carregando) {
    const botao = document.getElementById("botao");
    botao.disabled = carregando;
    botao.classList.toggle("loading", carregando);
    botao.setAttribute("aria-busy", carregando ? "true" : "false");
}

async function login() {
    const usuario = document.getElementById("usuario").value.trim();
    const senha = document.getElementById("senha").value;
    const mensagem = document.getElementById("mensagem");

    // NOVO: impede envio duplicado enquanto a requisição está em andamento
    if (document.getElementById("botao").disabled) {
        return;
    }

    if (!usuario || !senha) {
        mensagem.textContent = "Preencha todos os campos.";
        return;
    }

    // ALTERADO: removida a mensagem "Verificando login..." -> agora é o spinner no botão
    mensagem.textContent = "";
    setCarregando(true);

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
            setCarregando(false); // NOVO: erro -> botão volta ao normal
            return;
        }

        // ALTERADO: removida a exibição de dados.mensagem (mensagem de sucesso/status).
        // O spinner permanece ativo até o navegador concluir o redirecionamento.
        window.location.href = dados.destino;
    } catch (erro) {
        console.error("Erro no login:", erro);
        mensagem.textContent = "Não foi possível conectar ao servidor.";
        setCarregando(false); // NOVO: falha de rede -> botão volta ao normal
    }
}

// NOVO: se o usuário voltar para esta página pelo botão "Voltar" (cache do navegador),
// garante que o botão não fique preso no estado de carregamento.
window.addEventListener("pageshow", () => setCarregando(false));
// Permitir entrar pressionando Enter
["usuario", "senha"].forEach(id => {
    document.getElementById(id).addEventListener("keydown", event => {
        if (event.key === "Enter") {
            event.preventDefault();
            login();
        }
    });
});