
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

// Mesmo lápis (SVG) usado na edição de horários fixos (js/modal.js)
const ICONE_LAPIS_TREINO = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>';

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
                idHorario: Number(h.id),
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
        const [resTreinos, resHorarios, resCancelamentos] = await Promise.all([
    fetch(API_AGENDA, { credentials: "include" }),
    fetch(`${API_AGENDA}/horarios`, { credentials: "include" }),
    fetch(`${API_AGENDA}/horarios/cancelamentos`, { credentials: "include" })
]);

const [treinos, horarios, cancelamentos] = await Promise.all([
    resTreinos.json(),
    resHorarios.json(),
    resCancelamentos.json()
]);
        if (!resTreinos.ok || !resHorarios.ok || !resCancelamentos.ok) {    
            throw new Error(
                cancelamentos.mensagem ||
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
        const mapaCancelamentos = new Map(
    cancelamentos.map(c => [
        `${Number(c.idHorario)}_${c.data}`,
        c
    ])
);

const treinosFixos = gerarAgendaFixa(horarios, agora, limite)
    .map(treino => {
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

        // Agrupar por modalidade; a cronologia é preservada dentro de cada grupo.
        const agenda = [...treinosEspecificos, ...treinosFixos].sort((a, b) => a.dataHora - b.dataHora);
        const grupos = new Map();
        agenda.forEach(t => {
            const nome = t.esporte || "Outros";
            if (!grupos.has(nome)) grupos.set(nome, []);
            grupos.get(nome).push(t);
        });

        lista.innerHTML = grupos.size ? [...grupos].sort(([a], [b]) => a.localeCompare(b, "pt-BR")).map(([modalidade, itens]) => `
            <section class="treinos-modalidade">
                <h3 class="treinos-modalidade-titulo">${escaparAgenda(modalidade)}</h3>
                <div class="treinos-modalidade-lista">
                    ${itens.map(t => {
                        const cancelado = Number(t.cancelado) === 1 || t.cancelado === true;
                        const data = t.dataHora;
                        const diaSemana = data.toLocaleDateString("pt-BR", { weekday: "long" });
                        
const professorCancelamento =
    t.nomeProfessorCancelamento || t.nome_professor || "Professor";

const detalhes = cancelado
    ? `
        <p class="mensagem-cancelado">
            Treino cancelado pelo professor: ${escaparAgenda(professorCancelamento)}
        </p>
        ${t.motivoCancelamento
            ? `<p class="comentario-treino">Motivo: ${escaparAgenda(t.motivoCancelamento)}</p>`
            : ""}
    `
    : `${t.tipo === "fixo"
        ? `<p>🕒 ${escaparAgenda(t.horario)}</p>${t.grupo ? `<p>👥 ${escaparAgenda(t.grupo)}</p>` : ""}${t.local ? `<p>📍 ${escaparAgenda(t.local)}</p>` : ""}<span class="available">Horário semanal</span>`
        : `<p>🕒 ${escaparAgenda(t.horario)}</p><span class="available">Treino programado</span>`}
        ${t.comentario ? `<p class="comentario-treino">💬 ${escaparAgenda(t.comentario)}</p>` : ""}`;

                        if (t.tipo === "avulso") {
                            window.comentariosAgenda = window.comentariosAgenda || {};
                            window.comentariosAgenda[Number(t.id)] = t.comentario || "";
                        }
                        // Só o professor dono do treino pode editar/cancelar (a API também confere)
                        const podeGerenciar = t.tipo === "avulso" && !cancelado && Number(t.meu) === 1;
                        const rotuloData = `${escaparAgenda(t.esporte)}, ${String(data.getDate()).padStart(2,"0")}/${String(data.getMonth()+1).padStart(2,"0")}`;
                        
const acoes = podeGerenciar ? `
    <div class="acoes-treino-card">
        <button type="button" class="btn-editar" title="Editar treino"
            onclick="editarTreinoAgenda(${Number(t.id)}, '${escaparAgenda(t.data)}', '${escaparAgenda(String(t.horario).slice(0,5))}')">
            ${ICONE_LAPIS_TREINO}
        </button>
        <button type="button" class="btn-excluir-horario" title="Cancelar treino"
            onclick="excluirTreino(${Number(t.id)})">🗑️</button>
    </div>` : t.tipo === "fixo" && !cancelado ? `
    <div class="acoes-treino-card">
        <button type="button"
            class="btn-excluir-horario"
            title="Cancelar este horário"
            aria-label="Cancelar treino de ${rotuloData}"
            onclick="cancelarHorarioFixo(${Number(t.idHorario)}, '${escaparAgenda(t.data)}')">
            🗑️
        </button>
    </div>` : "";

                        return `<article class="training ${cancelado ? "training-cancelado" : ""}">
                            <div class="date"><strong>${String(data.getDate()).padStart(2,"0")}</strong><span>${String(data.getMonth()+1).padStart(2,"0")}</span></div>
                            <div class="training-info"><span class="training-dia">${escaparAgenda(diaSemana)}</span>${detalhes}</div>
                            ${acoes}
                        </article>`;
                    }).join("")}
                </div>
            </section>`).join("") : "<p>Nenhuma atividade programada para os próximos 7 dias.</p>";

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
    if (!confirm("Cancelar este treino? Os alunos verão \"Treino cancelado pelo professor\" na data dele.")) return;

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

async function cancelarHorarioFixo(idHorario, data) {
    if (!confirm("Deseja cancelar este treino?")) return;

    const motivo = prompt("Informe o motivo do cancelamento (opcional):");

    if (motivo === null) return;

    if (motivo.trim().length > 500) {
        alert("O motivo deve ter no máximo 500 caracteres.");
        return;
    }

    try {
        const resposta = await fetch(
            `${API_AGENDA}/horarios/${idHorario}/cancelar`,
            {
                method: "POST",
                credentials: "include",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    data,
                    motivo: motivo.trim()
                })
            }
        );

        const dados = await resposta.json();

        if (!resposta.ok) {
            throw new Error(dados.mensagem || "Erro ao cancelar treino.");
        }

        alert(dados.mensagem);
        carregarAgendaProfessor();

    } catch (erro) {
        alert(erro.message);
    }
}


// Modal de edição exclusivo do treino com data específica.
function obterModalEdicaoTreinoAgenda() {
    let modal = document.getElementById("modalTreinoEspecifico");
    if (modal) return modal;
    modal = document.createElement("div");
    modal.id = "modalTreinoEspecifico";
    modal.className = "modal-treino-overlay";
    modal.innerHTML = `<form class="modal-treino-card" id="formTreinoEspecifico" role="dialog" aria-modal="true" aria-labelledby="tituloTreinoEspecifico">
        <div class="modal-treino-topo"><div><span>GERENCIAR TREINO</span><h3 id="tituloTreinoEspecifico">Editar treino</h3></div><button type="button" class="modal-treino-fechar" onclick="fecharEdicaoTreinoAgenda()" aria-label="Fechar">×</button></div>
        <label for="edicaoDataTreino">Data</label><input id="edicaoDataTreino" type="date" required>
        <label for="edicaoHorarioTreino">Horário</label><input id="edicaoHorarioTreino" type="time" required>
        <label for="edicaoComentarioTreino">Adicionar comentário</label><textarea id="edicaoComentarioTreino" rows="3" maxlength="500" placeholder="Ex.: trazer garrafa de água..."></textarea>
        <div class="modal-treino-acoes"><button type="button" class="btn-modal-secundario" onclick="fecharEdicaoTreinoAgenda()">Cancelar</button><button type="submit" class="btn-modal-principal">Salvar alterações</button></div>
    </form>`;
    document.body.appendChild(modal);
    modal.addEventListener("click", e => { if (e.target === modal) fecharEdicaoTreinoAgenda(); });
    modal.querySelector("form").addEventListener("submit", salvarEdicaoTreinoAgenda);
    document.addEventListener("keydown", e => { if (e.key === "Escape") fecharEdicaoTreinoAgenda(); });
    return modal;
}
let treinoAgendaEmEdicao = null;
function editarTreinoAgenda(id, data, horario) {
    treinoAgendaEmEdicao = id;
    const modal = obterModalEdicaoTreinoAgenda();
    modal.querySelector("#edicaoDataTreino").value = data;
    modal.querySelector("#edicaoHorarioTreino").value = horario;
    modal.querySelector("#edicaoComentarioTreino").value = window.comentariosAgenda?.[id] || "";
    modal.classList.add("aberto");
    modal.querySelector("#edicaoComentarioTreino").focus();
}
function fecharEdicaoTreinoAgenda() {
    document.getElementById("modalTreinoEspecifico")?.classList.remove("aberto");
    treinoAgendaEmEdicao = null;
}
async function salvarEdicaoTreinoAgenda(event) {
    event.preventDefault();
    const botao = event.currentTarget.querySelector('[type="submit"]');
    botao.disabled = true;
    try {
        const resposta = await fetch(`${API_AGENDA}/${treinoAgendaEmEdicao}`, {
            method: "PUT", credentials: "include", headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ data: document.getElementById("edicaoDataTreino").value, horario: document.getElementById("edicaoHorarioTreino").value, comentario: document.getElementById("edicaoComentarioTreino").value })
        });
        const dados = await resposta.json();
        if (!resposta.ok) throw new Error(dados.mensagem || "Não foi possível salvar as alterações.");
        fecharEdicaoTreinoAgenda();
        alert(dados.mensagem);
        carregarAgendaProfessor();
    } catch (erro) { alert(erro.message); }
    finally { botao.disabled = false; }
}

// Atualizar a agenda ao abrir a página
carregarAgendaProfessor();
