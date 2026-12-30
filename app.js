
const STORAGE_KEY = "duka_la_bidhaa_v2";

const defaultData = {
  items: [
    { id: 1, name: "Mchele (Rice) 1kg", category: "Groceries", buyPrice: 150, sellPrice: 180, stock: 42, minStock: 10 },
    { id: 2, name: "Cooking Oil (2L)", category: "Groceries", buyPrice: 480, sellPrice: 550, stock: 8, minStock: 10 },
    { id: 3, name: "Bar Soap (Blue)", category: "Household", buyPrice: 120, sellPrice: 150, stock: 3, minStock: 8 },
    { id: 4, name: "Unga wa Dola (2kg)", category: "Groceries", buyPrice: 160, sellPrice: 190, stock: 56, minStock: 12 },
    { id: 5, name: "Soda 500ml", category: "Drinks", buyPrice: 55, sellPrice: 70, stock: 24, minStock: 6 }
  ],
  sales: [],
  deni: [
    { id: 101, customer: "Mama Njeri", amount: 450, note: "Sugar & Milk", date: new Date().toLocaleDateString() }
  ],
  expenses: [],
  closings: []
};

let state = JSON.parse(localStorage.getItem(STORAGE_KEY)) || defaultData;
let activeCat = "All";
let deferredPrompt = null;

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function todayStr() {
  return new Date().toISOString().slice(0, 10);
}

// PWA Install Prompt Handler
window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();
  deferredPrompt = e;
  document.getElementById("installBtn").classList.remove("hidden");
});

document.getElementById("installBtn").addEventListener("click", async () => {
  if (!deferredPrompt) return;
  deferredPrompt.prompt();
  await deferredPrompt.userChoice;
  deferredPrompt = null;
  document.getElementById("installBtn").classList.add("hidden");
});

function switchTab(tabName, btn) {
  document.querySelectorAll(".tab-panel").forEach(p => p.classList.remove("active"));
  document.querySelectorAll(".nav-btn").forEach(b => b.classList.remove("active"));
  document.getElementById("tab-" + tabName).classList.add("active");
  btn.classList.add("active");
  renderAll();
}

function openModal(id) { document.getElementById(id).classList.remove("hidden"); }
function closeModal(id) { document.getElementById(id).classList.add("hidden"); }

// DASHBOARD & SALES
function renderDashboard() {
  const today = todayStr();
  const todaysSales = state.sales.filter(s => s.date === today);
  let rev = 0, profit = 0, qtyTotal = 0, till = 0, cash = 0;

  todaysSales.forEach(s => {
    rev += s.total;
    profit += s.profit;
    qtyTotal += s.qty;
    if (s.method === "Till" || s.method === "M-Pesa") till += s.total;
    else cash += s.total;
  });

  document.getElementById("dashRevenue").textContent = "KSh " + rev.toLocaleString();
  document.getElementById("dashProfit").textContent = "KSh " + profit.toLocaleString();
  document.getElementById("dashItemsSold").textContent = qtyTotal;
  document.getElementById("dashTill").textContent = "KSh " + till.toLocaleString();
  document.getElementById("dashCash").textContent = "KSh " + cash.toLocaleString();
  document.getElementById("txCountBadge").textContent = todaysSales.length + " sales";

  const list = document.getElementById("todaySalesList");
  if (todaysSales.length === 0) {
    list.innerHTML = `<p class="muted">No sales recorded today yet.</p>`;
    return;
  }

  list.innerHTML = todaysSales.slice().reverse().map(s => {
    const methodLabel = s.method === "M-Pesa" ? "Till" : s.method;
    return `
      <div class="item-row">
        <div class="item-info">
          <h4>${s.itemName} (x${s.qty})</h4>
          <p>${s.time} • ${methodLabel} • Profit: KSh ${s.profit}</p>
        </div>
        <strong>KSh ${s.total.toLocaleString()}</strong>
      </div>
    `;
  }).join("");
}

function openSaleModal() {
  const select = document.getElementById("saleItemSelect");
  select.innerHTML = state.items.map(i =>
    `<option value="${i.id}">${i.name} — KSh ${i.sellPrice} (${i.stock} left)</option>`
  ).join("");
  document.getElementById("saleQty").value = 1;
  updateSalePreview();
  openModal("saleModal");
}

function updateSalePreview() {
  const itemId = Number(document.getElementById("saleItemSelect").value);
  const qty = Number(document.getElementById("saleQty").value) || 0;
  const item = state.items.find(i => i.id === itemId);
  const total = item ? item.sellPrice * qty : 0;
  document.getElementById("saleTotalPreview").textContent = "Total: KSh " + total.toLocaleString();
}

function submitSale() {
  const itemId = Number(document.getElementById("saleItemSelect").value);
  const qty = Number(document.getElementById("saleQty").value);
  const method = document.getElementById("saleMethod").value;
  const item = state.items.find(i => i.id === itemId);

  if (!item || qty <= 0) return alert("Enter a valid quantity.");
  if (item.stock < qty) return alert("Not enough stock available (" + item.stock + " left).");

  item.stock -= qty;
  const total = item.sellPrice * qty;
  const profit = (item.sellPrice - item.buyPrice) * qty;

  state.sales.push({
    id: Date.now(),
    date: todayStr(),
    time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    itemId: item.id,
    itemName: item.name,
    qty,
    total,
    profit,
    method
  });

  saveState();
  closeModal("saleModal");
  renderAll();
}

