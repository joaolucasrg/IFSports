/* =========================
   VALIDAÇÕES COMPARTILHADAS (DATA DE NASCIMENTO E MATRÍCULA)

   Este arquivo é a ÚNICA fonte das regras. Ele funciona nos dois lados:
   - Navegador: <script src="js/validacoes.js"> cria `window.Validacoes`
     (feedback rápido para quem está digitando).
   - Backend:   const Validacoes = require('../../js/validacoes');
     (validação definitiva, que não depende do navegador).

   Assim a regra não pode ficar diferente entre o formulário e a API.
   Cada função devolve { valido, mensagem, ... } com texto pronto para exibir.
   ========================= */

(function (global, criar) {
    const api = criar();

    if (typeof module === "object" && module.exports) {
        module.exports = api;          // Node (backend)
    } else {
        global.Validacoes = api;       // navegador
    }
})(typeof self !== "undefined" ? self : this, function () {

    /* =========================
       DATA DE NASCIMENTO
       Regras: ano com exatamente 4 dígitos, entre 2000 e o ano atual
       (lido na hora da validação, nunca fixo no código), data real do
       calendário e não posterior a hoje.
       ========================= */

    const ANO_MINIMO_NASCIMENTO = 2000;

    // Ano atual, sempre calculado na hora
    function anoAtual(agora = new Date()) {
        return agora.getFullYear();
    }

    // Limites para os atributos min/max de <input type="date">
    function limitesNascimento(agora = new Date()) {
        return {
            min: `${ANO_MINIMO_NASCIMENTO}-01-01`,
            max: `${anoAtual(agora)}-12-31`
        };
    }

    /**
     * Valida e normaliza uma data de nascimento.
     * Aceita "AAAA-MM-DD" (input type="date", cadastro) ou
     * "DD/MM/AAAA" (campo com máscara de "Meus dados").
     * Devolve { valido, mensagem, iso } (iso = "AAAA-MM-DD" quando válida).
     */
    function validarDataNascimento(valor, agora = new Date()) {
        const erro = mensagem => ({ valido: false, mensagem, iso: null });
        const texto = typeof valor === "string" ? valor.trim() : "";

        if (!texto) return erro("Informe sua data de nascimento.");

        // Separa dia, mês e ano nos dois formatos aceitos.
        // O ano é lido com \d+ de propósito: assim "202600" chega até a
        // checagem de tamanho abaixo, em vez de cair num erro genérico.
        let m = texto.match(/^(\d+)-(\d{2})-(\d{2})$/);
        let ano, mes, dia, anoTexto;

        if (m) {
            [, anoTexto, mes, dia] = m;
        } else if ((m = texto.match(/^(\d{2})\/(\d{2})\/(\d+)$/))) {
            [, dia, mes, anoTexto] = m;
        } else {
            return erro("Data inválida. Informe uma data completa, como 15/03/2005.");
        }

        if (anoTexto.length !== 4) {
            return erro("O ano deve ter exatamente 4 dígitos (ex.: 2005).");
        }

        ano = Number(anoTexto);
        mes = Number(mes);
        dia = Number(dia);

        if (ano < ANO_MINIMO_NASCIMENTO) {
            return erro(`O ano de nascimento deve ser ${ANO_MINIMO_NASCIMENTO} ou posterior.`);
        }

        const atual = anoAtual(agora);

        if (ano > atual) {
            return erro(`O ano de nascimento não pode ser maior que ${atual}.`);
        }

        // A data precisa existir no calendário (rejeita 30/02, 31/04 etc.)
        const data = new Date(Date.UTC(ano, mes - 1, dia));

        if (data.getUTCFullYear() !== ano ||
            data.getUTCMonth() !== mes - 1 ||
            data.getUTCDate() !== dia) {
            return erro("Essa data não existe. Confira o dia e o mês.");
        }

        // Dentro do ano atual, ainda não pode ser um dia que não chegou
        const hoje = Date.UTC(atual, agora.getMonth(), agora.getDate());

        if (data.getTime() > hoje) {
            return erro("A data de nascimento não pode ser uma data futura.");
        }

        const iso = [
            String(ano),
            String(mes).padStart(2, "0"),
            String(dia).padStart(2, "0")
        ].join("-");

        return { valido: true, mensagem: "", iso };
    }


    /* =========================
       MATRÍCULA (14 DÍGITOS)

       Estrutura:  AAAA  S  CC  CCC  NNNN
         AAAA  ano de ingresso ........ 20XX (começa com "20")
         S     semestre ............... 1 ou 2
         CC    campus ................. 01 a 30
         CCC   curso .................. 3 dígitos quaisquer
         NNNN  nº de ordem na turma ... 0[01]XX (começa com 0, depois 0 ou 1,
                                         e os dois últimos são dígitos)

       Exemplo: 2025 1 05 401 0012  ->  20251054010012
       ========================= */

    const MATRICULA_REGEX = new RegExp(
        "^" +
        "20\\d{2}" +                 // ano: 20XX
        "[12]" +                     // semestre: 1 ou 2
        "(?:0[1-9]|[12]\\d|30)" +    // campus: 01 a 30
        "\\d{3}" +                   // curso: 3 dígitos
        "0[01]\\d{2}" +              // ordem: 0[01]XX
        "$"
    );

    // Texto de apoio anexado às mensagens de erro da matrícula
    const AJUDA_MATRICULA =
        "Formato: ano (20XX) + semestre (1 ou 2) + campus (01 a 30) + " +
        "curso (3 dígitos) + nº de ordem (ex.: 0012). Exemplo: 20251054010012.";

    /**
     * Valida a matrícula pelo padrão estrutural de 14 dígitos.
     * Devolve { valido, mensagem, matricula } (matricula = texto sem espaços
     * nas pontas). O veredito vem sempre de MATRICULA_REGEX; as checagens
     * parciais só servem para dizer ao usuário o que está errado.
     */
    function validarMatricula(valor) {
        const texto = typeof valor === "string" ? valor.trim() : "";
        const erro = mensagem => ({ valido: false, mensagem, matricula: null });

        if (!texto) return erro("Informe sua matrícula.");

        if (MATRICULA_REGEX.test(texto)) {
            return { valido: true, mensagem: "", matricula: texto };
        }

        // Matrícula inválida: explica o motivo mais provável
        if (!/^\d+$/.test(texto)) {
            return erro(`A matrícula deve ter somente números. ${AJUDA_MATRICULA}`);
        }

        if (texto.length !== 14) {
            return erro(`A matrícula deve ter 14 dígitos, e você digitou ${texto.length}. ${AJUDA_MATRICULA}`);
        }

        if (!/^20/.test(texto)) {
            return erro(`Matrícula inválida: o ano deve começar com 20 (ex.: 2025). ${AJUDA_MATRICULA}`);
        }

        if (!/^\d{4}[12]/.test(texto)) {
            return erro(`Matrícula inválida: o semestre (5º dígito) deve ser 1 ou 2. ${AJUDA_MATRICULA}`);
        }

        if (!/^\d{5}(?:0[1-9]|[12]\d|30)/.test(texto)) {
            return erro(`Matrícula inválida: o código do campus (6º e 7º dígitos) deve estar entre 01 e 30. ${AJUDA_MATRICULA}`);
        }

        return erro(`Matrícula inválida: o número de ordem (4 últimos dígitos) deve seguir o padrão 0[0 ou 1]XX, como 0012 ou 0125. ${AJUDA_MATRICULA}`);
    }

    return {
        ANO_MINIMO_NASCIMENTO,
        MATRICULA_REGEX,
        anoAtual,
        limitesNascimento,
        validarDataNascimento,
        validarMatricula
    };
});
