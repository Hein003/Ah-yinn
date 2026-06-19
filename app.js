const STORAGE_KEY = "ah-yinn-items";
const INVOICE_STORAGE_KEY = "ah-yinn-invoices";
const PHOTO_BUCKET = "ah-yinn-photos";

const form = document.querySelector("#itemForm");
const invoiceForm = document.querySelector("#invoiceForm");
const itemId = document.querySelector("#itemId");
const itemName = document.querySelector("#itemName");
const buyPrice = document.querySelector("#buyPrice");
const markup = document.querySelector("#markup");
const category = document.querySelector("#category");
const boughtDate = document.querySelector("#boughtDate");
const quantity = document.querySelector("#quantity");
const linkedInvoice = document.querySelector("#linkedInvoice");
const note = document.querySelector("#note");
const photoInput = document.querySelector("#photoInput");
const photoPreview = document.querySelector("#photoPreview");
const removePhotoButton = document.querySelector("#removePhotoButton");
const suggestedPrice = document.querySelector("#suggestedPrice");
const submitButton = document.querySelector("#submitButton");
const resetButton = document.querySelector("#resetButton");
const searchInput = document.querySelector("#searchInput");
const exportButton = document.querySelector("#exportButton");
const itemList = document.querySelector("#itemList");
const itemTemplate = document.querySelector("#itemTemplate");
const emptyState = document.querySelector("#emptyState");
const invoiceVendor = document.querySelector("#invoiceVendor");
const invoiceDate = document.querySelector("#invoiceDate");
const invoicePhotoInput = document.querySelector("#invoicePhotoInput");
const invoicePhotoPreview = document.querySelector("#invoicePhotoPreview");
const removeInvoicePhotoButton = document.querySelector("#removeInvoicePhotoButton");
const invoiceNote = document.querySelector("#invoiceNote");
const clearInvoiceButton = document.querySelector("#clearInvoiceButton");
const invoiceSearchInput = document.querySelector("#invoiceSearchInput");
const invoiceList = document.querySelector("#invoiceList");
const invoiceTemplate = document.querySelector("#invoiceTemplate");
const invoiceEmptyState = document.querySelector("#invoiceEmptyState");
const tabButtons = document.querySelectorAll(".tab-button");
const pageSections = document.querySelectorAll(".page-section");
const authPanel = document.querySelector("#authPanel");
const authForm = document.querySelector("#authForm");
const authEmail = document.querySelector("#authEmail");
const authPassword = document.querySelector("#authPassword");
const logoutButton = document.querySelector("#logoutButton");
const authStatus = document.querySelector("#authStatus");
const userChip = document.querySelector("#userChip");
const userGreeting = document.querySelector("#userGreeting");

const supabaseSettings = window.AH_YINN_SUPABASE || {};
const cloudConfigured =
  Boolean(supabaseSettings.enabled) &&
  Boolean(supabaseSettings.url) &&
  Boolean(supabaseSettings.anonKey);
const cloudEnabled = cloudConfigured && Boolean(window.supabase);
const cloud = cloudEnabled
  ? window.supabase.createClient(supabaseSettings.url, supabaseSettings.anonKey)
  : null;

let items = loadItems();
let currentPhoto = "";
let currentPhotoPath = "";
let invoices = loadInvoices();
let currentInvoicePhoto = "";
let currentInvoicePhotoPath = "";
let currentUser = null;
let isSavingItem = false;
let isSavingInvoice = false;
const signedPhotoUrls = new Map();

function loadItems() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) || [];
  } catch {
    return [];
  }
}

function loadInvoices() {
  try {
    return JSON.parse(localStorage.getItem(INVOICE_STORAGE_KEY)) || [];
  } catch {
    return [];
  }
}

function saveItems() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
}

function saveInvoices() {
  localStorage.setItem(INVOICE_STORAGE_KEY, JSON.stringify(invoices));
}

function setAuthStatus(message) {
  authStatus.textContent = message;
}

function needsSalesMigration(error) {
  const message = `${error?.message || ""} ${error?.details || ""} ${error?.hint || ""}`;
  return message.includes("sold_quantity");
}

function salesMigrationMessage() {
  return "Supabase တွင် sold_quantity column ထည့်ရန်လိုပါသည်။ supabase-sales-migration.sql ကို SQL Editor ထဲမှာ တစ်ကြိမ် Run ပါ။";
}

