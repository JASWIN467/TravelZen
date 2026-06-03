/* ============================================================
   TravelZen — Shared Frontend JavaScript
   main.js — API utilities, auth state, toasts, nav, skeletons
   ============================================================ */

const API_URL = (window.location.port === '5500' || window.location.port === '5501') 
    ? 'http://localhost:3000/api' 
    : window.location.origin + '/api';

// ─── Auth Helpers ─────────────────────────────────────────────
function getToken() { return localStorage.getItem('tz_token'); }
function getUser() { return JSON.parse(localStorage.getItem('tz_user') || 'null'); }
function isLoggedIn() { return !!(getToken() && getUser()); }
function isAdmin() { const u = getUser(); return u && u.role === 'admin'; }

function logout() {
    localStorage.removeItem('tz_token');
    localStorage.removeItem('tz_user');
    window.location.href = 'login.html';
}

async function authFetch(url, options = {}) {
    const token = getToken();
    const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) };
    if (token) headers['Authorization'] = 'Bearer ' + token;
    const res = await fetch(url, { ...options, headers });
    if (res.status === 401 || res.status === 403) { logout(); return null; }
    return res;
}

// ─── Toast Notifications ──────────────────────────────────────
function showToast(message, type = 'success') {
    let container = document.getElementById('toast-container');
    if (!container) {
        container = document.createElement('div');
        container.id = 'toast-container';
        container.className = 'toast-container';
        document.body.appendChild(container);
    }
    const icons = { success: 'fa-check-circle', error: 'fa-times-circle', info: 'fa-info-circle' };
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.innerHTML = `<i class="fas ${icons[type] || icons.info}"></i><span>${message}</span>`;
    container.appendChild(toast);
    setTimeout(() => toast.remove(), 4000);
}

// ─── Navigation State ─────────────────────────────────────────
function initNav() {
    const user = getUser();

    // Hamburger menu
    const hamburger = document.querySelector('.hamburger');
    const navLinks = document.querySelector('.nav-links');
    if (hamburger && navLinks) {
        hamburger.addEventListener('click', () => {
            hamburger.classList.toggle('open');
            navLinks.classList.toggle('open');
        });
        // Close on link click
        navLinks.querySelectorAll('a').forEach(a => a.addEventListener('click', () => {
            hamburger.classList.remove('open');
            navLinks.classList.remove('open');
        }));
    }

    // Auth-aware nav items
    const navLinksContainer = document.querySelector('.nav-links');
    const navLogin = document.getElementById('nav-login');
    const navLogout = document.getElementById('nav-logout');
    const navUser = document.getElementById('nav-user');
    let navAdmin = document.getElementById('nav-admin-link');

    if (user && isLoggedIn()) {
        if (navLogin) navLogin.style.display = 'none';
        if (navLogout) { navLogout.style.display = 'inline'; navLogout.addEventListener('click', logout); }
        if (navUser) {
            navUser.textContent = '👤 ' + user.name;
            // Admins go to the full admin panel, regular users go to their profile/dashboard
            navUser.href = user.role === 'admin' ? 'admin.html' : 'profile.html';
            navUser.style.display = 'inline';
        }
        
        // If user is admin and the link doesn't exist, inject it
        if (user.role === 'admin') {
            if (!navAdmin && navLinksContainer) {
                navAdmin = document.createElement('a');
                navAdmin.id = 'nav-admin-link';
                navAdmin.href = 'admin.html';
                navAdmin.innerHTML = '<i class="fas fa-lock-open" style="margin-right:5px"></i>Admin Panel';
                navAdmin.style.color = 'var(--accent-color)';
                navAdmin.style.fontWeight = '700';
                // Insert before logout
                navLinksContainer.insertBefore(navAdmin, navLogout);
            }
            if (navAdmin) navAdmin.style.display = 'inline';
        }
    } else {
        if (navLogout) navLogout.style.display = 'none';
        if (navUser) navUser.style.display = 'none';
        if (navAdmin) navAdmin.style.display = 'none';
    }
}

// ─── Skeleton Loaders ─────────────────────────────────────────
function renderSkeletons(containerId, count = 3) {
    const container = document.getElementById(containerId);
    if (!container) return;
    container.innerHTML = Array(count).fill('').map(() => `
        <div class="skeleton-card">
            <div class="skeleton skeleton-img"></div>
            <div style="padding:1.2rem">
                <div class="skeleton skeleton-line long" style="margin-bottom:10px"></div>
                <div class="skeleton skeleton-line short"></div>
            </div>
        </div>`).join('');
}

