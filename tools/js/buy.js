(function () {
  var cfg = window.DRIVEN_TOOLS || {};
  var page = location.pathname.split("/").pop() || "index.html";
  var tools = {
    "index.html": "hub",
    "glossary.html": "hub",
    "bag-calculator.html": "bag-calculator",
    "box-calculator.html": "box-calculator",
    "unit-converter.html": "unit-converter",
    "pallet-builder.html": "pallet-builder",
    "pallet-calculator.html": "pallet-calculator",
    "truck-load-builder.html": "truck-load-builder",
    "delivery-zone.html": "delivery-zone",
    "send-drawing.html": "hub",
    "questionnaire.html": "questionnaire",
    "pack-my-pallet.html": "pack-my-pallet",
    "epr-fee-estimator.html": "epr-fee-estimator",
    "switch-and-save.html": "switch-and-save"
  };
  var tool = tools[page] || "hub";

  function inputs() {
    var data = {};
    document.querySelectorAll("main input, main select, main textarea").forEach(function (el) {
      if (!el.id && !el.name) return;
      if (el.type === "file" || el.type === "hidden" || el.name === "website") return;
      var key = el.id || el.name;
      data[key] = el.type === "checkbox" ? el.checked : el.value;
    });
    return data;
  }

  function labelName(el) {
    var label = el.closest("label");
    if (!label) return el.id || el.name;
    var clone = label.cloneNode(true);
    clone.querySelectorAll("input, select, textarea, button").forEach(function (node) { node.remove(); });
    var section = el.closest("section");
    var heading = section && section.querySelector("h2");
    var prefix = heading ? heading.textContent.trim() + " · " : "";
    return prefix + clone.textContent.replace(/\s+/g, " ").trim();
  }

  function specs() {
    var lines = [];
    document.querySelectorAll("main input, main select, main textarea").forEach(function (el) {
      if (!el.id && !el.name) return;
      if (el.type === "file" || el.type === "hidden" || el.name === "website") return;
      if (el.closest(".photo-card, .modal, .hp")) return;
      var value = el.type === "checkbox" ? (el.checked ? "yes" : "no") : el.value;
      lines.push(labelName(el) + ": " + value);
    });
    document.querySelectorAll("main .kv").forEach(function (block) {
      var text = block.innerText.replace(/\s+\n/g, "\n").trim();
      if (text) lines.push(text);
    });
    return lines.join("\n").slice(0, 4000);
  }

  async function quoteThis(button) {
    if (!window.DrivenLead) return;
    var status = document.createElement("p");
    status.className = "status";
    status.setAttribute("role", "status");
    button.insertAdjacentElement("afterend", status);
    try {
      await DrivenLead.requireLead({
        intent: "quote",
        tool: button.getAttribute("data-quote-tool") || tool,
        inputs: inputs(),
        notesPrefill: "Quote this. Page: " + page + ".\n" + specs(),
        title: "Quote this",
        reuse: false
      });
      status.textContent = "Quote request sent. Quote back within 4 business hours.";
    } catch (e) {
      if (!e || e.message !== "cancelled") status.textContent = "Could not send that request.";
    }
  }

  var main = document.querySelector("main");
  if (main && !main.querySelector(".quote-line")) {
    var line = document.createElement("p");
    line.className = "quote-line";
    line.textContent = "Quote back within 4 business hours.";
    var h1 = main.querySelector("h1");
    if (h1) h1.insertAdjacentElement("afterend", line);
  }

  if (main && page !== "questionnaire.html" && page !== "send-drawing.html" && !main.querySelector(".find-link")) {
    var find = document.createElement("p");
    find.className = "find-link";
    find.innerHTML = '<a href="questionnaire.html" data-embed-keep>Find the right packaging</a> · <a href="glossary.html" data-embed-keep>Packaging glossary</a>';
    main.appendChild(find);
  }

  document.querySelectorAll(".kv, .hub-card").forEach(function (block) {
    if (block.querySelector(".quote-this")) return;
    var btn = document.createElement("button");
    btn.type = "button";
    btn.className = "quote-this";
    btn.textContent = "Quote this";
    btn.setAttribute("data-quote-tool", tool);
    block.appendChild(btn);
  });

  document.querySelectorAll(".quote-this").forEach(function (btn) {
    btn.addEventListener("click", function () { quoteThis(btn); });
  });

  if (main && page !== "questionnaire.html" && page !== "send-drawing.html" && !document.getElementById("photoForm")) {
    var card = document.createElement("section");
    card.className = "card photo-card";
    card.innerHTML = "<h2>Not sure what you need? Send us a photo</h2>"
      + "<p>Send a photo of the product or the packaging you use now. Driven will follow up. Quote back within 4 business hours.</p>"
      + '<form id="photoForm">'
      + '<label class="hp">Website<input name="website" tabindex="-1" autocomplete="off"></label>'
      + '<label>Name<input name="name" required autocomplete="name"></label>'
      + '<label>Email<input name="email" type="email" required autocomplete="email"></label>'
      + '<label>Phone<input name="phone" type="tel" autocomplete="tel"></label>'
      + '<label>Note<textarea name="notes"></textarea></label>'
      + '<label>Photo<input name="file" type="file" required accept=".png,.jpg,.jpeg,image/png,image/jpeg"></label>'
      + '<div class="actions"><button type="submit">Send photo</button></div>'
      + '<p class="status" id="photoStatus" role="status"></p>'
      + "</form>";
    main.appendChild(card);
    card.querySelector("#photoForm").addEventListener("submit", sendPhoto);
  }

  function uuid() {
    if (crypto.randomUUID) return crypto.randomUUID();
    return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, function (c) {
      var r = Math.random() * 16 | 0;
      return (c === "x" ? r : (r & 3 | 8)).toString(16);
    });
  }

  async function sendPhoto(ev) {
    ev.preventDefault();
    var form = ev.target;
    var status = document.getElementById("photoStatus");
    if (form.website.value) { status.textContent = "Could not send."; return; }
    var file = form.file.files[0];
    if (!file) { status.textContent = "Choose a photo."; return; }
    if (file.size > 25 * 1024 * 1024) { status.textContent = "Photo must be 25 MB or smaller."; return; }
    var id = uuid();
    var safe = String(file.name || "photo.jpg").split(/[/\\]/).pop().replace(/[^A-Za-z0-9._-]/g, "_").slice(0, 120) || "photo.jpg";
    var path = "incoming/" + id + "/" + safe;
    status.textContent = "Sending…";
    try {
      var up = await fetch(cfg.supabaseUrl + "/storage/v1/object/website-drawings/" + path, {
        method: "POST",
        headers: {
          apikey: cfg.supabaseAnon,
          Authorization: "Bearer " + cfg.supabaseAnon,
          "Content-Type": file.type || "application/octet-stream",
          "x-upsert": "false"
        },
        body: file
      });
      if (!up.ok) throw new Error("upload");
      var row = await fetch(cfg.supabaseUrl + "/rest/v1/website_drawing_submissions", {
        method: "POST",
        headers: {
          apikey: cfg.supabaseAnon,
          Authorization: "Bearer " + cfg.supabaseAnon,
          "Content-Type": "application/json",
          Prefer: "return=minimal"
        },
        body: JSON.stringify({
          name: form.name.value.trim(),
          email: form.email.value.trim(),
          phone: form.phone.value.trim() || null,
          notes: ("Photo from " + page + ". " + (form.notes.value.trim() || "")).slice(0, 2000),
          file_name: file.name.slice(0, 180),
          file_path: path,
          file_size: file.size,
          mime_type: file.type || null
        })
      });
      if (!row.ok) throw new Error("row");
      form.hidden = true;
      status.textContent = "Photo received. Quote back within 4 business hours.";
    } catch (err) {
      status.textContent = "Could not send the photo. Use a PNG or JPG and try again.";
    }
  }

  if (!document.body.classList.contains("embed") && !document.querySelector(".sticky-contact")) {
    var sticky = document.createElement("div");
    sticky.className = "sticky-contact";
    sticky.innerHTML = '<a href="tel:+17153867625">Call</a><a class="text" href="sms:+17153867625">Text</a>';
    document.body.appendChild(sticky);
  }
})();
