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
    var category = p.categories || {};
    var tags = [].concat(Array.isArray(p.gift_tags) ? p.gift_tags : [], category.slug || "", category.name || "").join(" ").toLowerCase();
    var fast = Number(p.dispatch_days == null ? 3 : p.dispatch_days) <= 1;
    var giftable = !!p.is_giftable;
    return '<article data-product-id="' + esc(p.id) + '" data-product-slug="' + esc(slug) +
      '" data-tags="' + esc(tags) + '" data-price="' + price + '" data-fast="' + fast + '" data-gift="' + giftable + '" class="product-card h-full rounded-lg bg-light-surface-container-lowest border border-light-outline-variant p-3 flex flex-col gap-3 transition-shadow duration-surface-enter hover:shadow-md">' +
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
  function showAuthError(id, message) {
    var node = document.getElementById(id);
    if (!node) return;
    node.textContent = message || "";
    node.classList.toggle("hidden", !message);
  }
  function deliveryInputs() {
    var sections = Array.prototype.slice.call(document.querySelectorAll('[data-page="cart"] section'));
    var section = sections.find(function (node) {
      var heading = node.querySelector("h2");
      return heading && /Delivery & Recipient Details/i.test(heading.textContent);
    });
    return section ? Array.prototype.slice.call(section.querySelectorAll('input[type="text"],input[type="tel"]')).slice(0, 5) : [];
  }
  function fillDelivery(user) {
    var fields = deliveryInputs();
    var values = user ? [user.name, user.phone, user.street, user.pin, user.city] : ["", "", "", "", ""];
    fields.forEach(function (field, index) {
      if (!field.value || field.value === "Ananya Verma" || field.value === "+91 98765 43210" ||
          field.value === "B-42, Greater Kailash Part I" || field.value === "110048" || field.value === "New Delhi, Delhi") {
        field.value = values[index] || "";
      }
    });
  }
  async function syncCustomer(session) {
    if (!session || !session.user) {
      window.__ORRIA_SMART_USER = null;
      if (window.__ORRIA_APP__ && window.__ORRIA_APP__.setUser) window.__ORRIA_APP__.setUser(null);
      return;
    }
    var authUser = session.user;
    var meta = authUser.user_metadata || {};
    var customerResult = await client.from("customers")
      .select("id,name,email,phone")
      .eq("auth_user_id", authUser.id)
      .maybeSingle();
    if (customerResult.error) throw customerResult.error;
    var customer = customerResult.data;
    if (!customer) {
      var created = await client.from("customers").upsert({
        auth_user_id: authUser.id,
        name: meta.full_name || meta.name || String(authUser.email || "").split("@")[0],
        email: authUser.email,
        phone: meta.phone || null
      }, { onConflict: "auth_user_id" }).select("id,name,email,phone").single();
      if (created.error) throw created.error;
      customer = created.data;
    }
    var addressResult = await client.from("addresses")
      .select("id,name,phone,address_line1,city,state,pincode")
      .eq("customer_id", customer.id)
      .order("created_at", { ascending: false })
      .limit(1);
    if (addressResult.error) throw addressResult.error;
    var address = (addressResult.data || [])[0] || null;
    var orderResult = await client.from("orders")
      .select("id,order_number,total,status,payment_status,created_at,delivery_address,order_items(product_name,price,quantity,product_id,products(image_url))")
      .eq("email", authUser.email)
      .order("created_at", { ascending: false })
      .limit(20);
    if (orderResult.error) throw orderResult.error;
    var orders = (orderResult.data || []).map(function (order) {
      return {
        id: order.order_number,
        dbId: order.id,
        date: new Date(order.created_at).getTime(),
        total: Number(order.total || 0),
        status: order.status,
        payment_status: order.payment_status,
        addr: order.delivery_address || "",
        items: (order.order_items || []).map(function (item) {
          return {
            productId: item.product_id,
            name: item.product_name,
            sub: "",
            img: item.products && item.products.image_url || "",
            qty: Number(item.quantity || 0),
            price: Number(item.price || 0)
          };
        })
      };
    });
    var user = {
      id: authUser.id,
      customerId: customer.id,
      email: authUser.email,
      name: customer.name || meta.full_name || "",
      phone: customer.phone || meta.phone || "",
      street: address && address.address_line1 || meta.street || "",
      pin: address && address.pincode || meta.pin || "",
      city: address ? [address.city, address.state].filter(Boolean).join(", ") : (meta.city || ""),
      addressId: address && address.id || null,
      orders: orders
    };
    window.__ORRIA_SMART_USER = user;
    if (window.__ORRIA_APP__ && window.__ORRIA_APP__.setUser) window.__ORRIA_APP__.setUser(user);
    fillDelivery(user);
  }
  function bindAuth() {
    document.addEventListener("click", async function (event) {
      var signup = event.target.closest && event.target.closest("#signup-form [data-submit]");
      var login = event.target.closest && event.target.closest("#login-form [data-submit]");
      var logout = event.target.closest && event.target.closest("#logout-btn");
      var saveProfile = event.target.closest && event.target.closest("#profile-form [data-submit]");
      if (!signup && !login && !logout && !saveProfile) return;
      event.preventDefault();
      if (/\\.vercel\\.app$/i.test(location.hostname) && (signup || login || saveProfile)) {
        event.stopImmediatePropagation();
        showAuthError(signup ? "su-err" : login ? "li-err" : "pf-msg",
          "Preview is read-only for customer accounts. No live customer record was changed.");
        return;
      }
      event.stopImmediatePropagation();
      try {
        if (signup) {
          var name = document.getElementById("su-name").value.trim();
          var email = document.getElementById("su-email").value.trim().toLowerCase();
          var phone = document.getElementById("su-phone").value.replace(/\D/g, "").slice(-10);
          var password = document.getElementById("su-pass").value;
          if (name.length < 2) return showAuthError("su-err", "Please enter your full name.");
          if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return showAuthError("su-err", "Please enter a valid email address.");
          if (phone && !/^\d{10}$/.test(phone)) return showAuthError("su-err", "Please enter a valid 10-digit mobile number.");
          if (password.length < 8) return showAuthError("su-err", "Password must be at least 8 characters.");
          var signUp = await client.auth.signUp({ email: email, password: password, options: { data: { full_name: name, phone: phone } } });
          if (signUp.error) throw signUp.error;
          if (signUp.data.session) {
            await syncCustomer(signUp.data.session);
            showAuthError("su-err", "");
            location.hash = "#/account";
          } else {
            showAuthError("su-err", "Account created. Check your email to confirm it, then log in.");
          }
        } else if (login) {
          var loginEmail = document.getElementById("li-email").value.trim().toLowerCase();
          var loginPassword = document.getElementById("li-pass").value;
          var signedIn = await client.auth.signInWithPassword({ email: loginEmail, password: loginPassword });
          if (signedIn.error) throw signedIn.error;
          await syncCustomer(signedIn.data.session);
          showAuthError("li-err", "");
          location.hash = "#/account";
        } else if (logout) {
          await client.auth.signOut();
          window.__ORRIA_SMART_USER = null;
          if (window.__ORRIA_APP__ && window.__ORRIA_APP__.setUser) window.__ORRIA_APP__.setUser(null);
          location.hash = "#/home";
        } else if (saveProfile) {
          var user = window.__ORRIA_SMART_USER;
          if (!user) return showAuthError("pf-msg", "Please log in again.");
          var fullName = document.getElementById("pf-name").value.trim();
          var mobile = document.getElementById("pf-phone").value.replace(/\D/g, "").slice(-10);
          var street = document.getElementById("pf-street").value.trim();
          var pin = document.getElementById("pf-pin").value.trim();
          var cityState = document.getElementById("pf-city").value.trim();
          if (!fullName || !/^\d{10}$/.test(mobile) || !/^\d{6}$/.test(pin) || !street || !cityState) {
            return showAuthError("pf-msg", "Enter name, valid 10-digit mobile, full address, city and 6-digit PIN.");
          }
          var parts = cityState.split(",");
          var city = parts.shift().trim();
          var state = parts.join(",").trim() || city;
          var authUpdate = await client.auth.updateUser({ data: { full_name: fullName, phone: mobile, street: street, pin: pin, city: cityState } });
          if (authUpdate.error) throw authUpdate.error;
          var customerUpdate = await client.from("customers").update({ name: fullName, phone: mobile }).eq("id", user.customerId);
          if (customerUpdate.error) throw customerUpdate.error;
          var addressRow = { customer_id: user.customerId, name: fullName, phone: mobile, address_line1: street, city: city, state: state, pincode: pin };
          var addressSave = user.addressId
            ? await client.from("addresses").update(addressRow).eq("id", user.addressId)
            : await client.from("addresses").insert(addressRow);
          if (addressSave.error) throw addressSave.error;
          var refreshed = await client.auth.getSession();
          await syncCustomer(refreshed.data.session);
          showAuthError("pf-msg", "Saved ✓");
        }
      } catch (error) {
        console.error("ORRIA customer account:", error);
        var target = signup ? "su-err" : login ? "li-err" : "pf-msg";
        showAuthError(target, error.message || "Unable to complete this action. Please try again.");
      }
    }, true);
  }
  function bindTracking() {
    document.addEventListener("click", async function (event) {
      var button = event.target.closest && event.target.closest("#track-order-btn");
      if (!button) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      var input = document.getElementById("track-order-input");
      var message = document.getElementById("track-status-msg");
      var orderNumber = input && input.value.trim();
      if (/\\.vercel\\.app$/i.test(location.hostname)) {
        if (message) { message.textContent = "Live order tracking is disabled in this preview."; message.classList.remove("hidden"); }
        return;
      }
      var user = window.__ORRIA_SMART_USER;
      if (!user) {
        if (message) { message.textContent = "Log in to view your order tracking."; message.classList.remove("hidden"); }
        location.hash = "#/account";
        return;
      }
      if (!orderNumber) {
        if (message) { message.textContent = "Enter your ORRIA order number."; message.classList.remove("hidden"); }
        return;
      }
      try {
        var result = await client.from("orders")
          .select("order_number,status,payment_status,shipping(courier,awb,tracking_url,status)")
          .eq("order_number", orderNumber)
          .eq("email", user.email)
          .maybeSingle();
        if (result.error) throw result.error;
        if (!result.data) {
          if (message) { message.textContent = "No matching order was found in this account."; message.classList.remove("hidden"); }
          return;
        }
        var order = result.data;
        var shipping = (order.shipping || [])[0] || null;
        var details = "Order #" + order.order_number + " — " + String(order.status || "Order received").replace(/_/g, " ");
        details += " · Payment: " + String(order.payment_status || "pending");
        if (shipping && shipping.status) details += " · Shipping: " + shipping.status;
        if (shipping && shipping.courier) details += " · Courier: " + shipping.courier;
        if (shipping && shipping.awb) details += " · AWB: " + shipping.awb;
        if (message) { message.textContent = details; message.classList.remove("hidden"); }
        if (shipping && shipping.tracking_url) {
          var link = document.getElementById("orria-live-tracking-link");
          if (!link) {
            link = document.createElement("a");
            link.id = "orria-live-tracking-link";
            link.className = "font-label text-label-md text-light-primary underline";
            message.insertAdjacentElement("afterend", link);
          }
          link.href = shipping.tracking_url;
          link.target = "_blank";
          link.rel = "noopener noreferrer";
          link.textContent = "Open courier tracking";
          link.classList.remove("hidden");
        }
      } catch (error) {
        console.error("ORRIA order tracking:", error);
        if (message) { message.textContent = "Unable to retrieve tracking right now. Please try again."; message.classList.remove("hidden"); }
      }
    }, true);
  }
  async function restoreSession() {
    var result = await client.auth.getSession();
    if (result.error) throw result.error;
    if (result.data.session) await syncCustomer(result.data.session);
    else { if (window.__ORRIA_APP__ && window.__ORRIA_APP__.setUser) window.__ORRIA_APP__.setUser(null); fillDelivery(null); }
    client.auth.onAuthStateChange(function (_event, session) {
      Promise.resolve().then(function () { return syncCustomer(session); }).catch(function (error) {
        console.error("ORRIA session sync:", error);
      });
    });
  }
  function checkoutMessage(message, isError) {
    var button = document.getElementById("place-order-btn");
    if (!button) return;
    var node = document.getElementById("checkout-status");
    if (!node) {
      node = document.createElement("p");
      node.id = "checkout-status";
      node.className = "font-body text-body-md " + (isError ? "text-light-error" : "text-light-secondary");
      button.parentNode.insertBefore(node, button);
    }
    node.textContent = message;
    node.classList.toggle("text-light-error", !!isError);
    node.classList.toggle("text-light-secondary", !isError);
    node.classList.remove("hidden");
  }
  function checkoutBusy(busy) {
    var button = document.getElementById("place-order-btn");
    var label = document.getElementById("pay-btn-label");
    if (!button) return;
    button.disabled = !!busy;
    button.classList.toggle("opacity-50", !!busy);
    if (label && busy) label.textContent = "Processing…";
    if (label && !busy) {
      var total = document.getElementById("summary-total");
      label.textContent = total ? "Pay " + total.textContent : "Place order";
    }
  }
  function loadRazorpaySdk() {
    if (window.Razorpay) return Promise.resolve();
    return new Promise(function (resolve, reject) {
      var script = document.createElement("script");
      script.src = "https://checkout.razorpay.com/v1/checkout.js";
      script.onload = resolve;
      script.onerror = function () { reject(new Error("Razorpay checkout could not be loaded.")); };
      document.head.appendChild(script);
    });
  }
  function confirmation(orderNumber) {
    var page = document.querySelector('[data-page="confirmation"]');
    if (page) {
      Array.prototype.slice.call(page.querySelectorAll("*")).forEach(function (node) {
        if (!node.children.length && node.textContent.indexOf("ORR-2026-8419") >= 0) {
          node.textContent = node.textContent.replace(/ORR-2026-8419/g, orderNumber);
        }
      });
    }
    var track = document.getElementById("track-order-input");
    if (track) track.value = orderNumber;
    location.hash = "#/confirmation";
  }
  async function finishOrder(orderNumber, session, message) {
    await syncCustomer(session);
    if (window.__ORRIA_APP__ && window.__ORRIA_APP__.clearCart) window.__ORRIA_APP__.clearCart();
    window.__ORRIA_COUPON_CODE = null;
    var couponInput = document.getElementById("coupon-input");
    if (couponInput) couponInput.value = "";
    if (window.__ORRIA_APP__ && window.__ORRIA_APP__.clearCoupon) window.__ORRIA_APP__.clearCoupon();
    confirmation(orderNumber);
    checkoutMessage(message, false);
  }
  async function startCheckout() {
    var user = window.__ORRIA_SMART_USER;
    if (!user) {
      location.hash = "#/account";
      return checkoutMessage("Log in before placing an order.", true);
    }
    var cart = window.__ORRIA_APP__ && window.__ORRIA_APP__.getCart ? window.__ORRIA_APP__.getCart() : [];
    if (!cart.length) return checkoutMessage("Your bag is empty.", true);
    if (cart.some(function (item) { return !item.productId; })) {
      return checkoutMessage("One or more items are not linked to the product catalogue. Remove them and add them again.", true);
    }
    var fields = deliveryInputs();
    var name = fields[0] && fields[0].value.trim();
    var phone = fields[1] && fields[1].value.replace(/\D/g, "").slice(-10);
    var street = fields[2] && fields[2].value.trim();
    var pin = fields[3] && fields[3].value.trim();
    var city = fields[4] && fields[4].value.trim();
    if (!name || !/^\d{10}$/.test(phone || "") || !street || !/^\d{6}$/.test(pin || "") || !city) {
      return checkoutMessage("Enter recipient name, 10-digit mobile, full address, city and 6-digit PIN.", true);
    }
    var sessionResult = await client.auth.getSession();
    if (sessionResult.error) throw sessionResult.error;
    var session = sessionResult.data.session;
    if (!session) {
      location.hash = "#/account";
      return checkoutMessage("Your session expired. Log in again to continue.", true);
    }
    var selectedMethod = document.querySelector('input[name="payment-method"]:checked');
    var selectedLabel = selectedMethod && selectedMethod.closest("label");
    var isCod = !!(selectedLabel && /Cash on Delivery/i.test(selectedLabel.textContent));
    var orderNumber = "ORR-" + String(Math.floor(1000000000 + Math.random() * 9000000000));
    var payload = {
      orderNumber: orderNumber,
      pin: pin,
      customer: { name: name, phone: phone, email: user.email },
      address: street + ", " + city,
      items: cart.map(function (item) {
        return { id: item.productId, qty: Number(item.qty || 1), variant: item.sub || "Standard", personal: "" };
      }),
      couponCode: window.__ORRIA_COUPON_CODE || ""
    };
    checkoutBusy(true);
    try {
      if (isCod) {
        var codResponse = await fetch("/api/orders/create-cod", {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: "Bearer " + session.access_token },
          body: JSON.stringify(payload)
        });
        var codData = await codResponse.json();
        if (!codResponse.ok || !codData.created) throw new Error(codData.error || "COD order could not be placed.");
        await finishOrder(orderNumber, session, "Order confirmed. Payment is due at delivery.");
      } else {
        var amountNode = document.getElementById("summary-total");
        var amount = Number((amountNode && amountNode.textContent || "").replace(/[^\d.]/g, ""));
        payload.amount = amount;
        var createResponse = await fetch("/api/razorpay/create-order", {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: "Bearer " + session.access_token },
          body: JSON.stringify(payload)
        });
        var createData = await createResponse.json();
        if (!createResponse.ok || !createData.razorpayOrderId) throw new Error(createData.error || "Payment order could not be created.");
        await loadRazorpaySdk();
        var checkout = new window.Razorpay({
          key: createData.keyId,
          amount: createData.amount,
          currency: createData.currency,
          name: "Orria Home Decor",
          description: "Order " + orderNumber,
          order_id: createData.razorpayOrderId,
          prefill: { name: name, email: user.email, contact: phone },
          notes: { order_number: orderNumber },
          modal: { ondismiss: function () { checkoutBusy(false); } },
          handler: async function (paymentResponse) {
            try {
              var verifyResponse = await fetch("/api/razorpay/verify-payment", {
                method: "POST",
                headers: { "Content-Type": "application/json", Authorization: "Bearer " + session.access_token },
                body: JSON.stringify(Object.assign({ orderNumber: orderNumber }, paymentResponse))
              });
              var verifyData = await verifyResponse.json();
              if (!verifyResponse.ok || verifyData.verified !== true) throw new Error(verifyData.error || "Payment verification is pending.");
              await finishOrder(orderNumber, session, "Payment verified. Your order is confirmed.");
            } catch (error) {
              checkoutBusy(false);
              checkoutMessage(error.message || "Payment verification is pending. Keep your payment ID for support.", true);
            }
          }
        });
        checkout.on("payment.failed", function (event) {
          checkoutBusy(false);
          checkoutMessage(event.error && event.error.description || "Payment failed. Your order has not been confirmed.", true);
        });
        checkout.open();
      }
    } catch (error) {
      console.error("ORRIA checkout:", error);
      checkoutBusy(false);
      checkoutMessage(error.message || "Checkout failed. Please try again.", true);
    }
  }
  function blockPreviewCheckout() {
    document.addEventListener("click", function (event) {
      var button = event.target.closest && event.target.closest("#place-order-btn");
      if (!button) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      if (/\.vercel\.app$/i.test(location.hostname)) {
        couponMessage("Preview only: payment credentials are not connected here. No order has been placed.", true);
        return;
      }
      startCheckout().catch(function (error) {
        console.error("ORRIA checkout:", error);
        checkoutBusy(false);
        checkoutMessage(error.message || "Checkout failed. Please try again.", true);
      });
    }, true);
  }
  async function boot() {
    try {
      await loadSdk();
      client = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
      window.ORRIA_SB = client;
      bindCoupon();
      blockPreviewCheckout();
      bindAuth();
      bindTracking();
      fillDelivery(null);
      await restoreSession();
      var result = await client.from("products")
        .select("id,name,slug,description,seo_title,seo_description,image_alt,price,mrp,stock,image_url,active,category_id,gift_tags,is_giftable,dispatch_days,is_featured,is_new_arrival,sort_order,categories(name,slug)")
        .eq("active", true)
        .order("is_featured", { ascending: false }).order("sort_order", { ascending: true }).order("created_at", { ascending: false });
      if (result.error) throw result.error;
      var products = result.data || [];
      window.__ORRIA_PRODUCTS__ = products;
      var fastLabel = document.querySelector("#filter-fast") && document.querySelector("#filter-fast").closest("label");
      if (fastLabel) fastLabel.innerHTML = fastLabel.innerHTML.replace(/Next Day Dispatch/i, "Dispatch in 1 day");
      var giftLabel = document.querySelector("#filter-gift") && document.querySelector("#filter-gift").closest("label");
      if (giftLabel) giftLabel.innerHTML = giftLabel.innerHTML.replace(/Free Gift Wrap/i, "Giftable items");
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