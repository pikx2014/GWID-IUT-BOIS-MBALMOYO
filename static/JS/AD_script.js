document.addEventListener("DOMContentLoaded", () => {
    // Sécurité : récupère les données injectées par Flask (ou structure vide par défaut)
    const state = typeof AdminState !== "undefined" ? AdminState : {
        demandesInscription: [],
        utilisateursValides: [],
        alertesIA: [],
        lotsBois: []
    };

    let currentRejectId = null;

    // 1. Navigation entre les onglets
    document.querySelectorAll(".nav-item").forEach(btn => {
        btn.addEventListener("click", () => {
            document.querySelectorAll(".nav-item").forEach(b => b.classList.remove("active"));
            document.querySelectorAll(".tab-panel").forEach(p => p.classList.remove("active"));
            btn.classList.add("active");
            document.getElementById(`tab-${btn.dataset.tab}`).classList.add("active");
        });
    });

    // 2. Notification Toast
    function showToast(message) {
        const toast = document.getElementById("toast");
        toast.textContent = message;
        toast.classList.add("show");
        setTimeout(() => toast.classList.remove("show"), 3200);
    }

    // 3. Mise à jour dynamique des badges et KPI
    function updateCounters() {
        const pendingCount = state.demandesInscription.filter(d => d.statut_demande === "EN_ATTENTE").length;
        const alertCount = state.alertesIA.filter(a => a.statut === "BLOQUE").length;

        document.getElementById("pendingBadge").textContent = pendingCount;
        document.getElementById("kpiPending").textContent = pendingCount;
        document.getElementById("alertBadge").textContent = alertCount;
        document.getElementById("kpiAlerts").textContent = alertCount;
    }

    // 4. Affichage des demandes d'inscription
    function renderDemandes() {
        const filter = document.getElementById("filterStatutDemande").value;
        const tbody = document.getElementById("demandesTableBody");
        tbody.innerHTML = "";

        const filtered = state.demandesInscription.filter(d => filter === "TOUS" || d.statut_demande === filter);

        if (filtered.length === 0) {
            tbody.innerHTML = `<tr><td colspan="8" style="text-align:center;color:var(--text-light);padding:24px;">Aucune demande trouvée pour ce filtre.</td></tr>`;
            return;
        }

        filtered.forEach(d => {
            const tr = document.createElement("tr");
            let actionHTML = "";

            if (d.statut_demande === "EN_ATTENTE") {
                actionHTML = `
                    <div class="action-group">
                        <button class="btn-approve" onclick="approuverDemande(${d.id_inscription})">Approuver</button>
                        <button class="btn-reject" onclick="ouvrirModaleRejet(${d.id_inscription})">Rejeter</button>
                    </div>`;
            } else if (d.statut_demande === "APPROUVEE") {
                actionHTML = `<span style="color:var(--primary);font-size:0.8rem;font-weight:600;">Compte activé</span>`;
            } else {
                const motifText = d.motif_rejet || "Non précisé";
                actionHTML = `<span style="color:var(--danger);font-size:0.78rem;" title="${motifText}">Motif : ${motifText}</span>`;
            }

            tr.innerHTML = `
                <td><strong>#${d.id_inscription}</strong></td>
                <td><strong>${d.nom_complet}</strong></td>
                <td>${d.entreprise || "-"}</td>
                <td>${d.telephone}</td>
                <td><span class="role-tag">${d.role}</span></td>
                <td style="color:var(--text-light);font-size:0.82rem;">${d.date_creation}</td>
                <td><span class="status-badge status-${d.statut_demande}">${d.statut_demande.replace("_", " ")}</span></td>
                <td>${actionHTML}</td>
            `;
            tbody.appendChild(tr);
        });
    }

    // 5. Action : Approuver une demande (Sauvegarde en base SQLite via Flask)
    window.approuverDemande = async (id) => {
        const demande = state.demandesInscription.find(d => d.id_inscription === id);
        if (!demande) return;

        try {
            const response = await fetch(`/admin/approuver/${id}`, { method: "POST" });
            if (!response.ok) throw new Error("Erreur serveur");

            demande.statut_demande = "APPROUVEE";
            state.utilisateursValides.push({
                id: state.utilisateursValides.length + 1,
                nom_complet: demande.nom_complet,
                entreprise: demande.entreprise,
                telephone: demande.telephone,
                role: demande.role,
                actif: 1
            });

            updateCounters();
            renderDemandes();
            renderUsers();
            showToast(`Compte de ${demande.nom_complet} approuvé et enregistré en base.`);
        } catch (err) {
            showToast("Erreur lors de l'enregistrement en base de données.");
        }
    };

    // 6. Action : Rejeter une demande (Modale + Sauvegarde SQLite)
    window.ouvrirModaleRejet = (id) => {
        const demande = state.demandesInscription.find(d => d.id_inscription === id);
        if (!demande) return;
        currentRejectId = id;
        document.getElementById("rejectTargetName").textContent = `Motif du rejet pour ${demande.nom_complet} (${demande.entreprise || "Indépendant"}) :`;
        document.getElementById("rejectReason").value = "";
        document.getElementById("rejectModal").classList.add("active");
    };

    document.getElementById("cancelRejectBtn").addEventListener("click", () => {
        document.getElementById("rejectModal").classList.remove("active");
    });

    document.getElementById("confirmRejectBtn").addEventListener("click", async () => {
        const motif = document.getElementById("rejectReason").value.trim() || "Dossier incomplet ou non conforme.";
        const demande = state.demandesInscription.find(d => d.id_inscription === currentRejectId);
        if (!demande) return;

        try {
            const response = await fetch(`/admin/rejeter/${currentRejectId}`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ motif })
            });
            if (!response.ok) throw new Error("Erreur serveur");

            demande.statut_demande = "REJETEE";
            demande.motif_rejet = motif;

            document.getElementById("rejectModal").classList.remove("active");
            updateCounters();
            renderDemandes();
            showToast(`Demande #${currentRejectId} rejetée.`);
        } catch (err) {
            showToast("Erreur lors de la mise à jour en base de données.");
        }
    });

    // 7. Affichage des alertes IA & GPS
    function renderAlertes() {
        const container = document.getElementById("alertesList");
        container.innerHTML = "";

        if (state.alertesIA.length === 0) {
            container.innerHTML = `<p style="color:var(--text-light);">Aucune anomalie détectée actuellement.</p>`;
            return;
        }

        state.alertesIA.forEach(a => {
            const card = document.createElement("div");
            card.className = "alert-card";
            card.innerHTML = `
                <div class="alert-card-top">
                    <h3>${a.code} • ${a.essence}</h3>
                    <span class="prob-pill">Score IA : ${(a.probabilite_fraude * 100).toFixed(0)} %</span>
                </div>
                <p>${a.motif || "Anomalie de traçabilité signalée."}</p>
                <div style="display:flex;justify-content:space-between;align-items:center;">
                    <span class="status-badge status-${a.statut}">${a.statut}</span>
                    ${a.statut === "BLOQUE"
                        ? `<button class="btn-unblock" onclick="leverBlocage(${a.id_lot})">Lever le blocage après contrôle</button>`
                        : `<span style="color:var(--primary);font-size:0.82rem;font-weight:600;">Contrôle validé</span>`
                    }
                </div>
            `;
            container.appendChild(card);
        });
    }

    // 8. Action : Lever le blocage d'un lot
    window.leverBlocage = async (idLot) => {
        const alerte = state.alertesIA.find(a => a.id_lot === idLot);
        if (!alerte) return;

        try {
            const response = await fetch(`/admin/debloquer/${idLot}`, { method: "POST" });
            if (!response.ok) throw new Error("Erreur serveur");

            alerte.statut = "EN_TRANSIT";
            const lot = state.lotsBois.find(l => l.code === alerte.code);
            if (lot) lot.statut = "EN_TRANSIT";

            updateCounters();
            renderAlertes();
            renderLots();
            showToast(`Blocage levé pour le lot ${alerte.code}.`);
        } catch (err) {
            showToast("Erreur lors du déblocage du lot.");
        }
    };

    // 9. Affichage du registre des lots
    function renderLots() {
        const tbody = document.getElementById("lotsTableBody");
        tbody.innerHTML = state.lotsBois.map(l => `
            <tr>
                <td><strong>${l.code}</strong></td>
                <td>${l.essence}</td>
                <td>${l.volume} m³</td>
                <td>${l.origine}</td>
                <td><span class="status-badge status-${l.statut}">${l.statut.replace("_", " ")}</span></td>
                <td><span class="status-badge status-${l.sync}">${l.sync}</span></td>
            </tr>
        `).join("");
    }

    // 10. Affichage des utilisateurs actifs
    function renderUsers() {
        const tbody = document.getElementById("usersTableBody");
        tbody.innerHTML = state.utilisateursValides.map(u => `
            <tr>
                <td>#${u.id}</td>
                <td><strong>${u.nom_complet}</strong></td>
                <td>${u.entreprise || "-"}</td>
                <td>${u.telephone}</td>
                <td><span class="role-tag">${u.role}</span></td>
                <td><span class="status-badge status-APPROUVEE">ACTIF</span></td>
            </tr>
        `).join("");
    }

    document.getElementById("filterStatutDemande").addEventListener("change", renderDemandes);

    // Initialisation globale
    updateCounters();
    renderDemandes();
    renderAlertes();
    renderLots();
    renderUsers();
});
