/* =========================
   MENU DA BOLINHA (canto superior direito)
   Usado nas páginas novas: alunos-professor, contato-professor
   e fale-com-professor. O HTML chama togglePerfil() no botão.
   ========================= */

function togglePerfil() {

    const menu = document.getElementById("perfilMenu");
    const botao = document.querySelector(".perfil-btn");

    const aberto = menu.classList.toggle("aberto");

    if (botao) botao.setAttribute("aria-expanded", String(aberto));
}

function fecharPerfil() {

    const menu = document.getElementById("perfilMenu");
    const botao = document.querySelector(".perfil-btn");

    if (menu) menu.classList.remove("aberto");
    if (botao) botao.setAttribute("aria-expanded", "false");
}

// Clicar fora fecha
document.addEventListener("click", function (event) {

    const perfil = document.querySelector(".perfil-container");

    if (perfil && !perfil.contains(event.target)) {
        fecharPerfil();
    }
});

// Esc fecha
document.addEventListener("keydown", function (event) {
    if (event.key === "Escape") fecharPerfil();
});
