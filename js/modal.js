// Horários fixos de cada modalidade.
// Cada linha tem: id (mesma ordem de horario_fixo em banco_login.sql), dia,
// inicio, fim (null = sem horário de término) e, opcionalmente, local próprio.
// Quando a linha não tem "local", vale o local da modalidade.
const modalidades = {
    futebol: {
        nome: "Futebol Society",
        icone: ICONES.campo,
        horarios: []
    },
    natacao: {
        nome: "Natação",
        icone: ICONES.natacao,
        horarios: []
    },
    atletismo: {
        nome: "Atletismo",
        icone: ICONES.atletismo,
        horarios: []
    },
    basquete: {
        nome: "Basquete",
        icone: ICONES.basquete,
        horarios: []
    },
    futsal: {
        nome: "Futsal",
        icone: ICONES.bola,
        horarios: []
    },
    handebol: {
        nome: "Handebol",
        icone: ICONES.handebol,
        horarios: []
    },
    volei: {
        nome: "Vôlei",
        icone: ICONES.volei,
        horarios: []
    },
    tenismesa: {
        nome: "Tênis de mesa",
        icone: ICONES.tenismesa,
        horarios: []
    }
};
 
        const modalEl = document.getElementById("modalHorarios");
        let botaoOrigem = null;
        let chaveAberta = null;

        // CARREGAR HORÁRIOS DO MYSQL
async function carregarHorariosDoBanco() {

    const ehProfessor = document.getElementById("formEdicaoTreino") !== null;

    const endpoint = ehProfessor
        ? "/api/treinos/horarios"
        : window.MODO_VISITANTE === true
            ? "/api/visitante/horarios"
            : "/api/aluno/horarios";

    try {
        const resposta = await fetch(endpoint, {
            method: "GET",
            credentials: "include"
        });

        const horarios = await resposta.json();

        if (!resposta.ok) {
            throw new Error(horarios.mensagem || "Erro ao carregar horários.");
        }

        if (!Array.isArray(horarios)) {
            throw new Error("Resposta inválida do servidor.");
        }

        // Limpa os horários antigos
        Object.values(modalidades).forEach(m => {
            m.grupos = [];
            m.horarios = [];
        });

        const dias = [
            "Segunda-feira",
            "Terça-feira",
            "Quarta-feira",
            "Quinta-feira",
            "Sexta-feira",
            "Sábado",
            "Domingo"
        ];

        horarios.forEach(h => {

            // Compatibilidade com o slug do tênis de mesa
            const chave = h.modalidade === "tenis-de-mesa"
                ? "tenismesa"
                : h.modalidade;

            const modalidade = modalidades[chave];

            if (!modalidade) return;

            const nomeGrupo = h.grupo || "";

            let grupo = modalidade.grupos.find(
                g => g.titulo === nomeGrupo
            );

            if (!grupo) {
                grupo = {
                    titulo: nomeGrupo,
                    horarios: []
                };

                modalidade.grupos.push(grupo);
            }

            grupo.horarios.push({
                id: Number(h.id),
                dia: h.dia,
                inicio: String(h.inicio).slice(0, 5),
                fim: h.fim ? String(h.fim).slice(0, 5) : null,
                local: h.local || null
            });
        });

        // Organiza os horários por dia e horário
        Object.values(modalidades).forEach(m => {

            m.grupos.sort((a, b) =>
                a.titulo.localeCompare(b.titulo, "pt-BR")
            );

            m.grupos.forEach(g => {
                g.horarios.sort((a, b) =>
                    dias.indexOf(a.dia) - dias.indexOf(b.dia) ||
                    a.inicio.localeCompare(b.inicio)
                );
            });
        });

        atualizarModal();

        console.log("Horários carregados do MySQL!");

    } catch (erro) {
        console.error("Erro ao carregar horários:", erro);
    }
}

