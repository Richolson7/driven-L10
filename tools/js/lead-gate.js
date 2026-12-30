/* Email gate for save, PDF, and quote. Tools stay free to run. */
(function (root) {
  var cfg = root.DRIVEN_TOOLS || {};
  var remembered = null;
  try { remembered = JSON.parse(sessionStorage.getItem("driven-public-lead") || "null"); } catch (e) { remembered = null; }

  function headers() {
    return {
      apikey: cfg.supabaseAnon,
      Authorization: "Bearer " + cfg.supabaseAnon,
      "Content-Type": "application/json",
      Prefer: "return=minimal"
    };
  }

  function validEmail(email) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email || "").trim());
  }

  async function insertLead(row) {
    var res = await fetch(cfg.supabaseUrl + "/rest/v1/website_tool_leads", {
      method: "POST",
      headers: headers(),
      body: JSON.stringify(row)
    });
    if (!res.ok) {
      var text = await res.text();
      throw new Error(text || "Could not save the request.");
    }
  }

  function remember(lead) {
    remembered = lead;
    try { sessionStorage.setItem("driven-public-lead", JSON.stringify(lead)); } catch (e) {}
  }

  function escapeHtml(value) {
    return String(value || "").replace(/[&<>"']/g, function (ch) {
      return ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch];
    });
  }

  function field(form, name) {
    var el = form.elements[name];
    return el ? String(el.value || "").trim() : "";
  }

  function openModal(opts) {
    return new Promise(function (resolve, reject) {
      var back = document.createElement("div");
      back.className = "modal-back";
      back.innerHTML = '<form class="modal" id="leadGateForm">'
        + "<h2>" + (opts.title || "Email required") + "</h2>"
        + "<p class='lede'>The tool is free to run. An email lets Driven save this build, send a sheet, or quote it. No cost or margin is stored from this page.</p>"
        + '<label class="hp">Website<input name="website" tabindex="-1" autocomplete="off"></label>'
        + '<label>Name<input name="name" autocomplete="name" value="' + (remembered && remembered.name || "") + '"></label>'
        + '<label>Company<input name="company" autocomplete="organization" value="' + (remembered && remembered.company || "") + '"></label>'
        + '<label>Email<input name="email" type="email" required autocomplete="email" value="' + (remembered && remembered.email || "") + '"></label>'
        + '<label>Phone<input name="phone" type="tel" autocomplete="tel" value="' + (remembered && remembered.phone || "") + '"></label>'
        + '<label>Notes<textarea name="notes">' + escapeHtml(opts.notesPrefill || (remembered && remembered.notes) || "") + "</textarea></label>"
        + '<p class="status" id="leadGateStatus" role="status"></p>'
        + '<div class="actions"><button type="submit">Continue</button><button type="button" class="ghost" id="leadGateCancel">Cancel</button></div>'
        + "</form>";
      document.body.appendChild(back);
      var form = back.querySelector("#leadGateForm");
      back.querySelector("#leadGateCancel").onclick = function () {
        back.remove();
        reject(new Error("cancelled"));
      };
      form.onsubmit = async function (ev) {
        ev.preventDefault();
        var status = back.querySelector("#leadGateStatus");
        if (field(form, "website")) { status.textContent = "Could not send."; return; }
        var lead = {
          name: field(form, "name"),
          company: field(form, "company"),
          email: field(form, "email"),
          phone: field(form, "phone"),
          notes: field(form, "notes")
        };
        if (!validEmail(lead.email)) { status.textContent = "Enter a valid email."; return; }
        status.textContent = "Sending…";
        try {
          await insertLead({
            intent: opts.intent,
            tool: opts.tool,
            name: lead.name || null,
            company: lead.company || null,
            email: lead.email,
            phone: lead.phone || null,
            notes: lead.notes || null,
            tool_inputs: opts.inputs || {}
          });
          remember(lead);
          back.remove();
          resolve(lead);
        } catch (err) {
          status.textContent = "Could not send that just now. Check the email and try again.";
        }
      };
    });
  }

  async function requireLead(opts) {
    if (remembered && remembered.email && opts.reuse !== false) {
      var notes = [opts.notesPrefill, remembered.notes].filter(Boolean).join("\n").slice(0, 2000);
      await insertLead({
        intent: opts.intent,
        tool: opts.tool,
        name: remembered.name || null,
        company: remembered.company || null,
        email: remembered.email,
        phone: remembered.phone || null,
        notes: notes || null,
        tool_inputs: opts.inputs || {}
      });
      return remembered;
    }
    return openModal(opts);
  }

  function saveBuild(tool, data) {
    try { localStorage.setItem("driven-public-build-" + tool, JSON.stringify(data)); } catch (e) {}
  }

  function loadBuild(tool) {
    try { return JSON.parse(localStorage.getItem("driven-public-build-" + tool) || "null"); } catch (e) { return null; }
  }

  root.DrivenLead = {
    requireLead: requireLead,
    saveBuild: saveBuild,
    loadBuild: loadBuild,
    remembered: function () { return remembered; }
  };
})(window);
