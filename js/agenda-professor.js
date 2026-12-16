
const API_AGENDA = "/api/treinos";

// Converter data e horário em uma data local
function criarDataHora(data, horario) {
    const [ano, mes, dia] = data.split("-").map(Number);
    const [hora, minuto] = horario.slice(0, 5).split(":").map(Number);

    return new Date(ano, mes - 1, dia, hora, minuto);
}

// Mesmo lápis (SVG) usado na edição de horários fixos (js/modal.js)
const ICONE_LAPIS_TREINO = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>';

// Treinos exibidos agora, por chave, para o modal de edição preencher os campos
const ocorrenciasAgenda = new Map();

// Montar as próximas ocorrências dos horários fixos
// (aplicando as edições feitas pelo professor para cada data)
function gerarAgendaFixa(horarios, agora, limite, mapaAjustes) {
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

            const ajuste = mapaAjustes.get(`${Number(h.id)}_${dataISO}`);
            const inicio = String(ajuste?.inicio || h.inicio).slice(0, 5);
            const fim = ajuste ? ajuste.fim : h.fim;
            const dataHora = criarDataHora(dataISO, inicio);

            if (dataHora < agora || dataHora >= limite) continue;

            ocorrencias.push({
                tipo: "fixo",
                idHorario: Number(h.id),
                esporte: h.esporte,
                data: dataISO,
                dataHora,
                inicio,
                fim: fim ? String(fim).slice(0, 5) : "",
                horario: fim
                    ? `${inicio} às ${String(fim).slice(0, 5)}`
                    : inicio,
                grupo: h.grupo,
                local: ajuste?.local || h.local,
                comentario: ajuste?.comentario || ""
            });
        }
    });

    return ocorrencias;
}

// Botões do card: lápis (editar) e lixeira (cancelar), os mesmos da edição de horários fixos
function acoesDoTreino(chave, t) {
    const rotulo = `${t.esporte}, ${TreinosCards.partesDaData(t.data).dia}/${String(TreinosCards.partesDaData(t.data).mes).padStart(2, "0")}`;

    return `<div class="acoes-treino-card">
        <button type="button" class="btn-editar" data-acao="editar" data-chave="${chave}"
            title="Editar treino" aria-label="Editar treino de ${TreinosCards.escapar(rotulo)}">${ICONE_LAPIS_TREINO}</button>
        <button type="button" class="btn-excluir-horario" data-acao="cancelar" data-chave="${chave}"
            title="Cancelar treino" aria-label="Cancelar treino de ${TreinosCards.escapar(rotulo)}">${ICONES.lixeira}</button>
    </div>`;
}

