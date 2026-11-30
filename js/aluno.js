
verificarAcesso("aluno");

function togglePerfil() {
    const menu = document.getElementById("perfilMenu");
    menu.classList.toggle("aberto");
}

document.addEventListener("click", function(event) {
    const perfil = document.querySelector(".perfil-container");
    const menu = document.getElementById("perfilMenu");

    if (perfil && !perfil.contains(event.target)) {
        document.getElementById("perfilMenu").classList.remove("aberto");
    }
});

function irParaPagina() {
    window.location.href = "index.html";
}

let treinosAluno = [];

// Carregar treinos
async function carregarTreinos() {
    const lista = document.getElementById("listaTreinos");

    lista.innerHTML = "<p>Carregando treinos...</p>";

    try {
        const resposta = await fetch(
            "http://localhost:3000/api/aluno/treinos",
            {
                credentials: "include"
            }
        );

        if (!resposta.ok) {
            lista.innerHTML = "<p>Não foi possível carregar os treinos.</p>";
            return;
        }

        treinosAluno = await resposta.json();
        lista.innerHTML = "";

        if (treinosAluno.length === 0) {
            lista.innerHTML = "<p>Nenhum treino disponível no momento.</p>";
        }

        treinosAluno.forEach(treino => {
            const data = treino.data.split("-");

            lista.innerHTML += `
                <div class="training">

                    <div class="date">
                        <strong>${data[2]}</strong>
                        <span>${data[1]}</span>
                    </div>

                    <div class="training-info">
                        <h3>${treino.esporte}</h3>
                        <p>🕒 ${treino.horario}</p>
                        <p>🏆 ${treino.nome_professor}</p>
                    </div>

                    <div class="available">
                        ${treino.inscrito ? "✓ Inscrito" : "Disponível"}
                    </div>

                    <button
                        onclick="inscreverTreino(${treino.id})"
                        ${treino.inscrito ? "disabled" : ""}
                    >
                        ${treino.inscrito ? "Inscrito" : "Inscrever-se"}
                    </button>

                </div>
            `;
        });

        atualizarNumeros();
        carregarMeusTreinos();

    } catch (erro) {
        console.error("Erro ao carregar treinos:", erro);
        lista.innerHTML = "<p>Erro ao conectar com o servidor.</p>";
    }
}

// Inscrever-se em um treino
async function inscreverTreino(id) {
    try {
        const resposta = await fetch(
            `http://localhost:3000/api/aluno/inscrever/${id}`,
            {
                method: "POST",
                credentials: "include"
            }
        );

        const dados = await resposta.json();

        if (!resposta.ok) {
            alert(dados.mensagem || "Não foi possível realizar a inscrição.");
            return;
        }

        alert(dados.mensagem);

        await carregarTreinos();

    } catch (erro) {
        console.error("Erro ao realizar inscrição:", erro);
        alert("Erro ao conectar com o servidor.");
    }
}

// Meus treinos
function carregarMeusTreinos() {
    const area = document.getElementById("meusTreinos");

    if (!area) return;

    area.innerHTML = "";

    const meusTreinos = treinosAluno.filter(treino => treino.inscrito);

    meusTreinos.forEach(treino => {
        area.innerHTML += `
            <div class="treino-card">
                <h4>${treino.esporte}</h4>

                <div class="info-treino">
                    📅 ${treino.data}
                    <br>
                    🕒 ${treino.horario}
                </div>
            </div>
        `;
    });
}

// Contadores
function atualizarNumeros() {
    const contadorMeus = document.getElementById("contadorMeusTreinos");
    const contadorDisponiveis = document.getElementById("contadorDisponiveis");
    const proximo = document.getElementById("proximoAluno");

    const meusTreinos = treinosAluno.filter(treino => treino.inscrito);

    if (contadorMeus) {
        contadorMeus.textContent = meusTreinos.length;
    }

    if (contadorDisponiveis) {
        contadorDisponiveis.textContent = treinosAluno.length;
    }

    if (proximo) {
        proximo.textContent = treinosAluno.length > 0
            ? treinosAluno[0].horario
            : "--:--";
    }
}

carregarTreinos();
