
/* ==========================================
   IFSports - CONTROLE DE FREQUÊNCIA
   0 = Presente
   1 = Faltou
   ========================================== */

const API_FREQUENCIA = "/api/treinos/frequencia";

const visaoModalidades = document.getElementById("visaoModalidades");
const visaoFrequencia = document.getElementById("visaoFrequencia");
const gradeModalidades = document.getElementById("gradeModalidades");
const areaFrequencia = document.getElementById("areaFrequencia");

const tituloFrequencia = document.getElementById("tituloFrequencia");
const resumoFrequencia = document.getElementById("resumoFrequencia");
const iconeFrequencia = document.getElementById("iconeFrequencia");

const botaoVoltar = document.getElementById("voltarModalidades");

let modalidadeAtual = null;
let dadosAtuais = null;
let colunasAtuais = [];
let statusFrequencia = null;

let graficoFaltas = null;   // instância do Chart.js
let mesGrafico = null;      // mês exibido no gráfico (AAAA-MM)


/* ==========================================
   FUNÇÕES AUXILIARES
   ========================================== */

function elemento(tag, classe, texto) {
    const el = document.createElement(tag);

    if (classe) el.className = classe;
    if (texto !== undefined) el.textContent = texto;

    return el;
}

function nomePrimeiro(nome) {
    return String(nome || "").trim().split(/\s+/)[0] || "Professor";
}

function normalizarHora(horario) {
    return String(horario || "").slice(0, 8);
}

function dataISO(data) {
    const ano = data.getFullYear();
    const mes = String(data.getMonth() + 1).padStart(2, "0");
    const dia = String(data.getDate()).padStart(2, "0");

    return `${ano}-${mes}-${dia}`;
}

function dataFormatada(data) {
    const partes = String(data).split("-");

    if (partes.length !== 3) return data;

    return `${partes[2]}/${partes[1]}/${partes[0]}`;
}

function deslocarData(data, dias) {
    const nova = new Date(
        data.getFullYear(),
        data.getMonth(),
        data.getDate(),
        12
    );

    nova.setDate(nova.getDate() + dias);

    return nova;
}

function chaveHorario(id, data, horario) {
    return `h:${id}:${data}:${normalizarHora(horario)}`;
}

function chaveSessao(sessao) {
    if (sessao.idHorario !== null && sessao.idHorario !== undefined) {
        return chaveHorario(
            sessao.idHorario,
            sessao.data,
            sessao.horario
        );
    }

    if (sessao.idTreino !== null && sessao.idTreino !== undefined) {
        return `t:${sessao.idTreino}`;
    }

    return `s:${sessao.idSessao}`;
}

function diaDaSemana(data) {
    const [ano, mes, dia] = data.split("-").map(Number);

    return new Date(ano, mes - 1, dia).getDay() || 7;
}

function horarioJaComecou(sessao) {
    const [ano, mes, dia] = sessao.data.split("-").map(Number);
    const partesHora = normalizarHora(sessao.horario).split(":");

    const hora = Number(partesHora[0] || 0);
    const minuto = Number(partesHora[1] || 0);
    const segundo = Number(partesHora[2] || 0);

    const inicio = new Date(
        ano,
        mes - 1,
        dia,
        hora,
        minuto,
        segundo
    );

    return inicio.getTime() <= Date.now();
}

function podeSalvar(sessao) {
    const possuiIdentificador =
        sessao.idHorario !== null ||
        sessao.idTreino !== null;

    return possuiIdentificador &&
        (sessao.salvo || horarioJaComecou(sessao));
}

async function chamarApi(url, opcoes = {}) {
    const resposta = await fetch(url, {
        credentials: "include",
        cache: "no-store",
        ...opcoes
    });

    const dados = await resposta.json().catch(() => null);

    if (resposta.status === 401 || resposta.status === 403) {
        window.location.href = "index.html";
        return null;
    }

    if (!resposta.ok) {
        throw new Error(
            dados?.mensagem || "Não foi possível realizar a operação."
        );
    }

    return dados;
}