function loginEmailFromUsername(value) {
  const username = value.trim().toLowerCase();
  if (username.includes("@")) return username;
  return `${username}@ah-yinn.local`;
}

function usernameFromEmail(email) {
  return email.replace("@ah-yinn.local", "");
}

function dataUrlToBlob(dataUrl) {
  const [header, data] = dataUrl.split(",");
  const mime = header.match(/:(.*?);/)?.[1] || "image/jpeg";
  const binary = atob(data);
  const bytes = new Uint8Array(binary.length);

  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }

  return new Blob([bytes], { type: mime });
}

function isNewPhoto(photo) {
  return photo.startsWith("data:image/");
}

async function signedPhotoUrl(path) {
  if (!cloud || !path) return "";
  if (signedPhotoUrls.has(path)) return signedPhotoUrls.get(path);

  const { data, error } = await cloud.storage
    .from(PHOTO_BUCKET)
    .createSignedUrl(path, 60 * 60);

  if (error) {
    console.error(error);
    return "";
  }

  signedPhotoUrls.set(path, data.signedUrl);
  return data.signedUrl;
}

async function setImageFromPhoto(image, photo, path) {
  if (photo) {
    image.src = photo;
    return;
  }

  if (!path) return;

  const url = await signedPhotoUrl(path);
  if (url) image.src = url;
}

async function uploadPhoto(kind, id, photo) {
  if (!cloud || !currentUser || !photo || !isNewPhoto(photo)) return "";

  const path = `${currentUser.id}/${kind}/${id}.jpg`;
  const { error } = await cloud.storage
    .from(PHOTO_BUCKET)
    .upload(path, dataUrlToBlob(photo), {
      contentType: "image/jpeg",
      upsert: true,
    });

  if (error) throw error;
  signedPhotoUrls.delete(path);
  return path;
}

async function deletePhoto(path) {
  if (!cloud || !path) return;

  const { error } = await cloud.storage.from(PHOTO_BUCKET).remove([path]);
  if (error) console.error(error);
  signedPhotoUrls.delete(path);
}

function money(value) {
  const amount = new Intl.NumberFormat("en-US", {
    maximumFractionDigits: 0,
  }).format(Number(value) || 0);
  return `${amount} MMK`;
}

function calculateSellPrice(price, percent) {
  const base = Number(price) || 0;
  const rate = Number(percent) || 0;
  return base + base * (rate / 100);
}

function soldQuantity(item) {
  return Math.max(0, Math.min(Number(item.soldQuantity) || 0, Number(item.quantity) || 0));
}

function remainingQuantity(item) {
  return Math.max(0, (Number(item.quantity) || 0) - soldQuantity(item));
}

function today() {
  return new Date().toISOString().slice(0, 10);
}

function invoiceLabel(invoice) {
  const dateText = invoice.date ? invoice.date : "နေ့စွဲ မရှိပါ";
  return `${dateText} - ${invoice.vendor}`;
}

function showPage(pageName) {
  pageSections.forEach((section) => {
    section.classList.toggle("is-hidden", !section.classList.contains(`page-${pageName}`));
  });

  tabButtons.forEach((button) => {
    button.classList.toggle("is-active", button.dataset.page === pageName);
  });
}

async function refreshAuthState() {
  if (!cloudConfigured) {
    authPanel.classList.add("is-hidden");
    userChip.classList.add("is-hidden");
    userGreeting.classList.add("is-hidden");
    userGreeting.textContent = "";
    tabButtons.forEach((button) => button.classList.remove("is-hidden"));
    showPage("add");
    return;
  }

  if (!cloudEnabled) {
    authPanel.classList.remove("is-hidden");
    userChip.classList.add("is-hidden");
    userGreeting.classList.add("is-hidden");
    userGreeting.textContent = "";
    tabButtons.forEach((button) => button.classList.add("is-hidden"));
    pageSections.forEach((section) => section.classList.add("is-hidden"));
    setAuthStatus("Cloud library မတက်သေးပါ။ အင်တာနက်/ပြန် refresh စစ်ပါ။");
    return;
  }

  const { data } = await cloud.auth.getSession();
  currentUser = data.session?.user || null;

  authEmail.disabled = Boolean(currentUser);
  authPassword.disabled = Boolean(currentUser);

  if (currentUser) {
    authPanel.classList.add("is-hidden");
    tabButtons.forEach((button) => button.classList.remove("is-hidden"));
    userChip.classList.remove("is-hidden");
    userGreeting.classList.remove("is-hidden");
    userGreeting.textContent = `မင်္ဂလာပါ ${usernameFromEmail(currentUser.email)}`;
    setAuthStatus(`Cloud: ${usernameFromEmail(currentUser.email)}`);
    await loadCloudData();
    showPage("add");
  } else {
    authPanel.classList.remove("is-hidden");
    userChip.classList.add("is-hidden");
    userGreeting.classList.add("is-hidden");
    userGreeting.textContent = "";
    tabButtons.forEach((button) => button.classList.add("is-hidden"));
    pageSections.forEach((section) => section.classList.add("is-hidden"));
    setAuthStatus("Cloud သုံးရန် username/password ဖြင့် ဝင်ပါ။");
    items = [];
    invoices = [];
    renderInvoiceOptions();
    renderItems();
    renderInvoices();
  }
}

