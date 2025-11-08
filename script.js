// === Raja Kudapan — script.js Final Lengkap ===
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.13.0/firebase-app.js";
import {
  getFirestore, collection, getDocs, doc, onSnapshot
} from "https://www.gstatic.com/firebasejs/10.13.0/firebase-firestore.js";

// === Firebase Config ===
const firebaseConfig = {
  apiKey: "AIzaSyC7VFvAsqRjiYinzfUfwabqHVvMWsvVhFo",
  authDomain: "raja-kudapan.firebaseapp.com",
  projectId: "raja-kudapan",
  storageBucket: "raja-kudapan.firebasestorage.app",
  messagingSenderId: "61175543723",
  appId: "1:61175543723:web:57d4a4f64480cb7f4344ee",
  measurementId: "G-ZGFTZER9RJ"
};
const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

// === Helper Functions ===
function rupiah(n) { return n.toLocaleString("id-ID"); }
function randCode() { return Math.floor(Math.random() * 900) + 100; }
function showToast(text, duration = 2000, bg = "#ff9800") {
  Toastify({ text, duration, gravity: "top", position: "right", close: true, backgroundColor: bg }).showToast();
}
function toRad(value) { return (value * Math.PI) / 180; }
function haversine(lat1, lon1, lat2, lon2) {
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

// === Elemen DOM ===
const title = document.getElementById("judulToko");
const alamatTokoEl = document.getElementById("alamatToko");
const btnLoc = document.getElementById("btnLoc");
const lanjutBayarBtn = document.getElementById("lanjutBayar");
const btnSudahBayar = document.getElementById("btnSudahBayar");

// === State ===
let cart = JSON.parse(localStorage.getItem("cart")) || [];
let currentMerchant = {};
let currentDekorasi = {};
let currentUniqueCode = 0;
let currentTotal = 0;
let userDistance = 0;

// === Dekorasi realtime ===
const dekorasiRef = doc(db, "settings", "dekorasi");
onSnapshot(dekorasiRef, (snap) => {
  if (!snap.exists()) return;
  const data = snap.data();
  currentDekorasi = data;
  if (data.namaToko) title.textContent = data.namaToko;

  const warnaUtama = data.warnaUtama || "#ff9800";
  const warnaBackground = data.warnaBackground || "#ffffff";
  document.documentElement.style.setProperty("--primary", warnaUtama);
  document.documentElement.style.setProperty("--bg", warnaBackground);
});

// === Merchant realtime ===
const merchantRef = doc(db, "settings", "merchant");
onSnapshot(merchantRef, (snap) => {
  if (!snap.exists()) return;
  const data = snap.data();
  currentMerchant = data;
  alamatTokoEl.textContent = data.alamatToko ? `📍 ${data.alamatToko}` : "";
});

// === Menu Load ===
async function loadMenu() {
  const menuList = document.getElementById("menuList");
  menuList.innerHTML = `<p>Memuat menu...</p>`;
  const qSnap = await getDocs(collection(db, "menus"));
  menuList.innerHTML = "";
  qSnap.forEach((d) => {
    const i = d.data();
    const card = document.createElement("div");
    card.className = "card";
    card.innerHTML = `
      <img src="${i.image}" alt="${i.name}" />
      <div class="menu-info">
        <h3>${i.name}</h3>
        <p>Rp ${rupiah(i.price)}</p>
        <button class="btn" data-id="${d.id}" data-name="${i.name}" data-price="${i.price}">Tambah</button>
      </div>`;
    menuList.appendChild(card);
  });
}
loadMenu();

// === Keranjang ===
function saveCart() {
  localStorage.setItem("cart", JSON.stringify(cart));
  document.getElementById("cartCount").textContent = cart.reduce((t, i) => t + i.qty, 0);
}
document.body.addEventListener("click", (e) => {
  if (e.target.matches(".btn[data-id]")) {
    const id = e.target.dataset.id;
    const name = e.target.dataset.name;
    const price = parseInt(e.target.dataset.price);
    const exist = cart.find((x) => x.id === id);
    if (exist) exist.qty++;
    else cart.push({ id, name, price, qty: 1 });
    saveCart();
    showToast(`${name} ditambahkan ke keranjang`);
  }
});
document.getElementById("btnReset").onclick = () => {
  cart = [];
  saveCart();
  showToast("Keranjang dikosongkan", 1500, "#555");
};
saveCart();

// === Checkout Modal ===
document.getElementById("cartBtn").onclick = () => {
  const wrap = document.getElementById("checkoutWrap");
  wrap.style.display = "flex";
  const list = document.getElementById("cartItems");
  list.innerHTML = cart.map(c => `<div>${c.name} x${c.qty} <span>Rp ${rupiah(c.qty * c.price)}</span></div>`).join("");
  const total = cart.reduce((t, i) => t + i.price * i.qty, 0);
  currentTotal = total;
  document.getElementById("cartTotal").textContent = rupiah(total);
};
window.closeCheckout = () => (document.getElementById("checkoutWrap").style.display = "none");

// === Lokasi & Validasi Jarak ===
btnLoc.addEventListener("click", () => {
  if (!navigator.geolocation) return Swal.fire("Error", "Browser tidak mendukung lokasi", "error");

  navigator.geolocation.getCurrentPosition(
    (pos) => {
      const { latitude, longitude } = pos.coords;
      const tokoLat = parseFloat(currentMerchant.lat || 0);
      const tokoLng = parseFloat(currentMerchant.lng || 0);
      const maxDist = parseFloat(currentMerchant.maxDistance || 5);

      if (!tokoLat || !tokoLng) {
        Swal.fire("Info", "Lokasi toko belum diatur di admin panel.", "info");
        return;
      }

      userDistance = haversine(latitude, longitude, tokoLat, tokoLng);
      if (userDistance > maxDist) {
        Swal.fire("Terlalu Jauh!", `Maaf, jarak Anda ${userDistance.toFixed(2)} km.\nBatas maksimal hanya ${maxDist} km.`, "warning");
      } else {
        const mapsUrl = `https://www.google.com/maps?q=${latitude},${longitude}`;
        document.getElementById("alamat").value += `\n📍 Lokasi: ${mapsUrl}`;
        showToast(`Lokasi ditambahkan (${userDistance.toFixed(2)} km dari toko)`, 2500, "#4caf50");
      }
    },
    () => Swal.fire("Gagal", "Tidak dapat mengambil lokasi Anda", "error"),
    { enableHighAccuracy: true, timeout: 10000 }
  );
});

// === Lanjut Bayar ===
lanjutBayarBtn.addEventListener("click", () => {
  const nama = document.getElementById("nama").value.trim();
  const alamat = document.getElementById("alamat").value.trim();
  const nohp = document.getElementById("nohp").value.trim();
  if (!nama || !alamat || !nohp)
    return Swal.fire("Oops", "Lengkapi semua data terlebih dahulu.", "warning");

  currentUniqueCode = randCode();
  const totalFinal = currentTotal + currentUniqueCode;

  document.getElementById("checkoutWrap").style.display = "none";
  document.getElementById("paymentWrap").style.display = "flex";

  const infoBox = document.getElementById("paymentInfo");
  const qrisBox = document.getElementById("paymentQris");
  const qrisImg = document.getElementById("qrisImg");
  const methodSelect = document.getElementById("paymentMethod");
  const uniqueCode = document.getElementById("uniqueCode");

  methodSelect.value = "";
  infoBox.innerHTML = "";
  qrisBox.style.display = "none";
  uniqueCode.textContent = `💰 Total Bayar: Rp ${rupiah(totalFinal)} (kode unik ${currentUniqueCode})`;
});

// === Dropdown metode bayar ===
document.getElementById("paymentMethod").addEventListener("change", (e) => {
  const val = e.target.value;
  const infoBox = document.getElementById("paymentInfo");
  const qrisBox = document.getElementById("paymentQris");
  const qrisImg = document.getElementById("qrisImg");

  infoBox.innerHTML = "";
  qrisBox.style.display = "none";

  if (val === "bank") {
    infoBox.innerHTML = `
      <p>${currentMerchant.bankName || "-"} ${currentMerchant.bankAccount || "-"} a.n ${currentMerchant.bankOwner || "-"}</p>
      <button class="btn-ghost" id="copyRek">Salin Nomor Rekening</button>
    `;
  }

  if (val === "ewallet") {
    infoBox.innerHTML = `
      <p>${currentMerchant.ewalletName || "-"} ${currentMerchant.ewalletNumber || "-"}</p>
      <button class="btn-ghost" id="copyEwallet">Salin Nomor E-Wallet</button>
    `;
  }

  if (val === "qris") {
    qrisBox.style.display = "block";
    if (currentMerchant.qrisUrl) {
      qrisImg.src = currentMerchant.qrisUrl;
      qrisImg.alt = "QRIS Pembayaran";
    } else {
      qrisImg.src = "";
      qrisImg.alt = "QRIS belum diatur";
    }
  }

  // aktifkan copy listener dinamis
  const copyRek = document.getElementById("copyRek");
  const copyEwallet = document.getElementById("copyEwallet");

  if (copyRek) {
    copyRek.onclick = () => {
      navigator.clipboard.writeText(copyRek.previousElementSibling.textContent);
      showToast("Nomor rekening disalin!", 2000, "#4caf50");
    };
  }
  if (copyEwallet) {
    copyEwallet.onclick = () => {
      navigator.clipboard.writeText(copyEwallet.previousElementSibling.textContent);
      showToast("Nomor E-Wallet disalin!", 2000, "#4caf50");
    };
  }
});

// === Tombol “Saya sudah bayar” ===
btnSudahBayar.addEventListener("click", () => {
  const nama = document.getElementById("nama").value.trim();
  const alamat = document.getElementById("alamat").value.trim();
  const nohp = document.getElementById("nohp").value.trim();
  const totalFinal = currentTotal + currentUniqueCode;

  if (!currentMerchant.noWhatsApp) {
    Swal.fire("Oops", "Nomor WhatsApp toko belum diatur di admin panel.", "warning");
    return;
  }

  const listOrder = cart
    .map((c) => `🍴 ${c.name} x${c.qty} = Rp ${rupiah(c.qty * c.price)}`)
    .join("%0A");
  
  const metode = document.getElementById("paymentMethod").value;
  let emojiMetode = "";
  if (metode === "bank") emojiMetode = "🏦 Bank Transfer";
  else if (metode === "ewallet") emojiMetode = "💳 E-Wallet";
  else if (metode === "qris") emojiMetode = "🧾 QRIS";

  const pesan = `Halo *${currentDekorasi.namaToko || "Toko"}* 👋%0A%0A
Saya sudah melakukan pembayaran dengan detail berikut:%0A%0A
${listOrder}%0A%0A
💰 Total: *Rp ${rupiah(totalFinal)}*%0A
🏠 Alamat: ${encodeURIComponent(alamat)}%0A
📱 Nomor: ${nohp}%0A
📏 Jarak: ${userDistance.toFixed(2)} km%0A
🔢 Kode unik: ${currentUniqueCode}%0A
💳 Metode Pembayaran: ${emojiMetode}%0A%0A
Terima kasih 🙏`;

  const waUrl = `https://wa.me/${currentMerchant.noWhatsApp}?text=${pesan}`;
  window.open(waUrl, "_blank");
  showToast("Mengalihkan ke WhatsApp...", 2500, "#4caf50");
});

// === Tutup modal pembayaran ===
window.closePayment = () => {
  document.getElementById("paymentWrap").style.display = "none";
};