// ─── Star Rating Render ───────────────────────────────────────
function renderStars(rating) {
    const full = Math.floor(rating);
    const half = rating % 1 >= 0.5;
    let stars = '';
    for (let i = 0; i < full; i++) stars += '<i class="fas fa-star"></i>';
    if (half) stars += '<i class="fas fa-star-half-alt"></i>';
    for (let i = full + (half ? 1 : 0); i < 5; i++) stars += '<i class="far fa-star"></i>';
    return stars;
}

// ─── Wishlist ─────────────────────────────────────────────────
let userWishlist = new Set();

async function loadWishlist() {
    if (!isLoggedIn()) return;
    try {
        const res = await authFetch(`${API_URL}/wishlist`);
        if (!res) return;
        const data = await res.json();
        userWishlist = new Set((data || []).map(p => p.id || p._id?.toString()));
    } catch (_) { }
}

async function toggleWishlist(packageId, btn) {
    if (!isLoggedIn()) { showToast('Please login to save to wishlist.', 'info'); return; }
    try {
        const res = await authFetch(`${API_URL}/wishlist/toggle`, {
            method: 'POST', body: JSON.stringify({ packageId })
        });
        if (!res) return;
        const data = await res.json();
        if (data.added) {
            userWishlist.add(packageId);
            btn.classList.add('active');
            showToast('Added to wishlist! ❤️', 'success');
        } else {
            userWishlist.delete(packageId);
            btn.classList.remove('active');
            showToast('Removed from wishlist.', 'info');
        }
    } catch (_) { showToast('Could not update wishlist.', 'error'); }
}

// ─── Package Card Renderer ────────────────────────────────────
function renderPackageCard(pkg) {
    try {
        const inWishlist = userWishlist.has(String(pkg.id));
        const price = pkg.price ? Number(pkg.price).toLocaleString() : '0';
        const desc = (pkg.description || '').substring(0, 85);
        
        return `
        <div class="package-card">
            <div class="card-img-wrap">
                <img src="${pkg.image || 'https://images.unsplash.com/photo-1469854523086-cc02fe5d8800'}" alt="${pkg.name}" loading="lazy" onerror="this.src='https://images.unsplash.com/photo-1469854523086-cc02fe5d8800'">
                <button class="wishlist-btn ${inWishlist ? 'active' : ''}" onclick="toggleWishlist('${pkg.id}', this)" title="Save to Wishlist">
                    <i class="${inWishlist ? 'fas' : 'far'} fa-heart"></i>
                </button>
                ${pkg.category ? `<span class="card-badge">${pkg.category}</span>` : ''}
            </div>
            <div class="card-content">
                <div class="meta">
                    <span><i class="fas fa-clock" style="margin-right:4px"></i>${pkg.duration || 'N/A'}</span>
                    <div class="price-wrap">
                        <span class="price">₹${price}</span>
                        <div class="pricing-note">${pkg.pricingInfo || ''}</div>
                    </div>
                </div>
                <h3>${pkg.name || 'Untitled Package'}</h3>
                ${pkg.rating > 0 ? `<div class="card-rating"><span class="stars">${renderStars(pkg.rating)}</span><span>${pkg.rating} (${pkg.reviewCount})</span></div>` : ''}
                <p class="desc">${desc}...</p>
                <div class="card-actions">
                    <a href="details.html?id=${pkg.id}" class="btn-outline">Details</a>
                    <a href="booking.html?packageId=${pkg.id}" class="btn">Book Now</a>
                </div>
            </div>
        </div>`;
    } catch (err) {
        console.error('Error rendering card:', err, pkg);
        return '';
    }
}

// ─── Packages Loader ──────────────────────────────────────────
let allPackagesData = [];