function createId() {
  if (window.crypto?.randomUUID) return window.crypto.randomUUID();
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function resizeImage(file, maxSize = 900, quality = 0.78) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.addEventListener("load", () => {
      const image = new Image();
      image.addEventListener("load", () => {
        const scale = Math.min(1, maxSize / Math.max(image.width, image.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(image.width * scale);
        canvas.height = Math.round(image.height * scale);

        const context = canvas.getContext("2d");
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", quality));
      });
      image.addEventListener("error", reject);
      image.src = reader.result;
    });
    reader.addEventListener("error", reject);
    reader.readAsDataURL(file);
  });
}

function renderPhotoPreview() {
  photoPreview.innerHTML = "";

  if (!currentPhoto) {
    const placeholder = document.createElement("span");
    placeholder.textContent = "ဓာတ်ပုံ မရွေးရသေးပါ";
    photoPreview.append(placeholder, removePhotoButton);
    removePhotoButton.classList.add("is-hidden");
    return;
  }

  const image = document.createElement("img");
  image.src = currentPhoto;
  image.alt = "ရွေးထားသော ပစ္စည်းဓာတ်ပုံ";
  const label = document.createElement("span");
  label.textContent = "ဓာတ်ပုံ အဆင်သင့်";
  removePhotoButton.classList.remove("is-hidden");
  photoPreview.append(image, label, removePhotoButton);
}

function renderInvoicePhotoPreview() {
  invoicePhotoPreview.innerHTML = "";

  if (!currentInvoicePhoto) {
    const placeholder = document.createElement("span");
    placeholder.textContent = "ဘောင်ချာဓာတ်ပုံ မရွေးရသေးပါ";
    invoicePhotoPreview.append(placeholder, removeInvoicePhotoButton);
  removeInvoicePhotoButton.classList.add("is-hidden");
  return;
  }

  const image = document.createElement("img");
  image.src = currentInvoicePhoto;
  image.alt = "ရွေးထားသော ဘောင်ချာဓာတ်ပုံ";
  const label = document.createElement("span");
  label.textContent = "ဘောင်ချာဓာတ်ပုံ အဆင်သင့်";
  removeInvoicePhotoButton.classList.remove("is-hidden");
  invoicePhotoPreview.append(image, label, removeInvoicePhotoButton);
}

function updatePreview() {
  suggestedPrice.textContent = money(calculateSellPrice(buyPrice.value, markup.value));
}

function resetForm() {
  form.reset();
  itemId.value = "";
  boughtDate.value = today();
  quantity.value = "1";
  markup.value = "15";
  linkedInvoice.value = "";
  currentPhoto = "";
  currentPhotoPath = "";
  photoInput.value = "";
  submitButton.textContent = "ပစ္စည်းသိမ်းရန်";
  document.querySelector("#form-title").textContent = "ပစ္စည်းထည့်ရန်";
  renderInvoiceOptions("");
  renderPhotoPreview();
  updatePreview();
}

function resetInvoiceForm() {
  invoiceForm.reset();
  invoiceDate.value = today();
  currentInvoicePhoto = "";
  currentInvoicePhotoPath = "";
  invoicePhotoInput.value = "";
  renderInvoicePhotoPreview();
}

function renderInvoiceOptions(selectedId = "") {
  linkedInvoice.innerHTML = "";

  const emptyOption = document.createElement("option");
  emptyOption.value = "";
  emptyOption.textContent = "ဘောင်ချာ မချိတ်ပါ";
  linkedInvoice.append(emptyOption);

  invoices
    .slice()
    .sort((a, b) => b.createdAt - a.createdAt)
    .forEach((invoice) => {
      const option = document.createElement("option");
      option.value = invoice.id;
      option.textContent = invoiceLabel(invoice);
      linkedInvoice.append(option);
    });

  linkedInvoice.value = selectedId;
}

