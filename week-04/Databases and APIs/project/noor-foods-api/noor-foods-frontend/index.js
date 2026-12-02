const API_BASE = "http://127.0.0.1:8000";

const CATEGORY_IMAGE_MAP = {
    "rice": "assets/rice.png",
    "flour": "assets/flour.png",
    "cooking oil": "assets/cooking-oil.png",
    "spices": "assets/spices.png",
    "lentils": "assets/lentils.png",
    "tea": "assets/tea.png",
    "dairy": "assets/dairy.png",
    "snacks": "assets/snacks.png",
    "beverages": "assets/beverages.png",
    "household": "assets/household.png",
    "frozen food": "assets/frozen-food.png",
};

const FALLBACK_IMAGE =
    "data:image/svg+xml;utf8," +
    encodeURIComponent(
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 240">` +
            `<rect width="400" height="240" fill="#f1f5f9"/>` +
            `<text x="50%" y="50%" dominant-baseline="middle" text-anchor="middle" ` +
            `fill="#ea580c" font-family="Arial, sans-serif" font-size="20" font-weight="bold">` +
            `Noor Foods</text></svg>`
    );

function categoryImagePath(name) {
    const key = (name || "").trim().toLowerCase();
    return CATEGORY_IMAGE_MAP[key] || "assets/rice.png";
}

function resolveImageUrl(path) {
    if (!path) return FALLBACK_IMAGE;
    if (path.startsWith("http://") || path.startsWith("https://")) return path;
    const clean = path.replace(/^\/+/, "");
    return `${API_BASE}/${clean}`;
}

async function apiRequest(path, options = {}) {
    const res = await fetch(`${API_BASE}${path}`, {
        headers: { "Content-Type": "application/json", ...(options.headers || {}) },
        ...options,
    });
    if (res.status === 204) return null;
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
        const msg =
            typeof data.detail === "string"
                ? data.detail
                : JSON.stringify(data.detail || "Request failed");
        throw new Error(msg);
    }
    return data;
}

function showBanner(elementId, message, isError = false) {
    const el = document.getElementById(elementId);
    if (!el) return;
    el.textContent = message;
    el.className = isError
        ? "alert alert-error mb-6 text-sm shadow-sm"
        : "alert alert-success mb-6 text-sm shadow-sm";
    el.classList.remove("hidden");
    setTimeout(() => el.classList.add("hidden"), 4500);
}

function showPopupToast(message, isError = false) {
    let container = document.getElementById("popup-toast-container");
    if (!container) {
        container = document.createElement("div");
        container.id = "popup-toast-container";
        container.className = "toast toast-top toast-end z-50";
        document.body.appendChild(container);
    }
    const toast = document.createElement("div");
    toast.className = isError
        ? "alert alert-error shadow-lg text-sm"
        : "alert alert-success shadow-lg text-sm";
    toast.innerHTML = `<span>${escapeHtml(message)}</span>`;
    container.appendChild(toast);
    setTimeout(() => toast.remove(), 4000);
}

function confirmDeletePopup(itemLabel) {
    let modal = document.getElementById("delete-confirm-modal");
    if (!modal) {
        modal = document.createElement("dialog");
        modal.id = "delete-confirm-modal";
        modal.className = "modal";
        modal.innerHTML = `
            <div class="modal-box bg-white text-slate-800">
                <h3 class="font-bold text-lg text-slate-900">Delete Item</h3>
                <p id="delete-modal-text" class="py-3 text-sm text-slate-600"></p>
                <div class="modal-action">
                    <button type="button" id="delete-modal-cancel" class="btn btn-sm btn-ghost rounded-full">
                        Cancel
                    </button>
                    <button type="button" id="delete-modal-confirm"
                            class="btn btn-sm rounded-full bg-orange-600 hover:bg-orange-500 border-0 text-white px-5">
                        Delete
                    </button>
                </div>
            </div>
        `;
        document.body.appendChild(modal);
    }

    const textEl = document.getElementById("delete-modal-text");
    textEl.textContent = `Are you sure you want to delete ${itemLabel}?`;

    return new Promise((resolve) => {
        const cancelBtn = document.getElementById("delete-modal-cancel");
        const confirmBtn = document.getElementById("delete-modal-confirm");

        function cleanup(result) {
            cancelBtn.removeEventListener("click", onCancel);
            confirmBtn.removeEventListener("click", onConfirm);
            modal.removeEventListener("cancel", onCancel);
            if (modal.open) modal.close();
            resolve(result);
        }

        function onCancel() {
            cleanup(false);
        }

        function onConfirm() {
            cleanup(true);
        }

        cancelBtn.addEventListener("click", onCancel);
        confirmBtn.addEventListener("click", onConfirm);
        modal.addEventListener("cancel", onCancel);
        modal.showModal();
    });
}