function mostrarStatus(mensagem, erro = false) {
    if (!statusFrequencia) return;

    statusFrequencia.textContent = mensagem;
    statusFrequencia.style.color = erro ? "#dc3545" : "#16834b";
}

function prepararStatus() {
    statusFrequencia = document.getElementById("statusFrequencia");

    if (!statusFrequencia) {
        statusFrequencia = elemento("p", "frequencia-status");
        statusFrequencia.id = "statusFrequencia";
        statusFrequencia.setAttribute("role", "status");

        areaFrequencia.parentNode.insertBefore(
            statusFrequencia,
            areaFrequencia
        );
    }
}

function iconeModalidade(slug) {
    const icones = {
        futsal: "⚽",
        futebol: "⚽",
        handebol: "🤾",
        basquete: "🏀",
        volei: "🏐",
        natacao: "🏊",
        atletismo: "🏃",
        "tenis-de-mesa": "🏓",
        tenismesa: "🏓"
    };

    return icones[slug] || "🏅";
}


/* ==========================================
   CARREGAR MODALIDADES
   ========================================== */

async function carregarModalidadesFrequencia() {
    gradeModalidades.replaceChildren(
        elemento("p", "", "Carregando modalidades...")
    );

    try {
        const modalidades = await chamarApi(
            `${API_FREQUENCIA}/modalidades`
        );

        if (modalidades === null) return;

        if (!Array.isArray(modalidades)) {
            throw new Error("Resposta inválida do servidor.");
        }

        if (modalidades.length === 0) {
            gradeModalidades.replaceChildren(
                elemento(
                    "div",
                    "frequencia-vazio",
                    "Ainda não existem atletas inscritos nas modalidades."
                )
            );

            return;
        }

        const grade = elemento("div", "modalidades-grid");

        modalidades.forEach(modalidade => {
            const card = elemento("button", "modalidade-card");

            card.type = "button";

            const icone = elemento(
                "span",
                "modalidade-card-icone",
                iconeModalidade(modalidade.slug)
            );

            const texto = elemento("span", "modalidade-card-texto");

            texto.append(
                elemento("span", "modalidade-card-nome", modalidade.nome),
                elemento(
                    "span",
                    "modalidade-card-total",
                    `${Number(modalidade.totalAtletas)} atletas`
                )
            );

            const seta = elemento("span", "modalidade-card-seta", "›");

            card.append(icone, texto, seta);

            card.addEventListener("click", () => {
                abrirFrequenciaModalidade(modalidade);
            });

            grade.appendChild(card);
        });

        gradeModalidades.replaceChildren(grade);

    } catch (erro) {
        console.error("Erro ao carregar modalidades:", erro);

        gradeModalidades.replaceChildren(
            elemento("div", "frequencia-vazio", erro.message)
        );
    }
}


/* ==========================================
   GERAR COLUNAS DOS TREINOS
   ========================================== */

