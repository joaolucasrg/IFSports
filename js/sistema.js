// =================================
// SISTEMA PRINCIPAL iFSport
// =================================



// Criar treinos iniciais

if(!localStorage.getItem("treinos")){


    localStorage.setItem(
        "treinos",
        JSON.stringify([])
    );


}






// Pegar treinos


function pegarTreinos(){


    return JSON.parse(

        localStorage.getItem("treinos")

    ) || [];


}


function verificarHorarios(){



    let agora = new Date();




    let treinos =
    pegarTreinos();





    treinos = treinos.filter(treino=>{



        if(!treino.data || !treino.horario){

            return true;

        }





        let dataTreino = new Date(

            treino.data + "T" + treino.horario

        );





        return dataTreino > agora;



    });






    localStorage.setItem(

        "treinos",

        JSON.stringify(treinos)

    );



}








// Executa automaticamente

verificarHorarios();









// =================================
// SAIR DO SISTEMA
// =================================


function sair() {
    encerrarSessao();
}

// =================================
// COMPETIÇÕES
//
// As competições e as FASES de cada uma são FIXAS: ficam aqui, no código
// (e, com o mesmo "id", na tabela competicao_fase do banco).
// Ninguém adiciona, remove ou renomeia fases: o professor só altera as DATAS
// de cada fase ou marca a fase como "Ainda não divulgada".
//
// Cada fase guarda:
//   divulgada: true  -> inicio ("AAAA-MM-DD") e fim (opcional, ou null)
//   divulgada: false -> inicio e fim sempre null
// =================================

// Ano das datas padrão abaixo. Datas editadas guardam o ano completo e só
// aparecem com o ano na tela quando forem de outro ano.
const ANO_COMPETICOES = 2026;

const TEXTO_NAO_DIVULGADA = "Ainda não divulgada";

const COMPETICOES_API = "/api/competicoes";
const CHAVE_COMPETICOES = "competicoesDatas";

// "06-16" -> "2026-06-16"
function dataPadrao(mesDia) {
    return ANO_COMPETICOES + "-" + mesDia;
}

const COMPETICOES = [
    {
        id: "intercampi",
        nome: "Jogos Intercampi",
        logo: "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcQ_RQ3eiorgFUFZ3fHGdGv2R4IdKnkaqiHD_dP_rZ_L-Q&s=10",
        datas: [
            { id: "intercampi-polo",      etapa: "Etapa Polo",      inicio: dataPadrao("06-16"), fim: dataPadrao("06-19") },
            { id: "intercampi-estadual",  etapa: "Etapa Estadual",  inicio: dataPadrao("08-24"), fim: dataPadrao("08-29") },
            { id: "intercampi-nordeste",  etapa: "Etapa Nordeste",  inicio: dataPadrao("09-13"), fim: dataPadrao("09-18") },
            { id: "intercampi-nacional",  etapa: "Etapa Nacional",  inicio: dataPadrao("10-19"), fim: dataPadrao("10-23") }
        ]
    },
    {
        id: "jerns",
        nome: "JERNS",
        logo: "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRyYPYQHDqjEgeSsgrzFB-FnBW93lB1Yx5dOkIRHfyVwjL0TyPuBD0e6bg&s=10",
        datas: [
            { id: "jerns-regional", etapa: "Fase Regional", inicio: dataPadrao("08-10"), fim: dataPadrao("08-29") },
            { id: "jerns-final",    etapa: "Fase Final",    inicio: dataPadrao("11-09"), fim: dataPadrao("11-30") }
        ]
    },
    {
        id: "juverns",
        nome: "JUVERNS",
        logo: "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcT2KKMH-_EMC_eNnRaIR4vV0eO-st3tbp_SGDCHEndNujeZjgRQOzD5TvY&s=10",
        datas: [
            { id: "juverns-periodo", etapa: "Período", inicio: dataPadrao("06-30"), fim: dataPadrao("07-04") }
        ]
    },
    {
        id: "jomec",
        nome: "JOMEC",
        logo: "https://jomec.lmcampeao.com.br/Imagens/JOMEC.png",
        datas: [
            { id: "jomec-periodo", etapa: "Período", inicio: dataPadrao("10-13"), fim: dataPadrao("10-30") }
        ]
    }
];


// ---------- validação ----------

// "2026-02-30" não existe: confere se a data volta igual depois de convertida
function dataIsoValida(valor) {

    if (typeof valor !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(valor)) {
        return false;
    }

    const [ano, mes, dia] = valor.split("-").map(Number);
    const data = new Date(Date.UTC(ano, mes - 1, dia));

    return data.getUTCFullYear() === ano &&
        data.getUTCMonth() === mes - 1 &&
        data.getUTCDate() === dia;
}