function escapeHtml(value) {
    return String(value ?? "")
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll('"', "&quot;")
        .replaceAll("'", "&#39;");
}

async function updateNavOrderBadge() {
    const badge = document.getElementById("nav-order-badge");
    if (!badge) return;
    try {
        const pending = await apiRequest("/orders?status=pending&limit=20");
        badge.textContent = pending.length >= 20 ? "20+" : String(pending.length);
    } catch {
        // Keep default badge if API is offline
    }
}

/* ==================== HOME PAGE ==================== */
async function initHomePage() {
    try {
        const [categories, products] = await Promise.all([
            apiRequest("/categories"),
            apiRequest("/products?limit=100"),
        ]);

        const catCount = document.getElementById("home-categories-count");
        const prodCount = document.getElementById("home-products-count");
        const quickList = document.getElementById("home-quick-products");

        if (catCount) catCount.textContent = String(categories.length);
        if (prodCount) prodCount.textContent = String(products.length);

        if (quickList && products.length) {
            quickList.innerHTML = products
                .slice(0, 4)
                .map(
                    (p) => `
                        <li class="py-2.5 flex items-center justify-between gap-3">
                            <span class="text-slate-700 truncate">${escapeHtml(p.name)}</span>
                            <span class="font-bold text-orange-600 shrink-0">Rs. ${Number(p.unit_price).toLocaleString()}</span>
                        </li>
                    `
                )
                .join("");
        }
    } catch {
        // Keep static fallback content if API is offline
    }
}

