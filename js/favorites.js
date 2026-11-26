/* =========================================================
   CAMPUSCART - FAVORITES PAGE SCRIPT (REAL IMAGES + API)
   ========================================================= */

document.addEventListener("DOMContentLoaded", function () {
    renderFavorites();
});

async function renderFavorites() {
    const grid = document.getElementById("favoritesGrid");
    const noFavs = document.getElementById("noFavorites");
    const countEl = document.getElementById("favCount");
    if (!grid) return;

    grid.innerHTML = `
        <div class="skeleton-card"><div class="skeleton-img"></div><div class="skeleton-body"><div class="skeleton-line short"></div><div class="skeleton-line medium"></div></div></div>
        <div class="skeleton-card"><div class="skeleton-img"></div><div class="skeleton-body"><div class="skeleton-line short"></div><div class="skeleton-line medium"></div></div></div>
    `;

    const favData = await window.CampusCart.fetchFavorites();
    const favProducts = favData.products || [];

    if (countEl) countEl.textContent = favProducts.length;

    if (favProducts.length === 0) {
        grid.style.display = "none";
        if (noFavs) noFavs.style.display = "block";
        return;
    }

    grid.style.display = "grid";
    if (noFavs) noFavs.style.display = "none";
    grid.innerHTML = "";

    favProducts.forEach(item => {
        const id = item._id || item.customId;
        const fallbackSvg = window.CampusCart.getCategoryIconSVG
            ? window.CampusCart.getCategoryIconSVG(item.category)
            : getIcon(item.category);
        const imgMarkup = item.imageUrl
            ? `<img src="${item.imageUrl}" class="product-real-img" alt="${escapeHTML(item.name)}">`
            : `<div class="product-placeholder">${fallbackSvg}</div>`;

        const condMap = { new: "Like New", good: "Good", used: "Used" };
        const condLabel = condMap[item.condition] || "Good";

        const card = document.createElement("article");
        card.className = "market-product-card";
        card.innerHTML = `
            <div class="market-product-image">
                <a href="product-details.html?id=${id}" style="display:block; width:100%; height:100%;">
                    ${imgMarkup}
                </a>
                <button class="market-heart favorite-active" type="button" onclick="removeFavorite('${id}', event)" title="Remove Favorite">♥</button>
            </div>
            <div class="market-product-content">
                <div class="product-card-meta-top">
                    <span class="product-card-category">${item.category ? item.category.toUpperCase() : 'GENERAL'}</span>
                    <span class="product-seller-tag">${escapeHTML(item.sellerName || 'Student')}</span>
                </div>
                <h3><a href="product-details.html?id=${id}">${escapeHTML(item.name)}</a></h3>
                <p class="product-card-description">${escapeHTML(item.description)}</p>
                <div class="product-card-bottom">
                    <strong>₹${item.price}</strong>
                    <span class="product-condition-small">${condLabel}</span>
                </div>
                <div class="product-card-footer">
                    <a href="product-details.html?id=${id}" class="product-view-btn">View Details →</a>
                    <button type="button" onclick="window.CampusCart.startChatWithProduct('${id}')" class="btn btn-primary btn-sm">Chat</button>
                </div>
            </div>
        `;
        grid.appendChild(card);
    });
}

async function removeFavorite(id, event) {
    event.preventDefault();
    event.stopPropagation();
    await window.CampusCart.toggleFavorite(id);
    renderFavorites();
}

function getIcon(cat) {
    const icons = { books: "📚", electronics: "💻", lab: "🔬", stationery: "✏️", hostel: "🏠", accessories: "🎒" };
    return icons[cat] || "📦";
}

function escapeHTML(str) {
    const div = document.createElement("div");
    div.textContent = str || "";
    return div.innerHTML;
}