// INVENTORY (EDITABLE ITEMS)
function setCatFilter(cat, btn) {
  activeCat = cat;
  document.querySelectorAll(".pill").forEach(p => p.classList.remove("active"));
  btn.classList.add("active");
  renderInventory();
}

function renderInventory() {
  const q = document.getElementById("searchStock").value.toLowerCase();
  const filtered = state.items.filter(item => {
    const matchesText = item.name.toLowerCase().includes(q);
    if (!matchesText) return false;
    if (activeCat === "All") return true;
    if (activeCat === "Low") return item.stock <= item.minStock;
    return item.category === activeCat;
  });

  const list = document.getElementById("inventoryList");
  if (filtered.length === 0) {
    list.innerHTML = `<p class="muted">No matching shop items found.</p>`;
    return;
  }

  list.innerHTML = filtered.map(item => {
    const isLow = item.stock <= item.minStock;
    return `
      <div class="item-row">
        <div class="item-info">
          <h4>${item.name}</h4>
          <p>Sell: <strong>KSh ${item.sellPrice}</strong> (Buy: ${item.buyPrice}) • ${item.category}</p>
          <p class="${isLow ? 'stock-warn' : ''}">Stock: ${item.stock} pcs ${isLow ? '⚠️ Low' : ''}</p>
        </div>
        <div class="item-actions">
          <button class="qty-btn" onclick="adjustStock(${item.id}, -1)">-</button>
          <button class="qty-btn" onclick="adjustStock(${item.id}, 1)">+</button>
          <button class="edit-btn" onclick="openItemModal(${item.id})">Edit</button>
          <button class="del-btn" onclick="deleteItem(${item.id})">✕</button>
        </div>
      </div>
    `;
  }).join("");
}

function adjustStock(id, delta) {
  const item = state.items.find(i => i.id === id);
  if (!item) return;
  item.stock = Math.max(0, item.stock + delta);
  saveState();
  renderAll();
}

function openItemModal(id = null) {
  if (id) {
    const item = state.items.find(i => i.id === id);
    document.getElementById("itemModalTitle").textContent = "Edit Shop Item";
    document.getElementById("editItemId").value = item.id;
    document.getElementById("itemName").value = item.name;
    document.getElementById("itemCat").value = item.category;
    document.getElementById("itemBuy").value = item.buyPrice;
    document.getElementById("itemSell").value = item.sellPrice;
    document.getElementById("itemStock").value = item.stock;
    document.getElementById("itemMin").value = item.minStock;
  } else {
    document.getElementById("itemModalTitle").textContent = "Add Shop Item";
    document.getElementById("editItemId").value = "";
    document.getElementById("itemName").value = "";
    document.getElementById("itemBuy").value = "";
    document.getElementById("itemSell").value = "";
    document.getElementById("itemStock").value = "";
    document.getElementById("itemMin").value = 5;
  }
  openModal("itemModal");
}

function saveItem() {
  const idVal = document.getElementById("editItemId").value;
  const name = document.getElementById("itemName").value.trim();
  const category = document.getElementById("itemCat").value;
  const buyPrice = Number(document.getElementById("itemBuy").value) || 0;
  const sellPrice = Number(document.getElementById("itemSell").value) || 0;
  const stock = Number(document.getElementById("itemStock").value) || 0;
  const minStock = Number(document.getElementById("itemMin").value) || 5;

  if (!name || sellPrice <= 0) return alert("Please enter item name and selling price.");

  if (idVal) {
    const item = state.items.find(i => i.id === Number(idVal));
    Object.assign(item, { name, category, buyPrice, sellPrice, stock, minStock });
  } else {
    state.items.push({ id: Date.now(), name, category, buyPrice, sellPrice, stock, minStock });
  }

  saveState();
  closeModal("itemModal");
  renderAll();
}

function deleteItem(id) {
  if (!confirm("Delete this item from shop inventory?")) return;
  state.items = state.items.filter(i => i.id !== id);
  saveState();
  renderAll();
}

// DENI & EXPENSES
function renderDeniAndExpenses() {
  const totalDeni = state.deni.reduce((sum, d) => sum + d.amount, 0);
  const today = todayStr();
  const todaysExp = state.expenses.filter(e => e.date === today);
  const totalExp = todaysExp.reduce((sum, e) => sum + e.amount, 0);

  document.getElementById("totalDeniVal").textContent = "KSh " + totalDeni.toLocaleString();
  document.getElementById("totalExpVal").textContent = "KSh " + totalExp.toLocaleString();

  const deniList = document.getElementById("deniList");
  deniList.innerHTML = state.deni.length === 0
    ? `<p class="muted">No pending customer deni.</p>`
    : state.deni.map(d => `
      <div class="item-row">
        <div class="item-info">
          <h4>${d.customer} — KSh ${d.amount.toLocaleString()}</h4>
          <p>${d.note} • ${d.date}</p>
        </div>
