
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

// Gerar as próximas ocorrências dos horários fixos
function gerarProximosHorarios(horarios) {
    const agora = new Date();

    const dias = {
        "Domingo": 0,
        "Segunda-feira": 1,
        "Terça-feira": 2,
        "Quarta-feira": 3,
        "Quinta-feira": 4,
        "Sexta-feira": 5,
        "Sábado": 6
    };

    const formatarData = data => {
        const ano = data.getFullYear();
        const mes = String(data.getMonth() + 1).padStart(2, "0");
        const dia = String(data.getDate()).padStart(2, "0");

        return `${ano}-${mes}-${dia}`;
    };

    const ocorrencias = [];

    horarios.forEach(h => {
        const diaSemana = dias[h.dia];

        if (diaSemana === undefined) return;

        for (let i = 0; i < 7; i++) {
            const data = new Date(
                agora.getFullYear(),
                agora.getMonth(),
                agora.getDate() + i
            );

            if (data.getDay() !== diaSemana) continue;

            const inicio = String(h.inicio).slice(0, 5);
            const partes = inicio.split(":").map(Number);
            const minutosTreino = partes[0] * 60 + partes[1];
            const minutosAgora = agora.getHours() * 60 + agora.getMinutes();

            if (i === 0 && minutosTreino <= minutosAgora) continue;

            ocorrencias.push({
                id: `fixo-${h.id}-${formatarData(data)}`,
                tipo: "fixo",
                esporte: h.esporte,
                data: formatarData(data),
                horario: h.fim
                    ? `${inicio} às ${String(h.fim).slice(0, 5)}`
                    : inicio,
                grupo: h.grupo,
                local: h.local,
                inscrito: false
            });
        }
    });

    return ocorrencias;
}
// Carregar treinos e horários fixos
async function carregarTreinos() {
    const lista = document.getElementById("listaTreinos");

    lista.innerHTML = "<p>Carregando treinos...</p>";

    try {
        const [respostaTreinos, respostaHorarios] = await Promise.all([
            fetch("/api/aluno/treinos", {
                credentials: "include"
            }),
            fetch("/api/aluno/horarios", {
                credentials: "include"
            })
        ]);

        if (!respostaTreinos.ok || !respostaHorarios.ok) {
            throw new Error("Não foi possível carregar os treinos.");
        }

        const [treinosData, horariosFixos] = await Promise.all([
            respostaTreinos.json(),
            respostaHorarios.json()
        ]);

        // Treinos com data específica
        const treinosEspecificos = treinosData.map(treino => ({
            ...treino,
            tipo: "avulso"
        }));

        // Ocorrências dos horários semanais nos próximos 7 dias
        const treinosFixos = gerarProximosHorarios(horariosFixos);

        // Junta tudo e ordena por data e horário
        treinosAluno = [
            ...treinosEspecificos,
            ...treinosFixos
        ].sort((a, b) =>
            a.data.localeCompare(b.data) ||
            a.horario.localeCompare(b.horario)
        );

        lista.innerHTML = "";

        if (treinosAluno.length === 0) {
            lista.innerHTML = "<p>Nenhum treino disponível nos próximos 7 dias.</p>";
        }

        treinosAluno.forEach(treino => {
            const data = treino.data.split("-");

            const informacoesExtras = treino.tipo === "fixo"
                ? `
                    ${treino.grupo ? `<p>👥 ${treino.grupo}</p>` : ""}
                    ${treino.local ? `<p>📍 ${treino.local}</p>` : ""}
                `
                : `
                    <p>🏆 ${treino.nome_professor || "Professor"}</p>
                `;

            const acao = `
    <div class="available">
        ${treino.tipo === "fixo" ? "Horário semanal" : "Treino programado"}
    </div>
`;

            lista.innerHTML += `
                <div class="training">

                    <div class="date">
                        <strong>${data[2]}</strong>
                        <span>${data[1]}</span>
                    </div>

                    <div class="training-info">
                        <h3>${treino.esporte}</h3>
                        <p>🕒 ${treino.horario}</p>
                        ${informacoesExtras}
                    </div>

                    ${acao}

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
        const resposta = await fetch(`/api/aluno/inscrever/${id}`, {
            method: "POST",
            credentials: "include"
        });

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
