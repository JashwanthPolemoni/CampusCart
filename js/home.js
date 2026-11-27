/* =========================================================
   CAMPUSCART - HOME DASHBOARD SCRIPT (DYNAMIC RECENT ITEMS)
   ========================================================= */

document.addEventListener("DOMContentLoaded", function () {
    setupHomeQuickSearch();
    initHomeDashboard();
});

function setupHomeQuickSearch() {
    const form = document.getElementById("homeSearchForm");
    const input = document.getElementById("homeSearchInput");
    if (!form || !input) return;

    form.addEventListener("submit", function (event) {
        event.preventDefault();
        const q = input.value.trim();
        window.location.href = q
            ? `products.html?search=${encodeURIComponent(q)}`
            : "products.html";
    });
}

async function initHomeDashboard() {
    updateUserGreeting();
    const [, products] = await Promise.all([
        window.CampusCart.fetchFavorites(),
        window.CampusCart.fetchProducts()
    ]);
    renderRecentProducts(products || []);
    await loadDashboardStats(products || []);
}

function updateUserGreeting() {
    const user = window.CampusCart.getUser ? window.CampusCart.getUser() : { isLoggedIn: false };
    const nameEl = document.getElementById("userName");
    if (nameEl) {
        nameEl.textContent = user.name ? user.name.split(" ")[0] : "Student";
    }
}

function renderRecentProducts(products) {
    const container = document.getElementById("recentProductsContainer");
    if (!container) return;

    if (!products || products.length === 0) {
        container.innerHTML = `
            <div class="empty-products" style="grid-column: 1 / -1;">
                <h3>No listings posted yet</h3>
                <p>Be the first student on campus to post something for sale.</p>
                <a href="sell.html" class="btn btn-primary">+ Post an Item</a>
            </div>
        `;
        return;
    }

    const recent = products.slice(0, 4);
    container.innerHTML = "";

    recent.forEach(item => {
        const id = item._id || item.customId;
        const isFav = window.CampusCart.isFavorite ? window.CampusCart.isFavorite(id) : false;
        const fallbackSvg = window.CampusCart.getCategoryIconSVG
            ? window.CampusCart.getCategoryIconSVG(item.category)
            : getProductIcon(item.category);
        const imgMarkup = item.imageUrl
            ? `<img src="${item.imageUrl}" class="product-real-img" alt="${escapeHTML(item.name)}">`
            : `<div class="product-placeholder">${fallbackSvg}</div>`;

        const isReserved = item.status === 'reserved';
        const isSold = item.status === 'sold';
        let statusBadge = '';
        if (isReserved) {
            statusBadge = `<span class="product-status-badge reserved">Reserved</span>`;
        } else if (isSold) {
            statusBadge = `<span class="product-status-badge sold">Sold</span>`;
        }

        const card = document.createElement("article");
        card.className = "dashboard-product-card";

        card.innerHTML = `
            <div class="dashboard-product-image">
                ${statusBadge}
                <a href="product-details.html?id=${id}" style="display:block; width:100%; height:100%;">
                    ${imgMarkup}
                </a>
                <button class="product-heart ${isFav ? 'favorite-active' : ''}" type="button" aria-label="Toggle favorite" onclick="toggleHomeFavorite('${id}', this)">
                    ${isFav ? '♥' : '♡'}
                </button>
            </div>
            <div class="dashboard-product-content">
                <div class="product-card-meta-top">
                    <span class="product-category">${escapeHTML((item.category || '').toUpperCase())}</span>
                    <span class="product-seller-tag">${escapeHTML(item.sellerName || 'Student')}</span>
                </div>
                <h3>
                    <a href="product-details.html?id=${id}">
                        ${escapeHTML(item.name)}
                    </a>
                </h3>
                <div class="product-card-tags">
                    <span class="product-condition-small">${formatCondition(item.condition)}</span>
                    <span>${formatLocation(item.location)}</span>
                </div>
                <div class="dashboard-product-bottom">
                    <strong>₹${item.price}</strong>
                    <a href="product-details.html?id=${id}" class="view-all">
                        ${isReserved ? 'Details →' : 'View →'}
                    </a>
                </div>
            </div>
        `;
        container.appendChild(card);
    });
}

async function loadDashboardStats(products) {
    try {
        const list = products || [];
        const statActive = document.getElementById("statActiveListings");
        if (statActive) {
            statActive.textContent = list.length;
        }

        // Real per-category counts from live products
        const catCounts = {};
        list.forEach(p => {
            if (p.category) catCounts[p.category] = (catCounts[p.category] || 0) + 1;
        });
        ['books', 'electronics', 'lab', 'stationery', 'hostel', 'accessories'].forEach(cat => {
            const el = document.getElementById(`catCount-${cat}`);
            if (el) {
                const count = catCounts[cat] || 0;
                el.textContent = count === 1 ? '1 listing' : `${count} listings`;
            }
        });

        // Real user listings count
        const user = window.CampusCart.getUser ? window.CampusCart.getUser() : { isLoggedIn: false };
        const statMine = document.getElementById("statMyListings");
        if (statMine) {
            if (user.isLoggedIn) {
                const userEmail = (user.email || '').toLowerCase();
                const userName = (user.name || '').toLowerCase();
                const mineCount = list.filter(item => {
                    const prodEmail = (item.sellerEmail || '').toLowerCase();
                    const prodName = (item.sellerName || '').toLowerCase();
                    return (prodEmail && prodEmail === userEmail) || (prodName && prodName === userName);
                }).length;
                statMine.textContent = mineCount;
            } else {
                statMine.textContent = "0";
            }
        }

        const favData = await window.CampusCart.fetchFavorites();
        const statFav = document.getElementById("statFavCount");
        if (statFav && favData) {
            statFav.textContent = favData.products ? favData.products.length : (favData.favorites ? favData.favorites.length : 0);
        }

        const messages = await window.CampusCart.fetchMessages();
        const statMsg = document.getElementById("statMsgCount");
        if (statMsg) {
            statMsg.textContent = (messages || []).length;
        }
    } catch (e) {
        // Stats fallback gracefully
    }
}

async function toggleHomeFavorite(productId, btn) {
    const isAdded = await window.CampusCart.toggleFavorite(productId);
    btn.textContent = isAdded ? '♥' : '♡';
    btn.classList.toggle('favorite-active', !!isAdded);
}

function getProductIcon(category) {
    const icons = { books: "📚", electronics: "💻", lab: "🔬", stationery: "✏️", hostel: "🏠", accessories: "🎒" };
    return icons[category] || "📦";
}

function formatCondition(condition) {
    const map = { new: 'Like New', good: 'Good Condition', used: 'Used' };
    return map[condition] || 'Good Condition';
}

function formatLocation(loc) {
    const map = { college: 'College Campus', library: 'Library', canteen: 'Canteen', hostel: 'Hostel Area' };
    return map[loc] || 'Campus';
}

function escapeHTML(text) {
    const div = document.createElement("div");
    div.textContent = text || "";
    return div.innerHTML;
}