function mapCloudItem(row) {
  return {
    id: row.id,
    name: row.name,
    buyPrice: Number(row.buy_price) || 0,
    markup: Number(row.markup) || 0,
    category: row.category || "",
    boughtDate: row.bought_date || "",
    quantity: row.quantity || 1,
    soldQuantity: row.sold_quantity || 0,
    invoiceId: row.invoice_id || "",
    note: row.note || "",
    photoPath: row.photo_path || "",
    createdAt: new Date(row.created_at).getTime(),
  };
}

function mapCloudInvoice(row) {
  return {
    id: row.id,
    vendor: row.vendor,
    date: row.invoice_date || "",
    note: row.note || "",
    photoPath: row.photo_path || "",
    createdAt: new Date(row.created_at).getTime(),
  };
}

async function loadCloudData() {
  if (!cloud || !currentUser) return;

  const [itemResult, invoiceResult] = await Promise.all([
    cloud.from("items").select("*").order("created_at", { ascending: false }),
    cloud.from("invoices").select("*").order("created_at", { ascending: false }),
  ]);

  if (itemResult.error) throw itemResult.error;
  if (invoiceResult.error) throw invoiceResult.error;

  items = itemResult.data.map(mapCloudItem);
  invoices = invoiceResult.data.map(mapCloudInvoice);
  renderInvoiceOptions(linkedInvoice.value);
  renderItems();
  renderInvoices();
}

async function saveCloudItem(item) {
  const oldItem = items.find((entry) => entry.id === item.id);
  const photoPath = isNewPhoto(item.photo)
    ? await uploadPhoto("items", item.id, item.photo)
    : currentPhotoPath || oldItem?.photoPath || "";

  if (photoPath && oldItem?.photoPath && oldItem.photoPath !== photoPath) {
    await deletePhoto(oldItem.photoPath);
  }

  const payload = {
    id: item.id,
    user_id: currentUser.id,
    name: item.name,
    buy_price: item.buyPrice,
    markup: item.markup,
    category: item.category,
    bought_date: item.boughtDate || null,
    quantity: item.quantity,
    sold_quantity: soldQuantity(item),
    invoice_id: item.invoiceId || null,
    note: item.note,
    photo_path: photoPath || null,
    created_at: new Date(item.createdAt).toISOString(),
  };

  const { error } = await cloud.from("items").upsert(payload);
  if (error) throw error;
  await loadCloudData();
}

async function saveCloudInvoice(invoice) {
  const photoPath = isNewPhoto(invoice.photo)
    ? await uploadPhoto("invoices", invoice.id, invoice.photo)
    : currentInvoicePhotoPath;

  const payload = {
    id: invoice.id,
    user_id: currentUser.id,
    vendor: invoice.vendor,
    invoice_date: invoice.date || null,
    note: invoice.note,
    photo_path: photoPath || null,
    created_at: new Date(invoice.createdAt).toISOString(),
  };

  const { error } = await cloud.from("invoices").insert(payload);
  if (error) throw error;
  await loadCloudData();
}

async function deleteCloudItem(id) {
  const item = items.find((entry) => entry.id === id);
  if (!item) return;

  const { error } = await cloud.from("items").delete().eq("id", id);
  if (error) throw error;
  await deletePhoto(item.photoPath);
  await loadCloudData();
}

async function updateCloudSoldQuantity(id, nextSoldQuantity) {
  const { error } = await cloud
    .from("items")
    .update({ sold_quantity: nextSoldQuantity })
    .eq("id", id);
  if (error) throw error;
  await loadCloudData();
}

async function deleteCloudInvoice(id) {
  const invoice = invoices.find((entry) => entry.id === id);
  if (!invoice) return;

  const { error: itemError } = await cloud
    .from("items")
    .update({ invoice_id: null })
    .eq("invoice_id", id);
  if (itemError) throw itemError;

  const { error } = await cloud.from("invoices").delete().eq("id", id);
  if (error) throw error;
  await deletePhoto(invoice.photoPath);
  await loadCloudData();
}

