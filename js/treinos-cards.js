/* =========================
   PRÓXIMOS TREINOS - CARDS COMPARTILHADOS

   Usado por aluno.html (js/aluno.js) e tliniprofessor.html
   (js/agenda-professor.js). Um só lugar desenha o card, para que a
   visão do aluno e a do professor fiquem sempre iguais; o professor
   só acrescenta os botões de ação.

   Formato de um treino (já normalizado por quem chama):
   {
     esporte, data: "YYYY-MM-DD", horario: "18:00 às 19:30",
     local, grupo, professor, comentario, cancelado,
     tipo: "fixo" | "avulso", acoes: "<html dos botões>" (opcional)
   }
   ========================= */

(function () {

    const DIAS_SEMANA = [
        "Domingo", "Segunda-feira", "Terça-feira", "Quarta-feira",
        "Quinta-feira", "Sexta-feira", "Sábado"
    ];

    const MESES = [
        "janeiro", "fevereiro", "março", "abril", "maio", "junho",
        "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"
    ];

    // Evita interpretar dados vindos do banco como HTML
    function escapar(valor) {
        return String(valor ?? "").replace(/[&<>"']/g, c => ({
            "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
        })[c]);
    }

    // "2026-12-15" -> { dia: 15, mes: 12, diaSemana: "Terça-feira", ... }
    function partesDaData(iso) {
        const [ano, mes, dia] = String(iso).split("-").map(Number);
        const data = new Date(ano, mes - 1, dia);

        return {
            dia,
            mes,
            diaSemana: DIAS_SEMANA[data.getDay()],
            mesNome: MESES[mes - 1],
            // "dez": três letras do mês para o selo da data
            mesCurto: MESES[mes - 1].slice(0, 3)
        };
    }

    // Linha "ícone + texto" do card
    function linha(icone, texto) {
        return texto
            ? `<p class="treino-linha"><span class="treino-linha-icone" aria-hidden="true">${icone}</span>${escapar(texto)}</p>`
            : "";
    }

    function cardTreino(treino) {

        const d = partesDaData(treino.data);
        const cancelado = Number(treino.cancelado) === 1 || treino.cancelado === true;

        // Cancelado: só a data e o aviso. Horário, local e comentário somem.
        const corpo = cancelado
            ? `<p class="mensagem-cancelado">Treino cancelado pelo professor</p>`
            : `${linha(ICONES.relogio, treino.horario)}
               ${linha(ICONES.local, treino.local)}
               ${linha(ICONES.grupo, treino.grupo)}
               ${linha(ICONES.trofeu, treino.professor)}
               ${treino.comentario
                    ? `<p class="comentario-treino"><span class="comentario-rotulo">Comentário do professor</span>${escapar(treino.comentario)}</p>`
                    : ""}`;

        const selo = !cancelado
            ? `<span class="available">${treino.tipo === "fixo" ? "Horário semanal" : "Treino programado"}</span>`
            : "";

        return `<article class="training ${cancelado ? "training-cancelado" : ""}">
            <div class="date" aria-hidden="true"><strong>${String(d.dia).padStart(2, "0")}</strong><span>${d.mesCurto}</span></div>
            <div class="training-info">
                <span class="training-dia">${d.diaSemana}, ${d.dia} de ${d.mesNome}</span>
                ${corpo}
                ${selo}
            </div>
            ${!cancelado && treino.acoes ? treino.acoes : ""}
        </article>`;
    }

    // Seções por modalidade (A-Z); dentro de cada uma, ordem cronológica.
    function listaAgrupada(treinos, mensagemVazia) {

        const grupos = new Map();

        [...treinos]
            .sort((a, b) =>
                a.data.localeCompare(b.data) ||
                String(a.horario).localeCompare(String(b.horario)))
            .forEach(t => {
                const nome = t.esporte || "Outros";

                if (!grupos.has(nome)) grupos.set(nome, []);

                grupos.get(nome).push(t);
            });

        if (!grupos.size) return `<p>${escapar(mensagemVazia)}</p>`;

        return [...grupos]
            .sort(([a], [b]) => a.localeCompare(b, "pt-BR"))
            .map(([modalidade, itens]) => `
                <section class="treinos-modalidade">
                    <h3 class="treinos-modalidade-titulo">${escapar(modalidade)}</h3>
                    <div class="treinos-modalidade-lista">
                        ${itens.map(cardTreino).join("")}
                    </div>
                </section>`)
            .join("");
    }

    window.TreinosCards = { escapar, partesDaData, cardTreino, listaAgrupada };

})();