/* ==================== CATEGORIES PAGE ==================== */
async function initCategoriesPage() {
    const grid = document.getElementById("categories-grid");
    const searchToggleBtn = document.getElementById("category-search-toggle");
    const searchPanel = document.getElementById("category-search-panel");
    const searchInput = document.getElementById("category-search");
    const clearSearchBtn = document.getElementById("category-search-clear");
    const addOpenBtn = document.getElementById("category-add-open");
    const modal = document.getElementById("category-modal");
    const modalTitle = document.getElementById("category-modal-title");
    const form = document.getElementById("category-form");
    const input = document.getElementById("category-name-input");
    const editIdInput = document.getElementById("category-edit-id");
    const submitBtn = document.getElementById("category-submit-btn");
    const cancelBtn = document.getElementById("category-cancel-btn");

    async function loadCategories() {
        try {
            const params = new URLSearchParams();
            const query = searchInput ? searchInput.value.trim() : "";
            if (query) params.set("search", query);
            const path = params.toString()
                ? `/categories?${params.toString()}`
                : "/categories";
            const categories = await apiRequest(path);
            if (!categories.length) {
                grid.innerHTML = `
                    <div class="col-span-full card bg-white border border-slate-200 p-8 text-center text-slate-500">
                        No categories matched your search.
                    </div>
                `;
                return;
            }

            grid.innerHTML = categories
                .map((cat) => {
                    const img = categoryImagePath(cat.name);
                    return `
                        <div class="clean-card card bg-white border border-slate-200 shadow-sm overflow-hidden flex flex-col">
                            <figure class="h-44 bg-slate-100">
                                <img src="${resolveImageUrl(img)}"
                                     onerror="this.onerror=null;this.src='../${img}'"
                                     alt="${escapeHtml(cat.name)}"
                                     class="w-full h-full object-cover">
                            </figure>
                            <div class="card-body p-5 flex-1 flex flex-col justify-between">
                                <div class="flex items-center justify-between mb-3">
                                    <h2 class="text-lg font-bold text-slate-900">${escapeHtml(cat.name)}</h2>
                                    <span class="badge badge-outline font-mono text-xs">#${cat.category_id}</span>
                                </div>
                                <div class="flex items-center gap-2">
                                    <a href="products.html?category_id=${cat.category_id}"
                                       class="btn btn-xs rounded-full bg-orange-600 hover:bg-orange-500 border-0 text-white flex-1">
                                        View Products
                                    </a>
                                    <button type="button"
                                            onclick="window.startEditCategory(${cat.category_id}, '${escapeHtml(cat.name)}')"
                                            class="btn btn-xs btn-outline rounded-full">
                                        Edit
                                    </button>
                                    <button type="button"
                                            onclick="window.removeCategory(${cat.category_id}, '${escapeHtml(cat.name)}')"
                                            class="btn btn-xs btn-outline btn-error rounded-full">
                                        Delete
                                    </button>
                                </div>
                            </div>
                        </div>
                    `;
                })
                .join("");
        } catch (err) {
            showBanner("category-alert", `Could not load categories: ${err.message}`, true);
        }
    }

    function resetCategoryForm() {
        editIdInput.value = "";
        input.value = "";
        if (modalTitle) modalTitle.textContent = "Add Category";
        submitBtn.textContent = "Add Category";
        if (modal && modal.open) modal.close();
    }

    if (addOpenBtn && modal) {
        addOpenBtn.addEventListener("click", () => {
            resetCategoryForm();
            modal.showModal();
            input.focus();
        });
    }

    if (searchToggleBtn && searchPanel && searchInput) {
        searchToggleBtn.addEventListener("click", () => {
            searchPanel.classList.toggle("hidden");
            if (!searchPanel.classList.contains("hidden")) {
                searchInput.focus();
            }
        });
    }

    window.startEditCategory = (id, name) => {
        editIdInput.value = id;
        input.value = name;
        if (modalTitle) modalTitle.textContent = "Update Category";
        submitBtn.textContent = "Update Category";
        if (modal) modal.showModal();
        input.focus();
    };

    window.removeCategory = async (id, name) => {
        const confirmed = await confirmDeletePopup(`category "${name}"`);
        if (!confirmed) return;
        try {
            await apiRequest(`/categories/${id}`, { method: "DELETE" });
            const msg = `Category "${name}" is deleted.`;
            showBanner("category-alert", msg);
            showPopupToast(msg);
            await loadCategories();
        } catch (err) {
            showBanner("category-alert", err.message, true);
            showPopupToast(err.message, true);
        }
    };

    cancelBtn.addEventListener("click", resetCategoryForm);
    if (searchInput) {
        searchInput.addEventListener("input", () => loadCategories());
    }
    if (clearSearchBtn && searchInput) {
        clearSearchBtn.addEventListener("click", () => {
            searchInput.value = "";
            if (searchPanel) searchPanel.classList.add("hidden");
            loadCategories();
        });
    }

    form.addEventListener("submit", async (e) => {
        e.preventDefault();
        const name = input.value.trim();
        if (!name) return;
        const editId = editIdInput.value;
        try {
            if (editId) {
                await apiRequest(`/categories/${editId}`, {
                    method: "PATCH",
                    body: JSON.stringify({ name }),
                });
                showBanner("category-alert", `Updated category to "${name}".`);
            } else {
                await apiRequest("/categories", {
                    method: "POST",
                    body: JSON.stringify({ name }),
                });
                showBanner("category-alert", `Added new category "${name}".`);
            }
            resetCategoryForm();
            await loadCategories();
        } catch (err) {
            showBanner("category-alert", err.message, true);
        }
    });

    await loadCategories();
}

