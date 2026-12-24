/* الجمعية هوم — طبقة الاتصال بالخلفية (Google Apps Script Web App)
   - قراءة: JSONP (بيشتغل من أي دومين)
   - كتابة: POST من فورم مخفي (من غير مشاكل CORS) + تأكيد بالقراءة بعدها
*/
window.MounaAPI = (function () {
  var cfg = window.MOUNA_CONFIG || {};
  var API = (cfg.api && cfg.api.url) || "";
  var seq = 0;

  function jsonp(action, params, timeoutMs) {
    return new Promise(function (resolve, reject) {
      if (!API) return reject(new Error("no_api"));
      var name = "__mounaCb" + (++seq) + "_" + Date.now();
      var script = document.createElement("script");
      var done = false;
      var timer = setTimeout(function () { finish(new Error("timeout")); }, timeoutMs || 10000);
      function finish(err, data) {
        if (done) return;
        done = true;
        clearTimeout(timer);
        try { delete window[name]; } catch (e) { window[name] = undefined; }
        if (script.parentNode) script.parentNode.removeChild(script);
        if (err) reject(err); else resolve(data);
      }
      window[name] = function (data) { finish(null, data); };
      var q = "action=" + encodeURIComponent(action) + "&callback=" + name + "&t=" + Date.now();
      Object.keys(params || {}).forEach(function (k) {
        q += "&" + encodeURIComponent(k) + "=" + encodeURIComponent(params[k]);
      });
      script.src = API + (API.indexOf("?") >= 0 ? "&" : "?") + q;
      script.onerror = function () { finish(new Error("network")); };
      document.head.appendChild(script);
    });
  }

  function post(data, waitMs) {
    return new Promise(function (resolve) {
      if (!API) return resolve({ ok: false, error: "no_api" });
      var name = "mounaPost" + (++seq) + "_" + Date.now();
      var frame = document.createElement("iframe");
      frame.name = name;
      frame.setAttribute("aria-hidden", "true");
      frame.style.cssText = "position:absolute;width:0;height:0;border:0;left:-9999px";
      var form = document.createElement("form");
      form.method = "POST";
      form.action = API;
      form.target = name;
      form.style.display = "none";
      Object.keys(data || {}).forEach(function (k) {
        var input = document.createElement("input");
        input.type = "hidden";
        input.name = k;
        input.value = data[k] == null ? "" : String(data[k]);
        form.appendChild(input);
      });
      document.body.appendChild(frame);
      document.body.appendChild(form);
      setTimeout(function () {
        try { form.submit(); } catch (e) {}
        setTimeout(function () {
          if (form.parentNode) form.parentNode.removeChild(form);
          if (frame.parentNode) frame.parentNode.removeChild(frame);
          resolve({ ok: true, sent: true });
        }, waitMs || 2500);
      }, 30);
    });
  }

  function waitForOrder(no, tries) {
    tries = tries || 3;
    return new Promise(function (resolve) {
      var i = 0;
      function tick() {
        jsonp("order", { no: no }, 8000)
          .then(function (r) {
            if (r && r.found) return resolve(true);
            if (++i >= tries) return resolve(false);
            setTimeout(tick, 1500);
          })
          .catch(function () {
            if (++i >= tries) return resolve(false);
            else setTimeout(tick, 1500);
          });
      }
      setTimeout(tick, 1200);
    });
  }

  return {
    configured: function () { return !!API; },
    products: function () { return jsonp("products", {}); },
    orders: function (token) { return jsonp("orders", { token: token }); },
    waitForOrder: waitForOrder,
    submitOrder: function (order) { return post(Object.assign({ type: "order" }, order)); },
    welcome: function (tok, subtotal) { return jsonp("welcome", { tok: tok || "", subtotal: String(subtotal || 0) }, 8000); },
    points: function (no, p4) { return jsonp("points", { no: no || "", p4: p4 || "" }, 12000); },
    pointsList: function (token) { return jsonp("pointslist", { token: token }, 12000); },
    redeem: function (token, no, points) {
      return post({ type: "redeem", token: token, no: no || "", points: String(points || "") }, 2500);
    },
    setPrices: function (token, prices) {
      return post({ type: "setprices", token: token, prices: JSON.stringify(prices || []) }, 3000);
    },
    saveProducts: function (token, products) {
      return post({ type: "products", token: token, products: JSON.stringify(products) }, 3500);
    },
    setStatus: function (token, no, status) {
      return post({ type: "status", token: token, no: no, status: status }, 2000);
    },
    stock: function (token) {
      return jsonp("stock", { token: token }, 12000);
    },
    adjustStock: function (token, id, value, mode, reason) {
      return post({ type: "stock", token: token, id: id, delta: value, mode: mode || "delta", reason: reason || "" }, 2000);
    },
    delOrder: function (token, no) {
      return post({ type: "del_order", token: token, no: no }, 2000);
    },
    moves: function (token, id, from) {
      return jsonp("moves", { token: token, id: id, from: from || "" }, 12000);
    },
    invoices: function (token) {
      return jsonp("invoices", { token: token }, 12000);
    },
    saveInvoice: function (token, inv) {
      return post({ type: "invoice", token: token, supplier: inv.supplier || "", date: inv.date || "", note: inv.note || "", items: JSON.stringify(inv.items || []) }, 3000);
    },
    couriers: function (token) {
      return jsonp("couriers", { token: token }, 12000);
    },
    saveCourier: function (token, c) {
      return post({ type: "courier", token: token, id: c.id || "", name: c.name || "", phone: c.phone || "", pin: c.pin || "", active: c.active === false ? "" : "1" }, 2000);
    },
    settings: function () { return jsonp("settings", {}, 8000); },
    uploadReceipt: function (id, dataUrl) { return post({ type: "receipt", id: id || "", data: dataUrl }, 4000); },
    saveSettings: function (token, w) {
      return post({
        type: "settings", token: token, wallet_enabled: w.enabled ? "1" : "0",
        wallet_vodafone: w.vodafone || "", wallet_orange: w.orange || "",
        wallet_instapay: w.instapay || "", wallet_name: w.name || ""
      }, 2500);
    },
    pushSend: function (token, o) {
      return post({ type: "push", token: token, title: (o && o.title) || "", body: (o && o.body) || "", url: (o && o.url) || "", image: (o && o.image) || "" }, 3000);
    },
    my: function (list) { return jsonp("my", { list: list || "" }, 15000); },
    img: function (id) { return jsonp("img", { id: id || "" }, 15000); },
    saveConfig: function (token, o) { return post(Object.assign({ type: "settings", token: token }, o || {}), 2500); },
    bannerImg: function (token, id, dataUrl) { return post({ type: "bannerimg", token: token, id: id || "", data: dataUrl }, 5000); },
    transfer: function (token, no, ok) { return post({ type: "transfer", token: token, no: no, ok: ok ? "1" : "0" }, 2000); },
    receipt: function (token, id) { return jsonp("receipt", { token: token, id: id || "" }, 20000); },
    track: function (no, p4) {
      return jsonp("order", { no: no, p4: p4 || "" }, 10000);
    },
    myOrders: function (pin) {
      return jsonp("my_orders", { pin: pin }, 12000);
    },
    assign: function (token, no, courier) {
      return post({ type: "assign", token: token, no: no, courier: courier || "" }, 2000);
    },
    audit: function (token) { return jsonp("audit", { token: token }, 12000); },
    backups: function (token) { return jsonp("backups", { token: token }, 12000); },
    backup: function (token) { return post({ type: "backup", token: token }, 3000); },
    mergePoints: function (token, from, to) { return post({ type: "merge", token: token, from: from, to: to }, 2500); },
    courierStatus: function (pin, no, status, courier, collected) {
      var d = { type: "status", pin: pin, no: no, status: status };
      if (courier) d.courier = courier;
      if (collected != null) d.collected = collected;
      return post(d, 2000);
    }
  };
})();