async function loadPackages(containerId) {
    renderSkeletons(containerId, 6);
    try {
        await loadWishlist();
        const res = await fetch(`${API_URL}/packages`);
        allPackagesData = await res.json();
        renderPackages(allPackagesData, containerId);

        window.filterPackages = (priceRange, el) => {
            // Only remove active from non-cat price pills
            document.querySelectorAll('.filter-pill:not(.cat-pill)').forEach(p => p.classList.remove('active'));
            el.classList.add('active');
            let filtered = allPackagesData;
            if (priceRange === 'low') filtered = allPackagesData.filter(p => p.price < 80000);
            if (priceRange === 'med') filtered = allPackagesData.filter(p => p.price >= 80000 && p.price <= 150000);
            if (priceRange === 'high') filtered = allPackagesData.filter(p => p.price > 150000);
            renderPackages(filtered, containerId);
        };

        window.filterByCategory = (cat, el) => {
            document.querySelectorAll('.cat-pill').forEach(p => p.classList.remove('active'));
            el.classList.add('active');
            // Case-insensitive category match
            const filtered = cat === 'all'
                ? allPackagesData
                : allPackagesData.filter(p => (p.category || '').toLowerCase() === cat.toLowerCase());
            renderPackages(filtered, containerId);
        };
    } catch (err) {
        document.getElementById(containerId).innerHTML = `<div class="empty-state"><i class="fas fa-exclamation-triangle"></i><h3>Couldn't load packages</h3><p>Is the server running?</p></div>`;
    }
}

function renderPackages(packages, containerId) {
    const container = document.getElementById(containerId);
    if (!container) return;
    if (!packages || packages.length === 0) {
        container.innerHTML = `<div class="empty-state" style="grid-column:1/-1"><i class="fas fa-search"></i><h3>No packages found</h3><p>Try adjusting filters or checking the server.</p></div>`;
        return;
    }
    container.innerHTML = packages.map(renderPackageCard).join('');
}

function setupPackageSearch(inputId, containerId) {
    const input = document.getElementById(inputId);
    if (!input) return;
    input.addEventListener('input', () => {
        const term = input.value.toLowerCase();
        const filtered = allPackagesData.filter(p =>
            p.name.toLowerCase().includes(term) ||
            p.places.toLowerCase().includes(term) ||
            p.description.toLowerCase().includes(term)
        );
        renderPackages(filtered, containerId);
    });
}

// ─── Destinations Loader ─────────────────────────────────────
async function loadDestinations() {
    const container = document.getElementById('destinations-container');
    if (!container) return;
    try {
        const res = await fetch(`${API_URL}/packages`);
        const data = await res.json();
        container.innerHTML = data.map(pkg => `
            <div class="destination-card" onclick="window.location.href='details.html?id=${pkg.id}'">
                <img src="${pkg.image}" alt="${pkg.name}" loading="lazy">
                <div class="destination-overlay">
                    <h3 style="font-size:1.15rem;font-weight:700">${pkg.name}</h3>
                    <p style="font-size:0.85rem;opacity:0.8;margin-top:4px">
                        <i class="fas fa-map-marker-alt" style="color:var(--accent-color);margin-right:4px"></i>${pkg.places}
                    </p>
                </div>
            </div>`).join('');

        window.filterDestinations = (cat, el) => {
            document.querySelectorAll('.filter-pill').forEach(p => p.classList.remove('active'));
            el.classList.add('active');
            const filtered = cat === 'all' ? data : data.filter(p => p.category === cat);
            container.innerHTML = filtered.length ? filtered.map(pkg => `
                <div class="destination-card" onclick="window.location.href='details.html?id=${pkg.id}'">
                    <img src="${pkg.image}" alt="${pkg.name}" loading="lazy">
                    <div class="destination-overlay">
                        <h3 style="font-size:1.15rem;font-weight:700">${pkg.name}</h3>
                        <p style="font-size:0.85rem;opacity:0.8;margin-top:4px"><i class="fas fa-map-marker-alt" style="color:var(--accent-color);margin-right:4px"></i>${pkg.places}</p>
                    </div>
                </div>`).join('') : `<div class="empty-state" style="grid-column:1/-1"><i class="fas fa-search"></i><h3>No results</h3></div>`;
        };
    } catch (_) {
        container.innerHTML = `<p style="text-align:center;color:var(--text-secondary)">Error loading destinations. Is the server running?</p>`;
    }
}