function gerarColunas(dados) {
    const mapa = new Map();

    // Sessões que já foram salvas no banco
    dados.sessoes.forEach(sessao => {
        const normalizada = {
            idSessao: Number(sessao.idSessao),
            idHorario: sessao.idHorario == null
                ? null
                : Number(sessao.idHorario),
            idTreino: sessao.idTreino == null
                ? null
                : Number(sessao.idTreino),
            data: sessao.data,
            horario: normalizarHora(sessao.horario),
            salvo: true,
            alterada: false
        };

        normalizada.chave = chaveSessao(normalizada);

        mapa.set(normalizada.chave, normalizada);
    });

    // Criar ocorrências dos horários semanais.
    // Considera os últimos 30 dias e os próximos 14 dias.
    const hoje = new Date();

    for (let deslocamento = -30; deslocamento <= 14; deslocamento++) {
        const data = deslocarData(hoje, deslocamento);
        const dataTexto = dataISO(data);
        const dia = data.getDay() || 7;

        dados.horarios.forEach(horario => {
            if (Number(horario.diaSemana) !== dia) return;

            const horarioTexto = normalizarHora(horario.horario);

            const cancelado = dados.cancelamentos.some(c =>
                Number(c.idHorario) === Number(horario.id) &&
                c.data === dataTexto
            );

            if (cancelado) return;

            const chave = chaveHorario(
                horario.id,
                dataTexto,
                horarioTexto
            );

            if (!mapa.has(chave)) {
                mapa.set(chave, {
                    idSessao: null,
                    idHorario: Number(horario.id),
                    idTreino: null,
                    data: dataTexto,
                    horario: horarioTexto,
                    salvo: false,
                    alterada: false,
                    chave
                });
            }
        });
    }

    // Treinos programados com data específica
    dados.treinosPendentes.forEach(treino => {
        const chave = `t:${treino.idTreino}`;

        if (!mapa.has(chave)) {
            mapa.set(chave, {
                idSessao: null,
                idHorario: null,
                idTreino: Number(treino.idTreino),
                data: treino.data,
                horario: normalizarHora(treino.horario),
                salvo: false,
                alterada: false,
                chave
            });
        }
    });

    // Mais antigos primeiro: os treinos aparecem da esquerda para a direita
    // em ordem cronológica (o mais recente fica na ponta direita).
    return Array.from(mapa.values()).sort((a, b) => {
        if (a.data !== b.data) {
            return a.data.localeCompare(b.data);
        }

        if (a.horario !== b.horario) {
            return a.horario.localeCompare(b.horario);
        }

        return a.chave.localeCompare(b.chave);
    });
}


/* ==========================================
   ABRIR MODALIDADE
   ========================================== */

async function abrirFrequenciaModalidade(modalidade) {
    modalidadeAtual = modalidade;
    mesGrafico = null;

    visaoModalidades.hidden = true;
    visaoFrequencia.hidden = false;

    tituloFrequencia.textContent = modalidade.nome;
    iconeFrequencia.textContent = iconeModalidade(modalidade.slug);
    resumoFrequencia.textContent = "Carregando frequência...";

    prepararStatus();
    mostrarStatus("");

    areaFrequencia.replaceChildren(
        elemento("p", "", "Carregando atletas e treinos...")
    );

    await carregarDadosFrequencia(modalidade.id);
}

async function carregarDadosFrequencia(idModalidade) {
    try {
        const dados = await chamarApi(
            `${API_FREQUENCIA}/${idModalidade}`
        );

        if (dados === null) return;

        dadosAtuais = dados;

        dados.alunos.sort((a, b) =>
            String(a.nome).localeCompare(String(b.nome), "pt-BR")
        );

        colunasAtuais = gerarColunas(dados);

        resumoFrequencia.textContent =
            `${dados.alunos.length} atletas · ${colunasAtuais.length} treinos`;

        montarPlanilha(dados);

    } catch (erro) {
        console.error("Erro ao carregar frequência:", erro);

        areaFrequencia.replaceChildren(
            elemento("div", "frequencia-vazio", erro.message)
        );
    }
}


/* ==========================================
   MONTAR A PLANILHA
   ========================================== */

