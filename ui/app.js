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
    hasProject: false,
    projectMeta: null,
    recentProjects: [],
    selectedDir: "",
    treeFilter: "",
    openEditorsCollapsed: false,
    importedIconImg: null,
    buildConfig: "debug",
    runningPid: 0,
    logOffset: 0,
    logTimer: null,
    splitIdx: -1,
    bookmarks: [],   // { file, line }
    navHistory: [],  // { path, line }
    navPos: -1,
    navRestoring: false,
    autoSaveTimer: null,
    tasks: [],
    makeTasks: [],
    immHistory: [],
    immHistIdx: -1,
    breakpoints: [], // { file, line, condition? }
    watches: [],     // { expr, value }
    dbg: { active: false, file: "", line: 0, frames: [], locals: [] },
    git: { is_repo: false, branch: "", branches: [], files: [], commits: [] },
    diffView: null,
    tests: { files: [], resultsByFile: {} },
    refs: [],
    refsSymbol: "",
    termCwd: "",
    quickOpenItems: [],
    quickOpenIdx: 0,
    wsSymbols: [],
    symOpenItems: [],
    symOpenIdx: 0,
    searchFlags: { regex: false, caseSens: false, wholeWord: false },
    diffSbs: false,
    gitStashes: [],
    ptyStarted: false,
    ptyTimer: null,
    testFilter: "",
    wsDiagnostics: [],
    probFilter: "all",
    probScope: "auto",
    pkgList: [],
    metricsData: null,
    solution: { has_solution: false, name: "", startup: "", projects: [], discovered: [], statusByRel: {} },
    outlineSubTab: "outline",
    classHierarchy: null,
    findFlags: { caseSens: false, wholeWord: false, regex: false },
    findMatches: [],
    findCurIdx: -1,
    multiOcc: null,
    snippetSession: null,
    snippets: [],
    activeSnipIdx: 0,
    peekData: null,
    peekIdx: 0,
    hoverTimer: null,
    dataExp: { dbs: [], activeDb: "", tables: [], lastResult: null },
    lastPublishArtifact: "",
    zenMode: false,
    httpState: { status: 0, headers: "", body: "", tab: "pretty" },
    timelineSnaps: [],
    reloadPendingPath: "",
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
      auto_save: 0,
      show_minimap: 1,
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

  function linkifyOutputHtml(raw) {
    const safe = esc(raw);
    return safe.replace(/([A-Za-z0-9_./\\-]+\.(?:strada|c|h)):(\d+)/g, (_, f, ln) => {
      return '<span class="out-link" data-file="' + f + '" data-line="' + ln + '">' + f + ":" + ln + "</span>";
    });
  }

  function appendOutput(text, clearFirst) {
    const out = $("panel-output-pre");
    if (clearFirst) out.innerHTML = "";
    if (!text) return;
    const prev = out.textContent || "";
    const prefix = (prev && !prev.endsWith("\n")) ? "\n" : "";
    out.insertAdjacentHTML("beforeend", linkifyOutputHtml(prefix + text));
    const pane = $("pane-output");
    if (pane) pane.scrollTop = pane.scrollHeight;
  }

  function switchBottomTab(name) {
    state.bottomTab = name;
    state.bottomCollapsed = false;
    $("center-pane").classList.remove("bottom-collapsed");
    document.querySelectorAll(".panel-tab").forEach((b) => {
      b.classList.toggle("active", b.dataset.panel === name);
    });
    ["problems", "tasks", "refs", "output", "profiler", "metrics", "data", "timeline", "http", "immediate", "terminal", "docs"].forEach((p) => {
      const el = $("pane-" + p);
      if (el) el.classList.toggle("hidden", p !== name);
    });
    if (name === "metrics" && !state.metricsData) {
      runCodeMetrics();
    } else if (name === "data") {
      refreshDatabases();
    } else if (name === "timeline") {
      refreshTimeline();
    } else if (name === "terminal") {
      ensurePtyStarted();
      startPtyPoller();
      setTimeout(() => $("term-input").focus(), 20);
    } else if (name === "immediate") {
      setTimeout(() => $("imm-input").focus(), 20);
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
    const titles = {
      explorer: "Explorer",
      search: "Search & Replace",
      git: "Source Control",
      debug: "Run & Debug",
      tests: "Test Explorer",
      outline: "Outline",
      syntax: "Syntax Helper"
    };
    $("sidebar-title").textContent = titles[state.sidebarView] || "Explorer";
    ["explorer", "search", "git", "debug", "tests", "outline", "syntax"].forEach((v) => {
      const el = $("side-" + v);
      if (el) el.classList.toggle("hidden", v !== state.sidebarView);
    });
    if (state.sidebarView === "search") setTimeout(() => $("search-input").focus(), 20);
    if (state.sidebarView === "git") refreshGit();
    if (state.sidebarView === "debug") renderDebugSidebar();
    if (state.sidebarView === "tests") discoverTests();
    if (state.sidebarView === "outline") refreshOutline();
    if (state.sidebarView === "syntax") renderSyntaxHelper();
  }

  // ------------------------------------------------------------------
  // In-App Input / Confirm / Alert Modal (replaces WKWebView prompt/confirm/alert)
  // ------------------------------------------------------------------
  let dlgState = null;

  function openDialogModal(opts) {
    return new Promise((resolve) => {
      dlgState = { resolve, isInput: !!opts.input };
      $("dlg-title").textContent = opts.title || "Strada Studio";
      $("dlg-msg").textContent = opts.message || "";
      $("dlg-msg").classList.toggle("hidden", !opts.message);
      const inp = $("dlg-input");
      inp.classList.toggle("hidden", !opts.input);
      if (opts.input) inp.value = opts.defaultValue || "";
      $("dlg-cancel").classList.toggle("hidden", !!opts.alertOnly);
      $("dlg-ok").textContent = opts.okLabel || "OK";
      $("dlg-ok").className = "tb-btn " + (opts.danger ? "" : "primary");
      if (opts.danger) $("dlg-ok").style.background = "var(--red)";
      else $("dlg-ok").style.background = "";
      $("dialog-modal").classList.remove("hidden");
      setTimeout(() => {
        if (opts.input) { inp.focus(); inp.select(); }
        else $("dlg-ok").focus();
      }, 20);
    });
  }

  function closeDialogModal(accepted) {
    $("dialog-modal").classList.add("hidden");
    if (!dlgState) return;
    const { resolve, isInput } = dlgState;
    dlgState = null;
    if (isInput) resolve(accepted ? $("dlg-input").value : null);
    else resolve(!!accepted);
  }

  function showInputDialog(title, defaultValue, message) {
    return openDialogModal({ title, defaultValue, message, input: true, okLabel: "Create" });
  }

  function showConfirmDialog(title, message, okLabel, danger) {
    return openDialogModal({ title, message, input: false, okLabel: okLabel || "OK", danger: !!danger });
  }

  function showAlertDialog(title, message) {
    return openDialogModal({ title, message, input: false, alertOnly: true, okLabel: "OK" });
  }

  // ------------------------------------------------------------------
  // File Tree, Project Manifest & Workspace Explorer
  // ------------------------------------------------------------------
  function normalizeRelPath(absPath) {
    const ws = String(state.info.workspace || "").replace(/\/+$/, "");
    if (ws && absPath.startsWith(ws + "/")) return absPath.slice(ws.length + 1);
    return absPath;
  }

  function targetBaseDir(explicitDir) {
    if (explicitDir) return explicitDir;
    if (state.selectedDir) return state.selectedDir;
    return state.info.workspace;
  }

  function findFormNodeInTree(nodes, stemName) {
    for (const n of nodes || []) {
      if (!n.is_dir && n.name === stemName + ".sform.json") return n.path;
      if (n.is_dir && n.children) {
        const hit = findFormNodeInTree(n.children, stemName);
        if (hit) return hit;
      }
    }
    return "";
  }

  function findFirstFileInTree(nodes, predicate) {
    for (const n of nodes || []) {
      if (!n.is_dir && predicate(n)) return n.path;
    }
    for (const n of nodes || []) {
      if (n.is_dir && n.children) {
        const hit = findFirstFileInTree(n.children, predicate);
        if (hit) return hit;
      }
    }
    return "";
  }

  function renderProjectCard() {
    const wsName = $("ws-name");
    const engBadge = $("proj-engine-badge");
    const entryLbl = $("proj-entry-label");
    const runBtn = $("proj-run-btn");
    const initBtn = $("proj-init-btn");
    if (!wsName || !engBadge || !entryLbl) return;

    const meta = state.projectMeta || {};
    if (state.hasProject) {
      wsName.textContent = meta.name || state.info.workspace.replace(/^.*\//, "") || "Project";
      engBadge.textContent = meta.engine || "libui";
      entryLbl.textContent = "Entry: " + (meta.main_file || "main.strada");
      if (runBtn) runBtn.classList.remove("hidden");
      if (initBtn) initBtn.classList.add("hidden");
    } else {
      wsName.textContent = state.info.workspace.replace(/^.*\//, "") || "Workspace";
      engBadge.textContent = "folder";
      entryLbl.textContent = "No strada-project.json";
      if (runBtn) runBtn.classList.add("hidden");
      if (initBtn) initBtn.classList.remove("hidden");
    }
  }

  function renderWelcomeRecent() {
    const box = $("welcome-recent");
    if (!box) return;
    const list = (state.recentProjects || []).slice(0, 6);
    if (list.length === 0) {
      box.classList.add("hidden");
      box.innerHTML = "";
      return;
    }
    box.classList.remove("hidden");
    let html = '<div class="welcome-recent-title">Recent Projects &amp; Folders</div><div class="recent-grid">';
    list.forEach((it, idx) => {
      html +=
        '<div class="recent-card" data-ridx="' + idx + '">' +
        '<div class="recent-card-top">' +
        '<span class="recent-card-name">' + (it.is_project ? "◈ " : "📁 ") + esc(it.name || it.path) + "</span>" +
        (it.engine ? '<span class="proj-eng-pill">' + esc(it.engine) + "</span>" : "") +
        '<button type="button" class="recent-del" data-del-path="' + esc(it.path) + '" title="Remove from Recent">×</button>' +
        "</div>" +
        '<div class="recent-card-path">' + esc(it.path) + "</div>" +
        "</div>";
    });
    html += "</div>";
    box.innerHTML = html;

    box.querySelectorAll(".recent-del").forEach((b) => {
      b.addEventListener("click", async (ev) => {
        ev.stopPropagation();
        if (!window.project_recent_remove) return;
        const r = await window.project_recent_remove(b.dataset.delPath);
        if (r && r.ok) {
          state.recentProjects = r.recent || [];
          renderWelcomeRecent();
        }
      });
    });
    box.querySelectorAll(".recent-card").forEach((c) => {
      c.addEventListener("click", () => {
        const it = list[parseInt(c.dataset.ridx, 10)];
        if (it && it.path) loadWorkspace(it.path);
      });
    });
  }

  function renderOpenEditors() {
    const sec = $("open-editors-sec");
    const list = $("open-editors-list");
    const cnt = $("open-editors-count");
    const hdr = $("open-editors-hdr");
    if (!sec || !list || !cnt) return;

    if (state.tabs.length === 0) {
      sec.classList.add("hidden");
      return;
    }
    sec.classList.remove("hidden");
    cnt.textContent = String(state.tabs.length);
    if (hdr) {
      hdr.querySelector("span").textContent = (state.openEditorsCollapsed ? "▸ " : "▾ ") + "OPEN EDITORS";
    }
    list.classList.toggle("hidden", !!state.openEditorsCollapsed);
    if (state.openEditorsCollapsed) return;

    list.innerHTML = "";
    state.tabs.forEach((tab, idx) => {
      const row = document.createElement("div");
      row.className = "tree-row" + (idx === state.activeIdx ? " selected" : "");
      const ico = tab.isForm ? "◈" : (tab.name.endsWith(".strada") ? "⚡" : "📄");
      row.innerHTML =
        '<span class="tree-icon">' + ico + "</span>" +
        '<span style="overflow:hidden;text-overflow:ellipsis;">' + esc(tab.name) + "</span>" +
        (tab.dirty ? '<span class="dirty-dot" style="margin-left:auto;"></span>' : "");
      row.title = tab.path;
      row.addEventListener("click", () => activateTab(idx));
      list.appendChild(row);
    });
  }

  async function loadWorkspace(root, opts) {
    const options = opts || {};
    const prevRoot = state.info.workspace;
    if (prevRoot && root !== prevRoot && state.tabs.some((t) => t.dirty)) {
      const ok = await showConfirmDialog(
        "Switch Project",
        "You have unsaved edits open in " + prevRoot.replace(/^.*\//, "") + ". Discard unsaved changes and switch?",
        "Discard & Switch",
        true
      );
      if (!ok) return false;
    }

    setStatus("Loading project...");
    const res = await window.fs_open_workspace(root);
    if (!res || !res.ok) {
      setStatus("Failed to open folder: " + root);
      return false;
    }

    if (prevRoot && res.root !== prevRoot) {
      state.tabs = [];
      state.activeIdx = -1;
      state.splitIdx = -1;
      state.navHistory = [];
      state.navPos = -1;
      renderTabs();
      renderStage();
    }

    state.info.workspace = res.root;
    state.selectedDir = res.root;
    state.termCwd = res.root;
    state.diffView = null;
    state.tree = res.tree || [];
    state.hasProject = !!res.has_project;
    state.projectMeta = res.project_meta || null;
    if (Array.isArray(res.recent_projects)) state.recentProjects = res.recent_projects;

    state.expanded.clear();
    state.tree.forEach((n) => {
      if (n.is_dir && (n.name === "src" || n.name === "ui" || n.name === "t" || n.name === "assets")) {
        state.expanded.add(n.path);
      }
    });

    if (state.hasProject && state.projectMeta && state.projectMeta.engine) {
      const engEl = $("engine-select");
      if (engEl) engEl.value = state.projectMeta.engine;
    }

    $("term-cwd").textContent = (state.projectMeta && state.hasProject ? state.projectMeta.name : res.name) || ".";
    if (window.studio_set_title) {
      const titleName = (state.hasProject && state.projectMeta && state.projectMeta.name) ? state.projectMeta.name : (res.name || res.root);
      window.studio_set_title("Strada Studio — " + titleName);
    }

    renderProjectCard();
    renderLaunchProfileSelect();
    refreshSolution();
    renderWelcomeRecent();
    renderOpenEditors();
    renderTree();
    refreshGit();
    discoverTests();
    refreshMakeTasks();
    refreshTasks();
    refreshWorkspaceSymbols();
    if (state.bottomTab === "data") refreshDatabases();
    if (state.sidebarView === "outline" && state.outlineSubTab !== "outline") refreshClassHierarchy();

    let restoredAny = false;
    if (options.autoOpen !== false && options.restoreSession !== false && state.tabs.length === 0) {
      restoredAny = await restoreWorkspaceSession(res.root);
    }

    if (options.autoOpen !== false && !restoredAny && state.tabs.length === 0) {
      if (state.hasProject && state.projectMeta && state.projectMeta.main_file) {
        const entry = String(state.projectMeta.main_file);
        const entryAbs = joinPath(res.root, entry);
        const stem = entry.replace(/^.*\//, "").replace(/\.strada$/, "");
        const formMatch = findFormNodeInTree(state.tree, stem) || findFormNodeInTree(state.tree, "MainForm");
        if (formMatch) await openFile(formMatch);
        else {
          const rCheck = await window.fs_read(entryAbs);
          if (rCheck && rCheck.ok) await openFile(entryAbs);
        }
      } else {
        const preferred = state.tree.find((n) => !n.is_dir && n.name.endsWith(".strada"));
        if (preferred) await openFile(preferred.path);
      }
    }

    setStatus("Opened " + res.root);
    return true;
  }

  function fileBadge(node) {
    if (node.is_dir) return "";
    if (node.name === "strada-solution.json") return '<span class="tree-badge" style="color:var(--teal);">SOLUTION</span>';
    if (node.name === "strada-project.json") return '<span class="tree-badge" style="color:var(--amber);">PROJECT</span>';
    if (node.ext === "db" || node.ext === "sqlite" || node.ext === "sqlite3") return '<span class="tree-badge" style="color:var(--teal);">SQLITE</span>';
    if (node.name.endsWith(".sform.json")) return '<span class="tree-badge" style="color:var(--teal);">FORM</span>';
    if (node.name.endsWith("Handlers.strada")) return '<span class="tree-badge" style="color:var(--purple);">EVENTS</span>';
    if (node.ext === "strada") return '<span class="tree-badge" style="color:var(--tok-fn);">.strada</span>';
    if (node.name === "Makefile") return '<span class="tree-badge">make</span>';
    if (node.ext === "json" || node.ext === "md") return '<span class="tree-badge">' + esc(node.ext) + "</span>";
    if (node.ext === "png" || node.ext === "icns") return '<span class="tree-badge">img</span>';
    return "";
  }

  function isStartupFile(node) {
    if (!state.hasProject || !state.projectMeta || !state.projectMeta.main_file || node.is_dir) return false;
    return normalizeRelPath(node.path) === String(state.projectMeta.main_file);
  }

  function filterTreeNodes(nodes, q) {
    if (!q) return nodes;
    const qlc = q.toLowerCase();
    const out = [];
    for (const n of nodes || []) {
      if (n.is_dir) {
        const kids = filterTreeNodes(n.children || [], q);
        if (n.name.toLowerCase().includes(qlc) || kids.length > 0) {
          out.push(Object.assign({}, n, { children: kids }));
        }
      } else if (n.name.toLowerCase().includes(qlc) || (n.rel && n.rel.toLowerCase().includes(qlc))) {
        out.push(n);
      }
    }
    return out;
  }

  function renderTreeNodes(nodes, depth, container, forceExpand) {
    const tab = activeTab();
    nodes.forEach((node) => {
      const row = document.createElement("div");
      const isSelectedFile = tab && tab.path === node.path;
      const isSelectedDir = node.is_dir && state.selectedDir === node.path;
      row.className = "tree-row" + (isSelectedFile ? " selected" : "") + (isSelectedDir ? " selected-dir" : "");
      row.style.paddingLeft = (10 + depth * 14) + "px";
      row.title = node.path;
      const isOpen = forceExpand || state.expanded.has(node.path);
      const ico = node.is_dir
        ? (isOpen ? "▾" : "▸")
        : (node.name.endsWith(".sform.json") ? "◈" : (node.name === "strada-project.json" ? "⚙" : (node.ext === "strada" ? "⚡" : "📄")));
      const star = isStartupFile(node) ? '<span class="tree-startup-star" title="Project Startup Entry File">★</span>' : "";
      row.innerHTML =
        '<span class="tree-icon">' + ico + "</span>" +
        star +
        '<span style="overflow:hidden;text-overflow:ellipsis;">' + esc(node.name) + "</span>" +
        fileBadge(node);

      row.addEventListener("click", () => {
        if (node.is_dir) {
          state.selectedDir = node.path;
          if (isOpen) state.expanded.delete(node.path);
          else state.expanded.add(node.path);
          renderTree();
        } else {
          state.selectedDir = node.path.replace(/\/[^/]+$/, "");
          openFile(node.path);
        }
      });

      row.addEventListener("contextmenu", (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        const dirForCreate = node.is_dir ? node.path : node.path.replace(/\/[^/]+$/, "");
        const items = [];
        if (!node.is_dir) {
          items.push({ label: "Open File", run: () => openFile(node.path) });
          if (node.ext === "strada" && state.hasProject) {
            items.push({ label: "Set as Startup Entry File", run: () => setProjectStartupFile(node) });
          }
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
        items.push({ sep: true });
        items.push({ label: "New Strada File...", run: () => promptNewFile(dirForCreate) });
        items.push({ label: "New Visual Form...", run: () => promptNewForm(dirForCreate) });
        items.push({ label: "New Folder...", run: () => promptNewFolder(dirForCreate) });
        items.push({ sep: true });
        items.push({ label: "Rename...", run: () => promptRenameEntry(node) });
        if (!node.is_dir) {
          items.push({ label: "Duplicate File", run: () => duplicateEntry(node) });
        }
        if (window.fs_reveal) {
          items.push({ label: "Reveal in Finder", run: () => window.fs_reveal(node.path) });
        }
        items.push({ sep: true });
        items.push({
          label: "Delete " + node.name,
          danger: true,
          run: () => deleteEntry(node.path, node.name)
        });
        showContextMenu(ev.clientX, ev.clientY, items);
      });

      container.appendChild(row);
      if (node.is_dir && isOpen && Array.isArray(node.children)) {
        renderTreeNodes(node.children, depth + 1, container, forceExpand);
      }
    });
  }

  function renderTree() {
    const container = $("tree-container");
    container.innerHTML = "";
    const filtered = filterTreeNodes(state.tree, state.treeFilter);
    if (!filtered || filtered.length === 0) {
      container.innerHTML = state.treeFilter
        ? '<div style="padding:12px;color:var(--text-faint);font-size:12px;">No files match "' + esc(state.treeFilter) + '".</div>'
        : '<div style="padding:12px;color:var(--text-faint);font-size:12px;">Empty folder. Click +📄 or New Project.</div>';
      return;
    }
    renderTreeNodes(filtered, 0, container, !!state.treeFilter);
  }

  function collapseAllTree() {
    state.expanded.clear();
    renderTree();
  }

  async function refreshTree() {
    const res = await window.fs_tree(state.info.workspace, 4);
    if (res && res.ok) {
      state.tree = res.tree || [];
      renderTree();
    }
  }

  async function setProjectStartupFile(node) {
    if (!node || node.is_dir) return;
    const rel = normalizeRelPath(node.path);
    const meta = Object.assign({}, state.projectMeta || {}, { main_file: rel });
    const res = await window.project_meta_save(state.info.workspace, meta);
    if (res && res.ok) {
      state.hasProject = true;
      state.projectMeta = res.meta;
      renderProjectCard();
      renderTree();
      setStatus("Project startup entry set to " + rel);
    }
  }

  async function duplicateEntry(node) {
    if (!node || node.is_dir || !window.fs_duplicate) return;
    const res = await window.fs_duplicate(node.path);
    if (res && res.ok) {
      await refreshTree();
      await openFile(res.path);
      setStatus("Duplicated -> " + res.name);
    } else {
      setStatus("Duplicate failed: " + ((res && res.error) || ""));
    }
  }

  async function promptRenameEntry(node) {
    if (!node) return;
    const nextName = await showInputDialog("Rename", node.name, "Enter new name for " + node.name + ":");
    if (!nextName || !nextName.trim() || nextName.trim() === node.name) return;
    const dir = node.path.replace(/\/[^/]+$/, "");
    const nextPath = joinPath(dir, nextName.trim());
    const res = await window.fs_rename(node.path, nextPath);
    if (res && res.ok) {
      state.tabs.forEach((t) => {
        if (t.path === node.path) {
          t.path = nextPath;
          t.name = nextName.trim();
        } else if (node.is_dir && t.path.startsWith(node.path + "/")) {
          t.path = nextPath + t.path.slice(node.path.length);
        }
      });
      await refreshTree();
      renderTabs();
      renderOpenEditors();
      renderStage();
      setStatus("Renamed to " + nextName.trim());
    } else {
      await showAlertDialog("Rename Failed", (res && res.error) || "Could not rename entry.");
    }
  }

  async function deleteEntry(path, label) {
    const ok = await showConfirmDialog("Delete", "Delete " + (label || path.replace(/^.*\//, "")) + "? This cannot be undone.", "Delete", true);
    if (!ok) return;
    const res = await window.fs_delete(path);
    if (res && res.ok) {
      const idx = state.tabs.findIndex((t) => t.path === path);
      if (idx >= 0) await closeTab(idx, true);
      await refreshTree();
      setStatus("Deleted " + path);
    } else {
      await showAlertDialog("Delete Failed", (res && res.error) || "Could not delete path.");
    }
  }

  // ------------------------------------------------------------------
  // Tabs & Opening / Saving Files
  // ------------------------------------------------------------------
  async function openFile(path, targetLine) {
    if (/\.(?:db|sqlite|sqlite3)$/i.test(path)) {
      switchBottomTab("data");
      await selectDatabase(path);
      return;
    }
    const existing = state.tabs.findIndex((t) => t.path === path);
    if (existing >= 0) {
      activateTab(existing);
      if (targetLine) jumpToLine(targetLine);
      return;
    }
    if (/\.(?:png|jpe?g|gif|svg|webp)$/i.test(path) && window.fs_read_base64) {
      const ires = await window.fs_read_base64(path);
      if (!ires || !ires.ok) {
        setStatus((ires && ires.error) || ("Cannot preview image: " + path));
        return;
      }
      state.tabs.push({
        path: ires.path,
        name: ires.name,
        content: "",
        savedContent: "",
        dirty: false,
        isForm: false,
        isImage: true,
        imageData: ires,
        zoom: "fit",
        viewMode: "image",
        diagList: []
      });
      activateTab(state.tabs.length - 1);
      return;
    }
    const res = await window.fs_read(path);
    if (!res || !res.ok) {
      setStatus("Cannot read " + path + (res && res.error ? ": " + res.error : ""));
      return;
    }
    const isForm = path.endsWith(".sform.json");
    const initText = res.content || "";
    let mtime = 0;
    if (window.file_mtime) {
      const mt = await window.file_mtime(res.path);
      if (mt && mt.ok) mtime = Number(mt.mtime) || 0;
    }
    state.tabs.push({
      path: res.path,
      name: res.name,
      content: initText,
      savedContent: initText,
      dirty: false,
      isForm,
      viewMode: isForm ? "designer" : "code",
      history: global.UndoHistory ? new global.UndoHistory(initText, 0, 0) : null,
      diagList: [],
      mtime,
      foldStore: {},
      nextFoldId: 0,
      gitDiff: null
    });
    const newIdx = state.tabs.length - 1;
    activateTab(newIdx);
    refreshFileGitDiff(state.tabs[newIdx]);
    if (targetLine && !isForm) jumpToLine(targetLine);
    saveWorkspaceSession();
  }

  function pushNavHistory(path, line) {
    if (!path || state.navRestoring) return;
    const ln = line || 1;
    const cur = state.navHistory[state.navPos];
    if (cur && cur.path === path && Math.abs(cur.line - ln) <= 2) return;
    state.navHistory = state.navHistory.slice(0, state.navPos + 1);
    state.navHistory.push({ path, line: ln });
    if (state.navHistory.length > 60) state.navHistory.shift();
    state.navPos = state.navHistory.length - 1;
  }

  async function navigateBack() {
    if (state.navPos <= 0) { setStatus("At start of navigation history."); return; }
    state.navPos--;
    const it = state.navHistory[state.navPos];
    state.navRestoring = true;
    await openFile(it.path, it.line);
    state.navRestoring = false;
  }

  async function navigateForward() {
    if (state.navPos >= state.navHistory.length - 1) { setStatus("At end of navigation history."); return; }
    state.navPos++;
    const it = state.navHistory[state.navPos];
    state.navRestoring = true;
    await openFile(it.path, it.line);
    state.navRestoring = false;
  }

  function saveWorkspaceSession() {
    if (!state.info || !state.info.workspace) return;
    try {
      const key = "strada_studio_ws_" + state.info.workspace;
      const cur = activeTab();
      const sp = state.splitIdx >= 0 ? state.tabs[state.splitIdx] : null;
      const payload = {
        tabs: state.tabs.map((t) => t.path),
        activePath: cur ? cur.path : "",
        splitPath: sp ? sp.path : "",
        cursorLine: cur ? (getCursorLineCol().line || 1) : 1,
        engine: selectedEngine(),
        buildConfig: selectedBuildConfig(),
        watches: (state.watches || []).slice(0, 40).map((w) => w.expr),
        bookmarks: state.bookmarks.slice(0, 100),
        breakpoints: state.breakpoints.slice(0, 100)
      };
      localStorage.setItem(key, JSON.stringify(payload));
      if (window.session_save) {
        clearTimeout(state.sessionTimer);
        const ws = state.info.workspace;
        state.sessionTimer = setTimeout(() => { window.session_save(ws, payload); }, 350);
      }
    } catch (_) {}
  }

  async function restoreWorkspaceSession(root) {
    try {
      let data = null;
      if (window.session_load) {
        const sres = await window.session_load(root);
        if (sres && sres.ok && sres.found && sres.session) data = sres.session;
      }
      if (!data) {
        const raw = localStorage.getItem("strada_studio_ws_" + root);
        if (raw) data = JSON.parse(raw);
      }
      if (!data || !Array.isArray(data.tabs) || data.tabs.length === 0) return false;
      if (Array.isArray(data.bookmarks)) state.bookmarks = data.bookmarks;
      if (Array.isArray(data.breakpoints)) state.breakpoints = data.breakpoints;
      if (Array.isArray(data.watches)) {
        state.watches = data.watches.map((expr) => ({ expr: String(expr), value: "" }));
      }
      if (data.engine && $("engine-select")) $("engine-select").value = data.engine;
      if (data.buildConfig && $("build-config")) {
        state.buildConfig = data.buildConfig;
        $("build-config").value = data.buildConfig;
        renderBuildConfigBadge();
      }
      for (const p of data.tabs.slice(0, 14)) {
        const res = await window.fs_read(p);
        if (res && res.ok) {
          const isForm = p.endsWith(".sform.json");
          const initText = res.content || "";
          state.tabs.push({
            path: res.path, name: res.name, content: initText, savedContent: initText,
            dirty: false, isForm, viewMode: isForm ? "designer" : "code",
            history: global.UndoHistory ? new global.UndoHistory(initText, 0, 0) : null,
            diagList: []
          });
        }
      }
      if (state.tabs.length === 0) return false;
      const aIdx = data.activePath ? state.tabs.findIndex((t) => t.path === data.activePath) : 0;
      const sIdx = data.splitPath ? state.tabs.findIndex((t) => t.path === data.splitPath) : -1;
      state.splitIdx = sIdx >= 0 ? sIdx : -1;
      activateTab(aIdx >= 0 ? aIdx : 0);
      if (data.cursorLine && Number(data.cursorLine) > 1) {
        setTimeout(() => jumpToLine(Number(data.cursorLine)), 30);
      }
      return true;
    } catch (_) {
      return false;
    }
  }

  function activateTab(idx) {
    state.settingsOpen = false;
    state.projectOpen = false;
    exitMultiOccurrence(true);
    state.snippetSession = null;
    state.findCurIdx = -1;
    hideHoverPopup();
    if (idx < 0 || idx >= state.tabs.length) {
      state.activeIdx = -1;
      renderTabs();
      renderStage();
      return;
    }
    state.activeIdx = idx;
    state.diffView = null;
    const tab = state.tabs[idx];
    if (tab.history) tab.history.breakGroup();
    if (!tab.foldStore) tab.foldStore = {};
    if (tab.mtime === undefined && window.file_mtime) {
      window.file_mtime(tab.path).then((mt) => { if (mt && mt.ok) tab.mtime = Number(mt.mtime) || 0; });
    }
    if (tab.isForm && tab.viewMode === "designer" && designer) {
      designer.loadForm(tab.content, tab.path);
    } else if (!tab.isImage) {
      $("code-input").value = tab.content;
    }
    renderTabs();
    renderTree();
    renderOpenEditors();
    renderStage();
    renderProblems();
    if (!tab.isForm && !tab.isImage) {
      pushNavHistory(tab.path, getCursorLineCol().line);
      renderEditor();
      renderSplitEditor();
      updateCursorTelemetry();
      refreshFileGitDiff(tab);
      checkActiveFileMtime();
      scheduleCheck(100);
      refreshOutline();
      if (state.bottomTab === "timeline") refreshTimeline();
    } else {
      renderSplitEditor();
    }
    saveWorkspaceSession();
    setStatus("Opened " + tab.name);
  }

  async function closeTab(idx, force) {
    const tab = state.tabs[idx];
    if (!tab) return;
    if (tab.dirty && !force) {
      const ok = await showConfirmDialog("Unsaved Changes", "Discard unsaved changes to " + tab.name + "?", "Discard", true);
      if (!ok) return;
    }
    state.tabs.splice(idx, 1);
    if (state.splitIdx === idx) state.splitIdx = -1;
    else if (state.splitIdx > idx) state.splitIdx--;
    renderOpenEditors();
    if (state.tabs.length === 0) {
      activateTab(-1);
    } else {
      const next = Math.min(idx, state.tabs.length - 1);
      activateTab(next);
    }
    saveWorkspaceSession();
  }

  async function saveTab(idx) {
    const i = idx !== undefined ? idx : state.activeIdx;
    const tab = state.tabs[i];
    if (!tab) return false;
    if (tab.isForm && tab.viewMode === "designer" && designer) {
      tab.content = designer.toJSON();
    } else if (!tab.isForm) {
      expandAllFoldsForTab(tab);
    }
    const writeText = getRealTabContent(tab);
    const res = await window.fs_write(tab.path, writeText);
    if (res && res.ok) {
      tab.savedContent = writeText;
      tab.dirty = false;
      if (window.file_mtime) {
        const mt = await window.file_mtime(tab.path);
        if (mt && mt.ok) tab.mtime = Number(mt.mtime) || 0;
      }
      refreshFileGitDiff(tab);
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
          applyFormSyncResult(sres);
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
        refreshWorkspaceSymbols();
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
      const errCnt = (tab.diagList || []).filter((d) => (d.severity || "error") !== "warning").length;
      const warnCnt = (tab.diagList || []).filter((d) => d.severity === "warning").length;
      const badgeHtml = errCnt > 0
        ? ('<span class="tab-err-badge" title="' + errCnt + ' error(s)">' + errCnt + "</span>")
        : (warnCnt > 0 ? ('<span class="tab-err-badge warn" title="' + warnCnt + ' warning(s)">' + warnCnt + "</span>") : "");
      el.innerHTML =
        "<span>" + ico + "</span>" +
        "<span>" + esc(tab.name) + "</span>" +
        badgeHtml +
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
      el.addEventListener("contextmenu", (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        showTabMenu(ev.clientX, ev.clientY, idx);
      });
      bar.appendChild(el);
    });
    renderOpenEditors();
  }

  function hideTabMenu() {
    const m = $("tab-ctx-menu");
    if (m) m.classList.add("hidden");
  }

  function showTabMenu(x, y, idx) {
    const m = $("tab-ctx-menu");
    const tab = state.tabs[idx];
    if (!m || !tab) return;
    m.innerHTML = "";
    const actions = [
      { label: "Split Right", run: () => toggleSplitEditor(idx) },
      { label: "Compare with Saved Version", run: () => { activateTab(idx); compareActiveWithSaved(); } },
      { label: "Compare with File...", run: () => { activateTab(idx); compareActiveWithFile(); } },
      { label: "Local File Timeline", run: () => { activateTab(idx); switchBottomTab("timeline"); refreshTimeline(); } },
      { sep: true },
      { label: "Close Tab", run: () => closeTab(idx) },
      { label: "Close Others", run: async () => { for (let i = state.tabs.length - 1; i >= 0; i--) { if (i !== idx) await closeTab(i, false); } } },
      { label: "Close Saved", run: async () => { for (let i = state.tabs.length - 1; i >= 0; i--) { if (!state.tabs[i].dirty) await closeTab(i, true); } } },
      { sep: true },
      { label: "Copy Full Path", run: () => { if (navigator.clipboard) navigator.clipboard.writeText(tab.path); setStatus("Copied path: " + tab.path); } },
      { label: "Reveal in Finder", run: () => { if (window.fs_reveal) window.fs_reveal(tab.path); } }
    ];
    actions.forEach((it) => {
      if (it.sep) {
        const hr = document.createElement("hr");
        hr.className = "tab-ctx-sep";
        m.appendChild(hr);
        return;
      }
      const row = document.createElement("div");
      row.className = "tab-ctx-item";
      row.textContent = it.label;
      row.addEventListener("mousedown", (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        hideTabMenu();
        it.run();
      });
      m.appendChild(row);
    });
    m.classList.remove("hidden");
    m.style.left = Math.min(window.innerWidth - 190, Math.max(6, x)) + "px";
    m.style.top = Math.min(window.innerHeight - 200, Math.max(6, y)) + "px";
  }

  function renderBreadcrumbs(tab) {
    const bc = $("editor-breadcrumbs");
    if (!bc) return;
    if (!tab) { bc.textContent = ""; return; }
    const proj = (state.projectMeta && state.hasProject ? state.projectMeta.name : "") || state.info.workspace.replace(/^.*\//, "");
    const rel = normalizeRelPath(tab.path);
    const parts = rel.split("/").filter(Boolean);
    bc.textContent = [proj].concat(parts).join(" › ");
    bc.title = tab.path;
  }

  function renderStage() {
    const tab = activeTab();
    const empty = $("empty-stage");
    const codeStage = $("code-stage");
    const desStage = $("designer-stage");
    const diffStage = $("diff-stage");
    const imageStage = $("image-stage");
    const confBar = $("conflict-bar");
    const setStage = $("settings-stage");
    const projStage = $("project-stage");
    const subbar = $("editor-subbar");
    const vbBar = $("editor-vb-bar");

    if (state.settingsOpen) {
      empty.classList.add("hidden");
      codeStage.classList.add("hidden");
      desStage.classList.add("hidden");
      if (diffStage) diffStage.classList.add("hidden");
      if (imageStage) imageStage.classList.add("hidden");
      if (confBar) confBar.classList.add("hidden");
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
      if (diffStage) diffStage.classList.add("hidden");
      if (imageStage) imageStage.classList.add("hidden");
      if (confBar) confBar.classList.add("hidden");
      subbar.classList.add("hidden");
      if (vbBar) vbBar.classList.add("hidden");
      projStage.classList.remove("hidden");
      $("project-act-btn").classList.add("active");
      return;
    }
    projStage.classList.add("hidden");
    $("project-act-btn").classList.remove("active");

    if (state.diffView && diffStage) {
      empty.classList.add("hidden");
      codeStage.classList.add("hidden");
      desStage.classList.add("hidden");
      if (imageStage) imageStage.classList.add("hidden");
      if (confBar) confBar.classList.add("hidden");
      subbar.classList.add("hidden");
      if (vbBar) vbBar.classList.add("hidden");
      diffStage.classList.remove("hidden");
      $("diff-title").textContent = (state.diffView.staged ? "[Staged] " : "[Working] ") + state.diffView.rel;
      const sbsBtn = $("diff-sbs-btn");
      if (sbsBtn) sbsBtn.classList.toggle("active", !!state.diffSbs);
      if (state.diffSbs) {
        $("diff-body").innerHTML = renderSideBySideDiffHtml(state.diffView.text || "");
      } else {
        const lines = String(state.diffView.text || "(No diff)").split("\n");
        $("diff-body").innerHTML = lines.map((ln) => {
          let cls = "diff-line";
          if (ln.startsWith("+") && !ln.startsWith("+++")) cls += " diff-add";
          else if (ln.startsWith("-") && !ln.startsWith("---")) cls += " diff-del";
          else if (ln.startsWith("@@")) cls += " diff-hunk";
          return '<span class="' + cls + '">' + (esc(ln) || " ") + "</span>";
        }).join("");
      }
      return;
    }
    if (diffStage) diffStage.classList.add("hidden");

    if (!tab) {
      empty.classList.remove("hidden");
      codeStage.classList.add("hidden");
      desStage.classList.add("hidden");
      if (imageStage) imageStage.classList.add("hidden");
      if (confBar) confBar.classList.add("hidden");
      subbar.classList.add("hidden");
      if (vbBar) vbBar.classList.add("hidden");
      $("st-cursor").textContent = "Ln 1, Col 1";
      return;
    }

    empty.classList.add("hidden");
    subbar.classList.remove("hidden");
    renderBreadcrumbs(tab);

    if (tab.isImage && imageStage) {
      codeStage.classList.add("hidden");
      desStage.classList.add("hidden");
      if (confBar) confBar.classList.add("hidden");
      if (vbBar) vbBar.classList.add("hidden");
      if ($("back-to-form-btn")) $("back-to-form-btn").classList.add("hidden");
      if ($("toggle-form-source-btn")) $("toggle-form-source-btn").classList.add("hidden");
      if ($("refactor-btn")) $("refactor-btn").classList.add("hidden");
      if ($("editor-sym-crumb")) $("editor-sym-crumb").classList.add("hidden");
      imageStage.classList.remove("hidden");
      const im = tab.imageData || {};
      if ($("img-title")) $("img-title").textContent = im.name || tab.name;
      if ($("img-meta")) $("img-meta").textContent = (im.mime || "") + " · " + (im.size || 0) + " bytes";
      const imgEl = $("img-preview-el");
      if (imgEl && im.base64) {
        imgEl.src = "data:" + (im.mime || "image/png") + ";base64," + im.base64;
        if (tab.zoom === "1" || tab.zoom === "2") {
          imgEl.style.maxWidth = "none";
          imgEl.style.maxHeight = "none";
          imgEl.style.transform = tab.zoom === "2" ? "scale(2)" : "scale(1)";
        } else {
          imgEl.style.maxWidth = "90%";
          imgEl.style.maxHeight = "90%";
          imgEl.style.transform = "none";
        }
      }
      return;
    }
    if (imageStage) imageStage.classList.add("hidden");

    const formToggle = $("toggle-form-source-btn");
    const backBtn = $("back-to-form-btn");
    const refBtn = $("refactor-btn");
    const symCrumb = $("editor-sym-crumb");
    const isCodeStrada = (!tab.isForm || tab.viewMode !== "designer") && tab.path.endsWith(".strada");
    if (refBtn) refBtn.classList.toggle("hidden", !isCodeStrada);
    if (symCrumb) symCrumb.classList.toggle("hidden", !isCodeStrada);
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
      if (confBar) confBar.classList.add("hidden");
      desStage.classList.remove("hidden");
      if (vbBar) vbBar.classList.add("hidden");
    } else {
      desStage.classList.add("hidden");
      codeStage.classList.remove("hidden");
      syncEditorVbBar(tab, matchingForm);
      updateConflictBar(tab);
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

  function debugLineForTab(tab) {
    if (!tab || !state.dbg.active || !state.dbg.line || !state.dbg.file) return 0;
    const dbgBase = String(state.dbg.file).replace(/^.*\//, "");
    if (tab.path === state.dbg.file || tab.name === dbgBase) return state.dbg.line;
    return 0;
  }

  function hasBreakpoint(filePath, lineNum) {
    const base = String(filePath || "").replace(/^.*\//, "");
    return state.breakpoints.some((b) => b.line === lineNum && (b.file === filePath || b.file.replace(/^.*\//, "") === base));
  }

  function hasBookmark(filePath, lineNum) {
    return state.bookmarks.some((b) => b.file === filePath && b.line === lineNum);
  }

  function toggleBookmark() {
    const tab = activeTab();
    if (!tab || tab.isForm) return;
    const { line } = getCursorLineCol();
    const idx = state.bookmarks.findIndex((b) => b.file === tab.path && b.line === line);
    if (idx >= 0) {
      state.bookmarks.splice(idx, 1);
      setStatus("Removed bookmark at line " + line);
    } else {
      state.bookmarks.push({ file: tab.path, line });
      setStatus("Added bookmark at line " + line);
    }
    renderEditor();
    saveWorkspaceSession();
  }

  async function nextBookmark() {
    if (state.bookmarks.length === 0) { setStatus("No bookmarks set (Cmd+F2 to add)."); return; }
    const tab = activeTab();
    const curLine = tab ? getCursorLineCol().line : 0;
    const sorted = state.bookmarks.slice().sort((a, b) => a.file.localeCompare(b.file) || a.line - b.line);
    let pick = sorted[0];
    if (tab) {
      const same = sorted.find((b) => b.file === tab.path && b.line > curLine);
      if (same) pick = same;
    }
    await openFile(pick.path, pick.line);
  }

  function toggleSplitEditor(targetIdx) {
    const idx = targetIdx !== undefined ? targetIdx : (state.splitIdx >= 0 ? -1 : state.activeIdx);
    if (idx < 0 || idx >= state.tabs.length) {
      state.splitIdx = -1;
    } else if (state.splitIdx === idx && targetIdx === undefined) {
      state.splitIdx = -1;
    } else {
      state.splitIdx = idx;
    }
    renderSplitEditor();
    saveWorkspaceSession();
  }

  function renderSplitEditor() {
    const pane = $("split-pane");
    if (!pane) return;
    const spTab = state.splitIdx >= 0 ? state.tabs[state.splitIdx] : null;
    if (!spTab || (spTab.isForm && spTab.viewMode === "designer")) {
      pane.classList.add("hidden");
      return;
    }
    pane.classList.remove("hidden");
    const sel = $("split-tab-sel");
    if (sel) {
      sel.innerHTML = state.tabs.map((t, i) => '<option value="' + i + '"' + (i === state.splitIdx ? " selected" : "") + ">" + esc(t.name) + "</option>").join("");
    }
    const ta = $("split-input");
    const backdrop = $("split-backdrop");
    const gutter = $("split-gutter");
    if (ta.value !== spTab.content) ta.value = spTab.content || "";
    const text = ta.value;
    const diagMap = buildDiagMap(spTab.diagList);
    const dbgLine = debugLineForTab(spTab);
    let html;
    if (spTab.path.endsWith(".strada")) {
      try { html = global.StradaLang.highlightStrada(text, 0, diagMap, dbgLine, ""); }
      catch (_) { html = global.StradaLang.highlightPlain(text, 0, dbgLine); }
    } else {
      html = global.StradaLang.highlightPlain(text, 0, dbgLine);
    }
    backdrop.innerHTML = html + "\n";
    const lc = text.split("\n").length;
    let gh = "";
    for (let i = 1; i <= lc; i++) gh += '<div class="gutter-line">' + i + "</div>";
    gutter.innerHTML = gh;
    ta.style.height = "auto";
    ta.style.height = Math.max($("split-scroll").clientHeight, backdrop.scrollHeight + 40) + "px";
    ta.style.width = Math.max($("split-scroll").clientWidth, backdrop.scrollWidth + 40) + "px";
  }

  function renderMinimap(tab, text, activeLine, diagMap) {
    const cv = $("editor-minimap");
    if (!cv || (state.settings && Number(state.settings.show_minimap) === 0)) return;
    const rect = cv.getBoundingClientRect();
    const w = Math.max(60, Math.round(rect.width || 76));
    const h = Math.max(120, Math.round(rect.height || 400));
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    const ctx = cv.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, w, h);
    const lines = text.split("\n");
    const step = Math.min(3, Math.max(1, h / Math.max(1, lines.length)));
    const isLight = state.theme === "light";
    for (let i = 0; i < lines.length; i++) {
      const y = Math.floor(i * step);
      const ln = i + 1;
      const d = diagMap[ln];
      const trimLen = Math.min(w - 8, lines[i].trim().length);
      if (ln === activeLine) {
        ctx.fillStyle = "rgba(102, 153, 255, 0.25)";
        ctx.fillRect(0, y, w, Math.max(2, step));
      }
      if (d) {
        ctx.fillStyle = d.severity === "warning" ? "#f59e0b" : "#ef4444";
        ctx.fillRect(w - 6, y, 5, Math.max(2, step));
      }
      if (hasBreakpoint(tab.path, ln)) {
        ctx.fillStyle = "#ef4444";
        ctx.fillRect(1, y, 4, Math.max(2, step));
      } else if (hasBookmark(tab.path, ln)) {
        ctx.fillStyle = "#6699ff";
        ctx.fillRect(1, y, 4, Math.max(2, step));
      }
      if (trimLen > 0) {
        ctx.fillStyle = isLight ? "rgba(30,41,59,0.28)" : "rgba(203,213,225,0.22)";
        ctx.fillRect(8, y, Math.max(4, trimLen), Math.max(1, step - 0.5));
      }
    }
  }

  function extractIdentAtPos(text, pos) {
    let a = pos;
    let b = pos;
    while (a > 0 && /[A-Za-z0-9_]/.test(text[a - 1])) a--;
    while (b < text.length && /[A-Za-z0-9_]/.test(text[b])) b++;
    const w = text.slice(a, b);
    return (w && w.length >= 2 && /^[A-Za-z_]/.test(w)) ? w : "";
  }

  function getRealTabContent(tab, overrideDisplay) {
    if (!tab) return "";
    const txt = overrideDisplay !== undefined ? overrideDisplay : (tab.content || "");
    if (!tab.foldStore) return txt;
    return txt.replace(/ \/\* ▸FOLD#(\d+) \(\d+ lines\) \*\/$/gm, (m, idStr) => {
      const f = tab.foldStore[idStr];
      if (!f) return m;
      return f.suffix ? ("\n" + f.rest.join("\n")) : ("\n" + f.rest.join("\n"));
    });
  }

  function expandAllFoldsForTab(tab) {
    if (!tab || !tab.foldStore) return;
    const keys = Object.keys(tab.foldStore);
    if (keys.length === 0) return;
    const real = getRealTabContent(tab);
    tab.foldStore = {};
    tab.content = real;
    if (activeTab() === tab && $("code-input")) {
      $("code-input").value = real;
    }
  }

  function computeFoldableLines(lines) {
    const map = {};
    const stack = [];
    for (let i = 0; i < lines.length; i++) {
      const ln = lines[i];
      if (/\/\* ▸FOLD#(\d+) \(\d+ lines\) \*\/$/.test(ln)) {
        map[i + 1] = { folded: true, end: i + 1 };
        continue;
      }
      let inStr = false;
      for (let j = 0; j < ln.length; j++) {
        const ch = ln[j];
        if (ch === "\\" && inStr) { j++; continue; }
        if (ch === '"') { inStr = !inStr; continue; }
        if (inStr) continue;
        if (ch === "#") break;
        if (ch === "{") stack.push(i + 1);
        else if (ch === "}" && stack.length > 0) {
          const s = stack.pop();
          if (i + 1 - s >= 2 && map[s] === undefined) map[s] = { folded: false, end: i + 1 };
        }
      }
    }
    return map;
  }

  function toggleFoldAtLine(tab, lineNum) {
    if (!tab || tab.isForm) return;
    const ta = $("code-input");
    const lines = ta.value.split("\n");
    const lnIdx = lineNum - 1;
    if (lnIdx < 0 || lnIdx >= lines.length) return;
    if (!tab.foldStore) tab.foldStore = {};

    const mFold = lines[lnIdx].match(/^(.*) \/\* ▸FOLD#(\d+) \(\d+ lines\) \*\/$/);
    if (mFold) {
      const idStr = mFold[2];
      const f = tab.foldStore[idStr];
      if (f) {
        delete tab.foldStore[idStr];
        lines.splice(lnIdx, 1, mFold[1], ...f.rest);
        ta.value = lines.join("\n");
        tab.content = ta.value;
        renderEditor();
      }
      return;
    }

    const foldMap = computeFoldableLines(lines);
    const info = foldMap[lineNum];
    if (!info || info.folded || info.end <= lineNum) return;
    const endIdx = info.end - 1;
    const rest = lines.slice(lnIdx + 1, endIdx + 1).map((rl) => {
      const rm = rl.match(/^(.*) \/\* ▸FOLD#(\d+) \(\d+ lines\) \*\/$/);
      if (rm && tab.foldStore[rm[2]]) {
        const sub = tab.foldStore[rm[2]];
        delete tab.foldStore[rm[2]];
        return rm[1] + "\n" + sub.rest.join("\n");
      }
      return rl;
    }).join("\n").split("\n");
    tab.nextFoldId = (tab.nextFoldId || 0) + 1;
    const fid = String(tab.nextFoldId);
    tab.foldStore[fid] = { rest };
    lines.splice(lnIdx, endIdx - lnIdx + 1, lines[lnIdx] + " /* ▸FOLD#" + fid + " (" + rest.length + " lines) */");
    ta.value = lines.join("\n");
    tab.content = ta.value;
    renderEditor();
  }

  async function refreshFileGitDiff(tab) {
    if (!tab || tab.isForm || !window.git_line_diff || !state.info.workspace) return;
    const rel = normalizeRelPath(tab.path);
    if (!rel) return;
    const r = await window.git_line_diff(state.info.workspace, rel);
    if (r && r.ok) {
      tab.gitDiff = {
        added: new Set(r.added || []),
        modified: new Set(r.modified || []),
        deleted: new Set(r.deleted || [])
      };
      if (activeTab() === tab) renderEditor();
    }
  }

  async function checkActiveFileMtime() {
    const tab = activeTab();
    const banner = $("reload-banner");
    if (!tab || !window.file_mtime || tab.mtime === undefined) {
      if (banner) banner.classList.add("hidden");
      return;
    }
    const mt = await window.file_mtime(tab.path);
    if (mt && mt.ok && mt.exists && Number(mt.mtime) > Number(tab.mtime || 0)) {
      state.reloadPendingPath = tab.path;
      if ($("reload-msg")) $("reload-msg").textContent = tab.name + " changed on disk outside Strada Studio.";
      if (banner) banner.classList.remove("hidden");
    } else if (banner) {
      banner.classList.add("hidden");
    }
  }

  function renderSideBySideDiffHtml(diffText) {
    const lines = String(diffText || "").split("\n");
    const rows = [];
    let oldLn = 0;
    let newLn = 0;
    let i = 0;
    while (i < lines.length) {
      const ln = lines[i];
      if (ln.startsWith("@@")) {
        const hm = ln.match(/^@@\s+-(\d+)(?:,\d+)?\s+\+(\d+)(?:,\d+)?/);
        if (hm) { oldLn = parseInt(hm[1], 10); newLn = parseInt(hm[2], 10); }
        rows.push('<tr><td class="diff-sbs-lno">…</td><td class="diff-sbs-hunk">' + esc(ln) + '</td><td class="diff-sbs-lno">…</td><td class="diff-sbs-hunk"></td></tr>');
        i++;
      } else if (ln.startsWith("---") || ln.startsWith("+++") || ln.startsWith("diff ") || ln.startsWith("index ")) {
        i++;
      } else if (ln.startsWith("-")) {
        const dels = [];
        while (i < lines.length && lines[i].startsWith("-") && !lines[i].startsWith("---")) { dels.push(lines[i].slice(1)); i++; }
        const adds = [];
        while (i < lines.length && lines[i].startsWith("+") && !lines[i].startsWith("+++")) { adds.push(lines[i].slice(1)); i++; }
        const pairs = Math.max(dels.length, adds.length);
        for (let k = 0; k < pairs; k++) {
          const dl = k < dels.length ? String(oldLn++) : "";
          const al = k < adds.length ? String(newLn++) : "";
          const dt = k < dels.length ? esc(dels[k]) : "";
          const at = k < adds.length ? esc(adds[k]) : "";
          rows.push('<tr><td class="diff-sbs-lno">' + dl + '</td><td class="' + (dl ? "diff-sbs-del" : "") + '">' + dt +
            '</td><td class="diff-sbs-lno">' + al + '</td><td class="' + (al ? "diff-sbs-add" : "") + '">' + at + "</td></tr>");
        }
      } else if (ln.startsWith("+")) {
        rows.push('<tr><td class="diff-sbs-lno"></td><td></td><td class="diff-sbs-lno">' + String(newLn++) + '</td><td class="diff-sbs-add">' + esc(ln.slice(1)) + "</td></tr>");
        i++;
      } else {
        const txt = ln.startsWith(" ") ? ln.slice(1) : ln;
        rows.push('<tr><td class="diff-sbs-lno">' + String(oldLn++) + '</td><td>' + esc(txt) + '</td><td class="diff-sbs-lno">' + String(newLn++) + '</td><td>' + esc(txt) + "</td></tr>");
        i++;
      }
    }
    return '<table class="diff-sbs-table"><tbody>' + (rows.join("") || '<tr><td colspan="4" style="padding:10px;color:var(--text-faint);">No changes to display.</td></tr>') + "</tbody></table>";
  }

  function renderEditor() {
    const tab = activeTab();
    if (!tab || (tab.isForm && tab.viewMode === "designer")) return;

    const ta = $("code-input");
    const backdrop = $("code-backdrop");
    const gutter = $("code-gutter");
    const text = ta.value;
    const { line, pos } = getCursorLineCol();
    const diagMap = buildDiagMap(tab.diagList);
    const dbgLine = debugLineForTab(tab);
    const occWord = extractIdentAtPos(text, pos);

    const isStrada = tab.path.endsWith(".strada");
    const marksByLine = computeEditorMarksByLine(text);
    let html;
    if (isStrada) {
      try {
        html = global.StradaLang.highlightStrada(text, line, diagMap, dbgLine, occWord, marksByLine);
      } catch (_) {
        html = global.StradaLang.highlightPlain(text, line, dbgLine, marksByLine);
      }
    } else {
      html = global.StradaLang.highlightPlain(text, line, dbgLine, marksByLine);
    }

    backdrop.innerHTML = html + "\n";

    const linesArr = text.split("\n");
    const lineCount = linesArr.length;
    const foldMap = isStrada ? computeFoldableLines(linesArr) : {};
    const gd = tab.gitDiff;
    let gHtml = "";
    for (let i = 1; i <= lineCount; i++) {
      const d = diagMap[i];
      let cls = "gutter-line";
      if (i === line) cls += " active";
      if (hasBreakpoint(tab.path, i)) cls += " has-bp";
      if (dbgLine === i) cls += " is-dbg";
      if (d) cls += d.severity === "warning" ? " has-warn" : " has-err";
      if (gd) {
        if (gd.added.has(i)) cls += " g-diff-add";
        else if (gd.modified.has(i)) cls += " g-diff-mod";
        else if (gd.deleted.has(i)) cls += " g-diff-del";
      }
      const fi = foldMap[i];
      const foldMark = fi ? ('<span class="g-fold" data-fold="' + i + '" title="Toggle Code Fold">' + (fi.folded ? "▸" : "▾") + "</span>") : "";
      const bmMark = hasBookmark(tab.path, i) ? '<span class="gutter-bm">⚑</span>' : "";
      const title = d ? ' title="' + esc(d.message) + '"' : ' title="Click to toggle breakpoint · Right-click for condition"';
      gHtml += '<div class="' + cls + '" data-ln="' + i + '"' + title + ">" + foldMark + bmMark + i + "</div>";
    }
    gutter.innerHTML = gHtml;

    // Keep textarea sized cleanly to content so scrolling uses .editor-scroll smoothly
    ta.style.height = "auto";
    const h = Math.max($("editor-scroll").clientHeight, backdrop.scrollHeight + 40);
    const w = Math.max($("editor-scroll").clientWidth, backdrop.scrollWidth + 40);
    ta.style.height = h + "px";
    ta.style.width = w + "px";
    gutter.scrollTop = $("editor-scroll").scrollTop;
    renderMinimap(tab, text, line, diagMap);
  }

  async function updateCursorTelemetry() {
    const tab = activeTab();
    if (!tab || (tab.isForm && tab.viewMode === "designer")) return;
    const ta = $("code-input");
    const { line, col, pos } = getCursorLineCol();
    $("st-cursor").textContent = "Ln " + line + ", Col " + col;
    syncVbBarFromCursor(ta.value, line);

    // Show diagnostic hint + Quick Fix bulb if current line has a diagnostic
    const diag = (tab.diagList || []).find((d) => d.line === line);
    const qfBtn = $("quickfix-btn");
    const fixes = (tab.path.endsWith(".strada") && global.StradaLang.suggestQuickFixes)
      ? global.StradaLang.suggestQuickFixes(ta.value, line, diag ? diag.message : "")
      : [];
    if (qfBtn) qfBtn.classList.toggle("hidden", fixes.length === 0);
    if (diag) {
      $("hint-banner").textContent = "⚠ Line " + line + ": " + diag.message + (fixes.length ? "  (Cmd+. for Quick Fix)" : "");
      $("hint-banner").style.color = diag.severity === "warning" ? "var(--amber)" : "var(--red)";
      return;
    }

    $("hint-banner").style.color = "var(--teal)";
    const bm = global.StradaLang.findMatchingBracket ? global.StradaLang.findMatchingBracket(ta.value, pos) : null;
    const sym = extractSymbolAt(ta.value, pos);

    // Live runtime variable inspection during active debug session
    if (state.dbg.active && sym) {
      const bare = sym.replace(/^[$@%]/, "");
      const loc = (state.dbg.locals || []).find((v) => v.name === bare);
      if (loc) {
        $("hint-banner").textContent = "🐞 " + sym + " (" + loc.type + ") = " + loc.value;
        return;
      }
      if (/^[$@%]/.test(sym) && window.dbg_eval) {
        const er = await window.dbg_eval(sym);
        if (er && er.ok && er.output && er.output.indexOf("error:") < 0 && er.output.indexOf("no variable") < 0) {
          $("hint-banner").textContent = "🐞 " + er.output.replace(/\s+/g, " ");
          return;
        }
      }
    }

    if (!sym) {
      if (bm) {
        const matchLine = ta.value.slice(0, bm.open === pos || bm.open === pos - 1 ? bm.close : bm.open).split("\n").length;
        $("hint-banner").textContent = "Matches '" + (bm.open === pos || bm.open === pos - 1 ? bm.matchChar : bm.char) + "' on line " + matchLine;
      } else {
        $("hint-banner").textContent = "Strada Studio · F12 Def · Shift+F12 Refs · F2 Rename · Shift+Alt+F Format";
      }
      return;
    }
    let lookupSym = sym;
    let arrowStart = pos;
    while (arrowStart > 0 && /[A-Za-z0-9_:]/.test(ta.value[arrowStart - 1])) arrowStart--;
    const preArrow = ta.value.slice(0, arrowStart).match(/(\$[A-Za-z_][A-Za-z0-9_]*)->$/);
    if (preArrow && !sym.includes("::")) {
      const infCls = inferVarClass(ta.value, preArrow[1], tab);
      if (infCls) lookupSym = infCls + "::" + sym;
    }
    const info = await window.code_hover(lookupSym);
    if (info && info.found) {
      $("hint-banner").textContent = info.label + (info.signature ? "  " + info.signature : "") + (info.doc ? " — " + info.doc : "");
    } else {
      const wsMatch = (state.wsSymbols || []).find((s) => s.fqname === lookupSym || s.fqname === sym || s.name === sym);
      if (wsMatch) {
        $("hint-banner").textContent = (wsMatch.signature || wsMatch.fqname) + " — " + (wsMatch.rel || "") + ":" + wsMatch.line;
      } else {
        $("hint-banner").textContent = sym;
      }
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
    { label: "stradagui_app", kind: "snippet", detail: "Starter StradaGUI portable app", doc: "Backend-agnostic app runnable on either libui or gtk4.", insert: "use StradaGUI;\n\nfunc main() int {\n    return StradaGUI::run_app(\"org.strada.app\", \"StradaGUI App\", 520, 400, func (int $win) void {\n        my int $box = StradaGUI::new_vbox(8);\n        StradaGUI::box_append($box, StradaGUI::new_label(\"Backend: \" . StradaGUI::backend()), 0);\n        StradaGUI::window_set_child($win, $box);\n    });\n}" },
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

  function inferVarClass(text, varName, tab) {
    if (!varName) return "";
    if (varName === "$ctx") return "FormContext";
    const escVar = varName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const declRe = new RegExp("\\b(?:my|our|has(?:\\s+(?:ro|rw))?)\\s+([A-Z][A-Za-z0-9_:]*)\\s+" + escVar + "\\b");
    const dm = String(text || "").match(declRe);
    if (dm && dm[1]) return dm[1];
    const newRe = new RegExp(escVar + "\\s*=\\s*([A-Z][A-Za-z0-9_:]*)::new\\b");
    const nm = String(text || "").match(newRe);
    if (nm && nm[1]) return nm[1];
    const blessRe = new RegExp(escVar + "\\s*=\\s*bless\\s*\\([^,]+,\\s*\"([A-Z][A-Za-z0-9_:]*)\"");
    const bm = String(text || "").match(blessRe);
    if (bm && bm[1]) return bm[1];
    if (tab && tab.path && tab.path.endsWith("Handlers.strada")) {
      const hRe = new RegExp("func\\s+on_[A-Za-z0-9_]+\\s*\\(\\s*scalar\\s+" + escVar + "\\b");
      if (hRe.test(String(text || ""))) return "FormContext";
    }
    return "";
  }

  function collectClassMethods(clsName, text) {
    if (!clsName) return [];
    const prefix = clsName + "::";
    const out = [];
    const seen = new Set();

    (state.info.completions || []).forEach((c) => {
      if (!c || !c.label || !c.label.startsWith(prefix)) return;
      const mname = c.label.slice(prefix.length);
      if (seen.has(mname)) return;
      seen.add(mname);
      const isZero = c.insert && c.insert.endsWith("()");
      out.push({
        label: mname,
        kind: c.kind || "method",
        detail: c.detail || (clsName + "::" + mname + "()"),
        doc: c.doc || "",
        insert: c.insert && !c.insert.startsWith(prefix) ? c.insert : (mname + (isZero ? "()" : "("))
      });
    });

    (state.wsSymbols || []).forEach((s) => {
      const fq = s.fqname || "";
      if (!fq.startsWith(prefix) || s.kind !== "func") return;
      const mname = fq.slice(prefix.length);
      if (seen.has(mname)) return;
      seen.add(mname);
      out.push({
        label: mname,
        kind: "method",
        detail: s.signature || (fq + "()"),
        doc: (s.rel || "") + ":" + (s.line || 1),
        insert: mname + "("
      });
    });

    const lines = String(text || "").split("\n");
    let curPkg = "";
    for (let i = 0; i < lines.length; i++) {
      const ln = lines[i];
      const pm = ln.match(/^\s*package\s+([A-Za-z_][A-Za-z0-9_:]*)\s*;/);
      if (pm) { curPkg = pm[1]; continue; }
      if (curPkg !== clsName) continue;
      const fm = ln.match(/^\s*(?:async\s+|extern\s+|private\s+)?(?:func|fn)\s+([A-Za-z_][A-Za-z0-9_]*)\s*\(([^)]*)\)\s*([A-Za-z0-9_<>:]*)/);
      if (fm && !seen.has(fm[1])) {
        seen.add(fm[1]);
        out.push({
          label: fm[1],
          kind: "method",
          detail: clsName + "::" + fm[1] + "(" + fm[2].trim() + ") " + (fm[3] || "void"),
          doc: "Defined on line " + (i + 1),
          insert: fm[1] + "("
        });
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
    const ta = $("code-input");
    const pos = ta.selectionStart || 0;
    const beforeCursor = ta.value.slice(0, pos);

    // 1. Widget-ID autocomplete inside $ctx->get_text("..."), set_text(", get_checked(", set_checked(", get_value(", set_value(", set_enabled(", set_visible(", set_tooltip(", add_row(", clear_rows(", handle("
    const widM = beforeCursor.match(/(\$[A-Za-z_][A-Za-z0-9_]*)->(get_text|set_text|get_checked|set_checked|get_value|set_value|set_enabled|set_visible|set_tooltip|add_row|clear_rows|set_url|set_html|eval_js|browser_back|browser_forward|browser_reload|handle)\(\s*"([A-Za-z0-9_]*)$/);
    if (widM && state.vbContext && state.vbContext.formObj && Array.isArray(state.vbContext.formObj.widgets)) {
      const partial = widM[3] || "";
      const qWid = partial.toLowerCase();
      const widStart = pos - partial.length;
      const widMatches = [];
      const seenWid = new Set();
      const collectWid = (arr) => {
        (arr || []).forEach((w) => {
          if (!w) return;
          if (w.id && !seenWid.has(String(w.id))) {
            seenWid.add(String(w.id));
            const idStr = String(w.id);
            const lcId = idStr.toLowerCase();
            if (!qWid || lcId.includes(qWid)) {
              const caption = w.text || w.label || w.placeholder || "";
              widMatches.push({
                rank: !qWid ? 0 : (lcId.startsWith(qWid) ? 0 : 1),
                item: {
                  label: idStr,
                  kind: "widget",
                  detail: String(w.type || "widget") + (caption ? (" — " + String(caption)) : ""),
                  doc: "Form widget in " + (state.vbContext.formObj.name || "MainForm"),
                  insert: idStr
                }
              });
            }
          }
          if (Array.isArray(w.children)) collectWid(w.children);
        });
      };
      collectWid(state.vbContext.formObj.widgets);
      widMatches.sort((a, b) => a.rank - b.rank || a.item.label.localeCompare(b.item.label));
      if (widMatches.length > 0) {
        state.ac = { open: true, items: widMatches.slice(0, 14).map((m) => m.item), sel: 0, start: widStart, end: pos };
        renderAutocomplete();
        return;
      }
    }

    // 2. Smart OOP method completion after $obj->
    const arrowM = beforeCursor.match(/(\$[A-Za-z_][A-Za-z0-9_]*)->([A-Za-z0-9_]*)$/);
    if (arrowM) {
      const varName = arrowM[1];
      const partial = arrowM[2] || "";
      const qMeth = partial.toLowerCase();
      const mStart = pos - partial.length;
      const clsName = inferVarClass(ta.value, varName, tab);
      let candidates = clsName ? collectClassMethods(clsName, ta.value) : [];
      if (candidates.length === 0 && !clsName) {
        if (tab.path.endsWith("Handlers.strada")) {
          candidates = collectClassMethods("FormContext", ta.value);
        } else {
          candidates = (state.info.completions || []).filter((c) => c.kind === "method").map((c) => {
            const parts = String(c.label || "").split("::");
            const m = parts[parts.length - 1];
            return { label: m, kind: "method", detail: c.detail || c.label, doc: c.doc || "", insert: c.insert || (m + "(") };
          });
        }
      }
      const scoredMethods = [];
      candidates.forEach((m) => {
        const lcM = String(m.label || "").toLowerCase();
        let rank = -1;
        if (!qMeth) rank = 0;
        else if (lcM.startsWith(qMeth)) rank = 0;
        else if (lcM.includes(qMeth)) rank = 1;
        if (rank >= 0) scoredMethods.push({ rank, item: m });
      });
      scoredMethods.sort((a, b) => a.rank - b.rank || a.item.label.localeCompare(b.item.label));
      if (scoredMethods.length > 0) {
        state.ac = { open: true, items: scoredMethods.slice(0, 14).map((s) => s.item), sel: 0, start: mStart, end: pos };
        renderAutocomplete();
        return;
      }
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
    const locals = extractLocalSymbols(ta.value);
    const wsItems = (state.wsSymbols || []).map((s) => ({
      label: s.fqname || s.name,
      kind: "ws-" + (s.kind || "sym"),
      detail: s.signature || "",
      doc: (s.rel || "") + ":" + (s.line || 1),
      insert: s.kind === "func" ? ((s.fqname || s.name) + "(") : (s.fqname || s.name)
    }));
    const snippetItems = (state.snippets || []).map((sn) => ({
      label: sn.prefix,
      kind: "snippet",
      detail: sn.name || sn.prefix,
      doc: sn.description || "",
      insert: sn.body || "",
      body: sn.body || "",
      isSnippet: true
    }));
    const catalog = locals.concat(wsItems).concat(snippetItems).concat(STRADA_SNIPPETS).concat(state.info.completions || []);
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

    let match = null;
    const arrowBeforeParen = text.slice(0, startFn).match(/(\$[A-Za-z_][A-Za-z0-9_]*)->$/);
    if (arrowBeforeParen) {
      const clsName = inferVarClass(text, arrowBeforeParen[1], tab);
      if (clsName) {
        const clsMeths = collectClassMethods(clsName, text);
        match = clsMeths.find((m) => m.label === fnName) || null;
      }
    }
    if (!match) {
      const locals = extractLocalSymbols(text);
      const wsMatch = (state.wsSymbols || []).find((s) => (s.fqname === fnName || s.name === fnName) && s.kind === "func");
      match = locals.find((c) => c.label === fnName && c.kind === "local-fn") ||
              (wsMatch ? { label: wsMatch.fqname, detail: wsMatch.signature, doc: (wsMatch.rel || "") + ":" + (wsMatch.line || 1) } : null) ||
              (state.info.completions || []).find((c) => c.label === fnName);
    }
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
    const before = v.slice(0, state.ac.start);
    const after = v.slice(state.ac.end);
    const rawInsert = item.body || item.insert || item.label;
    closeAutocomplete();
    if (item.isSnippet || /\$\{\d+(?::[^}]*)?\}/.test(rawInsert)) {
      expandSnippetAt(ta, before, rawInsert, after);
    } else {
      ta.value = before + rawInsert + after;
      const nextPos = before.length + rawInsert.length;
      ta.setSelectionRange(nextPos, nextPos);
      handleCodeChanged("programmatic");
    }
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
    const res = await window.code_check(tab.path, getRealTabContent(tab));
    if (!res) return;
    tab.diagList = res.diagnostics || [];
    state.wsDiagnostics = [];
    renderEditor();
    renderProblems();
  }

  async function checkWorkspace() {
    if (!window.code_check_workspace || !state.info.workspace) return;
    await saveAll();
    setStatus("Checking all .strada files in workspace...");
    switchBottomTab("problems");
    const res = await window.code_check_workspace(state.info.workspace);
    if (!res) return;
    state.wsDiagnostics = res.diagnostics || [];
    renderProblems();
    setStatus("Workspace check: " + (res.files_checked || 0) + " file(s), " + (res.errors || 0) + " error(s), " + (res.warnings || 0) + " warning(s).");
  }

  function renderProblems() {
    const tab = activeTab();
    const hasWs = state.wsDiagnostics && state.wsDiagnostics.length > 0;
    const scope = state.probScope === "auto" ? (hasWs ? "solution" : "file") : state.probScope;
    const baseList = scope === "solution" ? (state.wsDiagnostics || []) : (tab ? (tab.diagList || []) : []);
    const errTotal = baseList.filter((d) => (d.severity || "error") !== "warning").length;
    const warnTotal = baseList.filter((d) => d.severity === "warning").length;
    const list = baseList.filter((d) => {
      const sev = d.severity || "error";
      if (state.probFilter === "errors") return sev !== "warning";
      if (state.probFilter === "warnings") return sev === "warning";
      return true;
    });
    $("prob-count").textContent = String(baseList.length);
    const wrap = $("pane-problems");
    wrap.innerHTML = "";

    const bar = document.createElement("div");
    bar.className = "prob-filter-bar";
    bar.innerHTML =
      '<div class="prob-pills">' +
      '<button type="button" class="prob-pill' + (state.probFilter === "all" ? " active" : "") + '" data-pf="all">All (' + baseList.length + ")</button>" +
      '<button type="button" class="prob-pill' + (state.probFilter === "errors" ? " active" : "") + '" data-pf="errors">Errors (' + errTotal + ")</button>" +
      '<button type="button" class="prob-pill' + (state.probFilter === "warnings" ? " active" : "") + '" data-pf="warnings">Warnings (' + warnTotal + ")</button>" +
      '<select id="prob-scope-sel" class="tb-select" style="padding:1px 6px;font-size:11px;margin-left:4px;">' +
      '<option value="file"' + (scope === "file" ? " selected" : "") + ">Current File</option>" +
      '<option value="solution"' + (scope === "solution" ? " selected" : "") + ">Entire Solution</option>" +
      "</select></div>" +
      '<div style="display:flex;gap:6px;">' +
      '<button type="button" id="check-ws-btn" class="tb-btn" style="padding:2px 8px;font-size:11px;">✓ Check Entire Project</button>' +
      '<button type="button" id="doctor-open-btn" class="tb-btn" style="padding:2px 8px;font-size:11px;">🩺 Toolchain Doctor</button>' +
      "</div>";
    wrap.appendChild(bar);
    bar.querySelectorAll(".prob-pill").forEach((b) => {
      b.addEventListener("click", () => { state.probFilter = b.dataset.pf; renderProblems(); });
    });
    const scopeSel = bar.querySelector("#prob-scope-sel");
    if (scopeSel) scopeSel.addEventListener("change", (e) => { state.probScope = e.target.value; renderProblems(); });
    const cwsBtn = bar.querySelector("#check-ws-btn");
    if (cwsBtn) cwsBtn.addEventListener("click", checkWorkspace);
    const docBtn = bar.querySelector("#doctor-open-btn");
    if (docBtn) docBtn.addEventListener("click", openDoctorModal);

    if (list.length === 0) {
      const okEl = document.createElement("div");
      okEl.style.cssText = "color:var(--text-faint);font-size:12px;padding:8px 10px;";
      okEl.textContent = baseList.length === 0
        ? ("No syntax or type diagnostics in " + (scope === "solution" ? "workspace." : "active file."))
        : "No diagnostics match the active severity filter.";
      wrap.appendChild(okEl);
      return;
    }
    list.forEach((d) => {
      const row = document.createElement("div");
      row.className = "diag-row";
      const fileLbl = d.rel ? (esc(d.rel) + ":") : "";
      row.innerHTML =
        '<span class="diag-sev ' + esc(d.severity || "error") + '">' + esc(d.severity || "error") + "</span>" +
        '<span style="color:var(--text-dim);">' + fileLbl + "Ln " + (d.line || 1) + "</span>" +
        "<span>" + esc(d.message || "") + "</span>";
      row.addEventListener("click", () => {
        if (d.file && (!tab || d.file !== tab.path)) openFile(d.file, d.line || 1);
        else if (d.line) jumpToLine(d.line);
      });
      wrap.appendChild(row);
    });
  }

  async function refreshOutline() {
    if (state.outlineSubTab === "classes" || state.outlineSubTab === "deps") {
      await refreshClassHierarchy();
      return;
    }
    const tab = activeTab();
    const box = $("outline-list");
    const crumbSel = $("editor-sym-crumb");
    if (!tab || !tab.path.endsWith(".strada") || tab.isForm) {
      box.innerHTML = '<div style="padding:12px;color:var(--text-faint);font-size:12px;">Open a .strada file to inspect symbols.</div>';
      if (crumbSel) { crumbSel.innerHTML = ""; crumbSel.classList.add("hidden"); }
      return;
    }
    const res = await window.code_outline(tab.content);
    const syms = (res && res.symbols) || [];
    if (crumbSel) {
      crumbSel.innerHTML = '<option value="">(Symbols)</option>' + syms.map((s) =>
        '<option value="' + s.line + '">' + esc((s.kind === "package" ? "📦 " : "𝑓 ") + s.name + " :" + s.line) + "</option>"
      ).join("");
      crumbSel.classList.toggle("hidden", syms.length === 0);
    }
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

  async function runCodeMetrics() {
    const pane = $("pane-metrics");
    if (!pane) return;
    pane.innerHTML = '<div style="padding:12px;color:var(--text-faint);font-size:12px;">Calculating workspace code metrics &amp; cyclomatic complexity...</div>';
    if (!window.analyzer_code_metrics) return;
    const res = await window.analyzer_code_metrics(state.info.workspace);
    state.metricsData = res;
    if (!res || !res.ok) {
      pane.innerHTML = '<div style="padding:12px;color:var(--red);font-size:12px;">Could not compute code metrics.</div>';
      return;
    }
    const t = res.totals || {};
    const hotspots = res.hotspots || [];
    const files = res.files || [];
    let html =
      '<div class="prob-filter-bar"><span style="font-size:11px;font-weight:700;color:var(--teal);text-transform:uppercase;">Visual Studio Code Metrics</span>' +
      '<button type="button" id="metrics-refresh-btn" class="tb-btn" style="padding:2px 9px;font-size:11px;">↻ Calculate Code Metrics</button></div>' +
      '<div class="metrics-grid">' +
      '<div class="metrics-kpi"><div class="metrics-kpi-val">' + esc(t.files ?? 0) + '</div><div class="metrics-kpi-lbl">Strada Files</div></div>' +
      '<div class="metrics-kpi"><div class="metrics-kpi-val">' + esc(t.code_lines ?? 0) + '</div><div class="metrics-kpi-lbl">Lines of Code</div></div>' +
      '<div class="metrics-kpi"><div class="metrics-kpi-val">' + esc(t.functions ?? 0) + '</div><div class="metrics-kpi-lbl">Functions</div></div>' +
      '<div class="metrics-kpi"><div class="metrics-kpi-val">' + esc(t.classes ?? 0) + '</div><div class="metrics-kpi-lbl">Packages / Classes</div></div>' +
      '<div class="metrics-kpi"><div class="metrics-kpi-val">' + esc(t.avg_complexity ?? "0.0") + '</div><div class="metrics-kpi-lbl">Avg Complexity</div></div>' +
      '<div class="metrics-kpi"><div class="metrics-kpi-val">' + esc(t.max_complexity ?? 1) + '</div><div class="metrics-kpi-lbl">Max Complexity</div></div>' +
      "</div>";

    if (hotspots.length > 0) {
      html += '<div style="padding:4px 12px;font-size:11px;font-weight:700;color:var(--amber);">Complexity Hotspots (Cyclomatic ≥ 5)</div>' +
        '<table class="prof-table"><thead><tr><th>Function</th><th>Location</th><th>Complexity</th></tr></thead><tbody>' +
        hotspots.map((h) => '<tr class="metric-jump" data-file="' + esc(h.file) + '" data-ln="' + esc(h.line) + '" style="cursor:pointer;">' +
          "<td>" + esc(h.func) + "</td><td>" + esc(h.rel) + ":" + esc(h.line) + "</td><td><strong>" + esc(h.complexity) + "</strong></td></tr>"
        ).join("") + "</tbody></table>";
    }
    if (files.length > 0) {
      html += '<div style="padding:8px 12px 4px 12px;font-size:11px;font-weight:700;color:var(--text-dim);">Per-File Breakdown</div>' +
        '<table class="prof-table"><thead><tr><th>File</th><th>LOC</th><th>Total</th><th>Funcs</th><th>Max Cx</th></tr></thead><tbody>' +
        files.slice(0, 40).map((f) => '<tr class="metric-jump" data-file="' + esc(f.path) + '" data-ln="1" style="cursor:pointer;">' +
          "<td>" + esc(f.rel) + "</td><td>" + esc(f.code_lines) + "</td><td>" + esc(f.lines) + "</td><td>" + esc(f.functions) + "</td><td>" + esc(f.max_complexity) + "</td></tr>"
        ).join("") + "</tbody></table>";
    }
    pane.innerHTML = html;
    const rbtn = pane.querySelector("#metrics-refresh-btn");
    if (rbtn) rbtn.addEventListener("click", runCodeMetrics);
    pane.querySelectorAll(".metric-jump").forEach((tr) => {
      tr.addEventListener("click", () => openFile(tr.dataset.file, Number(tr.dataset.ln) || 1));
    });
  }

  function selectedEngine() {
    return $("engine-select").value || "";
  }

  function selectedBuildConfig() {
    const el = $("build-config");
    return (el && el.value) || state.buildConfig || "debug";
  }

  function updateProcControls() {
    const active = state.runningPid > 1 || state.dbg.active;
    const stopBtn = $("stop-btn");
    const procPill = $("st-proc");
    if (stopBtn) stopBtn.classList.toggle("hidden", !active);
    if (procPill) {
      procPill.classList.toggle("hidden", !active);
      procPill.textContent = state.dbg.active
        ? ("🐞 Debugging" + (state.dbg.line ? (":" + state.dbg.line) : ""))
        : ("● PID " + state.runningPid);
    }
  }

  function startAppLogPoller() {
    clearInterval(state.logTimer);
    state.logTimer = setInterval(async () => {
      if (!state.runningPid || state.runningPid <= 1) {
        clearInterval(state.logTimer);
        state.logTimer = null;
        return;
      }
      if (window.app_log_tail) {
        const lt = await window.app_log_tail(state.logOffset);
        if (lt && lt.ok) {
          state.logOffset = lt.next_offset || state.logOffset;
          if (lt.chunk) appendOutput(lt.chunk.replace(/\n$/, ""));
        }
      }
      if (window.process_status) {
        const ps = await window.process_status(state.runningPid);
        if (ps && !ps.alive) {
          state.runningPid = 0;
          clearInterval(state.logTimer);
          state.logTimer = null;
          updateProcControls();
          setStatus("App exited.");
        }
      }
    }, 700);
  }

  async function stopRunningApp() {
    if (state.dbg.active) {
      await dbgStep("stop");
      return;
    }
    if (state.runningPid > 1 && window.process_stop) {
      const pid = state.runningPid;
      await window.process_stop(pid);
      state.runningPid = 0;
      clearInterval(state.logTimer);
      state.logTimer = null;
      updateProcControls();
      appendOutput("=== Stopped process " + pid + " ===");
      setStatus("Stopped process " + pid);
    }
  }

  function renderProfiler(parsed) {
    const pane = $("pane-profiler");
    if (!pane) return;
    const rows = (parsed && parsed.rows) || [];
    if (rows.length === 0) {
      pane.innerHTML = '<div style="color:var(--text-faint);font-size:12px;">No profiler samples captured. Select "Profile" build config and Run a CLI/profiled program.</div>';
      return;
    }
    let html = (parsed.summary ? ('<div style="font-family:var(--font-mono);font-size:11.5px;color:var(--teal);margin-bottom:6px;">' + esc(parsed.summary) + "</div>") : "") +
      '<table class="prof-table"><thead><tr><th>% Self</th><th>Self (s)</th><th>Total (s)</th><th>Calls</th><th>Function</th></tr></thead><tbody>';
    rows.forEach((r) => {
      html += "<tr><td>" + esc(r.pct) + "</td><td>" + esc(r.self_s) + "</td><td>" + esc(r.total_s) +
        "</td><td>" + esc(String(r.calls)) + "</td><td>" + esc(r.func) + "</td></tr>";
    });
    html += "</tbody></table>";
    pane.innerHTML = html;
  }

  async function handleRunResult(res, alsoRun, targetLabel, cfg) {
    if (!res) {
      appendOutput("RPC error calling compiler.");
      return;
    }
    appendOutput("Engine: " + (res.engine || "auto") + " [" + cfg + "]");
    if (res.output) appendOutput(res.output);
    if (res.ok) {
      if (res.launched && res.pid > 1) {
        state.runningPid = res.pid;
        state.logOffset = 0;
        updateProcControls();
        startAppLogPoller();
      }
      if (alsoRun && cfg === "profile" && window.profile_parse && res.output) {
        const pr = await window.profile_parse(res.output);
        if (pr && pr.rows && pr.rows.length > 0) {
          renderProfiler(pr);
          switchBottomTab("profiler");
        }
      }
      setStatus((alsoRun ? "Launched " : "Built ") + (res.binary || targetLabel));
    } else {
      setStatus("Build failed (exit " + res.code + ")");
      await runCheckNow();
    }
  }

  async function resolveProjectOrActiveTarget() {
    const tab = activeTab();
    if (!tab) {
      if (state.hasProject && state.projectMeta && state.projectMeta.main_file) {
        await saveAll();
        return {
          path: joinPath(state.info.workspace, state.projectMeta.main_file),
          engine: state.projectMeta.engine || selectedEngine(),
          label: state.projectMeta.name || state.projectMeta.main_file
        };
      }
      if (state.solution && state.solution.has_solution && state.solution.startup) {
        const sp = (state.solution.projects || []).find((p) => p.rel === state.solution.startup || p.name === state.solution.startup);
        if (sp && sp.main_file) {
          await saveAll();
          return {
            path: joinPath(sp.path, sp.main_file),
            engine: sp.engine || selectedEngine(),
            label: sp.name || sp.main_file
          };
        }
      }
      return null;
    }
    if (tab.isForm) {
      const form = designer ? designer.form : JSON.parse(tab.content || "{}");
      tab.content = designer ? designer.toJSON() : tab.content;
      await window.fs_write(tab.path, tab.content);
      tab.savedContent = tab.content;
      tab.dirty = false;
      renderTabs();
      const hPath = formHandlersPathFor(tab.path, form);
      let hText = await flushOpenHandlersTab(hPath);
      if (!hText && window.form_handlers_load) {
        const hl = await window.form_handlers_load(tab.path, form);
        if (hl && hl.ok) hText = hl.content || "";
      }
      const sres = await window.form_sync_files(tab.path, form, hText);
      await refreshTree();
      applyFormSyncResult(sres);
      const rp = (sres && sres.ui_path) || joinPath(state.info.workspace, (form.name || "MainForm") + ".strada");
      return { path: rp, engine: form.engine || selectedEngine(), label: rp.replace(/^.*\//, "") };
    }

    if (tab.dirty) await saveTab();
    if (tab.name.endsWith("Handlers.strada")) {
      const matchingForm = findMatchingFormForHandlers(tab.path);
      if (matchingForm) {
        const synced = await syncFormPairFromHandlers(tab.path, tab.content, matchingForm);
        if (synced && synced.sres && synced.sres.ui_path) {
          return {
            path: synced.sres.ui_path,
            engine: (synced.formObj && synced.formObj.engine) || selectedEngine(),
            label: synced.sres.ui_path.replace(/^.*\//, "")
          };
        }
      }
    } else if (state.hasProject && state.projectMeta && state.projectMeta.main_file) {
      const hasMain = /(?:^|\n)\s*func\s+main\s*\(/.test(tab.content || "");
      if (!hasMain) {
        await saveAll();
        return {
          path: joinPath(state.info.workspace, state.projectMeta.main_file),
          engine: state.projectMeta.engine || selectedEngine(),
          label: state.projectMeta.name || state.projectMeta.main_file
        };
      }
    } else if (state.solution && state.solution.has_solution && state.solution.startup) {
      const sp = (state.solution.projects || []).find((p) => p.rel === state.solution.startup || p.name === state.solution.startup);
      if (sp && sp.main_file) {
        const hasMain = /(?:^|\n)\s*func\s+main\s*\(/.test(tab.content || "");
        if (!hasMain) {
          await saveAll();
          return {
            path: joinPath(sp.path, sp.main_file),
            engine: sp.engine || selectedEngine(),
            label: sp.name || sp.main_file
          };
        }
      }
    }
    return { path: tab.path, engine: selectedEngine(), label: tab.name };
  }

  async function runProject(alsoRun) {
    if (!state.hasProject || !state.projectMeta || !state.projectMeta.main_file) {
      setStatus("No strada-project.json startup entry configured.");
      return;
    }
    await saveAll();
    const entryRel = String(state.projectMeta.main_file);
    const entryAbs = joinPath(state.info.workspace, entryRel);
    const stem = entryRel.replace(/^.*\//, "").replace(/\.strada$/, "");
    const formPath = findFormNodeInTree(state.tree, stem);
    if (formPath && window.form_sync_files) {
      const fobj = await readFormObjForPath(formPath);
      if (fobj) {
        const hPath = formHandlersPathFor(formPath, fobj);
        let hText = await flushOpenHandlersTab(hPath);
        if (!hText && window.form_handlers_load) {
          const hl = await window.form_handlers_load(formPath, fobj);
          if (hl && hl.ok) hText = hl.content || "";
        }
        const sres = await window.form_sync_files(formPath, fobj, hText);
        applyFormSyncResult(sres);
      }
    }

    const eng = state.projectMeta.engine || selectedEngine();
    const cfg = selectedBuildConfig();
    switchBottomTab("output");
    appendOutput((alsoRun ? "=== Build & Run Project: " : "=== Build Project: ") + (state.projectMeta.name || entryRel) + " (" + cfg + ") ===", true);
    setStatus((alsoRun ? "Running " : "Building ") + (state.projectMeta.name || entryRel) + "...");

    const res = alsoRun
      ? await window.code_run(entryAbs, eng, cfg)
      : await window.code_build(entryAbs, eng, cfg);
    await handleRunResult(res, alsoRun, entryRel, cfg);
  }

  async function runBuild(alsoRun) {
    const tgt = await resolveProjectOrActiveTarget();
    if (!tgt) {
      setStatus("Open a .strada file or Form Designer first.");
      return;
    }
    const cfg = selectedBuildConfig();
    switchBottomTab("output");
    appendOutput((alsoRun ? "=== Build & Run: " : "=== Build: ") + tgt.label + " (" + cfg + ") ===", true);
    setStatus(alsoRun ? "Building & running..." : "Building...");

    const res = alsoRun
      ? await window.code_run(tgt.path, tgt.engine, cfg)
      : await window.code_build(tgt.path, tgt.engine, cfg);
    await handleRunResult(res, alsoRun, tgt.label, cfg);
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

  function applyFormSyncResult(sres) {
    if (!sres || !sres.ok) return;
    if (sres.ui_path) updateOpenTabContent(sres.ui_path, sres.code || "");
    if (sres.handlers_path && typeof sres.handlers_content === "string" && sres.handlers_content.length > 0) {
      updateOpenTabContent(sres.handlers_path, sres.handlers_content);
    }
  }

  async function syncFormPairFromHandlers(handlersPath, handlersContent, formPath) {
    const formObj = await readFormObjForPath(formPath);
    if (!formObj || !window.form_sync_files) return null;
    const sres = await window.form_sync_files(formPath, formObj, handlersContent || "");
    applyFormSyncResult(sres);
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
    let opts = '<option value="__form__">' + esc("(Form) " + (formObj.name || "Form")) + "</option>";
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
    objSel.innerHTML = opts;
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

  function syncVbBarFromCursor(codeText, line1) {
    if (!state.vbContext || !state.vbContext.formObj || !$("ed-vb-obj") || !$("ed-vb-ev")) return;
    const lines = String(codeText || "").split("\n");
    let fnName = "";
    for (let i = Math.min(lines.length - 1, Math.max(0, line1 - 1)); i >= 0; i--) {
      const m = lines[i].match(/^\s*(?:(?:async|private)\s+)*func\s+([A-Za-z_][A-Za-z0-9_]*)\s*\(/);
      if (m) {
        fnName = m[1];
        break;
      }
    }
    if (!fnName) return;
    const formObj = state.vbContext.formObj;
    const sanitize = (global.FormEventMeta && global.FormEventMeta.sanitizeIdent)
      || ((s, fb) => String(s || "").replace(/[^A-Za-z0-9_]/g, "_") || fb || "item");
    const fevs = (formObj.events && typeof formObj.events === "object") ? formObj.events : {};
    const fSpecs = (global.FormEventMeta && global.FormEventMeta.FORM_EVENT_SPECS) || [{ key: "onLoad" }, { key: "onClosing" }, { key: "onKeyDown" }, { key: "onRightClick" }];
    for (let i = 0; i < fSpecs.length; i++) {
      const fk = fSpecs[i].key;
      const bound = String(fevs[fk] || "").trim();
      if (bound === fnName || fnName === ("on_form_" + sanitize(fk, "onLoad"))) {
        if ($("ed-vb-obj").value !== "__form__") {
          $("ed-vb-obj").value = "__form__";
          populateVbEventOptions();
        }
        $("ed-vb-ev").value = fk;
        return;
      }
    }
    const menus = formObj.menubar || [];
    for (let mi = 0; mi < menus.length; mi++) {
      const items = (menus[mi] && menus[mi].items) || [];
      for (let ii = 0; ii < items.length; ii++) {
        if (items[ii] && String(items[ii].onClick || "").trim() === fnName) {
          const mk = "menu:" + mi + ":" + ii;
          if ($("ed-vb-obj").value !== mk) {
            $("ed-vb-obj").value = mk;
            populateVbEventOptions();
          }
          return;
        }
      }
    }
    const ws = formObj.widgets || [];
    for (let wi = 0; wi < ws.length; wi++) {
      const w = ws[wi];
      const wevs = (w && w.events && typeof w.events === "object") ? Object.assign({}, w.events) : {};
      if (w && w.onClick && !wevs.onClick) wevs.onClick = w.onClick;
      const keys = Object.keys(wevs);
      for (let ki = 0; ki < keys.length; ki++) {
        if (String(wevs[keys[ki]] || "").trim() === fnName) {
          if ($("ed-vb-obj").value !== w.id) {
            $("ed-vb-obj").value = w.id;
            populateVbEventOptions();
          }
          if (Array.from($("ed-vb-ev").options).some((o) => o.value === keys[ki])) {
            $("ed-vb-ev").value = keys[ki];
          }
          return;
        }
      }
    }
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
      FORM_EVENT_SPECS: [{ key: "onLoad", label: "Form Load (Runs on startup)" }, { key: "onClosing", label: "Form Closing" }, { key: "onKeyDown", label: "Key Pressed (Read $ctx->key())" }, { key: "onRightClick", label: "Form Right-Click" }],
      defaultEventForType: () => "onClick"
    };

    if (objKey === "__form__") {
      const fevs = (formObj.events && typeof formObj.events === "object") ? formObj.events : {};
      const fSpecs = meta.FORM_EVENT_SPECS || [
        { key: "onLoad", label: "Form Load (Runs on startup)" },
        { key: "onClosing", label: "Form Closing (Call $ctx->cancel_close() to veto)" },
        { key: "onKeyDown", label: "Key Pressed (Read $ctx->key())" },
        { key: "onRightClick", label: "Dialog Background Right-Click" }
      ];
      const prevEv = evSel.value;
      evSel.innerHTML = fSpecs.map((s) => {
        const bound = String(fevs[s.key] || "").trim();
        const label = (bound ? "● " : "○ ") + s.key + (bound ? " (" + bound + ")" : " — " + s.label);
        return '<option value="' + esc(s.key) + '">' + esc(label) + "</option>";
      }).join("");
      if (prevEv && Array.from(evSel.options).some((o) => o.value === prevEv)) {
        evSel.value = prevEv;
      } else {
        evSel.value = "onLoad";
      }
      return;
    }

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

    const specs = (w && w.type === "timer")
      ? meta.EVENT_SPECS.filter((s) => s.key === "onTick")
      : meta.EVENT_SPECS.filter((s) => s.key !== "onTick");
    const prevEv = evSel.value;
    evSel.innerHTML = specs.map((s) => {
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

    if (objKey === "__form__") {
      if (!formObj.events || typeof formObj.events !== "object") formObj.events = {};
      const curVal = String(formObj.events[evName] || "").trim();
      fnName = /^[A-Za-z_][A-Za-z0-9_]*$/.test(curVal) ? curVal : ("on_form_" + sanitize(evName, "onLoad"));
      formObj.events[evName] = fnName;
      widLabel = "form";
    } else if (objKey.startsWith("menu:")) {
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
    applyFormSyncResult(sres);

    state.vbSelectionHint = evSpec.kind === "widget"
      ? { obj: evSpec.wid, ev: evSpec.ev }
      : (evSpec.kind === "form" ? { obj: "__form__", ev: evSpec.ev } : null);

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
    applyFormSyncResult(sres);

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
      onRenameWidget: async (form, widget, oldId, newId) => {
        const tab = activeTab();
        const fpath = (tab && tab.isForm) ? tab.path : joinPath(state.info.workspace, (form.name || "MainForm") + ".sform.json");
        if (!window.form_rename_widget) return;
        const r = await window.form_rename_widget(fpath, form, oldId, newId);
        if (!r || r.ok !== 1) {
          setStatus("Rename widget failed: " + ((r && r.error) || "unknown error"));
          return;
        }
        if (r.form && designer) {
          designer.loadForm(JSON.stringify(r.form, null, 2), fpath);
        }
        if (tab && tab.isForm) {
          tab.content = designer ? designer.toJSON() : JSON.stringify(r.form || form, null, 2);
          tab.savedContent = tab.content;
          tab.dirty = false;
          renderTabs();
        }
        applyFormSyncResult(r);
        await refreshTree();
        setStatus("Renamed '" + oldId + "' -> '" + r.new_id + "' (" + (r.refs_updated || 0) + " references updated)");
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
          applyFormSyncResult(sres);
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
    applyFormSyncResult(sres);
    const runPath = (sres && sres.ui_path) || joinPath(state.info.workspace, (form.name || "MainForm") + ".strada");

    switchBottomTab("output");
    appendOutput("=== Build & Run Form [" + form.engine + "]: " + runPath + " ===", true);
    setStatus("Compiling & launching " + form.engine + " app...");
    const cfg = selectedBuildConfig();
    const res = await window.code_run(runPath, form.engine, cfg);
    await handleRunResult(res, true, runPath.replace(/^.*\//, ""), cfg);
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
    { key: "auto_save", cat: "editor", title: "Auto-Save Modified Files", sub: "Automatically save dirty files cleanly shortly after editing stops.", type: "checkbox" },
    { key: "show_minimap", cat: "appearance", title: "Editor Code Minimap", sub: "Show clickable overview minimap on the right side of the code editor.", type: "checkbox" },
    { key: "live_check", cat: "editor", title: "Live strada --check Diagnostics", sub: "Continuously run syntax & type checks in the background.", type: "checkbox" },
    { key: "live_check_delay_ms", cat: "editor", title: "Live Check Delay (ms)", sub: "Debounce delay in milliseconds after typing stops.", type: "number", min: 150, max: 3000 },
    { key: "default_engine", cat: "designer", title: "Default Form UI Engine", sub: "Default strada-ui backend selected for new forms and projects.", type: "select", options: [["libui", "libui-ng (Native Desktop)"], ["gtk4", "GTK 4"], ["stradagui", "StradaGUI (Portable -> libui)"], ["stradagui-gtk4", "StradaGUI (Portable -> GTK 4)"], ["webview", "WebView (HTML/CSS/JS)"], ["mobile", "Mobile (iOS & Android)"]] },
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
    const showMm = Number(state.settings.show_minimap ?? 1) === 1;
    const ep = document.querySelector(".editor-primary");
    if (ep) ep.classList.toggle("no-minimap", !showMm);
    if ($("editor-minimap")) $("editor-minimap").classList.toggle("hidden", !showMm);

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
    if ($("pm-launch-args")) m.launch_args = $("pm-launch-args").value.trim();
    if ($("pm-launch-env")) m.launch_env = $("pm-launch-env").value.trim();
    if ($("pm-inc-dirs")) m.include_dirs = $("pm-inc-dirs").value.trim();
    if ($("pm-c-inc")) m.c_includes = $("pm-c-inc").value.trim();
    if ($("pm-link-flags")) m.link_flags = $("pm-link-flags").value.trim();
    if ($("pm-pre-build")) m.pre_build = $("pm-pre-build").value.trim();
    if ($("pm-post-build")) m.post_build = $("pm-post-build").value.trim();
    if (Array.isArray(m.launch_profiles) && m.launch_profiles.length > 0) {
      m.active_profile = m.active_profile || m.launch_profiles[0].name || "Default";
    }
    m.icon_glyph = $("pm-glyph").value;
    m.icon_shape = $("pm-shape").value;
    m.icon_bg1 = $("pm-bg1").value;
    m.icon_bg2 = $("pm-bg2").value;
    m.icon_fg = $("pm-fg").value;
    return m;
  }

  async function loadPackageBrowser() {
    if (!window.packages_list) return;
    const res = await window.packages_list();
    if (res && res.ok && Array.isArray(res.packages)) {
      state.pkgList = res.packages;
      renderPackageBrowser();
    }
  }

  function renderPackageBrowser() {
    const host = $("pm-pkg-list");
    if (!host) return;
    const q = ($("pm-pkg-filter") ? $("pm-pkg-filter").value : "").trim().toLowerCase();
    const list = (state.pkgList || []).filter((p) =>
      !q || p.name.toLowerCase().includes(q) || (p.desc || "").toLowerCase().includes(q) || (p.category || "").toLowerCase().includes(q)
    );
    host.innerHTML = "";
    if (!list.length) {
      host.innerHTML = '<div style="font-size:11px;color:var(--text-faint);padding:6px;">No matching packages.</div>';
      return;
    }
    list.forEach((p) => {
      const row = document.createElement("div");
      row.className = "pkg-row";
      row.innerHTML =
        '<div style="min-width:0;flex:1;">' +
        '<div class="pkg-name">' + esc(p.name) + ' <span style="font-weight:400;font-size:10px;color:var(--teal);">(' + esc(p.category) + ")</span></div>" +
        '<div class="pkg-desc">' + esc(p.desc || "") + "</div></div>" +
        '<div style="display:flex;gap:4px;flex-shrink:0;">' +
        '<button type="button" class="tb-btn pkg-use-btn" style="padding:2px 7px;font-size:10.5px;">+ use</button>' +
        '<button type="button" class="tb-btn pkg-lib-btn" style="padding:2px 7px;font-size:10.5px;" title="Add folder to -L library paths">+ -L</button>' +
        "</div>";
      row.querySelector(".pkg-use-btn").addEventListener("click", () => {
        const tab = activeTab();
        if (!tab || tab.isForm || !tab.path.endsWith(".strada")) {
          setStatus("Open a .strada file first to insert " + p.use_stmt);
          return;
        }
        if (tab.content.includes(p.use_stmt)) {
          setStatus(p.use_stmt + " is already imported in " + tab.name);
          return;
        }
        const lines = tab.content.split("\n");
        let insAt = 0;
        for (let i = 0; i < lines.length && i < 20; i++) {
          if (/^\s*(?:package|version|use)\b/.test(lines[i])) insAt = i + 1;
        }
        lines.splice(insAt, 0, p.use_stmt);
        tab.content = lines.join("\n");
        tab.dirty = tab.content !== tab.savedContent;
        $("code-input").value = tab.content;
        renderTabs();
        renderEditor();
        setStatus("Inserted '" + p.use_stmt + "' into " + tab.name);
      });
      row.querySelector(".pkg-lib-btn").addEventListener("click", () => {
        const el = $("pm-inc-dirs");
        if (!el || !p.dir) return;
        const cur = el.value.trim();
        if (!cur.split(/\s+/).includes(p.dir)) {
          el.value = cur ? (cur + " " + p.dir) : p.dir;
        }
        setStatus("Added -L " + p.dir + " (click Save strada-project.json to persist)");
      });
      host.appendChild(row);
    });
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
      if ($("pm-launch-args")) $("pm-launch-args").value = m.launch_args || "";
      if ($("pm-launch-env")) $("pm-launch-env").value = m.launch_env || "";
      if ($("pm-inc-dirs")) $("pm-inc-dirs").value = m.include_dirs || "";
      if ($("pm-c-inc")) $("pm-c-inc").value = m.c_includes || "";
      if ($("pm-link-flags")) $("pm-link-flags").value = m.link_flags || "";
      if ($("pm-pre-build")) $("pm-pre-build").value = m.pre_build || "";
      if ($("pm-post-build")) $("pm-post-build").value = m.post_build || "";
      $("pm-glyph").value = m.icon_glyph || "S";
      $("pm-shape").value = m.icon_shape || "squircle";
      $("pm-bg1").value = m.icon_bg1 || "#ff6a52";
      $("pm-bg2").value = m.icon_bg2 || "#7c3aed";
      $("pm-fg").value = m.icon_fg || "#ffffff";
      $("pm-icon-status").textContent = m.icns ? ("Configured icon: " + m.icon + " / " + m.icns) : "";
    }
    renderLaunchProfilesInStudio();
    renderLaunchProfileSelect();
    loadPackageBrowser();
    renderIconPreview();
    setStatus("Project Identity, Build & Packages Studio");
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
      state.hasProject = true;
      state.projectMeta = res.meta;
      renderProjectCard();
      renderLaunchProfileSelect();
      renderLaunchProfilesInStudio();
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
    const glob = $("srch-glob-input") ? $("srch-glob-input").value.trim() : "";
    const res = window.ws_search_adv
      ? await window.ws_search_adv(
          state.info.workspace,
          q,
          state.searchFlags.regex ? 1 : 0,
          state.searchFlags.caseSens ? 1 : 0,
          state.searchFlags.wholeWord ? 1 : 0,
          glob
        )
      : await window.fs_search(state.info.workspace, q);
    if (res && res.ok === 0 && res.error) {
      out.innerHTML = '<div style="padding:10px;color:var(--red);">' + esc(res.error) + "</div>";
      return;
    }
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

  async function runWorkspaceReplace() {
    const q = $("search-input").value;
    const rep = $("replace-ws-input").value;
    if (!q) { setStatus("Enter a search term first."); return; }
    const ok = await showConfirmDialog("Replace Across Workspace", 'Replace all occurrences of "' + q + '" with "' + rep + '" across workspace files?', "Replace All", true);
    if (!ok) return;
    await saveAll();
    const res = await window.fs_replace_all(state.info.workspace, q, rep);
    if (res && res.ok) {
      for (const p of res.paths || []) {
        const r = await window.fs_read(p);
        if (r && r.ok) updateOpenTabContent(p, r.content || "");
      }
      await runWorkspaceSearch();
      setStatus("Replaced " + (res.replacements || 0) + " occurrence(s) in " + (res.files_changed || 0) + " file(s).");
    }
  }

  // ------------------------------------------------------------------
  // Visual Studio Code Navigation, Refactoring, Format & Quick Open
  // ------------------------------------------------------------------
  function getSymbolUnderCursor() {
    const tab = activeTab();
    if (!tab || tab.isForm) return "";
    const ta = $("code-input");
    return extractSymbolAt(ta.value, ta.selectionStart || 0);
  }

  async function goToDefinition() {
    const sym = getSymbolUnderCursor();
    if (!sym || !window.code_find_def) {
      setStatus("Place cursor on a symbol to Go to Definition (F12).");
      return;
    }
    await saveAll();
    const res = await window.code_find_def(state.info.workspace, sym);
    if (res && res.found && res.path) {
      await openFile(res.path, res.line || 1);
      setStatus("Definition: " + sym + " (" + (res.rel || res.path) + ":" + res.line + ")");
    } else {
      const h = await window.code_hover(sym);
      if (h && h.found) {
        setStatus("Built-in " + h.label + ": " + (h.signature || ""));
      } else {
        setStatus("No workspace definition found for '" + sym + "'.");
      }
    }
  }

  async function findAllReferences(explicitSym) {
    const sym = explicitSym || getSymbolUnderCursor();
    if (!sym || !window.code_find_refs) {
      setStatus("Place cursor on a symbol to Find References (Shift+F12).");
      return;
    }
    await saveAll();
    const res = await window.code_find_refs(state.info.workspace, sym);
    const matches = (res && res.matches) || [];
    state.refs = matches;
    state.refsSymbol = sym;
    const cnt = $("refs-count");
    if (cnt) cnt.textContent = String(matches.length);
    const pane = $("pane-refs");
    if (pane) {
      pane.innerHTML = "";
      if (matches.length === 0) {
        pane.innerHTML = '<div style="color:var(--text-faint);font-size:12px;">No references found for "' + esc(sym) + '".</div>';
      } else {
        matches.forEach((m) => {
          const row = document.createElement("div");
          row.className = "diag-row";
          row.innerHTML =
            '<span class="diag-sev" style="background:var(--accent-soft);color:var(--accent);">ref</span>' +
            '<span style="color:var(--teal);">' + esc(m.rel || m.path) + ":" + m.line + "</span>" +
            '<span style="color:var(--text-dim);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">' + esc(m.text) + "</span>";
          row.addEventListener("click", () => openFile(m.path, m.line));
          pane.appendChild(row);
        });
      }
    }
    switchBottomTab("refs");
    setStatus("Found " + matches.length + " reference(s) to " + sym);
  }

  async function renameSymbol() {
    const sym = getSymbolUnderCursor();
    if (!sym) { setStatus("Place cursor on a symbol to Rename (F2)."); return; }
    const bare = sym.indexOf("::") >= 0 ? sym.slice(sym.lastIndexOf("::") + 2) : sym;
    const next = await showInputDialog("Rename Symbol Across Workspace", bare, "Rename all occurrences of '" + bare + "' to:");
    if (!next || !next.trim() || next.trim() === bare) return;
    await saveAll();
    const res = await window.fs_replace_all(state.info.workspace, bare, next.trim());
    if (res && res.ok) {
      for (const p of res.paths || []) {
        const r = await window.fs_read(p);
        if (r && r.ok) updateOpenTabContent(p, r.content || "");
      }
      refreshGit();
      setStatus("Renamed '" + bare + "' -> '" + next.trim() + "' (" + (res.replacements || 0) + " edits).");
    }
  }

  function formatDocument() {
    const tab = activeTab();
    if (!tab || tab.isForm || !tab.path.endsWith(".strada") || !global.StradaLang.formatStrada) {
      setStatus("Format Document applies to .strada files.");
      return;
    }
    expandAllFoldsForTab(tab);
    const ta = $("code-input");
    const ts = (state.settings && state.settings.tab_size) || 4;
    const formatted = global.StradaLang.formatStrada(ta.value, ts);
    if (formatted === ta.value) {
      setStatus("Document already formatted.");
      return;
    }
    ta.value = formatted;
    handleCodeChanged("programmatic");
    setStatus("Formatted " + tab.name);
  }

  async function promptGoToLine() {
    const tab = activeTab();
    if (!tab || tab.isForm) return;
    const cur = getCursorLineCol().line;
    const ans = await showInputDialog("Go to Line", String(cur), "Enter 1-based line number:");
    if (!ans) return;
    const ln = parseInt(ans.trim(), 10);
    if (ln > 0) jumpToLine(ln);
  }

  function flattenWorkspaceFiles(nodes, out) {
    for (const n of nodes || []) {
      if (n.is_dir) flattenWorkspaceFiles(n.children || [], out);
      else out.push({ path: n.path, name: n.name, rel: n.rel || normalizeRelPath(n.path) });
    }
  }

  function openQuickOpen() {
    $("quickopen-modal").classList.remove("hidden");
    $("quickopen-input").value = "";
    state.quickOpenIdx = 0;
    filterQuickOpen();
    setTimeout(() => $("quickopen-input").focus(), 20);
  }

  function closeQuickOpen() {
    $("quickopen-modal").classList.add("hidden");
  }

  function filterQuickOpen() {
    const all = [];
    flattenWorkspaceFiles(state.tree, all);
    const q = $("quickopen-input").value.trim().toLowerCase();
    state.quickOpenItems = all.filter((f) => !q || f.rel.toLowerCase().includes(q) || f.name.toLowerCase().includes(q)).slice(0, 60);
    state.quickOpenIdx = Math.min(state.quickOpenIdx, Math.max(0, state.quickOpenItems.length - 1));
    const list = $("quickopen-list");
    list.innerHTML = "";
    state.quickOpenItems.forEach((f, idx) => {
      const row = document.createElement("div");
      row.className = "palette-item" + (idx === state.quickOpenIdx ? " selected" : "");
      row.innerHTML = "<span>" + esc(f.name) + '</span><span style="color:var(--text-faint);font-family:var(--font-mono);font-size:11px;">' + esc(f.rel) + "</span>";
      row.addEventListener("click", () => { closeQuickOpen(); openFile(f.path); });
      list.appendChild(row);
    });
  }

  async function refreshWorkspaceSymbols() {
    if (!window.analyzer_workspace_symbols || !state.info.workspace) return;
    const res = await window.analyzer_workspace_symbols(state.info.workspace, "");
    if (res && res.ok && Array.isArray(res.symbols)) {
      state.wsSymbols = res.symbols;
    }
  }

  async function openSymOpen() {
    const m = $("symopen-modal");
    if (!m) return;
    m.classList.remove("hidden");
    $("symopen-input").value = "";
    state.symOpenIdx = 0;
    if (state.wsSymbols.length === 0) await refreshWorkspaceSymbols();
    filterSymOpen();
    setTimeout(() => $("symopen-input").focus(), 20);
  }

  function closeSymOpen() {
    const m = $("symopen-modal");
    if (m) m.classList.add("hidden");
  }

  function filterSymOpen() {
    const q = ($("symopen-input").value || "").trim().toLowerCase();
    state.symOpenItems = (state.wsSymbols || []).filter((s) =>
      !q || (s.fqname || "").toLowerCase().includes(q) || (s.name || "").toLowerCase().includes(q) || (s.rel || "").toLowerCase().includes(q)
    ).slice(0, 60);
    state.symOpenIdx = Math.min(state.symOpenIdx, Math.max(0, state.symOpenItems.length - 1));
    const list = $("symopen-list");
    if (!list) return;
    list.innerHTML = "";
    state.symOpenItems.forEach((s, idx) => {
      const row = document.createElement("div");
      row.className = "palette-item" + (idx === state.symOpenIdx ? " selected" : "");
      row.innerHTML =
        '<span><span style="color:var(--teal);font-family:var(--font-mono);font-size:10.5px;">[' + esc(s.kind || "sym") + "]</span> " +
        esc(s.fqname || s.name) +
        '</span><span style="color:var(--text-faint);font-family:var(--font-mono);font-size:11px;">' + esc((s.rel || "") + ":" + (s.line || 1)) + "</span>";
      row.addEventListener("click", () => { closeSymOpen(); openFile(s.file, s.line || 1); });
      list.appendChild(row);
    });
  }

  async function showCallHierarchy(explicitSym) {
    const sym = explicitSym || getSymbolUnderCursor();
    if (!sym || !window.analyzer_call_hierarchy) {
      setStatus("Place cursor on a function symbol to view Call Hierarchy (Shift+Alt+H).");
      return;
    }
    await saveAll();
    const res = await window.analyzer_call_hierarchy(state.info.workspace, sym);
    const inc = (res && res.incoming) || [];
    const out = (res && res.outgoing) || [];
    const cnt = $("refs-count");
    if (cnt) cnt.textContent = String(inc.length + out.length);
    const pane = $("pane-refs");
    if (pane) {
      pane.innerHTML = '<div style="font-size:11px;font-weight:700;color:var(--teal);margin-bottom:4px;">CALL HIERARCHY: ' + esc(sym) + "</div>";
      const addSection = (title, items, badge, color) => {
        const hdr = document.createElement("div");
        hdr.style.cssText = "font-size:10.5px;font-weight:700;color:var(--text-dim);margin:6px 0 3px 0;";
        hdr.textContent = title + " (" + items.length + ")";
        pane.appendChild(hdr);
        if (items.length === 0) {
          const emp = document.createElement("div");
          emp.style.cssText = "color:var(--text-faint);font-size:11.5px;padding-left:8px;";
          emp.textContent = "None";
          pane.appendChild(emp);
          return;
        }
        items.forEach((it) => {
          const row = document.createElement("div");
          row.className = "diag-row";
          const label = it.caller || it.callee || "";
          row.innerHTML =
            '<span class="diag-sev" style="background:rgba(0,0,0,0.22);color:' + color + ';">' + badge + "</span>" +
            '<span style="color:var(--teal);font-weight:600;">' + esc(label) + "</span>" +
            '<span style="color:var(--text-dim);">' + esc((it.rel || it.file || "") + ":" + (it.line || 1)) + "</span>";
          row.addEventListener("click", () => openFile(it.file, it.line || 1));
          pane.appendChild(row);
        });
      };
      addSection("INCOMING CALLERS", inc, "caller", "var(--amber)");
      addSection("OUTGOING CALLEES", out, "calls", "var(--green)");
    }
    switchBottomTab("refs");
    setStatus("Call Hierarchy for " + sym + ": " + inc.length + " incoming, " + out.length + " outgoing.");
  }

  async function openDoctorModal() {
    const m = $("doctor-modal");
    const body = $("doctor-body");
    if (!m || !body || !window.toolchain_doctor) return;
    m.classList.remove("hidden");
    body.innerHTML = '<div style="padding:12px;color:var(--text-faint);">Inspecting Strada toolchain...</div>';
    const res = await window.toolchain_doctor();
    const checks = (res && res.checks) || [];
    body.innerHTML = checks.map((c) =>
      '<div class="doc-check-row">' +
      '<div><strong>' + (c.ok ? '<span style="color:var(--green);">✓</span> ' : '<span style="color:var(--red);">✗</span> ') +
      esc(c.name) + '</strong><div style="font-size:11px;color:var(--text-dim);font-family:var(--font-mono);margin-top:2px;">' + esc(c.detail || "") + "</div></div>" +
      '<span class="diag-sev" style="background:' + (c.ok ? "rgba(16,185,129,0.16);color:var(--green)" : "rgba(239,68,68,0.16);color:var(--red)") + ';">' +
      (c.ok ? "READY" : "MISSING") + "</span></div>"
    ).join("");
  }

  // ------------------------------------------------------------------
  // Source Control (Git)
  // ------------------------------------------------------------------
  async function refreshGit() {
    if (!window.git_status || !state.info.workspace) return;
    const st = await window.git_status(state.info.workspace);
    const stPill = $("st-git");
    const badge = $("git-badge");
    const branchLbl = $("git-branch-lbl");
    const changesEl = $("git-changes-list");
    const logEl = $("git-log-list");
    const commitBox = $("git-commit-box");
    const initWrap = $("git-init-wrap");
    const brBar = $("git-branch-bar");
    const brSel = $("git-branch-sel");

    if (!st || !st.is_repo) {
      state.git = { is_repo: false, branch: "", branches: [], files: [], commits: [] };
      if (stPill) stPill.classList.add("hidden");
      if (badge) badge.classList.add("hidden");
      if (branchLbl) branchLbl.textContent = "No Git Repo";
      if (commitBox) commitBox.classList.add("hidden");
      if (brBar) brBar.classList.add("hidden");
      if (initWrap) initWrap.classList.remove("hidden");
      if (changesEl) changesEl.innerHTML = '<div style="padding:10px;color:var(--text-faint);font-size:12px;">Not a Git repository yet. Initialize Git to track changes, branches, diffs, and commits.</div>';
      if (logEl) logEl.innerHTML = "";
      return;
    }

    const files = st.files || [];
    state.git = { is_repo: true, branch: st.branch || "main", branches: [], files, commits: [] };
    if (initWrap) initWrap.classList.add("hidden");
    if (brBar) brBar.classList.remove("hidden");
    if (window.git_branches && brSel) {
      const br = await window.git_branches(state.info.workspace);
      if (br && br.ok && Array.isArray(br.branches)) {
        state.git.branches = br.branches;
        if (br.current) state.git.branch = br.current;
        brSel.innerHTML = br.branches.map((b) => '<option value="' + esc(b) + '"' + (b === state.git.branch ? " selected" : "") + ">" + esc(b) + "</option>").join("");
      }
    }
    if (stPill) {
      stPill.classList.remove("hidden");
      stPill.textContent = "⎇ " + state.git.branch + (files.length ? (" (" + files.length + ")") : "");
    }
    if (badge) {
      badge.classList.toggle("hidden", files.length === 0);
      badge.textContent = String(files.length);
    }
    if (branchLbl) branchLbl.textContent = "⎇ " + state.git.branch;
    if (commitBox) commitBox.classList.remove("hidden");

    if (changesEl) {
      changesEl.innerHTML = "";
      if (files.length === 0) {
        changesEl.innerHTML = '<div style="padding:8px 10px;color:var(--text-faint);font-size:11.5px;">Working tree clean.</div>';
      } else {
        files.forEach((f) => {
          const row = document.createElement("div");
          row.className = "git-row";
          const stChar = esc(f.status || "M");
          row.innerHTML =
            '<span class="git-st ' + stChar + '">' + stChar + "</span>" +
            '<span style="flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;" title="' + esc(f.path) + '">' + esc(f.path) + "</span>" +
            (f.staged
              ? '<button type="button" class="icon-btn git-unstage" title="Unstage">−</button>'
              : '<button type="button" class="icon-btn git-stage" title="Stage">+</button>') +
            '<button type="button" class="icon-btn git-discard" title="Discard Changes">↺</button>';
          row.addEventListener("click", (ev) => {
            if (ev.target.closest("button")) return;
            openGitDiff(f.path, !!f.staged);
          });
          const sb = row.querySelector(".git-stage");
          if (sb) sb.addEventListener("click", async () => { await window.git_stage(state.info.workspace, f.path); refreshGit(); });
          const ub = row.querySelector(".git-unstage");
          if (ub) ub.addEventListener("click", async () => { await window.git_unstage(state.info.workspace, f.path); refreshGit(); });
          const db = row.querySelector(".git-discard");
          if (db) db.addEventListener("click", async () => {
            const ok = await showConfirmDialog("Discard Changes", "Discard working changes in " + f.path + "?", "Discard", true);
            if (!ok) return;
            await window.git_discard(state.info.workspace, f.path);
            await refreshTree();
            refreshGit();
          });
          changesEl.appendChild(row);
        });
      }
    }

    if (logEl && window.git_log) {
      const lr = await window.git_log(state.info.workspace, 12);
      const commits = (lr && lr.commits) || [];
      logEl.innerHTML = "";
      commits.forEach((c) => {
        const el = document.createElement("div");
        el.className = "git-row";
        el.innerHTML =
          '<span style="font-family:var(--font-mono);color:var(--accent);font-size:10.5px;">' + esc(c.hash) + "</span>" +
          '<span style="flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">' + esc(c.subject) + "</span>";
        el.title = c.subject + " — " + c.author + " (" + c.when + ") · Click to inspect diff";
        el.addEventListener("click", () => openGitCommitShow(c.hash, c.subject));
        logEl.appendChild(el);
      });
    }
    const stashHdr = $("git-stash-hdr");
    const stashList = $("git-stash-list");
    if (stashHdr && stashList && window.git_stash_list) {
      const sr = await window.git_stash_list(state.info.workspace);
      const stashes = (sr && sr.stashes) || [];
      state.gitStashes = stashes;
      stashHdr.classList.toggle("hidden", stashes.length === 0);
      stashList.innerHTML = "";
      stashes.forEach((stItem) => {
        const row = document.createElement("div");
        row.className = "git-row";
        row.innerHTML =
          '<span style="font-family:var(--font-mono);color:var(--amber);font-size:10.5px;">' + esc(stItem.ref) + "</span>" +
          '<span style="flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">' + esc(stItem.subject) + "</span>" +
          '<button type="button" class="icon-btn" title="Pop Stash">⊞</button>';
        row.querySelector("button").addEventListener("click", async (ev) => {
          ev.stopPropagation();
          const pr = await window.git_stash_pop(state.info.workspace, stItem.ref);
          setStatus((pr && pr.ok) ? ("Popped " + stItem.ref) : ((pr && pr.output) || "Stash pop failed"));
          await refreshTree();
          refreshGit();
        });
        stashList.appendChild(row);
      });
    }
    renderGitTags();
    const curTab = activeTab();
    if (curTab && !curTab.isForm && !curTab.isImage) refreshFileGitDiff(curTab);
  }

  async function openGitFileHistoryActive() {
    const tab = activeTab();
    if (!tab || tab.isForm || !window.git_file_history) {
      setStatus("Open a tracked file to view its Git commit history.");
      return;
    }
    const rel = normalizeRelPath(tab.path);
    const res = await window.git_file_history(state.info.workspace, rel, 25);
    const commits = (res && res.commits) || [];
    if (commits.length === 0) {
      setStatus("No commit history found for " + rel);
      return;
    }
    const txt = commits.map((c) => c.hash + "  |  " + c.when + "  |  " + c.author + "  |  " + c.subject).join("\n");
    state.diffView = { rel: "History: " + rel, staged: false, text: txt };
    state.diffSbs = false;
    renderStage();
  }

  async function openGitDiff(relPath, staged) {
    if (!window.git_diff) return;
    const res = await window.git_diff(state.info.workspace, relPath, staged ? 1 : 0);
    state.diffView = { rel: relPath, staged: !!staged, text: (res && res.diff) || "(No diff available)" };
    renderStage();
  }

  async function openGitCommitShow(hash, subject) {
    if (!window.git_show_commit) return;
    const res = await window.git_show_commit(state.info.workspace, hash);
    state.diffView = { rel: hash + (subject ? (" — " + subject) : ""), staged: true, text: (res && res.diff) || "(Empty commit)" };
    renderStage();
  }

  async function openGitBlameActive() {
    const tab = activeTab();
    if (!tab || tab.isForm || !window.git_blame) {
      setStatus("Open a file tracked in Git to view blame.");
      return;
    }
    const rel = normalizeRelPath(tab.path);
    const res = await window.git_blame(state.info.workspace, rel);
    if (!res || !res.ok || !res.lines || res.lines.length === 0) {
      setStatus("Git blame unavailable: " + ((res && res.raw) || rel));
      return;
    }
    const formatted = res.lines.map((l) => {
      const meta = (l.hash + " " + l.author).slice(0, 22).padEnd(22, " ");
      return String(l.line).padStart(4, " ") + " | " + meta + " " + l.date + " | " + l.text;
    }).join("\n");
    state.diffView = { rel: "Blame: " + rel, staged: false, text: formatted };
    renderStage();
  }

  // ------------------------------------------------------------------
  // LLDB Source-Level Debugger
  // ------------------------------------------------------------------
  async function toggleBreakpoint(filePath, lineNum) {
    const base = String(filePath || "").replace(/^.*\//, "");
    const idx = state.breakpoints.findIndex((b) => b.line === lineNum && (b.file === filePath || b.file.replace(/^.*\//, "") === base));
    if (idx >= 0) {
      state.breakpoints.splice(idx, 1);
      if (state.dbg.active && window.dbg_bp_remove) await window.dbg_bp_remove(filePath, lineNum);
    } else {
      state.breakpoints.push({ file: filePath, line: lineNum });
      if (state.dbg.active && window.dbg_bp_set) await window.dbg_bp_set(filePath, lineNum);
    }
    renderEditor();
    renderDebugSidebar();
  }

  async function dbgEvalAllWatches() {
    if (!state.dbg.active || !window.dbg_eval) return;
    for (const w of state.watches) {
      const r = await window.dbg_eval(w.expr);
      w.value = (r && r.output) ? r.output.replace(/\n/g, " ") : "";
    }
  }

  async function applyDebugStopState(res) {
    if (!res) return;
    const consoleOut = $("dbg-console-out");
    if (res.output && consoleOut) {
      consoleOut.textContent += (consoleOut.textContent ? "\n" : "") + res.output;
      consoleOut.scrollTop = consoleOut.scrollHeight;
    }
    state.dbg.active = !!res.active;
    state.dbg.file = res.file || "";
    state.dbg.line = Number(res.line) || 0;
    state.dbg.frames = res.frames || [];
    state.dbg.locals = res.locals || [];
    updateProcControls();

    if (state.dbg.active && state.dbg.file && state.dbg.line > 0) {
      const base = String(state.dbg.file).replace(/^.*\//, "");
      const matchAbs = state.dbg.file.startsWith("/") ? state.dbg.file : findFirstFileInTree(state.tree, (n) => n.name === base);
      if (matchAbs) await openFile(matchAbs, state.dbg.line);
      else jumpToLine(state.dbg.line);
      await dbgEvalAllWatches();
    } else if (!state.dbg.active) {
      renderEditor();
      setStatus("Debug session ended.");
    }
    renderDebugSidebar();
  }

  function renderDebugSidebar() {
    const pill = $("dbg-state-pill");
    if (pill) {
      pill.textContent = state.dbg.active
        ? ("PAUSED @ " + (state.dbg.file ? state.dbg.file.replace(/^.*\//, "") : "") + ":" + (state.dbg.line || 0))
        : "IDLE";
      pill.style.color = state.dbg.active ? "var(--amber)" : "var(--text-dim)";
    }

    const stackEl = $("dbg-stack");
    if (stackEl) {
      stackEl.innerHTML = "";
      (state.dbg.frames || []).forEach((fr) => {
        const row = document.createElement("div");
        row.className = "dbg-row";
        row.innerHTML = '<span style="color:var(--tok-fn);">#' + esc(String(fr.index ?? 0)) + " " + esc(fr.func || "?") + '</span><span style="color:var(--text-faint);">' + esc((fr.file || "").replace(/^.*\//, "") + (fr.line ? (":" + fr.line) : "")) + "</span>";
        row.title = "Click to switch active stack frame";
        row.addEventListener("click", async () => {
          if (state.dbg.active && window.dbg_select_frame) {
            const sr = await window.dbg_select_frame(Number(fr.index) || 0);
            if (sr && sr.ok) { await applyDebugStopState(sr); return; }
          }
          if (fr.file && fr.line > 0) {
            const base = fr.file.replace(/^.*\//, "");
            const p = fr.file.startsWith("/") ? fr.file : findFirstFileInTree(state.tree, (n) => n.name === base);
            if (p) await openFile(p, fr.line);
          }
        });
        stackEl.appendChild(row);
      });
    }

    const locEl = $("dbg-locals");
    if (locEl) {
      locEl.innerHTML = "";
      (state.dbg.locals || []).forEach((v) => {
        const row = document.createElement("div");
        row.className = "dbg-row";
        row.innerHTML = '<span style="color:var(--tok-sigil);">' + esc(v.name) + '</span><span style="color:var(--text);overflow:hidden;text-overflow:ellipsis;">' + esc(v.value) + "</span>";
        row.title = v.type + " " + v.name + " = " + v.value + " (Double-click to set value)";
        row.addEventListener("dblclick", async () => {
          if (!state.dbg.active || !window.dbg_set_var) return;
          const nv = await showInputDialog("Set Local Variable", v.value, "Evaluate " + v.name + " = ... in LLDB:");
          if (nv === null) return;
          const r = await window.dbg_set_var(v.name, nv);
          if (r && Array.isArray(r.locals)) {
            state.dbg.locals = r.locals;
            renderDebugSidebar();
          }
          if (r && r.output) {
            const cout = $("dbg-console-out");
            if (cout) { cout.textContent += "\n" + r.output; cout.scrollTop = cout.scrollHeight; }
          }
        });
        locEl.appendChild(row);
      });
    }

    const watchEl = $("dbg-watch-list");
    if (watchEl) {
      watchEl.innerHTML = "";
      state.watches.forEach((w, idx) => {
        const row = document.createElement("div");
        row.className = "dbg-row";
        row.innerHTML = '<span style="color:var(--teal);">' + esc(w.expr) + '</span><span style="color:var(--text-dim);flex:1;overflow:hidden;text-overflow:ellipsis;text-align:right;">' + esc(w.value || "") + '</span><button type="button" class="icon-btn">×</button>';
        row.querySelector("button").addEventListener("click", () => { state.watches.splice(idx, 1); renderDebugSidebar(); });
        watchEl.appendChild(row);
      });
    }

    const bpEl = $("dbg-bps");
    if (bpEl) {
      bpEl.innerHTML = "";
      state.breakpoints.forEach((b, idx) => {
        const row = document.createElement("div");
        row.className = "dbg-row";
        row.innerHTML = '<span style="color:var(--red);">●</span><span style="flex:1;overflow:hidden;text-overflow:ellipsis;">' +
          esc(b.file.replace(/^.*\//, "") + ":" + b.line) +
          (b.condition ? (' <span style="color:var(--amber);font-size:10px;">[' + esc(b.condition) + "]</span>") : "") +
          '</span><button type="button" class="icon-btn">×</button>';
        row.title = b.condition ? ("Condition: " + b.condition) : "Click to jump · Right-click gutter to add condition";
        row.addEventListener("click", (ev) => { if (!ev.target.closest("button")) openFile(b.file, b.line); });
        row.querySelector("button").addEventListener("click", async () => {
          state.breakpoints.splice(idx, 1);
          if (state.dbg.active && window.dbg_bp_remove) await window.dbg_bp_remove(b.file, b.line);
          renderEditor();
          renderDebugSidebar();
        });
        bpEl.appendChild(row);
      });
    }
  }

  async function startDebugging() {
    if (state.dbg.active) {
      await dbgStep("continue");
      return;
    }
    const tgt = await resolveProjectOrActiveTarget();
    if (!tgt) {
      setStatus("Open a .strada file or Project to debug.");
      return;
    }
    if (state.sidebarView !== "debug" || state.sidebarCollapsed) {
      state.sidebarCollapsed = false;
      state.sidebarView = "debug";
      $("workbench").classList.remove("sidebar-collapsed");
      document.querySelectorAll(".act-btn[data-side]").forEach((b) => b.classList.toggle("active", b.dataset.side === "debug"));
      ["explorer", "search", "git", "debug", "tests", "outline", "syntax"].forEach((v) => {
        const el = $("side-" + v);
        if (el) el.classList.toggle("hidden", v !== "debug");
      });
      $("sidebar-title").textContent = "Run & Debug";
    }
    $("dbg-console-out").textContent = "Starting LLDB for " + tgt.label + "...\n";
    setStatus("Starting LLDB debugger...");
    const res = await window.dbg_start(tgt.path, tgt.engine, state.breakpoints);
    await applyDebugStopState(res);
  }

  async function dbgStep(action) {
    if (!window.dbg_step_over) return;
    let res = null;
    if (action === "over") res = await window.dbg_step_over();
    else if (action === "into") res = await window.dbg_step_into();
    else if (action === "out") res = await window.dbg_step_out();
    else if (action === "continue") res = await window.dbg_continue();
    else if (action === "stop") {
      res = await window.dbg_stop();
      state.dbg = { active: false, file: "", line: 0, frames: [], locals: [] };
      updateProcControls();
      renderEditor();
      renderDebugSidebar();
      setStatus("Debug session stopped.");
      return;
    }
    await applyDebugStopState(res);
  }

  async function dbgRunToCursor() {
    const tab = activeTab();
    if (!state.dbg.active || !tab || tab.isForm || !window.dbg_run_to_cursor) {
      setStatus("Run to Cursor requires an active LLDB session.");
      return;
    }
    const { line } = getCursorLineCol();
    const res = await window.dbg_run_to_cursor(tab.path, line);
    await applyDebugStopState(res);
  }

  async function dbgAttachPid() {
    if (!window.dbg_attach_pid) return;
    const ans = await showInputDialog("Attach Debugger to PID", "", "Enter running process ID (PID):");
    if (!ans) return;
    const pid = parseInt(ans.trim(), 10);
    if (!pid || pid <= 1) return;
    setStatus("Attaching LLDB to PID " + pid + "...");
    const res = await window.dbg_attach_pid(pid);
    await applyDebugStopState(res);
  }

  async function dbgInspectCommand(kind) {
    if (!state.dbg.active) { setStatus("Start a debug session first."); return; }
    const res = kind === "regs" ? await window.dbg_registers() : await window.dbg_disassemble();
    const out = $("dbg-console-out");
    if (out && res) {
      out.textContent += "\n=== " + (kind === "regs" ? "REGISTERS" : "DISASSEMBLY") + " ===\n" + (res.output || "");
      out.scrollTop = out.scrollHeight;
    }
  }

  // ------------------------------------------------------------------
  // Test Explorer (TAP)
  // ------------------------------------------------------------------
  async function discoverTests() {
    if (!window.test_discover || !state.info.workspace) return;
    const res = await window.test_discover(state.info.workspace);
    state.tests.files = (res && res.files) || [];
    renderTestsSidebar();
  }

  async function runSingleTest(filePath) {
    setStatus("Running test: " + filePath.replace(/^.*\//, "") + "...");
    const t0 = performance.now();
    const res = await window.test_run_file(filePath);
    const durMs = Math.max(0, Math.round(performance.now() - t0));
    let parsed = { passed: 0, failed: 0, total: 0, cases: [] };
    if (res && res.output && window.test_parse_tap) {
      parsed = await window.test_parse_tap(res.output);
    }
    const passed = !!(res && res.ok && parsed.failed === 0);
    state.tests.resultsByFile[filePath] = {
      ok: passed,
      passed: parsed.passed || 0,
      failed: parsed.failed || (passed ? 0 : 1),
      durationMs: durMs,
      cases: parsed.cases || [],
      output: (res && res.output) || ""
    };
    renderTestsSidebar();
    switchBottomTab("output");
    appendOutput("=== Test: " + filePath + " (" + durMs + "ms) ===\n" + ((res && res.output) || ""), false);
    setStatus("Test " + (passed ? "PASSED" : "FAILED") + ": " + filePath.replace(/^.*\//, "") + " (" + durMs + "ms)");
  }

  async function runAllTests() {
    await saveAll();
    await discoverTests();
    for (const f of state.tests.files) {
      await runSingleTest(f.path);
    }
  }

  async function runFailedTests() {
    await saveAll();
    const failedFiles = state.tests.files.filter((f) => {
      const r = state.tests.resultsByFile[f.path];
      return r && !r.ok;
    });
    if (failedFiles.length === 0) {
      setStatus("No failed tests to re-run.");
      return;
    }
    for (const f of failedFiles) {
      await runSingleTest(f.path);
    }
  }

  async function createNewTestFile() {
    if (!window.tests_create_stub || !state.info.workspace) return;
    const nm = await showInputDialog("Create New Test Suite", "feature", "Name for t/test_<name>.strada:");
    if (!nm || !nm.trim()) return;
    const res = await window.tests_create_stub(state.info.workspace, nm.trim());
    if (res && res.ok && res.path) {
      await refreshTree();
      await discoverTests();
      await openFile(res.path, 12);
    }
  }

  function renderTestsSidebar() {
    const sum = $("test-summary");
    const list = $("test-list");
    if (!list) return;
    let totalP = 0;
    let totalF = 0;
    const q = (state.testFilter || "").trim().toLowerCase();
    const filtered = state.tests.files.filter((f) => !q || (f.rel || f.name || "").toLowerCase().includes(q));
    list.innerHTML = "";
    if (state.tests.files.length === 0) {
      if (sum) sum.textContent = "No t/*.strada test files found";
      list.innerHTML = '<div style="padding:10px;color:var(--text-faint);font-size:12px;">Click + New above to generate a TAP test file under t/.</div>';
      return;
    }
    filtered.forEach((f) => {
      const r = state.tests.resultsByFile[f.path];
      if (r) { totalP += r.passed; totalF += r.failed; }
      const icon = !r ? "○" : (r.ok ? '<span style="color:var(--green);">✓</span>' : '<span style="color:var(--red);">✗</span>');
      const row = document.createElement("div");
      row.className = "dbg-row";
      row.innerHTML =
        '<span style="flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">' + icon + " " + esc(f.rel || f.name) + "</span>" +
        '<div style="display:flex;align-items:center;gap:4px;">' +
        (r ? ('<span style="font-size:10px;color:var(--text-faint);">' + r.passed + "/" + (r.passed + r.failed) + " · " + (r.durationMs || 0) + "ms</span>") : "") +
        '<button type="button" class="icon-btn test-dbg-btn" title="Debug Test in LLDB">🐞</button>' +
        '<button type="button" class="icon-btn test-run-btn" title="Run Test File">▶</button></div>';
      row.addEventListener("click", (ev) => { if (!ev.target.closest("button")) openFile(f.path); });
      row.querySelector(".test-run-btn").addEventListener("click", () => runSingleTest(f.path));
      row.querySelector(".test-dbg-btn").addEventListener("click", async () => {
        await openFile(f.path);
        const res = await window.dbg_start(f.path, "auto", state.breakpoints);
        await applyDebugStopState(res);
      });
      list.appendChild(row);
      if (r && r.cases && r.cases.length > 0 && r.failed > 0) {
        r.cases.filter((c) => !c.ok).slice(0, 10).forEach((c) => {
          const cr = document.createElement("div");
          cr.className = "dbg-row";
          cr.style.paddingLeft = "22px";
          cr.style.color = "var(--red)";
          cr.textContent = "✗ " + c.num + ": " + c.name;
          list.appendChild(cr);
        });
      }
    });
    if (sum) sum.textContent = (totalP + totalF) > 0 ? (totalP + " passed, " + totalF + " failed") : (filtered.length + " test file(s)");
  }

  function initSplitters() {
    const sRes = $("sidebar-resizer");
    if (sRes) {
      sRes.addEventListener("mousedown", (ev) => {
        ev.preventDefault();
        sRes.classList.add("dragging");
        const onMove = (me) => {
          const w = Math.max(180, Math.min(520, me.clientX - 46));
          document.documentElement.style.setProperty("--sidebar-w", w + "px");
        };
        const onUp = () => {
          sRes.classList.remove("dragging");
          document.removeEventListener("mousemove", onMove);
          document.removeEventListener("mouseup", onUp);
        };
        document.addEventListener("mousemove", onMove);
        document.addEventListener("mouseup", onUp);
      });
    }
    const pRes = $("panel-resizer");
    if (pRes) {
      pRes.addEventListener("mousedown", (ev) => {
        ev.preventDefault();
        pRes.classList.add("dragging");
        const onMove = (me) => {
          const h = Math.max(90, Math.min(window.innerHeight - 180, window.innerHeight - me.clientY - 26));
          document.documentElement.style.setProperty("--panel-h", h + "px");
        };
        const onUp = () => {
          pRes.classList.remove("dragging");
          document.removeEventListener("mousemove", onMove);
          document.removeEventListener("mouseup", onUp);
        };
        document.addEventListener("mousemove", onMove);
        document.addEventListener("mouseup", onUp);
      });
    }
  }

  function ansiToHtml(raw) {
    let cleaned = String(raw || "").replace(/\r\n/g, "\n").replace(/\r/g, "");
    // Strip OSC sequences and non-SGR CSI sequences cleanly
    cleaned = cleaned.replace(/\x1b\][^\x07\x1b]*(?:\x07|\x1b\\)/g, "");
    cleaned = cleaned.replace(/\x1b\[[0-9;?]*[A-LN-Za-ln-z~]/g, "");
    const parts = cleaned.split(/(\x1b\[[0-9;]*m)/);
    let out = "";
    let openSpan = false;
    let curCls = "";
    parts.forEach((p) => {
      const m = p.match(/^\x1b\[([0-9;]*)m$/);
      if (m) {
        if (openSpan) { out += "</span>"; openSpan = false; curCls = ""; }
        const codes = (m[1] || "0").split(";").map((n) => parseInt(n, 10));
        const clsList = [];
        codes.forEach((c) => {
          if (c === 1) clsList.push("ansi-bold");
          else if ((c >= 30 && c <= 37) || (c >= 90 && c <= 97)) clsList.push("ansi-" + c);
        });
        curCls = clsList.join(" ");
        if (curCls) { out += '<span class="' + curCls + '">'; openSpan = true; }
      } else if (p) {
        out += esc(p);
      }
    });
    if (openSpan) out += "</span>";
    return out;
  }

  async function ensurePtyStarted() {
    if (state.ptyStarted || !window.term_pty_start) return;
    const cwd = state.termCwd || state.info.workspace || ".";
    const res = await window.term_pty_start(cwd);
    if (res && res.ok) {
      state.ptyStarted = true;
      const st = $("term-pty-status");
      if (st) st.textContent = "PTY Shell (PID " + (res.pid || 0) + ")";
    }
  }

  async function pollPtyOnce() {
    if (!state.ptyStarted || !window.term_pty_read) return;
    const r = await window.term_pty_read();
    if (r && r.output) {
      const out = $("term-out");
      if (out) {
        out.insertAdjacentHTML("beforeend", ansiToHtml(r.output));
        out.scrollTop = out.scrollHeight;
      }
    }
    if (r && !r.alive && state.ptyStarted) {
      state.ptyStarted = false;
      const st = $("term-pty-status");
      if (st) st.textContent = "PTY Exited (Restart ↻)";
    }
  }

  function startPtyPoller() {
    if (state.ptyTimer) return;
    state.ptyTimer = setInterval(() => {
      if (state.bottomTab === "terminal" && !state.bottomCollapsed && state.ptyStarted) {
        pollPtyOnce();
      }
    }, 120);
  }

  async function execTerminal() {
    const inp = $("term-input");
    const cmd = inp.value;
    if (cmd === undefined) return;
    inp.value = "";
    const trimmed = cmd.trim();
    if (trimmed) {
      state.termHistory.unshift(trimmed);
      state.termHistIdx = -1;
    }
    const out = $("term-out");
    if (trimmed === "clear" || trimmed === "cls") {
      if (out) out.innerHTML = "";
      return;
    }
    if (window.term_pty_start) {
      await ensurePtyStarted();
      if (state.ptyStarted && window.term_pty_write) {
        await window.term_pty_write(cmd + "\n");
        setTimeout(() => pollPtyOnce(), 40);
        setTimeout(() => pollPtyOnce(), 160);
        return;
      }
    }
    if (!trimmed) return;
    const cwd = state.termCwd || state.info.workspace;
    if (out) out.textContent += "$ " + trimmed + "\n";
    const res = await window.term_exec(cwd, trimmed);
    if (res && res.output && out) out.textContent += res.output + "\n";
    if (out) out.scrollTop = out.scrollHeight;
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

  function _posToLineCol0(text, pos) {
    const upTo = text.slice(0, Math.max(0, pos));
    const nl = upTo.lastIndexOf("\n");
    const line = upTo.split("\n").length;
    const col = nl < 0 ? pos : pos - nl - 1;
    return { line, col };
  }

  function _addSpanToMarks(marks, text, start, end, cls) {
    if (end <= start) return;
    let cur = start;
    while (cur < end) {
      const nl = text.indexOf("\n", cur);
      const segEnd = (nl >= 0 && nl < end) ? nl : end;
      if (segEnd > cur) {
        const lc = _posToLineCol0(text, cur);
        if (!marks[lc.line]) marks[lc.line] = [];
        marks[lc.line].push({ sc: lc.col, ec: lc.col + (segEnd - cur), cls });
      }
      if (nl < 0 || nl >= end) break;
      cur = nl + 1;
    }
  }

  function computeFindMatches(text) {
    const fi = $("find-input");
    const q = fi ? fi.value : "";
    if (!q) return { matches: [], error: "" };
    const fl = state.findFlags || {};
    let re = null;
    try {
      let pat = fl.regex ? q : q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      if (fl.wholeWord) pat = "\\b(?:" + pat + ")\\b";
      re = new RegExp(pat, fl.caseSens ? "g" : "gi");
    } catch (e) {
      return { matches: [], error: (e && e.message) || "Invalid regex" };
    }
    const matches = [];
    let m;
    while ((m = re.exec(text)) !== null) {
      if (m[0].length === 0) {
        re.lastIndex++;
        continue;
      }
      matches.push({ start: m.index, end: m.index + m[0].length });
      if (matches.length >= 2000) break;
    }
    return { matches, error: "" };
  }

  function computeEditorMarksByLine(text) {
    const marks = {};
    const fb = $("find-bar");
    if (fb && !fb.classList.contains("hidden") && $("find-input") && $("find-input").value) {
      const res = computeFindMatches(text);
      state.findMatches = res.matches;
      const cntEl = $("find-count");
      if (cntEl) {
        if (res.error) cntEl.textContent = "err";
        else if (res.matches.length === 0) cntEl.textContent = "0/0";
        else {
          const cur = (state.findCurIdx >= 0 && state.findCurIdx < res.matches.length) ? (state.findCurIdx + 1) : 0;
          cntEl.textContent = cur + "/" + res.matches.length;
        }
      }
      res.matches.forEach((hit, idx) => {
        _addSpanToMarks(marks, text, hit.start, hit.end, idx === state.findCurIdx ? "find-hit-cur" : "find-hit");
      });
    } else if ($("find-count")) {
      $("find-count").textContent = "0/0";
    }
    if (state.multiOcc && Array.isArray(state.multiOcc.ranges)) {
      state.multiOcc.ranges.forEach((rg) => {
        _addSpanToMarks(marks, text, rg.start, rg.end, "multi-hit");
      });
    }
    return marks;
  }

  function findNextInEditor(backward) {
    const q = $("find-input").value;
    if (!q) { renderEditor(); return; }
    const ta = $("code-input");
    const v = ta.value;
    const { matches, error } = computeFindMatches(v);
    state.findMatches = matches;
    if (error) { setStatus("Regex error: " + error); renderEditor(); return; }
    if (matches.length === 0) {
      state.findCurIdx = -1;
      setStatus("Not found: " + q);
      renderEditor();
      return;
    }
    const curStart = ta.selectionStart || 0;
    const curEnd = ta.selectionEnd || 0;
    let picked = -1;
    if (backward) {
      for (let i = matches.length - 1; i >= 0; i--) {
        if (matches[i].start < curStart) { picked = i; break; }
      }
      if (picked < 0) picked = matches.length - 1;
    } else {
      for (let i = 0; i < matches.length; i++) {
        if (matches[i].start >= curEnd) { picked = i; break; }
      }
      if (picked < 0) picked = 0;
    }
    state.findCurIdx = picked;
    const hit = matches[picked];
    ta.focus();
    ta.setSelectionRange(hit.start, hit.end);
    renderEditor();
    updateCursorTelemetry();
  }

  function replaceInEditor(all) {
    const q = $("find-input").value;
    const rep = $("replace-input").value;
    if (!q) return;
    const ta = $("code-input");
    const v = ta.value;
    const { matches, error } = computeFindMatches(v);
    if (error) { setStatus("Regex error: " + error); return; }
    if (matches.length === 0) { setStatus("No matches for " + q); return; }
    if (all) {
      let out = "";
      let last = 0;
      matches.forEach((m) => {
        out += v.slice(last, m.start) + rep;
        last = m.end;
      });
      out += v.slice(last);
      ta.value = out;
      state.findCurIdx = -1;
      handleCodeChanged("programmatic");
      setStatus("Replaced " + matches.length + " occurrence(s)");
    } else {
      const s = ta.selectionStart || 0;
      const e = ta.selectionEnd || 0;
      const curIdx = matches.findIndex((m) => m.start === s && m.end === e);
      if (curIdx >= 0) {
        const hit = matches[curIdx];
        ta.value = v.slice(0, hit.start) + rep + v.slice(hit.end);
        const np = hit.start + rep.length;
        ta.setSelectionRange(np, np);
        handleCodeChanged("programmatic");
      }
      findNextInEditor(false);
    }
  }

  // ------------------------------------------------------------------
  // Multi-Occurrence Edit, Bracket Jump, Case/Join & Snippets
  // ------------------------------------------------------------------
  function updateMultiOccPill() {
    const pill = $("st-multi");
    if (!pill) return;
    if (!state.multiOcc || !state.multiOcc.ranges.length) {
      pill.classList.add("hidden");
      pill.textContent = "";
      return;
    }
    pill.textContent = state.multiOcc.ranges.length + " occurrences · Esc";
    pill.classList.remove("hidden");
  }

  function exitMultiOccurrence(skipRender) {
    if (!state.multiOcc) return;
    state.multiOcc = null;
    updateMultiOccPill();
    if (!skipRender) renderEditor();
  }

  function _findWordBoundsAt(text, pos) {
    let a = pos;
    let b = pos;
    while (a > 0 && /[A-Za-z0-9_]/.test(text[a - 1])) a--;
    while (b < text.length && /[A-Za-z0-9_]/.test(text[b])) b++;
    return { start: a, end: b, word: text.slice(a, b) };
  }

  function selectNextOccurrence() {
    const tab = activeTab();
    if (!tab || tab.isForm) return;
    const ta = $("code-input");
    const v = ta.value;
    if (!state.multiOcc) {
      let s = ta.selectionStart || 0;
      let e = ta.selectionEnd || 0;
      let word = v.slice(s, e);
      if (!word) {
        const b = _findWordBoundsAt(v, s);
        if (!b.word) return;
        s = b.start;
        e = b.end;
        word = b.word;
        ta.setSelectionRange(s, e);
        state.multiOcc = { word, ranges: [{ start: s, end: e }] };
        updateMultiOccPill();
        renderEditor();
        return;
      }
      state.multiOcc = { word, ranges: [{ start: s, end: e }] };
    }
    const word = state.multiOcc.word;
    const ranges = state.multiOcc.ranges;
    const lastEnd = ranges[ranges.length - 1].end;
    let idx = v.indexOf(word, lastEnd);
    if (idx < 0) idx = v.indexOf(word, 0);
    if (idx >= 0 && !ranges.some((r) => r.start === idx && r.end === idx + word.length)) {
      ranges.push({ start: idx, end: idx + word.length });
      ranges.sort((a, b) => a.start - b.start);
      ta.setSelectionRange(idx, idx + word.length);
      updateMultiOccPill();
      renderEditor();
      setStatus("Selected " + ranges.length + " occurrence(s) of '" + word + "' (type to edit all)");
    } else {
      setStatus("All occurrences of '" + word + "' already selected.");
    }
  }

  function selectAllOccurrences() {
    const tab = activeTab();
    if (!tab || tab.isForm) return;
    const ta = $("code-input");
    const v = ta.value;
    let word = v.slice(ta.selectionStart || 0, ta.selectionEnd || 0);
    if (!word) {
      const b = _findWordBoundsAt(v, ta.selectionStart || 0);
      word = b.word;
    }
    if (!word) return;
    const ranges = [];
    let pos = 0;
    while (true) {
      const idx = v.indexOf(word, pos);
      if (idx < 0) break;
      ranges.push({ start: idx, end: idx + word.length });
      pos = idx + Math.max(1, word.length);
      if (ranges.length >= 500) break;
    }
    if (ranges.length === 0) return;
    state.multiOcc = { word, ranges };
    ta.setSelectionRange(ranges[0].start, ranges[0].end);
    updateMultiOccPill();
    renderEditor();
    setStatus("Editing all " + ranges.length + " occurrences of '" + word + "'");
  }

  function applyMultiOccEdit(kind, insText) {
    if (!state.multiOcc || !state.multiOcc.ranges.length) return false;
    const ta = $("code-input");
    const v = ta.value;
    const sorted = state.multiOcc.ranges.slice().sort((a, b) => a.start - b.start);
    let out = "";
    let last = 0;
    let delta = 0;
    const nextRanges = [];
    for (let i = 0; i < sorted.length; i++) {
      const r = sorted[i];
      if (r.start < last) continue;
      if (kind === "backspace") {
        let delFrom = r.start;
        let delTo = r.end;
        if (delTo === delFrom && delFrom > last) delFrom = delFrom - 1;
        out += v.slice(last, delFrom);
        const ns = delFrom + delta;
        delta -= (delTo - delFrom);
        nextRanges.push({ start: ns, end: ns });
        last = delTo;
      } else {
        out += v.slice(last, r.start) + insText;
        const ns = r.start + delta + insText.length;
        delta += insText.length - (r.end - r.start);
        nextRanges.push({ start: ns, end: ns });
        last = r.end;
      }
    }
    out += v.slice(last);
    ta.value = out;
    state.multiOcc.ranges = nextRanges;
    const primary = nextRanges[0] || { start: 0, end: 0 };
    ta.setSelectionRange(primary.start, primary.end);
    handleCodeChanged("programmatic");
    updateMultiOccPill();
    return true;
  }

  function jumpToMatchingBracket() {
    const tab = activeTab();
    if (!tab || tab.isForm || !global.StradaLang.findMatchingBracket) return;
    const ta = $("code-input");
    const pos = ta.selectionStart || 0;
    const bm = global.StradaLang.findMatchingBracket(ta.value, pos);
    if (!bm) { setStatus("No matching bracket at cursor"); return; }
    const target = (bm.open === pos || bm.open === pos - 1) ? bm.close : bm.open;
    ta.focus();
    ta.setSelectionRange(target, target);
    renderEditor();
    updateCursorTelemetry();
  }

  function transformSelectionCase(mode) {
    const tab = activeTab();
    if (!tab || tab.isForm) return;
    const ta = $("code-input");
    const s = ta.selectionStart || 0;
    const e = ta.selectionEnd || s;
    if (e <= s) { setStatus("Select text first to change case."); return; }
    const sel = ta.value.slice(s, e);
    let rep = sel;
    if (mode === "upper") rep = sel.toUpperCase();
    else if (mode === "lower") rep = sel.toLowerCase();
    else rep = sel.replace(/\b([A-Za-z])([A-Za-z]*)/g, (_, a, b) => a.toUpperCase() + b.toLowerCase());
    ta.value = ta.value.slice(0, s) + rep + ta.value.slice(e);
    ta.setSelectionRange(s, s + rep.length);
    handleCodeChanged("programmatic");
  }

  function joinSelectedLines() {
    const tab = activeTab();
    if (!tab || tab.isForm) return;
    const ta = $("code-input");
    const v = ta.value;
    const s = ta.selectionStart || 0;
    const e = ta.selectionEnd || s;
    const ls = v.lastIndexOf("\n", Math.max(0, s - 1)) + 1;
    let le = v.indexOf("\n", e);
    if (le < 0) le = v.length;
    let block = v.slice(ls, le);
    if (block.indexOf("\n") < 0) {
      if (le >= v.length) return;
      const nextNl = v.indexOf("\n", le + 1);
      le = nextNl < 0 ? v.length : nextNl;
      block = v.slice(ls, le);
    }
    const joined = block.split("\n").map((ln, idx) => idx === 0 ? ln.replace(/\s+$/, "") : ln.trim()).filter((x) => x.length > 0).join(" ");
    ta.value = v.slice(0, ls) + joined + v.slice(le);
    ta.setSelectionRange(ls + joined.length, ls + joined.length);
    handleCodeChanged("programmatic");
  }

  async function loadSnippets() {
    if (!window.snippets_load) return;
    const res = await window.snippets_load();
    if (res && res.ok && Array.isArray(res.snippets)) {
      state.snippets = res.snippets;
    }
  }

  function expandSnippetAt(ta, before, rawBody, after) {
    const body = String(rawBody || "");
    const re = /\$\{(\d+)(?::([^}]*))?\}/g;
    let expanded = "";
    let lastIdx = 0;
    const byStop = {};
    let m;
    while ((m = re.exec(body)) !== null) {
      expanded += body.slice(lastIdx, m.index);
      const stopIdx = Number(m[1]);
      const defText = m[2] !== undefined ? m[2] : "";
      const absStart = before.length + expanded.length;
      const absEnd = absStart + defText.length;
      expanded += defText;
      if (!byStop[stopIdx]) byStop[stopIdx] = [];
      byStop[stopIdx].push({ start: absStart, end: absEnd });
      lastIdx = m.index + m[0].length;
    }
    expanded += body.slice(lastIdx);
    ta.value = before + expanded + after;
    const order = Object.keys(byStop).map(Number).filter((k) => k > 0).sort((a, b) => a - b);
    if (order.length > 0) {
      state.snippetSession = { stopsByIndex: byStop, order, stepIdx: 0 };
      const first = byStop[order[0]][0];
      ta.setSelectionRange(first.start, first.end);
    } else {
      state.snippetSession = null;
      const p = before.length + expanded.length;
      ta.setSelectionRange(p, p);
    }
    handleCodeChanged("programmatic");
  }

  function advanceSnippetTabStop(dir) {
    const sess = state.snippetSession;
    if (!sess || !sess.order.length) return false;
    const nextStep = sess.stepIdx + dir;
    if (nextStep < 0 || nextStep >= sess.order.length) {
      state.snippetSession = null;
      return false;
    }
    sess.stepIdx = nextStep;
    const ta = $("code-input");
    const stopKey = sess.order[nextStep];
    const span = (sess.stopsByIndex[stopKey] || [])[0];
    if (!span) { state.snippetSession = null; return false; }
    const s = Math.min(ta.value.length, span.start);
    const e = Math.min(ta.value.length, span.end);
    ta.setSelectionRange(s, e);
    renderEditor();
    updateCursorTelemetry();
    return true;
  }

  function openSnippetsModal() {
    const m = $("snippets-modal");
    if (!m) return;
    if ($("snip-filter")) $("snip-filter").value = "";
    renderSnippetsModal();
    m.classList.remove("hidden");
    if ($("snip-filter")) setTimeout(() => $("snip-filter").focus(), 20);
  }

  function renderSnippetsModal() {
    const listEl = $("snip-list");
    if (!listEl) return;
    const q = ($("snip-filter") ? $("snip-filter").value : "").trim().toLowerCase();
    const filtered = (state.snippets || []).map((sn, i) => ({ sn, i })).filter(({ sn }) =>
      !q || String(sn.prefix || "").toLowerCase().includes(q) ||
      String(sn.name || "").toLowerCase().includes(q) ||
      String(sn.description || "").toLowerCase().includes(q)
    );
    if (state.activeSnipIdx >= (state.snippets || []).length) state.activeSnipIdx = 0;
    listEl.innerHTML = "";
    filtered.forEach(({ sn, i }) => {
      const row = document.createElement("div");
      row.className = "snip-item" + (i === state.activeSnipIdx ? " active" : "");
      row.innerHTML = '<div class="snip-pfx">' + esc(sn.prefix) + (sn.builtin ? "" : ' <span class="tree-badge">USER</span>') +
        '</div><div style="font-size:11px;color:var(--text-dim);">' + esc(sn.name || "") + "</div>";
      row.addEventListener("click", () => {
        state.activeSnipIdx = i;
        renderSnippetsModal();
      });
      listEl.appendChild(row);
    });
    const cur = (state.snippets || [])[state.activeSnipIdx];
    if (cur) {
      $("snip-prefix").value = cur.prefix || "";
      $("snip-name").value = cur.name || "";
      $("snip-desc").value = cur.description || "";
      $("snip-body").value = cur.body || "";
    }
  }

  // ------------------------------------------------------------------
  // Solution Explorer, Class View, Hover/Peek, Data Explorer & Publish
  // ------------------------------------------------------------------
  async function refreshSolution() {
    if (!window.sln_load || !state.info.workspace) return;
    const res = await window.sln_load(state.info.workspace);
    if (!res || !res.ok) return;
    const prevStatus = (state.solution && state.solution.statusByRel) || {};
    state.solution = Object.assign({}, res, { statusByRel: prevStatus });
    renderSolutionPanel();
  }

  function renderSolutionPanel() {
    const sln = state.solution || {};
    const body = $("sln-body");
    if (!body) return;
    const hasSln = !!sln.has_solution;
    if ($("sln-title")) $("sln-title").textContent = hasSln ? ("▾ SOLUTION: " + (sln.name || "Solution")) : "▾ SOLUTION";
    if ($("sln-init-btn")) $("sln-init-btn").classList.toggle("hidden", hasSln);
    if ($("sln-build-btn")) $("sln-build-btn").classList.toggle("hidden", !hasSln);
    if ($("sln-add-btn")) $("sln-add-btn").classList.toggle("hidden", !hasSln);
    body.innerHTML = "";
    if (!hasSln) {
      const disc = sln.discovered || [];
      if (disc.length > 0) {
        const msg = document.createElement("div");
        msg.style.cssText = "padding:4px 10px 6px 10px;font-size:11px;color:var(--text-faint);";
        msg.textContent = disc.length + " project(s) detected. Click + Solution to group & manage dependencies.";
        body.appendChild(msg);
      }
      return;
    }
    const projs = sln.projects || [];
    if (projs.length === 0) {
      body.innerHTML = '<div style="padding:6px 10px;font-size:11px;color:var(--text-faint);">Empty solution. Click + Proj to add a project folder.</div>';
      return;
    }
    projs.forEach((p) => {
      const isSt = sln.startup === p.rel || sln.startup === p.name;
      const st = (sln.statusByRel && sln.statusByRel[p.rel]) || "";
      const row = document.createElement("div");
      row.className = "sln-proj-row" + (isSt ? " startup" : "");
      row.innerHTML =
        '<div class="sln-proj-top">' +
        '<span class="sln-proj-name" title="' + esc(p.path) + '">' + (isSt ? "★ " : "") + esc(p.name) + "</span>" +
        '<span class="sln-badge ' + (st === "ok" ? "ok" : st === "fail" ? "fail" : (isSt ? "startup" : "")) + '">' +
        esc(st === "ok" ? "BUILT" : st === "fail" ? "FAIL" : (isSt ? "STARTUP" : (p.engine || "cli"))) + "</span>" +
        "</div>" +
        '<div class="sln-proj-meta"><span>' + esc(p.rel) + '</span><span>' +
        ((p.deps && p.deps.length) ? ("deps: " + esc(p.deps.join(", "))) : "no deps") + "</span></div>" +
        '<div class="sln-proj-btns">' +
        '<button type="button" class="tb-btn sln-st-btn" style="padding:1px 6px;font-size:10px;">Startup</button>' +
        '<button type="button" class="tb-btn sln-dep-btn" style="padding:1px 6px;font-size:10px;">Deps</button>' +
        '<button type="button" class="tb-btn sln-rm-btn" style="padding:1px 6px;font-size:10px;color:var(--red);">✕</button>' +
        "</div>";
      row.querySelector(".sln-proj-name").addEventListener("click", () => {
        if (p.main_file) openFile(joinPath(p.path, p.main_file));
      });
      row.querySelector(".sln-st-btn").addEventListener("click", async () => {
        const res = await window.sln_set_startup(state.info.workspace, p.rel);
        if (res && res.ok) { state.solution = Object.assign({}, res, { statusByRel: state.solution.statusByRel || {} }); renderSolutionPanel(); }
      });
      row.querySelector(".sln-dep-btn").addEventListener("click", () => editProjectDeps(p));
      row.querySelector(".sln-rm-btn").addEventListener("click", async () => {
        const res = await window.sln_remove_project(state.info.workspace, p.rel);
        if (res && res.ok) { state.solution = Object.assign({}, res, { statusByRel: state.solution.statusByRel || {} }); renderSolutionPanel(); }
      });
      body.appendChild(row);
    });
  }

  async function editProjectDeps(proj) {
    const others = (state.solution.projects || []).filter((x) => x.rel !== proj.rel).map((x) => x.rel);
    const val = await showInputDialog(
      "Dependencies for " + proj.name,
      (proj.deps || []).join(", "),
      others.length ? ("Comma-separated project rels (Available: " + others.join(", ") + "):") : "No other projects in solution."
    );
    if (val === null) return;
    const deps = val.split(",").map((s) => s.trim()).filter(Boolean);
    const res = await window.sln_set_deps(state.info.workspace, proj.rel, deps);
    if (res && res.ok) {
      state.solution = Object.assign({}, res, { statusByRel: state.solution.statusByRel || {} });
      renderSolutionPanel();
    }
  }

  async function buildSolution() {
    if (!window.sln_build_order) return;
    await saveAll();
    const bo = await window.sln_build_order(state.info.workspace);
    const order = (bo && bo.order) || [];
    if (order.length === 0) {
      setStatus("No projects in Solution. Click + Solution in Explorer first.");
      return;
    }
    const cfg = selectedBuildConfig();
    switchBottomTab("output");
    appendOutput("=== Build Solution: " + (bo.name || "Solution") + " (" + cfg + ", " + order.length + " project(s)) ===", true);
    state.solution.statusByRel = {};
    let passed = 0;
    let failed = 0;
    for (const p of order) {
      appendOutput("\n--- Building " + p.name + " (" + p.rel + ") ---");
      const res = await window.code_build(p.main_abs, p.engine || "auto", cfg);
      const ok = !!(res && res.ok);
      state.solution.statusByRel[p.rel] = ok ? "ok" : "fail";
      if (res && res.output) appendOutput(res.output);
      if (ok) passed++; else failed++;
      renderSolutionPanel();
    }
    appendOutput("\n=== Solution Build Complete: " + passed + " succeeded, " + failed + " failed ===");
    setStatus("Build Solution: " + passed + " ok, " + failed + " failed");
  }

  function switchOutlineSubTab(subTab) {
    state.outlineSubTab = subTab;
    document.querySelectorAll(".outline-tab").forEach((b) => b.classList.toggle("active", b.dataset.otab === subTab));
    if ($("outline-list")) $("outline-list").classList.toggle("hidden", subTab !== "outline");
    if ($("class-tree-list")) $("class-tree-list").classList.toggle("hidden", subTab !== "classes");
    if ($("deps-graph-box")) $("deps-graph-box").classList.toggle("hidden", subTab !== "deps");
    refreshOutline();
  }

  async function refreshClassHierarchy() {
    if (!window.analyzer_class_hierarchy || !state.info.workspace) return;
    const res = await window.analyzer_class_hierarchy(state.info.workspace);
    if (!res || !res.ok) return;
    state.classHierarchy = res;
    renderClassHierarchy();
  }

  function renderClassHierarchy() {
    const ch = state.classHierarchy || { classes: [], edges: [] };
    const clsBox = $("class-tree-list");
    const depBox = $("deps-graph-box");
    if (clsBox) {
      clsBox.innerHTML = "";
      if (!ch.classes || ch.classes.length === 0) {
        clsBox.innerHTML = '<div style="padding:12px;color:var(--text-faint);font-size:12px;">No Strada classes or modules found.</div>';
      } else {
        ch.classes.forEach((c) => {
          const card = document.createElement("div");
          card.className = "cls-card";
          const hdr = document.createElement("div");
          hdr.className = "cls-card-hdr";
          hdr.innerHTML = '<span>📦 ' + esc(c.name) + '</span><span class="cls-ext">' + (c.extends ? ("extends " + esc(c.extends)) : esc(c.rel)) + "</span>";
          hdr.addEventListener("click", () => openFile(c.file, c.line || 1));
          card.appendChild(hdr);
          (c.fields || []).forEach((f) => {
            const mr = document.createElement("div");
            mr.className = "cls-mem-row";
            mr.innerHTML = '<span style="color:var(--amber);">' + esc(f.name) + '</span><span>' + esc(f.type) + " :" + f.line + "</span>";
            mr.addEventListener("click", () => openFile(c.file, f.line || 1));
            card.appendChild(mr);
          });
          (c.methods || []).forEach((m) => {
            const mr = document.createElement("div");
            mr.className = "cls-mem-row";
            mr.innerHTML = '<span>𝑓 ' + esc(m.name) + "(" + esc(m.params || "") + ')</span><span>' + esc(m.ret) + " :" + m.line + "</span>";
            mr.addEventListener("click", () => openFile(c.file, m.line || 1));
            card.appendChild(mr);
          });
          clsBox.appendChild(card);
        });
      }
    }
    if (depBox) {
      const edges = ch.edges || [];
      if (edges.length === 0) {
        depBox.innerHTML = '<div style="padding:12px;color:var(--text-faint);font-size:12px;">No module use / extends dependencies found.</div>';
      } else {
        depBox.innerHTML =
          '<div style="padding:8px 10px;font-size:11px;font-weight:700;color:var(--teal);border-bottom:1px solid var(--border);">MODULE &amp; INHERITANCE DEPENDENCIES (' + edges.length + ")</div>" +
          edges.map((e) =>
            '<div class="dep-edge-row"><span style="color:var(--text);">' + esc(e.from) + '</span><span style="color:var(--amber);">—' +
            esc(e.kind) + '→</span><span style="color:var(--teal);">' + esc(e.to) + "</span></div>"
          ).join("");
      }
    }
  }

  function hideHoverPopup() {
    clearTimeout(state.hoverTimer);
    const hp = $("hover-popup");
    if (hp) hp.classList.add("hidden");
  }

  async function showHoverPopupAt(clientX, clientY, pos, lineNum) {
    const tab = activeTab();
    const hp = $("hover-popup");
    if (!tab || tab.isForm || !hp || !window.code_symbol_info) return;
    const ta = $("code-input");
    const sym = extractSymbolAt(ta.value, pos);
    const diag = (tab.diagList || []).find((d) => d.line === lineNum);
    if (!sym && !diag) { hideHoverPopup(); return; }
    let lookupSym = sym;
    if (sym && !sym.includes("::")) {
      let a = pos;
      while (a > 0 && /[A-Za-z0-9_:]/.test(ta.value[a - 1])) a--;
      const preArrow = ta.value.slice(0, a).match(/(\$[A-Za-z_][A-Za-z0-9_]*)->$/);
      if (preArrow) {
        const cls = inferVarClass(ta.value, preArrow[1], tab);
        if (cls) lookupSym = cls + "::" + sym;
      }
    }
    const info = sym ? await window.code_symbol_info(state.info.workspace, ta.value, lookupSym) : null;
    if ((!info || !info.found) && !diag) { hideHoverPopup(); return; }

    let html = "";
    if (diag) {
      html += '<div class="hover-diag">⚠ Line ' + lineNum + ": " + esc(diag.message) + "</div>";
    }
    if (info && info.found) {
      html += '<div class="hover-sig">' + esc(info.signature || info.label || sym) + "</div>";
      if (info.doc) html += '<div class="hover-doc">' + esc(info.doc) + "</div>";
      if (info.rel) html += '<div style="font-size:10.5px;color:var(--text-faint);">' + esc(info.rel) + (info.line ? (":" + info.line) : "") + "</div>";
    }
    if (sym) {
      html += '<div class="hover-actions">' +
        '<button type="button" class="tb-btn hp-def-btn" style="padding:2px 7px;font-size:10.5px;">Go to Def</button>' +
        '<button type="button" class="tb-btn hp-peek-btn" style="padding:2px 7px;font-size:10.5px;">Peek (Opt+F12)</button>' +
        "</div>";
    }
    hp.innerHTML = html;
    hp.style.left = Math.min(window.innerWidth - 475, Math.max(16, clientX + 10)) + "px";
    hp.style.top = Math.min(window.innerHeight - 190, Math.max(46, clientY + 14)) + "px";
    hp.classList.remove("hidden");
    const db = hp.querySelector(".hp-def-btn");
    const pb = hp.querySelector(".hp-peek-btn");
    if (db) db.addEventListener("click", async () => {
      hideHoverPopup();
      if (info && info.file) await openFile(info.file, info.line || 1);
      else await goToDefinition();
    });
    if (pb) pb.addEventListener("click", () => {
      hideHoverPopup();
      openPeekDefinition(lookupSym || sym);
    });
  }

  function closePeekDefinition() {
    state.peekData = null;
    const p = $("peek-panel");
    if (p) p.classList.add("hidden");
  }

  function renderPeekPanel() {
    const pp = $("peek-panel");
    const pd = state.peekData;
    if (!pp || !pd || !pd.items || pd.items.length === 0) { closePeekDefinition(); return; }
    if (state.peekIdx >= pd.items.length) state.peekIdx = 0;
    const cur = pd.items[state.peekIdx];
    $("peek-title").textContent = "Peek Definition: " + pd.symbol + " (" + (state.peekIdx + 1) + "/" + pd.items.length + ")";
    const list = $("peek-matches");
    list.innerHTML = "";
    pd.items.forEach((it, idx) => {
      const row = document.createElement("div");
      row.className = "peek-match-item" + (idx === state.peekIdx ? " active" : "");
      row.textContent = (it.rel || it.path) + ":" + it.line;
      row.addEventListener("click", () => { state.peekIdx = idx; renderPeekPanel(); });
      list.appendChild(row);
    });
    $("peek-code").textContent = cur.snippet || cur.text || "";
    pp.classList.remove("hidden");
  }

  async function openPeekDefinition(explicitSym) {
    const sym = explicitSym || getSymbolUnderCursor();
    if (!sym || !window.code_peek_def) { setStatus("Place cursor on a symbol to Peek Definition."); return; }
    const res = await window.code_peek_def(state.info.workspace, sym);
    if (!res || !res.items || res.items.length === 0) {
      setStatus("No definition found to peek for '" + sym + "'");
      return;
    }
    state.peekData = res;
    state.peekIdx = 0;
    renderPeekPanel();
  }

  async function refreshDatabases() {
    if (!window.db_discover || !state.info.workspace) return;
    const res = await window.db_discover(state.info.workspace);
    if (res && res.ok) state.dataExp.dbs = res.databases || [];
    renderDbList();
    if (state.dataExp.activeDb) await selectDatabase(state.dataExp.activeDb);
  }

  function renderDbList() {
    const box = $("db-list");
    if (!box) return;
    box.innerHTML = "";
    if (state.dataExp.dbs.length === 0) {
      box.innerHTML = '<div style="padding:8px;font-size:11px;color:var(--text-faint);">No .db/.sqlite files found.</div>';
      return;
    }
    state.dataExp.dbs.forEach((d) => {
      const el = document.createElement("div");
      el.className = "db-item" + (state.dataExp.activeDb === d.path ? " active" : "");
      el.innerHTML = '<span style="overflow:hidden;text-overflow:ellipsis;">🗄 ' + esc(d.rel || d.name) +
        '</span><span style="font-size:10px;color:var(--text-faint);">' + esc(d.size) + "B</span>";
      el.addEventListener("click", () => selectDatabase(d.path));
      box.appendChild(el);
    });
  }

  async function selectDatabase(dbPath) {
    state.dataExp.activeDb = dbPath;
    renderDbList();
    if (!window.db_tables) return;
    const res = await window.db_tables(dbPath);
    state.dataExp.tables = (res && res.ok && res.tables) ? res.tables : [];
    renderDbTables();
    if (state.dataExp.tables.length > 0) {
      await previewDbTable(state.dataExp.tables[0].name);
    } else {
      $("db-status").textContent = "Opened " + dbPath + " (0 tables)";
      $("db-grid-wrap").innerHTML = "";
    }
  }

  function renderDbTables() {
    const box = $("db-tables");
    if (!box) return;
    box.innerHTML = "";
    state.dataExp.tables.forEach((t) => {
      const el = document.createElement("div");
      el.className = "db-item";
      el.innerHTML = '<span>▤ ' + esc(t.name) + '</span><span style="font-size:10px;color:var(--text-faint);">' + esc(t.count >= 0 ? t.count : t.type) + "</span>";
      el.addEventListener("click", () => previewDbTable(t.name));
      box.appendChild(el);
    });
  }

  function renderDbResult(res) {
    const st = $("db-status");
    const wrap = $("db-grid-wrap");
    if (!res || !res.ok) {
      if (st) st.textContent = "SQL Error: " + ((res && res.error) || "Query failed");
      if (wrap) wrap.innerHTML = '<pre style="padding:8px;color:var(--red);font-size:11.5px;">' + esc((res && (res.error || res.raw)) || "") + "</pre>";
      return;
    }
    const cols = res.columns || [];
    const rows = res.rows || [];
    if (st) st.textContent = rows.length + " row(s) returned in " + (res.duration_ms || 0) + " ms";
    if (cols.length === 0) {
      wrap.innerHTML = '<div style="padding:10px;font-size:12px;color:var(--teal);">Query executed cleanly (' + (res.duration_ms || 0) + " ms).</div>";
      return;
    }
    wrap.innerHTML = '<table class="db-table"><thead><tr>' +
      cols.map((c) => "<th>" + esc(c) + "</th>").join("") + "</tr></thead><tbody>" +
      rows.map((r) => "<tr>" + cols.map((c) => "<td title=\"" + esc(r[c] ?? "") + "\">" + esc(r[c] ?? "NULL") + "</td>").join("") + "</tr>").join("") +
      "</tbody></table>";
  }

  async function previewDbTable(tableName) {
    if (!state.dataExp.activeDb || !window.db_preview) return;
    $("db-sql-in").value = 'SELECT * FROM "' + tableName + '" LIMIT 100;';
    const res = await window.db_preview(state.dataExp.activeDb, tableName, 100);
    renderDbResult(res);
  }

  async function runDbQuery() {
    if (!state.dataExp.activeDb) { setStatus("Select or create a SQLite database first."); return; }
    const sql = $("db-sql-in").value.trim();
    if (!sql || !window.db_query) return;
    const res = await window.db_query(state.dataExp.activeDb, sql);
    renderDbResult(res);
    const tRes = await window.db_tables(state.dataExp.activeDb);
    if (tRes && tRes.ok) { state.dataExp.tables = tRes.tables || []; renderDbTables(); }
  }

  async function createSampleDatabase() {
    const name = await showInputDialog("Create Sample SQLite Database", "sample.db", "Database file path relative to workspace:");
    if (!name || !window.db_create) return;
    const dbAbs = name.startsWith("/") ? name : joinPath(state.info.workspace, name.trim());
    const res = await window.db_create(dbAbs);
    if (!res || !res.ok) {
      await showAlertDialog("Create Database Failed", (res && res.error) || "Could not create SQLite database.");
      return;
    }
    await refreshTree();
    await refreshDatabases();
    await selectDatabase(res.path);
  }

  function openPublishModal() {
    const m = $("publish-modal");
    if (!m) return;
    if ($("pub-result")) $("pub-result").classList.add("hidden");
    if ($("pub-log")) $("pub-log").classList.add("hidden");
    if ($("pub-reveal-btn")) $("pub-reveal-btn").classList.add("hidden");
    m.classList.remove("hidden");
  }

  async function runPublishRelease() {
    if (!window.project_publish) return;
    await saveAll();
    const tgt = $("pub-target").value || "macos_app";
    const sign = ($("pub-codesign") && $("pub-codesign").checked) ? 1 : 0;
    const resBox = $("pub-result");
    const logBox = $("pub-log");
    resBox.classList.remove("hidden");
    resBox.innerHTML = "Publishing release target <strong>" + esc(tgt) + "</strong>...";
    const res = await window.project_publish(state.info.workspace, tgt, sign);
    if (!res) { resBox.innerHTML = '<span style="color:var(--red);">Publish RPC failed.</span>'; return; }
    if (tgt === "check_mobile" && Array.isArray(res.checks)) {
      resBox.innerHTML = res.checks.map((ck) =>
        '<div>' + (ck.ok ? '<span style="color:#4ade80;">✓</span> ' : '<span style="color:#f87171;">✗</span> ') +
        "<strong>" + esc(ck.name) + "</strong>: " + esc(ck.detail) + "</div>"
      ).join("");
    } else if (res.ok) {
      const art = res.archive_path || res.artifact_path || "";
      state.lastPublishArtifact = art;
      resBox.innerHTML =
        '<div style="color:#4ade80;font-weight:700;">✓ Release Published</div>' +
        '<div><strong>Artifact:</strong> <code>' + esc(art) + "</code></div>" +
        '<div><strong>Size:</strong> ' + esc(res.size_bytes || 0) + " bytes</div>" +
        (res.sha256 ? ('<div><strong>SHA-256:</strong> <code>' + esc(res.sha256) + "</code></div>") : "");
      if ($("pub-reveal-btn")) $("pub-reveal-btn").classList.toggle("hidden", !art);
    } else {
      resBox.innerHTML = '<div style="color:var(--red);font-weight:700;">✗ Publish Failed</div>';
    }
    if (res.output) {
      logBox.textContent = res.output;
      logBox.classList.remove("hidden");
    }
  }

  // ------------------------------------------------------------------
  // Pass V: Local Timeline, File Diff, Git Power, HTTP Client, CodeGen, Profiles, Zen
  // ------------------------------------------------------------------
  async function refreshTimeline() {
    const pane = $("pane-timeline");
    if (!pane) return;
    const tab = activeTab();
    if (!tab || tab.isImage || !window.history_list) {
      pane.innerHTML = '<div style="padding:12px;font-size:12px;color:var(--text-faint);">Open a file and save to inspect Local Timeline snapshots.</div>';
      return;
    }
    const res = await window.history_list(tab.path);
    const snaps = (res && res.snapshots) || [];
    state.timelineSnaps = snaps;
    pane.innerHTML =
      '<div class="prob-filter-bar"><span style="font-size:11px;font-weight:700;color:var(--teal);text-transform:uppercase;">Local History: ' +
      esc(tab.name) + ' (' + snaps.length + ')</span><button type="button" id="tl-refresh-btn" class="tb-btn" style="padding:2px 8px;font-size:11px;">↻ Refresh</button></div>';
    const rb = pane.querySelector("#tl-refresh-btn");
    if (rb) rb.addEventListener("click", refreshTimeline);
    if (snaps.length === 0) {
      pane.innerHTML += '<div style="padding:12px;font-size:12px;color:var(--text-faint);">No snapshots saved yet for this file. Snapshots are captured automatically on Save.</div>';
      const rb2 = pane.querySelector("#tl-refresh-btn");
      if (rb2) rb2.addEventListener("click", refreshTimeline);
      return;
    }
    snaps.forEach((sn) => {
      const row = document.createElement("div");
      row.className = "timeline-row";
      const dt = new Date((Number(sn.ts) || 0) * 1000).toLocaleString();
      row.innerHTML =
        '<div><strong>' + esc(dt) + '</strong> <span class="tree-badge">' + esc(sn.label || "save") + '</span> <span style="color:var(--text-faint);font-size:11px;">' + esc(sn.size || 0) + " B</span></div>" +
        '<div style="display:flex;gap:6px;">' +
        '<button type="button" class="tb-btn tl-diff-btn" style="padding:2px 8px;font-size:11px;">Compare Current</button>' +
        '<button type="button" class="tb-btn primary tl-rest-btn" style="padding:2px 8px;font-size:11px;">Restore</button>' +
        "</div>";
      row.querySelector(".tl-diff-btn").addEventListener("click", async () => {
        if (!window.history_diff) return;
        const dr = await window.history_diff(sn.file, tab.path);
        state.diffView = { rel: tab.name + " (Snapshot vs Current)", staged: false, text: (dr && dr.diff) || "(No differences)" };
        renderStage();
      });
      row.querySelector(".tl-rest-btn").addEventListener("click", async () => {
        if (!window.history_read) return;
        const rr = await window.history_read(sn.file);
        if (!rr || !rr.ok) return;
        const ok = await showConfirmDialog("Restore Snapshot", "Replace active buffer in " + tab.name + " with snapshot from " + dt + "?", "Restore", false);
        if (!ok) return;
        updateOpenTabContent(tab.path, rr.content || "");
        setStatus("Restored snapshot into " + tab.name);
      });
      pane.appendChild(row);
    });
  }

  async function compareActiveWithSaved() {
    const tab = activeTab();
    if (!tab || tab.isImage) return;
    if (tab.content === tab.savedContent) {
      setStatus(tab.name + " matches its saved disk copy.");
      return;
    }
    const r = await window.git_diff(state.info.workspace, normalizeRelPath(tab.path), 0);
    if (r && r.diff) {
      state.diffView = { rel: tab.name + " (Working Diff)", staged: false, text: r.diff };
      renderStage();
      return;
    }
    setStatus("Save buffer or use Compare with File... to diff arbitrary files.");
  }

  async function compareActiveWithFile() {
    const tab = activeTab();
    if (!tab || tab.isImage || !window.fs_diff_files) return;
    const other = await showInputDialog("Compare with File", tab.path, "Enter absolute or workspace-relative path to compare against " + tab.name + ":");
    if (!other || !other.trim()) return;
    const p2 = other.trim().startsWith("/") ? other.trim() : joinPath(state.info.workspace, other.trim());
    const dr = await window.fs_diff_files(p2, tab.path);
    if (!dr || !dr.ok) {
      await showAlertDialog("Compare Failed", (dr && dr.error) || "Could not compare files.");
      return;
    }
    state.diffView = { rel: p2.replace(/^.*\//, "") + " ↔ " + tab.name, staged: false, text: dr.identical ? "(Files are identical)" : (dr.diff || "") };
    renderStage();
  }

  function updateConflictBar(tab) {
    const bar = $("conflict-bar");
    if (!bar) return;
    if (!tab || tab.isForm || tab.isImage) { bar.classList.add("hidden"); return; }
    const txt = tab.content || "";
    const hasMarkers = /^<<<<<<< /m.test(txt) && /^=======$/m.test(txt) && /^>>>>>>> /m.test(txt);
    bar.classList.toggle("hidden", !hasMarkers);
  }

  async function resolveConflictInActive(choice) {
    const tab = activeTab();
    if (!tab || tab.isForm || tab.isImage || !window.git_resolve_conflict) return;
    await saveTab();
    const res = await window.git_resolve_conflict(tab.path, 0, choice);
    if (!res || !res.ok) {
      await showAlertDialog("Resolve Conflict Failed", (res && res.error) || "Could not resolve conflict markers.");
      return;
    }
    updateOpenTabContent(tab.path, res.content || "");
    tab.savedContent = res.content || "";
    tab.dirty = false;
    updateConflictBar(tab);
    renderTabs();
    setStatus("Resolved conflict (" + choice + "); " + (res.remaining || 0) + " conflict block(s) remaining.");
  }

  async function renderGitTags() {
    const hdr = $("git-tags-hdr");
    const box = $("git-tags-list");
    if (!hdr || !box || !window.git_tags_list || !state.git.is_repo) return;
    hdr.classList.remove("hidden");
    const tr = await window.git_tags_list(state.info.workspace);
    const tags = (tr && tr.tags) || [];
    box.innerHTML = "";
    tags.slice(0, 12).forEach((tg) => {
      const row = document.createElement("div");
      row.className = "git-row";
      row.innerHTML = '<span style="color:var(--teal);font-family:var(--font-mono);">🏷 ' + esc(tg) + "</span>";
      row.addEventListener("click", () => openGitCommitShow(tg, "Tag " + tg));
      box.appendChild(row);
    });
  }

  async function gitMergeBranch() {
    if (!window.git_merge) return;
    const branches = (state.git && state.git.branches) || [];
    const cur = (state.git && state.git.branch) || "";
    const candidates = branches.filter((b) => b !== cur);
    const br = await showInputDialog("Merge Branch into " + cur, candidates[0] || "", "Branch name to merge into current branch:");
    if (!br || !br.trim()) return;
    const r = await window.git_merge(state.info.workspace, br.trim());
    switchBottomTab("output");
    appendOutput("=== git merge " + br.trim() + " ===\n" + ((r && r.output) || ""), true);
    if (r && Array.isArray(r.conflicts) && r.conflicts.length > 0) {
      await showAlertDialog("Merge Conflicts", "Conflicts in: " + r.conflicts.join(", ") + ". Open conflicted file(s) to resolve.");
      await openFile(joinPath(state.info.workspace, r.conflicts[0]));
    }
    await refreshTree();
    refreshGit();
  }

  async function gitDeleteBranch() {
    if (!window.git_delete_branch || !state.git.branches.length) return;
    const target = await showInputDialog("Delete Branch", "", "Enter branch name to delete (must not be checked out):");
    if (!target || !target.trim()) return;
    const r = await window.git_delete_branch(state.info.workspace, target.trim(), 0);
    if (!r || !r.ok) {
      const forceOk = await showConfirmDialog("Force Delete Branch?", ((r && r.output) || "Branch has unmerged changes.") + "\nForce delete (-D)?", "Force Delete", true);
      if (!forceOk) return;
      await window.git_delete_branch(state.info.workspace, target.trim(), 1);
    }
    refreshGit();
  }

  async function gitCreateTag() {
    if (!window.git_tag_create) return;
    const nm = await showInputDialog("Create Git Tag", "v1.0.0", "Tag name:");
    if (!nm || !nm.trim()) return;
    const msg = await showInputDialog("Tag Message (optional)", "", "Annotated tag message (leave blank for lightweight):");
    const r = await window.git_tag_create(state.info.workspace, nm.trim(), msg || "");
    if (!r || !r.ok) await showAlertDialog("Create Tag Failed", (r && r.output) || "Could not create tag.");
    refreshGit();
  }

  function _parseHttpHeaders() {
    const out = {};
    const raw = ($("http-headers") ? $("http-headers").value : "") || "";
    raw.split("\n").forEach((ln) => {
      const idx = ln.indexOf(":");
      if (idx > 0) out[ln.slice(0, idx).trim()] = ln.slice(idx + 1).trim();
    });
    return out;
  }

  function renderHttpResponse() {
    const pre = $("http-res-pre");
    const st = $("http-status-lbl");
    if (!pre || !st) return;
    const h = state.httpState || {};
    st.textContent = h.error
      ? ("Error: " + h.error)
      : (h.status ? ("HTTP " + h.status + " · " + (h.duration_ms || 0) + " ms · " + (h.size_bytes || 0) + " B") : "Response (ready)");
    if (h.tab === "hdrs") {
      pre.textContent = h.headers || "";
    } else if (h.tab === "raw") {
      pre.textContent = h.body || h.error || "";
    } else {
      let body = h.body || h.error || "";
      if (h.is_json) {
        try { body = JSON.stringify(JSON.parse(body), null, 2); } catch (_) {}
      }
      pre.textContent = body;
    }
  }

  async function sendHttpRequest() {
    if (!window.http_send) return;
    const m = $("http-method").value || "GET";
    const url = $("http-url").value.trim();
    const hdrs = _parseHttpHeaders();
    const body = $("http-body").value || "";
    $("http-status-lbl").textContent = "Sending " + m + " request...";
    const res = await window.http_send(m, url, hdrs, body, 10);
    state.httpState = Object.assign({ tab: state.httpState.tab || "pretty" }, res || {});
    renderHttpResponse();
  }

  async function copyHttpStradaCode() {
    if (!window.http_strada_snippet) return;
    const m = $("http-method").value || "GET";
    const url = $("http-url").value.trim();
    const res = await window.http_strada_snippet(m, url, _parseHttpHeaders(), $("http-body").value || "");
    if (res && res.ok && navigator.clipboard) {
      navigator.clipboard.writeText(res.code || "");
      setStatus("Copied Strada HTTP snippet to clipboard.");
    }
  }

  async function generateConstructorAccessors() {
    const tab = activeTab();
    if (!tab || tab.isForm || !tab.path.endsWith(".strada") || !window.code_gen_ctor) return;
    const res = await window.code_gen_ctor(tab.content);
    if (!res || !res.ok) {
      await showAlertDialog("Generate Constructor & Accessors", (res && res.error) || "Add 'has rw type $field;' declarations first.");
      return;
    }
    const ta = $("code-input");
    ta.value = ta.value.replace(/\s*$/, "\n") + res.code;
    handleCodeChanged("programmatic");
    setStatus("Generated new() + " + res.fields + " field accessor(s) for " + res.package);
  }

  async function generateUnitTestsForActive() {
    const tab = activeTab();
    if (!tab || tab.isForm || !tab.path.endsWith(".strada") || !window.code_gen_tests) return;
    await saveTab();
    const res = await window.code_gen_tests(state.info.workspace, tab.path);
    if (!res || !res.ok) {
      await showAlertDialog("Generate Unit Tests", (res && res.error) || "Could not generate unit test file.");
      return;
    }
    await refreshTree();
    await discoverTests();
    await openFile(res.path);
    setStatus("Generated unit tests in " + res.path + " (" + res.funcs + " function(s))");
  }

  async function convertLegacyCtxInActive() {
    const tab = activeTab();
    if (!tab || tab.isForm || !tab.path.endsWith(".strada") || !window.code_convert_ctx) return;
    const res = await window.code_convert_ctx(tab.content);
    if (!res || !res.ok || !res.changed) {
      setStatus("No legacy $ctx->{...}->(...) calls found in " + tab.name);
      return;
    }
    const ta = $("code-input");
    ta.value = res.content;
    handleCodeChanged("programmatic");
    setStatus("Converted " + res.changed + " legacy $ctx closure call(s) to FormContext OOP methods.");
  }

  function renderLaunchProfileSelect() {
    const sel = $("launch-profile-sel");
    if (!sel) return;
    const m = state.projectMeta || {};
    const profs = Array.isArray(m.launch_profiles) && m.launch_profiles.length > 0
      ? m.launch_profiles
      : [{ name: "Default", args: m.launch_args || "", env: m.launch_env || "", config: selectedBuildConfig() }];
    const active = m.active_profile || profs[0].name;
    sel.innerHTML = profs.map((p) =>
      '<option value="' + esc(p.name) + '"' + (p.name === active ? " selected" : "") + ">" + esc(p.name) + "</option>"
    ).join("");
  }

  function renderLaunchProfilesInStudio() {
    const box = $("pm-profiles-list");
    if (!box) return;
    const m = state.projectMeta || {};
    const profs = Array.isArray(m.launch_profiles) && m.launch_profiles.length > 0
      ? m.launch_profiles
      : [{ name: "Default", args: m.launch_args || "", env: m.launch_env || "", config: "debug" }];
    if (!Array.isArray(m.launch_profiles) || m.launch_profiles.length === 0) m.launch_profiles = profs;
    box.innerHTML = "";
    profs.forEach((p, idx) => {
      const isAct = p.name === (m.active_profile || profs[0].name);
      const row = document.createElement("div");
      row.className = "pkg-row";
      row.innerHTML =
        '<div style="min-width:0;flex:1;">' +
        '<div class="pkg-name">' + (isAct ? "★ " : "") + esc(p.name) + ' <span style="font-size:10px;color:var(--teal);">(' + esc(p.config || "debug") + ")</span></div>" +
        '<div class="pkg-desc">' + esc((p.args ? ("args: " + p.args + " ") : "") + (p.env ? ("env: " + p.env) : "")) + "</div></div>" +
        '<div style="display:flex;gap:4px;">' +
        '<button type="button" class="tb-btn prof-use-btn" style="padding:2px 7px;font-size:10.5px;">Activate</button>' +
        (profs.length > 1 ? '<button type="button" class="tb-btn prof-del-btn" style="padding:2px 6px;font-size:10.5px;color:var(--red);">✕</button>' : "") +
        "</div>";
      row.querySelector(".prof-use-btn").addEventListener("click", () => {
        m.active_profile = p.name;
        renderLaunchProfilesInStudio();
        renderLaunchProfileSelect();
      });
      const db = row.querySelector(".prof-del-btn");
      if (db) db.addEventListener("click", () => {
        m.launch_profiles.splice(idx, 1);
        if (m.active_profile === p.name && m.launch_profiles[0]) m.active_profile = m.launch_profiles[0].name;
        renderLaunchProfilesInStudio();
        renderLaunchProfileSelect();
      });
      box.appendChild(row);
    });
  }

  function toggleZenMode(force) {
    state.zenMode = force !== undefined ? !!force : !state.zenMode;
    $("workbench").classList.toggle("zen-mode", state.zenMode);
    if ($("zen-btn")) $("zen-btn").classList.toggle("active", state.zenMode);
    setStatus(state.zenMode ? "Zen Focus Mode ON (Esc to exit)" : "Zen Focus Mode OFF");
  }

  // Command Palette
  const COMMANDS = [
    { label: "File: New Strada File...", key: "", run: () => promptNewFile() },
    { label: "Design: New Visual Form (.sform.json)", key: "", run: () => openNewForm() },
    { label: "Project: New App Wizard (cli / libui / gtk4 / webview / mobile)...", key: "", run: () => openNewProjectModal() },
    { label: "Workspace: Open Project / Folder...", key: "", run: () => openFolderModal() },
    { label: "Project: Initialize strada-project.json here", key: "", run: () => initProjectHere() },
    { label: "Project: Run Project Entry", key: "", run: () => runProject(true) },
    { label: "File: Save", key: "Ctrl/Cmd+S", run: () => saveTab() },
    { label: "File: Save All", key: "", run: () => saveAll() },
    { label: "Edit: Undo", key: "Ctrl/Cmd+Z", run: () => undoActiveTab() },
    { label: "Edit: Redo", key: "Shift+Cmd+Z", run: () => redoActiveTab() },
    { label: "Edit: Format Document", key: "Shift+Alt+F", run: () => formatDocument() },
    { label: "Navigate: Quick Open File...", key: "Cmd/Ctrl+P", run: () => openQuickOpen() },
    { label: "Navigate: Go to Line...", key: "Cmd/Ctrl+G", run: () => promptGoToLine() },
    { label: "Navigate: Go to Definition", key: "F12", run: () => goToDefinition() },
    { label: "Navigate: Find All References", key: "Shift+F12", run: () => findAllReferences() },
    { label: "Refactor: Rename Symbol Across Workspace...", key: "F2", run: () => renameSymbol() },
    { label: "Debug: Start / Continue LLDB", key: "F5", run: () => startDebugging() },
    { label: "Debug: Stop Running App / Debugger", key: "Shift+F5", run: () => stopRunningApp() },
    { label: "Test: Discover & Run All TAP Tests", key: "", run: () => runAllTests() },
    { label: "Git: Refresh Source Control", key: "", run: () => refreshGit() },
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

  // ------------------------------------------------------------------
  // Build Tasks (Makefile), Task List (TODO/FIXME), Immediate REPL, Shortcuts
  // ------------------------------------------------------------------
  async function refreshMakeTasks() {
    const sec = $("make-tasks-sec");
    const list = $("make-tasks-list");
    const cnt = $("make-tasks-count");
    if (!sec || !list || !window.ws_make_targets || !state.info.workspace) return;
    const res = await window.ws_make_targets(state.info.workspace);
    const targets = (res && res.targets) || [];
    state.makeTasks = targets;
    sec.classList.toggle("hidden", targets.length === 0);
    if (cnt) cnt.textContent = String(targets.length);
    list.innerHTML = "";
    targets.slice(0, 16).forEach((t) => {
      const row = document.createElement("div");
      row.className = "make-task-row";
      row.innerHTML = '<span>⚙ make ' + esc(t) + '</span><span style="color:var(--green);font-size:10px;">▶</span>';
      row.title = "Run: make " + t;
      row.addEventListener("click", () => runMakeTarget(t));
      list.appendChild(row);
    });
  }

  async function runMakeTarget(target) {
    if (!window.term_exec) return;
    await saveAll();
    switchBottomTab("output");
    appendOutput("=== Task: make " + target + " ===", true);
    setStatus("Running make " + target + "...");
    const res = await window.term_exec(state.info.workspace, "make " + target);
    if (res && res.output) appendOutput(res.output);
    setStatus(res && res.ok ? ("Task completed: make " + target) : ("Task failed: make " + target));
    refreshMakeTasks();
  }

  async function refreshTasks() {
    if (!window.ws_tasks || !state.info.workspace) return;
    const res = await window.ws_tasks(state.info.workspace);
    state.tasks = (res && res.tasks) || [];
    renderTasksPane();
  }

  function renderTasksPane() {
    const el = $("pane-tasks");
    const cnt = $("tasks-count");
    if (cnt) cnt.textContent = String(state.tasks.length);
    if (!el) return;
    el.innerHTML = "";
    if (state.tasks.length === 0) {
      el.innerHTML = '<div class="empty-msg">No TODO, FIXME, HACK, BUG, or NOTE comments found in workspace.</div>';
      return;
    }
    state.tasks.forEach((t) => {
      const row = document.createElement("div");
      row.className = "prob-item";
      row.innerHTML =
        '<span class="task-tag ' + esc(t.tag) + '">' + esc(t.tag) + "</span>" +
        "<span>" + esc(t.text || "(comment)") + "</span>" +
        '<span class="prob-loc">' + esc((t.rel || t.file) + ":" + t.line) + "</span>";
      row.addEventListener("click", () => openFile(t.file, t.line));
      el.appendChild(row);
    });
  }

  async function execImmediate() {
    const inp = $("imm-input");
    const out = $("imm-out");
    if (!inp || !out || !window.code_immediate) return;
    const code = inp.value.trim();
    if (!code) return;
    inp.value = "";
    state.immHistory.unshift(code);
    state.immHistIdx = -1;
    out.textContent += ">> " + code + "\n";
    if (code === "clear") { out.textContent = ""; return; }
    const res = await window.code_immediate(state.info.workspace, code);
    if (res && res.output) out.textContent += res.output + (res.output.endsWith("\n") ? "" : "\n");
    else if (res && res.ok) out.textContent += "(ok)\n";
    out.scrollTop = out.scrollHeight;
  }

  async function promptConditionalBreakpoint(filePath, lineNum) {
    const base = String(filePath || "").replace(/^.*\//, "");
    const existing = state.breakpoints.find((b) => b.line === lineNum && (b.file === filePath || b.file.replace(/^.*\//, "") === base));
    const curCond = existing ? (existing.condition || "") : "";
    const cond = await showInputDialog("Conditional Breakpoint (" + base + ":" + lineNum + ")", curCond, "Enter LLDB condition expression (leave blank for unconditional):");
    if (cond === null) return;
    if (existing) existing.condition = cond.trim();
    else state.breakpoints.push({ file: filePath, line: lineNum, condition: cond.trim() });
    if (state.dbg.active && window.dbg_bp_set_cond) {
      await window.dbg_bp_set_cond(filePath, lineNum, cond.trim());
    }
    renderEditor();
    renderDebugSidebar();
    saveWorkspaceSession();
  }

  function openShortcutsModal() {
    const m = $("shortcuts-modal");
    if (!m) return;
    m.classList.remove("hidden");
    $("shortcuts-filter").value = "";
    renderShortcutsModal();
    setTimeout(() => $("shortcuts-filter").focus(), 20);
  }

  function renderShortcutsModal() {
    const body = $("shortcuts-body");
    if (!body) return;
    const q = ($("shortcuts-filter").value || "").trim().toLowerCase();
    const list = [
      ["Command Palette", "Shift+Cmd+P"],
      ["Quick Open File", "Cmd+P"],
      ["Go to Symbol in Workspace", "Cmd+T"],
      ["Call Hierarchy", "Shift+Alt+H"],
      ["Go to Line", "Cmd+G"],
      ["Go to Definition", "F12"],
      ["Find All References", "Shift+F12"],
      ["Rename Symbol Across Workspace", "F2"],
      ["Quick Fixes", "Cmd+."],
      ["Format Document", "Shift+Alt+F"],
      ["Toggle Comment", "Cmd+/"],
      ["Select Next / All Occurrences", "Cmd+D / Shift+Cmd+L"],
      ["Jump to Matching Bracket", "Shift+Cmd+\\"],
      ["Peek Definition", "Opt+F12"],
      ["Build Entire Solution", "Shift+Cmd+B"],
      ["Add New Item Wizard", "Shift+Cmd+A"],
      ["Extract Selection to Function", "Shift+Cmd+R"],
      ["Delete Line", "Shift+Cmd+K"],
      ["Move Line Up / Down", "Alt+Up / Alt+Down"],
      ["Duplicate Line", "Shift+Alt+Down"],
      ["Split Editor Side-by-Side", "Cmd+\\"],
      ["Navigate Back / Forward", "Ctrl+- / Ctrl+Shift+-"],
      ["Toggle / Next Bookmark", "Cmd+F2 / F4"],
      ["Build / Run App", "Cmd+B / F5 (Cmd+R)"],
      ["Stop App or Debugger", "Shift+F5"],
      ["LLDB Step Over / Into / Out", "F10 / F11 / Shift+F11"],
      ["LLDB Run to Cursor", "Ctrl+F10"],
      ["Form Designer <-> Code View", "F7 / Shift+F7"],
      ["Open Settings / Shortcuts", "Cmd+, / Command Palette"]
    ].filter(([desc, key]) => !q || desc.toLowerCase().includes(q) || key.toLowerCase().includes(q));
    body.innerHTML = list.map(([desc, key]) => "<div>" + esc(desc) + '</div><div class="sc-key">' + esc(key) + "</div>").join("");
  }

  COMMANDS.push(
    { label: "Go to Symbol in Workspace", key: "Cmd+T", run: () => openSymOpen() },
    { label: "View: Call Hierarchy", key: "Shift+Alt+H", run: () => showCallHierarchy() },
    { label: "Problems: Check Entire Workspace", key: "", run: () => checkWorkspace() },
    { label: "Help: Strada Toolchain Doctor", key: "", run: () => openDoctorModal() },
    { label: "Debug: Run to Cursor", key: "Ctrl+F10", run: () => dbgRunToCursor() },
    { label: "Debug: Attach to Process (PID)", key: "", run: () => dbgAttachPid() },
    { label: "Debug: Inspect CPU Registers", key: "", run: () => dbgInspectCommand("regs") },
    { label: "Debug: Disassemble Frame", key: "", run: () => dbgInspectCommand("disasm") },
    { label: "Git: Stash Changes", key: "", run: async () => {
      const m = await showInputDialog("Git Stash", "", "Optional stash message:");
      if (m === null) return;
      const r = await window.git_stash_push(state.info.workspace, m);
      setStatus((r && r.output) || "Stashed changes");
      await refreshTree(); refreshGit();
    } },
    { label: "Git: Pop Latest Stash", key: "", run: async () => {
      const r = await window.git_stash_pop(state.info.workspace, "");
      setStatus((r && r.output) || "Popped stash");
      await refreshTree(); refreshGit();
    } },
    { label: "Git: Active File History", key: "", run: () => openGitFileHistoryActive() },
    { label: "Tests: Create New Test Suite", key: "", run: () => createNewTestFile() },
    { label: "Tests: Re-run Failed Tests", key: "", run: () => runFailedTests() },
    { label: "View: Toggle Split Editor Right", key: "Cmd+\\", run: () => toggleSplitEditor() },
    { label: "Navigate: Back", key: "Ctrl+-", run: () => navigateBack() },
    { label: "Navigate: Forward", key: "Ctrl+Shift+-", run: () => navigateForward() },
    { label: "Edit: Toggle Bookmark", key: "Cmd+F2", run: () => toggleBookmark() },
    { label: "Navigate: Next Bookmark", key: "F4", run: () => nextBookmark() },
    { label: "Edit: Toggle Line Comment", key: "Cmd+/", run: () => toggleLineComment() },
    { label: "Edit: Quick Fixes", key: "Cmd+.", run: () => showQuickFixes() },
    { label: "Git: Blame Active File", key: "", run: () => openGitBlameActive() },
    { label: "View: Open Immediate Window (REPL)", key: "", run: () => switchBottomTab("immediate") },
    { label: "View: Open Data Explorer (SQLite)", key: "", run: () => switchBottomTab("data") },
    { label: "View: Open Local File Timeline", key: "", run: () => { switchBottomTab("timeline"); refreshTimeline(); } },
    { label: "View: Open HTTP API Client", key: "", run: () => switchBottomTab("http") },
    { label: "View: Toggle Zen Focus Mode", key: "", run: () => toggleZenMode() },
    { label: "Diff: Compare Active File with Saved", key: "", run: () => compareActiveWithSaved() },
    { label: "Diff: Compare Active File with...", key: "", run: () => compareActiveWithFile() },
    { label: "Git: Merge Branch...", key: "", run: () => gitMergeBranch() },
    { label: "Git: Create Tag...", key: "", run: () => gitCreateTag() },
    { label: "Refactor: Generate OOP Constructor & Accessors", key: "", run: () => generateConstructorAccessors() },
    { label: "Test: Generate TAP Unit Tests for Active File", key: "", run: () => generateUnitTestsForActive() },
    { label: "Refactor: Convert Legacy $ctx->{...} to OOP", key: "", run: () => convertLegacyCtxInActive() },
    { label: "File: Add New Item...", key: "Shift+Cmd+A", run: () => openNewItemModal() },
    { label: "Solution: Build Entire Solution", key: "Shift+Cmd+B", run: () => buildSolution() },
    { label: "Project: Publish / Release Studio...", key: "", run: () => openPublishModal() },
    { label: "Edit: Code Snippets Manager...", key: "", run: () => openSnippetsModal() },
    { label: "Edit: Select Next Occurrence", key: "Cmd+D", run: () => selectNextOccurrence() },
    { label: "Edit: Select All Occurrences", key: "Shift+Cmd+L", run: () => selectAllOccurrences() },
    { label: "Navigate: Peek Definition", key: "Opt+F12", run: () => openPeekDefinition() },
    { label: "Navigate: Jump to Matching Bracket", key: "Shift+Cmd+\\", run: () => jumpToMatchingBracket() },
    { label: "Edit: UPPERCASE Selection", key: "", run: () => transformSelectionCase("upper") },
    { label: "Edit: lowercase Selection", key: "", run: () => transformSelectionCase("lower") },
    { label: "Edit: Title Case Selection", key: "", run: () => transformSelectionCase("title") },
    { label: "Edit: Join Selected Lines", key: "", run: () => joinSelectedLines() },
    { label: "View: Calculate Code Metrics", key: "", run: () => { switchBottomTab("metrics"); runCodeMetrics(); } },
    { label: "Refactor: Organize use Imports", key: "", run: () => organizeUseImports() },
    { label: "Refactor: Extract Selection to Function", key: "Shift+Cmd+R", run: () => extractSelectionToFunc() },
    { label: "Refactor: Surround with try/catch", key: "", run: () => surroundWith("try") },
    { label: "Edit: Sort Selected Lines", key: "", run: () => sortSelectedLines() },
    { label: "Edit: Trim Trailing Whitespace", key: "", run: () => trimTrailingWhitespace() },
    { label: "View: Open Task List (TODO/FIXME)", key: "", run: () => { refreshTasks(); switchBottomTab("tasks"); } },
    { label: "Help: Keyboard Shortcuts Reference", key: "", run: () => openShortcutsModal() }
  );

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

  async function promptNewFile(targetDir) {
    const base = targetBaseDir(targetDir);
    const relHint = base === state.info.workspace ? "untitled.strada" : (normalizeRelPath(base) + "/untitled.strada");
    const name = await showInputDialog("New File", relHint, "Create file inside workspace:");
    if (!name || !name.trim()) return;
    const clean = name.trim();
    const path = clean.startsWith("/") ? clean : joinPath(state.info.workspace, clean);
    const initial = path.endsWith(".strada")
      ? '/* ' + path.replace(/^.*\//, "") + ' */\n\nfunc main() int {\n    say("Hello from Strada!");\n    return 0;\n}\n'
      : (path.endsWith(".sform.json") ? JSON.stringify(global.createDefaultForm((state.projectMeta && state.projectMeta.engine) || "libui"), null, 2) : "");
    const res = await window.fs_create_file(path, initial);
    if (res && res.ok) {
      await refreshTree();
      await openFile(path);
    } else {
      await showAlertDialog("Create File Failed", (res && res.error) || "Could not create file.");
    }
  }

  async function promptNewForm(targetDir) {
    const base = targetBaseDir(targetDir);
    const defName = "NewForm";
    const name = await showInputDialog("New Visual Form", defName, "Form name (creates <Name>.sform.json):");
    if (!name || !name.trim()) return;
    const stem = name.trim().replace(/\.sform\.json$/, "").replace(/[^A-Za-z0-9_]/g, "") || "NewForm";
    const path = joinPath(base, stem + ".sform.json");
    const eng = (state.hasProject && state.projectMeta && state.projectMeta.engine && state.projectMeta.engine !== "cli")
      ? state.projectMeta.engine
      : ((state.settings && state.settings.default_engine) || "libui");
    const fobj = global.createDefaultForm(eng);
    fobj.name = stem;
    fobj.title = stem;
    const res = await window.fs_create_file(path, JSON.stringify(fobj, null, 2));
    if (res && res.ok) {
      await refreshTree();
      await openFile(path);
    } else {
      await showAlertDialog("Create Form Failed", (res && res.error) || "Could not create form.");
    }
  }

  async function promptNewFolder(targetDir) {
    const base = targetBaseDir(targetDir);
    const hint = base === state.info.workspace ? "src" : (normalizeRelPath(base) + "/sub");
    const name = await showInputDialog("New Folder", hint, "Folder path relative to workspace:");
    if (!name || !name.trim()) return;
    const clean = name.trim();
    const res = await window.fs_create_dir(clean.startsWith("/") ? clean : joinPath(state.info.workspace, clean));
    if (res && res.ok) {
      state.expanded.add(res.path);
      await refreshTree();
    } else {
      await showAlertDialog("Create Folder Failed", (res && res.error) || "Could not create folder.");
    }
  }

  async function initProjectHere() {
    if (!window.project_init) return;
    const res = await window.project_init(state.info.workspace);
    if (res && res.ok) {
      state.hasProject = true;
      state.projectMeta = res.meta;
      if (Array.isArray(res.recent_projects)) state.recentProjects = res.recent_projects;
      renderProjectCard();
      renderWelcomeRecent();
      await refreshTree();
      setStatus("Initialized Strada project in " + state.info.workspace);
    }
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

  const browserState = {
    mode: "open", // "open" | "pick-parent"
    currentDir: "",
    parentDir: "",
    homeDir: "",
    selectedPath: ""
  };

  function updateBrowserSelectionLabel() {
    const lbl = $("of-selected-lbl");
    if (!lbl) return;
    const eff = browserState.selectedPath || browserState.currentDir;
    lbl.textContent = eff ? ("Target: " + eff) : "";
  }

  function renderBrowserRecentStrip() {
    const wrap = $("of-recent-wrap");
    const strip = $("of-recent-list");
    if (!wrap || !strip) return;
    if (browserState.mode !== "open" || !state.recentProjects || state.recentProjects.length === 0) {
      wrap.classList.add("hidden");
      strip.innerHTML = "";
      return;
    }
    wrap.classList.remove("hidden");
    strip.innerHTML = "";
    state.recentProjects.slice(0, 8).forEach((it) => {
      const chip = document.createElement("button");
      chip.type = "button";
      chip.className = "recent-chip";
      chip.title = it.path;
      chip.innerHTML =
        "<span>" + (it.is_project ? "◈" : "📁") + " " + esc(it.name || it.path) + "</span>" +
        (it.engine ? '<span class="proj-eng-pill">' + esc(it.engine) + "</span>" : "");
      chip.addEventListener("click", async () => {
        $("of-modal").classList.add("hidden");
        await loadWorkspace(it.path);
      });
      strip.appendChild(chip);
    });
  }

  async function browseDirectoryModal(dirPath) {
    const res = await window.fs_browse_dir(dirPath || "");
    if (!res || !res.ok) return;
    browserState.currentDir = res.path;
    browserState.parentDir = res.parent || "/";
    browserState.homeDir = res.home || "/";
    browserState.selectedPath = "";
    $("of-path").value = res.path;
    updateBrowserSelectionLabel();

    const list = $("of-dir-list");
    list.innerHTML = "";

    (res.dirs || []).forEach((d) => {
      const row = document.createElement("div");
      row.className = "dir-entry";
      row.innerHTML =
        "<span>" + (d.has_project ? "◈" : "📁") + "</span>" +
        '<span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">' + esc(d.name) + "</span>" +
        (d.has_project ? '<span class="dir-proj-tag">★ Project' + (d.engine ? " (" + esc(d.engine) + ")" : "") + "</span>" : "");
      row.addEventListener("click", () => {
        list.querySelectorAll(".dir-entry.selected").forEach((x) => x.classList.remove("selected"));
        row.classList.add("selected");
        browserState.selectedPath = d.path;
        updateBrowserSelectionLabel();
      });
      row.addEventListener("dblclick", () => {
        browseDirectoryModal(d.path);
      });
      list.appendChild(row);
    });

    (res.files || []).slice(0, 60).forEach((f) => {
      const row = document.createElement("div");
      row.className = "dir-entry file";
      row.innerHTML =
        "<span>" + (f.name.endsWith(".sform.json") ? "◈" : (f.ext === "strada" ? "⚡" : "📄")) + "</span>" +
        '<span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">' + esc(f.name) + "</span>";
      list.appendChild(row);
    });

    if ((res.dirs || []).length === 0 && (res.files || []).length === 0) {
      list.innerHTML = '<div style="padding:14px;color:var(--text-faint);font-size:12px;">(Empty directory)</div>';
    }
  }

  function openFolderModal(mode, initialDir) {
    if (mode === "pick-parent" || mode === "pick-solution-project") {
      browserState.mode = mode;
    } else {
      browserState.mode = "open";
    }
    $("of-title").textContent = browserState.mode === "pick-parent"
      ? "Select Parent Directory for New Project"
      : (browserState.mode === "pick-solution-project" ? "Add Existing Project Folder to Solution" : "Open Strada Project or Folder");
    $("of-open").textContent = browserState.mode === "pick-parent"
      ? "Select Folder"
      : (browserState.mode === "pick-solution-project" ? "Add Project" : "Open Project");
    renderBrowserRecentStrip();
    $("of-modal").classList.remove("hidden");
    const startDir = initialDir || state.info.workspace;
    browseDirectoryModal(startDir);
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
    exitMultiOccurrence(true);
    state.snippetSession = null;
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
    if (state.settings && Number(state.settings.auto_save) === 1 && tab.dirty) {
      clearTimeout(state.autoSaveTimer);
      state.autoSaveTimer = setTimeout(() => {
        const cur = activeTab();
        if (cur && cur.path === tab.path && cur.dirty) saveTab();
      }, 900);
    }
  }

  function toggleLineComment() {
    const tab = activeTab();
    if (!tab || tab.isForm) return;
    const ta = $("code-input");
    const v = ta.value;
    const s = ta.selectionStart || 0;
    const e = ta.selectionEnd || s;
    const startLn = v.slice(0, s).split("\n").length - 1;
    const endLn = v.slice(0, Math.max(s, e > s && v[e - 1] === "\n" ? e - 1 : e)).split("\n").length - 1;
    const lines = v.split("\n");
    const prefix = (tab.path.endsWith(".js") || tab.path.endsWith(".c") || tab.path.endsWith(".h")) ? "//" : "#";
    let allCommented = true;
    for (let i = startLn; i <= endLn; i++) {
      if (lines[i].trim() !== "" && !lines[i].trim().startsWith(prefix)) { allCommented = false; break; }
    }
    for (let i = startLn; i <= endLn; i++) {
      if (allCommented) {
        lines[i] = lines[i].replace(new RegExp("^(\\s*)" + (prefix === "//" ? "\\/\\/" : "#") + "\\s?"), "$1");
      } else if (lines[i].trim() !== "") {
        lines[i] = lines[i].replace(/^(\s*)/, "$1" + prefix + " ");
      }
    }
    ta.value = lines.join("\n");
    handleCodeChanged("programmatic");
  }

  function moveSelectedLines(dir) {
    const tab = activeTab();
    if (!tab || tab.isForm) return;
    const ta = $("code-input");
    const v = ta.value;
    const s = ta.selectionStart || 0;
    const lines = v.split("\n");
    const lnIdx = v.slice(0, s).split("\n").length - 1;
    const target = lnIdx + dir;
    if (target < 0 || target >= lines.length) return;
    const tmp = lines[lnIdx];
    lines[lnIdx] = lines[target];
    lines[target] = tmp;
    ta.value = lines.join("\n");
    let pos = 0;
    for (let i = 0; i < target; i++) pos += lines[i].length + 1;
    ta.setSelectionRange(pos, pos);
    handleCodeChanged("programmatic");
  }

  function duplicateCurrentLine() {
    const tab = activeTab();
    if (!tab || tab.isForm) return;
    const ta = $("code-input");
    const v = ta.value;
    const s = ta.selectionStart || 0;
    const lines = v.split("\n");
    const lnIdx = v.slice(0, s).split("\n").length - 1;
    lines.splice(lnIdx + 1, 0, lines[lnIdx]);
    ta.value = lines.join("\n");
    handleCodeChanged("programmatic");
  }

  function deleteCurrentLine() {
    const tab = activeTab();
    if (!tab || tab.isForm) return;
    const ta = $("code-input");
    const v = ta.value;
    const s = ta.selectionStart || 0;
    const lines = v.split("\n");
    const lnIdx = v.slice(0, s).split("\n").length - 1;
    lines.splice(lnIdx, 1);
    ta.value = lines.join("\n");
    handleCodeChanged("programmatic");
  }

  function trimTrailingWhitespace() {
    const tab = activeTab();
    if (!tab || tab.isForm) return;
    const ta = $("code-input");
    ta.value = ta.value.split("\n").map((l) => l.replace(/[ \t]+$/, "")).join("\n");
    handleCodeChanged("programmatic");
    setStatus("Trimmed trailing whitespace.");
  }

  function sortSelectedLines() {
    const tab = activeTab();
    if (!tab || tab.isForm) return;
    const ta = $("code-input");
    const s = ta.selectionStart || 0;
    const e = ta.selectionEnd || 0;
    if (s === e) { setStatus("Select multiple lines to sort."); return; }
    const lStart = ta.value.lastIndexOf("\n", s - 1) + 1;
    let lEnd = ta.value.indexOf("\n", e);
    if (lEnd < 0) lEnd = ta.value.length;
    const sorted = ta.value.slice(lStart, lEnd).split("\n").sort((a, b) => a.localeCompare(b)).join("\n");
    ta.value = ta.value.slice(0, lStart) + sorted + ta.value.slice(lEnd);
    ta.setSelectionRange(lStart, lStart + sorted.length);
    handleCodeChanged("programmatic");
    setStatus("Sorted selected lines.");
  }

  function organizeUseImports() {
    const tab = activeTab();
    if (!tab || tab.isForm || !tab.path.endsWith(".strada")) return;
    const ta = $("code-input");
    const lines = ta.value.split("\n");
    const header = [];
    const useLibs = [];
    const uses = [];
    const seen = new Set();
    const body = [];
    lines.forEach((ln) => {
      const t = ln.trim();
      if (/^(package|version)\s+/.test(t) && body.length === 0) {
        header.push(ln);
      } else if (/^use\s+lib\s+/.test(t)) {
        if (!seen.has(t)) { seen.add(t); useLibs.push(t); }
      } else if (/^use\s+[A-Za-z_][A-Za-z0-9_:]*\s*;/.test(t)) {
        if (!seen.has(t)) { seen.add(t); uses.push(t); }
      } else {
        body.push(ln);
      }
    });
    uses.sort((a, b) => a.localeCompare(b));
    while (body.length && body[0].trim() === "") body.shift();
    const parts = [];
    if (header.length) parts.push(header.join("\n"));
    if (useLibs.length || uses.length) parts.push(useLibs.concat(uses).join("\n"));
    if (body.length) parts.push(body.join("\n"));
    ta.value = parts.join("\n\n") + "\n";
    handleCodeChanged("programmatic");
    setStatus("Organized & deduplicated use imports.");
  }

  function surroundWith(kind) {
    const tab = activeTab();
    if (!tab || tab.isForm) return;
    const ta = $("code-input");
    const s = ta.selectionStart || 0;
    const e = ta.selectionEnd || 0;
    const sel = s !== e ? ta.value.slice(s, e) : '    say("step");';
    const indented = sel.split("\n").map((l) => (l.startsWith("    ") ? l : ("    " + l))).join("\n");
    let block = "";
    if (kind === "try") {
      block = "try {\n" + indented + "\n} catch ($err) {\n    say(\"Error: \" . $err);\n}";
    } else if (kind === "if") {
      block = "if ($cond) {\n" + indented + "\n}";
    } else {
      block = "for (my int $i = 0; $i < $n; $i = $i + 1) {\n" + indented + "\n}";
    }
    ta.value = ta.value.slice(0, s) + block + ta.value.slice(e);
    ta.setSelectionRange(s, s + block.length);
    handleCodeChanged("programmatic");
  }

  async function extractSelectionToFunc() {
    const tab = activeTab();
    if (!tab || tab.isForm || !tab.path.endsWith(".strada")) return;
    const ta = $("code-input");
    const s = ta.selectionStart || 0;
    const e = ta.selectionEnd || 0;
    if (s === e) { setStatus("Select statements in editor first to Extract Function."); return; }
    const sel = ta.value.slice(s, e);
    const fnName = await showInputDialog("Extract Function", "extracted_helper", "New Strada function name:");
    if (!fnName || !fnName.trim()) return;
    const clean = fnName.trim().replace(/[^A-Za-z0-9_]/g, "_") || "extracted_helper";

    // Infer free scalar parameters from declarations earlier in the file
    const declMap = {};
    const declRe = /\b(?:my|our)\s+(int|num|str|array|hash|scalar)\s+(\$[A-Za-z_][A-Za-z0-9_]*)/g;
    let m;
    while ((m = declRe.exec(ta.value.slice(0, s))) !== null) declMap[m[2]] = m[1];
    const localInSel = new Set();
    let lm;
    const locRe = /\bmy\s+[A-Za-z0-9_<>]+\s+(\$[A-Za-z_][A-Za-z0-9_]*)/g;
    while ((lm = locRe.exec(sel)) !== null) localInSel.add(lm[1]);
    const refVars = [];
    const seenV = new Set();
    let vm;
    const vRe = /(\$[A-Za-z_][A-Za-z0-9_]*)/g;
    while ((vm = vRe.exec(sel)) !== null) {
      const vn = vm[1];
      if (!localInSel.has(vn) && declMap[vn] && !seenV.has(vn)) {
        seenV.add(vn);
        refVars.push({ name: vn, type: declMap[vn] });
      }
    }
    const sigParams = refVars.map((rv) => rv.type + " " + rv.name).join(", ");
    const callArgs = refVars.map((rv) => rv.name).join(", ");
    const bodyInd = sel.split("\n").map((l) => "    " + l.trim()).join("\n");
    const newFn = "func " + clean + "(" + sigParams + ") void {\n" + bodyInd + "\n}\n\n";
    const replaced = ta.value.slice(0, s) + clean + "(" + callArgs + ");" + ta.value.slice(e);
    const beforeCall = replaced.slice(0, s);
    const fnPos = beforeCall.lastIndexOf("func ");
    const insAt = fnPos >= 0 ? fnPos : 0;
    ta.value = replaced.slice(0, insAt) + newFn + replaced.slice(insAt);
    handleCodeChanged("programmatic");
    setStatus("Extracted " + clean + "(" + sigParams + ").");
  }

  function openRefactorMenu(anchorEl) {
    const rect = anchorEl ? anchorEl.getBoundingClientRect() : { left: 320, bottom: 110 };
    showContextMenu(rect.left, rect.bottom + 4, [
      { label: "Extract Selection to Function...", key: "Shift+Cmd+R", run: extractSelectionToFunc },
      { label: "Organize & Sort use Imports", run: organizeUseImports },
      { label: "Generate OOP Constructor & Accessors", run: generateConstructorAccessors },
      { label: "Generate TAP Unit Test Suite", run: generateUnitTestsForActive },
      { label: "Convert Legacy $ctx->{...} to OOP", run: convertLegacyCtxInActive },
      { sep: true },
      { label: "Surround with try / catch", run: () => surroundWith("try") },
      { label: "Surround with if block", run: () => surroundWith("if") },
      { label: "Surround with for loop", run: () => surroundWith("for") },
      { sep: true },
      { label: "Sort Selected Lines", run: sortSelectedLines },
      { label: "Trim Trailing Whitespace", run: trimTrailingWhitespace },
      { label: "Join Selected Lines", run: joinSelectedLines },
      { label: "UPPERCASE Selection", run: () => transformSelectionCase("upper") },
      { label: "lowercase Selection", run: () => transformSelectionCase("lower") },
      { label: "Title Case Selection", run: () => transformSelectionCase("title") },
      { sep: true },
      { label: "Code Snippets Manager...", run: openSnippetsModal },
      { label: "Rename Symbol Across Workspace", key: "F2", run: renameSymbol }
    ]);
  }

  function openNewItemModal() {
    const m = $("ni-modal");
    if (!m) return;
    const eng = (state.projectMeta && state.projectMeta.engine && state.projectMeta.engine !== "cli")
      ? state.projectMeta.engine
      : ((state.settings && state.settings.default_engine) || "libui");
    if ($("ni-engine")) $("ni-engine").value = eng;
    if ($("ni-eng-row")) $("ni-eng-row").classList.toggle("hidden", $("ni-kind").value !== "form");
    m.classList.remove("hidden");
    setTimeout(() => { $("ni-name").focus(); $("ni-name").select(); }, 20);
  }

  async function showQuickFixes() {
    const tab = activeTab();
    if (!tab || tab.isForm || tab.isImage || !global.StradaLang.suggestQuickFixes) return;
    const ta = $("code-input");
    const { line } = getCursorLineCol();
    const diag = (tab.diagList || []).find((d) => d.line === line);
    const fixes = global.StradaLang.suggestQuickFixes(ta.value, line, diag ? diag.message : "");
    if (window.code_missing_imports && tab.path.endsWith(".strada")) {
      const mr = await window.code_missing_imports(state.info.workspace, ta.value);
      if (mr && mr.ok && Array.isArray(mr.missing)) {
        mr.missing.forEach((mi) => {
          fixes.unshift({
            title: "Auto-Import '" + mi.use_stmt + "' (" + mi.source + ")",
            apply: (src) => {
              const lines = String(src || "").split("\n");
              let ins = 0;
              for (let i = 0; i < lines.length && i < 20; i++) {
                if (/^\s*(?:package|version|use)\b/.test(lines[i])) ins = i + 1;
              }
              lines.splice(ins, 0, mi.use_stmt);
              return lines.join("\n");
            }
          });
        });
      }
    }
    if (/\$ctx->\{"(?:get_text|set_text|alert|get_checked|set_checked|get_value|set_value)"\}->\(/.test(ta.value)) {
      fixes.push({
        title: "Convert legacy $ctx->{...}->() calls to FormContext OOP accessors",
        apply: null,
        runDirect: convertLegacyCtxInActive
      });
    }
    if (fixes.length === 0) {
      setStatus("No quick fixes available at line " + line);
      return;
    }
    const rect = $("quickfix-btn") ? $("quickfix-btn").getBoundingClientRect() : { left: 260, bottom: 120 };
    showContextMenu(rect.left, rect.bottom + 4, fixes.map((fx) => ({
      label: "💡 " + fx.title,
      run: () => {
        if (fx.runDirect) { fx.runDirect(); return; }
        ta.value = fx.apply(ta.value);
        handleCodeChanged("programmatic");
        runCheckNow();
      }
    })));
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
      onGoToDef: () => goToDefinition(),
      onFindRefs: () => findAllReferences(),
      onRenameSym: () => renameSymbol(),
      onFormat: () => formatDocument(),
      onQuickOpen: () => openQuickOpen(),
      onGoToLine: () => promptGoToLine(),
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
      hideHoverPopup();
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
      if (state.snippetSession && !ev.metaKey && !ev.ctrlKey && !ev.altKey) {
        if (ev.key === "Tab") {
          if (advanceSnippetTabStop(ev.shiftKey ? -1 : 1)) {
            ev.preventDefault();
            return;
          }
        } else if (ev.key === "Escape") {
          state.snippetSession = null;
        }
      }
      if (state.multiOcc && !ev.metaKey && !ev.ctrlKey && !ev.altKey) {
        if (ev.key === "Escape") {
          ev.preventDefault();
          exitMultiOccurrence();
          return;
        }
        if (ev.key === "Backspace") {
          ev.preventDefault();
          applyMultiOccEdit("backspace", "");
          return;
        }
        if (ev.key === "Enter") {
          ev.preventDefault();
          applyMultiOccEdit("insert", "\n");
          return;
        }
        if (ev.key.length === 1) {
          ev.preventDefault();
          applyMultiOccEdit("insert", ev.key);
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
          maybeOpenAutocomplete(false);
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
      exitMultiOccurrence(true);
      closeAutocomplete();
      hideHoverPopup();
      renderEditor();
      updateCursorTelemetry();
      updateSignatureHelp();
    });
    ta.addEventListener("mousemove", (ev) => {
      const tab = activeTab();
      if (!tab || tab.isForm || !tab.path.endsWith(".strada") || state.settingsOpen) return;
      clearTimeout(state.hoverTimer);
      const cx = ev.clientX;
      const cy = ev.clientY;
      state.hoverTimer = setTimeout(() => {
        const scroller = $("editor-scroll");
        if (!scroller) return;
        const rect = scroller.getBoundingClientRect();
        const lh = editorLineHeight();
        const charW = ((state.settings && state.settings.font_size) || 13) * 0.6;
        const relY = cy - rect.top - 10 + scroller.scrollTop;
        const relX = cx - rect.left - 12 + scroller.scrollLeft;
        const ln = Math.max(1, Math.floor(relY / Math.max(1, lh)) + 1);
        const col0 = Math.max(0, Math.floor(relX / Math.max(1, charW)));
        const lines = ta.value.split("\n");
        if (ln > lines.length) { hideHoverPopup(); return; }
        let pos = 0;
        for (let i = 0; i < ln - 1; i++) pos += lines[i].length + 1;
        pos += Math.min(lines[ln - 1].length, col0);
        showHoverPopupAt(cx, cy, pos, ln);
      }, 320);
    });
    ta.addEventListener("mouseleave", () => {
      clearTimeout(state.hoverTimer);
      setTimeout(() => {
        const hp = $("hover-popup");
        if (hp && !hp.matches(":hover")) hideHoverPopup();
      }, 150);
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
    if ($("hover-popup")) {
      $("hover-popup").addEventListener("mouseleave", () => hideHoverPopup());
    }
    $("editor-scroll").addEventListener("scroll", () => {
      hideHoverPopup();
      $("code-gutter").scrollTop = $("editor-scroll").scrollTop;
    });
    $("code-gutter").addEventListener("click", (ev) => {
      const tab = activeTab();
      if (!tab || tab.isForm) return;
      const foldEl = ev.target.closest(".g-fold");
      if (foldEl) {
        ev.stopPropagation();
        const fl = parseInt(foldEl.dataset.fold, 10);
        if (fl > 0) toggleFoldAtLine(tab, fl);
        return;
      }
      const row = ev.target.closest(".gutter-line");
      if (!row) return;
      const ln = parseInt(row.dataset.ln, 10);
      if (ln > 0) toggleBreakpoint(tab.path, ln);
    });
    $("code-gutter").addEventListener("contextmenu", (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      const row = ev.target.closest(".gutter-line");
      const tab = activeTab();
      if (!row || !tab || tab.isForm) return;
      const ln = parseInt(row.dataset.ln, 10);
      if (ln > 0) promptConditionalBreakpoint(tab.path, ln);
    });
    const mm = $("editor-minimap");
    if (mm) {
      mm.addEventListener("click", (ev) => {
        const tab = activeTab();
        if (!tab || tab.isForm) return;
        const rect = mm.getBoundingClientRect();
        const frac = Math.max(0, Math.min(1, (ev.clientY - rect.top) / Math.max(1, rect.height)));
        const lc = (tab.content || "").split("\n").length;
        jumpToLine(Math.max(1, Math.round(frac * lc)));
      });
    }
    const spTa = $("split-input");
    if (spTa) {
      spTa.addEventListener("input", () => {
        const spTab = state.splitIdx >= 0 ? state.tabs[state.splitIdx] : null;
        if (!spTab) return;
        spTab.content = spTa.value;
        spTab.dirty = spTab.content !== spTab.savedContent;
        if (state.splitIdx === state.activeIdx) {
          $("code-input").value = spTab.content;
          renderEditor();
        }
        renderTabs();
        renderSplitEditor();
      });
      $("split-scroll").addEventListener("scroll", () => {
        $("split-gutter").scrollTop = $("split-scroll").scrollTop;
      });
    }
  }

  // ------------------------------------------------------------------
  // Global UI Event Wiring & Bootstrap
  // ------------------------------------------------------------------
  function bindEvents() {
    initSplitters();

    // Topbar
    $("new-proj-btn").addEventListener("click", openNewProjectModal);
    $("new-form-btn").addEventListener("click", openNewForm);
    $("open-ws-btn").addEventListener("click", openFolderModal);
    $("build-config").addEventListener("change", (ev) => {
      state.buildConfig = ev.target.value || "debug";
      const pill = $("st-cfg");
      if (pill) pill.textContent = state.buildConfig[0].toUpperCase() + state.buildConfig.slice(1);
    });
    if ($("zen-btn")) $("zen-btn").addEventListener("click", () => toggleZenMode());
    if ($("launch-profile-sel")) $("launch-profile-sel").addEventListener("change", async (ev) => {
      if (!state.projectMeta) return;
      state.projectMeta.active_profile = ev.target.value;
      const prof = (state.projectMeta.launch_profiles || []).find((p) => p.name === ev.target.value);
      if (prof && prof.config && $("build-config")) {
        $("build-config").value = prof.config;
        state.buildConfig = prof.config;
        if ($("st-cfg")) $("st-cfg").textContent = prof.config[0].toUpperCase() + prof.config.slice(1);
      }
      if (window.project_meta_save && state.hasProject) {
        await window.project_meta_save(state.info.workspace, state.projectMeta);
      }
      setStatus("Launch profile: " + ev.target.value);
    });
    if ($("pm-add-prof-btn")) $("pm-add-prof-btn").addEventListener("click", async () => {
      const nm = await showInputDialog("New Launch Profile", "Staging", "Profile name:");
      if (!nm || !nm.trim()) return;
      const args = await showInputDialog("Launch Arguments", "", "CLI args for " + nm.trim() + ":");
      const env = await showInputDialog("Environment Variables", "", "KEY=VAL pairs for " + nm.trim() + ":");
      const cfg = await showInputDialog("Build Configuration", "debug", "debug, release, or profile:");
      if (!state.projectMeta) state.projectMeta = { launch_profiles: [] };
      if (!Array.isArray(state.projectMeta.launch_profiles)) state.projectMeta.launch_profiles = [];
      state.projectMeta.launch_profiles.push({
        name: nm.trim(),
        args: (args || "").trim(),
        env: (env || "").trim(),
        config: (cfg || "debug").trim().toLowerCase()
      });
      state.projectMeta.active_profile = nm.trim();
      renderLaunchProfilesInStudio();
      renderLaunchProfileSelect();
    });
    if ($("git-merge-btn")) $("git-merge-btn").addEventListener("click", gitMergeBranch);
    if ($("git-del-branch-btn")) $("git-del-branch-btn").addEventListener("click", gitDeleteBranch);
    if ($("git-new-tag-btn")) $("git-new-tag-btn").addEventListener("click", gitCreateTag);
    if ($("conf-ours-btn")) $("conf-ours-btn").addEventListener("click", () => resolveConflictInActive("ours"));
    if ($("conf-theirs-btn")) $("conf-theirs-btn").addEventListener("click", () => resolveConflictInActive("theirs"));
    if ($("conf-both-btn")) $("conf-both-btn").addEventListener("click", () => resolveConflictInActive("both"));
    if ($("conf-stage-btn")) $("conf-stage-btn").addEventListener("click", async () => {
      const tab = activeTab();
      if (!tab || !window.git_stage) return;
      await saveTab();
      await window.git_stage(state.info.workspace, normalizeRelPath(tab.path));
      refreshGit();
      setStatus("Staged resolved file: " + tab.name);
    });
    document.querySelectorAll(".img-zoom-btn").forEach((b) => {
      b.addEventListener("click", () => {
        const tab = activeTab();
        if (!tab || !tab.isImage) return;
        tab.zoom = b.dataset.zoom || "fit";
        renderStage();
      });
    });
    if ($("img-set-icon-btn")) $("img-set-icon-btn").addEventListener("click", async () => {
      const tab = activeTab();
      if (!tab || !tab.isImage || !tab.imageData || !window.project_save_icon) return;
      const r = await window.project_save_icon(state.info.workspace, tab.imageData.base64 || "", "assets/AppIcon.png");
      if (r && r.ok) {
        if (r.meta) state.projectMeta = r.meta;
        setStatus("Set " + tab.name + " as project AppIcon (.png + .icns)!");
      }
    });
    if ($("http-send-btn")) $("http-send-btn").addEventListener("click", sendHttpRequest);
    if ($("http-strada-btn")) $("http-strada-btn").addEventListener("click", copyHttpStradaCode);
    document.querySelectorAll(".http-tab-btn").forEach((b) => {
      b.addEventListener("click", () => {
        state.httpState.tab = b.dataset.htab || "pretty";
        document.querySelectorAll(".http-tab-btn").forEach((x) => x.classList.toggle("active", x === b));
        renderHttpResponse();
      });
    });
    $("format-btn").addEventListener("click", formatDocument);
    $("save-btn").addEventListener("click", () => saveTab());
    $("check-btn").addEventListener("click", () => runCheckNow());
    $("build-btn").addEventListener("click", () => runBuild(false));
    $("debug-btn").addEventListener("click", startDebugging);
    $("run-btn").addEventListener("click", () => runBuild(true));
    $("stop-btn").addEventListener("click", stopRunningApp);
    $("st-proc").addEventListener("click", stopRunningApp);
    $("st-git").addEventListener("click", () => toggleSidebarView("git"));
    if ($("nav-back-btn")) $("nav-back-btn").addEventListener("click", navigateBack);
    if ($("nav-fwd-btn")) $("nav-fwd-btn").addEventListener("click", navigateForward);
    if ($("bm-toggle-btn")) $("bm-toggle-btn").addEventListener("click", toggleBookmark);
    if ($("quickfix-btn")) $("quickfix-btn").addEventListener("click", showQuickFixes);
    if ($("split-editor-btn")) $("split-editor-btn").addEventListener("click", () => toggleSplitEditor());
    if ($("split-close-btn")) $("split-close-btn").addEventListener("click", () => toggleSplitEditor(-1));
    if ($("split-tab-sel")) $("split-tab-sel").addEventListener("change", (ev) => toggleSplitEditor(parseInt(ev.target.value, 10)));
    $("panel-output-pre").addEventListener("click", (ev) => {
      const lnk = ev.target.closest(".out-link");
      if (!lnk) return;
      const fp = lnk.dataset.file || "";
      const ln = parseInt(lnk.dataset.line, 10) || 1;
      const abs = fp.startsWith("/") ? fp : joinPath(state.info.workspace, fp);
      openFile(abs, ln);
    });
    $("st-cfg").addEventListener("click", () => {
      const order = ["debug", "release", "profile"];
      const next = order[(order.indexOf(selectedBuildConfig()) + 1) % order.length];
      $("build-config").value = next;
      state.buildConfig = next;
      $("st-cfg").textContent = next[0].toUpperCase() + next.slice(1);
    });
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
    if ($("pm-publish-btn")) $("pm-publish-btn").addEventListener("click", openPublishModal);
    if ($("sln-init-btn")) $("sln-init-btn").addEventListener("click", async () => {
      if (!window.sln_init) return;
      const nm = await showInputDialog("Create Strada Solution", state.info.workspace.replace(/^.*\//, "") || "Solution", "Solution name:");
      if (!nm) return;
      const res = await window.sln_init(state.info.workspace, nm);
      if (res && res.ok) {
        state.solution = Object.assign({}, res, { statusByRel: {} });
        renderSolutionPanel();
        await refreshTree();
        setStatus("Created Solution: " + res.name);
      }
    });
    if ($("sln-add-btn")) $("sln-add-btn").addEventListener("click", () => openFolderModal("pick-solution-project", state.info.workspace));
    if ($("sln-build-btn")) $("sln-build-btn").addEventListener("click", buildSolution);
    document.querySelectorAll(".outline-tab").forEach((b) => {
      b.addEventListener("click", () => switchOutlineSubTab(b.dataset.otab));
    });
    if ($("peek-close-btn")) $("peek-close-btn").addEventListener("click", closePeekDefinition);
    if ($("peek-open-btn")) $("peek-open-btn").addEventListener("click", async () => {
      const it = state.peekData && state.peekData.items && state.peekData.items[state.peekIdx];
      if (!it) return;
      closePeekDefinition();
      await openFile(it.path, it.line || 1);
    });
    if ($("db-refresh-btn")) $("db-refresh-btn").addEventListener("click", refreshDatabases);
    if ($("db-new-btn")) $("db-new-btn").addEventListener("click", createSampleDatabase);
    if ($("db-run-btn")) $("db-run-btn").addEventListener("click", runDbQuery);
    if ($("db-sql-in")) $("db-sql-in").addEventListener("keydown", (ev) => {
      if (ev.key === "Enter") { ev.preventDefault(); runDbQuery(); }
    });
    if ($("snip-close-btn")) $("snip-close-btn").addEventListener("click", () => $("snippets-modal").classList.add("hidden"));
    if ($("snippets-modal")) $("snippets-modal").addEventListener("click", (ev) => {
      if (ev.target === $("snippets-modal")) $("snippets-modal").classList.add("hidden");
    });
    if ($("snip-filter")) $("snip-filter").addEventListener("input", renderSnippetsModal);
    if ($("snip-insert-btn")) $("snip-insert-btn").addEventListener("click", () => {
      const tab = activeTab();
      const body = $("snip-body").value;
      if (!tab || tab.isForm || !body) { setStatus("Open a .strada file first to insert a snippet."); return; }
      $("snippets-modal").classList.add("hidden");
      const ta = $("code-input");
      const s = ta.selectionStart || 0;
      const e = ta.selectionEnd || s;
      expandSnippetAt(ta, ta.value.slice(0, s), body, ta.value.slice(e));
      ta.focus();
    });
    if ($("snip-save-btn")) $("snip-save-btn").addEventListener("click", async () => {
      const pfx = $("snip-prefix").value.trim();
      const name = $("snip-name").value.trim() || pfx;
      const desc = $("snip-desc").value.trim();
      const body = $("snip-body").value;
      if (!pfx || !body || !window.snippets_save) return;
      const next = (state.snippets || []).slice();
      const idx = next.findIndex((s) => s.prefix === pfx);
      const obj = { prefix: pfx, name, description: desc, body, builtin: 0 };
      if (idx >= 0) { next[idx] = obj; state.activeSnipIdx = idx; }
      else { next.push(obj); state.activeSnipIdx = next.length - 1; }
      const res = await window.snippets_save(next);
      if (res && res.ok) {
        state.snippets = res.snippets || next;
        renderSnippetsModal();
        setStatus("Saved snippet '" + pfx + "'");
      }
    });
    if ($("snip-del-btn")) $("snip-del-btn").addEventListener("click", async () => {
      const pfx = $("snip-prefix").value.trim();
      if (!pfx || !window.snippets_save) return;
      const next = (state.snippets || []).filter((s) => s.prefix !== pfx);
      const res = await window.snippets_save(next);
      if (res && res.ok) {
        state.snippets = res.snippets || next;
        state.activeSnipIdx = 0;
        renderSnippetsModal();
        setStatus("Deleted custom snippet '" + pfx + "'");
      }
    });
    if ($("pub-close-btn")) $("pub-close-btn").addEventListener("click", () => $("publish-modal").classList.add("hidden"));
    if ($("publish-modal")) $("publish-modal").addEventListener("click", (ev) => {
      if (ev.target === $("publish-modal")) $("publish-modal").classList.add("hidden");
    });
    if ($("pub-run-btn")) $("pub-run-btn").addEventListener("click", runPublishRelease);
    if ($("pub-reveal-btn")) $("pub-reveal-btn").addEventListener("click", () => {
      if (state.lastPublishArtifact && window.fs_reveal) window.fs_reveal(state.lastPublishArtifact);
    });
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
    $("new-file-btn").addEventListener("click", () => promptNewFile());
    if ($("new-item-btn")) $("new-item-btn").addEventListener("click", openNewItemModal);
    $("new-form-side-btn").addEventListener("click", () => promptNewForm());
    if ($("pm-pkg-refresh")) $("pm-pkg-refresh").addEventListener("click", loadPackageBrowser);
    if ($("pm-pkg-filter")) $("pm-pkg-filter").addEventListener("input", renderPackageBrowser);
    if ($("refactor-btn")) $("refactor-btn").addEventListener("click", () => openRefactorMenu($("refactor-btn")));
    if ($("editor-sym-crumb")) $("editor-sym-crumb").addEventListener("change", (ev) => {
      const ln = parseInt(ev.target.value, 10);
      if (ln > 0) jumpToLine(ln);
    });
    if ($("ni-kind")) $("ni-kind").addEventListener("change", (ev) => {
      if ($("ni-eng-row")) $("ni-eng-row").classList.toggle("hidden", ev.target.value !== "form");
    });
    if ($("ni-cancel")) $("ni-cancel").addEventListener("click", () => $("ni-modal").classList.add("hidden"));
    if ($("ni-create")) $("ni-create").addEventListener("click", async () => {
      const kind = $("ni-kind").value;
      const name = $("ni-name").value.trim();
      const eng = $("ni-engine") ? $("ni-engine").value : "libui";
      if (!name || !window.item_create) return;
      const res = await window.item_create(state.info.workspace, kind, name, eng);
      $("ni-modal").classList.add("hidden");
      if (!res || !res.ok) {
        await showAlertDialog("Add New Item Failed", (res && res.error) || "Could not create item.");
        return;
      }
      await refreshTree();
      if (res.open_path) await openFile(res.open_path);
      setStatus("Created " + kind + " item: " + (res.open_path || res.path));
    });
    $("new-dir-btn").addEventListener("click", () => promptNewFolder());
    $("collapse-tree-btn").addEventListener("click", collapseAllTree);
    $("refresh-tree-btn").addEventListener("click", refreshTree);
    $("proj-run-btn").addEventListener("click", () => runProject(true));
    $("proj-init-btn").addEventListener("click", initProjectHere);
    $("proj-settings-btn").addEventListener("click", openProjectSettings);
    $("proj-switch-btn").addEventListener("click", () => openFolderModal("open"));
    $("open-editors-hdr").addEventListener("click", () => {
      state.openEditorsCollapsed = !state.openEditorsCollapsed;
      renderOpenEditors();
    });
    $("explorer-filter").addEventListener("input", (ev) => {
      state.treeFilter = ev.target.value || "";
      renderTree();
    });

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

    // Search & Replace
    $("search-go-btn").addEventListener("click", runWorkspaceSearch);
    $("replace-ws-btn").addEventListener("click", runWorkspaceReplace);
    $("search-input").addEventListener("keydown", (ev) => {
      if (ev.key === "Enter") runWorkspaceSearch();
    });
    const bindSrchFlag = (id, key) => {
      const el = $(id);
      if (!el) return;
      el.addEventListener("click", () => {
        state.searchFlags[key] = !state.searchFlags[key];
        el.classList.toggle("active", state.searchFlags[key]);
        if ($("search-input").value.trim()) runWorkspaceSearch();
      });
    };
    bindSrchFlag("srch-case-btn", "caseSens");
    bindSrchFlag("srch-word-btn", "wholeWord");
    bindSrchFlag("srch-regex-btn", "regex");
    if ($("srch-glob-input")) $("srch-glob-input").addEventListener("keydown", (ev) => {
      if (ev.key === "Enter") runWorkspaceSearch();
    });

    // External reload banner
    if ($("reload-accept-btn")) $("reload-accept-btn").addEventListener("click", async () => {
      const tab = activeTab();
      if (!tab) return;
      const r = await window.fs_read(tab.path);
      if (r && r.ok) {
        tab.content = r.content || "";
        tab.savedContent = tab.content;
        tab.dirty = false;
        tab.foldStore = {};
        if (window.file_mtime) {
          const mt = await window.file_mtime(tab.path);
          if (mt && mt.ok) tab.mtime = Number(mt.mtime) || 0;
        }
        $("code-input").value = tab.content;
        renderTabs();
        renderEditor();
        runCheckNow();
      }
      $("reload-banner").classList.add("hidden");
    });
    if ($("reload-ignore-btn")) $("reload-ignore-btn").addEventListener("click", async () => {
      const tab = activeTab();
      if (tab && window.file_mtime) {
        const mt = await window.file_mtime(tab.path);
        if (mt && mt.ok) tab.mtime = Number(mt.mtime) || 0;
      }
      $("reload-banner").classList.add("hidden");
    });
    window.addEventListener("focus", checkActiveFileMtime);
    setInterval(() => {
      const tab = activeTab();
      if (tab && !tab.isForm && document.hasFocus && document.hasFocus()) checkActiveFileMtime();
    }, 5000);

    // Git Source Control
    $("git-refresh-btn").addEventListener("click", refreshGit);
    if ($("git-init-btn")) $("git-init-btn").addEventListener("click", async () => {
      const r = await window.git_init(state.info.workspace);
      setStatus(r && r.ok ? "Initialized Git repository" : ((r && r.output) || "git init failed"));
      refreshGit();
    });
    if ($("git-branch-sel")) $("git-branch-sel").addEventListener("change", async (ev) => {
      const b = ev.target.value;
      const r = await window.git_checkout(state.info.workspace, b, 0);
      if (!r || !r.ok) await showAlertDialog("Git Checkout Failed", (r && r.output) || "Unable to switch branch.");
      else { await refreshTree(); refreshGit(); }
    });
    if ($("git-new-branch-btn")) $("git-new-branch-btn").addEventListener("click", async () => {
      const nm = await showInputDialog("Create Branch", "feature/", "Enter new Git branch name:");
      if (!nm) return;
      const r = await window.git_checkout(state.info.workspace, nm.trim(), 1);
      if (!r || !r.ok) await showAlertDialog("Branch Creation Failed", (r && r.output) || "Unable to create branch.");
      refreshGit();
    });
    if ($("git-pull-btn")) $("git-pull-btn").addEventListener("click", async () => {
      setStatus("Running git pull...");
      const r = await window.git_pull(state.info.workspace);
      switchBottomTab("output");
      appendOutput("=== git pull ===\n" + ((r && r.output) || ""), true);
      await refreshTree();
      refreshGit();
    });
    if ($("git-push-btn")) $("git-push-btn").addEventListener("click", async () => {
      setStatus("Running git push...");
      const r = await window.git_push(state.info.workspace);
      switchBottomTab("output");
      appendOutput("=== git push ===\n" + ((r && r.output) || ""), true);
      refreshGit();
    });
    if ($("git-stash-btn")) $("git-stash-btn").addEventListener("click", async () => {
      const msg = await showInputDialog("Git Stash Changes", "", "Optional stash message:");
      if (msg === null) return;
      const r = await window.git_stash_push(state.info.workspace, msg);
      setStatus((r && r.ok) ? "Stashed working changes" : ((r && r.output) || "Stash failed"));
      await refreshTree();
      refreshGit();
    });
    if ($("git-stash-pop-btn")) $("git-stash-pop-btn").addEventListener("click", async () => {
      const r = await window.git_stash_pop(state.info.workspace, "");
      setStatus((r && r.ok) ? "Popped latest stash" : ((r && r.output) || "Pop failed"));
      await refreshTree();
      refreshGit();
    });
    if ($("git-file-hist-btn")) $("git-file-hist-btn").addEventListener("click", openGitFileHistoryActive);
    if ($("git-blame-btn")) $("git-blame-btn").addEventListener("click", openGitBlameActive);
    if ($("diff-sbs-btn")) $("diff-sbs-btn").addEventListener("click", () => {
      state.diffSbs = !state.diffSbs;
      renderStage();
    });
    $("git-stage-all-btn").addEventListener("click", async () => { await window.git_stage_all(state.info.workspace); refreshGit(); });
    $("git-commit-btn").addEventListener("click", async () => {
      const msg = $("git-msg").value.trim();
      if (!msg) return;
      const amend = $("git-amend-chk") && $("git-amend-chk").checked;
      const res = (amend && window.git_commit_amend)
        ? await window.git_commit_amend(state.info.workspace, msg)
        : await window.git_commit(state.info.workspace, msg);
      if (res && res.ok) {
        $("git-msg").value = "";
        if ($("git-amend-chk")) $("git-amend-chk").checked = false;
        setStatus(amend ? "Amended last commit" : "Committed changes");
      } else {
        await showAlertDialog("Git Commit Failed", (res && res.output) || "Stage changes and verify git user/message.");
      }
      refreshGit();
    });
    $("git-msg").addEventListener("keydown", (ev) => {
      if ((ev.metaKey || ev.ctrlKey) && ev.key === "Enter") { ev.preventDefault(); $("git-commit-btn").click(); }
    });
    $("diff-close-btn").addEventListener("click", () => { state.diffView = null; renderStage(); });
    $("diff-open-file-btn").addEventListener("click", () => {
      if (state.diffView && state.diffView.rel) {
        const p = joinPath(state.info.workspace, state.diffView.rel);
        state.diffView = null;
        openFile(p);
      }
    });

    // Debugger Sidebar Controls
    $("dbg-start-btn").addEventListener("click", startDebugging);
    $("dbg-over-btn").addEventListener("click", () => dbgStep("over"));
    $("dbg-into-btn").addEventListener("click", () => dbgStep("into"));
    $("dbg-out-btn").addEventListener("click", () => dbgStep("out"));
    if ($("dbg-rtc-btn")) $("dbg-rtc-btn").addEventListener("click", dbgRunToCursor);
    $("dbg-stop-btn").addEventListener("click", () => dbgStep("stop"));
    if ($("dbg-attach-btn")) $("dbg-attach-btn").addEventListener("click", dbgAttachPid);
    if ($("dbg-regs-btn")) $("dbg-regs-btn").addEventListener("click", () => dbgInspectCommand("regs"));
    if ($("dbg-disasm-btn")) $("dbg-disasm-btn").addEventListener("click", () => dbgInspectCommand("disasm"));
    $("dbg-watch-add").addEventListener("click", async () => {
      const e = $("dbg-watch-in").value.trim();
      if (!e) return;
      $("dbg-watch-in").value = "";
      state.watches.push({ expr: e, value: "" });
      await dbgEvalAllWatches();
      renderDebugSidebar();
    });
    $("dbg-watch-in").addEventListener("keydown", (ev) => {
      if (ev.key === "Enter") { ev.preventDefault(); $("dbg-watch-add").click(); }
    });
    $("dbg-console-in").addEventListener("keydown", async (ev) => {
      if (ev.key === "Enter") {
        const cmd = $("dbg-console-in").value.trim();
        if (!cmd) return;
        $("dbg-console-in").value = "";
        const res = await window.dbg_cmd(cmd);
        const out = $("dbg-console-out");
        out.textContent += "(lldb) " + cmd + "\n" + ((res && res.output) || "") + "\n";
        out.scrollTop = out.scrollHeight;
      }
    });

    // Test Explorer
    $("tests-run-all-btn").addEventListener("click", runAllTests);
    if ($("tests-run-failed-btn")) $("tests-run-failed-btn").addEventListener("click", runFailedTests);
    if ($("tests-new-btn")) $("tests-new-btn").addEventListener("click", createNewTestFile);
    $("tests-refresh-btn").addEventListener("click", discoverTests);
    if ($("test-filter")) $("test-filter").addEventListener("input", (ev) => {
      state.testFilter = ev.target.value || "";
      renderTestsSidebar();
    });

    // Symbol Search Modal (Cmd+T) & Toolchain Doctor Modal
    if ($("symopen-modal")) $("symopen-modal").addEventListener("click", (ev) => {
      if (ev.target === $("symopen-modal")) closeSymOpen();
    });
    if ($("symopen-input")) {
      $("symopen-input").addEventListener("input", () => { state.symOpenIdx = 0; filterSymOpen(); });
      $("symopen-input").addEventListener("keydown", (ev) => {
        if (ev.key === "Escape") { closeSymOpen(); return; }
        if (ev.key === "ArrowDown" && state.symOpenItems.length) {
          ev.preventDefault();
          state.symOpenIdx = (state.symOpenIdx + 1) % state.symOpenItems.length;
          filterSymOpen();
        } else if (ev.key === "ArrowUp" && state.symOpenItems.length) {
          ev.preventDefault();
          state.symOpenIdx = (state.symOpenIdx - 1 + state.symOpenItems.length) % state.symOpenItems.length;
          filterSymOpen();
        } else if (ev.key === "Enter" && state.symOpenItems[state.symOpenIdx]) {
          ev.preventDefault();
          const it = state.symOpenItems[state.symOpenIdx];
          closeSymOpen();
          openFile(it.file, it.line || 1);
        }
      });
    }
    if ($("doctor-close")) $("doctor-close").addEventListener("click", () => $("doctor-modal").classList.add("hidden"));
    if ($("doctor-refresh")) $("doctor-refresh").addEventListener("click", openDoctorModal);
    if ($("doctor-modal")) $("doctor-modal").addEventListener("click", (ev) => {
      if (ev.target === $("doctor-modal")) $("doctor-modal").classList.add("hidden");
    });

    // Quick Open Modal
    $("quickopen-modal").addEventListener("click", (ev) => {
      if (ev.target === $("quickopen-modal")) closeQuickOpen();
    });
    $("quickopen-input").addEventListener("input", () => { state.quickOpenIdx = 0; filterQuickOpen(); });
    $("quickopen-input").addEventListener("keydown", (ev) => {
      if (ev.key === "Escape") { closeQuickOpen(); return; }
      if (ev.key === "ArrowDown" && state.quickOpenItems.length) {
        ev.preventDefault();
        state.quickOpenIdx = (state.quickOpenIdx + 1) % state.quickOpenItems.length;
        filterQuickOpen();
      } else if (ev.key === "ArrowUp" && state.quickOpenItems.length) {
        ev.preventDefault();
        state.quickOpenIdx = (state.quickOpenIdx - 1 + state.quickOpenItems.length) % state.quickOpenItems.length;
        filterQuickOpen();
      } else if (ev.key === "Enter" && state.quickOpenItems[state.quickOpenIdx]) {
        ev.preventDefault();
        const item = state.quickOpenItems[state.quickOpenIdx];
        closeQuickOpen();
        openFile(item.path);
      }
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

    // Terminal & Immediate Window (REPL) & Shortcuts Modal
    if ($("term-ctrlc-btn")) $("term-ctrlc-btn").addEventListener("click", async () => {
      if (window.term_pty_interrupt) await window.term_pty_interrupt();
      setTimeout(() => pollPtyOnce(), 50);
    });
    if ($("term-restart-btn")) $("term-restart-btn").addEventListener("click", async () => {
      if (window.term_pty_stop) await window.term_pty_stop();
      state.ptyStarted = false;
      $("term-out").innerHTML = "";
      await ensurePtyStarted();
      setTimeout(() => pollPtyOnce(), 120);
    });
    $("term-input").addEventListener("keydown", (ev) => {
      if (ev.ctrlKey && !ev.metaKey && ev.key.toLowerCase() === "c" &&
          $("term-input").selectionStart === $("term-input").selectionEnd) {
        ev.preventDefault();
        if (window.term_pty_interrupt) window.term_pty_interrupt();
        setTimeout(() => pollPtyOnce(), 50);
        return;
      }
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
    if ($("imm-input")) {
      $("imm-input").addEventListener("keydown", (ev) => {
        if (ev.key === "Enter") {
          ev.preventDefault();
          execImmediate();
        } else if (ev.key === "ArrowUp" && state.immHistory.length > 0) {
          ev.preventDefault();
          state.immHistIdx = Math.min(state.immHistory.length - 1, state.immHistIdx + 1);
          $("imm-input").value = state.immHistory[state.immHistIdx];
        } else if (ev.key === "ArrowDown") {
          ev.preventDefault();
          state.immHistIdx = Math.max(-1, state.immHistIdx - 1);
          $("imm-input").value = state.immHistIdx >= 0 ? state.immHistory[state.immHistIdx] : "";
        }
      });
    }
    if ($("shortcuts-close")) $("shortcuts-close").addEventListener("click", () => $("shortcuts-modal").classList.add("hidden"));
    if ($("shortcuts-filter")) $("shortcuts-filter").addEventListener("input", renderShortcutsModal);
    if ($("shortcuts-modal")) $("shortcuts-modal").addEventListener("click", (ev) => {
      if (ev.target === $("shortcuts-modal")) $("shortcuts-modal").classList.add("hidden");
    });

    // Find bar
    $("find-next").addEventListener("click", () => findNextInEditor(false));
    $("find-prev").addEventListener("click", () => findNextInEditor(true));
    $("rep-one").addEventListener("click", () => replaceInEditor(false));
    $("rep-all").addEventListener("click", () => replaceInEditor(true));
    $("find-close").addEventListener("click", () => { $("find-bar").classList.add("hidden"); renderEditor(); });
    $("find-input").addEventListener("input", () => { state.findCurIdx = -1; renderEditor(); });
    $("find-input").addEventListener("keydown", (ev) => {
      if (ev.key === "Enter") findNextInEditor(ev.shiftKey);
      if (ev.key === "Escape") { $("find-bar").classList.add("hidden"); renderEditor(); }
    });
    const bindFindFlag = (id, key) => {
      const el = $(id);
      if (!el) return;
      el.addEventListener("click", () => {
        state.findFlags[key] = !state.findFlags[key];
        el.classList.toggle("active", state.findFlags[key]);
        state.findCurIdx = -1;
        renderEditor();
      });
    };
    bindFindFlag("find-case", "caseSens");
    bindFindFlag("find-word", "wholeWord");
    bindFindFlag("find-regex", "regex");

    // New Project Modal
    $("np-cancel").addEventListener("click", () => $("np-modal").classList.add("hidden"));
    $("np-browse").addEventListener("click", () => openFolderModal("pick-parent", $("np-parent").value.trim()));
    $("np-create").addEventListener("click", async () => {
      const parent = $("np-parent").value.trim();
      const name = $("np-name").value.trim();
      const tpl = $("np-tpl").value;
      if (!parent || !name) return;
      const res = await window.project_create(parent, name, tpl);
      $("np-modal").classList.add("hidden");
      if (!res || !res.ok) {
        await showAlertDialog("Create Project Failed", (res && res.error) ? res.error : "Unknown error creating project.");
        return;
      }
      await loadWorkspace(res.path, { autoOpen: false });
      if (res.form_file) await openFile(res.form_file);
      else if (res.main_file) await openFile(res.main_file);
      if (tpl !== "cli") $("engine-select").value = tpl;
      setStatus("Created " + tpl + " project: " + res.name);
    });

    // Interactive Project & Directory Browser Modal
    $("of-cancel").addEventListener("click", () => $("of-modal").classList.add("hidden"));
    $("of-home-btn").addEventListener("click", () => browseDirectoryModal(browserState.homeDir || ""));
    $("of-projdir-btn").addEventListener("click", () => {
      const pdir = (state.settings && state.settings.default_projects_dir) || browserState.homeDir || "";
      browseDirectoryModal(pdir);
    });
    $("of-up-btn").addEventListener("click", () => browseDirectoryModal(browserState.parentDir || "/"));
    $("of-go-btn").addEventListener("click", () => browseDirectoryModal($("of-path").value.trim()));
    $("of-path").addEventListener("keydown", (ev) => {
      if (ev.key === "Enter") { ev.preventDefault(); browseDirectoryModal($("of-path").value.trim()); }
      if (ev.key === "Escape") $("of-modal").classList.add("hidden");
    });
    $("of-open").addEventListener("click", async () => {
      const p = (browserState.selectedPath || $("of-path").value.trim() || browserState.currentDir).trim();
      $("of-modal").classList.add("hidden");
      if (!p) return;
      if (browserState.mode === "pick-parent") {
        $("np-parent").value = p;
      } else if (browserState.mode === "pick-solution-project") {
        if (window.sln_add_project) {
          const res = await window.sln_add_project(state.info.workspace, p);
          if (res && res.ok) {
            state.solution = Object.assign({}, res, { statusByRel: (state.solution && state.solution.statusByRel) || {} });
            renderSolutionPanel();
            setStatus("Added project to Solution: " + p);
          } else {
            await showAlertDialog("Add Project Failed", (res && res.error) || "Could not add project.");
          }
        }
      } else {
        await loadWorkspace(p);
      }
    });

    // In-App Input / Confirm Dialog Modal
    $("dlg-cancel").addEventListener("click", () => closeDialogModal(false));
    $("dlg-ok").addEventListener("click", () => closeDialogModal(true));
    $("dlg-input").addEventListener("keydown", (ev) => {
      if (ev.key === "Enter") { ev.preventDefault(); closeDialogModal(true); }
      if (ev.key === "Escape") { ev.preventDefault(); closeDialogModal(false); }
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
      if (ev.key === "Escape") { hideContextMenu(); hideTabMenu(); hideHoverPopup(); closePeekDefinition(); if (state.zenMode) toggleZenMode(false); }
      if (ev.key === "F5") {
        ev.preventDefault();
        if (ev.shiftKey) stopRunningApp();
        else if (state.dbg.active) dbgStep("continue");
        else runBuild(true);
      } else if (ev.altKey && ev.key === "F12") {
        ev.preventDefault();
        openPeekDefinition();
      } else if (ev.key === "F4") {
        ev.preventDefault();
        nextBookmark();
      } else if ((ev.metaKey || ev.ctrlKey) && !ev.shiftKey && ev.key.toLowerCase() === "d") {
        if (ev.target === $("code-input")) {
          ev.preventDefault();
          selectNextOccurrence();
        }
      } else if ((ev.metaKey || ev.ctrlKey) && ev.shiftKey && ev.key.toLowerCase() === "l") {
        if (ev.target === $("code-input")) {
          ev.preventDefault();
          selectAllOccurrences();
        }
      } else if ((ev.metaKey || ev.ctrlKey) && ev.shiftKey && ev.key.toLowerCase() === "b") {
        ev.preventDefault();
        buildSolution();
      } else if ((ev.metaKey || ev.ctrlKey) && ev.shiftKey && ev.key === "\\") {
        ev.preventDefault();
        jumpToMatchingBracket();
      } else if ((ev.metaKey || ev.ctrlKey) && ev.key === "F2") {
        ev.preventDefault();
        toggleBookmark();
      } else if (ev.ctrlKey && !ev.metaKey && ev.key === "-") {
        ev.preventDefault();
        if (ev.shiftKey) navigateForward(); else navigateBack();
      } else if ((ev.metaKey || ev.ctrlKey) && ev.key === "/") {
        ev.preventDefault();
        toggleLineComment();
      } else if ((ev.metaKey || ev.ctrlKey) && ev.shiftKey && ev.key.toLowerCase() === "a") {
        ev.preventDefault();
        openNewItemModal();
      } else if ((ev.metaKey || ev.ctrlKey) && ev.shiftKey && ev.key.toLowerCase() === "r") {
        ev.preventDefault();
        extractSelectionToFunc();
      } else if ((ev.metaKey || ev.ctrlKey) && ev.shiftKey && ev.key.toLowerCase() === "k") {
        ev.preventDefault();
        deleteCurrentLine();
      } else if ((ev.metaKey || ev.ctrlKey) && ev.key === "\\") {
        ev.preventDefault();
        toggleSplitEditor();
      } else if ((ev.metaKey || ev.ctrlKey) && ev.key === ".") {
        ev.preventDefault();
        showQuickFixes();
      } else if (ev.altKey && !ev.metaKey && !ev.ctrlKey && (ev.key === "ArrowUp" || ev.key === "ArrowDown")) {
        if (ev.target === $("code-input")) {
          ev.preventDefault();
          if (ev.shiftKey && ev.key === "ArrowDown") duplicateCurrentLine();
          else moveSelectedLines(ev.key === "ArrowUp" ? -1 : 1);
        }
      } else if (ev.key === "F10" && state.dbg.active) {
        ev.preventDefault();
        if (ev.ctrlKey) dbgRunToCursor();
        else dbgStep("over");
      } else if (ev.altKey && ev.shiftKey && ev.key.toLowerCase() === "h") {
        ev.preventDefault();
        showCallHierarchy();
      } else if (ev.key === "F11" && state.dbg.active) {
        ev.preventDefault();
        dbgStep(ev.shiftKey ? "out" : "into");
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
      } else if ((ev.metaKey || ev.ctrlKey) && !ev.shiftKey && ev.key.toLowerCase() === "p") {
        ev.preventDefault();
        openQuickOpen();
      } else if ((ev.metaKey || ev.ctrlKey) && !ev.shiftKey && ev.key.toLowerCase() === "t") {
        ev.preventDefault();
        openSymOpen();
      } else if ((ev.metaKey || ev.ctrlKey) && !ev.shiftKey && ev.key.toLowerCase() === "g") {
        ev.preventDefault();
        promptGoToLine();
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

    document.addEventListener("click", () => { hideContextMenu(); hideTabMenu(); });
    window.addEventListener("blur", () => { hideContextMenu(); hideTabMenu(); });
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
          { label: "Go to Definition", key: "F12", run: () => goToDefinition() },
          { label: "Peek Definition", key: "Opt+F12", run: () => openPeekDefinition() },
          { label: "Find All References", key: "Shift+F12", run: () => findAllReferences() },
          { label: "Select Next Occurrence", key: "Cmd+D", run: () => selectNextOccurrence() },
          { label: "Call Hierarchy", key: "Shift+Alt+H", run: () => showCallHierarchy() },
          { label: "Refactor Actions...", key: "Shift+Cmd+R", run: () => openRefactorMenu(ta) },
          { label: "Insert Code Snippet...", run: () => openSnippetsModal() },
          { label: "Rename Symbol", key: "F2", run: () => renameSymbol() },
          { label: "Format Document", key: "Shift+Alt+F", run: () => formatDocument() },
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
      loadSnippets();
      if (Array.isArray(init.recent_projects)) state.recentProjects = init.recent_projects;
      await loadWorkspace(init.workspace || ".");
    }
    setStatus("Strada Studio Ready");
  }

  global.__studioMenuAction = function (action) {
    switch (action) {
      case "file.new":         promptNewFile(); break;
      case "file.new_item":    openNewItemModal(); break;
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
      case "edit.select_next_occ": selectNextOccurrence(); break;
      case "edit.peek_def":    openPeekDefinition(); break;
      case "edit.snippets":    openSnippetsModal(); break;
      case "edit.find":
        $("find-bar").classList.remove("hidden");
        setTimeout(() => $("find-input").focus(), 20);
        break;
      case "view.palette":     openPalette(); break;
      case "view.explorer":    if (state.sidebarCollapsed || state.sidebarView !== "explorer") toggleSidebarView("explorer"); break;
      case "view.search":      if (state.sidebarCollapsed || state.sidebarView !== "search") toggleSidebarView("search"); break;
      case "view.outline":     if (state.sidebarCollapsed || state.sidebarView !== "outline") toggleSidebarView("outline"); break;
      case "view.terminal":    switchBottomTab("terminal"); break;
      case "view.timeline":    switchBottomTab("timeline"); refreshTimeline(); break;
      case "view.http":        switchBottomTab("http"); break;
      case "view.zen":         toggleZenMode(); break;
      case "view.docs":        switchBottomTab("docs"); break;
      case "view.theme":       setTheme(state.theme === "dark" ? "light" : "dark"); break;
      case "keymap.ide":       setKeymap("ide"); break;
      case "keymap.vim":       setKeymap("vim"); break;
      case "keymap.emacs":     setKeymap("emacs"); break;
      case "build.check":      runCheckNow(); break;
      case "build.compile":    runBuild(false); break;
      case "build.solution":   buildSolution(); break;
      case "build.run":        runBuild(true); break;
      case "build.publish":    openPublishModal(); break;
      case "build.ios":        runIosBuild(); break;
      default: break;
    }
  };

  window.addEventListener("DOMContentLoaded", boot);
})(window);