function renderItems() {
  const query = searchInput.value.trim().toLowerCase();
  const filteredItems = items
    .filter((item) => {
      const invoice = invoices.find((entry) => entry.id === item.invoiceId);
      const haystack = [item.name, item.category, item.note, invoice?.vendor].join(" ").toLowerCase();
      return haystack.includes(query);
    })
    .sort((a, b) => b.createdAt - a.createdAt);

  itemList.innerHTML = "";
  emptyState.classList.toggle("is-hidden", filteredItems.length > 0);

  filteredItems.forEach((item) => {
    const card = itemTemplate.content.firstElementChild.cloneNode(true);
    const sellPrice = calculateSellPrice(item.buyPrice, item.markup);
    const sold = soldQuantity(item);
    const remaining = remainingQuantity(item);
    const categoryText = item.category ? item.category : "အမျိုးအစား မရှိပါ";
    const dateText = item.boughtDate ? item.boughtDate : "နေ့စွဲ မရှိပါ";
    const linkedInvoiceItem = invoices.find((entry) => entry.id === item.invoiceId);
    const invoiceText = linkedInvoiceItem ? `ဘောင်ချာ ${invoiceLabel(linkedInvoiceItem)}` : "ဘောင်ချာ မချိတ်ပါ";

    card.dataset.id = item.id;
    card.classList.toggle("is-sold-out", remaining === 0);
    const photo = card.querySelector(".item-photo");
    const hasPhoto = Boolean(item.photo || item.photoPath);
    photo.classList.toggle("is-hidden", !hasPhoto);
    if (hasPhoto) {
      setImageFromPhoto(photo, item.photo || "", item.photoPath || "");
      photo.alt = item.name;
    }
    card.querySelector("h3").textContent = item.name;
    card.querySelector(".item-meta").textContent =
      `${categoryText} | ${dateText} | +${item.markup}% | ${invoiceText}`;
    card.querySelector(".buy-price").textContent = money(item.buyPrice);
    card.querySelector(".sell-price").textContent = money(sellPrice);
    card.querySelector(".total-quantity").textContent = `${item.quantity} ခု`;
    card.querySelector(".sold-quantity").textContent = `${sold} ခု`;
    card.querySelector(".remaining-quantity").textContent = `${remaining} ခု`;
    card.querySelector(".sell-quantity-input").max = remaining;
    card.querySelector(".sell-quantity-input").placeholder = `${remaining} ခု ကျန်`;
    card.querySelector(".item-note").textContent = item.note;
    card.querySelector(".item-note").classList.toggle("is-hidden", !item.note);

    itemList.append(card);
  });
}

function renderInvoices() {
  const query = invoiceSearchInput.value.trim().toLowerCase();
  const filteredInvoices = invoices
    .filter((invoice) => {
      const haystack = [invoice.vendor, invoice.note, invoice.date].join(" ").toLowerCase();
      return haystack.includes(query);
    })
    .sort((a, b) => b.createdAt - a.createdAt);

  invoiceList.innerHTML = "";
  invoiceEmptyState.classList.toggle("is-hidden", filteredInvoices.length > 0);

  filteredInvoices.forEach((invoice) => {
    const card = invoiceTemplate.content.firstElementChild.cloneNode(true);
    const dateText = invoice.date ? invoice.date : "နေ့စွဲ မရှိပါ";

    card.dataset.id = invoice.id;
    setImageFromPhoto(card.querySelector(".invoice-photo"), invoice.photo || "", invoice.photoPath || "");
    card.querySelector(".invoice-photo").alt = invoice.vendor;
    card.querySelector("h3").textContent = invoice.vendor;
    card.querySelector(".invoice-meta").textContent = dateText;
    card.querySelector(".invoice-note").textContent = invoice.note;
    card.querySelector(".invoice-note").classList.toggle("is-hidden", !invoice.note);
    card.querySelector(".view-invoice-link").href = invoice.photo || "#";
    if (invoice.photoPath) {
      signedPhotoUrl(invoice.photoPath).then((url) => {
        if (url) card.querySelector(".view-invoice-link").href = url;
      });
    }

    invoiceList.append(card);
  });
}

function getFormItem() {
  const oldItem = itemId.value ? items.find((item) => item.id === itemId.value) : null;

  return {
    id: itemId.value || createId(),
    name: itemName.value.trim(),
    buyPrice: Number(buyPrice.value),
    markup: Number(markup.value),
    category: category.value.trim(),
    boughtDate: boughtDate.value,
    quantity: Math.max(1, Number.parseInt(quantity.value, 10) || 1),
    soldQuantity: oldItem ? Math.min(soldQuantity(oldItem), Math.max(1, Number.parseInt(quantity.value, 10) || 1)) : 0,
    invoiceId: linkedInvoice.value,
    note: note.value.trim(),
    photo: currentPhoto,
    createdAt: itemId.value
      ? oldItem?.createdAt || Date.now()
      : Date.now(),
  };
}