function montarPlanilha(dados) {
    if (dados.alunos.length === 0) {
        areaFrequencia.replaceChildren(
            elemento(
                "div",
                "frequencia-vazio",
                "Nenhum atleta inscrito nesta modalidade."
            )
        );

        return;
    }

    if (colunasAtuais.length === 0) {
        areaFrequencia.replaceChildren(
            elemento(
                "div",
                "frequencia-vazio",
                "Nenhum treino encontrado para esta modalidade."
            )
        );

        return;
    }

    const tabela = elemento("table", "frequencia-tabela");
    const cabecalho = elemento("thead");
    const linhaCabecalho = elemento("tr");
    const corpo = elemento("tbody");

    const thAluno = elemento("th", "", "Aluno");
    thAluno.scope = "col";
    linhaCabecalho.appendChild(thAluno);

    // Mapa dos valores já salvos.
    const valoresSalvos = new Map();

    dados.frequencias.forEach(f => {
        valoresSalvos.set(
            `${Number(f.idSessao)}|${f.matricula}`,
            Number(f.faltou)
        );
    });

    // Uma coluna por treino.
    colunasAtuais.forEach(sessao => {
        const th = elemento("th");

        th.scope = "col";

        const data = elemento(
            "span",
            "frequencia-data",
            dataFormatada(sessao.data)
        );

        const horario = elemento(
            "span",
            "frequencia-horario",
            sessao.horario.slice(0, 5)
        );

        const botaoSalvar = elemento(
            "button",
            "btn-salvar-frequencia",
            sessao.salvo ? "Salvar alterações" : "Salvar frequência"
        );

        botaoSalvar.type = "button";

        if (!podeSalvar(sessao)) {
            botaoSalvar.disabled = true;
            botaoSalvar.textContent = "Aguardando treino";
        }

        botaoSalvar.addEventListener("click", () => {
            salvarFrequencia(sessao, botaoSalvar);
        });

        sessao.botao = botaoSalvar;

        th.append(data, horario, botaoSalvar);
        linhaCabecalho.appendChild(th);
    });

    const thTotal = elemento("th", "col-total-faltas", "Faltas");

    thTotal.scope = "col";
    linhaCabecalho.appendChild(thTotal);

    cabecalho.appendChild(linhaCabecalho);

    // Criar uma linha para cada aluno.
    dados.alunos.forEach(aluno => {
        const linha = elemento("tr");

        linha.dataset.matricula = aluno.matricula;

        const tdNome = elemento("td");

        const nome = elemento("strong", "", aluno.nome);
        const matricula = elemento("small", "", aluno.matricula);

        matricula.style.display = "block";
        matricula.style.fontSize = "11px";
        matricula.style.fontWeight = "400";
        matricula.style.color = "#738078";

        tdNome.append(nome, matricula);
        linha.appendChild(tdNome);

        // Criar os campos 0 e 1 de cada treino.
        colunasAtuais.forEach(sessao => {
            const td = elemento("td");

            const select = elemento("select", "frequencia-select");

            select.setAttribute(
                "aria-label",
                `Frequência de ${aluno.nome} em ${dataFormatada(sessao.data)}`
            );

            const opcaoPresente = elemento("option", "", "0");
            opcaoPresente.value = "0";

            const opcaoFalta = elemento("option", "", "1");
            opcaoFalta.value = "1";

            select.append(opcaoPresente, opcaoFalta);

            const chaveValor = `${sessao.idSessao}|${aluno.matricula}`;

            const valor = sessao.salvo
                ? (valoresSalvos.get(chaveValor) ?? 0)
                : 0;

            select.value = String(valor);

            atualizarCorSelect(select);

            if (!podeSalvar(sessao)) {
                select.disabled = true;
            }

            select.addEventListener("change", () => {
                atualizarCorSelect(select);

                sessao.alterada = true;

                if (sessao.botao && podeSalvar(sessao)) {
                    sessao.botao.textContent = sessao.salvo
                        ? "Salvar alterações"
                        : "Salvar frequência";
                }

                calcularTotalFaltas(linha);
                atualizarGraficoFaltas();
                mostrarStatus("Existem alterações que ainda não foram salvas.");
            });

            td.appendChild(select);
            linha.appendChild(td);
        });

        const tdTotal = elemento(
            "td",
            "col-total-faltas total-faltas"
        );

        const numeroFaltas = elemento("strong", "", "0");

        numeroFaltas.className = "numero-total-faltas";

        tdTotal.appendChild(numeroFaltas);
        linha.appendChild(tdTotal);

        corpo.appendChild(linha);

        calcularTotalFaltas(linha);
    });

    tabela.append(cabecalho, corpo);

    const caixa = elemento("div", "frequencia-tabela-caixa");

    caixa.appendChild(tabela);

    areaFrequencia.replaceChildren(caixa);

    montarGraficoFaltas();
}


/* ==========================================
   GRÁFICO DE FALTAS POR TREINO (MÊS)
   ========================================== */

function chaveMes(data) {
    return String(data).slice(0, 7);
}

function nomeMes(chave) {
    const [ano, mes] = chave.split("-").map(Number);

    const texto = new Date(ano, mes - 1, 1).toLocaleDateString(
        "pt-BR",
        { month: "long", year: "numeric" }
    );

    return texto.charAt(0).toUpperCase() + texto.slice(1);
}

