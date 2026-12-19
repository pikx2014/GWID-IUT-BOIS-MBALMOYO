const menuToggle = document.getElementById("menuToggle");
const navLinks = document.getElementById("navLinks");
menuToggle.addEventListener("click", () => navLinks.classList.toggle("active"));

const lotInput = document.getElementById("lotInput");
const scanBtn = document.getElementById("scanBtn");
const resultBox = document.getElementById("simulatorResult");
const sampleChips = document.querySelectorAll(".sample-chip");

function verifierLot(code) {
    const cleanCode = code.trim().toUpperCase();
    const lot = lotsDatabase[cleanCode];

    if (!lot) {
        resultBox.className = "simulator-result alert";
        resultBox.innerHTML = `<h3>❌ Lot introuvable : ${cleanCode}</h3><p style="margin-top:8px; color:#fca5a5;">Ce code n'est pas enregistré dans la base GWID.</p>`;
        return;
    }

    resultBox.className = lot.alerte ? "simulator-result alert" : "simulator-result";
    const statusColor = lot.alerte ? "#ef4444" : "#22c55e";

    resultBox.innerHTML = `
        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px;">
            <h3>${lot.alerte ? "⚠️" : "✅"} Lot ${cleanCode} — ${lot.essence}</h3>
            <span style="background:${statusColor}; color:#fff; padding:4px 12px; border-radius:20px; font-size:0.8rem; font-weight:700;">${lot.statut}</span>
        </div>
        <div class="res-grid">
            <div><strong>Volume :</strong> ${lot.volume}</div>
            <div><strong>Permis légal :</strong> ${lot.permis}</div>
            <div><strong>Parcelle d'origine :</strong> ${lot.origine}</div>
            <div><strong>Détenteur actuel :</strong> ${lot.detenteur}</div>
            <div><strong>Dernier point GPS :</strong> ${lot.gps}</div>
            <div><strong>Empreinte Carbone :</strong> ${lot.carbone}</div>
        </div>
        <p style="margin-top:15px; padding-top:12px; border-top:1px solid #334155; font-size:0.9rem; color:#cbd5e1;"><strong>Trajet horodaté :</strong> ${lot.historique}</p>
    `;
}

scanBtn.addEventListener("click", () => verifierLot(lotInput.value));
sampleChips.forEach(chip => {
    chip.addEventListener("click", () => {
        const code = chip.getAttribute("data-code");
        lotInput.value = code;
        verifierLot(code);
    });
});


    document.addEventListener('DOMContentLoaded', () => {
        const menuToggle = document.querySelector('.menu-toggle');
        const navLinks = document.querySelector('.nav-links');

        if (menuToggle && navLinks) {
            // Ouvre ou ferme le menu au clic sur l'icône
            menuToggle.addEventListener('click', () => {
                navLinks.classList.toggle('active');
                menuToggle.textContent = navLinks.classList.contains('active') ? '✕' : '☰';
            });

            // Ferme automatiquement le menu quand on clique sur un lien (ex: Enjeux, Solution...)
            navLinks.querySelectorAll('a').forEach(link => {
                link.addEventListener('click', () => {
                    navLinks.classList.remove('active');
                    menuToggle.textContent = '☰';
                });
            });
        }
    });



verifierLot("GWID-2026-MBM-0001");

const demoForm = document.getElementById("demoForm");
const formMessage = document.getElementById("formMessage");
demoForm.addEventListener("submit", (e) => {
    e.preventDefault();
    formMessage.textContent = "✅ Merci ! Votre demande d'accès pilote GWID a bien été enregistrée.";
    demoForm.reset();
});


    const menuToggle = document.querySelector('.menu-toggle');
    const navLinks = document.querySelector('.nav-links');

    if (menuToggle && navLinks) {
        menuToggle.addEventListener('click', () => {
            navLinks.classList.toggle('active');
        });

        navLinks.querySelectorAll('a').forEach(link => {
            link.addEventListener('click', () => {
                navLinks.classList.remove('active');
            });
        });
    }