// ─── Package Details ──────────────────────────────────────────
async function loadPackageDetails(id) {
    const container = document.getElementById('details-container');
    if (!container) return;
    try {
        const [pkgRes, reviewRes] = await Promise.all([
            fetch(`${API_URL}/packages/${id}`),
            fetch(`${API_URL}/packages/${id}/reviews`)
        ]);
        const pkg = await pkgRes.json();
        const reviews = await reviewRes.json();

        container.innerHTML = `
            <div style="border-radius:var(--radius);overflow:hidden;margin-bottom:2rem;max-height:480px">
                <img src="${pkg.image}" alt="${pkg.name}" style="width:100%;height:100%;object-fit:cover">
            </div>
            <div style="display:grid;grid-template-columns:1fr 320px;gap:2rem;align-items:start">
                <div>
                    <h1 style="font-size:2rem;font-weight:800;margin-bottom:0.5rem">${pkg.name}</h1>
                    <p style="color:var(--text-secondary);margin-bottom:1rem"><i class="fas fa-map-marker-alt" style="color:var(--accent-color)"></i> ${pkg.places}</p>
                    ${pkg.rating > 0 ? `<div style="display:flex;align-items:center;gap:8px;margin-bottom:1.5rem"><span style="color:#f59e0b;font-size:1.1rem">${renderStars(pkg.rating)}</span> <span>${pkg.rating}/5 (${pkg.reviewCount} reviews)</span></div>` : ''}
                    <h3 style="margin-bottom:0.8rem">Description</h3>
                    <p style="color:var(--text-secondary);line-height:1.8;margin-bottom:2rem">${pkg.description}</p>
                    <h3 style="margin-bottom:0.8rem">Places Included</h3>
                    <div style="display:flex;flex-wrap:wrap;gap:8px;margin-bottom:2rem">
                        ${pkg.places.split(',').map(p => `<span style="background:var(--accent-light);color:var(--accent-color);padding:5px 14px;border-radius:50px;font-size:0.85rem;font-weight:600">${p.trim()}</span>`).join('')}
                    </div>
                    <h3 style="margin-bottom:1rem">Reviews (${reviews.length})</h3>
                    ${reviews.length === 0 ? '<p style="color:var(--text-secondary)">No reviews yet. Be the first!</p>' : ''}
                    ${reviews.slice(0, 5).map(r => `
                        <div style="background:var(--surface-color);border-radius:12px;padding:1rem;margin-bottom:1rem;border:1px solid var(--border-color)">
                            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px">
                                <strong>${r.userName}</strong>
                                <span style="color:#f59e0b">${renderStars(r.rating)}</span>
                            </div>
                            <p style="color:var(--text-secondary);font-size:0.9rem">${r.comment}</p>
                        </div>`).join('')}
                    ${isLoggedIn() ? `
                    <div style="background:var(--surface-color);border-radius:var(--radius);padding:1.5rem;margin-top:1rem;border:1px solid var(--border-color)">
                        <h4 style="margin-bottom:1rem">Write a Review</h4>
                        <div style="display:flex;gap:8px;margin-bottom:1rem">
                            ${[1, 2, 3, 4, 5].map(n => `<button onclick="setReviewRating(${n})" class="star-btn" data-val="${n}" style="background:none;border:none;font-size:1.4rem;color:var(--text-secondary);cursor:pointer">☆</button>`).join('')}
                        </div>
                        <input type="hidden" id="review-rating" value="0">
                        <textarea id="review-comment" class="form-group" style="width:100%;padding:10px;border-radius:10px;background:var(--primary-color);border:1.5px solid var(--border-color);color:var(--text-color);font-family:var(--font-family);resize:none;height:90px;outline:none" placeholder="Share your experience..."></textarea>
                        <button onclick="submitReview('${pkg.id}')" class="btn" style="width:100%;margin-top:10px"><i class="fas fa-paper-plane"></i> Submit Review</button>
                    </div>` : `<p style="color:var(--text-secondary);margin-top:1rem"><a href="login.html" style="color:var(--accent-color)">Login</a> to write a review.</p>`}
                </div>
                <div style="background:var(--surface-color);border-radius:var(--radius);padding:2rem;border:1px solid var(--border-color);position:sticky;top:90px">
                    <div style="text-align:center;margin-bottom:1.5rem">
                        <div style="font-size:2rem;font-weight:800;color:var(--accent-color)">₹${pkg.price.toLocaleString()}</div>
                        <div style="color:var(--text-secondary);font-size:0.82rem;margin-top:4px">${pkg.pricingInfo || 'per person'}</div>
                    </div>
                    <div style="border-top:1px solid var(--border-color);padding-top:1rem">
                        <div style="display:flex;justify-content:space-between;padding:8px 0;font-size:0.9rem"><span style="color:var(--text-secondary)">Duration</span><span>${pkg.duration}</span></div>
                        <div style="display:flex;justify-content:space-between;padding:8px 0;font-size:0.9rem;border-bottom:1px solid var(--border-color)"><span style="color:var(--text-secondary)">Category</span><span style="text-transform:capitalize">${pkg.category || 'Adventure'}</span></div>
                    </div>
                    <a href="booking.html?packageId=${pkg.id}" class="btn" style="width:100%;margin-top:1.5rem;justify-content:center"><i class="fas fa-calendar-check"></i> Book This Package</a>
                </div>
            </div>`;
    } catch (_) {
        container.innerHTML = `<div class="empty-state"><i class="fas fa-exclamation-triangle"></i><h3>Package not found</h3></div>`;
    }
}

