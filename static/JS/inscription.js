// 1. OBJET JAVASCRIPT CONTENANT LES 4 IMAGES ET LEURS ATTRIBUTS
const slidesData = [
    {
        image: "static/images/GWD/logo.jpg",
        badge: "Étape 1 • Enregistrement Forêt",
        titre: "1 Lot = 1 QR Code = 1 Histoire",
        description: "Créez votre compte acteur et tracez vos lots hors connexion dès la coupe à Mbalmayo."
    },
    {
        image: "static/images/GWD/carte.jpg",
        badge: "Étape 2 • Transport & GPS",
        titre: "Suivi des mouvements en temps réel",
        description: "Sécurisez chaque transfert entre la forêt, les dépôts et les scieries."
    },
    {
        image: "static/images/GWD/forestier.jpg",
        badge: "Étape 3 • Contrôle & Conformité",
        titre: "Vérification en moins de 30 secondes",
        description: "Accédez aux marchés internationaux grâce aux normes APV-FLEGT et EUDR."
    },
    {
        image: "static/images/GWD/logo.jpg",
        badge: "Étape 4 • Impact Durable",
        titre: "Valorisez le bois légal camerounais",
        description: "Mesurez l'empreinte carbone logistique de chaque chargement."
    }
];

// 2. INJECTION DANS #carousel ET ROTATION TOUTES LES 10 SECONDES
const carousel = document.getElementById("carousel");
const INTERVAL_MS = 10000;
let currentIndex = 0;
let startTime = Date.now();

function injectSlide(index) {
    const item = slidesData[index];
    carousel.style.backgroundImage = `url('${item.image}')`;

    const dotsHTML = slidesData.map((_, i) =>
        `<span class="dot ${i === index ? "active" : ""}" data-index="${i}"></span>`
    ).join("");

    carousel.innerHTML = `
        <div class="slide-caption">
            <span class="badge">${item.badge}</span>
            <h2>${item.titre}</h2>
            <p>${item.description}</p>
        </div>
        <div class="carousel-footer">
            <div class="dots">${dotsHTML}</div>
            <div class="progress-container">
                <div class="progress-bar" id="progressBar"></div>
            </div>
        </div>
    `;

    carousel.querySelectorAll(".dot").forEach(dot => {
        dot.addEventListener("click", () => {
            injectSlide(parseInt(dot.getAttribute("data-index"), 10));
        });
    });

    currentIndex = index;
    startTime = Date.now();
}

function animateCarousel() {
    const elapsed = Date.now() - startTime;
    const progress = Math.min((elapsed / INTERVAL_MS) * 100, 100);
    const bar = document.getElementById("progressBar");
    if (bar) bar.style.width = progress + "%";

    if (elapsed >= INTERVAL_MS) {
        injectSlide((currentIndex + 1) % slidesData.length);
    }
    requestAnimationFrame(animateCarousel);
}

injectSlide(0);
requestAnimationFrame(animateCarousel);

// 3. HORODATAGE AUTOMATIQUE (date_creation = CURRENT_TIMESTAMP)
const dateCreationInput = document.getElementById("date_creation");
function majHorodatage() {
    const now = new Date();
    dateCreationInput.value = now.toISOString().slice(0, 19).replace("T", " ");
}
majHorodatage();

// 4. VALIDATION AVANT ENVOI À FLASK
const registerForm = document.getElementById("registerForm");
const registerFeedback = document.getElementById("registerFeedback");

registerForm.addEventListener("submit", (e) => {
    const pwd = document.getElementById("mot_de_passe").value;
    const confirmPwd = document.getElementById("confirm_mot_de_passe").value;

    if (pwd !== confirmPwd) {
        e.preventDefault();
        registerFeedback.style.color = "#dc2626";
        registerFeedback.textContent = "❌ Les deux mots de passe ne correspondent pas.";
        return;
    }

    majHorodatage();
});

// 5. AFFICHER / MASQUER LES MOTS DE PASSE (ICÔNES SVG)
const svgEyeOpen = `
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/>
        <circle cx="12" cy="12" r="3"/>
    </svg>`;

const svgEyeClosed = `
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <path d="M9.88 9.88a3 3 0 1 0 4.24 4.24"/>
        <path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68"/>
        <path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61"/>
        <line x1="2" x2="22" y1="2" y2="22"/>
    </svg>`;

document.querySelectorAll(".toggle-pwd").forEach(btn => {
    btn.addEventListener("click", () => {
        const input = document.getElementById(btn.getAttribute("data-target"));
        const isPassword = input.type === "password";

        input.type = isPassword ? "text" : "password";
        btn.innerHTML = isPassword ? svgEyeClosed : svgEyeOpen;
        btn.setAttribute("aria-label", isPassword ? "Masquer le mot de passe" : "Afficher le mot de passe");
    });
});
