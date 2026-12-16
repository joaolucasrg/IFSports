/* =========================
   ÍCONES SVG
   Substituem os emojis do site. O tamanho segue o font-size do container
   (classe .icone) e a cor segue o "color" (stroke: currentColor).
   Este arquivo precisa vir ANTES dos outros scripts que usam ICONES.
   Só entram em innerHTML os SVGs fixos daqui, nunca texto que vem do banco.
   ========================= */

const ICONES = {
    bola: `<svg viewBox="0 0 24 24" class="icone" aria-hidden="true"><path d="M3 12a9 9 0 1 0 18 0a9 9 0 1 0 -18 0" /><path d="M12 7l4.76 3.45l-1.76 5.55h-6l-1.76 -5.55l4.76 -3.45" /><path d="M12 7v-4m3 13l2.5 3m-.74 -8.55l3.74 -1.45m-11.44 7.05l-2.56 2.95m.74 -8.55l-3.74 -1.45" /></svg>`,

    campo: `<svg viewBox="0 0 24 24" class="icone" aria-hidden="true"><path d="M9 12a3 3 0 1 0 6 0a3 3 0 1 0 -6 0" /><path d="M3 9h3v6h-3l0 -6" /><path d="M18 9h3v6h-3l0 -6" /><path d="M3 7a2 2 0 0 1 2 -2h14a2 2 0 0 1 2 2v10a2 2 0 0 1 -2 2h-14a2 2 0 0 1 -2 -2v-10" /><path d="M12 5l0 14" /></svg>`,

    handebol: `<svg viewBox="0 0 24 24" class="icone" aria-hidden="true"><path d="M13 21l3.5 -2l-4.5 -4l2 -4.5" /><path d="M5 7l4 3l5 .5l4 2.5l2.5 3" /><path d="M4 20l5 -1l1.5 -2" /><path d="M13.007 8a2 2 0 1 0 4 0a2 2 0 1 0 -4 0" /><path d="M6.007 3.5a1.5 1.5 0 1 0 3 0a1.5 1.5 0 1 0 -3 0" /></svg>`,

    basquete: `<svg viewBox="0 0 24 24" class="icone" aria-hidden="true"><path d="M3 12a9 9 0 1 0 18 0a9 9 0 1 0 -18 0" /><path d="M5.65 5.65l12.7 12.7" /><path d="M5.65 18.35l12.7 -12.7" /><path d="M12 3a9 9 0 0 0 9 9" /><path d="M3 12a9 9 0 0 1 9 9" /></svg>`,

    volei: `<svg viewBox="0 0 24 24" class="icone" aria-hidden="true"><path d="M3 12a9 9 0 1 0 18 0a9 9 0 1 0 -18 0" /><path d="M12 12a8 8 0 0 0 8 4" /><path d="M7.5 13.5a12 12 0 0 0 8.5 6.5" /><path d="M12 12a8 8 0 0 0 -7.464 4.928" /><path d="M12.951 7.353a12 12 0 0 0 -9.88 4.111" /><path d="M12 12a8 8 0 0 0 -.536 -8.928" /><path d="M15.549 15.147a12 12 0 0 0 1.38 -10.611" /></svg>`,

    natacao: `<svg viewBox="0 0 24 24" class="icone" aria-hidden="true"><path d="m11 10-4 5"/><path d="M2 15q2.5 2 5 0t5 0 5 0 5 0"/><path d="M2 20q2.5 2 5 0t5 0 5 0 5 0"/><path d="M6 4s.17 4.706 5 6c.978.262 2.092.617 2.745 1C16.315 12.507 17 15 17 15"/><circle cx="14.914" cy="6.414" r="1" fill="currentColor"/></svg>`,

    atletismo: `<svg viewBox="0 0 24 24" class="icone" aria-hidden="true"><path d="M14.007 5a2 2 0 1 0 4 0a2 2 0 0 0 -4 0" /><path d="M7 17l5 1l.75 -1.5" /><path d="M18 21v-4l-4 -3l1 -6" /><path d="M10 12v-3l5 -1l3 3l3 1" /><path d="M10 5h-4" /><path d="M6 10h-4" /></svg>`,

    tenismesa: `<svg viewBox="0 0 24 24" class="icone" aria-hidden="true"><path d="M12.718 20.713a7.64 7.64 0 0 1 -7.48 -12.755l.72 -.72a7.643 7.643 0 0 1 9.105 -1.283l2.387 -2.345a2.08 2.08 0 0 1 3.057 2.815l-.116 .126l-2.346 2.387a7.644 7.644 0 0 1 -1.052 8.864" /><path d="M11 18a3 3 0 1 0 6 0a3 3 0 1 0 -6 0" /><path d="M9.3 5.3l9.4 9.4" /></svg>`,

    perfil: `<svg viewBox="0 0 24 24" class="icone" aria-hidden="true"><path d="M12 2a5 5 0 1 1 -5 5l.005 -.217a5 5 0 0 1 4.995 -4.783z" /><path d="M14 14a5 5 0 0 1 5 5v1a2 2 0 0 1 -2 2h-10a2 2 0 0 1 -2 -2v-1a5 5 0 0 1 5 -5h4z" /></svg>`,

    relogio: `<svg viewBox="0 0 24 24" class="icone" aria-hidden="true"><path d="M3 12a9 9 0 1 0 18 0a9 9 0 1 0 -18 0" /><path d="M12 12h3.5" /><path d="M12 7v5" /></svg>`,

    local: `<svg viewBox="0 0 24 24" class="icone icone-local" aria-hidden="true"><path d="M18.364 4.636a9 9 0 0 1 .203 12.519l-.203 .21l-4.243 4.242a3 3 0 0 1 -4.097 .135l-.144 -.135l-4.244 -4.243a9 9 0 0 1 12.728 -12.728zm-6.364 3.364a3 3 0 1 0 0 6a3 3 0 0 0 0 -6" /></svg>`,

    grupo: `<svg viewBox="0 0 24 24" class="icone" aria-hidden="true"><path d="M3 19h13.485a1 1 0 0 0 .814 -.419l4.286 -6a1 1 0 0 0 0 -1.162l-4.286 -6a1 1 0 0 0 -.814 -.419h-13.485l5 7l-5 7" /><path d="M10 19l4.585 -6.419a1 1 0 0 0 0 -1.162l-4.585 -6.419" /></svg>`,

    conversa: `<svg viewBox="0 0 24 24" class="icone" aria-hidden="true"><path d="M20.901 14.995l-.044 -.006a.4 .4 0 0 1 -.102 -.02l-.045 -.012l-.048 -.017l-.045 -.016l-.043 -.02l-.045 -.022l-.04 -.024l-.044 -.026l-.043 -.032l-.036 -.027a1 1 0 0 1 -.073 -.066l-2.707 -2.707h-6.586a2 2 0 0 1 -2 -2v-6a2 2 0 0 1 2 -2h9a2 2 0 0 1 2 2v10a1 1 0 0 1 -.076 .383l-.02 .043l-.022 .045l-.024 .04l-.026 .044l-.032 .043l-.027 .036a1 1 0 0 1 -.578 .347l-.052 .008l-.044 .006a1 1 0 0 1 -.198 0" /><path d="M7 8.999v1.001a4 4 0 0 0 4 4h4v3a2 2 0 0 1 -2 2h-6.586l-2.707 2.707c-.63 .63 -1.707 .184 -1.707 -.707v-10a2 2 0 0 1 2 -2z" /></svg>`,

    sair: `<svg viewBox="0 0 24 24" class="icone" aria-hidden="true"><path d="M10 8v-2a2 2 0 0 1 2 -2h7a2 2 0 0 1 2 2v12a2 2 0 0 1 -2 2h-7a2 2 0 0 1 -2 -2v-2" /><path d="M15 12h-12l3 -3" /><path d="M6 15l-3 -3" /></svg>`,

    lixeira: `<svg viewBox="0 0 24 24" class="icone" aria-hidden="true"><path d="M4 7l16 0" /><path d="M10 11l0 6" /><path d="M14 11l0 6" /><path d="M5 7l1 12a2 2 0 0 0 2 2h8a2 2 0 0 0 2 -2l1 -12" /><path d="M9 7v-3a1 1 0 0 1 1 -1h4a1 1 0 0 1 1 1v3" /></svg>`,

    lixeiraX: `<svg viewBox="0 0 24 24" class="icone" aria-hidden="true"><path d="M4 7h16" /><path d="M5 7l1 12a2 2 0 0 0 2 2h8a2 2 0 0 0 2 -2l1 -12" /><path d="M9 7v-3a1 1 0 0 1 1 -1h4a1 1 0 0 1 1 1v3" /><path d="M10 12l4 4m0 -4l-4 4" /></svg>`,

    medalha: `<svg viewBox="0 0 24 24" class="icone" aria-hidden="true"><path d="M7.21 15 2.66 7.14a2 2 0 0 1 .13-2.2L4.4 2.8A2 2 0 0 1 6 2h12a2 2 0 0 1 1.6.8l1.6 2.14a2 2 0 0 1 .14 2.2L16.79 15"/><path d="M11 12 5.12 2.2"/><path d="m13 12 5.88-9.8"/><path d="M8 7h8"/><circle cx="12" cy="17" r="5"/><path d="M12 18v-2h-.5"/></svg>`,

    grafico: `<svg viewBox="0 0 24 24" class="icone" aria-hidden="true"><path d="M3 13a1 1 0 0 1 1 -1h4a1 1 0 0 1 1 1v6a1 1 0 0 1 -1 1h-4a1 1 0 0 1 -1 -1l0 -6" /><path d="M15 9a1 1 0 0 1 1 -1h4a1 1 0 0 1 1 1v10a1 1 0 0 1 -1 1h-4a1 1 0 0 1 -1 -1l0 -10" /><path d="M9 5a1 1 0 0 1 1 -1h4a1 1 0 0 1 1 1v14a1 1 0 0 1 -1 1h-4a1 1 0 0 1 -1 -1l0 -14" /><path d="M4 20h14" /></svg>`,

    contato: `<svg viewBox="0 0 24 24" class="icone" aria-hidden="true"><path d="M20 6v12a2 2 0 0 1 -2 2h-10a2 2 0 0 1 -2 -2v-12a2 2 0 0 1 2 -2h10a2 2 0 0 1 2 2" /><path d="M10 16h6" /><path d="M11 11a2 2 0 1 0 4 0a2 2 0 1 0 -4 0" /><path d="M4 8h3" /><path d="M4 12h3" /><path d="M4 16h3" /></svg>`,

    trofeu: `<svg viewBox="0 0 24 24" class="icone" aria-hidden="true"><path d="M8 21l8 0" /><path d="M12 17l0 4" /><path d="M7 4l10 0" /><path d="M17 4v8a5 5 0 0 1 -10 0v-8" /><path d="M3 9a2 2 0 1 0 4 0a2 2 0 1 0 -4 0" /><path d="M17 9a2 2 0 1 0 4 0a2 2 0 1 0 -4 0" /></svg>`,

    calendario: `<svg viewBox="0 0 24 24" class="icone" aria-hidden="true"><path d="M4 7a2 2 0 0 1 2 -2h12a2 2 0 0 1 2 2v12a2 2 0 0 1 -2 2h-12a2 2 0 0 1 -2 -2v-12" /><path d="M16 3v4" /><path d="M8 3v4" /><path d="M4 11h16" /></svg>`,

    alerta: `<svg viewBox="0 0 24 24" class="icone" aria-hidden="true"><path d="M12 9v4" /><path d="M10.363 3.591l-8.106 13.534a1.914 1.914 0 0 0 1.636 2.871h16.214a1.914 1.914 0 0 0 1.636 -2.87l-8.106 -13.536a1.914 1.914 0 0 0 -3.274 0" /><path d="M12 16h.01" /></svg>`,

    email: `<svg viewBox="0 0 24 24" class="icone" aria-hidden="true"><path d="M3 7a2 2 0 0 1 2 -2h14a2 2 0 0 1 2 2v10a2 2 0 0 1 -2 2h-14a2 2 0 0 1 -2 -2v-10" /><path d="M3 7l9 6l9 -6" /></svg>`,

    professor: `<svg viewBox="0 0 24 24" class="icone" aria-hidden="true"><path d="M8 19h-3a2 2 0 0 1 -2 -2v-10a2 2 0 0 1 2 -2h14a2 2 0 0 1 2 2v11a1 1 0 0 1 -1 1" /><path d="M12 14a2 2 0 1 0 4.001 -.001a2 2 0 0 0 -4.001 .001" /><path d="M17 19a2 2 0 0 0 -2 -2h-2a2 2 0 0 0 -2 2" /></svg>`,

    mais: `<svg viewBox="0 0 24 24" class="icone" aria-hidden="true"><path d="M12 5l0 14" /><path d="M5 12l14 0" /></svg>`,

    prancheta: `<svg viewBox="0 0 24 24" class="icone" aria-hidden="true"><path d="M9 5h-2a2 2 0 0 0 -2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2 -2v-12a2 2 0 0 0 -2 -2h-2" /><path d="M9 5a2 2 0 0 1 2 -2h2a2 2 0 0 1 2 2a2 2 0 0 1 -2 2h-2a2 2 0 0 1 -2 -2" /><path d="M9 12h6" /><path d="M9 16h6" /></svg>`
};

// A chave é o slug sem hífens, então "tenis-de-mesa" e "tenismesa" funcionam.
const ICONES_POR_SLUG = {
    futsal:      ICONES.bola,
    futebol:     ICONES.campo,
    handebol:    ICONES.handebol,
    basquete:    ICONES.basquete,
    volei:       ICONES.volei,
    natacao:     ICONES.natacao,
    atletismo:   ICONES.atletismo,
    tenisdemesa: ICONES.tenismesa,
    tenismesa:   ICONES.tenismesa
};

// SVG do esporte a partir do slug; sem correspondência, devolve a medalha.
function svgDoEsporte(slug) {
    const chave = String(slug || "").toLowerCase().replace(/[^a-z]/g, "");

    return ICONES_POR_SLUG[chave] || ICONES.medalha;
}
