const DEFAULT_GIFT_VARIANT_ID = 49072412754162;
const DEFAULT_THRESHOLD = 100000;

let isUpdatingGift = false;
let freeGiftSettings = null;

async function loadSettings() {
  if (freeGiftSettings) return freeGiftSettings;

  try {
    const response = await fetch("/apps/free-gift-settings");

    if (!response.ok) {
      throw new Error("Settings API failed");
    }

    freeGiftSettings = await response.json();
  } catch (error) {
    console.error("Free gift settings error:", error);

    freeGiftSettings = {
      enabled: true,
      threshold: DEFAULT_THRESHOLD,
      giftVariantId: String(DEFAULT_GIFT_VARIANT_ID),
    };
  }

  return freeGiftSettings;
}

function isEnabled() {
  return freeGiftSettings?.enabled !== false;
}

function getGiftVariantId() {
  return Number(freeGiftSettings?.giftVariantId || DEFAULT_GIFT_VARIANT_ID);
}

function getThreshold() {
  return Number(freeGiftSettings?.threshold || DEFAULT_THRESHOLD);
}

async function getCart() {
  const response = await fetch("/cart.js");
  return response.json();
}

function findGiftItem(cart) {
  return cart.items.find(
    (item) =>
      Number(item.id) === getGiftVariantId() &&
      item.properties &&
      item.properties._free_gift === "true"
  );
}

function getEligibleTotal(cart, giftItem) {
  let total = cart.total_price;

  if (giftItem) {
    total = total - giftItem.final_line_price;
  }

  return total;
}

async function addGift() {
  await fetch("/cart/add.js", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      items: [
        {
          id: getGiftVariantId(),
          quantity: 1,
          properties: {
            _free_gift: "true",
          },
        },
      ],
    }),
  });
}

async function updateGiftQuantityToOne(key) {
  await fetch("/cart/change.js", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      id: key,
      quantity: 1,
    }),
  });
}

async function removeGift(key) {
  await fetch("/cart/change.js", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      id: key,
      quantity: 0,
    }),
  });
}

function isCartPage() {
  return window.location.pathname === "/cart";
}

function afterCartChanged() {
  if (isCartPage()) {
    window.location.reload();
    return;
  }

  document.dispatchEvent(new CustomEvent("cart:refresh"));
  document.dispatchEvent(new CustomEvent("cart:updated"));
}

async function handleFreeGift() {
  if (isUpdatingGift) return;

  isUpdatingGift = true;

  try {
    await loadSettings();

    if (!isEnabled()) return;

    const giftVariantId = getGiftVariantId();
    const threshold = getThreshold();

    if (!giftVariantId || !threshold) return;

    const cart = await getCart();
    const giftItem = findGiftItem(cart);
    const eligibleTotal = getEligibleTotal(cart, giftItem);

    if (eligibleTotal >= threshold && !giftItem) {
      await addGift();
      afterCartChanged();
      return;
    }

    if (eligibleTotal >= threshold && giftItem && giftItem.quantity > 1) {
      await updateGiftQuantityToOne(giftItem.key);
      afterCartChanged();
      return;
    }

    if (eligibleTotal < threshold && giftItem) {
      await removeGift(giftItem.key);
      afterCartChanged();
      return;
    }

    lockFreeGiftLine();
    showFreeGiftBanner(cart, giftItem);
  } catch (error) {
    console.error("Free gift error:", error);
  } finally {
    isUpdatingGift = false;
  }
}

function lockFreeGiftLine() {
  const cartItems = document.querySelectorAll(".cart-item");

  cartItems.forEach((item) => {
    const text = item.innerText || "";

    if (!text.includes("Free Gift 🎁")) return;

    item.classList.add("free-gift-locked");

    const quantityWrapper =
      item.querySelector("quantity-input") ||
      item.querySelector(".quantity") ||
      item.querySelector(".cart-item__quantity");

    if (quantityWrapper) {
      quantityWrapper.style.pointerEvents = "none";
      quantityWrapper.style.opacity = "0.45";
    }

    const removeButton =
      item.querySelector("cart-remove-button") ||
      item.querySelector('a[href*="/cart/change"]') ||
      item.querySelector('button[name="remove"]');

    if (removeButton) {
      removeButton.style.display = "none";
    }
  });
}

