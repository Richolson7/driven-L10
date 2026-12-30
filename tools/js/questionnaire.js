(function () {
  var cfg = window.DRIVEN_TOOLS || {};
  var state = { line: "", answers: {}, photo: null, index: 0, steps: [] };
  var config = null;

  function $(id) { return document.getElementById(id); }

  function buildSteps() {
    var steps = [{ kind: "line" }];
    (config.questions[state.line] || []).forEach(function (q) { steps.push({ kind: "q", q: q }); });
    (config.closing || []).forEach(function (q) { steps.push({ kind: "q", q: q }); });
    steps.push({ kind: "contact" });
    return steps;
  }

  function render() {
    var step = state.steps[state.index];
    $("qStep").textContent = state.line
      ? "Question " + (state.index + 1) + " of " + state.steps.length
      : "Start";
    $("qBack").hidden = state.index === 0;
    $("qNext").textContent = state.line && state.index === state.steps.length - 1 ? "Send" : "Next";
    if (step.kind === "line") {
      $("qBody").innerHTML = "<h2>What packaging are you looking for?</h2>" + config.lines.map(function (line) {
        return '<label class="check"><input type="radio" name="line" value="' + line.id + '"' + (state.line === line.id ? " checked" : "") + "> " + line.label + "</label>";
      }).join("");
      return;
    }
    if (step.kind === "contact") {
      $("qBody").innerHTML = "<h2>How should Driven reach you?</h2>"
        + '<label class="hp">Website<input id="qWebsite" tabindex="-1" autocomplete="off"></label>'
        + '<label>Name<input id="qName" autocomplete="name" value="' + (state.answers.name || "") + '"></label>'
        + '<label>Company<input id="qCompany" autocomplete="organization" value="' + (state.answers.company || "") + '"></label>'
        + '<label>Email<input id="qEmail" type="email" required autocomplete="email" value="' + (state.answers.email || "") + '"></label>'
        + '<label>Phone<input id="qPhone" type="tel" autocomplete="tel" value="' + (state.answers.phone || "") + '"></label>';
      return;
    }
    var q = step.q;
    var html = "<h2>" + q.prompt + "</h2>";
    if (q.type === "choice") {
      html += q.options.map(function (opt) {
        return '<label class="check"><input type="radio" name="choice" value="' + opt + '"' + (state.answers[q.id] === opt ? " checked" : "") + "> " + opt + "</label>";
      }).join("");
    } else {
      html += '<label>Answer<input id="qText" value="' + String(state.answers[q.id] || "").replace(/"/g, "&quot;") + '"></label>';
    }
    if (q.notSure) html += '<label class="check"><input type="checkbox" id="qNotSure"' + (state.answers[q.id] === "Not sure" ? " checked" : "") + "> Not sure</label>";
    if (q.photo) html += '<label>Photo, if you have one<input id="qPhoto" type="file" accept=".png,.jpg,.jpeg,image/png,image/jpeg"></label>';
    $("qBody").innerHTML = html;
  }

  function capture() {
    var step = state.steps[state.index];
    if (step.kind === "line") {
      var picked = document.querySelector('input[name="line"]:checked');
      if (!picked) return "Pick a packaging line.";
      if (state.line !== picked.value) {
        state.line = picked.value;
        state.answers.line = picked.value;
      }
      state.steps = buildSteps();
      return "";
    }
    if (step.kind === "contact") {
      state.answers.name = $("qName").value.trim();
      state.answers.company = $("qCompany").value.trim();
      state.answers.email = $("qEmail").value.trim();
      state.answers.phone = $("qPhone").value.trim();
      if ($("qWebsite").value) return "Could not send.";
      if (!state.answers.name) return "Enter your name.";
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(state.answers.email)) return "Enter a valid email.";
      return "";
    }
    var q = step.q;
    if ($("qNotSure") && $("qNotSure").checked) state.answers[q.id] = "Not sure";
    else if (q.type === "choice") {
      var choice = document.querySelector('input[name="choice"]:checked');
      if (!choice) return "Pick an answer.";
      state.answers[q.id] = choice.value;
    } else {
      var text = $("qText").value.trim();
      if (!text) return "Enter an answer, or go back.";
      state.answers[q.id] = text;
    }
    if ($("qPhoto") && $("qPhoto").files[0]) state.photo = $("qPhoto").files[0];
    return "";
  }

  function uuid() {
    if (crypto.randomUUID) return crypto.randomUUID();
    return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, function (c) {
      var r = Math.random() * 16 | 0;
      return (c === "x" ? r : (r & 3 | 8)).toString(16);
    });
  }

  async function uploadPhoto() {
    if (!state.photo) return null;
    var file = state.photo;
    if (file.size > 25 * 1024 * 1024) throw new Error("photo");
    var safe = String(file.name || "photo.jpg").split(/[/\\]/).pop().replace(/[^A-Za-z0-9._-]/g, "_").slice(0, 120) || "photo.jpg";
    var path = "incoming/" + uuid() + "/" + safe;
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
    if (!up.ok) throw new Error("photo");
    return { path: path, name: file.name, size: file.size, type: file.type || null };
  }

  async function submit() {
    $("qStatus").textContent = "Sending…";
    var photo = await uploadPhoto();
    if (photo) state.answers.photoPath = photo.path;
    var notes = Object.keys(state.answers).map(function (key) {
      return key + ": " + state.answers[key];
    }).join("\n").slice(0, 2000);
    var res = await fetch(cfg.supabaseUrl + "/rest/v1/website_tool_leads", {
      method: "POST",
      headers: {
        apikey: cfg.supabaseAnon,
        Authorization: "Bearer " + cfg.supabaseAnon,
        "Content-Type": "application/json",
        Prefer: "return=minimal"
      },
      body: JSON.stringify({
        intent: "quote",
        tool: "questionnaire",
        name: state.answers.name,
        company: state.answers.company || null,
        email: state.answers.email,
        phone: state.answers.phone || null,
        notes: notes,
        tool_inputs: state.answers
      })
    });
    if (!res.ok) throw new Error("lead");
    if (photo) {
      await fetch(cfg.supabaseUrl + "/rest/v1/website_drawing_submissions", {
        method: "POST",
        headers: {
          apikey: cfg.supabaseAnon,
          Authorization: "Bearer " + cfg.supabaseAnon,
          "Content-Type": "application/json",
          Prefer: "return=minimal"
        },
        body: JSON.stringify({
          name: state.answers.name,
          company: state.answers.company || null,
          email: state.answers.email,
          phone: state.answers.phone || null,
          notes: "Questionnaire photo. " + notes.slice(0, 1800),
          file_name: photo.name.slice(0, 180),
          file_path: photo.path,
          file_size: photo.size,
          mime_type: photo.type
        })
      });
    }
  }

  $("qBack").onclick = function () {
    if (state.index > 0) { state.index -= 1; render(); }
  };
  $("qNext").onclick = async function () {
    $("qStatus").textContent = "";
    var err = capture();
    if (err) { $("qStatus").textContent = err; return; }
    if (state.index < state.steps.length - 1) {
      state.index += 1;
      render();
      return;
    }
    try {
      await submit();
      $("qCard").hidden = true;
      $("qDone").hidden = false;
    } catch (e) {
      $("qStatus").textContent = "Could not send that just now. Try again.";
    }
  };

  fetch("questionnaire.json").then(function (res) { return res.json(); }).then(function (data) {
    config = data;
    $("qIntro").textContent = data.intro || $("qIntro").textContent;
    state.steps = [{ kind: "line" }];
    render();
  }).catch(function () {
    $("qStatus").textContent = "Could not load the questions.";
  });
})();
