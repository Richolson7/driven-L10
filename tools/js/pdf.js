/* Tiny customer PDF. No costs or vendor names. */
(function (root) {
  function esc(text) {
    return String(text == null ? "" : text).replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
  }
  function wrap(text, width) {
    var words = String(text || "").split(/\s+/);
    var lines = [];
    var line = "";
    words.forEach(function (word) {
      var next = line ? line + " " + word : word;
      if (next.length > width) {
        if (line) lines.push(line);
        line = word;
      } else line = next;
    });
    if (line) lines.push(line);
    return lines;
  }
  function build(title, lines) {
    var stream = "BT /F1 16 Tf 40 750 Td (" + esc("Driven Solutions") + ") Tj ET\n";
    stream += "BT /F1 13 Tf 40 728 Td (" + esc(title) + ") Tj ET\n";
    stream += "BT /F1 9 Tf 40 712 Td (" + esc("River Falls, WI  ·  Packaging distributor  ·  Own truck within 35 miles") + ") Tj ET\n";
    var y = 688;
    (lines || []).forEach(function (line) {
      wrap(line, 92).forEach(function (part) {
        if (y < 48) return;
        stream += "BT /F1 10 Tf 40 " + y + " Td (" + esc(part) + ") Tj ET\n";
        y -= 14;
      });
    });
    var objs = [];
    objs.push("<< /Type /Catalog /Pages 2 0 R >>");
    objs.push("<< /Type /Pages /Kids [3 0 R] /Count 1 >>");
    objs.push("<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>");
    objs.push("<< /Length " + stream.length + " >> stream\n" + stream + "endstream");
    objs.push("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>");
    var pdf = "%PDF-1.4\n";
    var offsets = [0];
    objs.forEach(function (obj, i) {
      offsets.push(pdf.length);
      pdf += (i + 1) + " 0 obj " + obj + " endobj\n";
    });
    var xref = pdf.length;
    pdf += "xref\n0 " + (objs.length + 1) + "\n0000000000 65535 f \n";
    for (var i = 1; i < offsets.length; i++) pdf += String(offsets[i]).padStart(10, "0") + " 00000 n \n";
    pdf += "trailer << /Size " + (objs.length + 1) + " /Root 1 0 R >>\nstartxref\n" + xref + "\n%%EOF";
    return pdf;
  }
  function download(filename, title, lines) {
    var blob = new Blob([build(title, lines)], { type: "application/pdf" });
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    a.click();
    URL.revokeObjectURL(a.href);
  }
  root.DrivenPdf = { build: build, download: download };
})(window);