function getInvoiceFormItem() {
  return {
    id: createId(),
    vendor: invoiceVendor.value.trim(),
    date: invoiceDate.value,
    note: invoiceNote.value.trim(),
    photo: currentInvoicePhoto,
    createdAt: Date.now(),
  };
}

async function editItem(id) {
  const item = items.find((entry) => entry.id === id);
  if (!item) return;

  itemId.value = item.id;
  itemName.value = item.name;
  buyPrice.value = item.buyPrice;
  markup.value = item.markup;
  category.value = item.category;
  boughtDate.value = item.boughtDate;
  quantity.value = item.quantity;
  linkedInvoice.value = item.invoiceId || "";
  note.value = item.note;
  currentPhoto = item.photo || "";
  currentPhotoPath = item.photoPath || "";
  if (!currentPhoto && currentPhotoPath) {
    currentPhoto = await signedPhotoUrl(currentPhotoPath);
  }
  photoInput.value = "";
  submitButton.textContent = "ပစ္စည်းပြင်ဆင်သိမ်းရန်";
  document.querySelector("#form-title").textContent = "ပစ္စည်းပြင်ရန်";
  renderInvoiceOptions(item.invoiceId || "");
  renderPhotoPreview();
  updatePreview();
  showPage("add");
  itemName.focus();
}

async function deleteItem(id) {
  const item = items.find((entry) => entry.id === id);
  if (!item) return;

  const confirmed = confirm(`"${item.name}" ကို ဖျက်မလား?`);
  if (!confirmed) return;

  if (cloudEnabled && currentUser) {
    try {
      await deleteCloudItem(id);
    } catch (error) {
      console.error(error);
      alert("ဖျက်လို့မရပါ။");
      return;
    }
  } else {
    items = items.filter((entry) => entry.id !== id);
    saveItems();
    renderItems();
  }
  if (itemId.value === id) resetForm();
}

function setSellStatus(card, message) {
  const status = card.querySelector(".sell-status");
  if (status) status.textContent = message;
}

function toggleSellPanel(card, forceOpen = null) {
  const panel = card.querySelector(".sell-panel");
  const input = card.querySelector(".sell-quantity-input");
  const addMode = card.querySelector('.sell-mode-input[value="add"]');
  if (!panel || !input) return;

  const shouldOpen = forceOpen ?? panel.classList.contains("is-hidden");
  panel.classList.toggle("is-hidden", !shouldOpen);
  setSellStatus(card, "");

  if (shouldOpen) {
    input.value = "1";
    if (addMode) addMode.checked = true;
    input.focus();
    input.select();
  }
}

function updateSellMode(card) {
  const item = items.find((entry) => entry.id === card.dataset.id);
  const mode = card.querySelector('.sell-mode-input:checked')?.value || "add";
  const input = card.querySelector(".sell-quantity-input");
  const label = card.querySelector(".sell-quantity-label");
  if (!item || !input || !label) return;

  if (mode === "set") {
    label.textContent = "ရောင်းပြီး စုစုပေါင်း";
    input.min = "0";
    input.max = item.quantity;
    input.value = soldQuantity(item);
    input.placeholder = `${item.quantity} ခုအထိ`;
  } else {
    label.textContent = "ယခု ရောင်းသည့် အရေအတွက်";
    input.min = "1";
    input.max = remainingQuantity(item);
    input.value = "1";
    input.placeholder = `${remainingQuantity(item)} ခု ကျန်`;
  }

  setSellStatus(card, "");
  input.focus();
  input.select();
}