/* نص الأوردر + لينك واتساب — مشترك بين المتجر ولوحة الإدارة */
window.MounaOrder = (function () {
  var cfg = window.MOUNA_CONFIG || {};
  var b = cfg.brand || {};
  var ar = function (n) { return String(n).replace(/[0-9]/g, function (d) { return "٠١٢٣٤٥٦٧٨٩"[+d]; }); };
  var money = function (n) { return ar(Math.round(Number(n) || 0)) + " ج.م"; };

  function text(o) {
    var lines = [];
    lines.push("طلب جديد من " + (b.name || "الجمعية هوم"));
    lines.push("رقم الطلب: " + o.no);
    if (o.name) lines.push("الاسم: " + o.name);
    if (o.phone) lines.push("الموبايل: " + o.phone);
    if (o.addr) lines.push("العنوان: " + o.addr + (o.area ? " — " + o.area : ""));
    if (o.slot) lines.push("وقت التسليم: " + o.slot);
    var items = o.items || [];
    if (items.length) {
      lines.push("الأصناف:");
      items.forEach(function (x) {
        lines.push("• " + (x.name || x.id) + " × " + ar(x.q) + " — " + money((x.price || 0) * x.q));
      });
    }
    if (o.subtotal != null) lines.push("المجموع الفرعي: " + money(o.subtotal));
    if (o.delivery != null) lines.push("التوصيل: " + (o.delivery ? money(o.delivery) : "مجاني"));
    if (o.total != null) lines.push("الإجمالي: " + money(o.total));
    lines.push("الدفع: " + (o.pay === "wallet" ? ("تحويل محفظة" + (o.ref ? " — مرجع " + o.ref : "")) : "عند الاستلام"));
    if (o.note) lines.push("ملاحظات: " + o.note);
    return lines.join("\n");
  }

  function waLink(o) {
    var num = String(b.whatsapp || "").replace(/[^0-9]/g, "");
    return "https://wa.me/" + num + "?text=" + encodeURIComponent(text(o));
  }

  return { text: text, waLink: waLink, money: money };
})();
