(function () {
  var SITE = "https://drivensol.com";
  var framed = false;
  try { framed = window.self !== window.top; } catch (e) { framed = true; }
  var embed = framed || new URLSearchParams(location.search).get("embed") === "1";
  if (embed) document.body.classList.add("embed");
  var FILE_KEYS = {
    "index.html": "hub",
    "bag-calculator.html": "bag-calculator",
    "box-calculator.html": "box-calculator",
    "unit-converter.html": "unit-converter",
    "pallet-builder.html": "pallet-builder",
    "pallet-calculator.html": "pallet-calculator",
    "truck-load-builder.html": "truck-load-builder",
    "delivery-zone.html": "delivery-zone",
    "send-drawing.html": "send-drawing",
    "glossary.html": "glossary",
    "questionnaire.html": "questionnaire",
    "pack-my-pallet.html": "pack-my-pallet",
    "epr-fee-estimator.html": "epr-fee-estimator",
    "switch-and-save.html": "switch-and-save"
  };
  function embedPaths() {
    var cfg = window.DRIVEN_TOOLS || {};
    return cfg.embedPaths || {
      hub: "/tools",
      "bag-calculator": "/tools?t=bag-calculator",
      "box-calculator": "/tools?t=box-calculator",
      "unit-converter": "/tools?t=unit-converter",
      "pallet-builder": "/tools?t=pallet-builder",
      "pallet-calculator": "/tools?t=pallet-calculator",
      "truck-load-builder": "/tools?t=truck-load-builder",
      "delivery-zone": "/tools?t=delivery-zone",
      "send-drawing": "/tools?t=send-drawing",
      glossary: "/tools?t=glossary",
      questionnaire: "/tools?t=questionnaire",
      "pack-my-pallet": "/tools?t=pack-my-pallet",
      "epr-fee-estimator": "/tools?t=epr-fee-estimator",
      "switch-and-save": "/tools?t=switch-and-save"
    };
  }
  function rewriteEmbedLinks() {
    if (!embed) return;
    var paths = embedPaths();
    var origin = (window.DRIVEN_TOOLS && window.DRIVEN_TOOLS.siteOrigin) || SITE;
    document.querySelectorAll("a[href]").forEach(function (a) {
      var href = a.getAttribute("href") || "";
      if (/^(https?:|tel:|mailto:|#)/i.test(href)) return;
      var url = new URL(href, location.href);
      var file = url.pathname.split("/").pop() || "index.html";
      var key = FILE_KEYS[file];
      if (key && paths[key]) {
        var dest = origin + paths[key];
        url.searchParams.forEach(function (value, name) {
          dest += (dest.indexOf("?") >= 0 ? "&" : "?") + encodeURIComponent(name) + "=" + encodeURIComponent(value);
        });
        a.setAttribute("href", dest);
        a.setAttribute("target", "_top");
        return;
      }
      url.searchParams.set("embed", "1");
      a.setAttribute("href", file + url.search);
    });
  }
  function postHeight() {
    if (!framed) return;
    var height = Math.max(document.body.scrollHeight, document.documentElement.scrollHeight);
    window.parent.postMessage({ type: "driven-tools-height", height: height }, "*");
  }
  var page = location.pathname.split("/").pop() || "index.html";

  if (!document.querySelector('link[rel="icon"]')) {
    var icon = document.createElement("link");
    icon.rel = "icon";
    icon.href = "https://assets.cdn.filesafe.space/kG3Lh4SIr50KtThxamRq/media/69fe3b8ea3dd25aa2aab094b.png";
    document.head.appendChild(icon);
  }
  var font = document.querySelector('link[href*="fonts.googleapis.com/css2"]');
  if (font) font.href = "https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@600;700;800;900&family=Montserrat:wght@400;500;600;700&display=swap";

  function toolHref(file) {
    if (!embed) return file;
    var key = FILE_KEYS[file];
    var paths = embedPaths();
    if (key && paths[key]) return ((window.DRIVEN_TOOLS && window.DRIVEN_TOOLS.siteOrigin) || SITE) + paths[key];
    return file + "?embed=1";
  }

  var markets = [
    ["Medical", SITE + "/medical"],
    ["Industrial", SITE + "/industrial"],
    ["Ag, Forestry & Cannabis", SITE + "/ag-forestry-cannabis"],
    ["Food", SITE + "/food"],
    ["Retail", SITE + "/retail"],
    ["Sustainability", SITE + "/sustainability"],
    ["Vendor Managed Inventory", SITE + "/vendor-managed-inventory"]
  ];
  var products = [
    ["Custom Packaging Projects", SITE + "/custom-projects"],
    ["Custom Films & Materials", SITE + "/custom-films-materials"],
    ["Custom Pallets & Gaylords", SITE + "/custom-pallets-gaylords"],
    ["Stretch Wrap & Film", SITE + "/stretch-wrap"],
    ["Packaging Supplies", SITE + "/packaging-supplies"]
  ];
  var tools = [
    ["Bag Calculator", "bag-calculator.html"],
    ["Box Calculator (how to size a box)", "box-calculator.html"],
    ["MSI & Unit Converter", "unit-converter.html"],
    ["Pallet Builder", "pallet-builder.html"],
    ["Pallet Load Calculator", "pallet-calculator.html"],
    ["Truck Load Builder", "truck-load-builder.html"],
    ["Delivery Zone Map", "delivery-zone.html"],
    ["Send Us a Drawing", "send-drawing.html"],
    ["Packaging Glossary", "glossary.html"],
    ["Find the Right Packaging", "questionnaire.html"],
    ["Pack My Pallet", "pack-my-pallet.html"],
    ["EPR Fee Estimator", "epr-fee-estimator.html"],
    ["Switch & Save", "switch-and-save.html"]
  ];

  function menu(items, local) {
    return items.map(function (item) {
      var href = local ? toolHref(item[1]) : item[1];
      var cur = local && page === item[1] ? " cur" : "";
      var top = embed && local && href.indexOf("https://drivensol.com") === 0 ? ' target="_top"' : "";
      return '<a class="' + cur.trim() + '" href="' + href + '"' + top + (local ? " data-embed-keep" : "") + ">" + item[0] + "</a>";
    }).join("");
  }

  function dropdown(label, items, local, extra) {
    var current = local && items.some(function (item) { return item[1] === page; });
    return '<div class="dd' + (current ? " cur" : "") + '"><button type="button" aria-expanded="false">' + label + ' <span class="caret">▾</span></button><div class="dd-menu">'
      + menu(items, local) + (extra || "") + "</div></div>";
  }

  var header = document.querySelector(".site-header");
  if (header) {
    header.innerHTML = '<div class="hdr-wrap">'
      + '<a class="logo" href="' + SITE + '/"><img src="../assets/logo-navbar-neon-39ff14.png" alt="Driven Solutions"></a>'
      + '<nav aria-label="Driven Solutions">'
      + '<a href="' + SITE + '/about">About</a>'
      + dropdown("Markets", markets, false)
      + dropdown("Products", products, false, '<hr><a href="' + SITE + '/products">All Products</a>')
      + dropdown("Tools", tools, true)
      + '<a href="' + SITE + '/services">Services</a>'
      + '<a href="' + SITE + '/blog">Blog</a>'
      + '<a href="' + SITE + '/contact">Contact</a>'
      + '<a href="https://driven-vmi-portal.vercel.app">Customer Portal</a>'
      + "</nav>"
      + '<a class="phone" href="tel:+17153867625">Call <b>(715) 386-7625</b></a>'
      + '<a class="btn hdr-cta" href="' + SITE + '/contact">Book a Free Line Walk</a>'
      + '<button class="burger" type="button" aria-label="Menu" aria-expanded="false"><i></i><i></i><i></i></button>'
      + "</div>"
      + '<div class="mnav" id="siteMenu">'
      + '<a href="' + SITE + '/about">About</a>'
      + '<div class="grp">Markets</div><div class="sub">' + menu(markets, false) + "</div>"
      + '<div class="grp">Products</div><div class="sub">' + menu(products, false) + '<a href="' + SITE + '/products">All Products</a></div>'
      + '<div class="grp">Tools</div><div class="sub">' + menu(tools, true) + "</div>"
      + '<a href="' + SITE + '/services">Services</a>'
      + '<a href="' + SITE + '/blog">Blog</a>'
      + '<a href="' + SITE + '/contact">Contact</a>'
      + '<a href="https://driven-vmi-portal.vercel.app">Customer Portal</a>'
      + '<a href="tel:+17153867625">Call <b>(715) 386-7625</b></a>'
      + '<a class="btn" href="' + SITE + '/contact">Book a Free Line Walk</a>'
      + "</div>";
    var burger = header.querySelector(".burger");
    var mnav = header.querySelector(".mnav");
    burger.addEventListener("click", function () {
      var open = mnav.classList.toggle("open");
      burger.setAttribute("aria-expanded", open ? "true" : "false");
    });
    header.querySelectorAll(".dd > button").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var dd = btn.parentNode;
        var open = dd.classList.toggle("open");
        btn.setAttribute("aria-expanded", open ? "true" : "false");
      });
    });
  }

  var main = document.querySelector("main");
  if (main && !main.querySelector(".kicker")) {
    var kicker = document.createElement("p");
    kicker.className = "kicker";
    kicker.textContent = "Packaging tools · River Falls, WI";
    main.insertBefore(kicker, main.firstChild);
  }

  var footer = document.querySelector(".site-foot");
  if (footer) {
    footer.className = "site-foot";
    footer.innerHTML = '<div class="wrap"><div class="ftr-top">'
      + '<div><a class="logo" href="' + SITE + '/"><img src="../assets/logo-navbar-neon-39ff14.png" alt="Driven Solutions"></a>'
      + '<p class="tag">We\'re in the people business.<br><span>Packaging is the tool to get there.</span></p>'
      + "<p>A packaging supplier in River Falls, WI, serving manufacturers and distributors across western Wisconsin, within 35 miles of River Falls. Custom and engineered packaging, stretch film, pallets and VMI, with in-house delivery on our own truck.</p></div>"
      + "<div><h4>Company</h4><ul>"
      + '<li><a href="' + SITE + '/about">About Us</a></li>'
      + '<li><a href="' + SITE + '/products">Products</a></li>'
      + '<li><a href="' + SITE + '/services">Services</a></li>'
      + '<li><a href="' + SITE + '/blog">Blog</a></li>'
      + '<li><a href="' + SITE + '/join-us">Join Us</a></li>'
      + '<li><a href="' + SITE + '/contact">Contact</a></li>'
      + '<li><a href="' + SITE + '/contact">Book a Free Line Walk</a></li>'
      + '<li><a href="' + SITE + '/privacy-policy">Privacy Policy</a></li>'
      + "</ul></div>"
      + "<div><h4>Products</h4><ul>"
      + '<li><a href="' + SITE + '/custom-projects">Custom Packaging Projects</a></li>'
      + '<li><a href="' + SITE + '/custom-films-materials">Custom Films &amp; Materials</a></li>'
      + '<li><a href="' + SITE + '/custom-pallets-gaylords">Custom Pallets &amp; Gaylords</a></li>'
      + '<li><a href="' + SITE + '/stretch-wrap">Stretch Wrap &amp; Film</a></li>'
      + '<li><a href="' + SITE + '/packaging-supplies">Packaging Supplies</a></li>'
      + '<li><a href="' + SITE + '/vendor-managed-inventory">Vendor Managed Inventory</a></li>'
      + "</ul></div>"
      + "<div><h4>Get in touch</h4><ul>"
      + "<li><b>Driven Solutions</b><br>265 Moundview Road, Suite 2<br>River Falls, WI</li>"
      + '<li><b>Phone</b><br><a href="tel:+17153867625">(715) 386-7625</a></li>'
      + '<li><b>Email</b><br><a href="mailto:sales@drivensol.com">sales@drivensol.com</a></li>'
      + '</ul><p><a class="btn" href="' + SITE + '/contact">Book a Free Line Walk</a></p></div>'
      + '</div><div class="ftr-bot"><span>© Driven Solutions. All rights reserved.</span>'
      + '<span><a href="' + SITE + '/privacy-policy">Privacy Policy</a> · <a href="' + SITE + '/terms">Terms of Service</a> · <a href="' + SITE + '/sitemap.xml">Sitemap</a> · River Falls, WI · <a href="' + SITE + '/">drivensol.com</a></span>'
      + "</div></div>";
  }

  rewriteEmbedLinks();
  postHeight();
  if (framed) {
    window.addEventListener("load", postHeight);
    if (window.ResizeObserver) new ResizeObserver(postHeight).observe(document.body);
    else setInterval(postHeight, 800);
  }

  function loadScript(src, next) {
    var s = document.createElement("script");
    s.src = src;
    s.onload = next;
    document.body.appendChild(s);
  }
  function loadMissing(src, next) {
    if (document.querySelector('script[src="' + src + '"]')) { next(); return; }
    loadScript(src, next);
  }
  loadMissing("js/config.js", function () {
    loadMissing("js/lead-gate.js", function () {
      loadScript("js/glossary.js", function () {
        loadScript("js/terms.js", function () {
          loadScript("js/examples.js", function () {
            loadScript("js/buy.js", function () {
              rewriteEmbedLinks();
              postHeight();
            });
          });
        });
      });
    });
  });
})();