async function sellItem(id, amount, card, mode = "add") {
  const item = items.find((entry) => entry.id === id);
  if (!item) return;

  const remaining = remainingQuantity(item);
  if (remaining <= 0 && mode === "add") {
    setSellStatus(card, "ဒီပစ္စည်း ကုန်သွားပါပြီ။");
    return;
  }

  if (!Number.isFinite(amount) || amount < 0 || (mode === "add" && amount <= 0)) {
    setSellStatus(card, "ရောင်းသည့် အရေအတွက်ကို နံပါတ်ဖြင့် ထည့်ပါ။");
    return;
  }

  if (mode === "add" && amount > remaining) {
    setSellStatus(card, `${remaining} ခုသာ ကျန်ပါသည်။`);
    return;
  }

  if (mode === "set" && amount > item.quantity) {
    setSellStatus(card, `စုစုပေါင်း ${item.quantity} ခုထက် မကျော်ရပါ။`);
    return;
  }

  const nextSoldQuantity =
    mode === "set"
      ? Math.min(item.quantity, amount)
      : Math.min(item.quantity, soldQuantity(item) + amount);
  const confirmButton = card.querySelector(".confirm-sell-button");
  if (confirmButton) confirmButton.disabled = true;

  if (cloudEnabled && currentUser) {
    try {
      await updateCloudSoldQuantity(id, nextSoldQuantity);
    } catch (error) {
      console.error(error);
      setSellStatus(card, needsSalesMigration(error) ? salesMigrationMessage() : "ရောင်းပြီး အရေအတွက် သိမ်းလို့မရပါ။");
    } finally {
      if (confirmButton) confirmButton.disabled = false;
    }
    return;
  }

  items = items.map((entry) =>
    entry.id === id ? { ...entry, soldQuantity: nextSoldQuantity } : entry
  );
  saveItems();
  renderItems();
}

