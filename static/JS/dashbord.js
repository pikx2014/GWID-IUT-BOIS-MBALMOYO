document.addEventListener("DOMContentLoaded", () => {
    // 1. Pré-remplit les coordonnées GPS dès le chargement pour le formulaire de scan
    if ("geolocation" in navigator) {
        navigator.geolocation.getCurrentPosition((pos) => {
            const latInput = document.getElementById("gpsLat");
            const lngInput = document.getElementById("gpsLng");
            if (latInput && lngInput) {
                latInput.value = pos.coords.latitude.toFixed(5);
                lngInput.value = pos.coords.longitude.toFixed(5);
            }
        });
    }

    // 2. Barre de recherche en temps réel dans le fil d'actualité
    const searchInput = document.getElementById("searchInput");
    if (searchInput) {
        searchInput.addEventListener("input", (e) => {
            const terme = e.target.value.toLowerCase();
            document.querySelectorAll(".post-card").forEach(card => {
                card.style.display = card.dataset.search.toLowerCase().includes(terme) ? "block" : "none";
            });
        });
    }

    // 3. Onglets de filtre dans la barre supérieure
    document.querySelectorAll(".nav-tab").forEach(tab => {
        tab.addEventListener("click", () => {
            document.querySelectorAll(".nav-tab").forEach(t => t.classList.remove("active"));
            tab.classList.add("active");
            filterFeed(tab.dataset.filter);
        });
    });
});

// === FONCTIONS GLOBALES DU FIL ET DE LA MODALE ===
function filterFeed(type) {
    document.querySelectorAll(".post-card").forEach(card => {
        if (type === "ALL") {
            card.style.display = "block";
        } else if (type === "ALERTE") {
            card.style.display = (card.dataset.alerte === "1" || card.dataset.statut === "BLOQUE") ? "block" : "none";
        } else {
            card.style.display = card.dataset.statut === type ? "block" : "none";
        }
    });
}

function openModal(id, actionPreselectionnee = null) {
    const modal = document.getElementById(id);
    if (!modal) return;
    modal.style.display = "flex";
    const selectAction = document.getElementById("modalActionType");
    if (actionPreselectionnee && selectAction) {
        selectAction.value = actionPreselectionnee;
    }
}

function closeModal(id) {
    const modal = document.getElementById(id);
    if (modal) modal.style.display = "none";
}

function escapeHtml(text) {
    const div = document.createElement("div");
    div.textContent = text;
    return div.innerHTML;
}
document.addEventListener("DOMContentLoaded", () => {
    const currentUserId = parseInt(document.body.dataset.userId, 10);
    const btnShowChat = document.getElementById("btnShowChat");
    const btnShowMap = document.getElementById("btnShowMap");
    const chatView = document.getElementById("chatView");
    const mapView = document.getElementById("mapView");
    const unreadBadge = document.getElementById("unreadBadge");
    const chatMessages = document.getElementById("chatMessages");
    const chatForm = document.getElementById("chatForm");
    const chatInput = document.getElementById("chatInput");

    let unreadCount = 0;

    // 1. Bascule vers la vue Tchat Global
    if (btnShowChat) {
        btnShowChat.addEventListener("click", () => {
            btnShowChat.classList.add("active");
            if (btnShowMap) btnShowMap.classList.remove("active");
            if (chatView) chatView.classList.remove("hidden");
            if (mapView) mapView.classList.add("hidden");

            unreadCount = 0;
            if (unreadBadge) unreadBadge.classList.add("hidden");
            if (chatMessages) chatMessages.scrollTop = chatMessages.scrollHeight;
        });
    }

    // 2. Scroller tout en bas au chargement
    if (chatMessages) chatMessages.scrollTop = chatMessages.scrollHeight;

    // 3. Envoi d'un message via POST /send_message
    if (chatForm) {
        chatForm.addEventListener("submit", async (e) => {
            e.preventDefault();
            const contenu = chatInput.value.trim();
            if (!contenu) return;
            chatInput.value = "";

            try {
                const res = await fetch("/send_message", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ contenu })
                });
                const data = await res.json();
                if (data.success) appendMessage(data.message);
            } catch (err) {
                console.error("Erreur envoi message :", err);
            }
        });
    }

    // 4. Affichage d'une bulle de message
    function appendMessage(msg) {
        if (document.querySelector(`[data-msg-id="${msg.id_msg}"]`)) return;
        const isMine = msg.id_utilisateur === currentUserId;
        const bubble = document.createElement("div");
        bubble.className = `chat-bubble ${isMine ? "mine" : ""}`;
        bubble.dataset.msgId = msg.id_msg;
        bubble.innerHTML = `
            <div class="chat-meta">
                <strong>${escapeHtml(msg.nom_complet)}</strong>
                <span class="mini-role">${escapeHtml(msg.role)}</span>
            </div>
            <p>${escapeHtml(msg.contenu)}</p>
            <span class="chat-time">${msg.heure.slice(11, 16)}</span>
        `;
        chatMessages.appendChild(bubble);
        chatMessages.scrollTop = chatMessages.scrollHeight;

        if (chatView && chatView.classList.contains("hidden") && !isMine && unreadBadge) {
            unreadCount++;
            unreadBadge.textContent = unreadCount;
            unreadBadge.classList.remove("hidden");
        }
    }

    // 5. Actualisation automatique toutes les 3 secondes
    setInterval(async () => {
        if (!chatMessages) return;
        const bubbles = chatMessages.querySelectorAll(".chat-bubble");
        const lastId = bubbles.length ? bubbles[bubbles.length - 1].dataset.msgId : 0;
        try {
            const res = await fetch(`/get_messages?last_id=${lastId}`);
            const nouveaux = await res.json();
            nouveaux.forEach(appendMessage);
        } catch (err) {
            console.error("Erreur actualisation tchat :", err);
        }
    }, 3000);
});

