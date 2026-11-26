/* =========================================================
   CAMPUSCART - PRODUCT DETAILS (REAL PRODUCT IMAGES + API)
   ========================================================= */

let currentProduct = null;

document.addEventListener("DOMContentLoaded", async function () {
    const params = new URLSearchParams(window.location.search);
    const productId = params.get("id");

    const productDetails = document.getElementById("productDetails");
    const productNotFound = document.getElementById("productNotFound");

    if (!productId) {
        if (productDetails) productDetails.style.display = "none";
        if (productNotFound) productNotFound.style.display = "block";
        return;
    }

    const [, product] = await Promise.all([
        window.CampusCart.fetchFavorites(),
        window.CampusCart.fetchProductById(productId)
    ]);
    currentProduct = product;

    if (currentProduct) {
        if (productNotFound) productNotFound.style.display = "none";
        if (productDetails) {
            productDetails.style.display = "grid";
            renderProductDetails(currentProduct, productDetails);
            updateReserveButton(currentProduct.status || 'available', currentProduct.reservedBy || '');
        }
    } else {
        if (productDetails) productDetails.style.display = "none";
        if (productNotFound) productNotFound.style.display = "block";
    }
});

function renderProductDetails(product, container) {
    const id = product._id || product.customId;
    const isFav = window.CampusCart.isFavorite ? window.CampusCart.isFavorite(id) : false;
    const user = window.CampusCart.getUser ? window.CampusCart.getUser() : { isLoggedIn: false };
    const userEmail = (user && user.email) ? user.email.toLowerCase().trim() : '';
    const prodEmail = (product.sellerEmail || '').toLowerCase().trim();
    const isOwner = !!(user.isLoggedIn && userEmail && prodEmail && prodEmail === userEmail);

    const fallbackSvg = window.CampusCart.getCategoryIconSVG
        ? window.CampusCart.getCategoryIconSVG(product.category)
        : getProductIcon(product.category);
    const imgMarkup = product.imageUrl
        ? `<img src="${product.imageUrl}" class="product-detail-img" alt="${escapeHTML(product.name)}">`
        : `<div class="product-image-placeholder">${fallbackSvg}</div>`;

    container.innerHTML = `
        <div class="product-image-section">
            <div class="product-main-image">
                ${imgMarkup}
            </div>
        </div>

        <div class="product-information">
            <div class="product-category">${formatCategory(product.category)}</div>
            <h1>${escapeHTML(product.name)}</h1>
            <div class="product-price">₹${product.price}</div>
            <div class="product-condition">
                <span class="condition-badge">${formatCondition(product.condition)} Condition</span>
            </div>
            <div class="product-divider"></div>
            <div class="product-description">
                <h2>About this item</h2>
                <p>${escapeHTML(product.description)}</p>
            </div>
            <div class="product-info-grid">
                <div class="info-item">
                    <span class="info-label">Category</span>
                    <strong>${formatCategory(product.category)}</strong>
                </div>
                <div class="info-item">
                    <span class="info-label">Condition</span>
                    <strong>${formatCondition(product.condition)}</strong>
                </div>
                <div class="info-item">
                    <span class="info-label">Meeting Location</span>
                    <strong>${formatLocation(product.location)}</strong>
                </div>
                <div class="info-item">
                    <span class="info-label">Listed By</span>
                    <strong>${escapeHTML(product.sellerName || "Campus Student")}</strong>
                </div>
            </div>

            ${isOwner ? `
                <div class="owner-banner">
                    <div>
                        <strong style="color: var(--primary); font-size: 0.98rem;">Your listing</strong>
                        <p style="margin: 2px 0 0; font-size: 0.85rem; color: var(--text-secondary);">Update price, description, or meeting spot anytime.</p>
                    </div>
                    <a href="edit-listing.html?id=${id}" class="btn btn-primary">Edit Listing</a>
                </div>
            ` : `
                <div class="product-actions">
                    <button class="btn btn-primary product-contact-btn" type="button" onclick="contactSeller()">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z"></path></svg>
                        Chat with Seller
                    </button>
                    <button class="btn btn-outline favorite-product-btn ${isFav ? 'favorite-active' : ''}" type="button" onclick="toggleFavorite(this)">
                        ${isFav ? '♥ Saved' : '♡ Save Item'}
                    </button>
                </div>

                <button class="reserve-btn" type="button" onclick="reserveItem()">
                    Reserve This Item
                </button>
            `}

            <div class="safety-box">
                <div class="safety-icon">
                    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path></svg>
                </div>
                <div>
                    <h3>Campus Meetup Tip</h3>
                    <p>Meet in a busy campus spot like the library or canteen and check the item before paying.</p>
                </div>
            </div>
        </div>
    `;
}

function getProductIcon(cat) {
    const icons = { books: "📚", electronics: "💻", lab: "🔬", stationery: "✏️", hostel: "🏠", accessories: "🎒" };
    return icons[cat] || "📦";
}

function formatCategory(cat) {
    return (cat || '').toUpperCase();
}

function formatCondition(cond) {
    const c = { new: "Like New", good: "Good", used: "Used" };
    return c[cond] || cond;
}

function formatLocation(loc) {
    const l = { college: "College Campus", library: "Central Library", canteen: "Campus Canteen", hostel: "Hostel Area" };
    return l[loc] || "Campus";
}

function escapeHTML(str) {
    const div = document.createElement("div");
    div.textContent = str || "";
    return div.innerHTML;
}

function contactSeller() {
    if (!currentProduct) return;
    const id = currentProduct._id || currentProduct.customId;
    window.CampusCart.startChatWithProduct(id, currentProduct.sellerEmail, currentProduct.sellerName);
}

