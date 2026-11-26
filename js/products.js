/* =========================================================
   CAMPUSCART - PRODUCTS MARKETPLACE SCRIPT (REAL IMAGES + API)
   ========================================================= */

const searchInput = document.getElementById("searchInput");
const sortSelect = document.getElementById("sortSelect");
const priceRange = document.getElementById("priceRange");
const priceValue = document.getElementById("priceValue");
const clearFilters = document.getElementById("clearFilters");
const resultCount = document.getElementById("resultCount");
const productsGrid = document.getElementById("productsGrid");
const emptyProducts = document.getElementById("emptyProducts");
const mobileFilterToggle = document.getElementById("mobileFilterToggle");
const filterSidebar = document.getElementById("filterSidebar");

document.addEventListener("DOMContentLoaded", async function () {
    loadParamsFromURL();
    setupMobileFilterToggle();
    await window.CampusCart.fetchFavorites();
    await fetchAndRenderProducts();
});

function setupMobileFilterToggle() {
    if (!mobileFilterToggle || !filterSidebar) return;
    mobileFilterToggle.addEventListener("click", function () {
        filterSidebar.classList.toggle("is-open");
    });
}

async function fetchAndRenderProducts() {
    if (!productsGrid) return;

    const searchText = searchInput ? searchInput.value.trim() : "";
    const selectedCategory = document.querySelector('input[name="category"]:checked');
    const category = selectedCategory ? selectedCategory.value : "all";
    const selectedConditions = Array.from(document.querySelectorAll('input[name="condition"]:checked')).map(c => c.value);

    const queryParams = {};
    if (category && category !== "all") queryParams.category = category;
    if (searchText) queryParams.search = searchText;
    if (selectedConditions.length > 0) queryParams.condition = selectedConditions.join(',');

    if (priceRange && Number(priceRange.value) < Number(priceRange.max)) {
        queryParams.maxPrice = priceRange.value;
    }

    const products = await window.CampusCart.fetchProducts(queryParams);
    renderProductCards(products);
}

function renderProductCards(products) {
    productsGrid.innerHTML = "";

    if (!products || products.length === 0) {
        if (resultCount) resultCount.textContent = 0;
        if (emptyProducts) emptyProducts.style.display = "block";
        return;
    }

    if (emptyProducts) emptyProducts.style.display = "none";
    if (resultCount) resultCount.textContent = products.length;

    const sortType = sortSelect ? sortSelect.value : "latest";
    products.sort((a, b) => {
        if (sortType === "low") return a.price - b.price;
        if (sortType === "high") return b.price - a.price;
        if (sortType === "name") return a.name.localeCompare(b.name);
        return 0;
    });

    products.forEach(item => {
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
        card.className = "market-product-card";
        card.dataset.category = item.category;
        card.dataset.condition = item.condition;
        card.dataset.price = item.price;
        card.dataset.name = item.name;

        card.innerHTML = `
            <div class="market-product-image">
                ${statusBadge}
                <a href="product-details.html?id=${id}" style="display:block; width:100%; height:100%;">
                    ${imgMarkup}
                </a>
                <button class="market-heart ${isFav ? 'favorite-active' : ''}" type="button" aria-label="Toggle favorite" onclick="toggleCardFavorite('${id}', this)">
                    ${isFav ? '♥' : '♡'}
                </button>
            </div>
            <div class="market-product-content">
                <div class="product-card-meta-top">
                    <span class="product-category">${formatCategory(item.category)}</span>
                    <span class="product-seller-tag">${escapeHTML(item.sellerName || 'Student')}</span>
                </div>
                <h3>
                    <a href="product-details.html?id=${id}">${escapeHTML(item.name)}</a>
                </h3>
                <p class="product-card-description">${escapeHTML(item.description)}</p>
                <div class="product-card-tags">
                    <span class="product-condition-small">${formatCondition(item.condition)}</span>
                    <span>${formatLocation(item.location)}</span>
                </div>
                <div class="market-product-bottom">
                    <strong>₹${item.price}</strong>
                    <a href="product-details.html?id=${id}">${isReserved ? 'Details →' : 'View →'}</a>
                </div>
            </div>
        `;
        productsGrid.appendChild(card);
    });
}

async function toggleCardFavorite(productId, btn) {
    const isAdded = await window.CampusCart.toggleFavorite(productId);
    btn.textContent = isAdded ? '♥' : '♡';
    btn.classList.toggle('favorite-active', !!isAdded);
}

function loadParamsFromURL() {
    const params = new URLSearchParams(window.location.search);
    const category = params.get("category");
    if (category) {
        const categoryInput = document.querySelector(`input[name="category"][value="${category}"]`);
        if (categoryInput) {
            categoryInput.checked = true;
        }
    }
    const search = params.get("search");
    if (search && searchInput) {
        searchInput.value = search;
    }
}

function getProductIcon(category) {
    const icons = { books: "📚", electronics: "💻", lab: "🔬", stationery: "✏️", hostel: "🏠", accessories: "🎒" };
    return icons[category] || "📦";
}

function formatCategory(category) {
    return (category || '').toUpperCase();
}

function formatCondition(cond) {
    const map = { new: "Like New", good: "Good", used: "Used" };
    return map[cond] || "Good";
}

function formatLocation(loc) {
    const map = { college: "Campus", library: "Library", canteen: "Canteen", hostel: "Hostel" };
    return map[loc] || "Campus";
}

function escapeHTML(text) {
    const div = document.createElement("div");
    div.textContent = text || "";
    return div.innerHTML;
}

// Event Listeners
let searchDebounceTimer = null;
if (searchInput) {
    searchInput.addEventListener("input", function () {
        clearTimeout(searchDebounceTimer);
        searchDebounceTimer = setTimeout(fetchAndRenderProducts, 180);
    });
}
if (sortSelect) sortSelect.addEventListener("change", fetchAndRenderProducts);
if (priceRange) {
    priceRange.addEventListener("input", function () {
        if (priceValue) {
            if (Number(priceRange.value) >= Number(priceRange.max)) {
                priceValue.textContent = "All Prices";
            } else {
                priceValue.textContent = "₹" + priceRange.value;
            }
        }
        fetchAndRenderProducts();
    });
}

document.querySelectorAll('input[name="category"]').forEach(filter => filter.addEventListener("change", fetchAndRenderProducts));
document.querySelectorAll('input[name="condition"]').forEach(filter => filter.addEventListener("change", fetchAndRenderProducts));

if (clearFilters) {
    clearFilters.addEventListener("click", function () {
        if (searchInput) searchInput.value = "";
        const allCategory = document.querySelector('input[name="category"][value="all"]');
        if (allCategory) allCategory.checked = true;
        document.querySelectorAll('input[name="condition"]').forEach(cb => cb.checked = false);
        if (priceRange) {
            priceRange.value = priceRange.max;
            if (priceValue) priceValue.textContent = "All Prices";
        }
        fetchAndRenderProducts();
    });
}
