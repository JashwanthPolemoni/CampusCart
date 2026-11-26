/* =========================================================
   CAMPUSCART - MY LISTINGS (REAL IMAGES + API)
   ========================================================= */

const listingsGrid = document.getElementById("myListingsGrid");
const noListings = document.getElementById("noListings");
const listingCount = document.getElementById("listingCount");

document.addEventListener("DOMContentLoaded", function () {
    loadListings();
});

async function loadListings() {
    if (!listingsGrid) return;

    const user = window.CampusCart.getUser();
    if (!user.isLoggedIn) {
        listingsGrid.innerHTML = `
            <div class="no-listings" style="grid-column: 1 / -1;">
                <p style="font-size: 1rem; color: var(--text-muted); margin-bottom: 16px;">Please log in to view and manage your posted items.</p>
                <a href="login.html?redirect=my-listings.html" class="btn btn-primary">Login Now</a>
            </div>
        `;
        if (listingCount) listingCount.textContent = "0";
        return;
    }

    listingsGrid.innerHTML = `
        <div class="skeleton-card"><div class="skeleton-img"></div><div class="skeleton-body"><div class="skeleton-line short"></div><div class="skeleton-line medium"></div></div></div>
        <div class="skeleton-card"><div class="skeleton-img"></div><div class="skeleton-body"><div class="skeleton-line short"></div><div class="skeleton-line medium"></div></div></div>
    `;
    const allProducts = await window.CampusCart.fetchProducts();

    const userEmail = (user.email || '').toLowerCase();
    const userName = (user.name || '').toLowerCase();

    const myListings = (allProducts || []).filter(item => {
        const prodEmail = (item.sellerEmail || '').toLowerCase();
        const prodName = (item.sellerName || '').toLowerCase();
        return (prodEmail && prodEmail === userEmail) || (prodName && prodName === userName);
    });

    if (listingCount) listingCount.textContent = myListings.length;
    listingsGrid.innerHTML = "";

    if (myListings.length === 0) {
        if (noListings) {
            noListings.style.display = "block";
        }
        return;
    }

    if (noListings) noListings.style.display = "none";

    myListings.forEach(item => {
        const id = item._id || item.customId;
        const statusBadge = item.status === 'reserved'
            ? `<span style="background: var(--accent-amber-light); color: var(--accent-amber); border: 1px solid var(--accent-amber-border); padding: 3px 8px; border-radius: 5px; font-size: 0.72rem; font-weight: 700;">RESERVED</span>`
            : (item.status === 'sold'
                ? `<span style="background: var(--accent-rose-light); color: var(--accent-rose); border: 1px solid var(--accent-rose-border); padding: 3px 8px; border-radius: 5px; font-size: 0.72rem; font-weight: 700;">SOLD</span>`
                : `<span style="background: var(--accent-emerald-light); color: var(--accent-emerald); border: 1px solid var(--accent-emerald-border); padding: 3px 8px; border-radius: 5px; font-size: 0.72rem; font-weight: 700;">ACTIVE</span>`);

        const fallbackSvg = window.CampusCart.getCategoryIconSVG
            ? window.CampusCart.getCategoryIconSVG(item.category)
            : getIcon(item.category);
        const imgMarkup = item.imageUrl
            ? `<img src="${item.imageUrl}" class="product-real-img" alt="${escapeHTML(item.name)}">`
            : `<div class="product-placeholder">${fallbackSvg}</div>`;

        const card = document.createElement("div");
        card.className = "my-listing-card";

        card.innerHTML = `
            <div class="my-listing-image">
                <a href="product-details.html?id=${id}" style="display:block; width:100%; height:100%;">
                    ${imgMarkup}
                </a>
            </div>

            <div class="my-listing-content">
                <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px;">
                    <span class="listing-category">${formatCategory(item.category)}</span>
                    ${statusBadge}
                </div>
                <h3><a href="product-details.html?id=${id}">${escapeHTML(item.name)}</a></h3>
                <p>${escapeHTML(item.description)}</p>
                <div class="listing-price">₹${item.price}</div>
                <div class="listing-meta">
                    <span>${formatCondition(item.condition)}</span>
                    <span>${formatLocation(item.location)}</span>
                </div>
                <div class="listing-actions">
                    <a href="product-details.html?id=${id}" class="btn btn-outline">View</a>
                    <a href="edit-listing.html?id=${id}" class="btn btn-outline edit-listing-btn">Edit</a>
                    <button type="button" class="delete-listing-btn" onclick="deleteListing('${id}')">Delete</button>
                </div>
            </div>
        `;
        listingsGrid.appendChild(card);
    });
}

async function deleteListing(id) {
    if (!confirm("Are you sure you want to delete this listing?")) return;

    const user = window.CampusCart.getUser();
    try {
        const res = await fetch(`/api/products/${id}`, {
            method: 'DELETE',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ userEmail: user.email, userName: user.name })
        });
        const data = await res.json();
        if (data.success) {
            window.CampusCart.showToast("Listing deleted successfully", "info");
            loadListings();
        } else {
            alert(data.error || "Failed to delete listing.");
        }
    } catch (err) {
        alert("Server connection error.");
    }
}

function getIcon(cat) {
    const icons = { books: "📚", electronics: "💻", lab: "🔬", stationery: "✏️", hostel: "🏠", accessories: "🎒" };
    return icons[cat] || "📦";
}

function formatCategory(cat) { return (cat || '').toUpperCase(); }
function formatCondition(cond) {
    const map = { new: "Like New", good: "Good", used: "Used" };
    return map[cond] || cond || 'Good';
}
function formatLocation(loc) {
    const map = { college: "Campus", library: "Library", canteen: "Canteen", hostel: "Hostel" };
    return map[loc] || loc || 'Campus';
}
function escapeHTML(str) { const div = document.createElement("div"); div.textContent = str || ""; return div.innerHTML; }
