
   const API = "/api/auth";

    // Devolve só o primeiro nome. Ex.: "João Lucas Ribeiro" -> "João"
    function primeiroNome(nomeCompleto) {
        return String(nomeCompleto || "").trim().split(/\s+/)[0];
    }

    // Verifica se existe um usuário conectado
    async function verificarAcesso(tipoEsperado) {
        try {
            const resposta = await fetch(`${API}/me`, {
                method: "GET",
                credentials: "include"
            });

            if (!resposta.ok) {
                window.location.href = "index.html";
                return null;
            }

            const dados = await resposta.json();

            if (dados.usuario.tipo !== tipoEsperado) {
                window.location.href = "index.html";
                return null;
            }

            // Mostra só o primeiro nome do usuário, se existir esse elemento
            const nome = document.getElementById("nomeAluno");

            if (nome) {
                nome.textContent = primeiroNome(dados.usuario.nome) || "Aluno";
            }

            return dados.usuario;

        } catch (erro) {
            console.error("Erro ao verificar acesso:", erro);
            window.location.href = "index.html";
            return null;
        }
    }

    // Encerra a sessão
    async function encerrarSessao() {
        try {
            await fetch(`${API}/logout`, {
                method: "POST",
                credentials: "include"
            });
        } catch (erro) {
            console.error("Erro ao encerrar sessão:", erro);
        }

        window.location.href = "index.html";
    }
