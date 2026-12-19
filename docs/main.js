/* Her Playground · main.js */

/* ─────────────────────────────────────────────────────────────
   报名表设置（只需要改这里）

   方式 A  页面自带的表单（两种服务选一种）
     Web3Forms   把 web3formsKey 填成它发给你的 access key。
     Formspree   把 formEndpoint 填成它给你的表单提交地址。
     其他接收表单 POST 并返回 JSON 的服务也用 formEndpoint，
     需要附带固定字段时写进 extraFields。

   方式 B  外部表单
     把 externalFormUrl 填成 Tally 或 Google Forms 的链接，
     页面会改成一个「打开报名表」按钮。

   全部留空时，页面处于预览状态，点提交不会发送任何数据。
   ───────────────────────────────────────────────────────────── */
const CONFIG = {
  web3formsKey: "4a215007-9405-4101-9030-98fb5e4f0012",
  formEndpoint: "",
  extraFields: {},
  externalFormUrl: "",
};

const WEB3FORMS_URL = "https://api.web3forms.com/submit";

(function () {
  "use strict";

  const root = document.documentElement;
  const TITLES = {
    zh: "Her Playground · 从阿布扎比和迪拜出发的全球女性社群",
    en: "Her Playground · A global women's community starting in Abu Dhabi and Dubai",
  };

  /* ── 语言切换 ── */
  function currentLang() {
    return root.classList.contains("lang-en") ? "en" : "zh";
  }

  function applyLang(lang, persist) {
    root.classList.remove("lang-zh", "lang-en");
    root.classList.add("lang-" + lang);
    root.lang = lang === "zh" ? "zh-Hans" : "en";
    document.title = TITLES[lang];

    document.querySelectorAll("[data-set-lang]").forEach(function (btn) {
      btn.setAttribute("aria-pressed", String(btn.dataset.setLang === lang));
    });
    document.querySelectorAll("[data-ph-zh]").forEach(function (el) {
      el.placeholder = el.dataset["ph" + (lang === "zh" ? "Zh" : "En")] || "";
    });
    document.querySelectorAll("option[data-zh]").forEach(function (opt) {
      opt.textContent = opt.dataset[lang];
    });

    if (persist) {
      try { localStorage.setItem("hp-lang", lang); } catch (e) { /* 隐私模式下忽略 */ }
    }
  }

  document.querySelectorAll("[data-set-lang]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      applyLang(btn.dataset.setLang, true);
    });
  });
  applyLang(currentLang(), false);

  /* ── 页眉滚动状态 ── */
  const header = document.getElementById("header");
  function onScroll() {
    header.classList.toggle("scrolled", window.scrollY > 8);
  }
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  /* ── 滚动出现 ── */
  const reveals = document.querySelectorAll(".reveal");
  if ("IntersectionObserver" in window) {
    const io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add("in");
          io.unobserve(entry.target);
        }
      });
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.08 });

    reveals.forEach(function (el) {
      // 同一排的卡片依次出现
      const siblings = el.parentElement ? Array.prototype.filter.call(el.parentElement.children, function (c) {
        return c.classList.contains("reveal");
      }) : [];
      const idx = siblings.indexOf(el);
      if (siblings.length > 1 && idx > 0) el.style.setProperty("--rd", Math.min(idx, 5) * 70 + "ms");
      io.observe(el);
    });
  } else {
    reveals.forEach(function (el) { el.classList.add("in"); });
  }

  /* ── 年份 ── */
  const year = document.getElementById("year");
  if (year) year.textContent = String(new Date().getFullYear());

  /* ── 报名表 ── */
  const form = document.getElementById("join-form");
  const success = document.getElementById("form-success");
  const external = document.getElementById("form-external");
  const submitBtn = document.getElementById("submit-btn");
  if (!form) return;

  if (CONFIG.externalFormUrl) {
    form.hidden = true;
    external.hidden = false;
    document.getElementById("external-link").href = CONFIG.externalFormUrl;
    return;
  }

  // 只有接通 Web3Forms 时才显示「经 Web3Forms 发送」这句说明
  const via = document.getElementById("form-via");
  if (via && CONFIG.web3formsKey) via.hidden = false;

  function showStatus(state) {
    form.querySelectorAll(".form-status").forEach(function (el) {
      el.hidden = el.dataset.state !== state;
    });
  }

  function setBusy(busy) {
    submitBtn.disabled = busy;
    submitBtn.classList.toggle("busy", busy);
  }

  // 两种服务的提交格式不同：Web3Forms 收 JSON，Formspree 这类收表单数据
  function buildRequest(data) {
    const subject = "Her Playground 新申请 · " + (data.get("name") || "");
    if (CONFIG.web3formsKey) {
      const payload = Object.fromEntries(data);
      payload.access_key = CONFIG.web3formsKey;
      payload.subject = subject;
      return {
        url: WEB3FORMS_URL,
        init: {
          method: "POST",
          headers: { "Content-Type": "application/json", Accept: "application/json" },
          body: JSON.stringify(payload),
        },
      };
    }
    data.append("_subject", subject);
    return {
      url: CONFIG.formEndpoint,
      init: { method: "POST", headers: { Accept: "application/json" }, body: data },
    };
  }

  form.addEventListener("input", function () { showStatus(null); });

  form.addEventListener("submit", async function (event) {
    event.preventDefault();
    showStatus(null);

    const data = new FormData(form);
    if (data.get("website")) return; // 机器人会填这个隐藏字段
    data.delete("website");
    data.append("page_language", currentLang());
    Object.keys(CONFIG.extraFields).forEach(function (key) {
      data.append(key, CONFIG.extraFields[key]);
    });

    if (!CONFIG.web3formsKey && !CONFIG.formEndpoint) {
      console.warn("[Her Playground] 报名表还没有接通，表单处于预览状态，没有发送数据。");
      showStatus("preview");
      return;
    }

    setBusy(true);
    try {
      const req = buildRequest(data);
      const res = await fetch(req.url, req.init);
      let reply = null;
      try { reply = await res.json(); } catch (e) { /* 有的服务成功时不返回 JSON */ }
      if (!res.ok || (reply && reply.success === false)) {
        throw new Error("HTTP " + res.status + (reply && reply.message ? " · " + reply.message : ""));
      }
      form.hidden = true;
      success.hidden = false;
      success.focus();
    } catch (err) {
      console.error("[Her Playground] 提交失败", err);
      showStatus("error");
    } finally {
      setBusy(false);
    }
  });
})();