/* ==================== PRODUCTS PAGE ==================== */
async function initProductsPage() {
    const container = document.getElementById("products-container");
    const searchToggleBtn = document.getElementById("product-search-toggle");
    const searchPanel = document.getElementById("product-search-panel");
    const searchInput = document.getElementById("product-search");
    const clearSearchBtn = document.getElementById("product-search-clear");
    const filterSelect = document.getElementById("product-category-filter");
    const toggleFormBtn = document.getElementById("toggle-product-form-btn");
    const productModal = document.getElementById("product-modal");
    const form = document.getElementById("product-form");
    const formTitle = document.getElementById("product-form-title");
    const cancelBtn = document.getElementById("product-cancel-btn");

    const idField = document.getElementById("product-edit-id");
    const nameField = document.getElementById("product-name");
    const skuField = document.getElementById("product-sku");
    const catField = document.getElementById("product-category");
    const supField = document.getElementById("product-supplier");
    const priceField = document.getElementById("product-price");
    const stockField = document.getElementById("product-stock");
    const imageField = document.getElementById("product-image");
    const discontinuedField = document.getElementById("product-discontinued");

    let categoriesById = {};

    async function loadLookups() {
        const [categories, suppliers] = await Promise.all([
            apiRequest("/categories"),
            apiRequest("/suppliers"),
        ]);
        categoriesById = Object.fromEntries(categories.map((c) => [c.category_id, c.name]));

        filterSelect.innerHTML =
            '<option value="">All Categories</option>' +
            categories
                .map((c) => `<option value="${c.category_id}">${escapeHtml(c.name)}</option>`)
                .join("");

        catField.innerHTML = categories
            .map((c) => `<option value="${c.category_id}">${escapeHtml(c.name)}</option>`)
            .join("");

        supField.innerHTML = suppliers
            .map((s) => `<option value="${s.supplier_id}">${escapeHtml(s.name)}</option>`)
            .join("");

        const params = new URLSearchParams(window.location.search);
        const initialCat = params.get("category_id");
        if (initialCat) filterSelect.value = initialCat;
    }

    async function loadProducts() {
        try {
            const params = new URLSearchParams({ limit: "100" });
            if (filterSelect.value) params.set("category_id", filterSelect.value);
            if (searchInput.value.trim()) params.set("search", searchInput.value.trim());

            const products = await apiRequest(`/products?${params.toString()}`);
            if (!products.length) {
                container.innerHTML = `
                    <div class="col-span-full card bg-white border border-slate-200 p-8 text-center text-slate-500">
                        No products matched your filter.
                    </div>
                `;
                return;
            }

            container.innerHTML = products
                .map((product) => {
                    const catName =
                        categoriesById[product.category_id] || `Category #${product.category_id}`;
                    const imgRel =
                        (Array.isArray(product.images) && product.images[0]) ||
                        categoryImagePath(catName);
                    return `
                        <div class="clean-card card bg-white border border-slate-200 shadow-sm overflow-hidden flex flex-col">
                            <figure class="h-48 bg-slate-100">
                                <img src="${resolveImageUrl(imgRel)}"
                                     onerror="this.onerror=null;this.src='../${imgRel}'"
                                     alt="${escapeHtml(product.name)}"
                                     class="w-full h-full object-cover">
                            </figure>
                            <div class="card-body p-5 flex-1 flex flex-col justify-between">
                                <div>
                                    <div class="flex items-center justify-between text-xs text-slate-400 mb-1">
                                        <span>${escapeHtml(catName)}</span>
                                        <span class="font-mono">${escapeHtml(product.sku)}</span>
                                    </div>
                                    <h2 class="text-base font-bold text-slate-900 mb-3">${escapeHtml(product.name)}</h2>
                                </div>
                                <div>
                                    <div class="flex items-center justify-between pt-3 border-t border-slate-100 mb-3">
                                        <span class="text-orange-600 font-bold text-lg">Rs. ${Number(product.unit_price).toLocaleString()}</span>
                                        <span class="badge badge-sm ${
                                            product.stock_quantity > 0 ? "badge-success" : "badge-error"
                                        } badge-outline">
                                            Stock: ${product.stock_quantity}
                                        </span>
                                    </div>
                                    <div class="flex items-center gap-2">
                                        <button type="button"
                                                onclick="window.editProduct(${product.product_id})"
                                                class="btn btn-xs btn-outline rounded-full flex-1">
                                            Edit
                                        </button>
                                        <button type="button"
                                                onclick="window.removeProduct(${product.product_id}, '${escapeHtml(product.name)}')"
                                                class="btn btn-xs btn-outline btn-error rounded-full flex-1">
                                            Delete
                                        </button>
                                    </div>
                                </div>
                            </div>
                        </div>
                    `;
                })
                .join("");
        } catch (err) {
            showBanner("product-alert", `Failed to load products: ${err.message}`, true);
        }
    }

    function resetProductForm() {
        idField.value = "";
        form.reset();
        skuField.disabled = false;
        formTitle.textContent = "Add New Product";
        const defaultCat = categoriesById[Number(catField.value)];
        imageField.value = categoryImagePath(defaultCat);
        if (productModal && productModal.open) productModal.close();
    }

    catField.addEventListener("change", () => {
        if (!idField.value) {
            imageField.value = categoryImagePath(categoriesById[Number(catField.value)]);
        }
    });

    if (searchToggleBtn && searchPanel && searchInput) {
        searchToggleBtn.addEventListener("click", () => {
            searchPanel.classList.toggle("hidden");
            if (!searchPanel.classList.contains("hidden")) {
                searchInput.focus();
            }
        });
    }

    if (clearSearchBtn && searchInput) {
        clearSearchBtn.addEventListener("click", () => {
            searchInput.value = "";
            filterSelect.value = "";
            if (searchPanel) searchPanel.classList.add("hidden");
            loadProducts();
        });
    }

    toggleFormBtn.addEventListener("click", () => {
        resetProductForm();
        if (productModal) productModal.showModal();
        nameField.focus();
    });

    cancelBtn.addEventListener("click", resetProductForm);

    window.editProduct = async (productId) => {
        try {
            const p = await apiRequest(`/products/${productId}`);
            idField.value = p.product_id;
            nameField.value = p.name;
            skuField.value = p.sku;
            skuField.disabled = true;
            catField.value = p.category_id;
            supField.value = p.supplier_id;
            priceField.value = p.unit_price;
            stockField.value = p.stock_quantity;
            imageField.value = (p.images && p.images[0]) || "";
            discontinuedField.checked = Boolean(p.is_discontinued);
            formTitle.textContent = `Edit Product #${p.product_id}`;
            if (productModal) productModal.showModal();
            nameField.focus();
        } catch (err) {
            showBanner("product-alert", err.message, true);
        }
    };

    window.removeProduct = async (productId, name) => {
        const confirmed = await confirmDeletePopup(`product "${name}"`);
        if (!confirmed) return;
        try {
            await apiRequest(`/products/${productId}`, { method: "DELETE" });
            const msg = `Product "${name}" is deleted.`;
            showBanner("product-alert", msg);
            showPopupToast(msg);
            await loadProducts();
        } catch (err) {
            showBanner("product-alert", err.message, true);
            showPopupToast(err.message, true);
        }
    };

    form.addEventListener("submit", async (e) => {
        e.preventDefault();
        const imgVal = imageField.value.trim();
        const payload = {
            name: nameField.value.trim(),
            category_id: Number(catField.value),
            supplier_id: Number(supField.value),
            unit_price: Number(priceField.value),
            stock_quantity: Number(stockField.value),
            is_discontinued: discontinuedField.checked,
            images: imgVal ? [imgVal] : [],
        };

        try {
            if (idField.value) {
                await apiRequest(`/products/${idField.value}`, {
                    method: "PATCH",
                    body: JSON.stringify(payload),
                });
                showBanner("product-alert", `Updated product "${payload.name}".`);
            } else {
                payload.sku = skuField.value.trim();
                await apiRequest("/products", {
                    method: "POST",
                    body: JSON.stringify(payload),
                });
                showBanner("product-alert", `Created product "${payload.name}".`);
            }
            resetProductForm();
            await loadProducts();
        } catch (err) {
            showBanner("product-alert", err.message, true);
        }
    });

    searchInput.addEventListener("input", () => loadProducts());
    filterSelect.addEventListener("change", () => loadProducts());

    await loadLookups();
    await loadProducts();
}

