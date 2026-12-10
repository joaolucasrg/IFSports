
const API_ALUNOS = "/api/treinos/alunos";

// Evitar inserir dados do banco diretamente como HTML
function escaparTexto(valor) {
    return String(valor ?? "").replace(/[&<>"']/g, caractere => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[caractere]);
}

// Carregar todos os alunos
async function carregarAlunosProfessor() {
    const lista = document.getElementById("listaAlunos");

    lista.innerHTML = '<p class="aluno-vazio">Carregando alunos...</p>';

    try {
        const resposta = await fetch(API_ALUNOS, {
            method: "GET",
            credentials: "include"
        });

        const dados = await resposta.json();

        if (!resposta.ok) {
            throw new Error(
                dados.mensagem || "Não foi possível carregar os alunos."
            );
        }

        if (!Array.isArray(dados)) {
            throw new Error("Resposta inválida do servidor.");
        }

        if (dados.length === 0) {
            lista.innerHTML =
                '<p class="aluno-vazio">Nenhum aluno cadastrado.</p>';
            return;
        }

        // Agrupar alunos por modalidade
        const grupos = new Map();

        dados.forEach(aluno => {
            const esporte = aluno.esporte || "Sem modalidade";

            if (!grupos.has(esporte)) {
                grupos.set(esporte, []);
            }

            grupos.get(esporte).push(aluno);
        });

        const totalAlunos = new Set(
            dados.map(aluno => aluno.matricula)
        ).size;

        let html = `
            <p class="aluno-vazio">
                Total de alunos cadastrados: <strong>${totalAlunos}</strong>
            </p>
        `;

        // Criar uma seção para cada esporte
        [...grupos.entries()]
            .sort((a, b) => a[0].localeCompare(b[0], "pt-BR"))
            .forEach(([esporte, alunos]) => {

                html += `
                    <section class="alunos-grupo">
                        <h3>
                            ${escaparTexto(esporte)}
                            (${alunos.length})
                        </h3>
                `;

                alunos.forEach(aluno => {
                    html += `
                        <div class="aluno-linha">
                            <div>
                                <small>Nome</small>
                                <strong>${escaparTexto(aluno.nome)}</strong>
                            </div>

                            <div>
                                <small>Matrícula</small>
                                <strong>${escaparTexto(aluno.matricula)}</strong>
                            </div>

                            <div>
                                <small>E-mail</small>
                                <strong>${escaparTexto(aluno.email)}</strong>
                            </div>
                        </div>
                    `;
                });

                html += "</section>";
            });

        lista.innerHTML = html;

    } catch (erro) {
        console.error("Erro ao carregar alunos:", erro);

        lista.innerHTML = `
            <p class="aluno-vazio">
                ${escaparTexto(erro.message)}
            </p>
        `;
    }
}

// Iniciar página
carregarAlunosProfessor();