async function toggleFavorite(button) {
    if (!currentProduct) return;
    const id = currentProduct._id || currentProduct.customId;
    const isAdded = await window.CampusCart.toggleFavorite(id);
    if (isAdded) {
        button.classList.add("favorite-active");
        button.innerHTML = "♥ Saved";
    } else {
        button.classList.remove("favorite-active");
        button.innerHTML = "♡ Save Item";
    }
}

function reserveItem() {
    if (!currentProduct) return;

    const user = window.CampusCart.getUser ? window.CampusCart.getUser() : { isLoggedIn: false };

    if (!user.isLoggedIn || !user.email) {
        window.CampusCart.showToast('Please log in to reserve this item.', 'error');
        const currentUrl = encodeURIComponent(window.location.href);
        setTimeout(() => { window.location.href = `login.html?redirect=${currentUrl}`; }, 1200);
        return;
    }

    if (currentProduct.sellerEmail && currentProduct.sellerEmail.toLowerCase() === user.email.toLowerCase()) {
        window.CampusCart.showToast("You cannot reserve your own listing.", "error");
        return;
    }

    const id = currentProduct._id || currentProduct.customId;

    fetch(`/api/products/${id}/reserve`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            reservedBy: user.email.toLowerCase(),
            reservedByName: user.name || user.email
        })
    })
        .then(res => res.json())
        .then(data => {
            if (data.success) {
                currentProduct = data.product;
                updateReserveButton('reserved', user.email);
                showReservationModal(currentProduct);
            } else {
                window.CampusCart.showToast(data.error || 'Could not reserve item.', 'error');
            }
        })
        .catch(() => {
            window.CampusCart.showToast('Network error. Please try again.', 'error');
        });
}

function cancelReservation() {
    if (!currentProduct) return;

    const user = window.CampusCart.getUser ? window.CampusCart.getUser() : { isLoggedIn: false };
    if (!user.isLoggedIn || !user.email) return;

    const id = currentProduct._id || currentProduct.customId;

    fetch(`/api/products/${id}/unreserve`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reservedBy: user.email.toLowerCase() })
    })
        .then(res => res.json())
        .then(data => {
            if (data.success) {
                currentProduct = data.product;
                window.CampusCart.showToast('Reservation cancelled. Item is now available.', 'success');
                updateReserveButton('available', '');
            } else {
                window.CampusCart.showToast(data.error || 'Could not cancel reservation.', 'error');
            }
        })
        .catch(() => {
            window.CampusCart.showToast('Network error. Please try again.', 'error');
        });
}

function updateReserveButton(status, reservedBy) {
    const btn = document.querySelector('.reserve-btn');
    if (!btn) return;

    const user = window.CampusCart.getUser ? window.CampusCart.getUser() : { isLoggedIn: false };
    const userEmail = (user && user.email) ? user.email.toLowerCase() : '';
    const userName = (user && user.name) ? user.name.toLowerCase() : '';
    const reservedByNorm = (reservedBy || '').toLowerCase();

    if (status === 'available') {
        btn.disabled = false;
        btn.style.background = '#1B4332';
        btn.style.cursor = 'pointer';
        btn.style.opacity = '1';
        btn.onclick = reserveItem;
        btn.innerHTML = `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M5 13l4 4L19 7"/></svg> Reserve This Item`;
    } else if (status === 'reserved') {
        const isUserReserved = user.isLoggedIn && (reservedByNorm === userEmail || reservedByNorm === userName);
        if (isUserReserved) {
            btn.disabled = false;
            btn.style.background = '#BE123C';
            btn.style.cursor = 'pointer';
            btn.style.opacity = '1';
            btn.onclick = cancelReservation;
            btn.textContent = 'Reserved by You — Cancel Reservation';
        } else {
            btn.disabled = true;
            btn.style.background = '#9A9AA4';
            btn.style.cursor = 'not-allowed';
            btn.style.opacity = '0.85';
            btn.onclick = null;
            btn.textContent = 'Reserved by Another Student';
        }
    } else if (status === 'sold') {
        btn.disabled = true;
        btn.style.background = '#6B6B76';
        btn.style.cursor = 'not-allowed';
        btn.style.opacity = '0.75';
        btn.onclick = null;
        btn.textContent = 'Item Sold';
    }
}

function showReservationModal(product) {
    let modal = document.getElementById("reservationSuccessModal");
    if (!modal) {
        modal = document.createElement("div");
        modal.id = "reservationSuccessModal";
        modal.className = "cc-modal-overlay";
        modal.innerHTML = `
            <div class="cc-modal-card">
                <div class="cc-modal-icon">
                    <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>
                </div>
                <h2 style="font-size: 1.35rem; margin-bottom: 8px;">Item Reserved!</h2>
                <p style="font-size: 0.94rem; color: var(--text-muted); margin-bottom: 22px; line-height: 1.55;">
                    You reserved <strong>${escapeHTML(product.name)}</strong>. Message the seller now to pick a campus spot and time.
                </p>
                <div style="display: flex; flex-direction: column; gap: 10px;">
                    <button id="modalChatBtn" class="btn btn-primary" type="button" style="width: 100%; padding: 12px;">
                        Chat with Seller Now
                    </button>
                    <button id="modalCloseBtn" class="btn btn-outline" type="button" style="width: 100%; padding: 10px;">
                        Stay on This Page
                    </button>
                </div>
            </div>
        `;
        document.body.appendChild(modal);

        modal.querySelector("#modalChatBtn").onclick = () => {
            modal.style.display = "none";
            contactSeller();
        };
        modal.querySelector("#modalCloseBtn").onclick = () => {
            modal.style.display = "none";
        };
    }
    modal.style.display = "flex";
}