/* ==================== ORDERS PAGE ==================== */
async function initOrdersPage() {
    const tbody = document.getElementById("orders-tbody");
    const searchToggleBtn = document.getElementById("order-search-toggle");
    const searchPanel = document.getElementById("order-search-panel");
    const clearSearchBtn = document.getElementById("order-search-clear");
    const statusFilter = document.getElementById("order-status-filter");
    const toggleFormBtn = document.getElementById("toggle-order-form-btn");
    const orderModal = document.getElementById("order-modal");
    const form = document.getElementById("order-form");
    const formTitle = document.getElementById("order-form-title");
    const cancelBtn = document.getElementById("order-cancel-btn");

    const editIdField = document.getElementById("order-edit-id");
    const customerField = document.getElementById("order-customer");
    const riderField = document.getElementById("order-rider");
    const statusField = document.getElementById("order-status");
    const feeField = document.getElementById("order-fee");
    const itemSection = document.getElementById("order-item-section");
    const productField = document.getElementById("order-product");
    const qtyField = document.getElementById("order-qty");

    const statShowing = document.getElementById("stat-showing");
    const statPending = document.getElementById("stat-pending");
    const statDelivered = document.getElementById("stat-delivered");

    const STATUS_BADGES = {
        pending: "badge-warning",
        confirmed: "badge-info",
        out_for_delivery: "badge-primary",
        delivered: "badge-success",
        cancelled: "badge-error",
    };

    async function loadOrderLookups() {
        const [customers, riders, products] = await Promise.all([
            apiRequest("/customers?limit=50"),
            apiRequest("/riders?limit=50"),
            apiRequest("/products?limit=100"),
        ]);

        customerField.innerHTML = customers
            .map(
                (c) =>
                    `<option value="${c.customer_id}">${escapeHtml(c.full_name)} (#${c.customer_id})</option>`
            )
            .join("");

        riderField.innerHTML =
            '<option value="">Unassigned</option>' +
            riders
                .map(
                    (r) =>
                        `<option value="${r.rider_id}">${escapeHtml(r.full_name)} (${escapeHtml(r.vehicle)})</option>`
                )
                .join("");

        productField.innerHTML = products
            .map(
                (p) =>
                    `<option value="${p.product_id}">${escapeHtml(p.name)} — Rs. ${p.unit_price}</option>`
            )
            .join("");
    }

    async function loadOrders() {
        try {
            const params = new URLSearchParams({ limit: "25" });
            if (statusFilter.value) params.set("status", statusFilter.value);
            const orders = await apiRequest(`/orders?${params.toString()}`);

            statShowing.textContent = orders.length;
            statPending.textContent = orders.filter((o) => o.status === "pending").length;
            statDelivered.textContent = orders.filter((o) => o.status === "delivered").length;

            if (!orders.length) {
                tbody.innerHTML = `
                    <tr>
                        <td colspan="6" class="py-8 text-center text-slate-500">
                            No orders found for this filter.
                        </td>
                    </tr>
                `;
                return;
            }

            tbody.innerHTML = orders
                .map((order) => {
                    const itemsText = order.items.length
                        ? order.items
                              .map((i) => `${escapeHtml(i.product_name || "#" + i.product_id)} x${i.quantity}`)
                              .join(", ")
                        : "No items";
                    const badgeCls = STATUS_BADGES[order.status] || "badge-ghost";
                    return `
                        <tr>
                            <td class="font-mono font-semibold text-slate-900">#${order.order_id}</td>
                            <td class="text-slate-800">${escapeHtml(order.customer_name || `Customer #${order.customer_id}`)}</td>
                            <td class="text-slate-500 max-w-xs">${itemsText}</td>
                            <td class="font-bold text-orange-600">Rs. ${Number(order.total_amount).toLocaleString()}</td>
                            <td>
                                <span class="badge ${badgeCls} badge-sm badge-outline">
                                    ${escapeHtml(order.status.replaceAll("_", " "))}
                                </span>
                            </td>
                            <td class="whitespace-nowrap space-x-2">
                                <button type="button"
                                        onclick="window.editOrder(${order.order_id})"
                                        class="btn btn-xs btn-outline rounded-full">
                                    Edit
                                </button>
                                <button type="button"
                                        onclick="window.removeOrder(${order.order_id})"
                                        class="btn btn-xs btn-outline btn-error rounded-full">
                                    Delete
                                </button>
                            </td>
                        </tr>
                    `;
                })
                .join("");
        } catch (err) {
            showBanner("order-alert", `Failed to load orders: ${err.message}`, true);
        }
    }

    function resetOrderForm() {
        editIdField.value = "";
        form.reset();
        feeField.value = "150";
        qtyField.value = "1";
        itemSection.classList.remove("hidden");
        formTitle.textContent = "Create New Order";
        if (orderModal && orderModal.open) orderModal.close();
    }

    if (searchToggleBtn && searchPanel) {
        searchToggleBtn.addEventListener("click", () => {
            searchPanel.classList.toggle("hidden");
            if (!searchPanel.classList.contains("hidden")) {
                statusFilter.focus();
            }
        });
    }

    if (clearSearchBtn) {
        clearSearchBtn.addEventListener("click", () => {
            statusFilter.value = "";
            if (searchPanel) searchPanel.classList.add("hidden");
            loadOrders();
        });
    }

    toggleFormBtn.addEventListener("click", () => {
        resetOrderForm();
        if (orderModal) orderModal.showModal();
    });

    cancelBtn.addEventListener("click", resetOrderForm);

    window.editOrder = async (orderId) => {
        try {
            const o = await apiRequest(`/orders/${orderId}`);
            editIdField.value = o.order_id;
            customerField.value = o.customer_id;
            riderField.value = o.rider_id ?? "";
            statusField.value = o.status;
            feeField.value = o.delivery_fee;
            itemSection.classList.add("hidden");
            formTitle.textContent = `Edit Order #${o.order_id}`;
            if (orderModal) orderModal.showModal();
        } catch (err) {
            showBanner("order-alert", err.message, true);
        }
    };

    window.removeOrder = async (orderId) => {
        const confirmed = await confirmDeletePopup(`order #${orderId}`);
        if (!confirmed) return;
        try {
            await apiRequest(`/orders/${orderId}`, { method: "DELETE" });
            const msg = `Order #${orderId} is deleted.`;
            showBanner("order-alert", msg);
            showPopupToast(msg);
            await updateNavOrderBadge();
            await loadOrders();
        } catch (err) {
            showBanner("order-alert", err.message, true);
            showPopupToast(err.message, true);
        }
    };

    form.addEventListener("submit", async (e) => {
        e.preventDefault();
        const riderVal = riderField.value ? Number(riderField.value) : null;
        try {
            if (editIdField.value) {
                await apiRequest(`/orders/${editIdField.value}`, {
                    method: "PATCH",
                    body: JSON.stringify({
                        customer_id: Number(customerField.value),
                        rider_id: riderVal,
                        status: statusField.value,
                        delivery_fee: Number(feeField.value || 0),
                    }),
                });
                showBanner("order-alert", `Updated order #${editIdField.value}.`);
            } else {
                const created = await apiRequest("/orders", {
                    method: "POST",
                    body: JSON.stringify({
                        customer_id: Number(customerField.value),
                        rider_id: riderVal,
                        status: statusField.value,
                        delivery_fee: Number(feeField.value || 0),
                        items: [
                            {
                                product_id: Number(productField.value),
                                quantity: Number(qtyField.value || 1),
                            },
                        ],
                    }),
                });
                showBanner("order-alert", `Created order #${created.order_id}.`);
            }
            resetOrderForm();
            await loadOrders();
        } catch (err) {
            showBanner("order-alert", err.message, true);
        }
    });

    statusFilter.addEventListener("change", () => loadOrders());

    await loadOrderLookups();
    await loadOrders();
}

document.addEventListener("DOMContentLoaded", () => {
    updateNavOrderBadge();
    const page = document.body.dataset.page;
    if (page === "home") initHomePage();
    if (page === "categories") initCategoriesPage();
    if (page === "products") initProductsPage();
    if (page === "orders") initOrdersPage();
});