function exportCsv() {
  if (!items.length) return;

  const headings = ["ပစ္စည်း", "အရင်းဈေး", "စုစုပေါင်း", "ရောင်းပြီး", "ကျန်", "အမြတ် %", "ရောင်းဈေးအကြံပြု", "အမျိုးအစား", "ဝယ်သည့်နေ့", "ချိတ်ထားသော ဘောင်ချာ", "ဓာတ်ပုံရှိ", "မှတ်ချက်"];
  const rows = items.map((item) => [
    item.name,
    item.buyPrice,
    item.quantity,
    soldQuantity(item),
    remainingQuantity(item),
    `${item.markup}%`,
    calculateSellPrice(item.buyPrice, item.markup).toFixed(2),
    item.category,
    item.boughtDate,
    item.invoiceId ? invoiceLabel(invoices.find((invoice) => invoice.id === item.invoiceId) || { vendor: "ဘောင်ချာ မတွေ့ပါ", date: "" }) : "",
    item.photo ? "ရှိ" : "မရှိ",
    item.note,
  ]);
  const csv = [headings, ...rows]
    .map((row) => row.map((cell) => `"${String(cell).replaceAll('"', '""')}"`).join(","))
    .join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = url;
  link.download = `ah-yinn-items-${today()}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (isSavingItem) return;

  const nextItem = getFormItem();
  if (!nextItem.name || Number.isNaN(nextItem.buyPrice)) return;

  isSavingItem = true;
  submitButton.disabled = true;

  try {
    if (cloudEnabled && currentUser) {
      await saveCloudItem(nextItem);
    } else {
      const existingIndex = items.findIndex((item) => item.id === nextItem.id);
      if (existingIndex >= 0) {
        items[existingIndex] = nextItem;
      } else {
        items.push(nextItem);
      }
      saveItems();
      renderItems();
    }

    resetForm();
  } catch (error) {
    console.error(error);
    alert(needsSalesMigration(error) ? salesMigrationMessage() : "Cloud ထဲသို့ သိမ်းလို့မရပါ။");
  } finally {
    isSavingItem = false;
    submitButton.disabled = false;
  }
});

invoiceForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (isSavingInvoice) return;

  const nextInvoice = getInvoiceFormItem();
  if (!nextInvoice.vendor || !nextInvoice.photo) return;

  isSavingInvoice = true;

  try {
    if (cloudEnabled && currentUser) {
      await saveCloudInvoice(nextInvoice);
    } else {
      invoices.push(nextInvoice);
      saveInvoices();
      renderInvoiceOptions(nextInvoice.id);
      renderInvoices();
    }

    resetInvoiceForm();
  } catch (error) {
    console.error(error);
    alert("Cloud ထဲသို့ ဘောင်ချာ သိမ်းလို့မရပါ။");
  } finally {
    isSavingInvoice = false;
  }
});

itemList.addEventListener("click", (event) => {
  const card = event.target.closest(".item-card");
  if (!card) return;

  if (event.target.matches(".edit-button")) {
    editItem(card.dataset.id);
  }

  if (event.target.matches(".sell-button")) {
    toggleSellPanel(card);
  }

  if (event.target.matches(".cancel-sell-button")) {
    toggleSellPanel(card, false);
  }

  if (event.target.matches(".sell-mode-input")) {
    updateSellMode(card);
  }

  if (event.target.matches(".confirm-sell-button")) {
    const amount = Number.parseInt(card.querySelector(".sell-quantity-input")?.value, 10);
    const mode = card.querySelector(".sell-mode-input:checked")?.value || "add";
    sellItem(card.dataset.id, amount, card, mode);
  }

  if (event.target.matches(".delete-button")) {
    deleteItem(card.dataset.id);
  }
});

itemList.addEventListener("keydown", (event) => {
  if (event.key !== "Enter" || !event.target.matches(".sell-quantity-input")) return;

  const card = event.target.closest(".item-card");
  if (!card) return;

  event.preventDefault();
  sellItem(
    card.dataset.id,
    Number.parseInt(event.target.value, 10),
    card,
    card.querySelector(".sell-mode-input:checked")?.value || "add"
  );
});

invoiceList.addEventListener("click", async (event) => {
  const card = event.target.closest(".invoice-card");
  if (!card || !event.target.matches(".delete-invoice-button")) return;

  const invoice = invoices.find((entry) => entry.id === card.dataset.id);
  if (!invoice) return;

  const confirmed = confirm(`"${invoice.vendor}" ၏ ဘောင်ချာကို ဖျက်မလား?`);
  if (!confirmed) return;

  if (cloudEnabled && currentUser) {
    try {
      await deleteCloudInvoice(card.dataset.id);
    } catch (error) {
      console.error(error);
      alert("ဘောင်ချာ ဖျက်လို့မရပါ။");
    }
  } else {
    invoices = invoices.filter((entry) => entry.id !== card.dataset.id);
    items = items.map((item) =>
      item.invoiceId === card.dataset.id ? { ...item, invoiceId: "" } : item
    );
    saveInvoices();
    saveItems();
    renderInvoiceOptions(linkedInvoice.value === card.dataset.id ? "" : linkedInvoice.value);
    renderItems();
    renderInvoices();
  }
});

[buyPrice, markup].forEach((input) => input.addEventListener("input", updatePreview));
resetButton.addEventListener("click", resetForm);
searchInput.addEventListener("input", renderItems);
exportButton.addEventListener("click", exportCsv);
photoInput.addEventListener("change", async () => {
  const file = photoInput.files[0];
  if (!file) return;

  try {
    currentPhoto = await resizeImage(file);
    renderPhotoPreview();
  } catch {
    alert("စိတ်မကောင်းပါ၊ ဒီဓာတ်ပုံကို ထည့်လို့မရပါ။");
    photoInput.value = "";
  }
});
removePhotoButton.addEventListener("click", () => {
  currentPhoto = "";
  photoInput.value = "";
  renderPhotoPreview();
});
clearInvoiceButton.addEventListener("click", resetInvoiceForm);
invoiceSearchInput.addEventListener("input", renderInvoices);
invoicePhotoInput.addEventListener("change", async () => {
  const file = invoicePhotoInput.files[0];
  if (!file) return;

  try {
    currentInvoicePhoto = await resizeImage(file, 1200, 0.82);
    renderInvoicePhotoPreview();
  } catch {
    alert("စိတ်မကောင်းပါ၊ ဒီဘောင်ချာဓာတ်ပုံကို ထည့်လို့မရပါ။");
    invoicePhotoInput.value = "";
  }
});
removeInvoicePhotoButton.addEventListener("click", () => {
  currentInvoicePhoto = "";
  invoicePhotoInput.value = "";
  renderInvoicePhotoPreview();
});
authForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!cloudEnabled) return;

  const { error } = await cloud.auth.signInWithPassword({
    email: loginEmailFromUsername(authEmail.value),
    password: authPassword.value,
  });

  if (error) {
    setAuthStatus(error.message);
    return;
  }

  await refreshAuthState();
});
logoutButton.addEventListener("click", async () => {
  if (!cloudEnabled) return;
  await cloud.auth.signOut();
  await refreshAuthState();
});
tabButtons.forEach((button) => {
  button.addEventListener("click", () => showPage(button.dataset.page));
});

resetForm();
resetInvoiceForm();
renderInvoiceOptions();
renderItems();
renderInvoices();
refreshAuthState();