window.setReviewRating = (val) => {
    document.getElementById('review-rating').value = val;
    document.querySelectorAll('.star-btn').forEach((btn, i) => {
        btn.textContent = i < val ? '★' : '☆';
        btn.style.color = i < val ? '#f59e0b' : 'var(--text-secondary)';
    });
};

window.submitReview = async (packageId) => {
    const rating = Number(document.getElementById('review-rating').value);
    const comment = document.getElementById('review-comment').value.trim();
    if (rating < 1) return showToast('Please select a star rating.', 'error');
    if (!comment) return showToast('Please write a comment.', 'error');
    try {
        const res = await authFetch(`${API_URL}/packages/${packageId}/reviews`, {
            method: 'POST', body: JSON.stringify({ rating, comment })
        });
        if (!res) return;
        if (res.ok) {
            showToast('Review submitted! Thank you.', 'success');
            setTimeout(() => location.reload(), 1500);
        } else {
            const err = await res.json();
            showToast(err.message || 'Failed to submit review.', 'error');
        }
    } catch (_) { showToast('Error submitting review.', 'error'); }
};

// ─── Booking Summary / Booking Page ──────────────────────────
let currentPackagePrice = 0;

async function loadBookingSummary() {
    const params = new URLSearchParams(window.location.search);
    const packageId = params.get('packageId');
    if (!packageId) return;
    try {
        const res = await fetch(`${API_URL}/packages/${packageId}`);
        const pkg = await res.json();
        currentPackagePrice = pkg.price;
        const summaryEl = document.getElementById('dynamic-summary-content');
        if (!summaryEl) return;
        summaryEl.innerHTML = `
            <img src="${pkg.image}" alt="${pkg.name}" style="width:100%;height:160px;object-fit:cover;border-radius:12px;margin-bottom:1rem">
            <h4 style="margin-bottom:4px">${pkg.name}</h4>
            <p style="color:var(--text-secondary);font-size:0.85rem;margin-bottom:1.2rem"><i class="fas fa-map-marker-alt" style="color:var(--accent-color)"></i> ${pkg.places}</p>
            <div id="summary-price-rows"></div>`;
        updateTotalPrice();
    } catch (_) { }
}

window.updateTotalPrice = () => {
    const travelers = parseInt(document.getElementById('travelers')?.value) || 1;
    const base = currentPackagePrice * travelers;
    const tax = 4000;
    const total = base + tax;
    const el = document.getElementById('summary-price-rows');
    if (el) el.innerHTML = `
        <div style="display:flex;justify-content:space-between;padding:8px 0;border-bottom:1px solid var(--border-color);font-size:0.88rem;color:var(--text-secondary)"><span>Base × ${travelers}</span><span>₹${base.toLocaleString()}</span></div>
        <div style="display:flex;justify-content:space-between;padding:8px 0;border-bottom:1px solid var(--border-color);font-size:0.88rem;color:var(--text-secondary)"><span>Taxes & Fees</span><span>₹${tax.toLocaleString()}</span></div>
        <div style="display:flex;justify-content:space-between;padding:12px 0;font-size:1.05rem;font-weight:700"><span>Total</span><span style="color:var(--accent-color)">₹${total.toLocaleString()}</span></div>`;
    const totalEl = document.getElementById('total-price-display');
    if (totalEl) totalEl.textContent = '₹' + total.toLocaleString();
};

async function handleBookingSubmit(e) {
    e.preventDefault();
    if (!isLoggedIn()) { showToast('Please login to book.', 'error'); setTimeout(() => window.location.href = 'login.html', 1200); return; }
    const form = e.target;
    const data = Object.fromEntries(new FormData(form).entries());
    const pkgId = document.getElementById('package-id')?.value;
    if (pkgId) data.packageId = pkgId;
    const travelers = parseInt(data.travelers) || 1;
    const totalPrice = (currentPackagePrice * travelers) + 4000;
    data.totalPrice = totalPrice;
    sessionStorage.setItem('pendingBooking', JSON.stringify(data));
    window.location.href = `payment.html?packageId=${pkgId}&total=${totalPrice}`;
}

// ─── Init on DOMContentLoaded ─────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
    initNav();
    if (document.getElementById('dynamic-summary-content')) loadBookingSummary();
});
