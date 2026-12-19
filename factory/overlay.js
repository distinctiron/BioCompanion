// The factory's overlay script, carried by every app the factory builds and served by it in
// check and preview modes only (see src/lang/overlay.ts for the messages). It does nothing
// unless the page is shown in a frame, and says nothing until the factory says hello: then it
// reports where the app is, and lets the person point at an element or draw a box round an
// area. It never reads cookies, storage or what is typed into forms.
(function () {
  "use strict";
  try {
    if (window.top === window || window.__factoryOverlay) return;
    window.__factoryOverlay = true;
  } catch (e) {
    return;
  }

  var origin = null;
  var lastLocation = "";
  var pointing = false;
  var box = null;
  var label = null;
  var area = null;
  var style = null;
  var down = null;
  var hovered = null;
  // the mouseup and click that follow the pointerup which ended pointing are the person's, not the app's
  var quietUntil = 0;
  var LIMIT = { name: 200, text: 300, html: 800, near: 200 };
  var ACCENT = "#ff3d7f";

  function send(m) {
    if (!origin) return;
    try {
      m.src = "factory-overlay";
      m.v = 1;
      window.parent.postMessage(m, origin);
    } catch (e) {}
  }

  function here() {
    return location.pathname + location.search + location.hash;
  }

  function clean(s, max) {
    s = String(s == null ? "" : s).replace(/\s+/g, " ").trim();
    return s.length > max ? s.slice(0, max - 1) + "\u2026" : s;
  }

  function reportLocation() {
    if (!origin) return;
    var p = here();
    var key = p + "\n" + document.title;
    if (key === lastLocation) return;
    lastLocation = key;
    send({ type: "location", path: p, title: clean(document.title, 400) });
  }

  // ---------- navigation ----------
  try {
    ["pushState", "replaceState"].forEach(function (k) {
      var orig = history[k];
      history[k] = function () {
        var r = orig.apply(this, arguments);
        try {
          setTimeout(reportLocation, 0);
        } catch (e) {}
        return r;
      };
    });
  } catch (e) {}
  window.addEventListener("popstate", function () { setTimeout(reportLocation, 0); });
  window.addEventListener("hashchange", function () { setTimeout(reportLocation, 0); });
  window.addEventListener("load", function () { reportLocation(); });

  // ---------- describing an element ----------
  var IMPLIED = { button: "button", select: "combobox", textarea: "textbox", img: "img", nav: "navigation", main: "main", header: "banner", footer: "contentinfo", form: "form", table: "table", li: "listitem", ul: "list", ol: "list", dialog: "dialog" };

  function roleOf(el) {
    var r = el.getAttribute("role");
    if (r) return clean(r.split(" ")[0], 40);
    var t = el.tagName.toLowerCase();
    if (t === "a") return el.hasAttribute("href") ? "link" : undefined;
    if (/^h[1-6]$/.test(t)) return "heading";
    if (t === "input") {
      var type = (el.getAttribute("type") || "text").toLowerCase();
      if (type === "checkbox" || type === "radio") return type;
      if (["button", "submit", "reset", "image"].indexOf(type) >= 0) return "button";
      if (type === "hidden") return undefined;
      return "textbox";
    }
    return IMPLIED[t];
  }

  function textOf(el) {
    try {
      return el.innerText || el.textContent || "";
    } catch (e) {
      return "";
    }
  }

  function nameOf(el) {
    var n = el.getAttribute("aria-label");
    if (n) return n;
    var by = el.getAttribute("aria-labelledby");
    if (by) {
      var parts = by.split(/\s+/).map(function (id) {
        var x = document.getElementById(id);
        return x ? textOf(x) : "";
      });
      if (parts.join("").trim()) return parts.join(" ");
    }
    if (el.id) {
      try {
        var l = document.querySelector('label[for="' + CSS.escape(el.id) + '"]');
        if (l) return textOf(l);
      } catch (e) {}
    }
    var wrap = el.closest && el.closest("label");
    if (wrap && wrap !== el && /^(input|select|textarea)$/i.test(el.tagName)) return textOf(wrap);
    var a = el.getAttribute("alt") || el.getAttribute("title") || el.getAttribute("placeholder");
    if (a) return a;
    if (el.tagName === "INPUT" && /^(button|submit|reset)$/i.test(el.getAttribute("type") || "")) return el.getAttribute("value") || "";
    if (/^(input|select|textarea)$/i.test(el.tagName)) return "";
    return textOf(el);
  }

  function unique(sel) {
    try {
      return document.querySelectorAll(sel).length === 1;
    } catch (e) {
      return false;
    }
  }

  function selectorOf(el) {
    if (el.id && unique("#" + CSS.escape(el.id))) return "#" + CSS.escape(el.id);
    var tid = el.getAttribute("data-testid");
    if (tid) {
      var s = '[data-testid="' + tid.replace(/["\\]/g, "\\$&") + '"]';
      if (unique(s)) return s;
    }
    var path = [];
    var cur = el;
    while (cur && cur.nodeType === 1 && cur !== document.documentElement) {
      if (cur !== el && cur.id && unique("#" + CSS.escape(cur.id))) {
        path.unshift("#" + CSS.escape(cur.id));
        break;
      }
      if (cur === document.body) {
        path.unshift("body");
        break;
      }
      var tag = cur.tagName.toLowerCase();
      var i = 1;
      var sib = cur.previousElementSibling;
      while (sib) {
        if (sib.tagName === cur.tagName) i++;
        sib = sib.previousElementSibling;
      }
      path.unshift(tag + ":nth-of-type(" + i + ")");
      cur = cur.parentElement;
    }
    var sel = path.join(" > ");
    return unique(sel) ? sel : sel || el.tagName.toLowerCase();
  }

  function htmlOf(el) {
    try {
      var c = el.cloneNode(true);
      var all = [c].concat(Array.prototype.slice.call(c.querySelectorAll ? c.querySelectorAll("*") : []));
      all.forEach(function (x) {
        if (!x.removeAttribute) return;
        if (/^(input|textarea|select|option)$/i.test(x.tagName)) {
          var type = (x.getAttribute("type") || "").toLowerCase();
          if (!/^(button|submit|reset)$/.test(type)) x.removeAttribute("value");
          x.removeAttribute("checked");
          x.removeAttribute("selected");
        }
        if (/^textarea$/i.test(x.tagName)) x.textContent = "";
      });
      return clean(c.outerHTML, LIMIT.html);
    } catch (e) {
      return undefined;
    }
  }

  var HEADINGS = "h1,h2,h3";
  function nearOf(el) {
    try {
      var hs = document.querySelectorAll(HEADINGS);
      var best = null;
      for (var i = 0; i < hs.length; i++) {
        var h = hs[i];
        if (h === el || h.contains(el)) continue;
        var pos = h.compareDocumentPosition(el);
        if (pos & Node.DOCUMENT_POSITION_FOLLOWING) best = h;
      }
      if (best) return clean(textOf(best), LIMIT.near) || undefined;
      var lm = el.closest && el.closest("[aria-label],nav,main,header,footer,aside,section");
      if (lm && lm !== el) return clean(lm.getAttribute("aria-label") || lm.tagName.toLowerCase(), LIMIT.near);
    } catch (e) {}
    return undefined;
  }

  function describe(el) {
    var r = el.getBoundingClientRect();
    var d = {
      selector: selectorOf(el),
      tag: el.tagName.toLowerCase(),
      rect: { x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height) },
    };
    var role = roleOf(el);
    if (role) d.role = role;
    var name = clean(nameOf(el), LIMIT.name);
    if (name) d.name = name;
    if (!/^(input|select|textarea)$/i.test(el.tagName)) {
      var text = clean(textOf(el), LIMIT.text);
      if (text) d.text = text;
    }
    var html = htmlOf(el);
    if (html) d.html = html;
    var near = nearOf(el);
    if (near) d.near = near;
    var tid = el.getAttribute("data-testid");
    if (tid) d.testid = clean(tid, 200);
    return d;
  }

  function viewport() {
    return { width: window.innerWidth, height: window.innerHeight, scrollY: Math.round(window.scrollY) };
  }

  function mine(el) {
    return el === box || el === label || el === area || (box && box.contains(el)) || (area && area.contains(el));
  }

  // ---------- pointing ----------
  function make(tag, css) {
    var el = document.createElement(tag);
    el.setAttribute("data-factory-overlay", "");
    el.style.cssText = css;
    return el;
  }

  function startPointing() {
    if (pointing) return;
    pointing = true;
    box = make("div", "position:fixed;pointer-events:none;z-index:2147483647;outline:2px solid " + ACCENT + ";outline-offset:1px;background:rgba(255,61,127,.08);border-radius:2px;display:none;left:0;top:0;width:0;height:0");
    label = make("div", "position:absolute;left:0;top:-22px;font:12px/18px system-ui,sans-serif;background:" + ACCENT + ";color:#fff;padding:0 6px;border-radius:3px;white-space:nowrap;max-width:320px;overflow:hidden;text-overflow:ellipsis");
    box.appendChild(label);
    style = make("style", "");
    style.textContent = "html,body,body *{cursor:crosshair!important;user-select:none!important}";
    (document.body || document.documentElement).appendChild(box);
    (document.head || document.documentElement).appendChild(style);
    // so that Escape reaches the frame
    try {
      window.focus();
    } catch (e) {}
  }

  function stopPointing() {
    pointing = false;
    down = null;
    hovered = null;
    [box, area, style].forEach(function (x) {
      try {
        if (x && x.parentNode) x.parentNode.removeChild(x);
      } catch (e) {}
    });
    box = label = area = style = null;
  }

  function under(x, y) {
    var el = document.elementFromPoint(x, y);
    while (el && mine(el)) el = el.parentElement;
    if (!el || el === document.documentElement) return null;
    return el;
  }

  function outline(el) {
    if (!box) return;
    if (!el) {
      box.style.display = "none";
      return;
    }
    var r = el.getBoundingClientRect();
    box.style.display = "block";
    box.style.left = r.left + "px";
    box.style.top = r.top + "px";
    box.style.width = r.width + "px";
    box.style.height = r.height + "px";
    label.style.top = r.top < 24 ? "100%" : "-22px";
    var n = clean(nameOf(el), 40);
    label.textContent = el.tagName.toLowerCase() + (n ? " \u00b7 " + n : "");
  }

  var INTERACTIVE = "a[href],button,input,select,textarea,[role=button],[role=link],[tabindex]";
  function rank(el) {
    if (el.matches(INTERACTIVE)) return 0;
    if (el.matches("h1,h2,h3,h4,h5,h6")) return 1;
    if (el.matches("img,svg,video,canvas,picture")) return 2;
    return 3;
  }

  function inside(rect) {
    var all = document.body ? document.body.querySelectorAll("*") : [];
    var hits = [];
    for (var i = 0; i < all.length; i++) {
      var el = all[i];
      if (mine(el) || el.closest("[data-factory-overlay]")) continue;
      if (/^(script|style|noscript|template|br)$/i.test(el.tagName)) continue;
      var r = el.getBoundingClientRect();
      if (r.width < 1 || r.height < 1) continue;
      if (r.right < rect.x || r.left > rect.x + rect.w || r.bottom < rect.y || r.top > rect.y + rect.h) continue;
      // a block that holds the whole area is the page around it, not what was meant
      if (r.left <= rect.x && r.top <= rect.y && r.right >= rect.x + rect.w && r.bottom >= rect.y + rect.h && rank(el) === 3) continue;
      hits.push({ el: el, rank: rank(el), size: r.width * r.height });
    }
    hits.sort(function (a, b) {
      return a.rank - b.rank || a.size - b.size;
    });
    var out = [];
    for (var j = 0; j < hits.length && out.length < 8; j++) {
      var h = hits[j].el;
      if (out.some(function (o) { return o === h || o.contains(h) || h.contains(o); }) && hits[j].rank === 3) continue;
      if (out.indexOf(h) >= 0) continue;
      out.push(h);
    }
    return out;
  }

  function swallow(e) {
    if (!pointing && !(Date.now() < quietUntil && /^(mouseup|click|dblclick|touchend|contextmenu|auxclick)$/.test(e.type))) return false;
    if (e.target && e.target.closest && e.target.closest("[data-factory-overlay]") && e.type !== "pointerdown" && e.type !== "pointerup") return false;
    e.preventDefault();
    e.stopPropagation();
    e.stopImmediatePropagation();
    return true;
  }

  function onPointerDown(e) {
    if (!swallow(e)) return;
    down = { x: e.clientX, y: e.clientY };
  }

  function onPointerMove(e) {
    if (!pointing) return;
    if (down && (Math.abs(e.clientX - down.x) >= 6 || Math.abs(e.clientY - down.y) >= 6)) {
      if (!area) {
        area = make("div", "position:fixed;pointer-events:none;z-index:2147483647;border:2px dashed " + ACCENT + ";background:rgba(255,61,127,.08)");
        (document.body || document.documentElement).appendChild(area);
        if (box) box.style.display = "none";
      }
      var x = Math.min(down.x, e.clientX), y = Math.min(down.y, e.clientY);
      area.style.left = x + "px";
      area.style.top = y + "px";
      area.style.width = Math.abs(e.clientX - down.x) + "px";
      area.style.height = Math.abs(e.clientY - down.y) + "px";
      return;
    }
    if (down) return;
    var el = under(e.clientX, e.clientY);
    if (el !== hovered) {
      hovered = el;
      outline(el);
    }
  }

  function onPointerUp(e) {
    if (!swallow(e)) return;
    var start = down;
    down = null;
    quietUntil = Date.now() + 500;
    if (!start) return;
    var dx = Math.abs(e.clientX - start.x), dy = Math.abs(e.clientY - start.y);
    var v = viewport();
    if (dx >= 6 || dy >= 6) {
      var rect = { x: Math.round(Math.min(start.x, e.clientX)), y: Math.round(Math.min(start.y, e.clientY)), w: Math.round(dx), h: Math.round(dy) };
      var els = inside(rect).map(describe);
      stopPointing();
      send({ type: "area", path: here(), rect: rect, elements: els, width: v.width, height: v.height, scrollY: v.scrollY });
      return;
    }
    var el = under(e.clientX, e.clientY);
    stopPointing();
    if (!el) return send({ type: "cancel" });
    send({ type: "picked", path: here(), element: describe(el), width: v.width, height: v.height, scrollY: v.scrollY });
  }

  function onKey(e) {
    if (!pointing) return;
    e.preventDefault();
    e.stopPropagation();
    e.stopImmediatePropagation();
    if (e.type === "keydown" && e.key === "Escape") {
      stopPointing();
      send({ type: "cancel" });
    }
  }

  function guard(f) {
    return function (e) {
      try {
        f(e);
      } catch (err) {}
    };
  }

  var opts = { capture: true, passive: false };
  window.addEventListener("pointerdown", guard(onPointerDown), opts);
  window.addEventListener("pointermove", guard(onPointerMove), opts);
  window.addEventListener("pointerup", guard(onPointerUp), opts);
  ["mousedown", "mouseup", "click", "dblclick", "auxclick", "contextmenu", "submit", "touchstart", "touchend"].forEach(function (t) {
    window.addEventListener(t, guard(swallow), opts);
  });
  window.addEventListener("keydown", guard(onKey), opts);
  window.addEventListener("keyup", guard(onKey), opts);
  window.addEventListener("scroll", guard(function () { if (pointing && hovered) outline(hovered); }), true);
  // How far down the page is, so the factory's pins on the page can follow it; at most every tenth of a second.
  var scrollTimer = 0;
  window.addEventListener("scroll", function () {
    if (!origin || scrollTimer) return;
    scrollTimer = setTimeout(function () {
      scrollTimer = 0;
      send({ type: "scroll", scrollY: Math.round(window.scrollY) });
    }, 100);
  }, { passive: true });

  // ---------- the factory's commands ----------
  window.addEventListener("message", function (e) {
    try {
      if (e.source !== window.parent) return;
      var m = e.data;
      if (!m || typeof m !== "object" || m.src !== "factory" || m.v !== 1) return;
      if (origin && e.origin !== origin) return;
      if (m.type === "hello") {
        if (!origin) origin = e.origin;
        var v = viewport();
        send({ type: "ready", path: here(), title: clean(document.title, 400), width: v.width, height: v.height });
        lastLocation = here() + "\n" + document.title;
        return;
      }
      if (!origin) return;
      if (m.type === "point") {
        if (m.on) startPointing();
        else stopPointing();
      } else if (m.type === "go") {
        if (typeof m.path === "string" && m.path.charAt(0) === "/" && m.path.charAt(1) !== "/" && !/[\s\\]/.test(m.path)) location.assign(m.path);
      } else if (m.type === "history") {
        if (m.dir === "back") history.back();
        else if (m.dir === "forward") history.forward();
      } else if (m.type === "reload") {
        location.reload();
      }
    } catch (err) {}
  });
})();
