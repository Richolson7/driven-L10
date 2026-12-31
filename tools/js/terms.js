(function () {
  var G = window.DrivenGlossary;
  if (!G) return;
  var matchers = G.matchers();
  var pop = null;

  function closePop() {
    if (pop) pop.remove();
    pop = null;
    document.querySelectorAll(".term[aria-expanded='true']").forEach(function (btn) {
      btn.setAttribute("aria-expanded", "false");
    });
  }

  function show(btn, def) {
    closePop();
    pop = document.createElement("div");
    pop.className = "term-pop";
    pop.setAttribute("role", "tooltip");
    pop.textContent = def;
    document.body.appendChild(pop);
    var r = btn.getBoundingClientRect();
    var top = window.scrollY + r.bottom + 6;
    var left = Math.min(window.scrollX + r.left, window.scrollX + document.documentElement.clientWidth - 296);
    pop.style.top = top + "px";
    pop.style.left = Math.max(8, left) + "px";
    btn.setAttribute("aria-expanded", "true");
  }

  function button(termName) {
    var item = G.find(termName);
    if (!item) return null;
    var btn = document.createElement("button");
    btn.type = "button";
    btn.className = "term";
    btn.textContent = "";
    btn.setAttribute("aria-label", item.term + ": " + item.def);
    btn.setAttribute("aria-expanded", "false");
    btn.addEventListener("focus", function () { show(btn, item.def); });
    var openedByHover = false;
    btn.addEventListener("mouseenter", function () { openedByHover = true; show(btn, item.def); });
    btn.addEventListener("mouseleave", function () { openedByHover = false; });
    btn.addEventListener("click", function (ev) {
      ev.preventDefault();
      ev.stopPropagation();
      if (openedByHover) {
        openedByHover = false;
        show(btn, item.def);
        return;
      }
      if (btn.getAttribute("aria-expanded") === "true") closePop();
      else show(btn, item.def);
    });
    return btn;
  }

  function decorate(root) {
    var walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode: function (node) {
        if (!node.nodeValue || !node.nodeValue.trim()) return NodeFilter.FILTER_REJECT;
        var parent = node.parentElement;
        if (!parent || parent.closest("script,style,textarea,.term,.term-word,.term-pop,.site-header,.site-foot,.example-bar,.status")) return NodeFilter.FILTER_REJECT;
        if (parent.closest("button,a,option")) return NodeFilter.FILTER_REJECT;
        return NodeFilter.FILTER_ACCEPT;
      }
    });
    var nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    nodes.forEach(function (node) {
      var text = node.nodeValue;
      var lower = text.toLowerCase();
      var hit = null;
      for (var i = 0; i < matchers.length; i++) {
        var key = matchers[i].key.toLowerCase();
        var at = lower.indexOf(key);
        if (at < 0) continue;
        var before = at === 0 ? " " : lower.charAt(at - 1);
        var after = lower.charAt(at + key.length) || " ";
        if (/[a-z0-9]/i.test(before) || /[a-z0-9]/i.test(after)) continue;
        hit = { at: at, key: matchers[i].key, term: matchers[i].term };
        break;
      }
      if (!hit) return;
      var btn = button(hit.term);
      if (!btn) return;
      var afterNode = node.splitText(hit.at + hit.key.length);
      var word = document.createElement("span");
      word.className = "term-word";
      word.textContent = node.nodeValue.slice(hit.at);
      node.nodeValue = node.nodeValue.slice(0, hit.at);
      node.parentNode.insertBefore(word, afterNode);
      node.parentNode.insertBefore(btn, afterNode);
    });
  }

  function scan() {
    var main = document.querySelector("main");
    if (main) decorate(main);
  }

  document.addEventListener("click", function (ev) {
    if (!ev.target.closest(".term") && !ev.target.closest(".term-pop")) closePop();
  });
  document.addEventListener("keydown", function (ev) {
    if (ev.key === "Escape") closePop();
  });
  scan();
  var main = document.querySelector("main");
  if (main && window.MutationObserver) {
    var timer = null;
    new MutationObserver(function () {
      clearTimeout(timer);
      timer = setTimeout(scan, 50);
    }).observe(main, { childList: true, subtree: true });
  }
})();
