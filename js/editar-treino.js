/* =========================
   EDITAR E ADICIONAR TREINO (PROFESSOR)

   Usado só em tliniprofessor.html. Depende de js/modal.js
   (modalidades, gruposDaModalidade, atualizarModal).

   Ao ser carregado, este arquivo faz o modal.js mostrar o lápis
   em cada treino e o botão "Adicionar horário". Na página do aluno
   ele não existe, então o aluno continua só vendo os horários.
   ========================= */

(function () {

    // Estado completo de cada modalidade: { basquete: [linha, linha...], ... }
    const CHAVE_STORAGE = "horariosFixos";

    // Formato da versão anterior (só editava dia/horário/local por id).
    // Ainda é lido, para não perder o que já foi editado.
    const CHAVE_STORAGE_ANTIGA = "horariosEditados";

    const modal = document.getElementById("modalEdicaoTreino");
    const form = document.getElementById("formEdicaoTreino");

    const campoGrupo = document.getElementById("campoGrupoTreino");
    const campoDia = document.getElementById("campoDiaTreino");
    const campoInicio = document.getElementById("campoInicioTreino");
    const campoFim = document.getElementById("campoFimTreino");
    const campoLocal = document.getElementById("campoLocalTreino");

    const titulo = document.getElementById("tituloEdicaoTreino");
    const contexto = document.getElementById("contextoEdicaoTreino");
    const icone = document.getElementById("iconeEdicaoTreino");
    const erro = document.getElementById("erroEdicaoTreino");
    const botaoSalvar = form.querySelector(".btn-salvar");

    const modalHorarios = document.getElementById("modalHorarios");

    const HORA = /^([01]\d|2[0-3]):[0-5]\d$/;

    // As opções permitidas vêm do próprio HTML (um só lugar para alterar)
    function opcoesDe(select) {
        return [...select.options].map(o => o.value).filter(Boolean);
    }

    const GRUPOS = opcoesDe(campoGrupo);
    const DIAS = opcoesDe(campoDia);
    const LOCAIS = opcoesDe(campoLocal);

    // null no id = está adicionando um horário novo
    let treinoEmEdicao = null;   // { chave, id }
    let rotuloSalvar = "Salvar";


    /* =========================
       LINHAS DE HORÁRIO
       Uma "linha" é um treino: { id, grupo, dia, inicio, fim, local }.
       O modal.js guarda os treinos dentro dos grupos; aqui a gente
       "achata" tudo em linhas, altera, e agrupa de novo.
       ========================= */

    function linhasDe(m) {
        return gruposDaModalidade(m).flatMap(g =>
            g.horarios.map(h => ({
                id: h.id,
                grupo: g.titulo,
                dia: h.dia,
                inicio: h.inicio,
                fim: h.fim || null,
                local: h.local || m.local || null
            }))
        );
    }

    function ordemDoGrupo(nome) {
        const i = GRUPOS.indexOf(nome);

        return i === -1 ? GRUPOS.length : i;
    }

    function porDiaEHora(a, b) {
        return DIAS.indexOf(a.dia) - DIAS.indexOf(b.dia) ||
            a.inicio.localeCompare(b.inicio);
    }

    // Monta de novo os grupos da modalidade a partir das linhas.
    // Grupo sem nenhum treino some; grupo novo aparece.
    function agrupar(m, linhas) {

        const porGrupo = new Map();

        linhas.forEach(l => {

            if (!porGrupo.has(l.grupo)) porGrupo.set(l.grupo, []);

            porGrupo.get(l.grupo).push({
                id: l.id,
                dia: l.dia,
                inicio: l.inicio,
                fim: l.fim,
                local: l.local
            });
        });

        m.grupos = [...porGrupo]
            .sort(([a], [b]) => ordemDoGrupo(a) - ordemDoGrupo(b))
            .map(([nome, horarios]) => ({
                titulo: nome,
                horarios: horarios.sort(porDiaEHora)
            }));

        m.horarios = [];
    }

    // Lista de linhas como ficaria depois de salvar (não mexe na tela)
    function comMudanca(linhas, id, dados) {
        return [...linhas.filter(l => l.id !== id), { id, ...dados }];
    }

    // Próximo id livre (provisório, até a API devolver o id de verdade)
    function proximoId() {

        const ids = Object.keys(modalidades)
            .flatMap(chave => linhasDe(modalidades[chave]))
            .map(l => l.id);

        return Math.max(0, ...ids) + 1;
    }


    /* =========================
       VALIDAÇÃO DOS DADOS
       ========================= */

    function camposValidos(d) {
        return !!d &&
            DIAS.includes(d.dia) &&
            LOCAIS.includes(d.local) &&
            HORA.test(d.inicio) &&
            (d.fim === null || (HORA.test(d.fim) && d.fim > d.inicio));
    }

    function linhaValida(l) {
        return camposValidos(l) &&
            GRUPOS.includes(l.grupo) &&
            Number.isInteger(l.id) && l.id > 0;
    }

    function linhasValidas(linhas) {
        return Array.isArray(linhas) &&
            linhas.every(linhaValida) &&
            new Set(linhas.map(l => l.id)).size === linhas.length;
    }


    /* =========================
       PERSISTÊNCIA
       Hoje: localStorage (mesmo padrão de sistema.js).
       ========================= */

    function lerJson(chave) {
        try {
            const valor = JSON.parse(localStorage.getItem(chave));

            return valor && typeof valor === "object" && !Array.isArray(valor) ? valor : {};
        } catch (e) {
            return {};
        }
    }

    function gravarModalidade(chave, linhas) {

        const salvo = lerJson(CHAVE_STORAGE);

        salvo[chave] = linhas;

        try {
            localStorage.setItem(CHAVE_STORAGE, JSON.stringify(salvo));
        } catch (e) {
            throw new Error("Não foi possível salvar neste navegador.");
        }
    }

    // ► PONTO DE INTEGRAÇÃO COM A API
    // Cria (id = null) ou atualiza um treino e devolve o id dele.
    // Para gravar no banco, troque o corpo por chamadas ao backend
    // (no banco, dia_semana: 1 = segunda ... 6 = sábado, e "grupo" é texto):
    //
    //   // criar  -> sp_adicionar_horario
    //   const resp = await fetch(`/api/treinos/horarios`, {
    //       method: "POST",
    //       credentials: "include",
    //       headers: { "Content-Type": "application/json" },
    //       body: JSON.stringify({ modalidade: chave, ...dados })
    //   });
    //   // editar -> sp_editar_horario:  PUT /api/treinos/horarios/${id}
    //
    //   const resposta = await resp.json();
    //   if (!resp.ok) throw new Error(resposta.mensagem || "Erro ao salvar.");
    //   return resposta.id;
    //
    // Se der erro, é só lançar Error: a mensagem aparece no modal.
    // SALVAR HORÁRIO NO MYSQL
async function salvarTreino(chave, id, dados) {

    const criando = id === null;

    const endpoint = criando
        ? "/api/treinos/horarios"
        : `/api/treinos/horarios/${id}`;

    const resposta = await fetch(endpoint, {
        method: criando ? "POST" : "PUT",
        credentials: "include",
        headers: {
            "Content-Type": "application/json"
        },
        body: JSON.stringify({
            ...(criando ? { modalidade: chave } : {}),
            ...dados
        })
    });

    const resultado = await resposta.json();

    if (!resposta.ok) {
        throw new Error(
            resultado.mensagem || "Não foi possível salvar o horário."
        );
    }

    const idFinal = criando ? Number(resultado.id) : id;

    if (!Number.isInteger(idFinal) || idFinal <= 0) {
        throw new Error("O servidor não retornou um ID válido.");
    }

    return idFinal;
}
// EXCLUIR HORÁRIO DO MYSQL
async function excluirHorario(chave, id) {

    const m = modalidades[chave];

    if (!m) return;

    if (!confirm("Tem certeza que deseja excluir este horário?")) {
        return;
    }

    try {
        const resposta = await fetch(`/api/treinos/horarios/${id}`, {
            method: "DELETE",
            credentials: "include"
        });

        const resultado = await resposta.json();

        if (!resposta.ok) {
            throw new Error(
                resultado.mensagem || "Erro ao excluir horário."
            );
        }

        const linhasAtualizadas = linhasDe(m).filter(
            linha => Number(linha.id) !== Number(id)
        );

        agrupar(m, linhasAtualizadas);
        atualizarModal();

    } catch (erro) {
        console.error("Erro ao excluir horário:", erro);
        alert(erro.message || "Não foi possível excluir o horário.");
    }
}

    // Lê o que foi salvo e aplica por cima dos horários originais.
    // Valor que não passa na validação é ignorado.
    function aplicarSalvos() {

        // 1) formato antigo: edições de dia/horário/local por id
        const antigas = lerJson(CHAVE_STORAGE_ANTIGA);

        Object.keys(modalidades).forEach(chave => {

            gruposDaModalidade(modalidades[chave]).forEach(g => {

                g.horarios.forEach(h => {

                    const d = antigas[h.id];

                    if (camposValidos(d)) {
                        const { dia, inicio, fim, local } = d;
                        Object.assign(h, { dia, inicio, fim, local });
                    }
                });
            });
        });

        // 2) formato atual: estado completo de cada modalidade
        const salvo = lerJson(CHAVE_STORAGE);

        Object.keys(modalidades).forEach(chave => {

            const m = modalidades[chave];

            agrupar(m, linhasValidas(salvo[chave]) ? salvo[chave] : linhasDe(m));
        });
    }


    /* =========================
       ERROS
       ========================= */

    const TODOS_OS_CAMPOS = [campoGrupo, campoDia, campoInicio, campoFim, campoLocal];

    function mostrarErro(mensagem, campos) {

        erro.textContent = mensagem;
        erro.hidden = false;

        (campos || []).forEach(campo => campo.classList.add("invalido"));
    }

    function esconderErro() {

        erro.hidden = true;

        TODOS_OS_CAMPOS.forEach(campo => campo.classList.remove("invalido"));
    }

    TODOS_OS_CAMPOS.forEach(campo => {
        campo.addEventListener("input", esconderErro);
        campo.addEventListener("change", esconderErro);
    });

    // Devolve { mensagem, campos } quando algo está errado
    function validar(dados, m, id) {

        const faltando = [];

        if (!dados.grupo) faltando.push({ campo: campoGrupo, nome: "Grupo" });
        if (!dados.dia) faltando.push({ campo: campoDia, nome: "Dia" });
        if (!dados.inicio) faltando.push({ campo: campoInicio, nome: "Início" });
        if (!dados.local) faltando.push({ campo: campoLocal, nome: "Local" });

        if (faltando.length > 0) {
            return {
                mensagem: "Preencha os campos obrigatórios: " +
                    faltando.map(f => f.nome).join(", ") + ".",
                campos: faltando.map(f => f.campo)
            };
        }

        if (!GRUPOS.includes(dados.grupo) || !DIAS.includes(dados.dia) ||
            !LOCAIS.includes(dados.local) || !HORA.test(dados.inicio)) {
            return {
                mensagem: "Escolha valores válidos para grupo, dia, horário e local.",
                campos: [campoGrupo, campoDia, campoInicio, campoLocal]
            };
        }

        if (dados.fim !== null && !HORA.test(dados.fim)) {
            return { mensagem: "Informe um horário de término válido.", campos: [campoFim] };
        }

        if (dados.fim !== null && dados.fim <= dados.inicio) {
            return { mensagem: "O horário de término precisa ser depois do início.", campos: [campoFim] };
        }

        const repetido = linhasDe(m).some(l =>
            l.id !== id &&
            l.grupo === dados.grupo &&
            l.dia === dados.dia &&
            l.inicio === dados.inicio
        );

        if (repetido) {
            return {
                mensagem: "Já existe um treino neste grupo, dia e horário de início.",
                campos: [campoGrupo, campoDia, campoInicio]
            };
        }

        return null;
    }


    /* =========================
       ABRIR / FECHAR
       ========================= */

    // Seleciona a opção; se o valor não existir na lista, volta para "Selecione"
    function definirSelect(select, valor) {

        select.value = valor || "";

        if (select.selectedIndex === -1) select.value = "";
    }

    // id = número -> editar esse treino | id = null -> adicionar treino novo
    function abrirFormulario(chave, id) {

        const m = modalidades[chave];

        if (!m) return;

        const novo = id === null;
        const linha = novo ? null : linhasDe(m).find(l => l.id === id);

        if (!novo && !linha) return;

        treinoEmEdicao = { chave, id };

        icone.textContent = m.icone;
        titulo.textContent = novo ? "Adicionar horário" : "Editar treino";
        contexto.textContent = m.nome;

        rotuloSalvar = novo ? "Adicionar horário" : "Salvar";
        botaoSalvar.textContent = rotuloSalvar;

        if (novo) {
            definirSelect(campoGrupo, "");
            definirSelect(campoDia, "");
            campoInicio.value = "";
            campoFim.value = "";
            definirSelect(campoLocal, m.local);   // sugere o local da modalidade, se houver
        } else {
            definirSelect(campoGrupo, linha.grupo);
            definirSelect(campoDia, linha.dia);
            campoInicio.value = linha.inicio;
            campoFim.value = linha.fim || "";
            definirSelect(campoLocal, linha.local);
        }

        esconderErro();

        modal.hidden = false;
        modal.classList.remove("aberto");
        void modal.offsetWidth;   // reinicia a animação
        modal.classList.add("aberto");

        document.body.classList.add("modal-aberto");

        // O modal de horários fica "congelado" por baixo: sem Tab nem clique nele
        modalHorarios.inert = true;

        campoGrupo.focus();
    }

    function abrirModalEdicaoTreino(chave, id) {
        abrirFormulario(chave, id);
    }

    function abrirModalNovoTreino(chave) {
        abrirFormulario(chave, null);
    }

    function fecharModalEdicaoTreino() {

        if (modal.hidden) return;

        const id = treinoEmEdicao ? treinoEmEdicao.id : null;

        modal.hidden = true;
        modal.classList.remove("aberto");

        modalHorarios.inert = false;

        // O modal de horários ainda está aberto por baixo: o fundo continua travado
        if (modalHorarios.hidden) {
            document.body.classList.remove("modal-aberto");
        }

        form.reset();
        esconderErro();

        treinoEmEdicao = null;

        // Devolve o foco: ao lápis do treino (a lista foi redesenhada)
        // ou, se estava adicionando, ao botão "Adicionar horário"
        const destino = id === null
            ? document.querySelector("#modalConteudo .btn-adicionar-horario")
            : document.querySelector(`#modalConteudo .btn-editar[data-treino="${id}"]`);

        if (destino) {
            destino.focus();
        } else if (!modalHorarios.hidden) {
            modalHorarios.querySelector(".modal-fechar").focus();
        }
    }


    /* =========================
       SALVAR
       ========================= */

    form.addEventListener("submit", async function (event) {

        event.preventDefault();

        if (!treinoEmEdicao) return;

        const { chave, id } = treinoEmEdicao;
        const m = modalidades[chave];

        const dados = {
            grupo: campoGrupo.value,
            dia: campoDia.value,
            inicio: campoInicio.value,
            fim: campoFim.value || null,
            local: campoLocal.value
        };

        const problema = validar(dados, m, id);

        if (problema) {
            esconderErro();
            mostrarErro(problema.mensagem, problema.campos);
            problema.campos[0].focus();
            return;
        }

        const atual = id === null ? null : linhasDe(m).find(l => l.id === id);

        const semMudanca = !!atual &&
            Object.keys(dados).every(campo => atual[campo] === dados[campo]);

        if (semMudanca) {
            fecharModalEdicaoTreino();
            return;
        }

        botaoSalvar.disabled = true;
        botaoSalvar.textContent = "Salvando...";

        try {

            const idFinal = await salvarTreino(chave, id, dados);

            // Atualiza a tela na hora
            agrupar(m, comMudanca(linhasDe(m), idFinal, dados));
            atualizarModal();

            treinoEmEdicao.id = idFinal;   // o foco vai para o treino que acabou de salvar
            fecharModalEdicaoTreino();

            // Destaca por um instante a linha que mudou (ou foi criada)
            const lapis = document.querySelector(`#modalConteudo .btn-editar[data-treino="${idFinal}"]`);

            if (lapis) lapis.closest("li").classList.add("horario-atualizado");

        } catch (erroSalvar) {

            console.error("Erro ao salvar treino:", erroSalvar);

            mostrarErro(
                erroSalvar.message || "Não foi possível salvar. Tente novamente.",
                []
            );

        } finally {

            botaoSalvar.disabled = false;
            botaoSalvar.textContent = rotuloSalvar;
        }
    });


    /* =========================
       FECHAR O MODAL
       ========================= */

    // Só fecha clicando fora se o clique também COMEÇOU fora da caixa
    // (evita fechar sem querer ao soltar o mouse depois de selecionar texto)
    let cliqueComecouNoFundo = false;

    modal.addEventListener("mousedown", function (event) {
        cliqueComecouNoFundo = event.target === modal;
    });

    modal.addEventListener("click", function (event) {
        if (event.target === modal && cliqueComecouNoFundo) {
            fecharModalEdicaoTreino();
        }
    });

    // Esc fecha só este modal. A captura vem antes do Esc do modal.js,
    // que senão fecharia também o modal de horários que está por baixo.
    document.addEventListener("keydown", function (event) {

        if (event.key === "Escape" && !modal.hidden) {
            event.stopPropagation();
            fecharModalEdicaoTreino();
        }

    }, true);


    /* =========================
       INICIALIZAÇÃO
       ========================= */

    // Expõe para o HTML (onclick="abrirModalEdicaoTreino(...)").
    // O modal.js só mostra o lápis e o botão de adicionar quando estas existem.
    window.abrirModalEdicaoTreino = abrirModalEdicaoTreino;
    window.abrirModalNovoTreino = abrirModalNovoTreino;
    window.fecharModalEdicaoTreino = fecharModalEdicaoTreino;
    window.excluirHorario = excluirHorario;
})();