// Carrega depois que todos os scripts da página forem executados
if (document.readyState === "complete") {
    carregarHorariosDoBanco();
} else {
    window.addEventListener("load", carregarHorariosDoBanco, { once: true });
}

        // Mesmo desenho do lápis usado em dadosaluno.html
        const ICONE_LAPIS = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>';

        // "20:00 às 21:45" (ou só "12:00" quando o treino não tem término)
        function textoHorario(h) {
            return h.fim ? `${h.inicio} às ${h.fim}` : h.inicio;
        }

        // Grupos de uma modalidade (que pode ter só horários soltos, sem grupo)
        function gruposDaModalidade(m) {
            return m.grupos ||
                (m.horarios.length ? [{ titulo: "", horarios: m.horarios }] : []);
        }

        // Uma linha de horário.
        // Na página do professor (js/editar-treino.js carregado) ela mostra o local
        // e o lápis de edição.
        function htmlHorario(chave, m, g, h, editavel) {

            const hora = textoHorario(h);

            if (!editavel) {
                // Aluno: dia + local (se houver) e o horário
                const localAluno = String(h.local || m.local || "")
                    .replace(/[&<>"']/g, c => ({
                        "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
                    })[c]);

                return '<li>' +
                    '<div class="horario-info">' +
                    `<strong>${h.dia}</strong>` +
                    (localAluno ? `<small class="horario-local">${ICONES.local} ${localAluno}</small>` : "") +
                    '</div>' +
                    `<span>${hora}</span></li>`;
            }

            const local = h.local || m.local;

            const rotulo = `Editar treino de ${m.nome}` +
                (g.titulo ? ` (${g.titulo})` : "") +
                `: ${h.dia}, ${hora}`;

            return '<li class="horario-editavel">' +
                '<div class="horario-info">' +
                `<strong>${h.dia}</strong>` +
                (local ? `<small class="horario-local">${ICONES.local} ${local}</small>` : "") +
                '</div>' +
                `<span class="horario-hora">${hora}</span>` +
                `<button type="button" class="btn-editar" data-treino="${h.id}" ` +
`aria-label="${rotulo}" ` +
`onclick="abrirModalEdicaoTreino('${chave}', ${h.id})">${ICONE_LAPIS}</button>` +

`<button type="button" class="btn-excluir-horario" ` +
`aria-label="Excluir horário de ${m.nome}" ` +
`onclick="excluirHorario('${chave}', ${h.id})">${ICONES.lixeiraX}</button>` +

'</li>';
        }

        // Desenha o conteúdo do modal (também usado para atualizar depois de editar)
        function renderizarModal(chave) {

            const m = modalidades[chave];

            document.getElementById("modalIcone").innerHTML = m.icone;
            document.getElementById("modalTitulo").textContent = "Treinos de " + m.nome;

            const conteudo = document.getElementById("modalConteudo");

            const grupos = gruposDaModalidade(m);
            const editavel = typeof abrirModalEdicaoTreino === "function";

            // Só na página do professor: botão para criar um horário novo
            const adicionar = editavel
                ? `<button type="button" class="btn-adicionar-horario${grupos.length ? " secundario" : ""}" ` +
                  `onclick="abrirModalNovoTreino('${chave}')">` +
                  '<span aria-hidden="true">+</span> Adicionar horário</button>'
                : "";

            if (grupos.length === 0) {
                conteudo.innerHTML =
                    '<p class="modal-vazio">Ainda não há horários cadastrados para esta modalidade.</p>' +
                    adicionar;
            } else {
                conteudo.innerHTML = grupos.map(g =>
                    '<section class="modal-grupo">' +
                    (g.titulo ? `<h4>${g.titulo}</h4>` : "") +
                    '<ul class="modal-horarios">' +
                    g.horarios.map(h => htmlHorario(chave, m, g, h, editavel)).join("") +
                    '</ul></section>'
                ).join("") +
                (m.local && !editavel
                    ? `<div class="modal-local"><div class="modal-local-icone">${ICONES.local}</div><p>Local: <strong>${m.local}</strong></p></div>`
                    : "") + adicionar;
            }

        }

        function abrirModal(chave) {

            botaoOrigem = document.activeElement;
            chaveAberta = chave;

            renderizarModal(chave);

            modalEl.hidden = false;
            modalEl.classList.remove("aberto");
            void modalEl.offsetWidth; // reinicia a animação
            modalEl.classList.add("aberto");
            document.body.classList.add("modal-aberto");
            modalEl.querySelector(".modal-fechar").focus();

        }

        // Redesenha o modal que está aberto (usado depois de salvar uma edição)
        function atualizarModal() {
            if (chaveAberta) renderizarModal(chaveAberta);
        }

        function fecharModal() {
            modalEl.hidden = true;
            modalEl.classList.remove("aberto");
            document.body.classList.remove("modal-aberto");
            chaveAberta = null;
            if (botaoOrigem) botaoOrigem.focus();
        }

        // Fecha clicando fora da caixa
        modalEl.addEventListener("click", e => {
            if (e.target === modalEl) fecharModal();
        });

        // Fecha com ESC
        document.addEventListener("keydown", e => {
            if (e.key === "Escape" && !modalEl.hidden) fecharModal();
        });