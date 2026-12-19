document.addEventListener("DOMContentLoaded", () => {
    const searchInput = document.getElementById("search-id");
    const clearBtn = document.getElementById("clear-search");
    const roleSelect = document.getElementById("filter-role-select");
    const rows = document.querySelectorAll("#users-tbody tr");
    const totalCount = document.getElementById("total-count");
    const noResult = document.getElementById("no-result");
    const table = document.getElementById("users-table");

    function filterUsers() {
        // Nettoyer la saisie : retirer "GWID-", espaces et zéros inutiles en début
        const rawQuery = searchInput.value.trim().toUpperCase();
        clearBtn.hidden = rawQuery === "";

        const cleanedId = rawQuery
            .replace(/^GWID-?/i, "")
            .replace(/^0+/, "");

        const selectedRole = roleSelect.value;
        let visibleCount = 0;

        rows.forEach((row) => {
            const userId = row.getAttribute("data-id"); // ex: "1", "7"
            const userRole = row.getAttribute("data-role");

            // Correspondance sur l'ID (si recherche vide ou correspondance exacte/partielle)
            const matchId =
                rawQuery === "" ||
                (cleanedId !== "" && userId === cleanedId) ||
                (cleanedId === "" && rawQuery.includes("0"));

            const matchRole = selectedRole === "" || userRole === selectedRole;

            if (matchId && matchRole) {
                row.style.display = "";
                visibleCount++;
            } else {
                row.style.display = "none";
            }
        });

        totalCount.textContent = visibleCount;
        noResult.hidden = visibleCount > 0;
        table.style.display = visibleCount > 0 ? "" : "none";
    }

    searchInput.addEventListener("input", filterUsers);
    roleSelect.addEventListener("change", filterUsers);

    clearBtn.addEventListener("click", () => {
        searchInput.value = "";
        searchInput.focus();
        filterUsers();
    });
});