// Total de faltas de cada coluna (treino), lido da planilha na tela
function faltasPorColuna() {
    const totais = colunasAtuais.map(() => 0);

    areaFrequencia.querySelectorAll("tbody tr").forEach(linha => {
        linha.querySelectorAll(".frequencia-select").forEach((select, i) => {
            if (select.value === "1" && i < totais.length) {
                totais[i]++;
            }
        });
    });

    return totais;
}

function montarGraficoFaltas() {
    const meses = Array.from(
        new Set(colunasAtuais.map(sessao => chaveMes(sessao.data)))
    ).sort();

    if (meses.length === 0) return;

    // Mês vigente; se não houver treino nele, o mais recente
    if (!meses.includes(mesGrafico)) {
        const atual = chaveMes(dataISO(new Date()));

        mesGrafico = meses.includes(atual)
            ? atual
            : meses[meses.length - 1];
    }

    const secao = elemento("section", "frequencia-grafico");

    const topo = elemento("div", "frequencia-grafico-topo");

    const titulo = elemento("h2", "", "Faltas por treino no mês");

    const rotuloMes = elemento("label", "frequencia-grafico-mes", "Mês:");
    rotuloMes.htmlFor = "mesGraficoFaltas";

    const seletor = elemento("select", "frequencia-grafico-select");
    seletor.id = "mesGraficoFaltas";

    meses.forEach(chave => {
        const opcao = elemento("option", "", nomeMes(chave));
        opcao.value = chave;
        seletor.appendChild(opcao);
    });

    seletor.value = mesGrafico;

    seletor.addEventListener("change", () => {
        mesGrafico = seletor.value;
        atualizarGraficoFaltas();
    });

    rotuloMes.appendChild(seletor);
    topo.append(titulo, rotuloMes);

    const caixa = elemento("div", "frequencia-grafico-caixa");
    const area = elemento("div", "frequencia-grafico-area");
    const canvas = elemento("canvas");

    canvas.id = "graficoFaltas";
    canvas.setAttribute("role", "img");
    canvas.setAttribute(
        "aria-label",
        "Gráfico com a quantidade de faltas por treino no mês selecionado"
    );

    area.appendChild(canvas);
    caixa.appendChild(area);
    secao.append(topo, caixa);

    areaFrequencia.appendChild(secao);

    if (typeof Chart === "undefined") {
        caixa.replaceChildren(
            elemento(
                "div",
                "frequencia-vazio",
                "Não foi possível carregar o gráfico."
            )
        );

        return;
    }

    if (graficoFaltas) {
        graficoFaltas.destroy();
        graficoFaltas = null;
    }

    graficoFaltas = new Chart(canvas, {
        type: "bar",
        data: {
            labels: [],
            datasets: [{
                label: "Faltas",
                data: [],
                backgroundColor: "#dc3545",
                borderRadius: 6,
                maxBarThickness: 46
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { display: false },
                tooltip: {
                    callbacks: {
                        label: item => {
                            const n = item.parsed.y;
                            return `${n} ${n === 1 ? "falta" : "faltas"}`;
                        }
                    }
                }
            },
            scales: {
                x: {
                    grid: { display: false },
                    ticks: { color: "#657069", font: { size: 11 } }
                },
                y: {
                    beginAtZero: true,
                    ticks: { precision: 0, color: "#657069" },
                    title: {
                        display: true,
                        text: "Faltas",
                        color: "#657069"
                    }
                }
            }
        }
    });

    atualizarGraficoFaltas();
}

// Redesenha o gráfico com o mês escolhido e as faltas atuais da planilha
function atualizarGraficoFaltas() {
    if (!graficoFaltas) return;

    const totais = faltasPorColuna();

    const rotulos = [];
    const valores = [];

    colunasAtuais.forEach((sessao, i) => {
        if (chaveMes(sessao.data) !== mesGrafico) return;

        const [, mes, dia] = sessao.data.split("-");

        rotulos.push(`${dia}/${mes} ${sessao.horario.slice(0, 5)}`);
        valores.push(totais[i]);
    });

    graficoFaltas.data.labels = rotulos;
    graficoFaltas.data.datasets[0].data = valores;
    graficoFaltas.options.scales.y.suggestedMax = Math.max(1, ...valores);
    graficoFaltas.update();
}


/* ==========================================
   CORES E TOTAL DE FALTAS
   ========================================== */

function atualizarCorSelect(select) {
    select.classList.remove("presente", "falta");

    if (select.value === "0") {
        select.classList.add("presente");
    } else {
        select.classList.add("falta");
    }
}

function calcularTotalFaltas(linha) {
    const selects = linha.querySelectorAll(".frequencia-select");

    let total = 0;

    selects.forEach(select => {
        if (select.value === "1") {
            total++;
        }
    });

    const campoTotal = linha.querySelector(".numero-total-faltas");

    if (campoTotal) {
        campoTotal.textContent = total;
    }
}


/* ==========================================
   SALVAR FREQUÊNCIA DE UMA COLUNA
   ========================================== */

async function salvarFrequencia(sessao, botao) {
    if (!modalidadeAtual || !dadosAtuais) return;

    if (!podeSalvar(sessao)) {
        mostrarStatus(
            "A frequência só pode ser salva a partir do início do treino.",
            true
        );

        return;
    }

    const linhas = areaFrequencia.querySelectorAll("tbody tr");

    const frequencias = [];

    linhas.forEach(linha => {
        const matricula = linha.dataset.matricula;

        const selects = Array.from(
            linha.querySelectorAll(".frequencia-select")
        );

        const indice = colunasAtuais.indexOf(sessao);

        if (indice >= 0 && selects[indice]) {
            frequencias.push({
                matricula,
                faltou: Number(selects[indice].value)
            });
        }
    });

    if (frequencias.length === 0) {
        mostrarStatus("Não existem atletas para registrar.", true);
        return;
    }

    const corpo = {
        idModalidade: Number(modalidadeAtual.id),
        frequencias
    };

    if (sessao.idHorario !== null) {
        corpo.idHorario = sessao.idHorario;
        corpo.data = sessao.data;
    } else if (sessao.idTreino !== null) {
        corpo.idTreino = sessao.idTreino;
    } else {
        mostrarStatus("Não foi possível identificar este treino.", true);
        return;
    }

    botao.disabled = true;
    botao.textContent = "Salvando...";

    mostrarStatus("Salvando frequência...");

    try {
        const resposta = await chamarApi(
            `${API_FREQUENCIA}/salvar`,
            {
                method: "PUT",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify(corpo)
            }
        );

        if (resposta === null) return;

        sessao.salvo = true;
        sessao.alterada = false;

        if (resposta.idSessao) {
            sessao.idSessao = Number(resposta.idSessao);
        }

        botao.disabled = false;
        botao.textContent = "Salvar alterações";

        mostrarStatus(
            `Frequência de ${dataFormatada(sessao.data)} salva com sucesso!`
        );

        resumoFrequencia.textContent =
            `${dadosAtuais.alunos.length} atletas · ${colunasAtuais.length} treinos`;

    } catch (erro) {
        console.error("Erro ao salvar frequência:", erro);

        botao.disabled = false;
        botao.textContent = sessao.salvo
            ? "Salvar alterações"
            : "Salvar frequência";

        mostrarStatus(erro.message, true);
    }
}


/* ==========================================
   VOLTAR ÀS MODALIDADES
   ========================================== */

botaoVoltar.addEventListener("click", () => {
    modalidadeAtual = null;
    dadosAtuais = null;
    colunasAtuais = [];

    if (graficoFaltas) {
        graficoFaltas.destroy();
        graficoFaltas = null;
    }

    visaoFrequencia.hidden = true;
    visaoModalidades.hidden = false;

    carregarModalidadesFrequencia();
});


/* ==========================================
   INICIALIZAÇÃO
   ========================================== */

verificarAcesso("professor").then(usuario => {
    if (!usuario) return;

    const nomeProf = document.getElementById("nomeProf");

    if (nomeProf) {
        nomeProf.textContent = nomePrimeiro(usuario.nome);
    }

    carregarModalidadesFrequencia();
});
