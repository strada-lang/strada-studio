// Main workbench controller for Strada Studio.
(function (global) {
  "use strict";

  const $ = (id) => document.getElementById(id);

  const state = {
    info: {
      workspace: ".",
      strada_ui_dir: "",
      studio_dir: "",
      is_macos: 1,
      completions: [],
      doc_topics: []
    },
    tree: [],
    expanded: new Set(),
    tabs: [], // { path, name, content, savedContent, dirty, isForm, diagList, viewMode }
    activeIdx: -1,
    sidebarView: "explorer", // "explorer" | "search" | "outline" | "syntax"
    bottomTab: "problems",   // "problems" | "output" | "terminal" | "docs"
    bottomCollapsed: false,
    sidebarCollapsed: false,
    settingsOpen: false,
    projectOpen: false,
    vbContext: null,
    applyingHistory: false,
    projectMeta: null,
    importedIconImg: null,
    settingsCat: "all",
    settingsPath: "~/.strada-studio/settings.json",
    settings: {
      theme: "dark",
      font_size: 13,
      tab_size: 4,
      word_wrap: 0,
      keymap: "ide",
      live_check: 1,
      live_check_delay_ms: 550,
      auto_complete: 1,
      signature_help: 1,
      auto_close_brackets: 1,
      default_engine: "libui",
      default_form_width: 520,
      default_form_height: 440,
      default_form_padding: 16,
      include_default_menubar: 1,
      strada_ui_dir: "",
      default_projects_dir: ""
    },
    theme: "dark",
    checkTimer: null,
    outlineTimer: null,
    ac: {
      open: false,
      items: [],
      sel: 0,
      start: 0,
      end: 0
    },
    termHistory: [],
    termHistIdx: -1,
    paletteIdx: 0,
    paletteItems: []
  };

  let keymap = null;
  let designer = null;

  // ------------------------------------------------------------------
  // Helpers
  // ------------------------------------------------------------------
  function esc(s) {
    return global.StradaLang ? global.StradaLang.escHtml(s) : String(s || "");
  }

  function joinPath(base, name) {
    if (!base || base === "/") return (base || "") + name;
    return base.replace(/\/+$/, "") + "/" + name.replace(/^\/+/, "");
  }

  function activeTab() {
    if (state.activeIdx < 0 || state.activeIdx >= state.tabs.length) return null;
    return state.tabs[state.activeIdx];
  }

  function setStatus(msg) {
    $("st-msg").textContent = msg || "Ready";
  }

  function appendOutput(text, clearFirst) {
    const out = $("panel-output-pre");
    if (clearFirst) out.textContent = "";
    if (!text) return;
    out.textContent += (out.textContent && !out.textContent.endsWith("\n") ? "\n" : "") + text;
    out.scrollTop = out.scrollHeight;
  }

  function switchBottomTab(name) {
    state.bottomTab = name;
    state.bottomCollapsed = false;
    $("center-pane").classList.remove("bottom-collapsed");
    document.querySelectorAll(".panel-tab").forEach((b) => {
      b.classList.toggle("active", b.dataset.panel === name);
    });
    ["problems", "output", "terminal", "docs"].forEach((p) => {
      $("pane-" + p).classList.toggle("hidden", p !== name);
    });
    if (name === "terminal") {
      setTimeout(() => $("term-input").focus(), 20);
    }
  }

  // ------------------------------------------------------------------
  // Theme & Layout Toggles
  // ------------------------------------------------------------------
  function setTheme(theme) {
    state.theme = theme === "light" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", state.theme);
    $("theme-btn").textContent = state.theme === "light" ? "☾ Dark" : "☀ Light";
    try { localStorage.setItem("strada_studio_theme", state.theme); } catch (_) {}
  }

  function toggleSidebarView(view) {
    if (state.sidebarView === view && !state.sidebarCollapsed) {
      state.sidebarCollapsed = true;
    } else {
      state.sidebarCollapsed = false;
      state.sidebarView = view;
    }
    $("workbench").classList.toggle("sidebar-collapsed", state.sidebarCollapsed);
    document.querySelectorAll(".act-btn[data-side]").forEach((b) => {
      b.classList.toggle("active", !state.sidebarCollapsed && b.dataset.side === state.sidebarView);
    });
    const titles = { explorer: "Explorer", search: "Search", outline: "Outline", syntax: "Syntax Helper" };
    $("sidebar-title").textContent = titles[state.sidebarView] || "Explorer";
    ["explorer", "search", "outline", "syntax"].forEach((v) => {
      $("side-" + v).classList.toggle("hidden", v !== state.sidebarView);
    });
    if (state.sidebarView === "search") {
      setTimeout(() => $("search-input").focus(), 20);
    }
    if (state.sidebarView === "outline") {
      refreshOutline();
    }
    if (state.sidebarView === "syntax") {
      renderSyntaxHelper();
    }
  }

  // ------------------------------------------------------------------
  // File Tree & Workspace
  // ------------------------------------------------------------------
  async function loadWorkspace(root) {
    setStatus("Loading workspace...");
    const res = await window.fs_open_workspace(root);
    if (!res || !res.ok) {
      setStatus("Failed to open folder: " + root);
      return;
    }
    state.info.workspace = res.root;
    state.tree = res.tree || [];
    state.expanded.clear();
    // Auto-expand first-level src/ and ui/ directories
    state.tree.forEach((n) => {
      if (n.is_dir && (n.name === "src" || n.name === "ui" || n.name === "t")) {
        state.expanded.add(n.path);
      }
    });
    $("ws-name").textContent = res.name || res.root;
    $("term-cwd").textContent = res.name || ".";
    if (window.studio_set_title) {
      window.studio_set_title("Strada Studio — " + (res.name || res.root));
    }
    renderTree();
    setStatus("Opened " + res.root);
  }

  function fileBadge(node) {
    if (node.is_dir) return "";
    if (node.name.endsWith(".sform.json")) return '<span class="tree-badge" style="color:var(--teal);">FORM</span>';
    if (node.ext === ".strada") return '<span class="tree-badge" style="color:var(--tok-fn);">.strada</span>';
    if (node.name === "Makefile") return '<span class="tree-badge">make</span>';
    return "";
  }

  function renderTreeNodes(nodes, depth, container) {
    const tab = activeTab();
    nodes.forEach((node) => {
      const row = document.createElement("div");
      row.className = "tree-row" + (tab && tab.path === node.path ? " selected" : "");
      row.style.paddingLeft = (10 + depth * 14) + "px";
      const isOpen = state.expanded.has(node.path);
      const ico = node.is_dir ? (isOpen ? "▾" : "▸") : (node.name.endsWith(".sform.json") ? "◈" : "📄");
      row.innerHTML =
        '<span class="tree-icon">' + ico + "</span>" +
        '<span style="overflow:hidden;text-overflow:ellipsis;">' + esc(node.name) + "</span>" +
        fileBadge(node);

      row.addEventListener("click", () => {
        if (node.is_dir) {
          if (isOpen) state.expanded.delete(node.path);
          else state.expanded.add(node.path);
          renderTree();
        } else {
          openFile(node.path);
        }
      });

      row.addEventListener("contextmenu", (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        const items = [];
        if (!node.is_dir) {
          items.push({ label: "Open File", run: () => openFile(node.path) });
        } else {
          items.push({
            label: isOpen ? "Collapse Folder" : "Expand Folder",
            run: () => {
              if (isOpen) state.expanded.delete(node.path);
              else state.expanded.add(node.path);
              renderTree();
            }
          });
        }
        items.push({ label: "New File...", run: () => promptNewFile() });
        items.push({ label: "New Folder...", run: () => promptNewFolder() });
        items.push({ sep: true });
        items.push({
          label: "Delete " + node.name,
          danger: true,
          run: () => { if (confirm("Delete " + node.name + "?")) deleteEntry(node.path); }
        });
        showContextMenu(ev.clientX, ev.clientY, items);
      });

      container.appendChild(row);
      if (node.is_dir && isOpen && Array.isArray(node.children)) {
        renderTreeNodes(node.children, depth + 1, container);
      }
    });
  }

  function renderTree() {
    const container = $("tree-container");
    container.innerHTML = "";
    if (!state.tree || state.tree.length === 0) {
      container.innerHTML = '<div style="padding:12px;color:var(--text-faint);font-size:12px;">Empty folder. Click + to create a file or New Project.</div>';
      return;
    }
    renderTreeNodes(state.tree, 0, container);
  }

  async function refreshTree() {
    const res = await window.fs_tree(state.info.workspace, 4);
    if (res && res.ok) {
      state.tree = res.tree || [];
      renderTree();
    }
  }

  async function deleteEntry(path) {
    const res = await window.fs_delete(path);
    if (res && res.ok) {
      const idx = state.tabs.findIndex((t) => t.path === path);
      if (idx >= 0) closeTab(idx, true);
      await refreshTree();
      setStatus("Deleted " + path);
    } else {
      setStatus("Delete failed (directories must be empty).");
    }
  }

  // ------------------------------------------------------------------
  // Tabs & Opening / Saving Files
  // ------------------------------------------------------------------
  async function openFile(path, targetLine) {
    const existing = state.tabs.findIndex((t) => t.path === path);
    if (existing >= 0) {
      activateTab(existing);
      if (targetLine) jumpToLine(targetLine);
      return;
    }
    const res = await window.fs_read(path);
    if (!res || !res.ok) {
      setStatus("Cannot read " + path + (res && res.error ? ": " + res.error : ""));
      return;
    }
    const isForm = path.endsWith(".sform.json");
    const initText = res.content || "";
    state.tabs.push({
      path: res.path,
      name: res.name,
      content: initText,
      savedContent: initText,
      dirty: false,
      isForm,
      viewMode: isForm ? "designer" : "code",
      history: global.UndoHistory ? new global.UndoHistory(initText, 0, 0) : null,
      diagList: []
    });
    activateTab(state.tabs.length - 1);
    if (targetLine && !isForm) jumpToLine(targetLine);
  }

  function activateTab(idx) {
    state.settingsOpen = false;
    state.projectOpen = false;
    if (idx < 0 || idx >= state.tabs.length) {
      state.activeIdx = -1;
      renderTabs();
      renderStage();
      return;
    }
    state.activeIdx = idx;
    const tab = state.tabs[idx];
    if (tab.history) tab.history.breakGroup();
    if (tab.isForm && tab.viewMode === "designer" && designer) {
      designer.loadForm(tab.content, tab.path);
    } else {
      $("code-input").value = tab.content;
    }
    renderTabs();
    renderTree();
    renderStage();
    renderProblems();
    if (!tab.isForm) {
      renderEditor();
      updateCursorTelemetry();
      scheduleCheck(100);
      refreshOutline();
    }
    setStatus("Opened " + tab.name);
  }

  function closeTab(idx, force) {
    const tab = state.tabs[idx];
    if (!tab) return;
    if (tab.dirty && !force) {
      if (!confirm("Discard unsaved changes to " + tab.name + "?")) return;
    }
    state.tabs.splice(idx, 1);
    if (state.tabs.length === 0) {
      activateTab(-1);
    } else {
      const next = Math.min(idx, state.tabs.length - 1);
      activateTab(next);
    }
  }

  async function saveTab(idx) {
    const i = idx !== undefined ? idx : state.activeIdx;
    const tab = state.tabs[i];
    if (!tab) return false;
    if (tab.isForm && tab.viewMode === "designer" && designer) {
      tab.content = designer.toJSON();
    }
    const res = await window.fs_write(tab.path, tab.content);
    if (res && res.ok) {
      tab.savedContent = tab.content;
      tab.dirty = false;
      if (tab.history) tab.history.breakGroup();
      if (tab.isForm && designer && window.form_sync_files) {
        let hText = "";
        const hPathGuess = formHandlersPathFor(tab.path, designer.form);
        const openH = state.tabs.find((t) => t.path === hPathGuess);
        if (openH) {
          if (openH.dirty) {
            await window.fs_write(openH.path, openH.content);
            openH.savedContent = openH.content;
            openH.dirty = false;
          }
          hText = openH.content;
        } else if (window.form_handlers_load) {
          const hl = await window.form_handlers_load(tab.path, designer.form);
          if (hl && hl.ok) hText = hl.content || "";
        }
        const sres = await window.form_sync_files(tab.path, designer.form, hText);
        if (sres && sres.ok) {
          updateOpenTabContent(sres.ui_path, sres.code || "");
          await refreshTree();
        }
      } else if (!tab.isForm && tab.name.endsWith("Handlers.strada")) {
        const matchingForm = findMatchingFormForHandlers(tab.path);
        if (matchingForm) {
          await syncFormPairFromHandlers(tab.path, tab.content, matchingForm);
          await refreshTree();
        }
      }
      renderTabs();
      setStatus("Saved " + tab.name);
      if (tab.path.endsWith(".strada")) {
        await runCheckNow();
        await refreshOutline();
      }
      return true;
    }
    setStatus("Save failed: " + (res && res.error ? res.error : tab.path));
    return false;
  }

  async function saveAll() {
    for (let i = 0; i < state.tabs.length; i++) {
      if (state.tabs[i].dirty) await saveTab(i);
    }
  }

  function renderTabs() {
    const bar = $("tabs-bar");
    bar.innerHTML = "";
    state.tabs.forEach((tab, idx) => {
      const el = document.createElement("div");
      el.className = "tab" + (idx === state.activeIdx ? " active" : "");
      el.title = tab.path;
      const ico = tab.isForm ? "◈" : (tab.name.endsWith(".strada") ? "⚡" : "📄");
      el.innerHTML =
        "<span>" + ico + "</span>" +
        "<span>" + esc(tab.name) + "</span>" +
        (tab.dirty ? '<span class="dirty-dot" title="Unsaved"></span>' : "") +
        '<span class="tab-close" title="Close">×</span>';
      el.addEventListener("click", (ev) => {
        if (ev.target.classList.contains("tab-close")) {
          ev.stopPropagation();
          closeTab(idx);
        } else {
          activateTab(idx);
        }
      });
      bar.appendChild(el);
    });
  }

  function renderStage() {
    const tab = activeTab();
    const empty = $("empty-stage");
    const codeStage = $("code-stage");
    const desStage = $("designer-stage");
    const setStage = $("settings-stage");
    const projStage = $("project-stage");
    const subbar = $("editor-subbar");
    const vbBar = $("editor-vb-bar");

    if (state.settingsOpen) {
      empty.classList.add("hidden");
      codeStage.classList.add("hidden");
      desStage.classList.add("hidden");
      projStage.classList.add("hidden");
      subbar.classList.add("hidden");
      if (vbBar) vbBar.classList.add("hidden");
      setStage.classList.remove("hidden");
      $("settings-act-btn").classList.add("active");
      $("project-act-btn").classList.remove("active");
      return;
    }
    setStage.classList.add("hidden");
    $("settings-act-btn").classList.remove("active");

    if (state.projectOpen) {
      empty.classList.add("hidden");
      codeStage.classList.add("hidden");
      desStage.classList.add("hidden");
      subbar.classList.add("hidden");
      if (vbBar) vbBar.classList.add("hidden");
      projStage.classList.remove("hidden");
      $("project-act-btn").classList.add("active");
      return;
    }
    projStage.classList.add("hidden");
    $("project-act-btn").classList.remove("active");

    if (!tab) {
      empty.classList.remove("hidden");
      codeStage.classList.add("hidden");
      desStage.classList.add("hidden");
      subbar.classList.add("hidden");
      if (vbBar) vbBar.classList.add("hidden");
      $("st-cursor").textContent = "Ln 1, Col 1";
      return;
    }

    empty.classList.add("hidden");
    subbar.classList.remove("hidden");
    $("active-path-label").textContent = tab.path;

    const formToggle = $("toggle-form-source-btn");
    const backBtn = $("back-to-form-btn");
    const matchingForm = (!tab.isForm && tab.name.endsWith("Handlers.strada")) ? findMatchingFormForHandlers(tab.path) : "";
    if (backBtn) {
      backBtn.classList.toggle("hidden", !matchingForm);
    }
    if (tab.isForm) {
      formToggle.classList.remove("hidden");
      formToggle.textContent = tab.viewMode === "designer" ? "{ } Edit JSON" : "◈ Form Designer";
    } else {
      formToggle.classList.add("hidden");
    }

    if (tab.isForm && tab.viewMode === "designer") {
      codeStage.classList.add("hidden");
      desStage.classList.remove("hidden");
      if (vbBar) vbBar.classList.add("hidden");
    } else {
      desStage.classList.add("hidden");
      codeStage.classList.remove("hidden");
      syncEditorVbBar(tab, matchingForm);
    }
  }

  function editorLineHeight() {
    const fs = Number((state.settings && state.settings.font_size) || 13);
    return Math.max(16, Math.round(fs * 1.615));
  }

  // ------------------------------------------------------------------
  // Visual Code Editor, Syntax Highlighting, Diagnostics & Hints
  // ------------------------------------------------------------------
  function getCursorLineCol() {
    const ta = $("code-input");
    const pos = ta.selectionStart || 0;
    const before = ta.value.slice(0, pos);
    const lines = before.split("\n");
    return { line: lines.length, col: lines[lines.length - 1].length + 1, pos };
  }

  function jumpToLine(lineNum) {
    state.settingsOpen = false;
    renderStage();
    const ta = $("code-input");
    const lines = ta.value.split("\n");
    const target = Math.max(1, Math.min(lines.length, lineNum));
    let offset = 0;
    for (let i = 0; i < target - 1; i++) offset += lines[i].length + 1;
    ta.focus();
    ta.setSelectionRange(offset, offset);
    const scroller = $("editor-scroll");
    scroller.scrollTop = Math.max(0, (target - 5) * editorLineHeight());
    renderEditor();
    updateCursorTelemetry();
  }

  function buildDiagMap(diagList) {
    const map = {};
    (diagList || []).forEach((d) => {
      if (!d.line) return;
      const cur = map[d.line];
      if (!cur || (d.severity === "error" && cur.severity !== "error")) {
        map[d.line] = { severity: d.severity || "error", message: d.message || "" };
      }
    });
    return map;
  }

  function renderEditor() {
    const tab = activeTab();
    if (!tab || (tab.isForm && tab.viewMode === "designer")) return;

    const ta = $("code-input");
    const backdrop = $("code-backdrop");
    const gutter = $("code-gutter");
    const text = ta.value;
    const { line } = getCursorLineCol();
    const diagMap = buildDiagMap(tab.diagList);

    const isStrada = tab.path.endsWith(".strada");
    let html;
    if (isStrada) {
      try {
        html = global.StradaLang.highlightStrada(text, line, diagMap);
      } catch (_) {
        html = global.StradaLang.highlightPlain(text, line);
      }
    } else {
      html = global.StradaLang.highlightPlain(text, line);
    }

    backdrop.innerHTML = html + "\n";

    const lineCount = text.split("\n").length;
    let gHtml = "";
    for (let i = 1; i <= lineCount; i++) {
      const d = diagMap[i];
      let cls = "gutter-line";
      if (i === line) cls += " active";
      if (d) cls += d.severity === "warning" ? " has-warn" : " has-err";
      const title = d ? ' title="' + esc(d.message) + '"' : "";
      gHtml += '<div class="' + cls + '"' + title + ">" + i + "</div>";
    }
    gutter.innerHTML = gHtml;

    // Keep textarea sized cleanly to content so scrolling uses .editor-scroll smoothly
    ta.style.height = "auto";
    const h = Math.max($("editor-scroll").clientHeight, backdrop.scrollHeight + 40);
    const w = Math.max($("editor-scroll").clientWidth, backdrop.scrollWidth + 40);
    ta.style.height = h + "px";
    ta.style.width = w + "px";
    gutter.scrollTop = $("editor-scroll").scrollTop;
  }

  async function updateCursorTelemetry() {
    const tab = activeTab();
    if (!tab || (tab.isForm && tab.viewMode === "designer")) return;
    const ta = $("code-input");
    const { line, col, pos } = getCursorLineCol();
    $("st-cursor").textContent = "Ln " + line + ", Col " + col;

    // Show diagnostic hint if current line has one, otherwise hover signature hint
    const diag = (tab.diagList || []).find((d) => d.line === line);
    if (diag) {
      $("hint-banner").textContent = "⚠ Line " + line + ": " + diag.message;
      $("hint-banner").style.color = diag.severity === "warning" ? "var(--amber)" : "var(--red)";
      return;
    }

    $("hint-banner").style.color = "var(--teal)";
    const sym = extractSymbolAt(ta.value, pos);
    if (!sym) {
      $("hint-banner").textContent = "Strada Studio · Ctrl/Cmd+Space for completions";
      return;
    }
    const info = await window.code_hover(sym);
    if (info && info.found) {
      $("hint-banner").textContent = info.label + (info.signature ? "  " + info.signature : "") + (info.doc ? " — " + info.doc : "");
    } else {
      $("hint-banner").textContent = sym;
    }
  }

  function extractSymbolAt(text, pos) {
    let a = pos;
    let b = pos;
    while (a > 0 && /[A-Za-z0-9_:]/.test(text[a - 1])) a--;
    while (b < text.length && /[A-Za-z0-9_:]/.test(text[b])) b++;
    const word = text.slice(a, b);
    return word && word.length >= 2 ? word : "";
  }

  // ------------------------------------------------------------------
  // Document-Aware IntelliSense, Signature Helper & Syntax Helper
  // ------------------------------------------------------------------
  const STRADA_SNIPPETS = [
    { label: "func", kind: "snippet", detail: "func name(args) ret { ... }", doc: "Declare a Strada function.", insert: "func my_fn(str $arg) void {\n    \n}" },
    { label: "if", kind: "snippet", detail: "if ($cond) { ... }", doc: "Conditional branch.", insert: "if ($cond) {\n    \n}" },
    { label: "elsif", kind: "snippet", detail: "elsif ($cond) { ... }", doc: "Strada elsif branch (note spelling: elsif).", insert: "elsif ($cond) {\n    \n}" },
    { label: "for", kind: "snippet", detail: "for (my int $i = 0; $i < $n; $i = $i + 1)", doc: "C-style loop (prefer for-index on arrayrefs).", insert: "for (my int $i = 0; $i < $n; $i = $i + 1) {\n    \n}" },
    { label: "foreach", kind: "snippet", detail: "foreach my str $x (@arr) { ... }", doc: "Iterate over an @array.", insert: "foreach my str $item (@list) {\n    \n}" },
    { label: "try", kind: "snippet", detail: "try { ... } catch ($e) { ... }", doc: "Exception handling block.", insert: "try {\n    \n} catch ($err) {\n    say(\"Error: \" . $err);\n}" },
    { label: "package", kind: "snippet", detail: "package Name; version \"1.0.0\";", doc: "Declare a Strada package/class.", insert: "package MyPkg;\nversion \"1.0.0\";\n" },
    { label: "libui_app", kind: "snippet", detail: "Starter libui window", doc: "Minimal libui-ng native window template.", insert: "use libui;\n\nfunc main() int {\n    libui::init_or_die();\n    my int $win = libui::new_window(\"App\", 480, 320, 0);\n    libui::window_on_closing($win, func (int $w) int { libui::quit(); return 1; });\n    libui::control_show($win);\n    libui::run();\n    libui::uninit();\n    return 0;\n}" },
    { label: "gtk4_app", kind: "snippet", detail: "Starter GTK 4 application", doc: "Minimal GTK 4 GtkApplication window template.", insert: "use gtk4;\n\nfunc main() int {\n    my int $app = gtk4::application_new(\"org.strada.app\", gtk4::APP_FLAGS_NON_UNIQUE());\n    gtk4::application_on_activate($app, func (int $a) void {\n        my int $win = gtk4::application_window_new($a);\n        gtk4::window_set_title($win, \"GTK 4 App\");\n        gtk4::window_present($win);\n    });\n    my int $rc = gtk4::application_run($app);\n    gtk4::object_unref($app);\n    return $rc;\n}" },
    { label: "webview_app", kind: "snippet", detail: "Starter WebView desktop window", doc: "Minimal HTML/JS + Strada bridge desktop app.", insert: "use WebView;\n\nfunc main() int {\n    my int $w = WebView::create(1);\n    WebView::set_title($w, \"Strada WebView\");\n    WebView::set_size($w, 800, 600, WebView::HINT_NONE());\n    WebView::set_html($w, \"<h1>Hello Strada!</h1>\");\n    WebView::run($w);\n    WebView::destroy($w);\n    return 0;\n}" }
  ];

  function extractLocalSymbols(text) {
    const out = [];
    const seen = new Set();
    const lines = String(text || "").split("\n");
    for (let i = 0; i < lines.length; i++) {
      const ln = lines[i];
      const fnM = ln.match(/^\s*(?:async\s+|extern\s+|private\s+)?(?:func|fn)\s+([A-Za-z_][A-Za-z0-9_]*)\s*\(([^)]*)\)\s*([A-Za-z0-9_<>:]*)/);
      if (fnM && !seen.has(fnM[1])) {
        seen.add(fnM[1]);
        const sig = fnM[1] + "(" + fnM[2].trim() + ") " + (fnM[3] || "void");
        out.push({
          label: fnM[1],
          kind: "local-fn",
          detail: sig,
          doc: "Defined on line " + (i + 1),
          insert: fnM[1] + "("
        });
      }
      const varRe = /\b(?:my|our|has(?:\s+(?:ro|rw))?)\s+([A-Za-z0-9_<>]+)\s+([\$\@\%][A-Za-z_][A-Za-z0-9_]*)/g;
      let m;
      while ((m = varRe.exec(ln)) !== null) {
        if (!seen.has(m[2])) {
          seen.add(m[2]);
          out.push({
            label: m[2],
            kind: "local-var",
            detail: m[1] + " " + m[2],
            doc: "Local variable (line " + (i + 1) + ")",
            insert: m[2]
          });
        }
      }
    }
    return out;
  }

  function getWordPrefixBeforeCursor() {
    const ta = $("code-input");
    const pos = ta.selectionStart || 0;
    let a = pos;
    while (a > 0 && /[A-Za-z0-9_:$@%]/.test(ta.value[a - 1])) a--;
    return { prefix: ta.value.slice(a, pos), start: a, end: pos };
  }

  function maybeOpenAutocomplete(force) {
    if (!force && state.settings && Number(state.settings.auto_complete) === 0) {
      closeAutocomplete();
      return;
    }
    const tab = activeTab();
    if (!tab || !tab.path.endsWith(".strada") || tab.isForm || state.settingsOpen) {
      closeAutocomplete();
      return;
    }
    if (keymap && keymap.mode === "vim" && keymap.vimState !== "INSERT" && !force) {
      closeAutocomplete();
      return;
    }
    const { prefix, start, end } = getWordPrefixBeforeCursor();
    const isSigilStart = /^[\$@%]/.test(prefix);
    if (!force && prefix.length < 2 && !prefix.endsWith("::") && !isSigilStart) {
      closeAutocomplete();
      return;
    }
    const q = prefix.toLowerCase();
    const locals = extractLocalSymbols($("code-input").value);
    const catalog = locals.concat(STRADA_SNIPPETS).concat(state.info.completions || []);
    const seenLabels = new Set();
    const scored = [];

    catalog.forEach((c) => {
      if (!c || !c.label || seenLabels.has(c.label)) return;
      const lc = c.label.toLowerCase();
      let rank = -1;
      if (!q) rank = 2;
      else if (lc.startsWith(q)) rank = c.kind && c.kind.startsWith("local") ? 0 : 1;
      else if (lc.includes(q)) rank = c.kind && c.kind.startsWith("local") ? 2 : 3;
      if (rank >= 0) {
        seenLabels.add(c.label);
        scored.push({ rank, item: c });
      }
    });

    scored.sort((a, b) => a.rank - b.rank || a.item.label.localeCompare(b.item.label));
    const matches = scored.slice(0, 14).map((s) => s.item);

    if (matches.length === 0) {
      closeAutocomplete();
      return;
    }
    state.ac = { open: true, items: matches, sel: 0, start, end };
    renderAutocomplete();
  }

  function closeAutocomplete() {
    state.ac.open = false;
    $("ac-popup").classList.add("hidden");
  }

  function renderAutocomplete() {
    const pop = $("ac-popup");
    if (!state.ac.open || state.ac.items.length === 0) {
      pop.classList.add("hidden");
      return;
    }
    const { line, col } = getCursorLineCol();
    const scroller = $("editor-scroll");
    const rect = scroller.getBoundingClientRect();
    const lh = editorLineHeight();
    const charW = ((state.settings && state.settings.font_size) || 13) * 0.6;
    const x = Math.min(window.innerWidth - 395, Math.max(rect.left + 16, rect.left + 16 + (col - 1) * charW - scroller.scrollLeft));
    const y = Math.min(window.innerHeight - 260, Math.max(48, rect.top + 12 + line * lh - scroller.scrollTop));

    pop.style.left = x + "px";
    pop.style.top = y + "px";
    pop.innerHTML = "";
    state.ac.items.forEach((item, idx) => {
      const row = document.createElement("div");
      row.className = "ac-item" + (idx === state.ac.sel ? " selected" : "");
      row.innerHTML =
        '<div class="ac-top"><span class="ac-label">' + esc(item.label) + '</span><span class="ac-kind">' + esc(item.kind || "") + "</span></div>" +
        (item.detail ? '<div class="ac-detail">' + esc(item.detail) + "</div>" : "") +
        (item.doc ? '<div class="ac-doc">' + esc(item.doc) + "</div>" : "");
      row.addEventListener("mousedown", (ev) => {
        ev.preventDefault();
        acceptAutocomplete(idx);
      });
      pop.appendChild(row);
    });
    pop.classList.remove("hidden");
  }

  function closeSignatureHelp() {
    $("sig-popup").classList.add("hidden");
  }

  function updateSignatureHelp() {
    const pop = $("sig-popup");
    if (state.settings && Number(state.settings.signature_help) === 0) {
      closeSignatureHelp();
      return;
    }
    const tab = activeTab();
    if (!tab || !tab.path.endsWith(".strada") || tab.isForm || state.settingsOpen) {
      closeSignatureHelp();
      return;
    }
    const ta = $("code-input");
    const text = ta.value;
    const pos = ta.selectionStart || 0;

    // Walk backward from cursor to find enclosing open function call '('
    let depth = 0;
    let commas = 0;
    let openParen = -1;
    let inStr = false;
    for (let i = pos - 1; i >= 0 && i >= pos - 600; i--) {
      const ch = text[i];
      if (ch === '"' && text[i - 1] !== "\\") { inStr = !inStr; continue; }
      if (inStr) continue;
      if (ch === ")" || ch === "]") depth++;
      else if (ch === "(") {
        if (depth === 0) { openParen = i; break; }
        depth--;
      } else if (ch === "," && depth === 0) {
        commas++;
      } else if ((ch === ";" || ch === "{") && depth === 0) {
        break;
      }
    }
    if (openParen <= 0) { closeSignatureHelp(); return; }

    let endFn = openParen;
    while (endFn > 0 && /\s/.test(text[endFn - 1])) endFn--;
    let startFn = endFn;
    while (startFn > 0 && /[A-Za-z0-9_:]/.test(text[startFn - 1])) startFn--;
    const fnName = text.slice(startFn, endFn);
    if (!fnName) { closeSignatureHelp(); return; }

    const locals = extractLocalSymbols(text);
    const match = locals.find((c) => c.label === fnName && c.kind === "local-fn") ||
                  (state.info.completions || []).find((c) => c.label === fnName);
    if (!match || !match.detail || match.detail.indexOf("(") < 0) {
      closeSignatureHelp();
      return;
    }

    const sig = match.detail;
    const pOpen = sig.indexOf("(");
    const pClose = sig.lastIndexOf(")");
    if (pOpen < 0 || pClose < pOpen) { closeSignatureHelp(); return; }
    const head = sig.slice(0, pOpen + 1);
    const paramsRaw = sig.slice(pOpen + 1, pClose).trim();
    const tail = sig.slice(pClose);
    const params = paramsRaw ? paramsRaw.split(/\s*,\s*/) : [];
    const paramsHtml = params.length === 0
      ? '<span class="sig-param">void</span>'
      : params.map((p, idx) =>
          '<span class="sig-param' + (idx === commas ? " active" : "") + '">' + esc(p) + "</span>"
        ).join(", ");

    pop.innerHTML =
      '<div class="sig-hdr">' + esc(head) + paramsHtml + esc(tail) + "</div>" +
      (match.doc ? '<div class="sig-doc">' + esc(match.doc) + "</div>" : "");

    const { line, col } = getCursorLineCol();
    const scroller = $("editor-scroll");
    const rect = scroller.getBoundingClientRect();
    const lh = editorLineHeight();
    const charW = ((state.settings && state.settings.font_size) || 13) * 0.6;
    const x = Math.min(window.innerWidth - 530, Math.max(rect.left + 16, rect.left + 16 + (col - 1) * charW - scroller.scrollLeft));
    const y = Math.max(46, rect.top + 8 + (line - 1) * lh - scroller.scrollTop - 46);
    pop.style.left = x + "px";
    pop.style.top = y + "px";
    pop.classList.remove("hidden");
  }

  const SYNTAX_CARDS = [
    { title: "Variables & Sigils", desc: "Strong scalar, array, and hash declarations", code: "my int $count = 0;\nmy str $name = \"Strada\";\nmy array @items = (\"a\", \"b\");\nmy hash %map = (\"k\" => 1);" },
    { title: "Functions & Closures", desc: "Typed parameters, return type, and anonymous closures", code: "func add(int $a, int $b) int {\n    return $a + $b;\n}\nmy scalar $cb = func (str $s) void { say($s); };" },
    { title: "Branches & Loops", desc: "Notice elsif spelling and indexed arrayref loops", code: "if ($x > 0) {\n    say(\"pos\");\n} elsif ($x == 0) {\n    say(\"zero\");\n}\nfor (my int $i = 0; $i < size($arr); $i = $i + 1) {\n    say($arr->[$i]);\n}" },
    { title: "Hashes, JSON & Strings", desc: "Concatenation uses . ; hash keys use ->{}", code: "use JSON;\nmy str $s = \"hi \" . $name;\nmy str $j = JSON::encode({ \"ok\" => 1, \"msg\" => $s });\nmy scalar $obj = JSON::decode($j);" },
    { title: "Exceptions & Regex", desc: "try/catch error handling and =~ matching", code: "try {\n    if ($line =~ /^func\\s+(\\w+)/) {\n        say(\"Found func: \" . $1);\n    }\n} catch ($err) {\n    say(\"Caught: \" . $err);\n}" },
    { title: "libui Menu + Button", desc: "Native OS menubar must precede new_window(..., 1)", code: "my int $m = libui::new_menu(\"File\");\nmy int $mi = libui::menu_append_item($m, \"Run\");\nlibui::menu_item_on_clicked($mi, func (int $i, int $w) void { say(\"Run\"); });\nmy int $win = libui::new_window(\"App\", 500, 360, 1);" },
    { title: "GTK 4 Hover & Click Events", desc: "Attach enter/leave hover & click gestures to any widget", code: "gtk4::widget_on_hover_enter($btn, func (int $w, num $x, num $y) void {\n    say(\"Pointer entered!\");\n});\ngtk4::widget_on_click($btn, 3, func (int $w, int $np, num $x, num $y) void {\n    say(\"Right clicked!\");\n});" },
    { title: "WebView Menu & RPC", desc: "macOS native menubar + JS/Strada synchronous RPC", code: "WebView::bind_sync($w, \"ping\", func (str $req) str { return \"\\\"pong\\\"\"; });\nWebView::set_menu($w, \"MyApp\", \\@menus, func (str $act) void {\n    say(\"Menu: \" . $act);\n});" }
  ];

  function renderSyntaxHelper() {
    const q = ($("syntax-filter").value || "").trim().toLowerCase();
    const box = $("syntax-cards");
    box.innerHTML = "";
    SYNTAX_CARDS.filter((c) => {
      if (!q) return true;
      return c.title.toLowerCase().includes(q) || c.desc.toLowerCase().includes(q) || c.code.toLowerCase().includes(q);
    }).forEach((c) => {
      const card = document.createElement("div");
      card.className = "syn-card";
      card.innerHTML =
        '<div class="syn-card-hdr"><span>' + esc(c.title) + '</span><button type="button" class="tb-btn syn-ins-btn" style="padding:2px 7px;font-size:10.5px;">Insert</button></div>' +
        '<div class="syn-desc">' + esc(c.desc) + "</div>" +
        '<pre class="syn-pre">' + esc(c.code) + "</pre>";
      card.querySelector(".syn-ins-btn").addEventListener("click", () => {
        const tab = activeTab();
        if (!tab || tab.isForm || state.settingsOpen) {
          setStatus("Open a .strada file in the editor to insert snippet.");
          return;
        }
        const ta = $("code-input");
        const s = ta.selectionStart || 0;
        const e = ta.selectionEnd || s;
        ta.value = ta.value.slice(0, s) + c.code + ta.value.slice(e);
        const np = s + c.code.length;
        ta.focus();
        ta.setSelectionRange(np, np);
        handleCodeChanged();
      });
      box.appendChild(card);
    });
  }

  function acceptAutocomplete(idx) {
    const item = state.ac.items[idx !== undefined ? idx : state.ac.sel];
    if (!item) return;
    const ta = $("code-input");
    const v = ta.value;
    const insert = item.insert || item.label;
    const before = v.slice(0, state.ac.start);
    const after = v.slice(state.ac.end);
    ta.value = before + insert + after;
    const nextPos = before.length + insert.length;
    ta.setSelectionRange(nextPos, nextPos);
    closeAutocomplete();
    handleCodeChanged();
    updateSignatureHelp();
    ta.focus();
  }

  // ------------------------------------------------------------------
  // Live Check, Outline, Build & Run
  // ------------------------------------------------------------------
  function scheduleCheck(delay) {
    clearTimeout(state.checkTimer);
    if (state.settings && Number(state.settings.live_check) === 0) return;
    const ms = delay !== undefined ? delay : Number((state.settings && state.settings.live_check_delay_ms) || 550);
    state.checkTimer = setTimeout(() => runCheckNow(), ms);
  }

  async function runCheckNow() {
    const tab = activeTab();
    if (!tab || !tab.path.endsWith(".strada") || tab.isForm) return;
    const res = await window.code_check(tab.path, tab.content);
    if (!res) return;
    tab.diagList = res.diagnostics || [];
    renderEditor();
    renderProblems();
  }

  function renderProblems() {
    const tab = activeTab();
    const list = tab ? (tab.diagList || []) : [];
    $("prob-count").textContent = String(list.length);
    const wrap = $("pane-problems");
    wrap.innerHTML = "";
    if (list.length === 0) {
      wrap.innerHTML = '<div style="color:var(--text-faint);font-size:12px;">No syntax or type diagnostics in active file.</div>';
      return;
    }
    list.forEach((d) => {
      const row = document.createElement("div");
      row.className = "diag-row";
      row.innerHTML =
        '<span class="diag-sev ' + esc(d.severity || "error") + '">' + esc(d.severity || "error") + "</span>" +
        '<span style="color:var(--text-dim);">Ln ' + (d.line || 1) + "</span>" +
        "<span>" + esc(d.message || "") + "</span>";
      row.addEventListener("click", () => {
        if (d.line) jumpToLine(d.line);
      });
      wrap.appendChild(row);
    });
  }

  async function refreshOutline() {
    const tab = activeTab();
    const box = $("outline-list");
    if (!tab || !tab.path.endsWith(".strada") || tab.isForm) {
      box.innerHTML = '<div style="padding:12px;color:var(--text-faint);font-size:12px;">Open a .strada file to inspect symbols.</div>';
      return;
    }
    const res = await window.code_outline(tab.content);
    const syms = (res && res.symbols) || [];
    box.innerHTML = "";
    if (syms.length === 0) {
      box.innerHTML = '<div style="padding:12px;color:var(--text-faint);font-size:12px;">No symbols found.</div>';
      return;
    }
    syms.forEach((s) => {
      const el = document.createElement("div");
      el.className = "outline-item";
      el.innerHTML =
        '<span class="sym-pill sym-' + esc(s.kind) + '">' + esc(s.kind) + "</span>" +
        '<span style="overflow:hidden;text-overflow:ellipsis;">' + esc(s.name) + "</span>" +
        '<span style="margin-left:auto;color:var(--text-faint);font-size:11px;">:' + s.line + "</span>";
      el.addEventListener("click", () => jumpToLine(s.line));
      box.appendChild(el);
    });
  }

  function selectedEngine() {
    return $("engine-select").value || "";
  }

  async function runBuild(alsoRun) {
    const tab = activeTab();
    if (!tab) {
      setStatus("Open a .strada file or Form Designer first.");
      return;
    }
    if (tab.isForm) {
      await runDesignerPreview();
      return;
    }
    if (tab.dirty) await saveTab();

    let targetPath = tab.path;
    let eng = selectedEngine();
    let targetLabel = tab.name;

    if (tab.name.endsWith("Handlers.strada")) {
      const matchingForm = findMatchingFormForHandlers(tab.path);
      if (matchingForm) {
        const synced = await syncFormPairFromHandlers(tab.path, tab.content, matchingForm);
        if (synced && synced.sres && synced.sres.ui_path) {
          targetPath = synced.sres.ui_path;
          targetLabel = synced.sres.ui_path.replace(/^.*\//, "");
          if (synced.formObj && synced.formObj.engine) eng = synced.formObj.engine;
        }
      }
    }

    switchBottomTab("output");
    appendOutput((alsoRun ? "=== Build & Run: " : "=== Build: ") + targetLabel + " ===", true);
    setStatus(alsoRun ? "Building & running..." : "Building...");

    const res = alsoRun
      ? await window.code_run(targetPath, eng)
      : await window.code_build(targetPath, eng);

    if (!res) {
      appendOutput("RPC error calling compiler.");
      return;
    }
    appendOutput("Engine: " + (res.engine || "auto"));
    if (res.output) appendOutput(res.output);
    if (res.ok) {
      setStatus((alsoRun ? "Launched " : "Built ") + (res.binary || targetLabel));
    } else {
      setStatus("Build failed (exit " + res.code + ")");
      await runCheckNow();
    }
  }

  // ------------------------------------------------------------------
  // Form Designer & Visual Basic Code-Behind Navigation
  // ------------------------------------------------------------------
  function ensureTabHistory(tab) {
    if (!tab) return null;
    if (!tab.history && global.UndoHistory) {
      tab.history = new global.UndoHistory(tab.content || "", 0, 0);
    }
    return tab.history || null;
  }

  function updateOpenTabContent(filePath, newContent) {
    if (!filePath) return;
    const t = state.tabs.find((x) => x.path === filePath);
    if (t) {
      t.content = newContent;
      t.savedContent = newContent;
      t.dirty = false;
      const hist = ensureTabHistory(t);
      if (hist) hist.record(newContent, 0, 0, "programmatic");
      if (activeTab() === t && !t.isForm) {
        $("code-input").value = newContent;
        renderEditor();
        refreshOutline();
      }
      renderTabs();
    }
  }

  function formHandlersPathFor(formPath, formObj) {
    const dir = String(formPath || "").replace(/\/[^/]+$/, "");
    let base = (formObj && formObj.name) ? String(formObj.name).replace(/[^A-Za-z0-9_]/g, "") : "";
    if (!base) {
      base = String(formPath || "").replace(/^.*\//, "").replace(/\.sform\.json$/, "").replace(/[^A-Za-z0-9_]/g, "") || "MainForm";
    }
    return joinPath(dir || state.info.workspace, base + "Handlers.strada");
  }

  async function readFormObjForPath(formPath) {
    if (!formPath) return null;
    const openFormTab = state.tabs.find((t) => t.path === formPath);
    if (openFormTab) {
      if (openFormTab.isForm && openFormTab.viewMode === "designer" && designer && designer.formPath === formPath) {
        return designer.form;
      }
      try { return JSON.parse(openFormTab.content); } catch (_) {}
    }
    const r = await window.fs_read(formPath);
    if (r && r.ok && r.content) {
      try { return JSON.parse(r.content); } catch (_) {}
    }
    return null;
  }

  async function flushOpenHandlersTab(handlersPath) {
    if (!handlersPath) return "";
    const openH = state.tabs.find((t) => t.path === handlersPath);
    if (!openH) return "";
    if (openH.dirty) {
      await window.fs_write(openH.path, openH.content);
      openH.savedContent = openH.content;
      openH.dirty = false;
      renderTabs();
    }
    return openH.content || "";
  }

  async function syncFormPairFromHandlers(handlersPath, handlersContent, formPath) {
    const formObj = await readFormObjForPath(formPath);
    if (!formObj || !window.form_sync_files) return null;
    const sres = await window.form_sync_files(formPath, formObj, handlersContent || "");
    if (sres && sres.ok) {
      updateOpenTabContent(sres.ui_path, sres.code || "");
    }
    return { sres, formObj };
  }

  function findMatchingFormForHandlers(handlersPath) {
    const dir = handlersPath.replace(/\/[^/]+$/, "");
    const base = handlersPath.replace(/^.*\//, "").replace(/Handlers\.strada$/, "");
    const cand = joinPath(dir, base + ".sform.json");
    const inTab = state.tabs.find((t) => t.path === cand);
    if (inTab) return cand;
    const walk = (nodes) => {
      for (const n of nodes || []) {
        if (!n.is_dir && n.path === cand) return cand;
        if (n.is_dir && n.children) {
          const hit = walk(n.children);
          if (hit) return hit;
        }
      }
      return "";
    };
    return walk(state.tree);
  }

  async function syncEditorVbBar(tab, formPath) {
    const vbBar = $("editor-vb-bar");
    if (!vbBar) return;
    if (!tab || tab.isForm || !formPath) {
      state.vbContext = null;
      vbBar.classList.add("hidden");
      return;
    }
    const formObj = await readFormObjForPath(formPath);
    if (!formObj) {
      state.vbContext = null;
      vbBar.classList.add("hidden");
      return;
    }
    // Check tab still active after async read
    if (activeTab() !== tab) return;

    state.vbContext = { formPath, formObj, handlersPath: tab.path };
    $("ed-vb-form-name").textContent = formObj.name || "Form";

    const objSel = $("ed-vb-obj");
    const prevObj = objSel.value;
    const esc = global.StradaLang.escHtml;
    let opts = "";
    (formObj.widgets || []).forEach((w) => {
      opts += '<option value="' + esc(w.id) + '">' + esc(w.id + " (" + w.type + ")") + "</option>";
    });
    (formObj.menubar || []).forEach((m, mi) => {
      (m.items || []).forEach((it, ii) => {
        if (it.type === "separator" || it.type === "quit") return;
        opts += '<option value="menu:' + mi + ":" + ii + '">' +
          esc("Menu: " + (m.title || "Menu") + " → " + (it.label || "Item")) + "</option>";
      });
    });
    objSel.innerHTML = opts || '<option value="">(No form controls)</option>';
    if (prevObj && Array.from(objSel.options).some((o) => o.value === prevObj)) {
      objSel.value = prevObj;
    } else if (designer && designer.formPath === formPath && designer.form && designer.form.widgets[designer.selectedIndex]) {
      objSel.value = designer.form.widgets[designer.selectedIndex].id;
    }
    if (state.vbSelectionHint && state.vbSelectionHint.obj && Array.from(objSel.options).some((o) => o.value === state.vbSelectionHint.obj)) {
      objSel.value = state.vbSelectionHint.obj;
    }

    populateVbEventOptions();
    if (state.vbSelectionHint && state.vbSelectionHint.ev && $("ed-vb-ev")) {
      const evSel = $("ed-vb-ev");
      if (Array.from(evSel.options).some((o) => o.value === state.vbSelectionHint.ev)) {
        evSel.value = state.vbSelectionHint.ev;
      }
    }
    state.vbSelectionHint = null;
    vbBar.classList.remove("hidden");
  }

  function populateVbEventOptions() {
    const evSel = $("ed-vb-ev");
    const objSel = $("ed-vb-obj");
    if (!evSel || !objSel || !state.vbContext || !state.vbContext.formObj) return;

    const formObj = state.vbContext.formObj;
    const objKey = objSel.value;
    const esc = global.StradaLang.escHtml;
    const meta = global.FormEventMeta || {
      EVENT_SPECS: [{ key: "onClick", label: "Click / Activate" }],
      defaultEventForType: () => "onClick"
    };

    if (objKey.startsWith("menu:")) {
      const parts = objKey.split(":");
      const m = (formObj.menubar || [])[parseInt(parts[1], 10)];
      const it = m && (m.items || [])[parseInt(parts[2], 10)];
      const bound = it && String(it.onClick || "").trim();
      evSel.innerHTML = '<option value="onClick">' +
        esc((bound ? "● " : "○ ") + "onClick" + (bound ? " — " + bound : " — Menu Activate")) +
        "</option>";
      return;
    }

    const w = (formObj.widgets || []).find((x) => x.id === objKey);
    const evMap = (w && w.events && typeof w.events === "object") ? Object.assign({}, w.events) : {};
    if (w && w.onClick && !evMap.onClick) evMap.onClick = w.onClick;

    const prevEv = evSel.value;
    evSel.innerHTML = meta.EVENT_SPECS.map((s) => {
      const bound = String(evMap[s.key] || "").trim();
      const label = (bound ? "● " : "○ ") + s.key + (bound ? " (" + bound + ")" : " — " + s.label);
      return '<option value="' + esc(s.key) + '">' + esc(label) + "</option>";
    }).join("");

    if (prevEv && Array.from(evSel.options).some((o) => o.value === prevEv)) {
      evSel.value = prevEv;
    } else if (w) {
      evSel.value = meta.defaultEventForType(w.type);
    }
  }

  async function jumpOrAddVbEvent() {
    const tab = activeTab();
    if (!tab || !state.vbContext || !state.vbContext.formObj) return;
    const { formPath, formObj } = state.vbContext;
    const objKey = $("ed-vb-obj").value;
    const evName = $("ed-vb-ev").value || "onClick";
    if (!objKey) return;

    const sanitize = (global.FormEventMeta && global.FormEventMeta.sanitizeIdent)
      || ((s, fb) => String(s || "").replace(/[^A-Za-z0-9_]/g, "_") || fb || "item");

    let fnName = "";
    let widLabel = "";

    if (objKey.startsWith("menu:")) {
      const parts = objKey.split(":");
      const mi = parseInt(parts[1], 10);
      const ii = parseInt(parts[2], 10);
      const m = (formObj.menubar || [])[mi];
      const it = m && (m.items || [])[ii];
      if (!m || !it) return;
      const curVal = String(it.onClick || "").trim();
      const base = it.action || ((m.title || "menu") + "_" + (it.label || ii));
      fnName = /^[A-Za-z_][A-Za-z0-9_]*$/.test(curVal) ? curVal : ("on_menu_" + sanitize(base, "item"));
      it.onClick = fnName;
      widLabel = "menu_" + (it.label || "item");
    } else {
      const w = (formObj.widgets || []).find((x) => x.id === objKey);
      if (!w) return;
      if (!w.events || typeof w.events !== "object") w.events = {};
      const curVal = String(w.events[evName] || "").trim();
      fnName = /^[A-Za-z_][A-Za-z0-9_]*$/.test(curVal)
        ? curVal
        : ("on_" + sanitize(w.id, "widget") + "_" + sanitize(evName, "onClick"));
      w.events[evName] = fnName;
      if (evName === "onClick") w.onClick = fnName;
      widLabel = w.id;
    }

    // Flush current full-editor buffer before appending handler stub
    tab.content = $("code-input").value;
    await window.fs_write(tab.path, tab.content);
    tab.savedContent = tab.content;
    tab.dirty = false;

    // Persist updated event binding in .sform.json and sync any open form tab
    const formJson = JSON.stringify(formObj, null, 2);
    await window.fs_write(formPath, formJson);
    const openFormTab = state.tabs.find((t) => t.path === formPath);
    if (openFormTab) {
      openFormTab.content = formJson;
      openFormTab.savedContent = formJson;
      openFormTab.dirty = false;
      if (designer && designer.formPath === formPath) {
        designer.form = JSON.parse(formJson);
      }
    }

    const res = await window.form_ensure_handler(formPath, formObj, fnName, widLabel, evName);
    if (res && res.ok) {
      await window.form_sync_files(formPath, formObj, res.content || "");
      tab.content = res.content || "";
      tab.savedContent = tab.content;
      tab.dirty = false;
      $("code-input").value = tab.content;
      renderTabs();
      populateVbEventOptions();
      jumpToLine(res.line || 1);
      await runCheckNow();
      await refreshOutline();
      setStatus((res.created ? "Created handler " : "Editing handler ") + fnName + "(scalar $ctx)");
    }
  }

  async function openFormHandlerInFullEditor(formObj, formPath, evSpec) {
    const fpath = formPath || joinPath(state.info.workspace, ((formObj && formObj.name) || "MainForm") + ".sform.json");
    const formJson = JSON.stringify(formObj, null, 2);

    const formTab = state.tabs.find((t) => t.path === fpath);
    if (formTab) {
      formTab.content = formJson;
      formTab.savedContent = formJson;
      formTab.dirty = false;
    }
    await window.fs_write(fpath, formJson);

    const hPath = formHandlersPathFor(fpath, formObj);
    await flushOpenHandlersTab(hPath);

    const res = await window.form_ensure_handler(fpath, formObj, evSpec.fnName, evSpec.wid, evSpec.ev);
    if (!res || !res.ok) {
      setStatus("Could not open handler: " + (evSpec.fnName || ""));
      return;
    }

    const sres = await window.form_sync_files(fpath, formObj, res.content || "");
    await refreshTree();
    if (sres && sres.ok) updateOpenTabContent(sres.ui_path, sres.code || "");

    state.vbSelectionHint = evSpec.kind === "widget"
      ? { obj: evSpec.wid, ev: evSpec.ev }
      : null;

    updateOpenTabContent(res.path, res.content || "");
    await openFile(res.path, res.line || 1);
    renderTabs();
    setStatus((res.created ? "Created handler " : "Editing handler ") + evSpec.fnName + "(scalar $ctx)");
  }

  async function openFormCodeInFullEditor(formObj, formPath) {
    const fpath = formPath || joinPath(state.info.workspace, ((formObj && formObj.name) || "MainForm") + ".sform.json");
    const formJson = JSON.stringify(formObj, null, 2);

    const formTab = state.tabs.find((t) => t.path === fpath);
    if (formTab) {
      formTab.content = formJson;
      formTab.savedContent = formJson;
      formTab.dirty = false;
    }
    await window.fs_write(fpath, formJson);

    const hPath = formHandlersPathFor(fpath, formObj);
    let hContent = await flushOpenHandlersTab(hPath);
    if (!hContent && window.form_handlers_load) {
      const hl = await window.form_handlers_load(fpath, formObj);
      if (hl && hl.ok) hContent = hl.content || "";
    }

    const sres = await window.form_sync_files(fpath, formObj, hContent);
    await refreshTree();
    if (sres && sres.ok) updateOpenTabContent(sres.ui_path, sres.code || "");

    await openFile(hPath, 1);
    renderTabs();
    $("code-input").focus();
    setStatus("Editing " + hPath.replace(/^.*\//, "") + " (Shift+F7 to return to Form Designer)");
  }

  async function switchFromHandlersToForm() {
    const tab = activeTab();
    if (!tab || tab.isForm) return;
    const fpath = findMatchingFormForHandlers(tab.path);
    if (!fpath) return;
    if (tab.dirty) await saveTab();
    await openFile(fpath);
    const ft = activeTab();
    if (ft && ft.isForm) {
      ft.viewMode = "designer";
      if (designer) designer.loadForm(ft.content, ft.path);
      renderStage();
    }
  }

  function initDesigner() {
    designer = new global.FormDesigner({
      onDirty: () => {
        const tab = activeTab();
        if (tab && tab.isForm) {
          tab.content = designer.toJSON();
          tab.dirty = tab.content !== tab.savedContent;
          renderTabs();
        }
      },
      onSave: () => saveTab(),
      onStatus: (msg) => setStatus(msg),
      onEditEvent: async (form, formPath, evSpec) => {
        await openFormHandlerInFullEditor(form, formPath, evSpec);
      },
      onViewCode: async (form, formPath) => {
        await openFormCodeInFullEditor(form, formPath);
      },
      onExportStrada: async (form) => {
        const tab = activeTab();
        const fpath = (tab && tab.isForm) ? tab.path : joinPath(state.info.workspace, (form.name || "MainForm") + ".sform.json");
        if (tab && tab.isForm) {
          tab.content = designer.toJSON();
          await window.fs_write(tab.path, tab.content);
          tab.savedContent = tab.content;
          tab.dirty = false;
          renderTabs();
        }
        const hPath = formHandlersPathFor(fpath, form);
        let hText = await flushOpenHandlersTab(hPath);
        if (!hText && window.form_handlers_load) {
          const hl = await window.form_handlers_load(fpath, form);
          if (hl && hl.ok) hText = hl.content || "";
        }
        const sres = await window.form_sync_files(fpath, form, hText);
        await refreshTree();
        if (sres && sres.ok) {
          updateOpenTabContent(sres.ui_path, sres.code || "");
          setStatus("Saved & synced " + sres.handlers_path + " & " + sres.ui_path);
        }
      },
      onRunPreview: async (form, code) => {
        await runDesignerPreview(form, code);
      }
    });
  }

  async function runDesignerPreview(formArg, codeArg) {
    const form = formArg || (designer && designer.form);
    if (!form) return;
    const tab = activeTab();
    const fpath = (tab && tab.isForm) ? tab.path : joinPath(state.info.workspace, (form.name || "MainForm") + ".sform.json");
    if (tab && tab.isForm) {
      tab.content = designer.toJSON();
      await window.fs_write(tab.path, tab.content);
      tab.savedContent = tab.content;
      tab.dirty = false;
      renderTabs();
    }
    const hPath = formHandlersPathFor(fpath, form);
    let hText = await flushOpenHandlersTab(hPath);
    if (!hText && window.form_handlers_load) {
      const hl = await window.form_handlers_load(fpath, form);
      if (hl && hl.ok) hText = hl.content || "";
    }
    const sres = await window.form_sync_files(fpath, form, hText);
    await refreshTree();
    if (sres && sres.ok) updateOpenTabContent(sres.ui_path, sres.code || "");
    const runPath = (sres && sres.ui_path) || joinPath(state.info.workspace, (form.name || "MainForm") + ".strada");

    switchBottomTab("output");
    appendOutput("=== Build & Run Form [" + form.engine + "]: " + runPath + " ===", true);
    setStatus("Compiling & launching " + form.engine + " app...");
    const res = await window.code_run(runPath, form.engine);
    if (res && res.output) appendOutput(res.output);
    if (res && res.ok) {
      setStatus("Launched " + form.engine + " app: " + (res.binary || ""));
    } else {
      setStatus("Build failed (check Output panel).");
    }
  }

  async function openNewForm() {
    const defEng = (state.settings && state.settings.default_engine) || "libui";
    const selEng = selectedEngine();
    const eng = (selEng && selEng !== "cli") ? selEng : defEng;
    const formObj = global.createDefaultForm(eng);
    if (state.settings) {
      formObj.width = Number(state.settings.default_form_width) || 520;
      formObj.height = Number(state.settings.default_form_height) || 440;
      formObj.padding = Number(state.settings.default_form_padding ?? 16);
      if (Number(state.settings.include_default_menubar) === 0) {
        formObj.menubar = [];
      }
    }
    state.settingsOpen = false;
    let idx = 1;
    let targetPath = joinPath(state.info.workspace, "MainForm.sform.json");
    const existingNames = new Set(state.tabs.map((t) => t.path));
    while (existingNames.has(targetPath)) {
      idx++;
      targetPath = joinPath(state.info.workspace, "Form" + idx + ".sform.json");
      formObj.name = "Form" + idx;
    }
    const json = JSON.stringify(formObj, null, 2);
    await window.fs_write(targetPath, json);
    await refreshTree();
    await openFile(targetPath);
  }

  // ------------------------------------------------------------------
  // Persistent Settings Page
  // ------------------------------------------------------------------
  const SETTING_SCHEMA = [
    { key: "theme", cat: "appearance", title: "Color Theme", sub: "Switch between VS Code/Xcode Dark and Light themes.", type: "select", options: [["dark", "Dark (Default)"], ["light", "Light"]] },
    { key: "font_size", cat: "appearance", title: "Editor Font Size (px)", sub: "Monospace font size used in the Strada code editor and gutter.", type: "number", min: 10, max: 26 },
    { key: "tab_size", cat: "editor", title: "Tab Width", sub: "Number of columns rendered per tab stop.", type: "number", min: 2, max: 8 },
    { key: "word_wrap", cat: "editor", title: "Word Wrap", sub: "Wrap long lines within the editor viewport.", type: "checkbox" },
    { key: "keymap", cat: "editor", title: "Default Keymap Mode", sub: "Editing mode active in the code editor (IDE, Vi/Vim, or Emacs).", type: "select", options: [["ide", "Standard IDE"], ["vim", "Vi / Vim Modal"], ["emacs", "Emacs"]] },
    { key: "auto_complete", cat: "editor", title: "Auto-Suggest (IntelliSense)", sub: "Automatically suggest Strada keywords, locals, functions, and UI APIs as you type.", type: "checkbox" },
    { key: "signature_help", cat: "editor", title: "Call-Site Signature Helper", sub: "Show floating parameter hints inside function call parentheses.", type: "checkbox" },
    { key: "auto_close_brackets", cat: "editor", title: "Auto-Close Brackets & Quotes", sub: "Automatically pair (), [], {}, and \"\" when typing in IDE or Vim Insert mode.", type: "checkbox" },
    { key: "live_check", cat: "editor", title: "Live strada --check Diagnostics", sub: "Continuously run syntax & type checks in the background.", type: "checkbox" },
    { key: "live_check_delay_ms", cat: "editor", title: "Live Check Delay (ms)", sub: "Debounce delay in milliseconds after typing stops.", type: "number", min: 150, max: 3000 },
    { key: "default_engine", cat: "designer", title: "Default Form UI Engine", sub: "Default strada-ui backend selected for new forms and projects.", type: "select", options: [["libui", "libui-ng (Native Desktop)"], ["gtk4", "GTK 4"], ["webview", "WebView (HTML/CSS/JS)"], ["mobile", "Mobile (iOS & Android)"]] },
    { key: "default_form_width", cat: "designer", title: "Default Form Width (px)", sub: "Initial window width when creating a new Form Designer file.", type: "number", min: 240, max: 1920 },
    { key: "default_form_height", cat: "designer", title: "Default Form Height (px)", sub: "Initial window height when creating a new Form Designer file.", type: "number", min: 200, max: 1400 },
    { key: "default_form_padding", cat: "designer", title: "Default Form Padding (px)", sub: "Outer window padding / widget spacing in new forms.", type: "number", min: 0, max: 48 },
    { key: "include_default_menubar", cat: "designer", title: "Include Starter Menubar in New Forms", sub: "Pre-populate File / Edit / Help menubar in newly created visual forms.", type: "checkbox" },
    { key: "strada_ui_dir", cat: "toolchain", title: "strada-ui Kit Path", sub: "Filesystem path to your strada-ui repository (libui, gtk4, webview, mobile).", type: "text" },
    { key: "default_projects_dir", cat: "toolchain", title: "Default Projects Directory", sub: "Default parent directory in the New Project wizard.", type: "text" }
  ];

  function applySettings(cfg) {
    if (!cfg || typeof cfg !== "object") return;
    state.settings = Object.assign({}, state.settings, cfg);
    const fs = Math.max(10, Math.min(26, Number(state.settings.font_size) || 13));
    const lh = editorLineHeight();
    const ts = Math.max(2, Math.min(8, Number(state.settings.tab_size) || 4));
    document.documentElement.style.setProperty("--editor-font-size", fs + "px");
    document.documentElement.style.setProperty("--editor-line-height", lh + "px");
    document.documentElement.style.setProperty("--editor-tab-size", String(ts));
    $("code-stage").classList.toggle("word-wrap", Number(state.settings.word_wrap) === 1);

    if (state.settings.theme === "light" || state.settings.theme === "dark") {
      setTheme(state.settings.theme);
    }
    if (state.settings.keymap === "ide" || state.settings.keymap === "vim" || state.settings.keymap === "emacs") {
      setKeymap(state.settings.keymap);
    }
    if ($("engine-select") && state.settings.default_engine && !$("engine-select").value) {
      $("engine-select").value = state.settings.default_engine;
    }
    renderEditor();
  }

  function renderSettings() {
    const q = ($("settings-filter").value || "").trim().toLowerCase();
    const cat = state.settingsCat || "all";
    $("settings-path").textContent = state.settingsPath || "~/.strada-studio/settings.json";
    document.querySelectorAll("#settings-cats .settings-cat").forEach((b) => {
      b.classList.toggle("active", b.dataset.cat === cat);
    });

    const body = $("settings-body");
    body.innerHTML = "";
    SETTING_SCHEMA.filter((s) => {
      if (cat !== "all" && s.cat !== cat) return false;
      if (!q) return true;
      return s.title.toLowerCase().includes(q) || s.sub.toLowerCase().includes(q) || s.key.toLowerCase().includes(q);
    }).forEach((s) => {
      const card = document.createElement("div");
      card.className = "setting-card";
      const val = state.settings[s.key];
      let ctrlHtml = "";
      if (s.type === "select") {
        ctrlHtml = '<select id="set-' + s.key + '">' +
          s.options.map(([ov, ol]) => '<option value="' + esc(ov) + '"' + (String(val) === ov ? " selected" : "") + ">" + esc(ol) + "</option>").join("") +
          "</select>";
      } else if (s.type === "checkbox") {
        ctrlHtml = '<input id="set-' + s.key + '" type="checkbox"' + (Number(val) ? " checked" : "") + ">";
      } else if (s.type === "number") {
        ctrlHtml = '<input id="set-' + s.key + '" type="number" min="' + (s.min ?? 0) + '" max="' + (s.max ?? 9999) + '" value="' + Number(val ?? 0) + '">';
      } else {
        ctrlHtml = '<input id="set-' + s.key + '" type="text" value="' + esc(String(val ?? "")) + '">';
      }
      card.innerHTML =
        '<div class="setting-info"><div class="setting-title">' + esc(s.title) + '</div><div class="setting-sub">' + esc(s.sub) + "</div></div>" +
        '<div class="setting-ctrl">' + ctrlHtml + "</div>";
      body.appendChild(card);

      const inp = $("set-" + s.key);
      if (inp) {
        const onUpdate = () => {
          if (s.type === "checkbox") state.settings[s.key] = inp.checked ? 1 : 0;
          else if (s.type === "number") state.settings[s.key] = parseInt(inp.value, 10) || 0;
          else state.settings[s.key] = inp.value;
          applySettings(state.settings);
        };
        inp.addEventListener(s.type === "select" || s.type === "checkbox" ? "change" : "input", onUpdate);
      }
    });
  }

  function openSettings() {
    state.settingsOpen = true;
    state.projectOpen = false;
    closeAutocomplete();
    closeSignatureHelp();
    renderStage();
    renderSettings();
    setStatus("Editing Settings");
  }

  function closeSettings() {
    state.settingsOpen = false;
    renderStage();
    setStatus("Ready");
  }

  // ------------------------------------------------------------------
  // Project Identity & Visual App Icon Studio
  // ------------------------------------------------------------------
  function drawIconToCanvas(canvas) {
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    const shape = ($("pm-shape") && $("pm-shape").value) || "squircle";
    const bg1 = ($("pm-bg1") && $("pm-bg1").value) || "#ff6a52";
    const bg2 = ($("pm-bg2") && $("pm-bg2").value) || "#7c3aed";
    const fg = ($("pm-fg") && $("pm-fg").value) || "#ffffff";
    const glyph = (($("pm-glyph") && $("pm-glyph").value) || "S").trim() || "S";

    const pad = shape === "square" ? 0 : Math.round(w * 0.08);
    const x = pad;
    const y = pad;
    const bw = w - pad * 2;
    const bh = h - pad * 2;
    const r = shape === "squircle" ? bw * 0.225 : (shape === "rounded" ? bw * 0.14 : (shape === "circle" ? bw / 2 : 0));

    ctx.save();
    ctx.beginPath();
    if (shape === "circle") {
      ctx.arc(w / 2, h / 2, bw / 2, 0, Math.PI * 2);
    } else if (r > 0 && ctx.roundRect) {
      ctx.roundRect(x, y, bw, bh, r);
    } else if (r > 0) {
      ctx.moveTo(x + r, y);
      ctx.lineTo(x + bw - r, y);
      ctx.quadraticCurveTo(x + bw, y, x + bw, y + r);
      ctx.lineTo(x + bw, y + bh - r);
      ctx.quadraticCurveTo(x + bw, y + bh, x + bw - r, y + bh);
      ctx.lineTo(x + r, y + bh);
      ctx.quadraticCurveTo(x, y + bh, x, y + bh - r);
      ctx.lineTo(x, y + r);
      ctx.quadraticCurveTo(x, y, x + r, y);
    } else {
      ctx.rect(x, y, bw, bh);
    }
    ctx.closePath();
    ctx.clip();

    if (state.importedIconImg) {
      ctx.drawImage(state.importedIconImg, x, y, bw, bh);
    } else {
      const grad = ctx.createLinearGradient(x, y, x + bw, y + bh);
      grad.addColorStop(0, bg1);
      grad.addColorStop(1, bg2);
      ctx.fillStyle = grad;
      ctx.fillRect(x, y, bw, bh);

      ctx.strokeStyle = "rgba(255,255,255,0.22)";
      ctx.lineWidth = Math.max(2, Math.round(w * 0.015));
      ctx.stroke();

      ctx.fillStyle = fg;
      const fontPx = Math.round(bw * (glyph.length > 2 ? 0.34 : (glyph.length === 2 ? 0.44 : 0.56)));
      ctx.font = "800 " + fontPx + "px -apple-system, BlinkMacSystemFont, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(glyph, w / 2, h / 2 + fontPx * 0.04);
    }
    ctx.restore();
  }

  function renderIconPreview() {
    drawIconToCanvas($("icon-preview-canvas"));
  }

  function readProjectFormMeta() {
    const m = Object.assign({}, state.projectMeta || {});
    m.name = $("pm-name").value.trim() || "StradaApp";
    m.bundle_id = $("pm-bundle").value.trim() || "org.strada.app";
    m.version = $("pm-ver").value.trim() || "1.0.0";
    m.engine = $("pm-engine").value || "libui";
    m.main_file = $("pm-main").value.trim() || "src/main.strada";
    m.icon = $("pm-icon-path").value.trim() || "assets/AppIcon.png";
    m.author = $("pm-author").value.trim();
    m.copyright = $("pm-copy").value.trim();
    m.icon_glyph = $("pm-glyph").value;
    m.icon_shape = $("pm-shape").value;
    m.icon_bg1 = $("pm-bg1").value;
    m.icon_bg2 = $("pm-bg2").value;
    m.icon_fg = $("pm-fg").value;
    return m;
  }

  async function openProjectSettings() {
    state.projectOpen = true;
    state.settingsOpen = false;
    closeAutocomplete();
    closeSignatureHelp();
    renderStage();
    const res = await window.project_meta_get(state.info.workspace);
    if (res && res.ok && res.meta) {
      const m = res.meta;
      state.projectMeta = m;
      $("pm-name").value = m.name || "";
      $("pm-bundle").value = m.bundle_id || "";
      $("pm-ver").value = m.version || "1.0.0";
      $("pm-engine").value = m.engine || "libui";
      $("pm-main").value = m.main_file || "src/main.strada";
      $("pm-icon-path").value = m.icon || "assets/AppIcon.png";
      $("pm-author").value = m.author || "";
      $("pm-copy").value = m.copyright || "";
      $("pm-glyph").value = m.icon_glyph || "S";
      $("pm-shape").value = m.icon_shape || "squircle";
      $("pm-bg1").value = m.icon_bg1 || "#ff6a52";
      $("pm-bg2").value = m.icon_bg2 || "#7c3aed";
      $("pm-fg").value = m.icon_fg || "#ffffff";
      $("pm-icon-status").textContent = m.icns ? ("Configured icon: " + m.icon + " / " + m.icns) : "";
    }
    renderIconPreview();
    setStatus("Project Identity & App Icon Studio");
  }

  function closeProjectSettings() {
    state.projectOpen = false;
    renderStage();
    setStatus("Ready");
  }

  async function saveProjectMeta() {
    const m = readProjectFormMeta();
    const res = await window.project_meta_save(state.info.workspace, m);
    if (res && res.ok) {
      state.projectMeta = res.meta;
      await refreshTree();
      setStatus("Saved " + res.path);
      $("pm-icon-status").textContent = "Saved strada-project.json";
    } else {
      setStatus("Failed to save project metadata.");
    }
  }

  async function generateAndSaveProjectIcon() {
    const off = document.createElement("canvas");
    off.width = 512;
    off.height = 512;
    drawIconToCanvas(off);
    const dataUrl = off.toDataURL("image/png");
    const b64 = dataUrl.replace(/^data:image\/png;base64,/, "");
    const rel = $("pm-icon-path").value.trim() || "assets/AppIcon.png";
    await window.project_meta_save(state.info.workspace, readProjectFormMeta());
    const res = await window.project_save_icon(state.info.workspace, b64, rel);
    if (res && res.ok) {
      state.projectMeta = res.meta || state.projectMeta;
      await refreshTree();
      const msg = res.has_icns
        ? "Saved PNG + macOS .icns icon: " + res.png_path
        : "Saved PNG icon: " + res.png_path;
      $("pm-icon-status").textContent = msg;
      setStatus(msg);
    } else {
      $("pm-icon-status").textContent = "Icon save failed: " + ((res && res.error) || "unknown error");
    }
  }

  async function buildProjectBundle() {
    await saveProjectMeta();
    switchBottomTab("output");
    appendOutput("=== Build macOS .app Bundle: " + state.info.workspace + " ===", true);
    setStatus("Bundling macOS .app with icon...");
    const res = await window.project_build_bundle(state.info.workspace);
    if (res && res.output) appendOutput(res.output);
    await refreshTree();
    setStatus(res && res.ok ? ("Bundled " + res.app_path) : "macOS bundle failed");
  }

  async function saveSettings() {
    const res = await window.settings_save(state.settings);
    if (res && res.ok) {
      applySettings(res.settings || state.settings);
      if (res.path) state.settingsPath = res.path;
      $("settings-path").textContent = state.settingsPath;
      setStatus("Saved settings to " + state.settingsPath);
    } else {
      setStatus("Failed to save settings: " + ((res && res.error) || "unknown error"));
    }
  }

  async function resetSettings() {
    const res = await window.settings_reset();
    if (res && res.ok && res.settings) {
      applySettings(res.settings);
      renderSettings();
      setStatus("Reset settings to defaults");
    }
  }

  // ------------------------------------------------------------------
  // Search, Terminal, Docs, Find Bar, Modals, Command Palette
  // ------------------------------------------------------------------
  async function runWorkspaceSearch() {
    const q = $("search-input").value.trim();
    const out = $("search-results");
    if (!q) { out.innerHTML = ""; return; }
    out.innerHTML = '<div style="padding:10px;color:var(--text-faint);">Searching...</div>';
    const res = await window.fs_search(state.info.workspace, q);
    const hits = (res && res.matches) || [];
    out.innerHTML = "";
    if (hits.length === 0) {
      out.innerHTML = '<div style="padding:10px;color:var(--text-faint);">No matches.</div>';
      return;
    }
    hits.forEach((h) => {
      const el = document.createElement("div");
      el.className = "search-hit";
      el.innerHTML =
        '<div class="search-hit-file">' + esc(h.rel || h.path) + ":" + h.line + "</div>" +
        '<div class="search-hit-text">' + esc(h.text) + "</div>";
      el.addEventListener("click", () => openFile(h.path, h.line));
      out.appendChild(el);
    });
  }

  async function execTerminal() {
    const inp = $("term-input");
    const cmd = inp.value.trim();
    if (!cmd) return;
    inp.value = "";
    state.termHistory.unshift(cmd);
    state.termHistIdx = -1;
    const out = $("term-out");
    out.textContent += "$ " + cmd + "\n";
    const res = await window.term_exec(state.info.workspace, cmd);
    if (res && res.output) out.textContent += res.output + "\n";
    out.scrollTop = out.scrollHeight;
  }

  function renderDocTopics() {
    const list = $("docs-list");
    list.innerHTML = "";
    (state.info.doc_topics || []).forEach((t, idx) => {
      const el = document.createElement("div");
      el.className = "docs-topic" + (idx === 0 ? " active" : "");
      el.textContent = t;
      el.addEventListener("click", async () => {
        document.querySelectorAll(".docs-topic").forEach((d) => d.classList.remove("active"));
        el.classList.add("active");
        const res = await window.docs_get(t);
        $("docs-view").textContent = (res && res.text) || "No documentation returned.";
      });
      list.appendChild(el);
    });
    if ((state.info.doc_topics || []).length > 0) {
      window.docs_get(state.info.doc_topics[0]).then((res) => {
        $("docs-view").textContent = (res && res.text) || "";
      });
    }
  }

  function findNextInEditor(backward) {
    const q = $("find-input").value;
    if (!q) return;
    const ta = $("code-input");
    const v = ta.value;
    const start = backward ? Math.max(0, (ta.selectionStart || 0) - 1) : (ta.selectionEnd || 0);
    let idx = backward ? v.lastIndexOf(q, start) : v.indexOf(q, start);
    if (idx < 0) idx = backward ? v.lastIndexOf(q) : v.indexOf(q);
    if (idx >= 0) {
      ta.focus();
      ta.setSelectionRange(idx, idx + q.length);
      renderEditor();
      updateCursorTelemetry();
    } else {
      setStatus("Not found: " + q);
    }
  }

  function replaceInEditor(all) {
    const q = $("find-input").value;
    const rep = $("replace-input").value;
    if (!q) return;
    const ta = $("code-input");
    const v = ta.value;
    if (all) {
      ta.value = v.split(q).join(rep);
      handleCodeChanged();
      setStatus("Replaced all occurrences of " + q);
    } else {
      const sel = v.slice(ta.selectionStart, ta.selectionEnd);
      if (sel === q) {
        ta.value = v.slice(0, ta.selectionStart) + rep + v.slice(ta.selectionEnd);
        const p = ta.selectionStart + rep.length;
        ta.setSelectionRange(p, p);
        handleCodeChanged();
      }
      findNextInEditor(false);
    }
  }

  // Command Palette
  const COMMANDS = [
    { label: "File: New Strada File...", key: "", run: () => promptNewFile() },
    { label: "Design: New Visual Form (.sform.json)", key: "", run: () => openNewForm() },
    { label: "Project: New App Wizard (cli / libui / gtk4 / webview / mobile)...", key: "", run: () => openNewProjectModal() },
    { label: "Workspace: Open Folder...", key: "", run: () => openFolderModal() },
    { label: "File: Save", key: "Ctrl/Cmd+S", run: () => saveTab() },
    { label: "File: Save All", key: "", run: () => saveAll() },
    { label: "Edit: Undo", key: "Ctrl/Cmd+Z", run: () => undoActiveTab() },
    { label: "Edit: Redo", key: "Shift+Cmd+Z", run: () => redoActiveTab() },
    { label: "Preferences: Open Settings", key: "Cmd+,", run: () => openSettings() },
    { label: "Project: Settings & App Icon Studio", key: "", run: () => openProjectSettings() },
    { label: "Build: Check Syntax & Types", key: "", run: () => runCheckNow() },
    { label: "Build: Compile Active File", key: "Ctrl/Cmd+B", run: () => runBuild(false) },
    { label: "Run: Build & Launch App", key: "F5 / Cmd+R", run: () => runBuild(true) },
    { label: "Mobile: Build iOS Simulator .app", key: "", run: () => runIosBuild() },
    { label: "Keymap: Switch to Standard IDE", key: "", run: () => setKeymap("ide") },
    { label: "Keymap: Switch to Vi / Vim Modal", key: "", run: () => setKeymap("vim") },
    { label: "Keymap: Switch to Emacs", key: "", run: () => setKeymap("emacs") },
    { label: "Theme: Toggle Dark / Light", key: "", run: () => setTheme(state.theme === "dark" ? "light" : "dark") },
    { label: "View: Toggle Sidebar", key: "", run: () => toggleSidebarView(state.sidebarView) },
    { label: "View: Open Terminal", key: "", run: () => switchBottomTab("terminal") },
    { label: "View: Open Strada Docs", key: "", run: () => switchBottomTab("docs") }
  ];

  async function runIosBuild() {
    switchBottomTab("output");
    appendOutput("=== Build iOS App: " + state.info.workspace + " ===", true);
    setStatus("Running iOS simulator build...");
    const res = await window.code_build_ios(state.info.workspace);
    if (res && res.output) appendOutput(res.output);
    setStatus(res && res.ok ? "iOS build succeeded" : "iOS build finished with errors");
  }

  function openPalette() {
    $("palette-modal").classList.remove("hidden");
    $("palette-input").value = "";
    state.paletteIdx = 0;
    filterPalette();
    setTimeout(() => $("palette-input").focus(), 20);
  }

  function closePalette() {
    $("palette-modal").classList.add("hidden");
  }

  function filterPalette() {
    const q = $("palette-input").value.trim().toLowerCase();
    state.paletteItems = COMMANDS.filter((c) => c.label.toLowerCase().includes(q));
    state.paletteIdx = Math.min(state.paletteIdx, Math.max(0, state.paletteItems.length - 1));
    const list = $("palette-list");
    list.innerHTML = "";
    state.paletteItems.forEach((cmd, idx) => {
      const row = document.createElement("div");
      row.className = "palette-item" + (idx === state.paletteIdx ? " selected" : "");
      row.innerHTML = "<span>" + esc(cmd.label) + '</span><span style="color:var(--text-faint);font-family:var(--font-mono);font-size:11px;">' + esc(cmd.key) + "</span>";
      row.addEventListener("click", () => {
        closePalette();
        cmd.run();
      });
      list.appendChild(row);
    });
  }

  async function promptNewFile() {
    const name = prompt("New file name (relative to workspace):", "src/untitled.strada");
    if (!name) return;
    const path = joinPath(state.info.workspace, name);
    const initial = name.endsWith(".strada")
      ? '/* ' + name + ' */\n\nfunc main() int {\n    say("Hello from Strada!");\n    return 0;\n}\n'
      : (name.endsWith(".sform.json") ? JSON.stringify(global.createDefaultForm("libui"), null, 2) : "");
    const res = await window.fs_create_file(path, initial);
    if (res && res.ok) {
      await refreshTree();
      await openFile(path);
    }
  }

  async function promptNewFolder() {
    const name = prompt("New folder name (relative to workspace):", "src");
    if (!name) return;
    const res = await window.fs_create_dir(joinPath(state.info.workspace, name));
    if (res && res.ok) await refreshTree();
  }

  function openNewProjectModal() {
    const fallbackParent = state.info.workspace.replace(/\/[^/]+$/, "") || state.info.workspace;
    const parent = (state.settings && state.settings.default_projects_dir) || fallbackParent;
    $("np-parent").value = parent;
    $("np-name").value = "MyStradaApp";
    if (state.settings && state.settings.default_engine) {
      $("np-tpl").value = state.settings.default_engine;
    }
    $("np-modal").classList.remove("hidden");
    setTimeout(() => $("np-name").focus(), 20);
  }

  function openFolderModal() {
    $("of-path").value = state.info.workspace;
    $("of-modal").classList.remove("hidden");
    setTimeout(() => $("of-path").focus(), 20);
  }

  // ------------------------------------------------------------------
  // Editor Input, Undo/Redo & Keymap Wiring
  // ------------------------------------------------------------------
  function classifyInputEvent(ev) {
    const it = ev && ev.inputType ? String(ev.inputType) : "";
    if (it === "insertText") return "insert";
    if (it === "deleteContentBackward" || it === "deleteContentForward") return "delete";
    return "programmatic";
  }

  function applyHistoryEntry(tab, entry) {
    if (!tab || !entry) return;
    const ta = $("code-input");
    state.applyingHistory = true;
    try {
      tab.content = entry.value;
      tab.dirty = tab.content !== tab.savedContent;
      ta.value = entry.value;
      const s = Math.max(0, Math.min(entry.value.length, entry.selStart || 0));
      const e = Math.max(0, Math.min(entry.value.length, entry.selEnd !== undefined ? entry.selEnd : s));
      ta.focus();
      ta.setSelectionRange(s, e);
      closeAutocomplete();
      renderTabs();
      renderEditor();
      updateCursorTelemetry();
      updateSignatureHelp();
      if (tab.path.endsWith(".strada")) {
        scheduleCheck(300);
        clearTimeout(state.outlineTimer);
        state.outlineTimer = setTimeout(() => refreshOutline(), 350);
      }
    } finally {
      state.applyingHistory = false;
    }
  }

  function undoActiveTab() {
    const ae = document.activeElement;
    if (ae && ae !== $("code-input") && (ae.tagName === "INPUT" || ae.tagName === "TEXTAREA")) {
      try { document.execCommand("undo"); } catch (_) {}
      return;
    }
    const tab = activeTab();
    if (!tab) return;
    if (tab.isForm && tab.viewMode === "designer" && designer) {
      setStatus(designer.undo() ? "Undid form change" : "Nothing to undo");
      return;
    }
    const hist = ensureTabHistory(tab);
    const entry = hist ? hist.undo() : null;
    if (!entry) {
      setStatus("Nothing to undo");
      return;
    }
    applyHistoryEntry(tab, entry);
    setStatus("Undo");
  }

  function redoActiveTab() {
    const ae = document.activeElement;
    if (ae && ae !== $("code-input") && (ae.tagName === "INPUT" || ae.tagName === "TEXTAREA")) {
      try { document.execCommand("redo"); } catch (_) {}
      return;
    }
    const tab = activeTab();
    if (!tab) return;
    if (tab.isForm && tab.viewMode === "designer" && designer) {
      setStatus(designer.redo() ? "Redid form change" : "Nothing to redo");
      return;
    }
    const hist = ensureTabHistory(tab);
    const entry = hist ? hist.redo() : null;
    if (!entry) {
      setStatus("Nothing to redo");
      return;
    }
    applyHistoryEntry(tab, entry);
    setStatus("Redo");
  }

  function handleCodeChanged(editKind) {
    const tab = activeTab();
    if (!tab) return;
    const ta = $("code-input");
    tab.content = ta.value;
    tab.dirty = tab.content !== tab.savedContent;
    if (!state.applyingHistory) {
      const hist = ensureTabHistory(tab);
      if (hist) {
        hist.record(tab.content, ta.selectionStart || 0, ta.selectionEnd || 0, editKind || "programmatic");
      }
    }
    renderTabs();
    renderEditor();
    updateCursorTelemetry();
    if (tab.path.endsWith(".strada")) {
      scheduleCheck(600);
      clearTimeout(state.outlineTimer);
      state.outlineTimer = setTimeout(() => refreshOutline(), 500);
    }
  }

  function setKeymap(m) {
    if (keymap) keymap.setMode(m);
    document.querySelectorAll("#keymap-seg button").forEach((b) => {
      b.classList.toggle("active", b.dataset.km === m);
    });
    try { localStorage.setItem("strada_studio_keymap", m); } catch (_) {}
  }

  function initKeymap() {
    const ta = $("code-input");
    keymap = new global.KeymapController(ta, {
      onModeChange: (badge, msg) => {
        $("st-mode").textContent = badge;
        $("st-vim-msg").textContent = msg || "";
      },
      onChange: (kind) => handleCodeChanged(kind || "programmatic"),
      onUndo: () => undoActiveTab(),
      onRedo: () => redoActiveTab(),
      onUndoBreak: () => {
        const t = activeTab();
        if (t && t.history) t.history.breakGroup();
      },
      onSave: () => saveTab(),
      onBuild: () => runBuild(false),
      onRun: () => runBuild(true),
      onCheck: () => runCheckNow(),
      onFind: () => {
        $("find-bar").classList.remove("hidden");
        setTimeout(() => $("find-input").focus(), 20);
      },
      onPalette: () => openPalette(),
      onAutocomplete: (force) => maybeOpenAutocomplete(force),
      onCloseTab: () => { if (state.activeIdx >= 0) closeTab(state.activeIdx); },
      onSwitchKeymap: (m) => setKeymap(m),
      onStatus: (msg) => setStatus(msg),
      onCommand: (cmd) => {
        if (cmd.startsWith("e ")) openFile(joinPath(state.info.workspace, cmd.slice(2).trim()));
        else setStatus("Unknown Ex command: :" + cmd);
      }
    });

    ta.addEventListener("keydown", (ev) => {
      if (state.ac.open) {
        if (ev.key === "ArrowDown") {
          ev.preventDefault();
          state.ac.sel = (state.ac.sel + 1) % state.ac.items.length;
          renderAutocomplete();
          return;
        }
        if (ev.key === "ArrowUp") {
          ev.preventDefault();
          state.ac.sel = (state.ac.sel - 1 + state.ac.items.length) % state.ac.items.length;
          renderAutocomplete();
          return;
        }
        if (ev.key === "Tab" || ev.key === "Enter") {
          ev.preventDefault();
          acceptAutocomplete();
          return;
        }
        if (ev.key === "Escape") {
          ev.preventDefault();
          closeAutocomplete();
          return;
        }
      }
      keymap.handleKeyDown(ev);
      if (!ev.defaultPrevented && state.settings && Number(state.settings.auto_close_brackets) === 1 &&
          !ev.metaKey && !ev.ctrlKey && !ev.altKey &&
          (!keymap || keymap.mode !== "vim" || keymap.vimState === "INSERT")) {
        const pairs = { "(": ")", "[": "]", "{": "}", "\"": "\"" };
        const closers = new Set([")", "]", "}", "\""]);
        const pos = ta.selectionStart || 0;
        const end = ta.selectionEnd || 0;
        if (pos === end && closers.has(ev.key) && ta.value[pos] === ev.key) {
          ev.preventDefault();
          ta.setSelectionRange(pos + 1, pos + 1);
          const t = activeTab();
          if (t && t.history) t.history.breakGroup();
          updateCursorTelemetry();
          updateSignatureHelp();
          return;
        }
        if (pairs[ev.key]) {
          ev.preventDefault();
          const sel = ta.value.slice(pos, end);
          const close = pairs[ev.key];
          ta.value = ta.value.slice(0, pos) + ev.key + sel + close + ta.value.slice(end);
          const caret = pos + 1 + sel.length;
          ta.setSelectionRange(caret, caret);
          handleCodeChanged("programmatic");
          updateSignatureHelp();
        }
      }
    });

    ta.addEventListener("input", (ev) => {
      handleCodeChanged(classifyInputEvent(ev));
      maybeOpenAutocomplete(false);
      updateSignatureHelp();
    });
    ta.addEventListener("click", () => {
      const t = activeTab();
      if (t && t.history) t.history.breakGroup();
      closeAutocomplete();
      renderEditor();
      updateCursorTelemetry();
      updateSignatureHelp();
    });
    ta.addEventListener("keyup", (ev) => {
      if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Home", "End", "PageUp", "PageDown"].includes(ev.key)) {
        const t = activeTab();
        if (t && t.history) t.history.breakGroup();
        closeAutocomplete();
        renderEditor();
        updateCursorTelemetry();
        updateSignatureHelp();
      }
    });
    $("editor-scroll").addEventListener("scroll", () => {
      $("code-gutter").scrollTop = $("editor-scroll").scrollTop;
    });
  }

  // ------------------------------------------------------------------
  // Global UI Event Wiring & Bootstrap
  // ------------------------------------------------------------------
  function bindEvents() {
    // Topbar
    $("new-proj-btn").addEventListener("click", openNewProjectModal);
    $("new-form-btn").addEventListener("click", openNewForm);
    $("open-ws-btn").addEventListener("click", openFolderModal);
    $("save-btn").addEventListener("click", () => saveTab());
    $("check-btn").addEventListener("click", () => runCheckNow());
    $("build-btn").addEventListener("click", () => runBuild(false));
    $("run-btn").addEventListener("click", () => runBuild(true));
    $("palette-btn").addEventListener("click", openPalette);
    $("theme-btn").addEventListener("click", () => setTheme(state.theme === "dark" ? "light" : "dark"));

    document.querySelectorAll("#keymap-seg button").forEach((b) => {
      b.addEventListener("click", () => setKeymap(b.dataset.km));
    });

    // Empty-stage quick actions
    $("empty-new-proj").addEventListener("click", openNewProjectModal);
    $("empty-new-form").addEventListener("click", openNewForm);
    $("empty-open-ws").addEventListener("click", openFolderModal);

    // Toggle Form Designer <-> raw JSON & Full Editor VB Navigation Bar
    $("back-to-form-btn").addEventListener("click", switchFromHandlersToForm);
    $("ed-vb-obj").addEventListener("change", populateVbEventOptions);
    $("ed-vb-ev").addEventListener("change", jumpOrAddVbEvent);
    $("ed-vb-go").addEventListener("click", jumpOrAddVbEvent);
    $("ed-vb-design").addEventListener("click", switchFromHandlersToForm);
    $("ed-vb-run").addEventListener("click", () => runBuild(true));
    $("toggle-form-source-btn").addEventListener("click", () => {
      const tab = activeTab();
      if (!tab || !tab.isForm) return;
      if (tab.viewMode === "designer") {
        tab.content = designer.toJSON();
        tab.viewMode = "code";
        $("code-input").value = tab.content;
        renderStage();
        renderEditor();
      } else {
        tab.content = $("code-input").value;
        tab.viewMode = "designer";
        designer.loadForm(tab.content, tab.path);
        renderStage();
      }
    });

    // Activity Bar & Sidebar
    document.querySelectorAll(".act-btn[data-side]").forEach((b) => {
      b.addEventListener("click", () => toggleSidebarView(b.dataset.side));
    });
    $("settings-act-btn").addEventListener("click", () => {
      if (state.settingsOpen) closeSettings();
      else openSettings();
    });
    $("project-act-btn").addEventListener("click", () => {
      if (state.projectOpen) closeProjectSettings();
      else openProjectSettings();
    });

    // Project Identity & App Icon Studio
    $("pm-close-btn").addEventListener("click", closeProjectSettings);
    $("pm-save-btn").addEventListener("click", saveProjectMeta);
    $("pm-gen-icon-btn").addEventListener("click", generateAndSaveProjectIcon);
    $("pm-bundle-btn").addEventListener("click", buildProjectBundle);
    ["pm-glyph", "pm-shape", "pm-bg1", "pm-bg2", "pm-fg"].forEach((id) => {
      const el = $(id);
      if (el) el.addEventListener("input", renderIconPreview);
      if (el) el.addEventListener("change", renderIconPreview);
    });
    $("pm-icon-file").addEventListener("change", (ev) => {
      const f = ev.target.files && ev.target.files[0];
      if (!f) return;
      const reader = new FileReader();
      reader.onload = () => {
        const img = new Image();
        img.onload = () => {
          state.importedIconImg = img;
          renderIconPreview();
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(f);
    });
    $("pm-clear-img").addEventListener("click", () => {
      state.importedIconImg = null;
      $("pm-icon-file").value = "";
      renderIconPreview();
    });
    $("syntax-filter").addEventListener("input", renderSyntaxHelper);
    $("new-file-btn").addEventListener("click", promptNewFile);
    $("new-dir-btn").addEventListener("click", promptNewFolder);
    $("refresh-tree-btn").addEventListener("click", refreshTree);

    // Settings Page
    $("settings-close-btn").addEventListener("click", closeSettings);
    $("settings-save-btn").addEventListener("click", saveSettings);
    $("settings-reset-btn").addEventListener("click", resetSettings);
    $("settings-filter").addEventListener("input", renderSettings);
    document.querySelectorAll("#settings-cats .settings-cat").forEach((b) => {
      b.addEventListener("click", () => {
        state.settingsCat = b.dataset.cat;
        renderSettings();
      });
    });

    // Search
    $("search-go-btn").addEventListener("click", runWorkspaceSearch);
    $("search-input").addEventListener("keydown", (ev) => {
      if (ev.key === "Enter") runWorkspaceSearch();
    });

    // Bottom panel tabs
    document.querySelectorAll(".panel-tab").forEach((b) => {
      b.addEventListener("click", () => switchBottomTab(b.dataset.panel));
    });
    $("panel-toggle-btn").addEventListener("click", () => {
      state.bottomCollapsed = !state.bottomCollapsed;
      $("center-pane").classList.toggle("bottom-collapsed", state.bottomCollapsed);
    });
    $("panel-clear-btn").addEventListener("click", () => {
      $("panel-output-pre").textContent = "";
      $("term-out").textContent = "";
    });

    // Terminal
    $("term-input").addEventListener("keydown", (ev) => {
      if (ev.key === "Enter") {
        ev.preventDefault();
        execTerminal();
      } else if (ev.key === "ArrowUp" && state.termHistory.length > 0) {
        ev.preventDefault();
        state.termHistIdx = Math.min(state.termHistory.length - 1, state.termHistIdx + 1);
        $("term-input").value = state.termHistory[state.termHistIdx];
      } else if (ev.key === "ArrowDown") {
        ev.preventDefault();
        state.termHistIdx = Math.max(-1, state.termHistIdx - 1);
        $("term-input").value = state.termHistIdx >= 0 ? state.termHistory[state.termHistIdx] : "";
      }
    });

    // Find bar
    $("find-next").addEventListener("click", () => findNextInEditor(false));
    $("find-prev").addEventListener("click", () => findNextInEditor(true));
    $("rep-one").addEventListener("click", () => replaceInEditor(false));
    $("rep-all").addEventListener("click", () => replaceInEditor(true));
    $("find-close").addEventListener("click", () => $("find-bar").classList.add("hidden"));
    $("find-input").addEventListener("keydown", (ev) => {
      if (ev.key === "Enter") findNextInEditor(ev.shiftKey);
      if (ev.key === "Escape") $("find-bar").classList.add("hidden");
    });

    // New Project Modal
    $("np-cancel").addEventListener("click", () => $("np-modal").classList.add("hidden"));
    $("np-create").addEventListener("click", async () => {
      const parent = $("np-parent").value.trim();
      const name = $("np-name").value.trim();
      const tpl = $("np-tpl").value;
      if (!parent || !name) return;
      const res = await window.project_create(parent, name, tpl);
      $("np-modal").classList.add("hidden");
      if (!res || !res.ok) {
        alert("Failed to create project: " + (res && res.error ? res.error : "unknown error"));
        return;
      }
      await loadWorkspace(res.path);
      if (res.form_file) await openFile(res.form_file);
      if (res.main_file) await openFile(res.main_file);
      if (tpl !== "cli") $("engine-select").value = tpl;
      setStatus("Created " + tpl + " project: " + res.name);
    });

    // Open Folder Modal
    $("of-cancel").addEventListener("click", () => $("of-modal").classList.add("hidden"));
    $("of-open").addEventListener("click", async () => {
      const p = $("of-path").value.trim();
      $("of-modal").classList.add("hidden");
      if (p) await loadWorkspace(p);
    });

    // Command Palette Modal
    $("palette-modal").addEventListener("click", (ev) => {
      if (ev.target === $("palette-modal")) closePalette();
    });
    $("palette-input").addEventListener("input", () => {
      state.paletteIdx = 0;
      filterPalette();
    });
    $("palette-input").addEventListener("keydown", (ev) => {
      if (ev.key === "Escape") { closePalette(); return; }
      if (ev.key === "ArrowDown" && state.paletteItems.length) {
        ev.preventDefault();
        state.paletteIdx = (state.paletteIdx + 1) % state.paletteItems.length;
        filterPalette();
      } else if (ev.key === "ArrowUp" && state.paletteItems.length) {
        ev.preventDefault();
        state.paletteIdx = (state.paletteIdx - 1 + state.paletteItems.length) % state.paletteItems.length;
        filterPalette();
      } else if (ev.key === "Enter" && state.paletteItems[state.paletteIdx]) {
        ev.preventDefault();
        const cmd = state.paletteItems[state.paletteIdx];
        closePalette();
        cmd.run();
      }
    });

    // Global shortcuts (Command Palette, Settings, F5 Run, F7/Shift+F7 Form<->Code) + Custom IDE Context Menu
    document.addEventListener("keydown", (ev) => {
      if (ev.key === "Escape") hideContextMenu();
      if (ev.key === "F5") {
        ev.preventDefault();
        runBuild(true);
      } else if (ev.key === "F7") {
        ev.preventDefault();
        const tab = activeTab();
        if (ev.shiftKey) {
          switchFromHandlersToForm();
        } else if (tab && tab.isForm && designer) {
          designer.viewCode();
        } else if (tab && !tab.isForm && tab.name.endsWith("Handlers.strada")) {
          switchFromHandlersToForm();
        }
      } else if ((ev.metaKey || ev.ctrlKey) && ev.shiftKey && ev.key.toLowerCase() === "p") {
        ev.preventDefault();
        openPalette();
      } else if ((ev.metaKey || ev.ctrlKey) && ev.key === ",") {
        ev.preventDefault();
        if (state.settingsOpen) closeSettings();
        else openSettings();
      } else if ((ev.metaKey || ev.ctrlKey) && !ev.defaultPrevented && ev.target !== $("code-input")) {
        const ae = document.activeElement;
        const inOtherInput = ae && (ae.tagName === "INPUT" || ae.tagName === "TEXTAREA");
        if (!inOtherInput) {
          const kl = ev.key.toLowerCase();
          if (kl === "z" && !ev.shiftKey) {
            ev.preventDefault();
            undoActiveTab();
          } else if ((kl === "z" && ev.shiftKey) || (kl === "y" && !ev.shiftKey)) {
            ev.preventDefault();
            redoActiveTab();
          }
        }
      }
    });

    document.addEventListener("click", () => hideContextMenu());
    window.addEventListener("blur", () => hideContextMenu());
    document.addEventListener("contextmenu", (ev) => {
      ev.preventDefault();
      if (ev.target === $("code-input")) {
        const ta = $("code-input");
        showContextMenu(ev.clientX, ev.clientY, [
          { label: "Undo", key: "Cmd+Z", run: () => undoActiveTab() },
          { label: "Redo", key: "Shift+Cmd+Z", run: () => redoActiveTab() },
          { sep: true },
          { label: "Cut", key: "Cmd+X", run: () => { ta.focus(); document.execCommand("cut"); handleCodeChanged("programmatic"); } },
          { label: "Copy", key: "Cmd+C", run: () => { ta.focus(); document.execCommand("copy"); } },
          {
            label: "Paste",
            key: "Cmd+V",
            run: async () => {
              ta.focus();
              if (!document.execCommand("paste") && navigator.clipboard && navigator.clipboard.readText) {
                try {
                  const txt = await navigator.clipboard.readText();
                  const s = ta.selectionStart || 0;
                  const e = ta.selectionEnd || s;
                  ta.value = ta.value.slice(0, s) + txt + ta.value.slice(e);
                  ta.setSelectionRange(s + txt.length, s + txt.length);
                } catch (_) {}
              }
              handleCodeChanged();
            }
          },
          { label: "Select All", key: "Cmd+A", run: () => { ta.focus(); ta.select(); } },
          { sep: true },
          { label: "Auto-Suggest", key: "Ctrl+Space", run: () => { ta.focus(); maybeOpenAutocomplete(true); } },
          { label: "Find & Replace", key: "Cmd+F", run: () => { $("find-bar").classList.remove("hidden"); $("find-input").focus(); } },
          { sep: true },
          { label: "Save File", key: "Cmd+S", run: () => saveTab() },
          { label: "Check Syntax", key: "Cmd+K", run: () => runCheckNow() },
          { label: "Build", key: "Cmd+B", run: () => runBuild(false) },
          { label: "Run App", key: "Cmd+R", run: () => runBuild(true) }
        ]);
      } else {
        showContextMenu(ev.clientX, ev.clientY, [
          { label: "New Strada File...", run: () => promptNewFile() },
          { label: "New Visual Form", run: () => openNewForm() },
          { label: "New App Project...", run: () => openNewProjectModal() },
          { sep: true },
          { label: "Command Palette...", key: "Shift+Cmd+P", run: () => openPalette() },
          { label: "Settings...", key: "Cmd+,", run: () => openSettings() }
        ]);
      }
    });
  }

  function hideContextMenu() {
    const m = $("ctx-menu");
    if (m) m.classList.add("hidden");
  }

  function showContextMenu(x, y, items) {
    const m = $("ctx-menu");
    if (!m) return;
    m.innerHTML = "";
    items.forEach((it) => {
      if (it.sep) {
        const hr = document.createElement("hr");
        hr.className = "ctx-sep";
        m.appendChild(hr);
        return;
      }
      const el = document.createElement("div");
      el.className = "ctx-item" + (it.danger ? " danger" : "");
      el.innerHTML = "<span>" + esc(it.label) + "</span>" +
        (it.key ? '<span class="ctx-k">' + esc(it.key) + "</span>" : "");
      el.addEventListener("mousedown", (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        hideContextMenu();
        if (it.run) it.run();
      });
      m.appendChild(el);
    });
    m.classList.remove("hidden");
    const rect = m.getBoundingClientRect();
    const px = Math.min(window.innerWidth - Math.max(210, rect.width) - 8, Math.max(6, x));
    const py = Math.min(window.innerHeight - Math.max(160, rect.height) - 8, Math.max(6, y));
    m.style.left = px + "px";
    m.style.top = py + "px";
  }

  async function boot() {
    initKeymap();
    initDesigner();
    bindEvents();
    renderSyntaxHelper();

    const init = await window.studio_init();
    if (init) {
      state.info = init;
      if (init.settings_path) state.settingsPath = init.settings_path;
      if (init.settings) applySettings(init.settings);
      else {
        try {
          const savedTheme = localStorage.getItem("strada_studio_theme");
          if (savedTheme) setTheme(savedTheme);
          const savedKm = localStorage.getItem("strada_studio_keymap");
          if (savedKm === "ide" || savedKm === "vim" || savedKm === "emacs") setKeymap(savedKm);
        } catch (_) {}
      }
      renderDocTopics();
      await loadWorkspace(init.workspace || ".");
      // Auto-open starter file if present
      const preferred = state.tree.find((n) => !n.is_dir && n.name.endsWith(".strada"));
      if (preferred) await openFile(preferred.path);
    }
    setStatus("Strada Studio Ready");
  }

  global.__studioMenuAction = function (action) {
    switch (action) {
      case "file.new":         promptNewFile(); break;
      case "file.new_form":    openNewForm(); break;
      case "file.new_project": openNewProjectModal(); break;
      case "file.open_folder": openFolderModal(); break;
      case "file.save":        saveTab(); break;
      case "file.save_all":    saveAll(); break;
      case "file.close_tab":   if (state.activeIdx >= 0) closeTab(state.activeIdx); break;
      case "studio.settings":  openSettings(); break;
      case "studio.project_settings": openProjectSettings(); break;
      case "edit.undo":        undoActiveTab(); break;
      case "edit.redo":        redoActiveTab(); break;
      case "edit.find":
        $("find-bar").classList.remove("hidden");
        setTimeout(() => $("find-input").focus(), 20);
        break;
      case "view.palette":     openPalette(); break;
      case "view.explorer":    if (state.sidebarCollapsed || state.sidebarView !== "explorer") toggleSidebarView("explorer"); break;
      case "view.search":      if (state.sidebarCollapsed || state.sidebarView !== "search") toggleSidebarView("search"); break;
      case "view.outline":     if (state.sidebarCollapsed || state.sidebarView !== "outline") toggleSidebarView("outline"); break;
      case "view.terminal":    switchBottomTab("terminal"); break;
      case "view.docs":        switchBottomTab("docs"); break;
      case "view.theme":       setTheme(state.theme === "dark" ? "light" : "dark"); break;
      case "keymap.ide":       setKeymap("ide"); break;
      case "keymap.vim":       setKeymap("vim"); break;
      case "keymap.emacs":     setKeymap("emacs"); break;
      case "build.check":      runCheckNow(); break;
      case "build.compile":    runBuild(false); break;
      case "build.run":        runBuild(true); break;
      case "build.ios":        runIosBuild(); break;
      default: break;
    }
  };

  window.addEventListener("DOMContentLoaded", boot);
})(window);
