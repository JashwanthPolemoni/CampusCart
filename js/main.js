/* =========================================================
   CAMPUSCART
   Main Landing Script (Smooth Scroll, Live Campus Board)
   ========================================================= */

document.addEventListener("DOMContentLoaded", function () {
    setupSmoothNavigation();
    setupProductHearts();
    setupLandingSearch();
    loadLiveLandingData();
});

/* =========================
   1. SMOOTH NAVIGATION
   ========================= */
function setupSmoothNavigation() {
    const links = document.querySelectorAll('a[href^="#"]');

    links.forEach(function (link) {
        link.addEventListener("click", function (event) {
            const targetId = this.getAttribute("href");
            if (!targetId || targetId === "#") return;

            const target = document.querySelector(targetId);
            if (target) {
                event.preventDefault();
                target.scrollIntoView({ behavior: "smooth" });
            }
        });
    });
}

/* =========================
   2. HERO SEARCH REDIRECT
   ========================= */
function setupLandingSearch() {
    const searchForm = document.getElementById("landingSearchForm");
    const searchInput = document.getElementById("landingSearchInput");
    if (!searchForm || !searchInput) return;

    searchForm.addEventListener("submit", function (event) {
        event.preventDefault();
        const query = searchInput.value.trim();
        window.location.href = query
            ? `products.html?search=${encodeURIComponent(query)}`
            : "products.html";
    });
}

/* =========================
   3. LIVE DATABASE PREVIEW ON LANDING
   ========================= */
async function loadLiveLandingData() {
    const liveGrid = document.getElementById("landingRecentGrid");
    const heroList = document.getElementById("heroPreviewList");
    if (!liveGrid && !heroList) return;
    if (!window.CampusCart || !window.CampusCart.fetchProducts) return;

    try {
        const products = await window.CampusCart.fetchProducts();
        if (!Array.isArray(products) || products.length === 0) {
            if (liveGrid) {
                liveGrid.innerHTML = `
                    <div class="empty-products" style="grid-column: 1 / -1;">
                        <h3>No items posted just yet</h3>
                        <p>Be the first student on campus to list a textbook, calculator, or gadget.</p>
                        <a href="sell.html" class="btn btn-primary">Post a Listing</a>
                    </div>
                `;
            }
            return;
        }

        // Update hero preview list with latest 3 real items from MongoDB
        if (heroList) {
            const topThree = products.slice(0, 3);
            heroList.innerHTML = "";
            topThree.forEach(item => {
                const id = item._id || item.customId;
                const condMap = { new: "Like New", good: "Good Condition", used: "Used" };
                const condLabel = condMap[item.condition] || "Good Condition";
                const locMap = { college: "Campus", library: "Library", canteen: "Canteen", hostel: "Hostel" };
                const locLabel = locMap[item.location] || "Campus";

                const imgHtml = item.imageUrl
                    ? `<img src="${item.imageUrl}" alt="${escapeLandingHTML(item.name)}">`
                    : `<div class="product-placeholder" style="font-size:1.25rem;">${window.CampusCart.getCategoryIconSVG(item.category)}</div>`;

                const link = document.createElement("a");
                link.href = `product-details.html?id=${id}`;
                link.className = "product-preview";
                link.innerHTML = `
                    <div class="product-image">${imgHtml}</div>
                    <div class="product-info">
                        <h3>${escapeLandingHTML(item.name)}</h3>
                        <p>${condLabel} • ${escapeLandingHTML(locLabel)}</p>
                        <div class="product-bottom">
                            <strong>₹${item.price}</strong>
                            <span>View →</span>
                        </div>
                    </div>
                `;
                heroList.appendChild(link);
            });
        }

        // Populate "Recently Listed on Campus" 4-card grid with real database items
        if (liveGrid) {
            const recent = products.slice(0, 4);
            liveGrid.innerHTML = "";

            recent.forEach(item => {
                const id = item._id || item.customId;
                const condMap = { new: "Like New", good: "Good", used: "Used" };
                const locMap = { college: "Campus", library: "Library", canteen: "Canteen", hostel: "Hostel" };
                const imgMarkup = item.imageUrl
                    ? `<img src="${item.imageUrl}" class="product-real-img" alt="${escapeLandingHTML(item.name)}">`
                    : `<div class="product-placeholder">${window.CampusCart.getCategoryIconSVG(item.category)}</div>`;

                const statusBadge = item.status === 'reserved'
                    ? `<span class="product-status-badge reserved">Reserved</span>`
                    : (item.status === 'sold' ? `<span class="product-status-badge sold">Sold</span>` : '');

                const card = document.createElement("article");
                card.className = "market-product-card";
                card.innerHTML = `
                    <div class="market-product-image">
                        ${statusBadge}
                        <a href="product-details.html?id=${id}" style="display:block; width:100%; height:100%;">
                            ${imgMarkup}
                        </a>
                    </div>
                    <div class="market-product-content">
                        <div class="product-card-meta-top">
                            <span class="product-category">${escapeLandingHTML((item.category || '').toUpperCase())}</span>
                            <span class="product-seller-tag">${escapeLandingHTML(item.sellerName || 'Student')}</span>
                        </div>
                        <h3><a href="product-details.html?id=${id}">${escapeLandingHTML(item.name)}</a></h3>
                        <div class="product-card-tags">
                            <span class="product-condition-small">${condMap[item.condition] || 'Good'}</span>
                            <span>${locMap[item.location] || 'Campus'}</span>
                        </div>
                        <div class="market-product-bottom">
                            <strong>₹${item.price}</strong>
                            <a href="product-details.html?id=${id}">View Details →</a>
                        </div>
                    </div>
                `;
                liveGrid.appendChild(card);
            });
        }
    } catch (e) {
        console.error("Landing live feed error:", e);
    }
}

/* =========================
   4. PRODUCT HEARTS
   ========================= */
function setupProductHearts() {
    const hearts = document.querySelectorAll(".product-bottom span");
    hearts.forEach(function (heart) {
        if (heart.textContent !== "❤️") return;
        heart.style.cursor = "pointer";
        heart.addEventListener("click", function (e) {
            e.preventDefault();
            if (this.textContent === "❤️") {
                this.textContent = "💙";
                showMessage("Added to favorites!");
            } else {
                this.textContent = "❤️";
                showMessage("Removed from favorites!");
            }
        });
    });
}

/* =========================
   5. MESSAGE / TOAST
   ========================= */
function showMessage(message) {
    if (window.CampusCart && window.CampusCart.showToast) {
        window.CampusCart.showToast(message, "info");
        return;
    }

    const existingMessage = document.querySelector(".campuscart-toast");
    if (existingMessage) existingMessage.remove();

    const toast = document.createElement("div");
    toast.className = "campuscart-toast show";
    toast.textContent = message;
    document.body.appendChild(toast);

    setTimeout(function () {
        toast.classList.remove("show");
        setTimeout(function () { toast.remove(); }, 250);
    }, 2000);
}

function escapeLandingHTML(str) {
    const div = document.createElement("div");
    div.textContent = str || "";
    return div.innerHTML;
}