// === FONCTION GLOBALE POUR DISCUTER D'UN LOT ===
function focusChatWithLot(codeLot) {
    document.getElementById("btnShowChat")?.click();
    const input = document.getElementById("chatInput");
    if (input) {
        input.value = `Concernant le lot ${codeLot} : `;
        input.focus();
    }
}
document.addEventListener("DOMContentLoaded", () => {
    const btnShowChat = document.getElementById("btnShowChat");
    const btnShowMap = document.getElementById("btnShowMap");
    const chatView = document.getElementById("chatView");
    const mapView = document.getElementById("mapView");
    const gpsStatusText = document.getElementById("gpsStatusText");
    const recenterMapBtn = document.getElementById("recenterMapBtn");

    let map = null;
    let userMarker = null;
    let currentCoords = [3.5210, 11.5045]; // Mbalmayo par défaut

    // 1. Bascule vers la vue Carte Satellite
    if (btnShowMap) {
        btnShowMap.addEventListener("click", () => {
            btnShowMap.classList.add("active");
            if (btnShowChat) btnShowChat.classList.remove("active");
            if (mapView) mapView.classList.remove("hidden");
            if (chatView) chatView.classList.add("hidden");

            if (!map) {
                initMap();
            } else {
                setTimeout(() => map.invalidateSize(), 150);
            }
            locateUser();
        });
    }

    // 2. Initialisation de la carte satellite Leaflet
    function initMap() {
        const mapContainer = document.getElementById("userMap");
        if (!mapContainer) return;

        map = L.map("userMap").setView(currentCoords, 13);

        L.tileLayer("https://arcgisonline.com{z}/{y}/{x}", {
            attribution: "Tiles &copy; Esri",
            maxZoom: 19
        }).addTo(map);

        // Ajout des marqueurs des mouvements récents affichés sur la page
        document.querySelectorAll(".post-card").forEach(card => {
            const metaText = card.querySelector(".post-meta-grid")?.textContent || "";
            const match = metaText.match(/GPS\s*:\s*([-\d.]+)\s*,\s*([-\d.]+)/);
            const title = card.querySelector(".action-banner")?.textContent.trim() || "Lot GWID";
            if (match) {
                L.circleMarker([parseFloat(match[1]), parseFloat(match[2])], {
                    radius: 7,
                    fillColor: "#16a34a",
                    color: "#ffffff",
                    weight: 2,
                    fillOpacity: 0.95
                }).addTo(map).bindPopup(`<b>${escapeHtml(title)}</b>`);
            }
        });

        setTimeout(() => map.invalidateSize(), 150);
    }

    // 3. Géolocalisation de l'utilisateur
    function locateUser() {
        if (!("geolocation" in navigator)) {
            if (gpsStatusText) gpsStatusText.textContent = "GPS indisponible — Zone Mbalmayo";
            placeMarker(currentCoords, "Zone Mbalmayo");
            return;
        }
        if (gpsStatusText) gpsStatusText.textContent = "Localisation GPS en cours...";

        navigator.geolocation.getCurrentPosition(
            (pos) => {
                currentCoords = [pos.coords.latitude, pos.coords.longitude];
                const latInput = document.getElementById("gpsLat");
                const lngInput = document.getElementById("gpsLng");
                if (latInput && lngInput) {
                    latInput.value = pos.coords.latitude.toFixed(5);
                    lngInput.value = pos.coords.longitude.toFixed(5);
                }
                if (gpsStatusText) gpsStatusText.textContent = `GPS actif (±${Math.round(pos.coords.accuracy)} m)`;
                placeMarker(currentCoords, "Votre position actuelle");
            },
            () => {
                if (gpsStatusText) gpsStatusText.textContent = "GPS refusé — Vue Mbalmayo";
                placeMarker(currentCoords, "Centre Mbalmayo");
            },
            { enableHighAccuracy: true, timeout: 8000 }
        );
    }

    function placeMarker(coords, label) {
        if (!map) return;
        map.setView(coords, 15);
        if (userMarker) {
            userMarker.setLatLng(coords).setPopupContent(`<b>${label}</b>`).openPopup();
        } else {
            userMarker = L.marker(coords).addTo(map).bindPopup(`<b>${label}</b>`).openPopup();
        }
    }

    if (recenterMapBtn) {
        recenterMapBtn.addEventListener("click", locateUser);
    }
});
document.addEventListener("DOMContentLoaded", () => {
    const sidebarRight = document.getElementById("sidebarRight");
    const btnHideSidebar = document.getElementById("btnHideSidebar");
    const btnRestoreSidebar = document.getElementById("btnRestoreSidebar");
    const mapView = document.getElementById("mapView");

    if (sidebarRight && btnHideSidebar && btnRestoreSidebar) {
        // Masquer le panneau droit
        btnHideSidebar.addEventListener("click", () => {
            sidebarRight.classList.add("hidden");
            btnRestoreSidebar.classList.remove("hidden");
        });

        // Réafficher le panneau droit
        btnRestoreSidebar.addEventListener("click", () => {
            sidebarRight.classList.remove("hidden");
            btnRestoreSidebar.classList.add("hidden");

            // Redimensionner la carte Leaflet si elle est affichée
            if (mapView && !mapView.classList.contains("hidden") && typeof map !== "undefined") {
                setTimeout(() => {
                    map.invalidateSize();
                }, 100);
            }
        });
    }
});
document.addEventListener("DOMContentLoaded", () => {
    const sidebarRight = document.getElementById("sidebarRight");
    const btnHideSidebar = document.getElementById("btnHideSidebar");
    const btnRestoreSidebar = document.getElementById("btnRestoreSidebar");
    const mapView = document.getElementById("mapView");
    // Cible le conteneur principal de ta page (ou document.body par défaut)
    const mainLayout = document.querySelector(".dashboard-container, .dashboard-layout, main") || document.body;

    if (sidebarRight && btnHideSidebar && btnRestoreSidebar) {
        // Masquer le panneau droit et élargir/centrer le fil
        btnHideSidebar.addEventListener("click", () => {
            sidebarRight.classList.add("hidden");
            btnRestoreSidebar.classList.remove("hidden");
            mainLayout.classList.add("right-panel-hidden");
        });

        // Réafficher le panneau droit et restaurer la mise en page
        btnRestoreSidebar.addEventListener("click", () => {
            sidebarRight.classList.remove("hidden");
            btnRestoreSidebar.classList.add("hidden");
            mainLayout.classList.remove("right-panel-hidden");

            if (mapView && !mapView.classList.contains("hidden") && typeof map !== "undefined") {
                setTimeout(() => {
                    map.invalidateSize();
                }, 100);
            }
        });
    }
});