// Devolve a fase no formato padrão { divulgada, inicio, fim } ou null se for inválida
function normalizarFase(fase) {

    if (!fase || typeof fase !== "object" || typeof fase.divulgada !== "boolean") {
        return null;
    }

    if (!fase.divulgada) {
        return { divulgada: false, inicio: null, fim: null };
    }

    const inicio = fase.inicio;
    const fim = fase.fim || null;

    if (!dataIsoValida(inicio)) return null;

    if (fim !== null && (!dataIsoValida(fim) || fim < inicio)) return null;

    return { divulgada: true, inicio, fim };
}


// ---------- texto na tela ----------

// "2026-06-16" -> "16/06" (ou "16/06/2027" se não for do ano padrão)
function formatarDataCompeticao(iso, comAno) {

    const [ano, mes, dia] = iso.split("-");

    return comAno ? `${dia}/${mes}/${ano}` : `${dia}/${mes}`;
}

// { divulgada, inicio, fim } -> "16/06 a 19/06" | "16/06" | "Ainda não divulgada"
function textoPeriodo(fase) {

    if (!fase.divulgada) return TEXTO_NAO_DIVULGADA;

    const comAno = [fase.inicio, fase.fim].some(d =>
        d && Number(d.slice(0, 4)) !== ANO_COMPETICOES
    );

    if (!fase.fim || fase.fim === fase.inicio) {
        return formatarDataCompeticao(fase.inicio, comAno);
    }

    return formatarDataCompeticao(fase.inicio, comAno) + " a " +
        formatarDataCompeticao(fase.fim, comAno);
}


// ---------- armazenamento local (cópia das datas do servidor) ----------

function lerDatasSalvas() {

    try {

        const valor = JSON.parse(localStorage.getItem(CHAVE_COMPETICOES));

        return valor && typeof valor === "object" && !Array.isArray(valor)
            ? valor
            : {};

    } catch (e) {

        return {};

    }
}

function gravarDatasSalvas(mapa) {

    try {

        localStorage.setItem(CHAVE_COMPETICOES, JSON.stringify(mapa));

    } catch (e) {

        // sem localStorage a página só mostra as datas padrão

    }
}


// ---------- leitura ----------

// Competições com as datas já aplicadas por cima das datas padrão.
// Só as fases que existem aqui são lidas: o que não for fase fixa é ignorado.
function pegarCompeticoes(){

    const salvas = lerDatasSalvas();

    return COMPETICOES.map(comp => ({

        ...comp,

        datas: comp.datas.map(fase => {

            const dados = normalizarFase(salvas[fase.id]) ||
                { divulgada: true, inicio: fase.inicio, fim: fase.fim };

            return {
                id: fase.id,
                etapa: fase.etapa,
                ...dados,
                periodo: textoPeriodo(dados)
            };

        })

    }));

}


// ---------- servidor ----------

// Busca as datas salvas no servidor e atualiza a cópia local.
// Se o servidor não responder, continua valendo o que já estava salvo.
async function sincronizarCompeticoes() {

    try {

        const resposta = await fetch(COMPETICOES_API, { credentials: "include" });

        if (!resposta.ok) return false;

        const fases = await resposta.json();

        if (!Array.isArray(fases)) return false;

        const idsFixos = new Set(
            COMPETICOES.flatMap(comp => comp.datas.map(fase => fase.id))
        );

        const mapa = {};

        fases.forEach(fase => {

            const normal = normalizarFase(fase);

            if (normal && idsFixos.has(fase.id)) mapa[fase.id] = normal;

        });

        gravarDatasSalvas(mapa);

        return true;

    } catch (erro) {

        console.error("Erro ao buscar as datas das competições:", erro);

        return false;

    }
}

// Salva as datas de TODAS as fases de uma competição de uma vez.
// fases = { "jerns-regional": { divulgada, inicio, fim }, ... }
// Só aceita as fases fixas da competição; qualquer erro vira um Error com a
// mensagem pronta para aparecer no modal.
async function salvarDatasCompeticao(idCompeticao, fases) {

    const comp = COMPETICOES.find(c => c.id === idCompeticao);

    if (!comp) throw new Error("Competição não encontrada.");

    const lista = comp.datas.map(fase => {

        const normal = normalizarFase(fases[fase.id]);

        if (!normal) throw new Error(`Data inválida em "${fase.etapa}".`);

        return { id: fase.id, ...normal };

    });

    let resposta;

    try {

        resposta = await fetch(`${COMPETICOES_API}/${idCompeticao}`, {
            method: "PUT",
            credentials: "include",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ fases: lista })
        });

    } catch (erro) {

        throw new Error("Não foi possível conectar ao servidor.");

    }

    let dados = {};

    try { dados = await resposta.json(); } catch (e) { /* resposta sem corpo */ }

    if (!resposta.ok) {
        throw new Error(dados.mensagem || "Erro ao salvar as datas.");
    }

    // O servidor aceitou: atualiza a cópia local
    const mapa = lerDatasSalvas();

    lista.forEach(({ id, ...normal }) => { mapa[id] = normal; });

    gravarDatasSalvas(mapa);

}
