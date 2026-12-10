
const API_AGENDA = "/api/treinos";

// Converter data e horário em uma data local
function criarDataHora(data, horario) {
    const [ano, mes, dia] = data.split("-").map(Number);
    const [hora, minuto] = horario.slice(0, 5).split(":").map(Number);

    return new Date(ano, mes - 1, dia, hora, minuto);
}

// Evitar interpretar dados do banco como HTML
function escaparAgenda(valor) {
    return String(valor ?? "").replace(/[&<>"']/g, caractere => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[caractere]);
}

// Montar as próximas ocorrências dos horários fixos
function gerarAgendaFixa(horarios, agora, limite) {
    const dias = {
        "Domingo": 0,
        "Segunda-feira": 1,
        "Terça-feira": 2,
        "Quarta-feira": 3,
        "Quinta-feira": 4,
        "Sexta-feira": 5,
        "Sábado": 6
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

            const dataISO = [
                data.getFullYear(),
                String(data.getMonth() + 1).padStart(2, "0"),
                String(data.getDate()).padStart(2, "0")
            ].join("-");

            const dataHora = criarDataHora(dataISO, h.inicio);

            if (dataHora < agora || dataHora >= limite) continue;

            ocorrencias.push({
                tipo: "fixo",
                esporte: h.esporte,
                data: dataISO,
                dataHora,
                horario: h.fim
                    ? `${h.inicio.slice(0, 5)} às ${h.fim.slice(0, 5)}`
                    : h.inicio.slice(0, 5),
                grupo: h.grupo,
                local: h.local
            });
        }
    });

    return ocorrencias;
}

// Carregar treinos e horários fixos
async function carregarAgendaProfessor() {
    const lista = document.getElementById("listaTreinos");

    if (!lista) return;

    lista.innerHTML = "<p>Carregando próximos treinos...</p>";

    try {
        const [resTreinos, resHorarios] = await Promise.all([
            fetch(API_AGENDA, {
                credentials: "include"
            }),
            fetch(`${API_AGENDA}/horarios`, {
                credentials: "include"
            })
        ]);

        const [treinos, horarios] = await Promise.all([
            resTreinos.json(),
            resHorarios.json()
        ]);

        if (!resTreinos.ok || !resHorarios.ok) {
            throw new Error(
                treinos.mensagem ||
                horarios.mensagem ||
                "Erro ao carregar a agenda."
            );
        }

        const agora = new Date();
        const limite = new Date(agora.getTime() + 7 * 24 * 60 * 60 * 1000);

        // Treinos cadastrados com data específica
        const treinosEspecificos = treinos
            .map(t => ({
                ...t,
                tipo: "avulso",
                dataHora: criarDataHora(t.data, t.horario)
            }))
            .filter(t => t.dataHora >= agora && t.dataHora < limite);

        // Horários semanais transformados em datas reais
        const treinosFixos = gerarAgendaFixa(horarios, agora, limite);

        // Juntar e ordenar tudo
        const agenda = [
            ...treinosEspecificos,
            ...treinosFixos
        ].sort((a, b) => a.dataHora - b.dataHora);

        lista.innerHTML = "";

        if (agenda.length === 0) {
            lista.innerHTML =
                "<p>Nenhuma atividade programada para os próximos 7 dias.</p>";
            return;
        }

        agenda.forEach(treino => {
            const dataFormatada = treino.dataHora.toLocaleDateString("pt-BR");

            const detalhes = treino.tipo === "fixo"
    ? `
        ${treino.grupo ? `<p>👥 ${escaparAgenda(treino.grupo)}</p>` : ""}
        ${treino.local ? `<p>📍 ${escaparAgenda(treino.local)}</p>` : ""}
        <span class="available">Horário semanal</span>
    `
    : `
        <span class="available">Treino programado</span>
    `;

            lista.innerHTML += `
                <div class="training">
                    <div class="date">
                        <strong>${String(treino.dataHora.getDate()).padStart(2, "0")}</strong>
                        <span>${String(treino.dataHora.getMonth() + 1).padStart(2, "0")}</span>
                    </div>

                    <div class="training-info">
                        <h3>${escaparAgenda(treino.esporte)}</h3>
                        <p>📅 ${dataFormatada}</p>
                        <p>🕒 ${escaparAgenda(treino.horario)}</p>
                        ${detalhes}
                    </div>
                </div>
            `;
        });

    } catch (erro) {
        console.error("Erro ao carregar agenda do professor:", erro);
        lista.innerHTML = "<p>Não foi possível carregar os próximos treinos.</p>";
    }
}

// Consultar inscritos de um treino
async function verInscritos(id) {
    try {
        const resposta = await fetch(`${API_AGENDA}/${id}/inscritos`, {
            credentials: "include"
        });

        const alunos = await resposta.json();

        if (!resposta.ok) {
            throw new Error(alunos.mensagem || "Erro ao carregar inscritos.");
        }

        if (alunos.length === 0) {
            alert("Ainda não há alunos inscritos.");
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
        alert(erro.message);
    }
}

// Excluir um treino com data específica
async function excluirTreino(id) {
    if (!confirm("Tem certeza que deseja excluir este treino?")) return;

    try {
        const resposta = await fetch(`${API_AGENDA}/${id}`, {
            method: "DELETE",
            credentials: "include"
        });

        const dados = await resposta.json();

        if (!resposta.ok) {
            throw new Error(dados.mensagem || "Erro ao excluir treino.");
        }

        alert(dados.mensagem);
        carregarAgendaProfessor();

    } catch (erro) {
        alert(erro.message);
    }
}

// Atualizar a agenda ao abrir a página
carregarAgendaProfessor();
