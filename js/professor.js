
const API_TREINOS = "/api/treinos";

// Verificar acesso
verificarAcesso("professor");

// Criar treino
async function criarTreino() {
    const modalidade = document.getElementById("modalidade").value;
    const data = document.getElementById("data").value;
    const horario = document.getElementById("horario").value;

    if (!modalidade || !data || !horario) {
        alert("Preencha todos os campos!");
        return;
    }

    try {
        const resposta = await fetch(API_TREINOS, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            credentials: "include",
            body: JSON.stringify({
                modalidade: modalidade,
                data: data,
                horario: horario
            })
        });

        const dados = await resposta.json();

        if (!resposta.ok) {
            alert(dados.mensagem || "Erro ao criar treino.");
            return;
        }

        alert(dados.mensagem);

        limparFormulario();
        carregarTreinosProfessor();

    } catch (erro) {
        console.error("Erro ao criar treino:", erro);
        alert("Não foi possível conectar ao servidor.");
    }
}

// Limpar campos
function limparFormulario() {
    document.getElementById("modalidade").value = "";
    document.getElementById("data").value = "";
    document.getElementById("horario").value = "";
}

// Mostrar treinos
async function carregarTreinosProfessor() {
    const lista = document.getElementById("listaProfessor");

    try {
        const resposta = await fetch(API_TREINOS, {
            method: "GET",
            credentials: "include"
        });

        const treinos = await resposta.json();

        if (!resposta.ok) {
            lista.innerHTML = `<p>${treinos.mensagem || "Erro ao carregar treinos."}</p>`;
            return;
        }

        lista.innerHTML = "";

        treinos.forEach(treino => {
            const cancelado = Number(treino.cancelado) === 1 || treino.cancelado === true;
            const data = treino.data.split("-").reverse().join("/");

            // Cancelado: mantém só a data e avisa; sem horário, inscritos ou ações
            if (cancelado) {
                lista.innerHTML += `
                    <div class="treino-card treino-cancelado">
                        <h4>${treino.esporte}</h4>

                        <div class="info-treino">
                            ${ICONES.calendario} ${data}
                            <br>
                            <strong class="mensagem-cancelado">Treino cancelado pelo professor</strong>
                        </div>
                    </div>
                `;
                return;
            }

            lista.innerHTML += `
                <div class="treino-card">
                    <h4>${treino.esporte}</h4>

                    <div class="info-treino">
                        ${ICONES.calendario} ${data}
                        <br>
                        ${ICONES.relogio} ${treino.horario}
                        <br>
                        ${ICONES.grupo} ${treino.inscritos} Inscritos
                    </div>

                    <div class="acoes">
    <button
        onclick="verInscritos(${treino.id})">
        Ver inscritos
    </button>

    <button
        class="botao-excluir"
        onclick="excluirTreino(${treino.id})">
        Excluir
    </button>
</div>
                </div>
            `;
        });

        atualizarEstatisticas(treinos);

    } catch (erro) {
        console.error("Erro ao carregar treinos:", erro);
        lista.innerHTML = "<p>Não foi possível conectar ao servidor.</p>";
    }
}

// Excluir treino
async function excluirTreino(id) {
    if (!confirm("Tem certeza que deseja excluir este treino?")) {
        return;
    }

    try {
        const resposta = await fetch(`${API_TREINOS}/${id}`, {
            method: "DELETE",
            credentials: "include"
        });

        const dados = await resposta.json();

        if (!resposta.ok) {
            alert(dados.mensagem || "Erro ao excluir treino.");
            return;
        }

        alert(dados.mensagem);
        carregarTreinosProfessor();

    } catch (erro) {
        console.error("Erro ao excluir treino:", erro);
        alert("Não foi possível conectar ao servidor.");
    }
}

// Estatísticas
function atualizarEstatisticas(todosOsTreinos) {
    // Treinos cancelados não entram nos números
    const treinos = todosOsTreinos.filter(t => !(Number(t.cancelado) === 1 || t.cancelado === true));
    const totalTreinos = document.getElementById("totalTreinos");
    const totalAtletas = document.getElementById("totalAtletas");
    const proximo = document.getElementById("proximoTreino");

    if (totalTreinos) {
        totalTreinos.innerHTML = treinos.length;
    }

    const atletas = treinos.reduce(
        (total, treino) => total + Number(treino.inscritos),
        0
    );

    if (totalAtletas) {
        totalAtletas.innerHTML = atletas;
    }

    const agora = new Date();

    const proximosTreinos = treinos
        .map(treino => ({
            ...treino,
            dataHora: new Date(`${treino.data}T${treino.horario}`)
        }))
        .filter(treino => treino.dataHora >= agora)
        .sort((a, b) => a.dataHora - b.dataHora);

    if (proximo) {
        if (proximosTreinos.length > 0) {
            const treino = proximosTreinos[0];
            const partesData = treino.data.split("-");

            const dataFormatada =
                `${partesData[2]}/${partesData[1]}/${partesData[0]}`;

            proximo.innerHTML = `
                <strong>${treino.horario}</strong>
                <span>${dataFormatada}</span>
            `;
        } else {
            proximo.innerHTML = "--";
        }
    }
}

async function verInscritos(id) {
    try {
        const resposta = await fetch(`${API_TREINOS}/${id}/inscritos`, {
            method: "GET",
            credentials: "include"
        });

        const alunos = await resposta.json();

        if (!resposta.ok) {
            alert(alunos.mensagem || "Erro ao carregar alunos.");
            return;
        }

        if (alunos.length === 0) {
            alert("Ainda não há alunos inscritos neste treino.");
            return;
        }

        let mensagem = "ALUNOS INSCRITOS:\n\n";

        alunos.forEach(aluno => {
            mensagem += `${aluno.nome}\n`;
            mensagem += `Matrícula: ${aluno.matricula}\n`;
            mensagem += `Presença: ${aluno.presente ? "Presente" : "Não registrada"}\n\n`;
        });

        alert(mensagem);

    } catch (erro) {
        console.error("Erro ao buscar inscritos:", erro);
        alert("Não foi possível carregar os alunos.");
    }
}

// Iniciar página
carregarTreinosProfessor();
