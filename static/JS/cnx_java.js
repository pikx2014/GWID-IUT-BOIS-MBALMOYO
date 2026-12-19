document.addEventListener("DOMContentLoaded", () => {
    const loginForm = document.getElementById("loginForm");
    const phoneInput = document.getElementById("telephone");
    const passwordInput = document.getElementById("password");
    const togglePasswordBtn = document.getElementById("togglePassword");
    const formMessage = document.getElementById("formMessage");

    // Icônes SVG professionnelles pour l'œil
    const eyeOpenSVG = `
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path>
            <circle cx="12" cy="12" r="3"></circle>
        </svg>`;

    const eyeOffSVG = `
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"></path>
            <line x1="1" y1="1" x2="23" y2="23"></line>
        </svg>`;

    // 1. Afficher / Masquer le mot de passe avec icône SVG
    togglePasswordBtn.addEventListener("click", () => {
        const isPassword = passwordInput.getAttribute("type") === "password";
        passwordInput.setAttribute("type", isPassword ? "text" : "password");
        togglePasswordBtn.innerHTML = isPassword ? eyeOffSVG : eyeOpenSVG;
    });

    // 2. Autoriser uniquement les chiffres et espaces dans le numéro de téléphone
    phoneInput.addEventListener("input", (e) => {
        e.target.value = e.target.value.replace(/[^0-9+\s]/g, "");
    });

    // 3. Validation légère lors de la soumission
    loginForm.addEventListener("submit", (e) => {
        const cleanPhone = phoneInput.value.replace(/\s+/g, "");

        if (cleanPhone.length < 8) {
            e.preventDefault();
            formMessage.style.color = "#dc2626"; // Rouge lisible sur fond blanc
            formMessage.textContent = "Veuillez entrer un numéro de téléphone valide.";
            return;
        }

        if (passwordInput.value.length < 4) {
            e.preventDefault();
            formMessage.style.color = "#dc2626";
            formMessage.textContent = "Le mot de passe est trop court.";
            return;
        }

        // Envoi POST normal
        formMessage.style.color = "#059669"; // Vert émeraude
        formMessage.textContent = "Connexion en cours...";
    });
});
document.addEventListener("DOMContentLoaded", () => {
    const input = document.getElementById("userIdInput");
    const wrapper = document.getElementById("idWrapper");
    const clearBtn = document.getElementById("clearIdBtn");
    const statusBadge = document.getElementById("idStatusBadge");

    if (!input) return;

    input.addEventListener("input", () => {
        // 1. Force les majuscules et retire le préfixe "GWID-" si l'utilisateur l'a collé
        let val = input.value.toUpperCase().replace(/^GWID-/, "");

        // 2. Autorise uniquement les lettres, chiffres et tirets
        val = val.replace(/[^A-Z0-9-]/g, "");
        input.value = val;

        // 3. Affiche ou masque le bouton effacer
        clearBtn.classList.toggle("hidden", val.length === 0);

        // 4. Validation visuelle en temps réel
        wrapper.classList.remove("valid", "invalid");
        statusBadge.className = "gwid-status";

        if (val.length === 0) {
            statusBadge.textContent = "";
        } else if (/^[A-Z0-9-]{1,12}$/.test(val)) {
            wrapper.classList.add("valid");
            statusBadge.classList.add("ok");
            statusBadge.textContent = "✓ Format valide";
        } else {
            wrapper.classList.add("invalid");
            statusBadge.classList.add("err");
            statusBadge.textContent = "Format invalide";
        }
    });

    // Bouton pour vider le champ en un clic
    clearBtn.addEventListener("click", () => {
        input.value = "";
        clearBtn.classList.add("hidden");
        wrapper.classList.remove("valid", "invalid");
        statusBadge.textContent = "";
        input.focus();
    });
});
