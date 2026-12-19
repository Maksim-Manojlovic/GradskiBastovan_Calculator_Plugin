document.addEventListener("DOMContentLoaded", function () {
  var wrapper = document.querySelector(".bk-wrapper");
  if (!wrapper) return;

  // ── Katalog usluga (injektovan iz PHP-a) ──────────────────
  var BK_USLUGE = window.bkUsluge || [];
  var BK_MIN_CENA = 4000;

  // ── State ─────────────────────────────────────────────────
  var currentStep = 1;
  var totalSteps = 3;

  var stanje = {
    // Trenutna selekcija (u toku konfiguracije)
    primarna_slug: null,
    primarna_naziv: null,
    podusluga: null,
    kolicina: 50,
    // Korpa
    usluge_lista: [],
    // Korak 2
    opstina_transport: 0,
    opstina_naziv: "",
    ugovor_procenat: 0,
    ugovor_naziv: "Jednokratno",
    hitnost_procenat: 0,
    hitnost_naziv: "Standardno (3-5 dana)",
  };

  // ── Element refs ──────────────────────────────────────────
  var emailInput = document.getElementById("bk-email");
  var emailCheck = document.getElementById("bk-email-check");
  var telefonInput = document.getElementById("bk-telefon");
  var telefonCheck = document.getElementById("bk-telefon-check");
  var btnIzracunaj = document.getElementById("bk-btn-izracunaj");
  var next1 = document.getElementById("bk-next-1");
  var next1Cart = document.getElementById("bk-next-1-cart");
  var btnDodaj = document.getElementById("bk-btn-dodaj");
  var dodajWrap = document.getElementById("bk-dodaj-wrap");
  var posaljiLabel = btnIzracunaj.textContent.trim();

  // Bez animiranog skrola ako korisnik traži manje pokreta
  var reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  function scrollBehavior() {
    return reducedMotion.matches ? "instant" : "smooth";
  }

  // ── Progress bar ──────────────────────────────────────────
  function updateProgress(step) {
    var fill = document.getElementById("bk-progress-fill");
    var pct = ((step - 1) / (totalSteps - 1)) * 100;
    fill.style.width = pct + "%";

    document.querySelectorAll(".bk-progress-step").forEach(function (el) {
      var s = parseInt(el.getAttribute("data-step"));
      el.classList.toggle("active", s === step);
      el.classList.toggle("completed", s < step);
    });
  }

  // ── Step transition ───────────────────────────────────────
  function goToStep(next, direction) {
    var current = document.getElementById("bk-step-" + currentStep);
    var target = document.getElementById("bk-step-" + next);
    var outClass =
      direction === "forward" ? "bk-slide-out-left" : "bk-slide-out-right";
    var inClass =
      direction === "forward" ? "bk-slide-in-right" : "bk-slide-in-left";

    current.classList.add(outClass);

    var outDone = false;
    function afterOut() {
      if (outDone) return;
      outDone = true;
      current.style.display = "none";
      current.classList.remove(outClass);

      target.style.display = "block";
      target.classList.add(inClass);

      var inDone = false;
      function afterIn() {
        if (inDone) return;
        inDone = true;
        target.classList.remove(inClass);
      }
      target.addEventListener("animationend", afterIn, { once: true });
      setTimeout(afterIn, 350);

      currentStep = next;
      updateProgress(next);
      if (next === 2) buildStep2Summary();
      if (next === 3) buildReview();
      wrapper.scrollIntoView({ behavior: scrollBehavior(), block: "start" });
    }

    current.addEventListener("animationend", afterOut, { once: true });
    setTimeout(afterOut, 350);
  }

  // ── Korak 1: Primarne usluge ──────────────────────────────

  document
    .querySelectorAll('input[name="primarna_usluga"]')
    .forEach(function (r) {
      r.addEventListener("change", function () {
        stanje.primarna_slug = this.value;
        stanje.primarna_naziv = this.getAttribute("data-naziv");
        stanje.podusluga = null;
        stanje.kolicina = 50;

        document.querySelectorAll(".bk-primary-card").forEach(function (c) {
          c.classList.remove("selected");
        });
        this.closest(".bk-primary-card").classList.add("selected");
        document.getElementById("bk-primarne").classList.add("bk-has-selection");

        prikaziPodusluge(this.value);
        sakriKolicinu();
        updateDodajWrap();
        setTimeout(function () {
          var el = document.getElementById("bk-podusluge-wrap");
          if (el)
            window.scrollTo({
              top: el.getBoundingClientRect().top + window.pageYOffset - 150,
              behavior: scrollBehavior(),
            });
        }, 80);
      });
    });

  function prikaziPodusluge(primarySlug) {
    var usluga = BK_USLUGE.find(function (u) {
      return u.slug === primarySlug;
    });
    var wrap = document.getElementById("bk-podusluge-wrap");

    if (!usluga || !usluga.podusluge || usluga.podusluge.length === 0) {
      wrap.style.display = "none";
      return;
    }

    document.getElementById("bk-primarna-naziv").textContent = usluga.naziv;

    var lista = document.getElementById("bk-podusluge-lista");
    lista.innerHTML = "";

    usluga.podusluge.forEach(function (ps) {
      var card = document.createElement("label");
      card.className = "bk-podusluga-card";

      var inp = document.createElement("input");
      inp.type = "radio";
      inp.name = "podusluga";
      inp.value = ps.slug;
      card.appendChild(inp);

      var nameEl = document.createElement("div");
      nameEl.className = "bk-ps-name";
      nameEl.textContent = ps.naziv;
      card.appendChild(nameEl);

      var badgeWrap = document.createElement("div");
      badgeWrap.className = "bk-ps-cena-badge";
      badgeWrap.innerHTML = formatCenaBadge(ps);
      card.appendChild(badgeWrap);

      if (ps.napomena) {
        var nap = document.createElement("div");
        nap.className = "bk-ps-napomena";
        nap.textContent = ps.napomena;
        card.appendChild(nap);
      }

      inp.addEventListener("change", function () {
        document.querySelectorAll(".bk-podusluga-card").forEach(function (c) {
          c.classList.remove("selected");
        });
        card.classList.add("selected");
        stanje.podusluga = ps;
        stanje.kolicina = 50;
        prikaziKolicinu(ps);
        updateDodajWrap();
        setTimeout(function () {
          var target =
            ps.tip_cene === "po_dogovoru"
              ? document.getElementById("bk-dodaj-wrap")
              : document.getElementById("bk-kolicina-wrap");
          if (target)
            window.scrollTo({
              top:
                target.getBoundingClientRect().top + window.pageYOffset - 150,
              behavior: scrollBehavior(),
            });
        }, 80);
      });

      lista.appendChild(card);
    });

    wrap.style.display = "block";
    wrap.classList.remove("bk-expand-in");
    void wrap.offsetWidth;
    wrap.classList.add("bk-expand-in");
  }

  function formatCenaBadge(ps) {
    var tip = ps.tip_cene;
    var jed = ps.jedinica_label || "m²";
    var pillLabels = {
      po_m2: "po " + jed,
      raspon_m2: "raspon/" + jed,
      po_komadu: "po kom",
      raspon_kom: "raspon/kom",
      po_dogovoru: "po dogovoru",
    };
    var pill =
      '<span class="bk-ps-tip-pill ' +
      tip +
      '">' +
      (pillLabels[tip] || tip) +
      "</span>";

    var cena = "";
    if (tip === "po_dogovoru") {
      cena = '<span class="bk-ps-cena-text">Po dogovoru</span>';
    } else if (tip === "raspon_m2" || tip === "raspon_kom") {
      cena =
        '<span class="bk-ps-cena-text">' +
        fmtRsd(ps.cena_min) +
        " – " +
        fmtRsd(ps.cena_max) +
        " RSD/" +
        jed +
        "</span>";
    } else if (tip === "po_m2") {
      cena =
        '<span class="bk-ps-cena-text">' +
        fmtRsd(ps.cena_min) +
        " RSD/" +
        jed +
        "</span>";
    } else if (tip === "po_komadu") {
      cena =
        '<span class="bk-ps-cena-text">od ' +
        fmtRsd(ps.cena_min) +
        " RSD/kom</span>";
    }
    return cena + " " + pill;
  }

  // ── Unos količine ─────────────────────────────────────────

  function prikaziKolicinu(ps) {
    var wrap = document.getElementById("bk-kolicina-wrap");
    if (ps.tip_cene === "po_dogovoru") {
      wrap.style.display = "none";
      return;
    }
    var jed = ps.jedinica_label || "m²";
    var titleMap = {
      po_m2: "Unesite površinu (" + jed + ")",
      raspon_m2: "Unesite površinu (" + jed + ")",
      po_komadu: "Unesite broj komada",
      raspon_kom: "Unesite broj komada",
    };
    document.getElementById("bk-kolicina-title").textContent =
      titleMap[ps.tip_cene] || "Unesite količinu";
    document.getElementById("bk-kolicina-napomena").textContent =
      ps.napomena || "";
    var jedEl = document.getElementById("bk-kolicina-jed");
    if (jedEl) jedEl.textContent = jed;

    var inp = document.getElementById("bk-kolicina-input");
    inp.value =
      ps.tip_cene === "po_komadu" || ps.tip_cene === "raspon_kom" ? 1 : 50;
    stanje.kolicina = parseFloat(inp.value);

    wrap.style.display = "block";
    wrap.classList.remove("bk-expand-in");
    void wrap.offsetWidth;
    wrap.classList.add("bk-expand-in");
  }

  function sakriKolicinu() {
    document.getElementById("bk-kolicina-wrap").style.display = "none";
  }

  document
    .getElementById("bk-kolicina-input")
    .addEventListener("input", function () {
      stanje.kolicina = parseFloat(this.value) || 0;
      updateDodajWrap();
    });

  // ── Dodaj uslugu (korpa) ──────────────────────────────────

  function updateDodajWrap() {
    var ps = stanje.podusluga;
    if (!ps) {
      dodajWrap.style.display = "none";
      return;
    }
    var ok = ps.tip_cene === "po_dogovoru" || stanje.kolicina > 0;
    dodajWrap.style.display = ok ? "block" : "none";
    btnDodaj.disabled = !ok;
  }

  btnDodaj.addEventListener("click", function () {
    var ps = stanje.podusluga;
    if (!ps) return;
    if (ps.tip_cene !== "po_dogovoru" && stanje.kolicina <= 0) return;

    var label = stanje.primarna_naziv + " › " + ps.naziv;

    stanje.usluge_lista.push({
      primarna_slug: stanje.primarna_slug,
      primarna_naziv: stanje.primarna_naziv,
      podusluga: ps,
      kolicina: stanje.kolicina,
    });

    resetSelection();
    renderCart();
    updatePrimaryCardStates();
    updateNext1();
    showToast("&#10003; Dodato: " + escHtml(label));

    setTimeout(function () {
      var cartEl = document.getElementById("bk-cart");
      if (cartEl) {
        var top = cartEl.getBoundingClientRect().top + window.pageYOffset - 120;
        window.scrollTo({ top: top, behavior: scrollBehavior() });
      }
    }, 80);
  });

  function showToast(msg) {
    var toast = document.getElementById("bk-toast");
    if (!toast) {
      toast = document.createElement("div");
      toast.id = "bk-toast";
      document.body.appendChild(toast);
    }
    toast.innerHTML = msg;
    toast.className = "bk-toast bk-toast-in";
    clearTimeout(toast._timer);
    toast._timer = setTimeout(function () {
      toast.className = "bk-toast bk-toast-out";
    }, 2200);
  }

  function resetSelection() {
    document
      .querySelectorAll('input[name="primarna_usluga"]')
      .forEach(function (r) {
        r.checked = false;
      });
    document.querySelectorAll(".bk-primary-card").forEach(function (c) {
      c.classList.remove("selected");
    });
    document.getElementById("bk-primarne").classList.remove("bk-has-selection");
    document.getElementById("bk-podusluge-wrap").style.display = "none";
    document.getElementById("bk-kolicina-wrap").style.display = "none";
    dodajWrap.style.display = "none";
    stanje.primarna_slug = null;
    stanje.primarna_naziv = null;
    stanje.podusluga = null;
    stanje.kolicina = 50;
  }

  var _lastBadgeCount = 0;

  function updateCartBadge() {
    var badge = document.getElementById("bk-cart-badge");
    if (!badge) return;
    var count = stanje.usluge_lista.length;
    badge.textContent = count;
    if (count !== _lastBadgeCount) {
      badge.classList.remove("bk-badge-pop");
      void badge.offsetWidth;
      badge.classList.add("bk-badge-pop");
      _lastBadgeCount = count;
    }
  }

  function renderCart() {
    var cartEl = document.getElementById("bk-cart");
    if (!cartEl) return;

    if (stanje.usluge_lista.length === 0) {
      cartEl.style.display = "none";
      updateCartBadge();
      return;
    }

    cartEl.style.display = "block";
    updateCartBadge();
    var itemsEl = cartEl.querySelector(".bk-cart-items");
    itemsEl.innerHTML = stanje.usluge_lista
      .map(function (item, i) {
        var ps = item.podusluga;
        var kol =
          ps.tip_cene !== "po_dogovoru"
            ? item.kolicina + " " + (ps.jedinica_label || "m²")
            : "Po dogovoru";
        return (
          '<div class="bk-cart-item">' +
          '<div class="bk-cart-item-info">' +
          '<div class="bk-cart-item-naziv">' +
          escHtml(item.primarna_naziv + " › " + ps.naziv) +
          "</div>" +
          '<div class="bk-cart-item-kol">' +
          escHtml(kol) +
          "</div>" +
          "</div>" +
          '<button class="bk-cart-remove" data-index="' +
          i +
          '" aria-label="Uklonite uslugu">&#x2715;</button>' +
          "</div>"
        );
      })
      .join("");

    itemsEl.querySelectorAll(".bk-cart-remove").forEach(function (btn) {
      btn.addEventListener("click", function () {
        stanje.usluge_lista.splice(
          parseInt(this.getAttribute("data-index")),
          1,
        );
        renderCart();
        updatePrimaryCardStates();
        updateNext1();
      });
    });
  }

  // ── Primary card "already added" state ───────────────────

  function updatePrimaryCardStates() {
    var addedSlugs = stanje.usluge_lista.map(function (item) {
      return item.primarna_slug;
    });
    document.querySelectorAll(".bk-primary-card").forEach(function (card) {
      var inp = card.querySelector('input[name="primarna_usluga"]');
      if (!inp) return;
      card.classList.toggle("bk-card-added", addedSlugs.indexOf(inp.value) !== -1);
    });
  }

  // ── Validacija + Next ─────────────────────────────────────

  function updateNext1() {
    var empty = stanje.usluge_lista.length === 0;
    next1.disabled = empty;
    if (next1Cart) next1Cart.disabled = empty;
    var hint = document.getElementById("bk-empty-hint");
    if (hint) hint.classList.toggle("bk-empty-hint-hidden", !empty);
  }

  // ── Navigacija ────────────────────────────────────────────

  next1.addEventListener("click", function () {
    if (stanje.usluge_lista.length === 0) return;
    goToStep(2, "forward");
  });

  if (next1Cart) {
    next1Cart.addEventListener("click", function () {
      if (stanje.usluge_lista.length === 0) return;
      goToStep(2, "forward");
    });
  }

  document.getElementById("bk-back-2").addEventListener("click", function () {
    goToStep(1, "backward");
  });

  document.getElementById("bk-next-2").addEventListener("click", function () {
    if (!document.getElementById("opstina").value) {
      setError("bk-error-2", "Molimo izaberite opštinu.");
      return;
    }
    setError("bk-error-2", "");
    goToStep(3, "forward");
  });

  document.getElementById("bk-back-3").addEventListener("click", function () {
    goToStep(2, "backward");
  });

  // ── Korak 2 — pratimo promene ─────────────────────────────

  document.getElementById("opstina").addEventListener("change", function () {
    stanje.opstina_transport = parseInt(this.value) || 0;
    var selOpt = this.options[this.selectedIndex];
    stanje.opstina_naziv =
      selOpt.getAttribute("data-naziv") || selOpt.text.split("(")[0].trim();
    setError("bk-error-2", "");
  });

  document.querySelectorAll('input[name="ucestalost"]').forEach(function (r) {
    r.addEventListener("change", function () {
      stanje.ugovor_procenat = parseInt(this.value) || 0;
      var chipLabel = this.closest(".bk-chip").querySelector(".bk-chip-label");
      stanje.ugovor_naziv = chipLabel.childNodes[0].nodeValue
        ? chipLabel.childNodes[0].nodeValue.trim()
        : chipLabel.textContent.split("\n")[0].trim();
    });
  });

  document.querySelectorAll('input[name="hitnost"]').forEach(function (r) {
    r.addEventListener("change", function () {
      stanje.hitnost_procenat = parseInt(this.value) || 0;
      var chipLabel = this.closest(".bk-chip").querySelector(".bk-chip-label");
      stanje.hitnost_naziv = chipLabel.childNodes[0].nodeValue
        ? chipLabel.childNodes[0].nodeValue.trim()
        : chipLabel.textContent.split("\n")[0].trim();
    });
  });

  // ── Step 2 summary bar ────────────────────────────────────

  function buildStep2Summary() {
    var bar = document.getElementById("bk-step2-summary");
    if (!bar) return;
    if (!stanje.usluge_lista.length) { bar.style.display = "none"; return; }

    var chips = stanje.usluge_lista.map(function (item) {
      var tekst = escHtml(item.primarna_naziv + " \u203a " + item.podusluga.naziv);
      return '<span class="bk-s2-chip">' +
        "<span>" + tekst + "</span>" +
        "</span>";
    }).join("");

    bar.innerHTML =
      '<div class="bk-s2-label">Odabrano</div>' +
      '<div class="bk-s2-chips">' + chips + "</div>";
    bar.style.display = "flex";
  }

  // ── Review card (korak 3) ─────────────────────────────────

  function buildReview() {
    var grid = document.getElementById("bk-review-grid");
    if (!grid) return;

    var html = "";
    var multi = stanje.usluge_lista.length > 1;

    stanje.usluge_lista.forEach(function (item, i) {
      var ps = item.podusluga;
      html +=
        '<div class="bk-review-row">' +
        '<span class="bk-review-label">' +
        (multi ? "Usluga " + (i + 1) : "Usluga") +
        "</span>" +
        '<span class="bk-review-value">' +
        escHtml(item.primarna_naziv + " › " + ps.naziv) +
        "</span>" +
        "</div>";
      if (ps.tip_cene !== "po_dogovoru") {
        html +=
          '<div class="bk-review-row">' +
          '<span class="bk-review-label">Količina</span>' +
          '<span class="bk-review-value">' +
          escHtml(item.kolicina + " " + (ps.jedinica_label || "m²")) +
          "</span>" +
          "</div>";
      }
    });

    html +=
      '<div class="bk-review-row"><span class="bk-review-label">Opština</span><span class="bk-review-value">' +
      escHtml(stanje.opstina_naziv || "—") +
      "</span></div>";
    html +=
      '<div class="bk-review-row"><span class="bk-review-label">Ugovor</span><span class="bk-review-value">' +
      escHtml(stanje.ugovor_naziv) +
      "</span></div>";
    html +=
      '<div class="bk-review-row"><span class="bk-review-label">Hitnost</span><span class="bk-review-value">' +
      escHtml(stanje.hitnost_naziv) +
      "</span></div>";

    grid.innerHTML = html;
  }

  // ── Računanje finalne cene ────────────────────────────────

  function izracunajFinalnu() {
    if (stanje.usluge_lista.length === 0) return null;

    var transport = stanje.opstina_transport;
    var ugovor = stanje.ugovor_procenat;
    var hitnost = stanje.hitnost_procenat;
    var minTotal = BK_MIN_CENA + transport;

    function uslugaCena(osnova) {
      var c = osnova;
      c = c * (1 + ugovor / 100);
      c = c * (1 + hitnost / 100);
      return Math.max(Math.round(c / 100) * 100, BK_MIN_CENA);
    }

    var stavke = [];
    var sumMin = 0;
    var sumMax = 0;
    var hasRaspon = false;
    var hasDogovor = false;

    stanje.usluge_lista.forEach(function (item) {
      var ps = item.podusluga;
      var kol = item.kolicina;

      if (ps.tip_cene === "po_dogovoru") {
        hasDogovor = true;
        stavke.push({
          naziv: item.primarna_naziv + " › " + ps.naziv,
          kolicina: null,
          cena_str: "Po dogovoru",
          cena_min: BK_MIN_CENA,
          cena_max: BK_MIN_CENA,
          tip: "dogovor",
        });
        sumMin += BK_MIN_CENA;
        sumMax += BK_MIN_CENA;
      } else if (ps.tip_cene === "raspon_m2" || ps.tip_cene === "raspon_kom") {
        hasRaspon = true;
        var uslMin = uslugaCena(ps.cena_min * kol);
        var uslMax = uslugaCena(ps.cena_max * kol);
        stavke.push({
          naziv: item.primarna_naziv + " › " + ps.naziv,
          kolicina: kol + " " + (ps.jedinica_label || "m²"),
          cena_str: fmtRsd(uslMin) + " – " + fmtRsd(uslMax) + " RSD",
          cena_min: uslMin,
          cena_max: uslMax,
          tip: "raspon",
        });
        sumMin += uslMin;
        sumMax += uslMax;
      } else {
        var usl = uslugaCena(ps.cena_min * kol);
        stavke.push({
          naziv: item.primarna_naziv + " › " + ps.naziv,
          kolicina: kol + " " + (ps.jedinica_label || "m²"),
          cena_str: "≈ " + fmtRsd(usl) + " RSD",
          cena_min: usl,
          cena_max: usl,
          tip: "fiksna",
        });
        sumMin += usl;
        sumMax += usl;
      }
    });

    var finMin = Math.max(sumMin + transport, minTotal);
    var finMax = Math.max(sumMax + transport, minTotal);

    // If spread >= 10 000 RSD, cap max so the range stays manageable
    var capApplied = false;
    if (finMax - finMin >= 10000) {
      finMax = finMin + 10000;
      capApplied = true;
    }

    var tip = hasDogovor ? "dogovor" : hasRaspon ? "raspon" : "fiksna";
    var cena_str =
      tip === "raspon" || tip === "dogovor"
        ? fmtRsd(finMin) + " – " + fmtRsd(finMax) + (capApplied ? "+" : "") + " RSD"
        : "≈ " + fmtRsd(finMin) + " RSD";

    return {
      tip: tip,
      stavke: stavke,
      cena_str: cena_str,
      cena_rsd: Math.round((finMin + finMax) / 2),
      finMin: finMin,
      finMax: finMax,
      sumMin: sumMin,
      sumMax: sumMax,
      capApplied: capApplied,
    };
  }

  // ── Email validacija ──────────────────────────────────────

  function isValidEmail(val) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(val.trim());
  }

  function isValidPhone(val) {
    return /^[+]?[\d\s\-().]{7,20}$/.test(val.trim());
  }

  function updateFormState() {
    var emailValid = isValidEmail(emailInput.value);
    var emailDirty = emailInput.value.length > 0;
    emailInput.classList.toggle("valid", emailValid);
    emailInput.classList.toggle("invalid", emailDirty && !emailValid);
    emailCheck.classList.toggle("visible", emailValid);

    var phoneValid = true;
    if (telefonInput) {
      phoneValid = isValidPhone(telefonInput.value);
      var phoneDirty = telefonInput.value.length > 0;
      telefonInput.classList.toggle("valid", phoneValid);
      telefonInput.classList.toggle("invalid", phoneDirty && !phoneValid);
      if (telefonCheck) telefonCheck.classList.toggle("visible", phoneValid);
    }

    btnIzracunaj.disabled = !(emailValid && phoneValid);
  }

  emailInput.addEventListener("input", updateFormState);
  emailInput.addEventListener("blur", updateFormState);
  if (telefonInput) {
    telefonInput.addEventListener("input", updateFormState);
    telefonInput.addEventListener("blur", updateFormState);
  }
  updateFormState();

  function setError(id, msg) {
    var el = document.getElementById(id);
    if (!el) return;
    el.textContent = msg || "";
    el.style.display = msg ? "" : "none";
  }
  ["bk-error-1", "bk-error-2", "bk-error-3"].forEach(function (id) {
    var el = document.getElementById(id);
    if (el) el.style.display = "none";
  });

  // ── Kalkulacija + AJAX slanje ─────────────────────────────

  btnIzracunaj.addEventListener("click", function () {
    var errorEl = document.getElementById("bk-error-3");
    var resultEl = document.getElementById("bk-result");
    var statusEl = document.getElementById("bk-send-status");

    errorEl.style.display = "none";
    errorEl.textContent = "";
    statusEl.className = "bk-send-status";
    statusEl.textContent = "";

    var email = emailInput.value.trim();
    var telefon = telefonInput ? telefonInput.value.trim() : "";
    if (!isValidEmail(email) || (telefonInput && !isValidPhone(telefon))) return;

    var fin = izracunajFinalnu();
    if (!fin) return;

    // ── Subtitle ───────────────────────────────────────────
    document.getElementById("result-subtitle").textContent =
      stanje.usluge_lista.length === 1
        ? stanje.usluge_lista[0].primarna_naziv +
          " › " +
          stanje.usluge_lista[0].podusluga.naziv
        : stanje.usluge_lista.length + " odabrane usluge";

    // ── Cena prikaz ────────────────────────────────────────
    var cenaEl = document.getElementById("result-cena");
    var cenaValEl =
      cenaEl.closest(".bk-result-price-value") || cenaEl.parentElement;
    var cenaDisplay;
    if (fin.tip === "raspon" || fin.tip === "dogovor") {
      cenaDisplay = fin.cena_str.replace(" RSD", "");
      cenaValEl.classList.add("raspon");
    } else {
      cenaDisplay = fmtRsd(fin.cena_rsd);
      cenaValEl.classList.remove("raspon");
    }
    cenaEl.textContent = cenaDisplay;

    // ── Razrada po stavkama ────────────────────────────────
    var bd = document.getElementById("result-breakdown");
    var bdHTML = "";

    fin.stavke.forEach(function (s) {
      bdHTML +=
        '<div class="bk-breakdown-item">' +
        '<span class="name">' +
        escHtml(s.naziv) +
        "</span>" +
        '<span class="meta">' +
        (s.kolicina ? escHtml(s.kolicina) : "") +
        "</span>" +
        '<span class="price">' +
        escHtml(s.cena_str) +
        "</span>" +
        "</div>";
    });

    if (stanje.opstina_transport > 0) {
      bdHTML +=
        '<div class="bk-breakdown-item">' +
        '<span class="name">Putni trošak (' +
        escHtml(stanje.opstina_naziv) +
        ")</span>" +
        '<span class="meta">+' +
        fmtRsd(stanje.opstina_transport) +
        " RSD</span>" +
        '<span class="price"></span></div>';
    }
    if (stanje.ugovor_procenat !== 0) {
      bdHTML +=
        '<div class="bk-breakdown-item">' +
        '<span class="name">' +
        escHtml(stanje.ugovor_naziv) +
        "</span>" +
        '<span class="meta">' +
        stanje.ugovor_procenat +
        "%</span>" +
        '<span class="price"></span></div>';
    }
    if (stanje.hitnost_procenat !== 0) {
      bdHTML +=
        '<div class="bk-breakdown-item">' +
        '<span class="name">' +
        escHtml(stanje.hitnost_naziv) +
        "</span>" +
        '<span class="meta">+' +
        stanje.hitnost_procenat +
        "%</span>" +
        '<span class="price"></span></div>';
    }
    var minTotal = BK_MIN_CENA + stanje.opstina_transport;
    if (fin.cena_rsd <= minTotal || fin.tip === "dogovor") {
      bdHTML +=
        '<div class="bk-breakdown-item bk-bd-min">' +
        '<span class="name">Minimalna cena</span>' +
        '<span class="meta"></span>' +
        '<span class="price">' +
        fmtRsd(minTotal) +
        " RSD</span></div>";
    }
    if (fin.capApplied) {
      bdHTML +=
        '<div class="bk-breakdown-item bk-bd-napomena">' +
        '<span class="name">Cena može da varira u odnosu na stanje terena</span>' +
        '<span class="meta"></span><span class="price"></span></div>';
    }
    bd.innerHTML = bdHTML;

    // ── Tagovi ─────────────────────────────────────────────
    var tags = [];
    if (stanje.opstina_naziv) tags.push(stanje.opstina_naziv);
    stanje.usluge_lista.forEach(function (item) {
      tags.push(item.podusluga.naziv);
    });
    tags.push(stanje.ugovor_naziv, stanje.hitnost_naziv);
    if (fin.tip === "dogovor") tags.push("Po dogovoru");
    if (fin.cena_rsd <= minTotal)
      tags.push("Min. cena " + fmtRsd(minTotal) + " RSD");

    document.getElementById("result-tags").innerHTML = tags
      .map(function (t) {
        return '<span class="bk-result-tag">' + escHtml(t) + "</span>";
      })
      .join("");

    resultEl.style.display = "block";
    resultEl.scrollIntoView({ behavior: scrollBehavior(), block: "nearest" });

    // ── AJAX ──────────────────────────────────────────────
    btnIzracunaj.disabled = true;
    btnIzracunaj.textContent = "Slanje...";

    var stavkeStr = fin.stavke
      .map(function (s) {
        return (
          s.naziv +
          (s.kolicina ? " (" + s.kolicina + ")" : "") +
          "|" +
          s.cena_str
        );
      })
      .join("\n");
    var uslugeNazivi = stanje.usluge_lista
      .map(function (item) {
        return item.primarna_naziv + " › " + item.podusluga.naziv;
      })
      .join(", ");

    // Zbir samo stavki u m² — komadi i dužni metri nisu površina
    var povrsina = stanje.usluge_lista.reduce(function (zbir, item) {
      var ps = item.podusluga;
      var uM2 =
        (ps.tip_cene === "po_m2" || ps.tip_cene === "raspon_m2") &&
        (ps.jedinica_label || "m²") === "m²";
      return uM2 ? zbir + item.kolicina : zbir;
    }, 0);

    posaljiEmail({
      email: email,
      telefon: telefon,
      usluge: uslugeNazivi,
      cena: fin.cena_str,
      povrsina: Math.round(povrsina),
      opstina: stanje.opstina_naziv || "—",
      ugovor: stanje.ugovor_naziv,
      hitnost: stanje.hitnost_naziv,
      stavke: stavkeStr,
    });
  });

  // ── AJAX slanje ───────────────────────────────────────────

  var brojObracuna = 0; // reset() ga povećava — odgovor za stari obračun se ne prikazuje

  function posaljiEmail(data) {
    var obracun = brojObracuna;
    var statusEl = document.getElementById("bk-send-status");
    statusEl.className = "bk-send-status sending";
    statusEl.textContent = "Šaljemo procenu na " + data.email + "...";

    var fd = new FormData();
    fd.append("action", "bk_posalji_email");
    fd.append("nonce", bkAjax.nonce);
    fd.append("email", data.email);
    fd.append("telefon", data.telefon || "");
    fd.append("usluge", data.usluge);
    fd.append("cena", data.cena);
    fd.append("povrsina", data.povrsina);
    fd.append("opstina", data.opstina);
    fd.append("ugovor", data.ugovor);
    fd.append("hitnost", data.hitnost);
    fd.append("stavke", data.stavke);

    fetch(bkAjax.url, { method: "POST", body: fd })
      .then(function (r) {
        return r.json();
      })
      .then(function (res) {
        btnIzracunaj.textContent = posaljiLabel;
        updateFormState();
        if (obracun !== brojObracuna) return;
        var statusEl = document.getElementById("bk-send-status");
        if (res.success) {
          statusEl.className = "bk-send-status success";
          statusEl.textContent = "Procena je poslata na " + data.email;
        } else {
          var msg = "Greška pri slanju. Pokušajte ponovo.";
          if (res.data && res.data.code === "rate_limited") {
            msg = "Previše zahteva. Pokušajte ponovo za sat vremena.";
          }
          statusEl.className = "bk-send-status error";
          statusEl.textContent = msg;
        }
      })
      .catch(function () {
        btnIzracunaj.textContent = posaljiLabel;
        updateFormState();
        if (obracun !== brojObracuna) return;
        var statusEl = document.getElementById("bk-send-status");
        statusEl.className = "bk-send-status error";
        statusEl.textContent =
          "Greška pri slanju. Proverite internet konekciju.";
      });
  }

  // ── Reset ─────────────────────────────────────────────────

  // Email i telefon ostaju upisani — isti korisnik pravi novi obračun
  function reset() {
    brojObracuna++;
    resetSelection();
    stanje.usluge_lista = [];
    stanje.opstina_transport = 0;
    stanje.opstina_naziv = "";
    stanje.ugovor_procenat = 0;
    stanje.ugovor_naziv = "Jednokratno";
    stanje.hitnost_procenat = 0;
    stanje.hitnost_naziv = "Standardno (3-5 dana)";

    renderCart();
    updatePrimaryCardStates();

    document.getElementById("opstina").value = "";
    document.querySelector('input[name="ucestalost"][value="0"]').checked =
      true;
    document.querySelector('input[name="hitnost"][value="0"]').checked = true;

    document.getElementById("bk-result").style.display = "none";
    ["bk-error-1", "bk-error-2", "bk-error-3"].forEach(function (id) {
      var el = document.getElementById(id);
      if (el) {
        el.style.display = "none";
        el.textContent = "";
      }
    });
    document.getElementById("bk-send-status").className = "bk-send-status";
    document.getElementById("bk-send-status").textContent = "";
    updateNext1();

    document.getElementById("bk-step-" + currentStep).style.display = "none";
    document.getElementById("bk-step-1").style.display = "block";
    currentStep = 1;
    updateProgress(1);

    // Dugme je sada sakriveno — fokus na početak za korisnike tastature
    document
      .querySelector('input[name="primarna_usluga"]')
      .focus({ preventScroll: true });
    wrapper.scrollIntoView({ behavior: scrollBehavior(), block: "start" });
  }

  document.getElementById("bk-btn-reset").addEventListener("click", reset);
  document
    .getElementById("bk-btn-kontakt")
    .addEventListener("click", function () {
      window.location.href = "tel:+381668334325";
    });

  // ── Init ──────────────────────────────────────────────────
  updateProgress(1);

  // ── Pomoćne ───────────────────────────────────────────────
  function fmtRsd(n) {
    return Math.round(n).toLocaleString("sr-RS");
  }
  function escHtml(s) {
    return String(s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }
});
