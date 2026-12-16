/* =========================
   COMPETIÇÕES

   Aluno: o modal só mostra as datas de cada fase.
   Professor (tliniprofessor.html, com window.COMPETICOES_EDITAVEL = true):
   o mesmo modal vira um formulário para editar as DATAS.

   As fases são fixas (vêm de COMPETICOES, em js/sistema.js): aqui não
   existe como adicionar, remover ou renomear fase.
   ========================= */

(function () {

    let modal = null;
    let botaoOrigem = null;

    let competicaoAberta = null;   // id da competição que está no modal
    let formAlterado = false;      // o professor já mexeu no formulário?
    let salvando = false;

    function editavel() {
        return window.COMPETICOES_EDITAVEL === true;
    }

    function escapar(texto) {
        return String(texto).replace(/[&<>"']/g, c => ({
            "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
        }[c]));
    }

    // Monta a logo; se a imagem não carregar, mostra um troféu
    function criarLogo(comp) {

        const img = document.createElement("img");

        img.src = comp.logo;
        img.alt = "Logo " + comp.nome;
        img.loading = "lazy";

        img.onerror = function () {

            const fallback = document.createElement("span");

            fallback.className = "comp-logo-fallback";
            fallback.innerHTML = ICONES.trofeu;

            img.replaceWith(fallback);

        };

        return img;

    }


    // Usa o modal que já existe na página; se não existir, cria um
    function garantirModal() {

        if (modal) return modal;

        modal = document.getElementById("modalCompeticao");

        if (!modal) {

            modal = document.createElement("div");
            modal.className = "modal-overlay";
            modal.id = "modalCompeticao";
            modal.hidden = true;

            modal.innerHTML = `
                <div class="modal" role="dialog" aria-modal="true" aria-labelledby="modalCompTitulo">
                    <div class="modal-topo">
                        <button type="button" class="modal-fechar" aria-label="Fechar">×</button>
                        <div class="modal-icone" id="modalCompIcone"></div>
                        <h3 id="modalCompTitulo"></h3>
                    </div>
                    <div class="modal-corpo" id="modalCompConteudo"></div>
                </div>
            `;

            document.body.appendChild(modal);

            modal.querySelector(".modal-fechar")
                .addEventListener("click", () => fecharModalCompeticao());

        }

        // Fecha clicando fora da caixa, mas só se o clique também COMEÇOU fora
        // (evita perder o que foi digitado ao soltar o mouse fora do campo)
        let cliqueComecouNoFundo = false;

        modal.addEventListener("mousedown", e => {
            cliqueComecouNoFundo = e.target === modal;
        });

        modal.addEventListener("click", e => {
            if (e.target === modal && cliqueComecouNoFundo) fecharModalCompeticao();
        });

        // Fecha com ESC
        document.addEventListener("keydown", e => {
            if (e.key === "Escape" && !modal.hidden) fecharModalCompeticao();
        });

        return modal;

    }


    /* =========================
       MODO LEITURA (aluno)
       ========================= */

    function htmlLeitura(comp) {

        return '<section class="modal-grupo">' +
            '<h4>Datas</h4>' +
            '<ul class="modal-horarios">' +
            comp.datas.map(d =>
                `<li><strong>${escapar(d.etapa)}</strong>` +
                `<span${d.divulgada ? "" : ' class="data-nao-divulgada"'}>${escapar(d.periodo)}</span></li>`
            ).join("") +
            '</ul></section>';

    }


    /* =========================
       MODO EDIÇÃO (professor)
       ========================= */

    function htmlEdicao(comp) {

        const linhas = comp.datas.map(d => {

            const id = escapar(d.id);

            return `
                <li class="fase-edicao${d.divulgada ? "" : " sem-data"}" data-fase="${id}">

                    <strong class="fase-nome">${escapar(d.etapa)}</strong>

                    <div class="fase-campos">

                        <div>
                            <label class="campo-label" for="faseInicio-${id}">Início</label>
                            <input class="campo-input fase-inicio" type="date" id="faseInicio-${id}"
                                value="${d.divulgada ? d.inicio : ""}" ${d.divulgada ? "" : "disabled"}>
                        </div>

                        <div>
                            <label class="campo-label" for="faseFim-${id}">Término <small>(opcional)</small></label>
                            <input class="campo-input fase-fim" type="date" id="faseFim-${id}"
                                value="${d.divulgada && d.fim ? d.fim : ""}" ${d.divulgada ? "" : "disabled"}>
                        </div>

                        <label class="fase-toggle" for="faseNd-${id}">
                            <input type="checkbox" class="fase-nd" id="faseNd-${id}" ${d.divulgada ? "" : "checked"}>
                            <span>Ainda não divulgada</span>
                        </label>

                    </div>

                </li>`;

        }).join("");

        return `
            <form id="formDatasCompeticao" class="form-datas" novalidate>

                <p class="senha-aviso">As fases são fixas: aqui você altera só as datas.</p>

                <ul class="fase-lista">${linhas}</ul>

                <!-- Fica colado no fundo do modal: o erro e os botões
                     continuam à vista mesmo com a lista rolada -->
                <div class="datas-rodape">

                    <p class="campo-erro" id="erroDatasCompeticao" role="alert" hidden></p>

                    <div class="form-acoes">
                        <button type="button" class="btn-cancelar" id="cancelarDatasCompeticao">Cancelar</button>
                        <button type="submit" class="btn-salvar">Salvar datas</button>
                    </div>

                </div>

            </form>`;

    }

    function campoErro() {
        return document.getElementById("erroDatasCompeticao");
    }

    function mostrarErro(mensagem, campo) {

        const erro = campoErro();

        erro.textContent = mensagem;
        erro.hidden = false;

        if (campo) {
            campo.classList.add("invalido");
            campo.focus();
        }

    }

    function esconderErro() {

        const erro = campoErro();

        if (erro) erro.hidden = true;

        document.querySelectorAll("#formDatasCompeticao .invalido")
            .forEach(c => c.classList.remove("invalido"));

    }

    // "Ainda não divulgada" marcado: datas desabilitadas e vazias.
    // Desmarcado: datas habilitadas (volta o que estava antes de marcar).
    function aplicarEstadoFase(linha, restaurar) {

        const naoDivulgada = linha.querySelector(".fase-nd").checked;

        linha.classList.toggle("sem-data", naoDivulgada);

        linha.querySelectorAll('input[type="date"]').forEach(campo => {

            if (naoDivulgada) {

                if (campo.value) campo.dataset.anterior = campo.value;

                campo.value = "";
                campo.disabled = true;
                campo.classList.remove("invalido");

            } else {

                campo.disabled = false;

                if (restaurar && campo.dataset.anterior) {
                    campo.value = campo.dataset.anterior;
                }

                delete campo.dataset.anterior;

            }

        });

    }

    function ligarFormulario(comp) {

        const form = document.getElementById("formDatasCompeticao");

        form.querySelectorAll(".fase-edicao").forEach(linha => {

            const inicio = linha.querySelector(".fase-inicio");
            const fim = linha.querySelector(".fase-fim");

            linha.querySelector(".fase-nd").addEventListener("change", () => {
                aplicarEstadoFase(linha, true);
                formAlterado = true;
                esconderErro();
            });

            inicio.addEventListener("input", () => {
                fim.min = inicio.value || "";
                formAlterado = true;
                esconderErro();
            });

            fim.addEventListener("input", () => {
                formAlterado = true;
                esconderErro();
            });

            fim.min = inicio.value || "";

        });

        document.getElementById("cancelarDatasCompeticao")
            .addEventListener("click", () => fecharModalCompeticao());

        form.addEventListener("submit", e => {
            e.preventDefault();
            salvarFormulario();
        });

    }

    // Lê o formulário e valida. Devolve { fases } ou mostra o erro e devolve null.
    function lerFormulario(comp) {

        const form = document.getElementById("formDatasCompeticao");
        const fases = {};

        for (const fase of comp.datas) {

            const linha = form.querySelector(`[data-fase="${fase.id}"]`);

            if (linha.querySelector(".fase-nd").checked) {
                fases[fase.id] = { divulgada: false, inicio: null, fim: null };
                continue;
            }

            const inicio = linha.querySelector(".fase-inicio");
            const fim = linha.querySelector(".fase-fim");

            if (!inicio.value) {
                mostrarErro(
                    `Informe a data de início de "${fase.etapa}" ou marque "Ainda não divulgada".`,
                    inicio
                );
                return null;
            }

            if (fim.value && fim.value < inicio.value) {
                mostrarErro(
                    `Em "${fase.etapa}", o término precisa ser igual ou depois do início.`,
                    fim
                );
                return null;
            }

            fases[fase.id] = {
                divulgada: true,
                inicio: inicio.value,
                fim: fim.value || null
            };

        }

        return fases;

    }

    function semMudanca(comp, fases) {

        return comp.datas.every(d => {

            const novo = fases[d.id];

            return d.divulgada === novo.divulgada &&
                d.inicio === novo.inicio &&
                (d.fim || null) === novo.fim;

        });

    }

    async function salvarFormulario() {

        if (salvando) return;

        const comp = pegarCompeticoes().find(c => c.id === competicaoAberta);

        if (!comp) return;

        esconderErro();

        const fases = lerFormulario(comp);

        if (!fases) return;

        if (semMudanca(comp, fases)) {
            fecharModalCompeticao(true);
            return;
        }

        const botao = document.querySelector("#formDatasCompeticao .btn-salvar");

        salvando = true;
        botao.disabled = true;
        botao.textContent = "Salvando...";

        try {

            await salvarDatasCompeticao(comp.id, fases);

            const idSalvo = comp.id;

            salvando = false;   // senão o fechamento abaixo é ignorado
            fecharModalCompeticao(true);

            // Destaca por um instante o card que acabou de ser atualizado
            const card = document.querySelector(`.comp-card[data-comp="${idSalvo}"]`);

            if (card) {
                card.classList.remove("atualizado");
                void card.offsetWidth;
                card.classList.add("atualizado");
            }

        } catch (erro) {

            console.error("Erro ao salvar as datas:", erro);

            mostrarErro(erro.message || "Não foi possível salvar. Tente novamente.");

        } finally {

            salvando = false;
            botao.disabled = false;
            botao.textContent = "Salvar datas";

        }

    }


    /* =========================
       ABRIR / FECHAR
       ========================= */

    function desenharModal(comp) {

        const caixa = modal.querySelector(".modal");

        caixa.classList.toggle("modal-datas", editavel());

        const conteudo = document.getElementById("modalCompConteudo");

        if (editavel()) {
            conteudo.innerHTML = htmlEdicao(comp);
            ligarFormulario(comp);
        } else {
            conteudo.innerHTML = htmlLeitura(comp);
        }

    }

    function abrirModalCompeticao(id) {

        const comp = pegarCompeticoes().find(c => c.id === id);

        if (!comp) return;

        const m = garantirModal();

        botaoOrigem = document.activeElement;
        competicaoAberta = id;
        formAlterado = false;

        const icone = document.getElementById("modalCompIcone");

        icone.innerHTML = "";
        icone.classList.add("com-logo");
        icone.appendChild(criarLogo(comp));

        document.getElementById("modalCompTitulo").textContent = comp.nome;

        desenharModal(comp);

        m.hidden = false;
        m.classList.remove("aberto");
        void m.offsetWidth;   // reinicia a animação
        m.classList.add("aberto");

        document.body.classList.add("modal-aberto");

        m.querySelector(".modal-fechar").focus();

        // Confere com o servidor em segundo plano. Se as datas mudaram e o
        // professor ainda não mexeu em nada, redesenha com as datas novas.
        sincronizarCompeticoes().then(ok => {

            if (!ok || competicaoAberta !== id || m.hidden || formAlterado) return;

            const form = document.getElementById("formDatasCompeticao");

            if (form && form.contains(document.activeElement)) return;

            const atual = pegarCompeticoes().find(c => c.id === id);

            if (atual) desenharModal(atual);

        });

    }

    // forcar = true: fecha sem perguntar (depois de salvar ou sem mudanças)
    function fecharModalCompeticao(forcar) {

        if (!modal || modal.hidden || salvando) return;

        if (forcar !== true && formAlterado &&
            !confirm("Descartar as alterações nas datas?")) {
            return;
        }

        modal.hidden = true;
        modal.classList.remove("aberto");

        document.body.classList.remove("modal-aberto");

        competicaoAberta = null;
        formAlterado = false;

        if (botaoOrigem) botaoOrigem.focus();

    }


    function carregarCompeticoes() {

        const grid = document.getElementById("listaCompeticoes");

        if (!grid) return;   // página sem a seção: não faz nada

        grid.innerHTML = "";

        pegarCompeticoes().forEach(comp => {

            const card = document.createElement("article");
            card.className = "comp-card";
            card.dataset.comp = comp.id;

            const logoBox = document.createElement("div");
            logoBox.className = "comp-logo";
            logoBox.appendChild(criarLogo(comp));

            const nome = document.createElement("h3");
            nome.textContent = comp.nome;

            const botao = document.createElement("button");
            botao.type = "button";
            botao.className = "btn-datas";
            botao.textContent = editavel() ? "Editar datas" : "Datas";
            botao.addEventListener("click", () => abrirModalCompeticao(comp.id));

            card.append(logoBox, nome, botao);
            grid.appendChild(card);

        });

        // Traz do servidor as datas mais recentes para a próxima abertura
        sincronizarCompeticoes();

    }


    // Expõe para o HTML antigo (onclick="fecharModalCompeticao()") continuar funcionando
    window.abrirModalCompeticao = abrirModalCompeticao;
    window.fecharModalCompeticao = fecharModalCompeticao;

    document.addEventListener("DOMContentLoaded", carregarCompeticoes);

})();
