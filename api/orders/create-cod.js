const SUPABASE_PUBLIC_KEY = "sb_publishable_PiB7aj8bDrfwAjAyDz2I9g_5t9wdtTk";

function json(res, status, body) {
  res.status(status).setHeader("Content-Type", "application/json").send(JSON.stringify(body));
}
function safeText(value, max) {
  return String(value == null ? "" : value).trim().replace(/[<>]/g, "").slice(0, max);
}
async function supabase(path, options = {}) {
  const response = await fetch(process.env.SUPABASE_URL + "/rest/v1/" + path, {
    ...options,
    headers: {
      apikey: process.env.SUPABASE_SERVICE_ROLE_KEY,
      Authorization: "Bearer " + process.env.SUPABASE_SERVICE_ROLE_KEY,
      "Content-Type": "application/json",
      ...(options.headers || {})
    }
  });
  const raw = await response.text();
  let data = null;
  try { data = raw ? JSON.parse(raw) : null; } catch (_) { data = raw; }
  if (!response.ok) throw new Error(data?.message || data?.error || "Supabase " + response.status);
  return data;
}
async function verifyCustomer(req) {
  const token = String(req.headers.authorization || "").replace(/^Bearer\s+/i, "");
  if (!token) return null;
  const response = await fetch(process.env.SUPABASE_URL + "/auth/v1/user", {
    headers: { apikey: SUPABASE_PUBLIC_KEY, Authorization: "Bearer " + token }
  });
  if (!response.ok) return null;
  return response.json();
}
module.exports = async function handler(req, res) {
  if (req.method !== "POST") return json(res, 405, { error: "Method not allowed" });
  if (!process.env.SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return json(res, 500, { error: "Server order configuration is incomplete" });
  }
  try {
    const authUser = await verifyCustomer(req);
    if (!authUser || !authUser.email) return json(res, 401, { error: "Please log in before placing an order" });
    const body = req.body || {};
    const orderNumber = safeText(body.orderNumber, 32);
    const pin = safeText(body.pin, 6);
    const customer = body.customer || {};
    const items = Array.isArray(body.items) ? body.items : [];
    const couponCode = safeText(body.couponCode, 40).toUpperCase();
    const address = safeText(body.address, 1000);
    const email = safeText(customer.email, 254).toLowerCase();

    if (!/^ORR-?\d{7,10}$/i.test(orderNumber)) return json(res, 400, { error: "Invalid ORRIA order number" });
    if (!/^\d{6}$/.test(pin)) return json(res, 400, { error: "Invalid PIN" });
    if (!/^\d{10}$/.test(String(customer.phone || ""))) return json(res, 400, { error: "Invalid mobile number" });
    if (!safeText(customer.name, 120) || !address || !items.length || items.length > 50) return json(res, 400, { error: "Incomplete order details" });
    if (email !== String(authUser.email).toLowerCase()) return json(res, 403, { error: "Customer account does not match this session" });

    const existing = await supabase("orders?select=id&order_number=eq." + encodeURIComponent(orderNumber) + "&limit=1");
    if (existing.length) return json(res, 409, { error: "This order number already exists. Please retry checkout." });

    const ids = [...new Set(items.map((item) => safeText(item.id, 64)).filter(Boolean))];
    if (!ids.length || ids.length > 50 || ids.some((id) => !/^[0-9a-f-]{36}$/i.test(id))) {
      return json(res, 400, { error: "Invalid cart product identifiers" });
    }
    const inList = "(" + ids.map((id) => '"' + id + '"').join(",") + ")";
    const products = await supabase("products?select=id,name,price,stock,active&id=in." + encodeURIComponent(inList) + "&active=eq.true");
    const byId = new Map(products.map((product) => [String(product.id), product]));
    let subtotal = 0;
    const normalized = [];
    for (const item of items) {
      const product = byId.get(String(item.id));
      const quantity = Number(item.qty);
      if (!product || !Number.isInteger(quantity) || quantity < 1 || quantity > 100) {
        return json(res, 400, { error: "One or more cart items are invalid or unavailable" });
      }
      if (Number(product.stock) < quantity) return json(res, 409, { error: product.name + " has only " + Number(product.stock) + " available" });
      const price = Number(product.price);
      if (!Number.isFinite(price) || price < 0) return json(res, 409, { error: "Invalid product price configuration" });
      subtotal += price * quantity;
      normalized.push({
        product_id: product.id,
        product_name: safeText(product.name, 180),
        price,
        quantity,
        line_total: Math.round(price * quantity * 100) / 100
      });
    }
    subtotal = Math.round(subtotal * 100) / 100;
    let discount = 0;
    if (couponCode) {
      const coupon = await supabase("rpc/validate_orria_coupon", {
        method: "POST",
        body: JSON.stringify({ p_code: couponCode, p_subtotal: subtotal })
      });
      if (!coupon || coupon.valid !== true) return json(res, 400, { error: coupon?.error || "This coupon is invalid or inactive." });
      discount = Math.min(subtotal, Number(coupon.discountAmount || 0));
    }
    const shipping = 0;
    const total = Math.round((subtotal - discount + shipping) * 100) / 100;
    const orderRecord = {
      order_number: orderNumber,
      customer_name: safeText(customer.name, 120),
      phone: String(customer.phone),
      email: String(authUser.email).toLowerCase(),
      delivery_address: address,
      address_snapshot: { address, pin },
      subtotal, discount, shipping, total
    };
    const orderId = await supabase("rpc/create_cod_order", {
      method: "POST",
      body: JSON.stringify({ p_order: orderRecord, p_items: normalized })
    });
    if (typeof orderId !== "string" || !orderId) throw new Error("Atomic COD order creation did not return an order ID");
    return json(res, 201, { created: true, orderId, orderNumber, status: "Confirmed", paymentStatus: "Pending", breakdown: { subtotal, discount, shipping, total } });
  } catch (error) {
    console.error("ORRIA COD order error", error);
    return json(res, 500, { error: "Unable to place COD order. Please contact ORRIA if the order number was shown." });
  }
};
