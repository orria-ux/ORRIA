(function () {
  "use strict";

  var SUPABASE_URL = "https://kuvaxkdhfxzznzidaugv.supabase.co";
  var SUPABASE_KEY = "sb_publishable_PiB7aj8bDrfwAjAyDz2I9g_5t9wdtTk";
  var client = null;

  function esc(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function inr(value) {
    return "₹" + Number(value || 0).toLocaleString("en-IN", { maximumFractionDigits: 0 });
  }
  function loadSdk() {
    if (window.supabase && window.supabase.createClient) return Promise.resolve();
    return new Promise(function (resolve, reject) {
      var script = document.createElement("script");
      script.src = "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2";
      script.onload = resolve;
      script.onerror = function () { reject(new Error("Could not load the ORRIA data client.")); };
      document.head.appendChild(script);
    });
  }
  function productCard(p) {
    var price = Number(p.price || 0), mrp = Number(p.mrp || 0);
    var discount = mrp > price && mrp > 0 ? Math.round((mrp - price) * 100 / mrp) : 0;
    var image = p.image_url || "";
    var alt = p.image_alt || p.name || "ORRIA home decor";
    var slug = p.slug || "";
    var stock = Number(p.stock || 0);
    return '<article data-product-id="' + esc(p.id) + '" data-product-slug="' + esc(slug) +
      '" data-price="' + price + '" data-fast="false" data-gift="false" class="product-card h-full rounded-lg bg-light-surface-container-lowest border border-light-outline-variant p-3 flex flex-col gap-3 transition-shadow duration-surface-enter hover:shadow-md">' +
      '<a href="/products/' + encodeURIComponent(slug) + '" data-product-slug="' + esc(slug) +
      '" class="relative w-full aspect-square rounded-md bg-light-surface-container overflow-hidden block">' +
      '<img src="' + esc(image) + '" alt="' + esc(alt) + '" loading="lazy" class="w-full h-full object-cover">' +
      '<span class="absolute top-2.5 left-2.5 rounded-full bg-light-secondary-container text-light-on-secondary-container px-2.5 py-0.5 font-label text-label-md">' +
      (stock > 0 ? "In Stock" : "Currently Unavailable") + '</span></a>' +
      '<header class="flex flex-col gap-1.5 flex-1"><div class="flex items-center justify-between gap-2">' +
      '<span class="font-label text-label-md text-light-on-surface-variant">ORRIA · Handcrafted</span>' +
      (discount ? '<span class="rounded-sm bg-light-surface-variant text-light-on-surface-variant px-2 py-0.5 font-label text-label-md tabular-nums">' + discount + '% OFF</span>' : '') +
      '</div><h3 class="font-title text-title-md text-light-on-surface">' + esc(p.name) + '</h3>' +
      '<div class="flex items-baseline gap-2 tabular-nums"><span class="font-title text-title-lg text-light-on-surface">' +
      inr(price) + '</span>' + (mrp > price ? '<span class="font-body text-body-md text-light-on-surface-variant line-through">' + inr(mrp) + '</span>' : '') +
      '</div></header><footer class="pt-1"><button type="button" class="add-to-bag-btn w-full rounded-full bg-light-primary text-light-on-primary py-2.5 font-label text-label-md hover:bg-light-primary-container"' +
      (stock < 1 ? " disabled" : "") + '><span>' + (stock > 0 ? "Add to Bag" : "Out of Stock") + '</span></button></footer></article>';
  }
  function updateProductPage(p) {
    if (!p) return;
    window.__ORRIA_CURRENT_PRODUCT = p;
    var root = document.querySelector('[data-page="product"]');
    if (!root) return;
    var image = document.getElementById("main-product-image");
    if (image && p.image_url) {
      image.src = p.image_url;
      image.alt = p.image_alt || p.name || "ORRIA product";
    }
    var heading = root.querySelector("h1");
    if (heading) heading.textContent = p.name || "";
    var description = heading && heading.parentElement ? heading.parentElement.querySelector("p") : null;
    if (description) description.textContent = p.seo_description || p.description || "";
    var price = document.getElementById("product-price");
    if (price) price.textContent = inr(p.price);
    var priceBlock = price && price.parentElement;
    if (priceBlock) {
      var mrp = priceBlock.querySelector(".line-through");
      if (mrp) {
        if (Number(p.mrp || 0) > Number(p.price || 0)) mrp.textContent = inr(p.mrp);
        else mrp.classList.add("hidden");
      }
    }
    var sku = root.querySelector(".font-mono");
    if (sku) sku.textContent = "SKU: " + String(p.id || "").slice(0, 8).toUpperCase();
    var variants = Array.prototype.slice.call(root.querySelectorAll(".variant-btn"));
    variants.forEach(function (button, index) {
      if (index > 0) button.classList.add("hidden");
      button.setAttribute("data-price", inr(p.price));
      var spans = button.querySelectorAll("span");
      if (spans[0]) spans[0].textContent = "Standard";
      if (spans[1]) spans[1].textContent = inr(p.price);
    });
    var add = document.getElementById("pdp-add-btn");
    if (add && Number(p.stock || 0) < 1) {
      add.disabled = true;
      var label = add.querySelector("span:last-child");
      if (label) label.textContent = "Out of Stock";
    }
  }
  function couponMessage(message, isError) {
    var status = document.getElementById("coupon-status");
    if (!status) return;
    status.textContent = message;
    status.classList.remove("hidden");
    status.classList.toggle("text-light-error", !!isError);
    status.classList.toggle("text-light-secondary", !isError);
  }
  function bindCoupon() {
    var input = document.getElementById("coupon-input");
    if (input) input.placeholder = "Promo code (try WELCOME150)";
    document.addEventListener("click", async function (event) {
      var button = event.target.closest && event.target.closest("#apply-coupon-btn");
      if (!button) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      var code = (input && input.value || "").trim().toUpperCase();
      var cart = window.__ORRIA_APP__ && window.__ORRIA_APP__.getCart ? window.__ORRIA_APP__.getCart() : [];
      var subtotal = cart.reduce(function (sum, item) { return sum + Number(item.price || 0) * Number(item.qty || 0); }, 0);
      if (!code || !subtotal) {
        if (window.__ORRIA_APP__ && window.__ORRIA_APP__.clearCoupon) window.__ORRIA_APP__.clearCoupon();
        window.__ORRIA_COUPON_CODE = null;
        return couponMessage("Add an item and enter an active coupon code.", true);
      }
      try {
        var result = await client.rpc("validate_orria_coupon", { p_code: code, p_subtotal: subtotal });
        if (result.error) throw result.error;
        if (!result.data || result.data.valid !== true) {
          if (window.__ORRIA_APP__ && window.__ORRIA_APP__.clearCoupon) window.__ORRIA_APP__.clearCoupon();
          window.__ORRIA_COUPON_CODE = null;
          return couponMessage(result.data && result.data.error || "This coupon is invalid or inactive.", true);
        }
        var discount = Number(result.data.discountAmount || 0);
        window.__ORRIA_COUPON_CODE = result.data.code || code;
        if (window.__ORRIA_APP__ && window.__ORRIA_APP__.setDiscountAmount) window.__ORRIA_APP__.setDiscountAmount(discount);
        var label = document.querySelector("#discount-row span");
        if (label) label.textContent = "Coupon Discount";
        couponMessage(window.__ORRIA_COUPON_CODE + " applied — " + inr(discount) + " off your order.", false);
      } catch (error) {
        console.error("ORRIA coupon validation:", error);
        couponMessage("Coupon validation is temporarily unavailable. Please try again.", true);
      }
    }, true);
  }
  function blockPreviewCheckout() {
    document.addEventListener("click", function (event) {
      var button = event.target.closest && event.target.closest("#place-order-btn");
      if (!button || !/\\.vercel\\.app$/i.test(location.hostname)) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      couponMessage("Preview only: secure checkout is not enabled here. No order has been placed.", true);
    }, true);
  }
  async function boot() {
    try {
      await loadSdk();
      client = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
      window.ORRIA_SB = client;
      bindCoupon();
      blockPreviewCheckout();
      var result = await client.from("products")
        .select("id,name,slug,description,seo_title,seo_description,image_alt,price,mrp,stock,image_url,active,category_id")
        .eq("active", true)
        .order("created_at", { ascending: false });
      if (result.error) throw result.error;
      var products = result.data || [];
      window.__ORRIA_PRODUCTS__ = products;
      var pathMatch = location.pathname.match(/^\/products\/([^/]+)\/?$/);
      var current = window.__ORRIA_PRODUCT_DATA__ || null;
      if (!current && pathMatch) {
        var productResult = await client.from("products")
          .select("id,name,slug,description,seo_title,seo_description,image_alt,price,mrp,stock,image_url,active,category_id")
          .eq("slug", decodeURIComponent(pathMatch[1]))
          .eq("active", true)
          .maybeSingle();
        if (!productResult.error) current = productResult.data;
      }
      if (current) updateProductPage(current);
      var grid = document.getElementById("product-grid");
      if (grid && products.length) {
        grid.innerHTML = products.map(productCard).join("");
        if (window.__ORRIA_APP__ && window.__ORRIA_APP__.refreshShop) window.__ORRIA_APP__.refreshShop();
      }
      window.orriaSmartReady = true;
      document.dispatchEvent(new CustomEvent("orria:ready", { detail: { products: products.length } }));
    } catch (error) {
      console.error("ORRIA storefront data connection:", error);
      window.orriaSmartReady = false;
    }
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot, { once: true });
  else boot();
})();