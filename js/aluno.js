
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

// Treino cancelado pelo professor (o banco devolve 0/1)
const treinoCancelado = treino => Number(treino.cancelado) === 1 || treino.cancelado === true;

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
                idHorario: Number(h.id),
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
        const [respostaTreinos, respostaHorarios, respostaCancelamentos] = await Promise.all([
    fetch("/api/aluno/treinos", {
        credentials: "include"
    }),
    fetch("/api/aluno/horarios", {
        credentials: "include"
    }),
    fetch("/api/aluno/horarios/cancelamentos", {
        credentials: "include"
    })
]);

if (!respostaTreinos.ok || !respostaHorarios.ok || !respostaCancelamentos.ok) {
    throw new Error("Não foi possível carregar os treinos.");
}

const [treinosData, horariosFixos, cancelamentos] = await Promise.all([
    respostaTreinos.json(),
    respostaHorarios.json(),
    respostaCancelamentos.json()
]);

        // Treinos com data específica
        const treinosEspecificos = treinosData.map(treino => ({
            ...treino,
            tipo: "avulso"
        }));

        // Ocorrências dos horários semanais nos próximos 7 dias
        const mapaCancelamentos = new Map(
    cancelamentos.map(c => [
        `${Number(c.idHorario)}_${c.data}`,
        c
    ])
);

const treinosFixos = gerarProximosHorarios(horariosFixos).map(treino => {
    const cancelamento = mapaCancelamentos.get(
        `${treino.idHorario}_${treino.data}`
    );

    if (!cancelamento) return treino;

    return {
        ...treino,
        cancelado: true,
        nomeProfessorCancelamento: cancelamento.nomeProfessor,
        motivoCancelamento: cancelamento.motivo
    };
});

        // Agrupa por modalidade e mantém a ordem cronológica dentro de cada grupo.
        treinosAluno = [...treinosEspecificos, ...treinosFixos].sort((a, b) =>
            a.data.localeCompare(b.data) || String(a.horario).localeCompare(String(b.horario))
        );

        const diasSemana = ["Domingo", "Segunda-feira", "Terça-feira", "Quarta-feira", "Quinta-feira", "Sexta-feira", "Sábado"];
        const escapar = valor => String(valor ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
        const grupos = new Map();
        treinosAluno.forEach(t => {
            const nome = t.esporte || "Outros";
            if (!grupos.has(nome)) grupos.set(nome, []);
            grupos.get(nome).push(t);
        });

        lista.innerHTML = grupos.size ? [...grupos].sort(([a], [b]) => a.localeCompare(b, "pt-BR")).map(([modalidade, treinos]) => `
            <section class="treinos-modalidade">
                <h3 class="treinos-modalidade-titulo">${escapar(modalidade)}</h3>
                <div class="treinos-modalidade-lista">
                    ${treinos.map(treino => {
                        const [ano, mes, dia] = treino.data.split("-").map(Number);
                        const dataLocal = new Date(ano, mes - 1, dia);
                        const cancelado = treinoCancelado(treino);
                        const extras = treino.tipo === "fixo"
                            ? `${treino.grupo ? `<p>👥 ${escapar(treino.grupo)}</p>` : ""}${treino.local ? `<p>📍 ${escapar(treino.local)}</p>` : ""}`
                            : `<p>🏆 ${escapar(treino.nome_professor || "Professor")}</p>`;
                        return `<article class="training ${cancelado ? "training-cancelado" : ""}">
                            <div class="date"><strong>${String(dia).padStart(2,"0")}</strong><span>${String(mes).padStart(2,"0")}</span></div>
                            <div class="training-info">
                                <span class="training-dia">${diasSemana[dataLocal.getDay()]}</span>
                                ${cancelado
    ? `<p class="mensagem-cancelado">
        Treino cancelado pelo professor${treino.nomeProfessorCancelamento ? `: ${escapar(treino.nomeProfessorCancelamento)}` : ""}
       </p>
       ${treino.motivoCancelamento ? `<p class="comentario-treino">Motivo: ${escapar(treino.motivoCancelamento)}</p>` : ""}`
    : `<p>🕒 ${escapar(treino.horario)}</p>${extras}${treino.comentario ? `<p class="comentario-treino">💬 ${escapar(treino.comentario)}</p>` : ""}`}
                            </div>
                            ${!cancelado ? `<span class="available">${treino.tipo === "fixo" ? "Horário semanal" : "Treino programado"}</span>` : ""}
                        </article>`;
                    }).join("")}
                </div>
            </section>`).join("") : "<p>Nenhum treino disponível nos próximos 7 dias.</p>";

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
        const [ano, mes, dia] = treino.data.split("-").map(Number);
        const dataLocal = new Date(ano, mes - 1, dia);
        const cancelado = treinoCancelado(treino);
        area.innerHTML += `
            <div class="treino-card ${cancelado ? "training-cancelado" : ""}">
                <h4>${treino.esporte}</h4>
                <div class="info-treino">
                    📅 ${String(dia).padStart(2,"0")}/${String(mes).padStart(2,"0")} · ${["Domingo", "Segunda-feira", "Terça-feira", "Quarta-feira", "Quinta-feira", "Sexta-feira", "Sábado"][dataLocal.getDay()]}
                    ${cancelado ? `<p class="mensagem-cancelado">Treino cancelado pelo professor</p>` : `<br>🕒 ${treino.horario}`}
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

    // Treinos cancelados continuam no calendário, mas não contam nos números
    const ativos = treinosAluno.filter(treino => !treinoCancelado(treino));
    const meusTreinos = ativos.filter(treino => treino.inscrito);

    if (contadorMeus) {
        contadorMeus.textContent = meusTreinos.length;
    }

    if (contadorDisponiveis) {
        contadorDisponiveis.textContent = ativos.length;
    }

    if (proximo) {
        proximo.textContent = ativos.length > 0
            ? String(ativos[0].horario).slice(0, 5)
            : "--:--";
    }
}

carregarTreinos();
