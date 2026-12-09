// Horários fixos de cada modalidade.
// Cada linha tem: id (mesma ordem de horario_fixo em banco_login.sql), dia,
// inicio, fim (null = sem horário de término) e, opcionalmente, local próprio.
// Quando a linha não tem "local", vale o local da modalidade.
const modalidades = {
            futebol:   { nome: "Futebol Society", icone: "⚽",    horarios: [] },
            natacao:   { nome: "Natação",         icone: "🏊‍♂️", horarios: [] },
            atletismo: { nome: "Atletismo",       icone: "🏃‍♂️", horarios: [] },
            basquete:  { nome: "Basquete",        icone: "🏀",    local: "Ginásio IFCN", 
                grupos: [
                    { titulo: "Manhã", horarios: [
                        { id: 1, dia: "Sexta-feira", inicio: "07:00", fim: "08:30" }
                    ] },
                    { titulo: "Tarde", horarios: [
                        { id: 2, dia: "Quarta-feira", inicio: "13:00", fim: "14:30" },
                        { id: 3, dia: "Quinta-feira", inicio: "13:00", fim: "14:30" },
                    ] }
                ] },
            futsal:    { nome: "Futsal",          icone: "⚽",    local: "Ginásio IFCN",
                grupos: [
                    { titulo: "Masculino", horarios: [
                        { id: 4, dia: "Quinta-feira", inicio: "20:00", fim: "21:45" },
                        { id: 5, dia: "Sexta-feira", inicio: "20:00", fim: "21:45" }
                    ] },
                    { titulo: "Feminino", horarios: [
                        { id: 6, dia: "Segunda-feira", inicio: "12:00", fim: null },
                        { id: 7, dia: "Quarta-feira", inicio: "12:00", fim: null }
                    ] }
                ], horarios: [] },
            handebol:  { nome: "Handebol",        icone: "🤾", local: "Ginásio IFCN",
                grupos: [
                    { titulo: "Noite", horarios: [
                        { id: 8, dia: "Quarta-feira", inicio: "18:00", fim: "20:00" },
                        { id: 9, dia: "Quinta-feira", inicio: "18:00", fim: "20:00" },
                        { id: 10, dia: "Sexta-feira", inicio: "18:00", fim: "20:00" }
                    ]}
                ] },
            volei:     { nome: "Vôlei",           icone: "🏐",    horarios: [] },
            tenismesa:     { nome: "Tênis de mesa",   icone: "🏓",    horarios: [] }
        };
 
        const modalEl = document.getElementById("modalHorarios");
        let botaoOrigem = null;
        let chaveAberta = null;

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
        // e o lápis de edição. Na página do aluno continua só dia + horário.
        function htmlHorario(chave, m, g, h, editavel) {

            const hora = textoHorario(h);

            if (!editavel) {
                return `<li><strong>${h.dia}</strong><span>${hora}</span></li>`;
            }

            const local = h.local || m.local;

            const rotulo = `Editar treino de ${m.nome}` +
                (g.titulo ? ` (${g.titulo})` : "") +
                `: ${h.dia}, ${hora}`;

            return '<li class="horario-editavel">' +
                '<div class="horario-info">' +
                `<strong>${h.dia}</strong>` +
                (local ? `<small class="horario-local">📍 ${local}</small>` : "") +
                '</div>' +
                `<span class="horario-hora">${hora}</span>` +
                `<button type="button" class="btn-editar" data-treino="${h.id}" ` +
                `aria-label="${rotulo}" ` +
                `onclick="abrirModalEdicaoTreino('${chave}', ${h.id})">${ICONE_LAPIS}</button>` +
                '</li>';
        }

        // Desenha o conteúdo do modal (também usado para atualizar depois de editar)
        function renderizarModal(chave) {

            const m = modalidades[chave];

            document.getElementById("modalIcone").textContent = m.icone;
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
                    ? `<div class="modal-local"><div class="modal-local-icone">📍</div><p>Local: <strong>${m.local}</strong></p></div>`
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