function addFreeGiftStyles() {
  if (document.querySelector("#free-gift-lock-style")) return;

  const style = document.createElement("style");
  style.id = "free-gift-lock-style";
  style.textContent = `
    .free-gift-locked {
      background: #fafafa;
      border-radius: 8px;
    }

    .free-gift-locked .quantity__button,
    .free-gift-locked cart-remove-button,
    .free-gift-locked a[href*="/cart/change"] {
      display: none !important;
    }

    .free-gift-locked quantity-input {
      pointer-events: none !important;
      opacity: 0.45;
    }
  `;

  document.head.appendChild(style);
}

function scheduleFreeGiftCheck(delay = 700) {
  setTimeout(handleFreeGift, delay);
  setTimeout(lockFreeGiftLine, delay + 300);
}

document.addEventListener("DOMContentLoaded", () => {
  addFreeGiftStyles();
  scheduleFreeGiftCheck(400);
  setTimeout(lockFreeGiftLine, 1000);
});

window.addEventListener("pageshow", () => {
  addFreeGiftStyles();
  scheduleFreeGiftCheck(400);
  setTimeout(lockFreeGiftLine, 1000);
});

document.addEventListener("submit", (event) => {
  const form = event.target;

  if (
    form.matches('form[action="/cart/add"]') ||
    form.matches('form[action*="/cart/add"]') ||
    form.querySelector('[name="add"]')
  ) {
    scheduleFreeGiftCheck(1200);
  }
});

document.addEventListener("click", (event) => {
  const target = event.target;

  if (
    target.closest('[name="add"]') ||
    target.closest('button[type="submit"]') ||
    target.closest('button[name="plus"]') ||
    target.closest('button[name="minus"]') ||
    target.closest("cart-remove-button") ||
    target.closest('[href*="/cart/change"]')
  ) {
    scheduleFreeGiftCheck(1200);
  }
});

const originalFetch = window.fetch;

window.fetch = async function (...args) {
  const response = await originalFetch.apply(this, args);

  const url = typeof args[0] === "string" ? args[0] : args[0]?.url;

  if (
    url &&
    (url.includes("/cart/add") ||
      url.includes("/cart/change") ||
      url.includes("/cart/update"))
  ) {
    scheduleFreeGiftCheck(700);
  }

  return response;
};

function showFreeGiftBanner(cart, giftItem) {
  const existing = document.querySelector("#free-gift-banner");
  if (existing) existing.remove();

  const threshold = getThreshold();
  const eligibleTotal = getEligibleTotal(cart, giftItem);

  let message = "";

  if (eligibleTotal >= threshold) {
    message = "🎁 Free gift unlocked!";
  } else {
    const remaining = ((threshold - eligibleTotal) / 100).toFixed(2);
    message = `Add $${remaining} more to unlock free gift 🎁`;
  }

  const banner = document.createElement("div");
  banner.id = "free-gift-banner";
  banner.innerHTML = message;

  banner.style.cssText = `
    background: #f4f4f4;
    padding: 12px 16px;
    margin: 0 0 20px 0;
    border-radius: 6px;
    font-size: 14px;
    text-align: center;
  `;

  if (window.location.pathname === "/cart") {
    const cartPageContainer =
      document.querySelector("cart-items") ||
      document.querySelector(".cart__items") ||
      document.querySelector("form[action='/cart']");

    if (cartPageContainer) {
      cartPageContainer.prepend(banner);
    }

    return;
  }

  const cartNotification =
    document.querySelector("cart-notification") ||
    document.querySelector("#cart-notification") ||
    document.querySelector(".cart-notification");

  if (cartNotification) {
    cartNotification.appendChild(banner);
  }
}