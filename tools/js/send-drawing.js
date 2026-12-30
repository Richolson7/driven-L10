(function () {
  var cfg = window.DRIVEN_TOOLS;
  var form = document.getElementById("drawForm");
  var status = document.getElementById("drawStatus");
  var done = document.getElementById("drawDone");
  var allowed = { pdf: 1, dxf: 1, dwg: 1, step: 1, stp: 1, png: 1, jpg: 1, jpeg: 1 };

  function ext(name) {
    var parts = String(name || "").toLowerCase().split(".");
    return parts.length > 1 ? parts.pop() : "";
  }
  function safeName(name) {
    var base = String(name || "drawing").split(/[/\\]/).pop();
    var cleaned = base.replace(/[^A-Za-z0-9._-]/g, "_").slice(0, 120);
    return cleaned || "drawing.bin";
  }
  function uuid() {
    if (crypto.randomUUID) return crypto.randomUUID();
    return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, function (c) {
      var r = Math.random() * 16 | 0;
      return (c === "x" ? r : (r & 3 | 8)).toString(16);
    });
  }

  form.addEventListener("submit", async function (ev) {
    ev.preventDefault();
    status.textContent = "";
    if (form.website.value) { status.textContent = "Could not send."; return; }
    var file = form.file.files[0];
    if (!file) { status.textContent = "Choose a file."; return; }
    if (!allowed[ext(file.name)]) { status.textContent = "Use PDF, DXF, DWG, STEP, PNG, or JPG."; return; }
    if (file.size > 25 * 1024 * 1024) { status.textContent = "File must be 25 MB or smaller."; return; }
    var id = uuid();
    var path = "incoming/" + id + "/" + safeName(file.name);
    status.textContent = "Uploading…";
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
          company: form.company.value.trim() || null,
          email: form.email.value.trim(),
          phone: form.phone.value.trim() || null,
          notes: form.notes.value.trim() || null,
          file_name: file.name.slice(0, 180),
          file_path: path,
          file_size: file.size,
          mime_type: file.type || null
        })
      });
      if (!row.ok) throw new Error("row");
      form.hidden = true;
      done.hidden = false;
    } catch (err) {
      status.textContent = "Could not send the drawing. Check the file type and size, then try again.";
    }
  });
})();
