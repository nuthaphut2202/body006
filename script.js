/* ==========================================================
   Body Scent — script.js (ใช้ร่วมกันทุกหน้า)
   - product.html : #filter-bar, #product-list
   - order.html   : #orderForm, #customerName, #contact, #items, #total, #note
   - admin.html   : #ordersTable tbody
   แต่ละส่วนจะทำงานเมื่อพบ element ของหน้านั้นๆ เท่านั้น
   ========================================================== */

(function () {
  "use strict";

  /* ---------- Config ---------- */
  var PRODUCTS_URL = "products.json";

  var APPS_SCRIPT_URL =
    "https://script.google.com/macros/s/AKfycbwxFJFy-55uW4Gz1rAs81EMWjQx3gk7JL50aKiMmz8Cb0PBtVotAte_na_BsvAFzcKE/exec";

  var ORDERS_CSV_URL =
    "https://docs.google.com/spreadsheets/d/e/2PACX-1vSb0tU-UBVuNTPG8gPanSAWiuKGqMJ8wBbTQtr7TpGWE5fP6CymhQ1kvnE4JaTq517Cb3rFJy2JvkYA/pub?gid=0&single=true&output=csv";

  // true = แถวแรกของชีตเป็นหัวตาราง (Timestamp, customerName, ...) จะถูกข้ามไป
  var CSV_HAS_HEADER = true;

  var MOODS = [
    { key: "all", label: "ทั้งหมด" },
    { key: "fresh", label: "Fresh" },
    { key: "sweet", label: "Sweet" },
    { key: "confident", label: "Confident" },
    { key: "romance", label: "Romance" }
  ];

  var TYPE_LABELS = { spray: "น้ำหอมฉีดตัว", rollon: "โรลออน" };

  /* ---------- Helpers ---------- */
  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = text;
    return node;
  }

  function formatPrice(value) {
    var n = Number(String(value).replace(/,/g, ""));
    return isNaN(n) ? String(value) : n.toLocaleString("th-TH");
  }

  function isValidMood(mood) {
    return MOODS.some(function (m) {
      return m.key === mood;
    });
  }

  /* ==========================================================
     1) product.html — แสดงสินค้า + ปุ่มกรอง mood
     ========================================================== */
  function initProducts() {
    var filterBar = document.getElementById("filter-bar");
    var list = document.getElementById("product-list");
    if (!filterBar || !list) return;

    var products = [];
    var currentMood = "all";

    function itemLabel(p) {
      return p.size ? p.name + " " + p.size : p.name;
    }

    function orderLink(p) {
      var params = new URLSearchParams();
      params.set("item", itemLabel(p));
      params.set("price", p.price);
      return "order.html?" + params.toString();
    }

    function buildCard(p) {
      var card = el("article", "product-card");
      card.setAttribute("data-mood", p.mood);

      var media = el("div", "product-card__media");
      var img = document.createElement("img");
      img.src = p.image;
      img.alt = p.name;
      img.loading = "lazy";
      media.appendChild(img);

      var body = el("div", "product-card__body");

      var mood = el("div", "product-card__mood");
      mood.appendChild(el("span", "mood-dot"));
      mood.appendChild(
        el("span", null, p.mood.charAt(0).toUpperCase() + p.mood.slice(1))
      );

      var name = el("h3", "product-card__name", p.name);

      var metaText = TYPE_LABELS[p.type] || p.type;
      if (p.size) metaText += " · " + p.size;
      var meta = el("p", "product-card__meta", metaText);

      var footer = el("div", "product-card__footer");
      var price = el("span", "price", formatPrice(p.price));
      price.appendChild(el("small", null, "บาท"));
      var btn = el("a", "btn btn--gold btn--small", "สั่งซื้อ");
      btn.href = orderLink(p);
      footer.appendChild(price);
      footer.appendChild(btn);

      body.appendChild(mood);
      body.appendChild(name);
      body.appendChild(meta);
      body.appendChild(footer);

      card.appendChild(media);
      card.appendChild(body);
      return card;
    }

    function render() {
      list.innerHTML = "";
      var visible = products.filter(function (p) {
        return currentMood === "all" || p.mood === currentMood;
      });

      if (!visible.length) {
        list.appendChild(el("p", "muted", "ยังไม่มีสินค้าในหมวดนี้"));
        return;
      }
      visible.forEach(function (p) {
        list.appendChild(buildCard(p));
      });
    }

    function setActiveButton() {
      filterBar.querySelectorAll(".filter__btn").forEach(function (b) {
        var active = b.getAttribute("data-mood") === currentMood;
        b.classList.toggle("is-active", active);
        b.setAttribute("aria-pressed", active ? "true" : "false");
      });
    }

    function setMood(mood, updateUrl) {
      currentMood = isValidMood(mood) ? mood : "all";
      setActiveButton();
      render();
      if (updateUrl && window.history && history.replaceState) {
        var url = new URL(window.location.href);
        if (currentMood === "all") url.searchParams.delete("mood");
        else url.searchParams.set("mood", currentMood);
        history.replaceState(null, "", url.toString());
      }
    }

    // สร้างปุ่มกรอง
    filterBar.classList.add("filter");
    MOODS.forEach(function (m) {
      var b = el("button", "filter__btn", m.label);
      b.type = "button";
      b.setAttribute("data-mood", m.key);
      b.addEventListener("click", function () {
        setMood(m.key, true);
      });
      filterBar.appendChild(b);
    });

    // โหลดสินค้า
    list.appendChild(el("p", "muted", "กำลังโหลดสินค้า..."));
    fetch(PRODUCTS_URL)
      .then(function (res) {
        if (!res.ok) throw new Error("HTTP " + res.status);
        return res.json();
      })
      .then(function (data) {
        products = data;
        var qMood = new URLSearchParams(window.location.search).get("mood");
        setMood(qMood ? qMood.toLowerCase() : "all", false);
      })
      .catch(function (err) {
        console.error(err);
        list.innerHTML = "";
        list.appendChild(
          el("p", "muted", "โหลดสินค้าไม่สำเร็จ กรุณารีเฟรชหน้านี้อีกครั้ง")
        );
      });
  }

  /* ==========================================================
     2) order.html — เติมฟอร์มจาก URL + ส่งออเดอร์
     ========================================================== */
  function initOrder() {
    var form = document.getElementById("orderForm");
    if (!form) return;

    // เติมชื่อสินค้า (#items) และราคา (#total) จาก URL parameter
    var params = new URLSearchParams(window.location.search);
    var item = params.get("item");
    var price = params.get("price");

    var itemsInput = document.getElementById("items");
    var totalInput = document.getElementById("total");
    if (itemsInput && item !== null) itemsInput.value = item;
    if (totalInput && price !== null) totalInput.value = price;

    // ส่งฟอร์ม
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      if (form.reportValidity && !form.reportValidity()) return;

      function val(id) {
        var node = document.getElementById(id);
        return node ? node.value.trim() : "";
      }

      var payload = {
        customerName: val("customerName"),
        contact: val("contact"),
        items: val("items"),
        total: val("total"),
        note: val("note")
      };

      var submitBtn = form.querySelector('[type="submit"]');
      if (submitBtn) submitBtn.disabled = true;

      fetch(APPS_SCRIPT_URL, {
        method: "POST",
        body: JSON.stringify(payload)
      })
        .then(() => {
          window.location.href = "thankyou.html";
        })
        .catch((error) => {
          console.error(error);
          if (submitBtn) submitBtn.disabled = false;
          alert("เกิดข้อผิดพลาด กรุณาลองใหม่อีกครั้ง");
        });
    });
  }

  /* ==========================================================
     3) admin.html — ตารางออเดอร์จาก Google Sheet (CSV)
     ========================================================== */

  // Parser CSV เอง: รองรับ "..." , "" (เครื่องหมายคำพูดซ้อน), ขึ้นบรรทัดใหม่ในช่อง, CRLF
  function parseCSV(text) {
    var rows = [];
    var row = [];
    var field = "";
    var inQuotes = false;

    if (text.charCodeAt(0) === 0xfeff) text = text.slice(1); // ตัด BOM

    for (var i = 0; i < text.length; i++) {
      var c = text[i];

      if (inQuotes) {
        if (c === '"') {
          if (text[i + 1] === '"') {
            field += '"';
            i++;
          } else {
            inQuotes = false;
          }
        } else {
          field += c;
        }
      } else if (c === '"') {
        inQuotes = true;
      } else if (c === ",") {
        row.push(field);
        field = "";
      } else if (c === "\n" || c === "\r") {
        if (c === "\r" && text[i + 1] === "\n") i++;
        row.push(field);
        rows.push(row);
        row = [];
        field = "";
      } else {
        field += c;
      }
    }

    // แถวสุดท้าย (กรณีไฟล์ไม่ลงท้ายด้วย newline)
    if (field !== "" || row.length) {
      row.push(field);
      rows.push(row);
    }

    // ตัดแถวว่างทิ้ง
    return rows.filter(function (r) {
      return r.some(function (cell) {
        return cell.trim() !== "";
      });
    });
  }

  function initAdmin() {
    var tbody = document.querySelector("#ordersTable tbody");
    if (!tbody) return;

    var COLS = 6; // วันเวลา, ชื่อ, เบอร์/Line, รายการ, ยอดรวม, หมายเหตุ

    function message(text) {
      tbody.innerHTML = "";
      var tr = document.createElement("tr");
      var td = el("td", "muted", text);
      td.colSpan = COLS;
      tr.appendChild(td);
      tbody.appendChild(tr);
    }

    message("กำลังโหลดข้อมูล...");

    // เติม timestamp กัน cache ของเบราว์เซอร์
    var url =
      ORDERS_CSV_URL +
      (ORDERS_CSV_URL.indexOf("?") === -1 ? "?" : "&") +
      "_=" +
      Date.now();

    fetch(url)
      .then(function (res) {
        if (!res.ok) throw new Error("HTTP " + res.status);
        return res.text();
      })
      .then(function (text) {
        var rows = parseCSV(text);
        if (CSV_HAS_HEADER) rows = rows.slice(1);

        // ชีตเพิ่มรายการใหม่ต่อท้ายเสมอ → กลับลำดับให้ล่าสุดขึ้นก่อน
        rows.reverse();

        if (!rows.length) {
          message("ยังไม่มีรายการสั่งซื้อ");
          return;
        }

        tbody.innerHTML = "";
        rows.forEach(function (r) {
          var tr = document.createElement("tr");
          for (var i = 0; i < COLS; i++) {
            var value = r[i] !== undefined ? r[i] : "";
            if (i === 4 && value !== "") value = formatPrice(value) + " บาท";
            tr.appendChild(el("td", null, value)); // textContent กัน HTML แปลกปลอม
          }
          tbody.appendChild(tr);
        });
      })
      .catch(function (err) {
        console.error(err);
        message("โหลดข้อมูลไม่สำเร็จ กรุณารีเฟรชหน้านี้อีกครั้ง");
      });
  }

  /* ---------- Init ---------- */
  function init() {
    initProducts();
    initOrder();
    initAdmin();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