// Carregar treinos e horários fixos
async function carregarAgendaProfessor() {
    const lista = document.getElementById("listaTreinos");

    if (!lista) return;

    lista.innerHTML = "<p>Carregando próximos treinos...</p>";

    try {
        const [resTreinos, resHorarios, resCancelamentos, ajustes] = await Promise.all([
            fetch(API_AGENDA, { credentials: "include" }),
            fetch(`${API_AGENDA}/horarios`, { credentials: "include" }),
            fetch(`${API_AGENDA}/horarios/cancelamentos`, { credentials: "include" }),
            // Edições por data: se falharem, os treinos aparecem sem elas
            fetch(`${API_AGENDA}/horarios/ajustes`, { credentials: "include" })
                .then(r => r.ok ? r.json() : [])
                .catch(() => [])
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

        // Treinos cadastrados com data específica (os cancelados continuam na lista)
        const treinosEspecificos = treinos
            .map(t => ({
                ...t,
                tipo: "avulso",
                dataHora: criarDataHora(t.data, t.horario),
                professor: t.nome_professor || "Professor"
            }))
            .filter(t => t.dataHora >= agora && t.dataHora < limite);

        // Horários semanais transformados em datas reais
        const mapaCancelamentos = new Map(
            cancelamentos.map(c => [`${Number(c.idHorario)}_${c.data}`, c])
        );
        const mapaAjustes = new Map(
            ajustes.map(a => [`${Number(a.idHorario)}_${a.data}`, a])
        );

        const treinosFixos = gerarAgendaFixa(horarios, agora, limite, mapaAjustes)
            .map(treino => mapaCancelamentos.has(`${treino.idHorario}_${treino.data}`)
                ? { ...treino, cancelado: true }
                : treino);

        ocorrenciasAgenda.clear();

        const agenda = [...treinosEspecificos, ...treinosFixos].map(t => {
            const cancelado = Number(t.cancelado) === 1 || t.cancelado === true;
            const chave = t.tipo === "avulso"
                ? `avulso-${Number(t.id)}`
                : `fixo-${t.idHorario}-${t.data}`;

            ocorrenciasAgenda.set(chave, t);

            // Treino avulso: só o professor dono pode editar/cancelar (a API também confere)
            const podeGerenciar = !cancelado &&
                (t.tipo === "fixo" || Number(t.meu) === 1);

            return { ...t, chave, acoes: podeGerenciar ? acoesDoTreino(chave, t) : "" };
        });

        // O card é desenhado em js/treinos-cards.js (o mesmo da visão do aluno)
        lista.innerHTML = TreinosCards.listaAgrupada(
            agenda,
            "Nenhuma atividade programada para os próximos 7 dias."
        );

    } catch (erro) {
        console.error("Erro ao carregar agenda do professor:", erro);
        lista.innerHTML = "<p>Não foi possível carregar os próximos treinos.</p>";
    }
}

// Cliques nos botões dos cards (um só listener para a lista inteira)
document.getElementById("listaTreinos")?.addEventListener("click", evento => {
    const botao = evento.target.closest("button[data-acao]");

    if (!botao) return;

    const treino = ocorrenciasAgenda.get(botao.dataset.chave);

    if (!treino) return;

    if (botao.dataset.acao === "editar") {
        abrirEdicaoTreinoAgenda(treino);
    } else if (treino.tipo === "avulso") {
        excluirTreino(Number(treino.id));
    } else {
        cancelarHorarioFixo(treino.idHorario, treino.data);
    }
});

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

// Cancelar um treino com data específica (o card fica na lista como "cancelado")
async function excluirTreino(id) {
    if (!confirm("Cancelar este treino? Os alunos verão \"Treino cancelado pelo professor\" na data dele.")) return;

    try {
        const resposta = await fetch(`${API_AGENDA}/${id}`, {
            method: "DELETE",
            credentials: "include"
        });

        const dados = await resposta.json();

        if (!resposta.ok) {
            throw new Error(dados.mensagem || "Erro ao cancelar treino.");
        }

        carregarAgendaProfessor();

    } catch (erro) {
        alert(erro.message);
    }
}

// Cancelar apenas esta data de um horário semanal
async function cancelarHorarioFixo(idHorario, data) {
    if (!confirm("Cancelar este treino? Os alunos verão \"Treino cancelado pelo professor\" na data dele.")) return;

    try {
        const resposta = await fetch(
            `${API_AGENDA}/horarios/${idHorario}/cancelar`,
            {
                method: "POST",
                credentials: "include",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({ data })
            }
        );

        const dados = await resposta.json();

        if (!resposta.ok) {
            throw new Error(dados.mensagem || "Erro ao cancelar treino.");
        }

        carregarAgendaProfessor();

    } catch (erro) {
        alert(erro.message);
    }
}


/* =========================
   MODAL DE EDIÇÃO DE UM TREINO
   - Treino com data específica: data, horário e comentário.
   - Ocorrência de horário semanal: horário, local e comentário
     (vale só para aquele dia; o horário fixo não muda).
   ========================= */
let treinoAgendaEmEdicao = null;

function obterModalEdicaoTreinoAgenda() {
    let modal = document.getElementById("modalTreinoEspecifico");
    if (modal) return modal;

    modal = document.createElement("div");
    modal.id = "modalTreinoEspecifico";
    modal.className = "modal-treino-overlay";
    modal.innerHTML = `<form class="modal-treino-card" id="formTreinoEspecifico" role="dialog" aria-modal="true" aria-labelledby="tituloTreinoEspecifico">
        <div class="modal-treino-topo">
            <div><span id="contextoTreinoEspecifico">GERENCIAR TREINO</span><h3 id="tituloTreinoEspecifico">Editar treino</h3></div>
            <button type="button" class="modal-treino-fechar" onclick="fecharEdicaoTreinoAgenda()" aria-label="Fechar">×</button>
        </div>
        <div id="camposAvulso">
            <label for="edicaoDataTreino">Data</label><input id="edicaoDataTreino" type="date">
        </div>
        <label for="edicaoHorarioTreino" id="rotuloHorarioTreino">Horário</label><input id="edicaoHorarioTreino" type="time" required>
        <div id="camposFixo">
            <label for="edicaoFimTreino">Término (opcional)</label><input id="edicaoFimTreino" type="time">
            <label for="edicaoLocalTreino">Local</label><select id="edicaoLocalTreino"></select>
        </div>
        <label for="edicaoComentarioTreino">Adicionar comentário</label>
        <textarea id="edicaoComentarioTreino" rows="3" maxlength="500" placeholder="Ex.: trazer garrafa de água, foco em fundamentos..."></textarea>
        <div class="modal-treino-acoes"><button type="button" class="btn-modal-secundario" onclick="fecharEdicaoTreinoAgenda()">Cancelar</button><button type="submit" class="btn-modal-principal">Salvar alterações</button></div>
    </form>`;

    document.body.appendChild(modal);
    modal.addEventListener("click", e => { if (e.target === modal) fecharEdicaoTreinoAgenda(); });
    modal.querySelector("form").addEventListener("submit", salvarEdicaoTreinoAgenda);
    document.addEventListener("keydown", e => { if (e.key === "Escape") fecharEdicaoTreinoAgenda(); });

    return modal;
}

// Locais permitidos: os mesmos da edição de horários fixos (select da página)
function preencherLocaisEdicao(select, atual) {
    const origem = [...document.querySelectorAll("#campoLocalTreino option")]
        .map(o => o.value).filter(Boolean);
    const locais = origem.length ? origem : [];

    if (atual && !locais.includes(atual)) locais.unshift(atual);

    select.innerHTML = '<option value="">Sem local definido</option>' +
        locais.map(l => `<option value="${TreinosCards.escapar(l)}">${TreinosCards.escapar(l)}</option>`).join("");
    select.value = atual || "";
}

function abrirEdicaoTreinoAgenda(treino) {
    treinoAgendaEmEdicao = treino;

    const modal = obterModalEdicaoTreinoAgenda();
    const ehFixo = treino.tipo === "fixo";
    const d = TreinosCards.partesDaData(treino.data);

    modal.querySelector("#contextoTreinoEspecifico").textContent =
        `${treino.esporte}`.toUpperCase();
    modal.querySelector("#tituloTreinoEspecifico").textContent =
        `${d.diaSemana}, ${d.dia} de ${d.mesNome}`;

    modal.querySelector("#camposAvulso").hidden = ehFixo;
    modal.querySelector("#camposFixo").hidden = !ehFixo;
    modal.querySelector("#edicaoDataTreino").required = !ehFixo;
    modal.querySelector("#rotuloHorarioTreino").textContent = ehFixo ? "Início" : "Horário";

    modal.querySelector("#edicaoDataTreino").value = treino.data;
    modal.querySelector("#edicaoHorarioTreino").value =
        ehFixo ? treino.inicio : String(treino.horario).slice(0, 5);
    modal.querySelector("#edicaoFimTreino").value = ehFixo ? treino.fim : "";
    preencherLocaisEdicao(modal.querySelector("#edicaoLocalTreino"), ehFixo ? treino.local : "");
    modal.querySelector("#edicaoComentarioTreino").value = treino.comentario || "";

    modal.classList.add("aberto");
    modal.querySelector("#edicaoComentarioTreino").focus();
}

function fecharEdicaoTreinoAgenda() {
    document.getElementById("modalTreinoEspecifico")?.classList.remove("aberto");
    treinoAgendaEmEdicao = null;
}

async function salvarEdicaoTreinoAgenda(event) {
    event.preventDefault();

    const treino = treinoAgendaEmEdicao;
    if (!treino) return;

    const valor = id => document.getElementById(id).value;
    const botao = event.currentTarget.querySelector('[type="submit"]');
    botao.disabled = true;

    try {
        const ehFixo = treino.tipo === "fixo";

        const resposta = ehFixo
            ? await fetch(`${API_AGENDA}/horarios/${treino.idHorario}/ocorrencia`, {
                method: "PUT", credentials: "include", headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    data: treino.data,
                    inicio: valor("edicaoHorarioTreino"),
                    fim: valor("edicaoFimTreino"),
                    local: valor("edicaoLocalTreino"),
                    comentario: valor("edicaoComentarioTreino")
                })
            })
            : await fetch(`${API_AGENDA}/${Number(treino.id)}`, {
                method: "PUT", credentials: "include", headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    data: valor("edicaoDataTreino"),
                    horario: valor("edicaoHorarioTreino"),
                    comentario: valor("edicaoComentarioTreino")
                })
            });

        const dados = await resposta.json();

        if (!resposta.ok) throw new Error(dados.mensagem || "Não foi possível salvar as alterações.");

        fecharEdicaoTreinoAgenda();
        carregarAgendaProfessor();

    } catch (erro) {
        alert(erro.message);
    } finally {
        botao.disabled = false;
    }
}

// Atualizar a agenda ao abrir a página
carregarAgendaProfessor();
