// Visual Form Designer for Strada Studio — VB-style Form Canvas that opens real Full Editor Handlers across libui, gtk4, webview, mobile.
(function (global) {
  "use strict";

  const WIDGET_PALETTE = [
    { type: "label",       cat: "Display",    icon: "Aa", label: "Label",       defaults: { text: "Label Text", style: "default" } },
    { type: "image",       cat: "Display",    icon: "🖼", label: "Image",       defaults: { src: "", alt: "Preview Image", width: 160, height: 96 } },
    { type: "badge",       cat: "Display",    icon: "🏷", label: "Status Badge",defaults: { text: "Active", variant: "info" } },
    { type: "spinner",     cat: "Display",    icon: "◌",  label: "Spinner",     defaults: { text: "Loading...", active: 1 } },
    { type: "link",        cat: "Display",    icon: "🔗", label: "Hyperlink",   defaults: { text: "Visit Strada Docs", url: "https://strada-lang.github.io" } },
    { type: "browser",     cat: "Display",    icon: "🌐", label: "Web Browser", defaults: { label: "Web Browser", url: "https://strada-lang.github.io", html: "", height: 280, expand: 1 } },
    { type: "progress",    cat: "Display",    icon: "▬",  label: "Progress",    defaults: { value: 65 } },
    { type: "separator",   cat: "Display",    icon: "―",  label: "Separator",   defaults: {} },
    { type: "canvas",      cat: "Display",    icon: "◈",  label: "2D Canvas",   defaults: {} },
    { type: "button",      cat: "Inputs",     icon: "▣",  label: "Button",      defaults: { text: "Click Me", style: "primary", events: {} } },
    { type: "togglebutton",cat: "Inputs",     icon: "⏯", label: "Toggle Btn",  defaults: { text: "Pinned", checked: 0 } },
    { type: "entry",       cat: "Inputs",     icon: "⌨",  label: "Text Entry",  defaults: { label: "Field", placeholder: "Enter text...", value: "" } },
    { type: "password",    cat: "Inputs",     icon: "••", label: "Password",    defaults: { label: "Password", placeholder: "Secret...", value: "" } },
    { type: "search",      cat: "Inputs",     icon: "🔍", label: "Search Box",  defaults: { label: "Search", placeholder: "Search...", value: "" } },
    { type: "textarea",    cat: "Inputs",     icon: "¶",  label: "Multiline",   defaults: { label: "Notes", placeholder: "Write here...", value: "" } },
    { type: "checkbox",    cat: "Inputs",     icon: "☑",  label: "Checkbox",    defaults: { text: "Enable option", checked: 1 } },
    { type: "switch",      cat: "Inputs",     icon: "⊶",  label: "Switch",      defaults: { text: "Dark Mode", checked: 0 } },
    { type: "slider",      cat: "Inputs",     icon: "⊶",  label: "Slider",      defaults: { label: "Value", min: 0, max: 100, value: 45 } },
    { type: "spinbox",     cat: "Inputs",     icon: "±",  label: "Spinbox",     defaults: { label: "Count", min: 0, max: 100, value: 10 } },
    { type: "dropdown",    cat: "Inputs",     icon: "▾",  label: "Dropdown",    defaults: { label: "Choice", options: ["macOS", "Linux", "Windows"] } },
    { type: "combobox",    cat: "Inputs",     icon: "⌄",  label: "Combo Box",   defaults: { label: "Editable", options: ["Option A", "Option B", "Option C"], value: "" } },
    { type: "listbox",     cat: "Inputs",     icon: "☰",  label: "List Box",    defaults: { label: "Items", items: ["Item 1", "Item 2", "Item 3"] } },
    { type: "radio",       cat: "Inputs",     icon: "◉",  label: "Radio Group", defaults: { options: ["Option A", "Option B", "Option C"] } },
    { type: "calendar",    cat: "Inputs",     icon: "📅", label: "Calendar",    defaults: { label: "Date", value: "2026-01-01" } },
    { type: "timepicker",  cat: "Inputs",     icon: "⏰", label: "Time Picker", defaults: { label: "Time", value: "09:30" } },
    { type: "datetime",    cat: "Inputs",     icon: "🗓", label: "Date & Time", defaults: { label: "Schedule", value: "2026-01-01 09:30" } },
    { type: "colorpicker", cat: "Inputs",     icon: "🎨", label: "Color Picker",defaults: { label: "Accent Color", value: "#3b82f6" } },
    { type: "fontpicker",  cat: "Inputs",     icon: "𝐹",  label: "Font Picker", defaults: { label: "Font" } },
    { type: "filepicker",  cat: "Inputs",     icon: "📂", label: "File Picker", defaults: { label: "File Path", mode: "open", buttonText: "Browse...", value: "" } },
    { type: "group",       cat: "Containers", icon: "▢",  label: "Group Box",   defaults: { text: "Group Title", content: "Grouped content area" } },
    { type: "expander",    cat: "Containers", icon: "▸",  label: "Expander",    defaults: { text: "Advanced Options", content: "Collapsible details", expanded: 0 } },
    { type: "split",       cat: "Containers", icon: "⫼",  label: "Split View",  defaults: { leftTitle: "Sidebar", leftContent: "Navigation", rightTitle: "Details", rightContent: "Inspector / Content", position: 180 } },
    { type: "toolbar",     cat: "Containers", icon: "⊟",  label: "Toolbar",     defaults: { items: ["New", "Save", "Export"], events: {} } },
    { type: "statusbar",   cat: "Containers", icon: "▁",  label: "Status Bar",  defaults: { text: "Ready" } },
    { type: "spacer",      cat: "Containers", icon: "↕",  label: "Spacer",      defaults: { size: 24 } },
    { type: "tabs",        cat: "Containers", icon: "▤",  label: "Tabs",        defaults: { tabs: ["General", "Details", "Settings"], tabContents: ["General content", "Details overview", "Settings panel"], events: {} } },
    { type: "table",       cat: "Containers", icon: "⊞",  label: "Data Table",  defaults: { label: "Items", columns: ["Name", "Role", "Status"], rows: [["Alice", "Engineer", "Active"], ["Bob", "Designer", "Review"], ["Carol", "Lead", "Active"]], editable: 0, events: {} } },
    { type: "grid",        cat: "Containers", icon: "▦",  label: "Grid Panel",  defaults: { label: "Grid", columns: 3, items: ["Cell 1", "Cell 2", "Cell 3", "Cell 4", "Cell 5", "Cell 6"], events: {} } },
    { type: "treeview",    cat: "Containers", icon: "🌲", label: "Tree View",   defaults: { label: "Explorer", nodes: [{ id: "root", parent: "", label: "Workspace" }, { id: "src", parent: "root", label: "src" }, { id: "main", parent: "src", label: "main.strada" }], events: {} } },
    { type: "timer",       cat: "Components", icon: "⏱", label: "Timer",       defaults: { interval: 1000, enabled: 1, events: {} } }
  ];

  const EVENT_SPECS = [
    { key: "onClick",       label: "Click / Activate" },
    { key: "onTick",        label: "Timer Tick" },
    { key: "onHoverEnter",  label: "Hover Enter" },
    { key: "onHoverLeave",  label: "Hover Leave" },
    { key: "onChange",      label: "Value Changed" },
    { key: "onFocus",       label: "Focus Enter" },
    { key: "onBlur",        label: "Focus Leave" },
    { key: "onDoubleClick", label: "Double Click" },
    { key: "onRightClick",  label: "Right Click" }
  ];

  const FORM_EVENT_SPECS = [
    { key: "onLoad",       label: "Form Load (Runs on startup)" },
    { key: "onClosing",    label: "Form Closing (Call $ctx->cancel_close() to veto)" },
    { key: "onKeyDown",    label: "Key Pressed (Read $ctx->key())" },
    { key: "onRightClick", label: "Dialog Background Right-Click" }
  ];

  function defaultEventForType(type) {
    if (type === "timer") return "onTick";
    if (["entry", "password", "search", "textarea", "checkbox", "switch", "slider", "spinbox", "dropdown", "combobox", "listbox", "treeview", "filepicker", "fontpicker", "datetime", "togglebutton", "radio", "tabs", "calendar", "timepicker", "colorpicker"].includes(type)) {
      return "onChange";
    }
    return "onClick";
  }

  function sanitizeIdent(s, fb) {
    const clean = String(s || "").replace(/[^A-Za-z0-9_]/g, "_");
    return clean || fb || "item";
  }

  function defaultMenubar() {
    return [
      {
        title: "File",
        items: [
          { label: "New",  type: "item", action: "file.new",  shortcut: "Cmd+N", onClick: "on_menu_file_new" },
          { label: "Open", type: "item", action: "file.open", shortcut: "Cmd+O", onClick: 'say("Open triggered");' },
          { type: "separator" },
          { label: "Quit", type: "quit", action: "std:quit",  shortcut: "Cmd+Q", onClick: "" }
        ]
      },
      {
        title: "Edit",
        items: [
          { label: "Cut",   type: "item", action: "std:cut",   shortcut: "Cmd+X", onClick: "" },
          { label: "Copy",  type: "item", action: "std:copy",  shortcut: "Cmd+C", onClick: "" },
          { label: "Paste", type: "item", action: "std:paste", shortcut: "Cmd+V", onClick: "" }
        ]
      },
      {
        title: "Help",
        items: [
          { label: "About", type: "about", action: "std:about", shortcut: "", onClick: 'say("About this app");' }
        ]
      }
    ];
  }

  function createDefaultForm(engine) {
    return {
      name: "MainForm",
      title: "Strada App",
      engine: engine || "libui",
      layout: "vertical",
      width: 520,
      height: 440,
      padding: 16,
      menubar: defaultMenubar(),
      widgets: [
        { id: "lbl_title", type: "label", text: "Welcome to Strada Studio", style: "heading" },
        { id: "ent_name",  type: "entry", label: "Name", placeholder: "Enter your name...", value: "Strada" },
        { id: "chk_agree", type: "checkbox", text: "Enable native notifications", checked: 1 },
        { id: "btn_go",    type: "button", text: "Submit", style: "primary", onClick: "on_btn_go_onClick", events: { onClick: "on_btn_go_onClick" } }
      ]
    };
  }

  function collectWidgetEvents(w) {
    const out = {};
    if (w && w.events && typeof w.events === "object") {
      Object.keys(w.events).forEach((k) => {
        if (w.events[k] !== undefined && w.events[k] !== null && String(w.events[k]).trim() !== "") {
          out[k] = String(w.events[k]);
        }
      });
    }
    if (w && w.onClick && String(w.onClick).trim() !== "" && !out.onClick) {
      out.onClick = String(w.onClick);
    }
    return out;
  }

  class FormDesigner {
    constructor(hooks) {
      // hooks: { onDirty, onSave, onExportStrada, onRunPreview, onEditEvent, onViewCode, onStatus }
      this.hooks = hooks || {};
      this.form = createDefaultForm("libui");
      this.formPath = "";

      this.selectedIndex = 0;
      this.selectedIndices = new Set([0]);
      this.inspectorMode = "widget"; // "widget" | "menu" | "contextmenu"
      this.selectedMenuIndex = 0;
      this.selectedMenuItemIndex = 0;
      this.selectedContextMenuItemIndex = 0;
      this._ctxTarget = "form";
      this.openMenuDropdown = -1;
      this.showUiPreview = false;
      this.generatedCode = "";
      this.dragIndex = -1;
      this._tbFilter = "";
      this._previewTabIdx = {};
      this.viewportMode = "desktop";
      this.sideTab = "toolbox";
      this.tabOrderMode = false;
      this._tabOrderNext = 0;
      this._propFilter = "";
      this.clipboardWidget = null;
      this._restoringHistory = false;
      this.history = global.UndoHistory ? new global.UndoHistory(this.toJSON(), 0, 0) : null;

      this._renderPalette();
      this._bindEvents();
    }

    _bindEvents() {
      document.getElementById("des-engine").addEventListener("change", (e) => {
        this.form.engine = e.target.value;
        this._changed();
      });

      const menuBtn = document.getElementById("des-menus-btn");
      if (menuBtn) {
        menuBtn.addEventListener("click", () => {
          this.inspectorMode = this.inspectorMode === "menu" ? "widget" : "menu";
          this.render();
        });
      }
      const ctxBtn = document.getElementById("des-ctxmenu-btn");
      if (ctxBtn) {
        ctxBtn.addEventListener("click", () => {
          if (this.inspectorMode !== "contextmenu") {
            this._ctxTarget = "form";
            this.inspectorMode = "contextmenu";
          } else {
            this.inspectorMode = "widget";
          }
          this.render();
        });
      }
      document.addEventListener("click", () => this._hidePreviewContextMenu());
      document.addEventListener("keydown", (ev) => {
        if (ev.key === "Escape") this._hidePreviewContextMenu();
      });

      document.getElementById("des-view-code").addEventListener("click", () => this.viewCode());
      document.getElementById("des-toggle-ui").addEventListener("click", () => this.setUiPreview(!this.showUiPreview));
      document.getElementById("des-close-ui-btn").addEventListener("click", () => this.setUiPreview(false));

      const undoBtn = document.getElementById("des-undo-btn");
      if (undoBtn) undoBtn.addEventListener("click", () => this.undo());
      const redoBtn = document.getElementById("des-redo-btn");
      if (redoBtn) redoBtn.addEventListener("click", () => this.redo());
      const tabOrderBtn = document.getElementById("des-taborder-btn");
      if (tabOrderBtn) {
        tabOrderBtn.addEventListener("click", () => {
          this.tabOrderMode = !this.tabOrderMode;
          this._tabOrderNext = 0;
          this.render();
          if (this.hooks.onStatus) {
            this.hooks.onStatus(this.tabOrderMode
              ? "Tab Order mode ON: click widgets sequentially (1, 2, 3...) to set focus/layout order."
              : "Tab Order mode OFF.");
          }
        });
      }
      const propFilter = document.getElementById("des-prop-filter");
      if (propFilter) {
        propFilter.addEventListener("input", (e) => {
          this._propFilter = (e.target.value || "").trim().toLowerCase();
          this._applyPropFilter();
        });
      }
      document.querySelectorAll("#des-layout-seg button").forEach((b) => {
        b.addEventListener("click", () => {
          this.form.layout = b.dataset.layout || "vertical";
          this._changed();
        });
      });
      document.querySelectorAll("#des-vp-seg button").forEach((b) => {
        b.addEventListener("click", () => {
          this.viewportMode = b.dataset.vp || "desktop";
          this.render();
        });
      });

      document.getElementById("des-export-btn").addEventListener("click", () => {
        if (this.hooks.onExportStrada) this.hooks.onExportStrada(this.form, this.generatedCode);
      });
      document.getElementById("des-run-btn").addEventListener("click", () => {
        if (this.hooks.onRunPreview) this.hooks.onRunPreview(this.form, this.generatedCode);
      });
      document.getElementById("des-copy-btn").addEventListener("click", () => {
        if (navigator.clipboard && this.generatedCode) {
          navigator.clipboard.writeText(this.generatedCode);
          if (this.hooks.onStatus) this.hooks.onStatus("Copied generated UI Strada code to clipboard.");
        }
      });

      const tbSearch = document.getElementById("des-tb-search");
      if (tbSearch) {
        tbSearch.addEventListener("input", (e) => {
          this._tbFilter = (e.target.value || "").trim().toLowerCase();
          this._renderPalette();
        });
      }

      const tabTb = document.getElementById("des-tab-toolbox");
      const tabOut = document.getElementById("des-tab-outline");
      if (tabTb) tabTb.addEventListener("click", () => { this.sideTab = "toolbox"; this.render(); });
      if (tabOut) tabOut.addEventListener("click", () => { this.sideTab = "outline"; this.render(); });

      const tplSel = document.getElementById("des-tpl-sel");
      if (tplSel) {
        tplSel.addEventListener("change", (e) => {
          const k = e.target.value;
          e.target.value = "";
          if (k) this.applyTemplate(k);
        });
      }
      const bGrp = document.getElementById("des-batch-group");
      const bUng = document.getElementById("des-batch-ungroup");
      const bExp = document.getElementById("des-batch-expand");
      const bDel = document.getElementById("des-batch-del");
      if (bGrp) bGrp.addEventListener("click", () => this.batchAction("group"));
      if (bUng) bUng.addEventListener("click", () => this.batchAction("ungroup"));
      if (bExp) bExp.addEventListener("click", () => this.batchAction("expand"));
      if (bDel) bDel.addEventListener("click", () => this.batchAction("delete"));
      const valBadge = document.getElementById("des-val-badge");
      if (valBadge) {
        valBadge.addEventListener("click", () => {
          const issues = this.validateForm();
          if (issues.length === 0) {
            if (this.hooks.onStatus) this.hooks.onStatus("Form validation: 0 issues.");
          } else {
            const first = issues[0];
            if (first.index >= 0) {
              this.selectedIndex = first.index;
              this.selectedIndices = new Set([first.index]);
              this.inspectorMode = "widget";
              this.render();
            }
            if (this.hooks.onStatus) this.hooks.onStatus("Form validation (" + issues.length + "): " + issues.map((x) => x.message).join(" · "));
          }
        });
      }

      const vp = document.getElementById("des-canvas-viewport");
      if (vp) {
        vp.tabIndex = 0;
        vp.addEventListener("keydown", (ev) => {
          const tag = ev.target && ev.target.tagName ? ev.target.tagName.toLowerCase() : "";
          if (tag === "input" || tag === "textarea" || tag === "select") return;
          if ((ev.metaKey || ev.ctrlKey) && ev.key.toLowerCase() === "v" && this.clipboardWidget) {
            ev.preventDefault();
            this.pasteWidget();
            return;
          }
          if (this.inspectorMode !== "widget" || this.selectedIndex < 0) return;
          const w = this.form.widgets[this.selectedIndex];
          if (!w) return;
          if (ev.key === "Delete" || ev.key === "Backspace") {
            ev.preventDefault();
            this.deleteWidget(this.selectedIndex);
          } else if ((ev.metaKey || ev.ctrlKey) && ev.key.toLowerCase() === "c") {
            ev.preventDefault();
            this.copySelectedWidget();
          } else if ((ev.metaKey || ev.ctrlKey) && ev.key.toLowerCase() === "d") {
            ev.preventDefault();
            this.duplicateWidget(this.selectedIndex);
          } else if (ev.altKey && ev.key === "ArrowUp") {
            ev.preventDefault();
            this.moveWidget(this.selectedIndex, -1);
          } else if (ev.altKey && ev.key === "ArrowDown") {
            ev.preventDefault();
            this.moveWidget(this.selectedIndex, 1);
          } else if (ev.key === "Enter") {
            ev.preventDefault();
            this.openHandlerForWidget(w, defaultEventForType(w.type));
          }
        });
      }
    }

    setUiPreview(show) {
      this.showUiPreview = !!show;
      const body = document.getElementById("des-body");
      const btn = document.getElementById("des-toggle-ui");
      if (body) body.classList.toggle("code-hidden", !this.showUiPreview);
      if (btn) btn.classList.toggle("active", this.showUiPreview);
    }

    viewCode() {
      if (this.hooks.onViewCode) {
        this.hooks.onViewCode(this.form, this.formPath);
      }
    }

    async openHandlerForWidget(w, evName) {
      if (!w) return;
      if (!w.events || typeof w.events !== "object") w.events = {};
      const ev = evName || defaultEventForType(w.type);
      const curVal = String(w.events[ev] || "").trim();
      const fnName = /^[A-Za-z_][A-Za-z0-9_]*$/.test(curVal)
        ? curVal
        : ("on_" + sanitizeIdent(w.id, "widget") + "_" + sanitizeIdent(ev, "onClick"));
      w.events[ev] = fnName;
      if (ev === "onClick") w.onClick = fnName;

      this.render();
      this.refreshCodegen();
      if (this.hooks.onDirty) this.hooks.onDirty();

      if (this.hooks.onEditEvent) {
        await this.hooks.onEditEvent(this.form, this.formPath, {
          kind: "widget",
          wid: w.id,
          ev,
          fnName
        });
      }
    }

    async openHandlerForMenuItem(menuObj, itemObj, miIdx, iiIdx) {
      if (!itemObj) return;
      const curVal = String(itemObj.onClick || "").trim();
      const base = itemObj.action || ((menuObj.title || "menu") + "_" + (itemObj.label || iiIdx));
      const fnName = /^[A-Za-z_][A-Za-z0-9_]*$/.test(curVal)
        ? curVal
        : ("on_menu_" + sanitizeIdent(base, "item"));
      itemObj.onClick = fnName;

      this.render();
      this.refreshCodegen();
      if (this.hooks.onDirty) this.hooks.onDirty();

      if (this.hooks.onEditEvent) {
        await this.hooks.onEditEvent(this.form, this.formPath, {
          kind: "menu",
          wid: "menu_" + (itemObj.label || "item"),
          ev: "onClick",
          fnName
        });
      }
    }

    async openHandlerForFormEvent(evName) {
      if (!this.form.events || typeof this.form.events !== "object") this.form.events = {};
      const ev = evName || "onRightClick";
      const curVal = String(this.form.events[ev] || "").trim();
      const fnName = /^[A-Za-z_][A-Za-z0-9_]*$/.test(curVal)
        ? curVal
        : ("on_form_" + sanitizeIdent(ev, "onRightClick"));
      this.form.events[ev] = fnName;

      this.render();
      this.refreshCodegen();
      if (this.hooks.onDirty) this.hooks.onDirty();

      if (this.hooks.onEditEvent) {
        await this.hooks.onEditEvent(this.form, this.formPath, {
          kind: "form",
          wid: "form",
          ev,
          fnName
        });
      }
    }

    async openHandlerForContextMenuItem(itemObj, idx, ownerWidgetId) {
      if (!itemObj) return;
      const curVal = String(itemObj.onClick || "").trim();
      const base = itemObj.action || itemObj.label || ("item_" + idx);
      const prefix = ownerWidgetId ? ("on_wctx_" + sanitizeIdent(ownerWidgetId, "w") + "_") : "on_ctx_";
      const fnName = /^[A-Za-z_][A-Za-z0-9_]*$/.test(curVal)
        ? curVal
        : (prefix + sanitizeIdent(base, "item"));
      itemObj.onClick = fnName;

      this.render();
      this.refreshCodegen();
      if (this.hooks.onDirty) this.hooks.onDirty();

      if (this.hooks.onEditEvent) {
        await this.hooks.onEditEvent(this.form, this.formPath, {
          kind: "contextmenu",
          wid: ownerWidgetId ? (ownerWidgetId + "_ctx_" + (itemObj.label || "item")) : ("context_" + (itemObj.label || "item")),
          ev: "onClick",
          fnName
        });
      }
    }

    _hidePreviewContextMenu() {
      const m = document.getElementById("des-preview-ctx");
      if (m) {
        m.classList.add("hidden");
        m.innerHTML = "";
      }
    }

    _showPreviewContextMenu(items, x, y, title, ownerWidgetId) {
      const m = document.getElementById("des-preview-ctx");
      if (!m || !Array.isArray(items) || items.length === 0) return;
      m.innerHTML = "";
      const hdr = document.createElement("div");
      hdr.className = "des-preview-ctx-hdr";
      hdr.textContent = title ? (title + " Context Menu") : "Context Menu";
      m.appendChild(hdr);

      const renderItems = (host, list) => {
        list.forEach((it, idx) => {
          const isObj = it && typeof it === "object";
          const tp = isObj ? String(it.type || "item") : (it === "-" || it === "---" ? "separator" : "item");
          if (tp === "separator" || tp === "-") {
            const sep = document.createElement("div");
            sep.className = "des-preview-ctx-sep";
            host.appendChild(sep);
            return;
          }
          const row = document.createElement("div");
          row.className = "des-preview-ctx-row";
          const lbl = isObj ? String(it.label || "Item") : String(it);
          const sub = (isObj && Array.isArray(it.submenu)) ? it.submenu : [];
          const isSub = tp === "submenu" || sub.length > 0;
          const btn = document.createElement("button");
          btn.type = "button";
          btn.className = "des-preview-ctx-item";
          if (isObj && (it.enabled === 0 || it.enabled === false)) btn.disabled = true;
          const left = document.createElement("span");
          left.textContent = (isObj && (it.checked === 1 || it.checked === true) ? "✓ " : "") + lbl;
          btn.appendChild(left);
          if (isSub) {
            const ar = document.createElement("span");
            ar.className = "des-preview-ctx-sc";
            ar.textContent = "▸";
            btn.appendChild(ar);
          } else if (isObj && it.shortcut) {
            const sc = document.createElement("span");
            sc.className = "des-preview-ctx-sc";
            sc.textContent = String(it.shortcut);
            btn.appendChild(sc);
          }
          if (!isSub) {
            btn.addEventListener("click", (ev) => {
              ev.stopPropagation();
              this._hidePreviewContextMenu();
              if (this.hooks.onStatus) {
                this.hooks.onStatus("Context menu preview: " + lbl + (it.onClick ? (" → " + it.onClick) : ""));
              }
              if (isObj) {
                this.openHandlerForContextMenuItem(it, idx, ownerWidgetId);
              }
            });
          }
          row.appendChild(btn);
          if (isSub && sub.length > 0) {
            const subBox = document.createElement("div");
            subBox.className = "des-preview-ctx-sub";
            renderItems(subBox, sub);
            row.appendChild(subBox);
          }
          host.appendChild(row);
        });
      };

      renderItems(m, items);
      m.classList.remove("hidden");
      const maxX = Math.max(8, window.innerWidth - 230);
      const maxY = Math.max(8, window.innerHeight - 240);
      m.style.left = Math.max(8, Math.min(maxX, Number(x) || 24)) + "px";
      m.style.top = Math.max(8, Math.min(maxY, Number(y) || 24)) + "px";
    }

    _renderPalette() {
      const grid = document.getElementById("des-toolbox-grid");
      grid.innerHTML = "";
      const q = this._tbFilter || "";
      let lastCat = "";
      WIDGET_PALETTE.forEach((item) => {
        if (q && item.label.toLowerCase().indexOf(q) < 0 && item.type.toLowerCase().indexOf(q) < 0) {
          return;
        }
        if (!q && item.cat && item.cat !== lastCat) {
          const ch = document.createElement("div");
          ch.className = "des-tb-cat";
          ch.textContent = item.cat;
          grid.appendChild(ch);
          lastCat = item.cat;
        }
        const btn = document.createElement("button");
        btn.className = "tool-item";
        btn.type = "button";
        btn.draggable = true;
        btn.innerHTML = '<span class="ti-ico">' + item.icon + "</span><span>" + item.label + "</span>";
        btn.addEventListener("click", () => this.addWidget(item.type));
        btn.addEventListener("dragstart", (ev) => {
          ev.dataTransfer.setData("text/strada-widget", item.type);
          this.dragIndex = -1;
        });
        grid.appendChild(btn);
      });
    }

    loadForm(jsonOrObj, formPath) {
      if (formPath !== undefined) this.formPath = formPath;
      if (typeof jsonOrObj === "string") {
        try {
          this.form = JSON.parse(jsonOrObj);
        } catch (e) {
          this.form = createDefaultForm("libui");
        }
      } else if (jsonOrObj && typeof jsonOrObj === "object") {
        this.form = JSON.parse(JSON.stringify(jsonOrObj));
      }
      if (!Array.isArray(this.form.widgets)) this.form.widgets = [];
      if (!Array.isArray(this.form.menubar)) this.form.menubar = [];
      if (!this.form.layout) this.form.layout = "vertical";
      if (this.selectedIndex >= this.form.widgets.length) {
        this.selectedIndex = this.form.widgets.length > 0 ? 0 : -1;
      } else if (this.selectedIndex < 0 && this.form.widgets.length > 0) {
        this.selectedIndex = 0;
      }
      this.selectedIndices = this.selectedIndex >= 0 ? new Set([this.selectedIndex]) : new Set();
      this.selectedMenuIndex = this.form.menubar.length > 0 ? 0 : -1;
      this.selectedMenuItemIndex = 0;
      this.openMenuDropdown = -1;

      if (this.history) this.history.reset(this.toJSON(), 0, 0);
      this.render();
      this.refreshCodegen();
    }

    toJSON() {
      return JSON.stringify(this.form, null, 2);
    }

    addWidget(type) {
      const spec = WIDGET_PALETTE.find((w) => w.type === type) || WIDGET_PALETTE[0];
      const prefix = type.slice(0, 3);
      let n = this.form.widgets.length + 1;
      let id = prefix + "_" + n;
      const used = new Set(this.form.widgets.map((w) => w.id));
      while (used.has(id)) { n++; id = prefix + "_" + n; }
      const w = Object.assign({ id, type, events: {} }, JSON.parse(JSON.stringify(spec.defaults)));
      this.form.widgets.push(w);
      this.selectedIndex = this.form.widgets.length - 1;
      this.selectedIndices = new Set([this.selectedIndex]);
      this.inspectorMode = "widget";
      this._changed();
    }

    batchAction(kind) {
      const idxs = Array.from(this.selectedIndices || []).filter((i) => i >= 0 && i < this.form.widgets.length).sort((a, b) => a - b);
      if (idxs.length === 0) return;
      if (kind === "group") {
        const rg = "row_" + idxs[0];
        idxs.forEach((i) => { this.form.widgets[i].rowGroup = rg; });
        this._changed();
      } else if (kind === "ungroup") {
        idxs.forEach((i) => { delete this.form.widgets[i].rowGroup; });
        this._changed();
      } else if (kind === "expand") {
        idxs.forEach((i) => { this.form.widgets[i].expand = this.form.widgets[i].expand ? 0 : 1; });
        this._changed();
      } else if (kind === "delete") {
        for (let i = idxs.length - 1; i >= 0; i--) {
          this.form.widgets.splice(idxs[i], 1);
        }
        this.selectedIndex = this.form.widgets.length > 0 ? Math.min(this.selectedIndex, this.form.widgets.length - 1) : -1;
        this.selectedIndices = this.selectedIndex >= 0 ? new Set([this.selectedIndex]) : new Set();
        this._changed();
      }
    }

    validateForm() {
      const issues = [];
      const seenIds = new Set();
      (this.form.widgets || []).forEach((w, idx) => {
        const wid = String(w.id || "").trim();
        if (!wid) {
          issues.push({ index: idx, message: "Widget #" + (idx + 1) + " is missing an ID" });
        } else {
          if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(wid)) {
            issues.push({ index: idx, message: "Invalid widget ID '" + wid + "'" });
          }
          if (seenIds.has(wid)) {
            issues.push({ index: idx, message: "Duplicate widget ID '" + wid + "'" });
          }
          seenIds.add(wid);
        }
        const evs = collectWidgetEvents(w);
        Object.keys(evs).forEach((k) => {
          if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(evs[k]) && evs[k].indexOf("(") < 0) {
            issues.push({ index: idx, message: wid + "." + k + " has invalid handler '" + evs[k] + "'" });
          }
        });
      });
      return issues;
    }

    moveWidget(idx, delta) {
      const next = idx + delta;
      if (next < 0 || next >= this.form.widgets.length) return;
      const [item] = this.form.widgets.splice(idx, 1);
      this.form.widgets.splice(next, 0, item);
      this.selectedIndex = next;
      this._changed();
    }

    deleteWidget(idx) {
      if (idx < 0 || idx >= this.form.widgets.length) return;
      this.form.widgets.splice(idx, 1);
      if (this.selectedIndex >= this.form.widgets.length) {
        this.selectedIndex = this.form.widgets.length - 1;
      }
      this._changed();
    }

    duplicateWidget(idx) {
      if (idx < 0 || idx >= this.form.widgets.length) return;
      const src = this.form.widgets[idx];
      const clone = JSON.parse(JSON.stringify(src));
      let n = 2;
      let nid = (src.id || "widget") + "_" + n;
      const used = new Set(this.form.widgets.map((w) => w.id));
      while (used.has(nid)) { n++; nid = (src.id || "widget") + "_" + n; }
      clone.id = nid;
      this.form.widgets.splice(idx + 1, 0, clone);
      this.selectedIndex = idx + 1;
      this.inspectorMode = "widget";
      this._changed();
    }

    copySelectedWidget() {
      if (this.inspectorMode !== "widget" || this.selectedIndex < 0) return;
      const w = this.form.widgets[this.selectedIndex];
      if (!w) return;
      this.clipboardWidget = JSON.parse(JSON.stringify(w));
      if (this.hooks.onStatus) this.hooks.onStatus("Copied widget '" + (w.id || w.type) + "' (Cmd+V to paste).");
    }

    pasteWidget() {
      if (!this.clipboardWidget) return;
      const clone = JSON.parse(JSON.stringify(this.clipboardWidget));
      let n = 2;
      const base = String(clone.id || "widget").replace(/_(?:copy|\d+)$/, "");
      let nid = base + "_copy";
      const used = new Set(this.form.widgets.map((w) => w.id));
      while (used.has(nid)) { n++; nid = base + "_" + n; }
      clone.id = nid;
      const at = (this.selectedIndex >= 0 && this.selectedIndex < this.form.widgets.length)
        ? (this.selectedIndex + 1) : this.form.widgets.length;
      this.form.widgets.splice(at, 0, clone);
      this.selectedIndex = at;
      this.inspectorMode = "widget";
      this._changed();
    }

    applyTemplate(tplKey) {
      const mk = String(tplKey || "").toLowerCase();
      if (mk === "login") {
        this.form.title = "Sign In";
        this.form.layout = "vertical";
        this.form.width = 420;
        this.form.height = 340;
        this.form.widgets = [
          { id: "lbl_hdr",  type: "label",    text: "Welcome Back", style: "heading", textAlign: "center", fontSize: 20 },
          { id: "bdg_env",  type: "badge",    text: "Secure Session", variant: "success" },
          { id: "ent_user", type: "entry",    label: "Username / Email", placeholder: "you@example.com", value: "" },
          { id: "pwd_pass", type: "password", label: "Password", placeholder: "••••••••", value: "" },
          { id: "chk_rem",  type: "checkbox", text: "Remember me on this Mac", checked: 1 },
          { id: "btn_login",type: "button",   text: "Sign In", style: "primary", events: { onClick: "on_btn_login_onClick" } },
          { id: "sb_msg",   type: "statusbar", text: "Ready to authenticate" }
        ];
      } else if (mk === "settings") {
        this.form.title = "Application Preferences";
        this.form.layout = "vertical";
        this.form.width = 580;
        this.form.height = 460;
        this.form.widgets = [
          { id: "lbl_prefs", type: "label", text: "Preferences", style: "heading" },
          { id: "tabs_cfg",  type: "tabs",  tabs: ["General", "Appearance", "Advanced"], tabContents: ["General settings", "Theme & Fonts", "Advanced options"] },
          { id: "sw_dark",   type: "switch", label: "Theme", text: "Enable Dark Mode", checked: 1, tabParent: "tabs_cfg", tabPage: 1 },
          { id: "fnt_ui",    type: "fontpicker", label: "Editor Font", tabParent: "tabs_cfg", tabPage: 1 },
          { id: "col_acc",   type: "colorpicker", label: "Accent Color", value: "#3b82f6", tabParent: "tabs_cfg", tabPage: 1 },
          { id: "cmb_lang",  type: "combobox", label: "Runtime Target", options: ["macOS Arm64", "Linux x86_64", "Windows x64"], value: "macOS Arm64", tabParent: "tabs_cfg", tabPage: 0 },
          { id: "exp_diag",  type: "expander", text: "Diagnostics & Telemetry", content: "Detailed compiler trace options", expanded: 0, tabParent: "tabs_cfg", tabPage: 2 },
          { id: "btn_save",  type: "button", text: "Save Preferences", style: "primary", events: { onClick: "on_btn_save_onClick" } }
        ];
      } else if (mk === "crud") {
        this.form.title = "Records Manager";
        this.form.layout = "vertical";
        this.form.width = 680;
        this.form.height = 500;
        this.form.widgets = [
          { id: "tb_crud",   type: "toolbar", items: ["New", "Save", "Delete", "Export"], events: { onClick: "on_tb_crud_onClick" } },
          { id: "srch_rec",  type: "search",  label: "Filter Records", placeholder: "Search name or role..." },
          { id: "tbl_recs",  type: "table",   label: "Records", columns: ["Name", "Role", "Status"], rows: [["Alice", "Engineer", "Active"], ["Bob", "Designer", "Review"]], editable: 0 },
          { id: "ent_rname", type: "entry",   label: "Selected Name", placeholder: "Edit name...", rowGroup: "edit" },
          { id: "btn_apply", type: "button",  text: "Update Row", style: "primary", rowGroup: "edit", events: { onClick: "on_btn_apply_onClick" } },
          { id: "sb_crud",   type: "statusbar", text: "2 records loaded" }
        ];
      } else if (mk === "dashboard") {
        this.form.title = "Analytics Overview";
        this.form.layout = "grid2";
        this.form.width = 720;
        this.form.height = 520;
        this.form.widgets = [
          { id: "lbl_dash",  type: "label",    text: "Operations Dashboard", style: "heading", colSpan: 2 },
          { id: "bdg_live",  type: "badge",    text: "LIVE METRICS", variant: "success" },
          { id: "cal_range", type: "calendar", label: "Reporting Date", value: "2026-12-12" },
          { id: "prg_cpu",   type: "progress", value: 68 },
          { id: "spn_sync",  type: "spinner",  text: "Streaming telemetry...", active: 1 },
          { id: "spl_view",  type: "split",    leftTitle: "Nodes", leftContent: "3 active clusters", rightTitle: "Alerts", rightContent: "0 critical alerts", colSpan: 2 },
          { id: "sb_dash",   type: "statusbar", text: "Updated just now", colSpan: 2 }
        ];
      } else if (mk === "ctxworkspace") {
        this.form.title = "Context-Menu Workspace";
        this.form.layout = "vertical";
        this.form.width = 660;
        this.form.height = 500;
        this.form.disableDefaultContextMenu = 1;
        this.form.contextMenu = [
          { label: "New Record", type: "item", action: "ctx.new", shortcut: "Cmd+N", onClick: "on_ctx_new" },
          { label: "View Mode", type: "submenu", action: "ctx.view", submenu: [
            { label: "Compact", type: "check", action: "ctx.view_compact", checked: 1, onClick: "on_ctx_compact" },
            { label: "Detailed", type: "check", action: "ctx.view_detail", checked: 0, onClick: "on_ctx_detail" }
          ]},
          { type: "separator" },
          { label: "Clear All", type: "item", action: "ctx.clear", enabled: 1, onClick: "on_ctx_clear" }
        ];
        this.form.widgets = [
          { id: "lbl_ws", type: "label", text: "Right-Click Anywhere for Custom Menus", style: "heading", tooltip: "Right-click any widget or empty area" },
          { id: "grp_ws", type: "group", text: "Workspace Controls" },
          { id: "ent_ws", type: "entry", label: "Item Name", placeholder: "Right-click to edit...", containerParent: "grp_ws", tooltip: "Uses widget-level context menu", contextMenu: [
            { label: "Uppercase", type: "item", action: "w.upper", onClick: "on_wctx_ent_upper" },
            { label: "Clear Text", type: "item", action: "w.clear", onClick: "on_wctx_ent_clear" }
          ]},
          { id: "tbl_ws", type: "table", label: "Items", columns: ["Item", "Status"], rows: [["Task A", "Open"], ["Task B", "Done"]], contextMenu: [
            { label: "Add Row", type: "item", action: "tbl.add", onClick: "on_wctx_tbl_add" },
            { label: "Clear Rows", type: "item", action: "tbl.clear", onClick: "on_wctx_tbl_clear" }
          ]},
          { id: "sb_ws", type: "statusbar", text: "Right-click widgets or background to inspect menus" }
        ];
      } else if (mk === "dialog") {
        this.form.title = "Confirm & Prompt Dialog";
        this.form.layout = "vertical";
        this.form.width = 460;
        this.form.height = 360;
        this.form.widgets = [
          { id: "lbl_dlg", type: "label", text: "Interactive Native Dialogs", style: "heading" },
          { id: "ent_res", type: "entry", label: "Prompt Result", value: "", tooltip: "Filled via ctx->prompt(...)" },
          { id: "btn_ask", type: "button", text: "Ask Name (Prompt)", rowGroup: "dlg_btns", events: { onClick: "on_btn_ask_onClick" } },
          { id: "btn_cfm", type: "button", text: "Confirm Action", style: "destructive", rowGroup: "dlg_btns", events: { onClick: "on_btn_cfm_onClick" } },
          { id: "btn_close", type: "button", text: "Close Dialog", events: { onClick: "on_btn_close_onClick" } },
          { id: "sb_dlg", type: "statusbar", text: "Click a button to invoke FormContext dialogs" }
        ];
      } else if (mk === "wizard") {
        this.form.title = "Project Setup Wizard";
        this.form.layout = "vertical";
        this.form.width = 580;
        this.form.height = 460;
        this.form.widgets = [
          { id: "lbl_wiz", type: "label", text: "Setup Wizard", style: "heading" },
          { id: "tabs_wiz", type: "tabs", tabs: ["1. Basics", "2. Options", "3. Finish"] },
          { id: "ent_wname", type: "entry", label: "App Name", value: "MyApp", tabParent: "tabs_wiz", tabPage: 0 },
          { id: "cmb_wos", type: "combobox", label: "Target OS", options: ["macOS", "Linux", "Windows"], value: "macOS", tabParent: "tabs_wiz", tabPage: 0 },
          { id: "chk_wtests", type: "checkbox", text: "Include unit tests", checked: 1, tabParent: "tabs_wiz", tabPage: 1 },
          { id: "exp_wadv", type: "expander", text: "Advanced Flags", expanded: 1, tabParent: "tabs_wiz", tabPage: 1 },
          { id: "chk_wopt", type: "checkbox", text: "Enable static linking", containerParent: "exp_wadv" },
          { id: "prg_wiz", type: "progress", value: 100, tabParent: "tabs_wiz", tabPage: 2 },
          { id: "btn_wiz_go", type: "button", text: "Create Project", style: "primary", events: { onClick: "on_btn_wiz_go_onClick" } }
        ];
      } else if (mk === "fileinspector") {
        this.form.title = "File Inspector";
        this.form.layout = "vertical";
        this.form.width = 600;
        this.form.height = 480;
        this.form.widgets = [
          { id: "fp_in", type: "filepicker", label: "Input File", mode: "open", buttonText: "Open...", tooltip: "Pick file to inspect" },
          { id: "grp_meta", type: "group", text: "Metadata & Controls" },
          { id: "ent_size", type: "entry", label: "Size / Summary", value: "", containerParent: "grp_meta", enabled: 0 },
          { id: "btn_export", type: "button", text: "Save Report...", style: "primary", rowGroup: "fi_acts", events: { onClick: "on_btn_export_onClick" } },
          { id: "btn_toggle", type: "button", text: "Enable Summary Field", rowGroup: "fi_acts", events: { onClick: "on_btn_toggle_onClick" } },
          { id: "sb_fi", type: "statusbar", text: "Select a file to inspect" }
        ];
      } else if (mk === "timerclock") {
        this.form.title = "Classic Timer & Stopwatch";
        this.form.layout = "vertical";
        this.form.width = 480;
        this.form.height = 340;
        this.form.events = { onLoad: "on_form_onLoad", onClosing: "on_form_onClosing" };
        this.form.widgets = [
          { id: "lbl_clock", type: "label", text: "Ticks: 0", style: "heading", textAlign: "center", fontSize: 28 },
          { id: "btn_start", type: "button", text: "Start Timer", style: "primary", rowGroup: "tmr_btns", events: { onClick: "on_btn_start_onClick" } },
          { id: "btn_stop",  type: "button", text: "Pause Timer", rowGroup: "tmr_btns", events: { onClick: "on_btn_stop_onClick" } },
          { id: "btn_reset", type: "button", text: "Reset", style: "destructive", rowGroup: "tmr_btns", events: { onClick: "on_btn_reset_onClick" } },
          { id: "sb_clock",  type: "statusbar", text: "Timer running every 1000ms" },
          { id: "tmr_clock", type: "timer", interval: 1000, enabled: 1, events: { onTick: "on_tmr_clock_onTick" } }
        ];
      } else {
        return;
      }
      this.selectedIndex = this.form.widgets.length > 0 ? 0 : -1;
      this.inspectorMode = "widget";
      this._changed();
      if (this.hooks.onStatus) this.hooks.onStatus("Applied '" + tplKey + "' starter form template.");
    }

    _changed(opts) {
      if (this.history && !this._restoringHistory) {
        this.history.record(this.toJSON(), 0, 0, (opts && opts.keepInspector) ? "prop" : "form");
      }
      if (this.hooks.onDirty) this.hooks.onDirty();
      this.render(opts);
      this.refreshCodegen();
    }

    _restoreSnapshot(entry) {
      if (!entry) return false;
      try {
        const parsed = JSON.parse(entry.value);
        if (!parsed || typeof parsed !== "object") return false;
        this._restoringHistory = true;
        this.form = parsed;
        if (!Array.isArray(this.form.widgets)) this.form.widgets = [];
        if (!Array.isArray(this.form.menubar)) this.form.menubar = [];
        if (this.selectedIndex >= this.form.widgets.length) {
          this.selectedIndex = this.form.widgets.length - 1;
        }
        if (this.selectedMenuIndex >= this.form.menubar.length) {
          this.selectedMenuIndex = this.form.menubar.length - 1;
        }
        if (this.hooks.onDirty) this.hooks.onDirty();
        this.render();
        this.refreshCodegen();
        return true;
      } catch (_) {
        return false;
      } finally {
        this._restoringHistory = false;
      }
    }

    undo() {
      if (!this.history) return false;
      return this._restoreSnapshot(this.history.undo());
    }

    redo() {
      if (!this.history) return false;
      return this._restoreSnapshot(this.history.redo());
    }

    async refreshCodegen() {
      try {
        const res = await window.form_generate(this.form, this.form.engine);
        if (res && res.ok) {
          this.generatedCode = res.code;
          const pre = document.getElementById("des-codegen-pre");
          if (pre) pre.innerHTML = global.StradaLang.highlightStrada(res.code, -1, null);
        }
      } catch (e) {
        const pre = document.getElementById("des-codegen-pre");
        if (pre) pre.textContent = "Codegen error: " + e.message;
      }
    }

    render(opts) {
      const keepInspector = !!(opts && opts.keepInspector);
      document.getElementById("des-engine").value = this.form.engine || "libui";
      const lay = this.form.layout || "vertical";
      document.querySelectorAll("#des-layout-seg button").forEach((b) => {
        b.classList.toggle("active", b.dataset.layout === lay);
      });
      document.querySelectorAll("#des-vp-seg button").forEach((b) => {
        b.classList.toggle("active", b.dataset.vp === this.viewportMode);
      });
      const menuBtn = document.getElementById("des-menus-btn");
      if (menuBtn) menuBtn.classList.toggle("active", this.inspectorMode === "menu");
      const toBtn = document.getElementById("des-taborder-btn");
      if (toBtn) toBtn.classList.toggle("active", !!this.tabOrderMode);
      const tabTb = document.getElementById("des-tab-toolbox");
      const tabOut = document.getElementById("des-tab-outline");
      const wrapTb = document.getElementById("des-toolbox-wrap");
      const wrapOut = document.getElementById("des-outline-wrap");
      if (tabTb) tabTb.classList.toggle("active", this.sideTab !== "outline");
      if (tabOut) tabOut.classList.toggle("active", this.sideTab === "outline");
      if (wrapTb) wrapTb.classList.toggle("hidden", this.sideTab === "outline");
      if (wrapOut) wrapOut.classList.toggle("hidden", this.sideTab !== "outline");
      this._renderOutline();
      this._renderCanvas();
      if (!keepInspector) {
        this._renderInspector();
        this._applyPropFilter();
      }
      const bBar = document.getElementById("des-batch-bar");
      const mCnt = (this.selectedIndices && this.selectedIndices.size > 1) ? this.selectedIndices.size : 0;
      if (bBar) {
        bBar.classList.toggle("hidden", mCnt === 0);
        const bc = document.getElementById("des-batch-count");
        if (bc) bc.textContent = mCnt + " selected";
      }
      const vBadge = document.getElementById("des-val-badge");
      if (vBadge) {
        const issues = this.validateForm();
        vBadge.textContent = issues.length === 0 ? "✓ Valid" : ("⚠ " + issues.length + " issue" + (issues.length === 1 ? "" : "s"));
        vBadge.classList.toggle("invalid", issues.length > 0);
        vBadge.title = issues.length === 0 ? "No form validation issues" : issues.map((x) => x.message).join("\n");
      }
      const mBtn = document.getElementById("des-menus-btn");
      if (mBtn) mBtn.classList.toggle("active", this.inspectorMode === "menu");
      const cBtn = document.getElementById("des-ctxmenu-btn");
      if (cBtn) cBtn.classList.toggle("active", this.inspectorMode === "contextmenu");
    }

    _renderOutline() {
      const host = document.getElementById("des-outline-tree");
      if (!host) return;
      const esc = global.StradaLang.escHtml;
      host.innerHTML = "";
      if (!this.form.widgets.length) {
        host.innerHTML = '<div style="padding:10px;font-size:11px;color:var(--text-faint);">No widgets yet.</div>';
        return;
      }
      const tabParents = new Set(this.form.widgets.filter((tw) => tw.type === "tabs").map((tw) => String(tw.id || "")));
      const containerParents = new Set(this.form.widgets.filter((cw) => cw.type === "group" || cw.type === "expander").map((cw) => String(cw.id || "")));
      const appendRow = (w, idx, isNested, prefixLabel) => {
        const row = document.createElement("div");
        row.className = "des-outline-row" + (isNested ? " nested" : "") + (this.inspectorMode === "widget" && idx === this.selectedIndex ? " selected" : "");
        const meta = document.createElement("span");
        meta.className = "des-outline-meta";
        const lbl = w.id || w.type;
        meta.innerHTML = (isNested ? esc(prefixLabel || ("↳ [T" + ((parseInt(w.tabPage, 10) || 0) + 1) + "] ")) : "") + esc(lbl);
        const tp = document.createElement("span");
        tp.className = "des-outline-type";
        tp.textContent = w.type;
        row.appendChild(meta);
        row.appendChild(tp);
        row.addEventListener("click", () => {
          this.selectedIndex = idx;
          this.inspectorMode = "widget";
          this.openMenuDropdown = -1;
          this.render();
        });
        row.addEventListener("dblclick", () => {
          this.selectedIndex = idx;
          this.inspectorMode = "widget";
          this.openHandlerForWidget(w, defaultEventForType(w.type));
        });
        host.appendChild(row);
      };

      this.form.widgets.forEach((w, idx) => {
        if (w.type !== "tabs" && w.tabParent && tabParents.has(String(w.tabParent))) return;
        if (w.type !== "group" && w.type !== "expander" && w.type !== "tabs" && w.containerParent && containerParents.has(String(w.containerParent))) return;
        appendRow(w, idx, false, "");
        if (w.type === "tabs") {
          this.form.widgets.forEach((cw, ci) => {
            if (cw.type !== "tabs" && String(cw.tabParent || "") === String(w.id || "")) {
              appendRow(cw, ci, true, "↳ [T" + ((parseInt(cw.tabPage, 10) || 0) + 1) + "] ");
            }
          });
        }
        if (w.type === "group" || w.type === "expander") {
          this.form.widgets.forEach((cw, ci) => {
            if (cw.type !== "group" && cw.type !== "expander" && cw.type !== "tabs" && String(cw.containerParent || "") === String(w.id || "")) {
              appendRow(cw, ci, true, "↳ ");
            }
          });
        }
      });
    }

    _buildWidgetNode(w, idx) {
      const node = document.createElement("div");
      const isSel = this.inspectorMode === "widget" && (idx === this.selectedIndex || (this.selectedIndices && this.selectedIndices.has(idx)));
      const isDisabled = w.enabled === 0 || w.enabled === false;
      const isHidden = w.visible === 0 || w.visible === false;
      node.className = "w-node" + (isSel ? " selected" : "") + (isDisabled ? " is-disabled" : "") + (isHidden ? " is-hidden" : "") + (this.tabOrderMode ? " tab-order-active" : "");
      node.draggable = !this.tabOrderMode;
      node.title = w.tooltip ? (String(w.tooltip) + " — Right-click to preview context menu") : "Click select · Double-click handler · Right-click preview context menu · Drag reorder";
      const lay = this.form.layout || "vertical";
      if ((lay === "grid2" || lay === "grid3") && !String(w.rowGroup || "").trim() && Number(w.colSpan) > 1) {
        node.style.gridColumn = "span " + Math.min(lay === "grid3" ? 3 : 2, Math.max(1, parseInt(w.colSpan, 10) || 1));
      }

      node.addEventListener("click", (ev) => {
        ev.stopPropagation();
        if (this.tabOrderMode) {
          const targetSlot = Math.min(this.form.widgets.length - 1, Math.max(0, this._tabOrderNext));
          if (idx !== targetSlot) {
            const [item] = this.form.widgets.splice(idx, 1);
            this.form.widgets.splice(targetSlot, 0, item);
            this.selectedIndex = targetSlot;
            this.selectedIndices = new Set([targetSlot]);
            this._tabOrderNext = (targetSlot + 1) % Math.max(1, this.form.widgets.length);
            this._changed();
          } else {
            this._tabOrderNext = (targetSlot + 1) % Math.max(1, this.form.widgets.length);
            this.render();
          }
          return;
        }
        if (ev.shiftKey || ev.metaKey || ev.ctrlKey) {
          if (!this.selectedIndices) this.selectedIndices = new Set();
          if (this.selectedIndices.has(idx) && this.selectedIndices.size > 1) this.selectedIndices.delete(idx);
          else this.selectedIndices.add(idx);
        } else {
          this.selectedIndices = new Set([idx]);
        }
        this.selectedIndex = idx;
        this.inspectorMode = "widget";
        this.openMenuDropdown = -1;
        this.render();
      });
      node.addEventListener("dblclick", (ev) => {
        ev.stopPropagation();
        this.selectedIndex = idx;
        this.inspectorMode = "widget";
        this.openHandlerForWidget(w, defaultEventForType(w.type));
      });
      node.addEventListener("contextmenu", (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        this.selectedIndex = idx;
        this.selectedIndices = new Set([idx]);
        this.render();
        const wctx = Array.isArray(w.contextMenu) ? w.contextMenu : [];
        if (wctx.length > 0) {
          this._showPreviewContextMenu(wctx, ev.clientX, ev.clientY, w.id || w.type, w.id || "");
        } else if (Array.isArray(this.form.contextMenu) && this.form.contextMenu.length > 0) {
          this._showPreviewContextMenu(this.form.contextMenu, ev.clientX, ev.clientY, "Form", "");
        } else if (this.hooks.onStatus) {
          this.hooks.onStatus("No context menu items on '" + (w.id || w.type) + "'. Use Inspector → Widget Context Menu to add items.");
        }
      });
      node.addEventListener("dragstart", () => { this.dragIndex = idx; });
      node.addEventListener("dragover", (ev) => { ev.preventDefault(); node.classList.add("drag-over"); });
      node.addEventListener("dragleave", () => node.classList.remove("drag-over"));
      node.addEventListener("drop", (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        node.classList.remove("drag-over");
        const newType = ev.dataTransfer.getData("text/strada-widget");
        if (newType) {
          this.addWidget(newType);
          return;
        }
        if (this.dragIndex >= 0 && this.dragIndex !== idx) {
          const [moved] = this.form.widgets.splice(this.dragIndex, 1);
          this.form.widgets.splice(idx, 0, moved);
          this.selectedIndex = idx;
          this.dragIndex = -1;
          this._changed();
        }
      });

      const acts = document.createElement("div");
      acts.className = "w-node-actions";
      acts.innerHTML =
        '<button class="icon-btn" title="Edit Handler in Full Editor (F7)">{ }</button>' +
        '<button class="icon-btn" title="Move Up">↑</button>' +
        '<button class="icon-btn" title="Move Down">↓</button>' +
        '<button class="icon-btn" title="Delete">✕</button>';
      const [bCode, bUp, bDn, bDel] = acts.querySelectorAll("button");
      bCode.addEventListener("click", (e) => { e.stopPropagation(); this.openHandlerForWidget(w, defaultEventForType(w.type)); });
      bUp.addEventListener("click", (e) => { e.stopPropagation(); this.moveWidget(idx, -1); });
      bDn.addEventListener("click", (e) => { e.stopPropagation(); this.moveWidget(idx, 1); });
      bDel.addEventListener("click", (e) => { e.stopPropagation(); this.deleteWidget(idx); });
      node.appendChild(acts);
      if (this.tabOrderMode) {
        const visualIdx = this.form.widgets.slice(0, idx + 1).filter((xw) => xw.type !== "timer").length;
        const tob = document.createElement("span");
        tob.className = "tab-order-badge";
        tob.textContent = String(visualIdx);
        node.appendChild(tob);
      }

      const body = document.createElement("div");
      body.innerHTML = this._renderWidgetMock(w);
      if (w.type === "tabs") {
        const selT = Number(this._previewTabIdx[w.id]) || 0;
        body.querySelectorAll(".mock-tab").forEach((tbEl) => {
          tbEl.addEventListener("click", (ev) => {
            ev.stopPropagation();
            this._previewTabIdx[w.id] = parseInt(tbEl.dataset.ti, 10) || 0;
            this.selectedIndex = idx;
            this.inspectorMode = "widget";
            this.render();
          });
        });
        const nestedHost = body.querySelector(".nested-tab-children");
        if (nestedHost) {
          const children = this.form.widgets
            .map((cw, ci) => ({ cw, ci }))
            .filter((o) => o.cw.type !== "tabs" && String(o.cw.tabParent || "") === String(w.id || "") && (parseInt(o.cw.tabPage, 10) || 0) === selT);
          if (children.length > 0) {
            nestedHost.innerHTML = "";
            children.forEach((o) => nestedHost.appendChild(this._buildWidgetNode(o.cw, o.ci)));
          }
        }
      }
      if (w.type === "group" || w.type === "expander") {
        const cChildren = this.form.widgets
          .map((cw, ci) => ({ cw, ci }))
          .filter((o) => o.cw.type !== "group" && o.cw.type !== "expander" && o.cw.type !== "tabs" && String(o.cw.containerParent || "") === String(w.id || ""));
        if (cChildren.length > 0) {
          const cHost = body.querySelector(".nested-container-children");
          if (cHost) {
            cHost.innerHTML = "";
            cChildren.forEach((o) => cHost.appendChild(this._buildWidgetNode(o.cw, o.ci)));
          }
        }
      }
      const chips = [];
      if (isHidden) chips.push('<span class="des-chip des-chip-hidden">hidden</span>');
      if (isDisabled) chips.push('<span class="des-chip des-chip-disabled">disabled</span>');
      if (Array.isArray(w.contextMenu) && w.contextMenu.length > 0) chips.push('<span class="des-chip des-chip-ctx">ctx:' + w.contextMenu.length + "</span>");
      if (w.tooltip && String(w.tooltip).trim() !== "") chips.push('<span class="des-chip des-chip-tip">tip</span>');
      if (chips.length > 0) {
        const chipEl = document.createElement("div");
        chipEl.className = "des-state-chips";
        chipEl.innerHTML = chips.join("");
        body.appendChild(chipEl);
      }
      const evs = collectWidgetEvents(w);
      const evKeys = Object.keys(evs);
      if (evKeys.length > 0) {
        const badges = document.createElement("div");
        badges.className = "ev-badges";
        badges.innerHTML = evKeys.map((k) => '<span class="ev-badge">⚡ ' + global.StradaLang.escHtml(k) + "</span>").join("");
        body.appendChild(badges);
      }
      node.appendChild(body);
      return node;
    }

    _renderCanvas() {
      const vp = document.getElementById("des-canvas-viewport");
      const eng = this.form.engine || "libui";
      const layout = this.form.layout || "vertical";
      const isMobile = eng === "mobile";
      const frame = document.createElement("div");
      frame.className = "preview-frame engine-" + eng + " vp-" + (isMobile ? "mobile" : this.viewportMode);
      if (!isMobile && this.viewportMode === "desktop") {
        const fw = Math.max(260, Math.min(1200, Number(this.form.width) || 520));
        frame.style.width = fw + "px";
        frame.style.maxWidth = "none";
      }

      if (isMobile) {
        frame.innerHTML = '<div class="phone-notch"><div class="phone-island"></div></div>';
      }

      const tb = document.createElement("div");
      tb.className = "preview-titlebar";
      const fsTag = this.form.fullscreen ? " ⛶" : "";
      if (eng === "libui" || eng === "webview" || eng === "stradagui") {
        tb.innerHTML = '<div class="mac-dots"><i></i><i></i><i></i></div><span>' +
          global.StradaLang.escHtml(this.form.title || "Strada App") +
          '</span><span style="font-size:10px;color:var(--text-faint);">' + eng + fsTag + "</span>";
      } else if (eng === "gtk4" || eng === "stradagui-gtk4") {
        tb.innerHTML = '<span style="font-size:10px;color:var(--teal);">' + (eng === "stradagui-gtk4" ? "StradaGUI (GTK 4)" : "GTK 4") + fsTag + '</span><span>' +
          global.StradaLang.escHtml(this.form.title || "Strada App") +
          '</span><span style="font-size:11px;color:var(--text-dim);">✕</span>';
      } else {
        tb.innerHTML = '<span style="font-size:11px;color:var(--teal);">9:41</span><span>' +
          global.StradaLang.escHtml(this.form.title || "Mobile App") +
          '</span><span style="font-size:10px;color:var(--text-faint);">iOS/Android' + fsTag + "</span>";
      }
      frame.appendChild(tb);

      // Interactive Menubar Preview
      const menus = Array.isArray(this.form.menubar) ? this.form.menubar : [];
      const mbar = document.createElement("div");
      mbar.className = "preview-menubar";
      menus.forEach((m, mi) => {
        const mb = document.createElement("button");
        mb.type = "button";
        mb.className = "pmenu-btn" + (this.inspectorMode === "menu" && this.selectedMenuIndex === mi ? " active" : "");
        mb.textContent = m.title || "Menu";
        mb.addEventListener("click", (ev) => {
          ev.stopPropagation();
          this.inspectorMode = "menu";
          this.selectedMenuIndex = mi;
          this.selectedMenuItemIndex = 0;
          this.openMenuDropdown = this.openMenuDropdown === mi ? -1 : mi;
          this.render();
        });
        mbar.appendChild(mb);
      });
      const addM = document.createElement("button");
      addM.type = "button";
      addM.className = "pmenu-btn";
      addM.style.color = "var(--teal)";
      addM.textContent = menus.length ? "+ Menu" : "+ Add Menubar";
      addM.addEventListener("click", (ev) => {
        ev.stopPropagation();
        if (!Array.isArray(this.form.menubar)) this.form.menubar = [];
        this.form.menubar.push({
          title: "Menu" + (this.form.menubar.length + 1),
          items: [{ label: "Action", type: "item", action: "custom.act", shortcut: "", onClick: "on_menu_custom_act" }]
        });
        this.inspectorMode = "menu";
        this.selectedMenuIndex = this.form.menubar.length - 1;
        this.selectedMenuItemIndex = 0;
        this.openMenuDropdown = this.selectedMenuIndex;
        this._changed();
      });
      mbar.appendChild(addM);

      if (this.openMenuDropdown >= 0 && menus[this.openMenuDropdown]) {
        const activeMenu = menus[this.openMenuDropdown];
        const drop = document.createElement("div");
        drop.className = "pmenu-drop";
        (activeMenu.items || []).forEach((it, ii) => {
          if (it.type === "separator") {
            const hr = document.createElement("hr");
            hr.className = "pmenu-sep";
            drop.appendChild(hr);
            return;
          }
          const row = document.createElement("div");
          row.className = "pmenu-item" + (ii === this.selectedMenuItemIndex ? " selected" : "");
          row.innerHTML = "<span>" + global.StradaLang.escHtml(it.label || "Item") + "</span>" +
            '<span style="color:var(--text-faint);font-family:var(--font-mono);font-size:10px;">' +
            global.StradaLang.escHtml(it.shortcut || "") + "</span>";
          row.addEventListener("click", (ev) => {
            ev.stopPropagation();
            this.inspectorMode = "menu";
            this.selectedMenuItemIndex = ii;
            this.openMenuDropdown = -1;
            this.render();
          });
          drop.appendChild(row);
        });
        mbar.appendChild(drop);
      }
      frame.appendChild(mbar);

      const canvas = document.createElement("div");
      canvas.className = "preview-canvas layout-" + layout;
      canvas.style.gap = Math.max(4, Math.min(24, Number(this.form.padding || 12))) + "px";
      if (!isMobile && this.viewportMode === "desktop") {
        const fh = Math.max(180, (Number(this.form.height) || 440) - 96);
        canvas.style.minHeight = fh + "px";
      }

      canvas.addEventListener("click", () => {
        this._hidePreviewContextMenu();
        if (this.openMenuDropdown >= 0) {
          this.openMenuDropdown = -1;
          this.render();
        }
      });
      canvas.addEventListener("dblclick", (ev) => {
        if (ev.target === canvas) {
          this.openHandlerForFormEvent("onLoad");
        }
      });
      canvas.addEventListener("contextmenu", (ev) => {
        ev.preventDefault();
        if (Array.isArray(this.form.contextMenu) && this.form.contextMenu.length > 0) {
          this._showPreviewContextMenu(this.form.contextMenu, ev.clientX, ev.clientY, "Form", "");
        }
      });
      canvas.addEventListener("dragover", (ev) => ev.preventDefault());
      canvas.addEventListener("drop", (ev) => {
        ev.preventDefault();
        const newType = ev.dataTransfer.getData("text/strada-widget");
        if (newType) this.addWidget(newType);
      });

      const visualWidgets = this.form.widgets.filter((xw) => xw.type !== "timer");
      if (visualWidgets.length === 0) {
        const empty = document.createElement("div");
        empty.style.cssText = "padding:32px;text-align:center;color:var(--text-faint);border:1px dashed var(--border-strong);border-radius:8px;grid-column:1 / -1;";
        empty.textContent = "Click or drag widgets from the left Toolbox. Double-click empty form for Form_Load, or double-click any widget for its handler.";
        canvas.appendChild(empty);
      }

      let curRowName = "";
      let curRowEl = null;
      const tabsIdSet = new Set(this.form.widgets.filter((tw) => tw.type === "tabs").map((tw) => String(tw.id || "")));
      const containerIdSet = new Set(this.form.widgets.filter((cw) => cw.type === "group" || cw.type === "expander").map((cw) => String(cw.id || "")));
      const trayItems = [];
      this.form.widgets.forEach((w, idx) => {
        if (w.type === "timer") {
          trayItems.push({ w, idx });
          return;
        }
        if (w.type !== "tabs" && w.tabParent && tabsIdSet.has(String(w.tabParent))) return;
        if (w.type !== "group" && w.type !== "expander" && w.type !== "tabs" && w.containerParent && containerIdSet.has(String(w.containerParent))) return;
        const node = this._buildWidgetNode(w, idx);
        const rg = String(w.rowGroup || "").trim();
        if (rg && layout !== "horizontal") {
          if (rg !== curRowName) {
            curRowEl = document.createElement("div");
            curRowEl.className = "preview-hrow";
            canvas.appendChild(curRowEl);
            curRowName = rg;
          }
          curRowEl.appendChild(node);
        } else {
          curRowName = "";
          curRowEl = null;
          canvas.appendChild(node);
        }
      });

      frame.appendChild(canvas);
      if (trayItems.length > 0) {
        const tray = document.createElement("div");
        tray.className = "component-tray";
        const lbl = document.createElement("span");
        lbl.className = "component-tray-lbl";
        lbl.textContent = "Components";
        tray.appendChild(lbl);
        trayItems.forEach(({ w, idx }) => {
          const isSel = this.inspectorMode === "widget" && idx === this.selectedIndex;
          const chip = document.createElement("div");
          chip.className = "tray-chip" + (isSel ? " selected" : "");
          chip.title = "Timer component: click select · double-click edit onTick";
          const ms = parseInt(w.interval, 10) || 1000;
          const onOff = (w.enabled === 0 || w.enabled === false) ? "OFF" : "ON";
          chip.innerHTML = '<span>⏱</span><strong>' + global.StradaLang.escHtml(w.id || "tmr") + '</strong><span class="tray-chip-sub">' + ms + "ms · " + onOff + "</span>";
          const del = document.createElement("button");
          del.type = "button";
          del.className = "tray-chip-del";
          del.title = "Delete Timer";
          del.textContent = "✕";
          del.addEventListener("click", (ev) => { ev.stopPropagation(); this.deleteWidget(idx); });
          chip.appendChild(del);
          chip.addEventListener("click", (ev) => {
            ev.stopPropagation();
            this.selectedIndex = idx;
            this.selectedIndices = new Set([idx]);
            this.inspectorMode = "widget";
            this.render();
          });
          chip.addEventListener("dblclick", (ev) => {
            ev.stopPropagation();
            this.selectedIndex = idx;
            this.inspectorMode = "widget";
            this.openHandlerForWidget(w, "onTick");
          });
          tray.appendChild(chip);
        });
        frame.appendChild(tray);
      }
      if (!isMobile && this.viewportMode === "desktop") {
        const grip = document.createElement("div");
        grip.className = "preview-resize-grip";
        grip.title = "Drag to resize form window";
        grip.addEventListener("mousedown", (ev) => {
          ev.preventDefault();
          ev.stopPropagation();
          const startX = ev.clientX;
          const startY = ev.clientY;
          const startW = Math.max(260, Number(this.form.width) || 520);
          const startH = Math.max(180, Number(this.form.height) || 440);
          const badge = document.createElement("div");
          badge.className = "preview-dim-badge";
          badge.textContent = startW + " × " + startH;
          badge.style.left = (ev.clientX + 12) + "px";
          badge.style.top = (ev.clientY + 12) + "px";
          document.body.appendChild(badge);
          const onMove = (me) => {
            const nw = Math.max(260, Math.min(1200, Math.round(startW + (me.clientX - startX))));
            const nh = Math.max(180, Math.min(1000, Math.round(startH + (me.clientY - startY))));
            this.form.width = nw;
            this.form.height = nh;
            frame.style.width = nw + "px";
            canvas.style.minHeight = Math.max(180, nh - 96) + "px";
            const fpW = document.getElementById("fp-w");
            const fpH = document.getElementById("fp-h");
            if (fpW) fpW.value = String(nw);
            if (fpH) fpH.value = String(nh);
            badge.textContent = nw + " × " + nh;
            badge.style.left = (me.clientX + 12) + "px";
            badge.style.top = (me.clientY + 12) + "px";
          };
          const onUp = () => {
            document.removeEventListener("mousemove", onMove);
            document.removeEventListener("mouseup", onUp);
            if (badge.parentNode) badge.parentNode.removeChild(badge);
            this._changed({ keepInspector: true });
          };
          document.addEventListener("mousemove", onMove);
          document.addEventListener("mouseup", onUp);
        });
        frame.appendChild(grip);
      }
      if (isMobile) {
        const home = document.createElement("div");
        home.className = "phone-home";
        home.innerHTML = '<div class="phone-bar"></div>';
        frame.appendChild(home);
      }

      vp.innerHTML = "";
      vp.appendChild(frame);
    }

    _typographyCss(w) {
      if (!w) return "";
      const css = [];
      const fsz = Number(w.fontSize);
      if (fsz > 0) css.push("font-size:" + fsz + "px");
      if (w.fontFamily === "serif") css.push("font-family:Georgia,serif");
      else if (w.fontFamily === "monospace") css.push("font-family:var(--font-mono)");
      else if (w.fontFamily === "sans-serif") css.push("font-family:-apple-system,BlinkMacSystemFont,sans-serif");
      if (w.fontWeight === "bold" || w.fontBold) css.push("font-weight:700");
      if (w.fontItalic) css.push("font-style:italic");
      if (w.textColor) css.push("color:" + global.StradaLang.escHtml(String(w.textColor)));
      if (w.textAlign === "left" || w.textAlign === "center" || w.textAlign === "right") {
        css.push("text-align:" + w.textAlign);
        css.push("display:block");
        css.push("width:100%");
      }
      return css.join(";");
    }

    _renderWidgetMock(w) {
      const esc = global.StradaLang.escHtml;
      const text = esc(w.text || w.label || w.id);
      const lbl = w.label ? '<div style="font-size:11px;color:var(--text-dim);margin-bottom:3px;">' + esc(w.label) + "</div>" : "";
      const tyCss = this._typographyCss(w);
      const tyAttr = tyCss ? (' style="' + tyCss + '"') : "";
      switch (w.type) {
        case "label":
          return '<div class="mock-lbl ' + (w.style === "heading" ? "heading" : "") + '"' + tyAttr + ">" + text + "</div>";
        case "link":
          return '<div class="mock-link"' + tyAttr + ">🔗 " + text + "</div>";
        case "browser": {
          const burl = esc(w.url || "https://strada-lang.github.io");
          const hasHtml = String(w.html || "").trim() !== "";
          const bh = Math.max(90, Math.min(260, parseInt(w.height, 10) || 160));
          return lbl +
            '<div class="mock-browser" style="height:' + bh + 'px;">' +
            '<div class="mock-browser-bar"><span>← → ↻</span><span class="mock-browser-url">' + (hasHtml ? "html://inline" : burl) + '</span></div>' +
            '<div class="mock-browser-body">' + (hasHtml ? "Inline HTML Preview" : ("🌐 " + burl)) + "</div></div>";
        }
        case "image": {
          const alt = esc(w.alt || w.src || "Image Preview");
          return '<div class="mock-image">🖼 ' + alt + "</div>";
        }
        case "badge":
          return '<div><span class="mock-badge ' + esc(w.variant || "info") + '"' + tyAttr + ">" + text + "</span></div>";
        case "spinner":
          return '<div class="mock-spinner-row"><span class="mock-spinner' + (w.active !== 0 ? " spin" : "") + '"></span><span>' + esc(w.text || "Loading...") + "</span></div>";
        case "button":
          return '<div class="mock-btn ' + (w.style || "") + '"' + tyAttr + ">" + text + "</div>";
        case "togglebutton":
          return '<div class="mock-btn mock-toggle' + (w.checked ? " active" : "") + '"' + tyAttr + ">" + (w.checked ? "✓ " : "○ ") + text + "</div>";
        case "entry":
          return lbl + '<div class="mock-input"' + tyAttr + ">" + esc(w.value || w.placeholder || "Text entry...") + "</div>";
        case "password":
          return lbl + '<div class="mock-input"' + tyAttr + ">••••••••</div>";
        case "search":
          return lbl + '<div class="mock-input" style="display:flex;align-items:center;gap:6px;' + tyCss + '"><span>🔍</span><span>' + esc(w.value || w.placeholder || "Search...") + "</span></div>";
        case "combobox": {
          const opts = Array.isArray(w.options) ? w.options : String(w.options || "Option A,Option B").split(",");
          return lbl + '<div class="mock-input" style="display:flex;justify-content:space-between;' + tyCss + '"><span>' + esc(w.value || opts[0] || "Editable choice...") + "</span><span>⌄</span></div>";
        }
        case "listbox": {
          const items = Array.isArray(w.items) ? w.items : String(w.items || "Item 1,Item 2,Item 3").split(",").map((s) => s.trim()).filter(Boolean);
          return lbl + '<div class="mock-listbox">' + items.map((it, idx) => '<div class="mock-lb-row' + (idx === 0 ? " sel" : "") + '">' + esc(it) + "</div>").join("") + "</div>";
        }
        case "filepicker":
          return lbl + '<div style="display:flex;gap:6px;"><div class="mock-input" style="flex:1;">' + esc(w.value || "Select file...") + '</div><div class="mock-btn" style="padding:5px 10px;">' + esc(w.buttonText || "Browse...") + "</div></div>";
        case "fontpicker":
          return lbl + '<div class="mock-input" style="display:flex;justify-content:space-between;"><span>System Sans · 13pt</span><span>𝐹</span></div>';
        case "datetime":
          return lbl + '<div class="mock-input" style="display:flex;justify-content:space-between;"><span>🗓 ' + esc(w.value || "2026-01-01 09:30") + '</span><span style="font-size:11px;color:var(--text-faint);">DATE+TIME</span></div>';
        case "calendar":
          return lbl + '<div class="mock-calendar"><div class="mock-cal-hdr">📅 ' + esc(w.value || "2026-01-01") + '</div><div class="mock-cal-grid"><span>M</span><span>T</span><span>W</span><span>T</span><span>F</span><span>S</span><span>S</span><span class="sel">1</span><span>2</span><span>3</span><span>4</span><span>5</span><span>6</span><span>7</span></div></div>';
        case "timepicker":
          return lbl + '<div class="mock-input" style="display:flex;justify-content:space-between;align-items:center;"><span>⏰ ' + esc(w.value || w.placeholder || "09:30") + '</span><span style="color:var(--text-faint);font-size:11px;">HH:MM</span></div>';
        case "colorpicker": {
          const hex = /^#[0-9a-fA-F]{6}$/.test(String(w.value || "")) ? w.value : "#3b82f6";
          return lbl + '<div class="mock-input" style="display:flex;align-items:center;gap:8px;"><span class="mock-swatch" style="background:' + hex + ';"></span><span style="font-family:var(--font-mono);font-size:12px;">' + esc(hex) + "</span></div>";
        }
        case "group":
          return '<div class="mock-group"><div class="mock-group-title"' + tyAttr + ">" + text + '</div><div class="nested-container-children" style="font-size:12px;color:var(--text-dim);">' + esc(w.content || "Grouped content area") + "</div></div>";
        case "expander":
          return '<div class="mock-expander"><div class="mock-exp-hdr"' + tyAttr + ">" + (w.expanded ? "▾ " : "▸ ") + text + "</div>" + (w.expanded ? '<div class="nested-container-children" style="font-size:12px;color:var(--text-dim);padding-top:6px;">' + esc(w.content || "Collapsible details") + "</div>" : "") + "</div>";
        case "split":
          return '<div class="mock-split"><div class="mock-split-pane"><strong>' + esc(w.leftTitle || "Sidebar") + '</strong><div>' + esc(w.leftContent || "Navigation") + '</div></div><div class="mock-split-pane"><strong>' + esc(w.rightTitle || "Details") + '</strong><div>' + esc(w.rightContent || "Content") + "</div></div></div>";
        case "toolbar": {
          const items = Array.isArray(w.items) ? w.items : String(w.items || "New,Save,Export").split(",").map((s) => s.trim()).filter(Boolean);
          return '<div class="mock-toolbar">' + items.map((it) => '<span class="mock-tb-btn">' + esc(it) + "</span>").join("") + "</div>";
        }
        case "statusbar":
          return '<div class="mock-statusbar"' + tyAttr + ">" + esc(w.text || "Ready") + "</div>";
        case "spacer":
          return '<div class="mock-spacer" style="min-height:' + Math.max(14, parseInt(w.size, 10) || 24) + 'px;">↕ Spacer (' + (parseInt(w.size, 10) || 24) + "px)</div>";
        case "textarea":
          return lbl + '<div class="mock-input" style="min-height:54px;' + tyCss + '">' + esc(w.value || w.placeholder || "Multiline text...") + "</div>";
        case "checkbox":
          return '<div style="display:flex;align-items:center;gap:8px;font-size:13px;' + tyCss + '">' + (w.checked ? "☑" : "☐") + " <span>" + text + "</span></div>";
        case "switch":
          return '<div style="display:flex;justify-content:space-between;align-items:center;font-size:13px;' + tyCss + '"><span>' + text + '</span><span style="padding:2px 9px;border-radius:12px;background:' + (w.checked ? "var(--accent)" : "var(--surface-2)") + ';font-size:11px;">' + (w.checked ? "ON" : "OFF") + "</span></div>";
        case "slider":
          return lbl + '<input type="range" style="width:100%;pointer-events:none;" min="' + (w.min || 0) + '" max="' + (w.max || 100) + '" value="' + (w.value || 50) + '">';
        case "spinbox":
          return lbl + '<div class="mock-input" style="display:flex;justify-content:space-between;"><span>' + esc(String(w.value ?? 0)) + "</span><span>− / +</span></div>";
        case "progress":
          return '<progress style="width:100%;height:12px;" max="100" value="' + (w.value ?? 50) + '"></progress>';
        case "dropdown": {
          const opts = Array.isArray(w.options) ? w.options : String(w.options || "Option 1").split(",");
          return lbl + '<div class="mock-input" style="display:flex;justify-content:space-between;"><span>' + esc(opts[0] || "Select...") + "</span><span>▾</span></div>";
        }
        case "radio": {
          const opts = Array.isArray(w.options) ? w.options : String(w.options || "Option A,Option B").split(",");
          return '<div style="display:flex;gap:12px;flex-wrap:wrap;font-size:12.5px;">' +
            opts.map((o, i) => "<span>" + (i === 0 ? "◉ " : "○ ") + esc(o.trim()) + "</span>").join("") + "</div>";
        }
        case "separator":
          return '<hr style="border:0;border-top:1px solid var(--border-strong);margin:2px 0;">';
        case "canvas":
          return '<div class="mock-canvas">2D Drawing Canvas (' + esc(w.id) + ")</div>";
        case "tabs": {
          const tlist = Array.isArray(w.tabs) ? w.tabs : String(w.tabs || "Tab 1,Tab 2").split(",").map((s) => s.trim()).filter(Boolean);
          const clist = Array.isArray(w.tabContents) ? w.tabContents : String(w.tabContents || "").split("\n");
          const first = tlist.length ? tlist : ["Tab 1"];
          const selT = Math.min(first.length - 1, Math.max(0, Number(this._previewTabIdx[w.id]) || 0));
          return '<div class="mock-tabs"><div class="mock-tab-bar">' +
            first.map((t, i) => '<div class="mock-tab' + (i === selT ? " active" : "") + '" data-ti="' + i + '">' + esc(t) + "</div>").join("") +
            '</div><div class="mock-tab-body"><div class="nested-tab-children">' + esc(clist[selT] || (first[selT] + " page content")) + "</div></div></div>";
        }
        case "table": {
          const cols = Array.isArray(w.columns) ? w.columns : String(w.columns || "Name,Value").split(",").map((s) => s.trim()).filter(Boolean);
          const rows = Array.isArray(w.rows) ? w.rows : [["Item 1", "Ready"]];
          return lbl + '<table class="mock-table"><thead><tr>' +
            cols.map((c) => "<th>" + esc(c) + "</th>").join("") +
            "</tr></thead><tbody>" +
            rows.slice(0, 4).map((r) => {
              const cells = Array.isArray(r) ? r : String(r).split(",");
              return "<tr>" + cols.map((_, ci) => "<td>" + esc((cells[ci] ?? "").toString().trim()) + "</td>").join("") + "</tr>";
            }).join("") +
            "</tbody></table>";
        }
        case "grid": {
          const gcols = Math.max(1, Math.min(6, parseInt(w.columns, 10) || 3));
          const items = Array.isArray(w.items) ? w.items : String(w.items || "Cell 1,Cell 2,Cell 3").split(",").map((s) => s.trim()).filter(Boolean);
          return lbl + '<div class="mock-grid" style="grid-template-columns:repeat(' + gcols + ',1fr);">' +
            (items.length ? items : ["Cell 1", "Cell 2", "Cell 3"]).map((it) => '<div class="mock-grid-cell">' + esc(it) + "</div>").join("") +
            "</div>";
        }
        case "treeview": {
          const nodes = Array.isArray(w.nodes) && w.nodes.length
            ? w.nodes
            : [{ id: "root", parent: "", label: "Workspace" }, { id: "src", parent: "root", label: "src" }, { id: "main", parent: "src", label: "main.strada" }];
          const byId = {};
          const hasChild = {};
          nodes.forEach((n) => {
            if (n && n.id) {
              byId[n.id] = n;
              if (n.parent) hasChild[n.parent] = true;
            }
          });
          const depthOf = (n) => {
            let d = 0, cur = n;
            const seen = new Set();
            while (cur && cur.parent && byId[cur.parent] && !seen.has(cur.parent) && d < 5) {
              seen.add(cur.parent);
              d += 1;
              cur = byId[cur.parent];
            }
            return d;
          };
          return lbl + '<div class="mock-listbox" style="padding:4px 6px;">' +
            nodes.map((n) => {
              const d = depthOf(n);
              const ic = hasChild[n.id] ? "▾ " : "• ";
              return '<div class="mock-listbox-item" style="padding-left:' + (6 + d * 14) + 'px;">' + ic + esc(n.label || n.id || "Node") + "</div>";
            }).join("") + "</div>";
        }
        default:
          return "<div>" + esc(w.type) + "</div>";
      }
    }

    _renderInspector() {
      const pane = document.getElementById("des-inspector-body");
      if (this.inspectorMode === "menu") {
        this._renderMenuInspector(pane);
        return;
      }
      if (this.inspectorMode === "contextmenu") {
        this._renderContextMenuInspector(pane);
        return;
      }
      const esc = global.StradaLang.escHtml;
      const layout = this.form.layout || "vertical";
      const formEvs = (this.form.events && typeof this.form.events === "object") ? this.form.events : {};
      const formRClickVal = String(formEvs.onRightClick || "").trim();
      const formRClickBound = formRClickVal !== "";
      const ctxItems = Array.isArray(this.form.contextMenu) ? this.form.contextMenu : [];
      const formBtns = Array.isArray(this.form.widgets)
        ? this.form.widgets.filter((bw) => bw && bw.type === "button" && bw.id)
        : [];
      const curAcc = String(this.form.acceptButton || "");
      const curCan = String(this.form.cancelButton || "");
      const accOpts = '<option value=""' + (!curAcc ? " selected" : "") + ">(None)</option>" +
        formBtns.map((bw) => '<option value="' + esc(bw.id) + '"' + (curAcc === bw.id ? " selected" : "") + ">" + esc(bw.id + (bw.text ? " — " + bw.text : "")) + "</option>").join("");
      const canOpts = '<option value=""' + (!curCan ? " selected" : "") + ">(None)</option>" +
        formBtns.map((bw) => '<option value="' + esc(bw.id) + '"' + (curCan === bw.id ? " selected" : "") + ">" + esc(bw.id + (bw.text ? " — " + bw.text : "")) + "</option>").join("");
      const startPos = String(this.form.startPosition || "default");
      const isResiz = !(this.form.resizable === 0 || this.form.resizable === false);
      let html =
        '<div class="prop-group">' +
        '<div style="font-size:11px;font-weight:700;color:var(--teal);text-transform:uppercase;">Form Layout &amp; Properties</div>' +
        '<div class="prop-row"><label>Window Title</label><input id="fp-title" value="' + esc(this.form.title || "") + '"></div>' +
        '<div class="prop-row"><label>Layout Mode</label><select id="fp-layout">' +
        '<option value="vertical"' + (layout === "vertical" ? " selected" : "") + ">Vertical Stack</option>" +
        '<option value="grid2"' + (layout === "grid2" ? " selected" : "") + ">2-Column Grid</option>" +
        '<option value="grid3"' + (layout === "grid3" ? " selected" : "") + ">3-Column Grid</option>" +
        '<option value="horizontal"' + (layout === "horizontal" ? " selected" : "") + ">Horizontal Row</option>" +
        "</select></div>" +
        '<div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;">' +
        '<div class="prop-row"><label>Width</label><input id="fp-w" type="number" value="' + (this.form.width || 520) + '"></div>' +
        '<div class="prop-row"><label>Height</label><input id="fp-h" type="number" value="' + (this.form.height || 440) + '"></div>' +
        "</div>" +
        '<div class="prop-row"><label>Padding / Spacing</label><input id="fp-pad" type="number" value="' + (this.form.padding ?? 16) + '"></div>' +
        '<div style="display:flex;gap:12px;align-items:center;font-size:12px;">' +
        '<label><input id="fp-fullscreen" type="checkbox"' + (this.form.fullscreen ? " checked" : "") + "> Start Fullscreen</label>" +
        '<label><input id="fp-resizable" type="checkbox"' + (isResiz ? " checked" : "") + "> Resizable</label>" +
        "</div>" +
        '<div class="prop-row"><label>Start Position</label><select id="fp-startpos">' +
        '<option value="default"' + (startPos === "default" ? " selected" : "") + ">OS Default</option>" +
        '<option value="center"' + (startPos === "center" ? " selected" : "") + ">Center Screen</option>" +
        "</select></div>" +
        '<div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;">' +
        '<div class="prop-row"><label>Accept Button (Enter)</label><select id="fp-acceptbtn">' + accOpts + "</select></div>" +
        '<div class="prop-row"><label>Cancel Button (Esc)</label><select id="fp-cancelbtn">' + canOpts + "</select></div>" +
        "</div>" +
        '<div style="border-top:1px solid var(--border);margin-top:4px;padding-top:6px;">' +
        '<div style="font-size:10.5px;font-weight:700;color:var(--accent);text-transform:uppercase;margin-bottom:4px;">Right-Click &amp; Context Menu</div>' +
        '<div class="prop-row"><label><input id="fp-no-ctx" type="checkbox"' + (this.form.disableDefaultContextMenu ? " checked" : "") + "> Suppress default OS/browser right-click menu</label></div>" +
        '<div class="ev-grid-row' + (formRClickBound ? " bound" : "") + '">' +
        '<div class="ev-grid-meta"><span class="ev-grid-name">' + (formRClickBound ? "● " : "○ ") + 'Form.onRightClick</span>' +
        '<span class="ev-grid-fn">' + (formRClickBound ? esc(formRClickVal) : "Dialog background right-click") + "</span></div>" +
        '<div class="ev-grid-btns">' +
        '<button type="button" id="fp-ev-rclick-jump" class="tb-btn" style="padding:2px 7px;font-size:10px;">' + (formRClickBound ? "Edit ↗" : "+ Code ↗") + "</button>" +
        (formRClickBound ? '<button type="button" id="fp-ev-rclick-del" class="icon-btn" title="Unbind Form Right-Click">✕</button>' : "") +
        "</div></div>" +
        '<button type="button" id="fp-edit-ctxmenu" class="tb-btn" style="width:100%;justify-content:center;margin-top:4px;font-size:11px;">▤ Edit Popup Context Menu (' + ctxItems.length + " item" + (ctxItems.length === 1 ? "" : "s") + ")</button>" +
        "</div>" +
        '<div style="border-top:1px solid var(--border);margin-top:6px;padding-top:6px;">' +
        '<div style="font-size:10.5px;font-weight:700;color:var(--teal);text-transform:uppercase;margin-bottom:4px;">⚡ Form Lifecycle Events</div>';
      FORM_EVENT_SPECS.forEach((fsp) => {
        const fval = String(formEvs[fsp.key] || "").trim();
        const fbound = fval !== "";
        html +=
          '<div class="ev-grid-row' + (fbound ? " bound" : "") + '" style="margin-bottom:4px;">' +
          '<div class="ev-grid-meta"><span class="ev-grid-name">' + (fbound ? "● " : "○ ") + "Form." + esc(fsp.key) + "</span>" +
          '<span class="ev-grid-fn">' + (fbound ? esc(fval) : esc(fsp.label)) + "</span></div>" +
          '<div class="ev-grid-btns">' +
          '<button type="button" class="tb-btn fp-ev-jump" data-ev="' + esc(fsp.key) + '" style="padding:2px 7px;font-size:10px;">' + (fbound ? "Edit ↗" : "+ Code ↗") + "</button>" +
          (fbound ? '<button type="button" class="icon-btn fp-ev-del" data-ev="' + esc(fsp.key) + '" title="Unbind Form Event">✕</button>' : "") +
          "</div></div>";
      });
      html += "</div></div>";

      const w = this.form.widgets[this.selectedIndex];
      if (w) {
        if (!w.events || typeof w.events !== "object") w.events = {};
        if (w.onClick && !w.events.onClick) w.events.onClick = w.onClick;

        const optsStr = Array.isArray(w.options) ? w.options.join(", ") : (w.options || "");
        html +=
          '<div class="prop-group">' +
          '<div style="display:flex;justify-content:space-between;align-items:center;">' +
          '<span style="font-size:11px;font-weight:700;color:var(--accent);text-transform:uppercase;">Widget: ' + esc(w.type) + "</span>" +
          '<button type="button" id="wp-edit-def" class="tb-btn" style="padding:2px 7px;font-size:10.5px;">{ } Edit Code</button>' +
          "</div>" +
          '<div class="prop-row"><label>ID / Variable Name</label>' +
          '<div style="display:flex;gap:4px;align-items:center;">' +
          '<input id="wp-id" value="' + esc(w.id || "") + '" style="flex:1;">' +
          '<button type="button" id="wp-id-rename" class="tb-btn" title="Safely rename widget ID across form & Handlers file" style="padding:3px 7px;font-size:10.5px;">Rename…</button>' +
          "</div></div>" +
          '<div style="display:grid;grid-template-columns:1fr auto;gap:6px;align-items:end;">' +
          '<div class="prop-row"><label>Horizontal Row Group (optional)</label><input id="wp-rg" placeholder="e.g. actions" value="' + esc(w.rowGroup || "") + '"></div>' +
          '<div class="prop-row" style="padding-bottom:5px;"><label><input id="wp-exp" type="checkbox"' + (w.expand ? " checked" : "") + "> Fill</label></div>" +
          "</div>";
        const tabParents = this.form.widgets.filter((tw) => tw.type === "tabs" && tw.id !== w.id);
        if (w.type !== "tabs" && tabParents.length > 0) {
          const curLoc = w.tabParent ? (w.tabParent + "::" + (parseInt(w.tabPage, 10) || 0)) : "";
          let optsHtml = '<option value=""' + (!curLoc ? " selected" : "") + ">Root Form</option>";
          tabParents.forEach((tp) => {
            const pnames = Array.isArray(tp.tabs) ? tp.tabs : String(tp.tabs || "General,Details").split(",").map((s) => s.trim()).filter(Boolean);
            (pnames.length ? pnames : ["Tab 1"]).forEach((pn, pi) => {
              const vkey = tp.id + "::" + pi;
              optsHtml += '<option value="' + esc(vkey) + '"' + (curLoc === vkey ? " selected" : "") + ">" + esc(tp.id + " → " + pn) + "</option>";
            });
          });
          html += '<div class="prop-row"><label>Container / Tab Page</label><select id="wp-tab-loc">' + optsHtml + "</select></div>";
        }
        const containerParents = this.form.widgets.filter((cw) => (cw.type === "group" || cw.type === "expander") && cw.id !== w.id);
        if (w.type !== "group" && w.type !== "expander" && w.type !== "tabs" && containerParents.length > 0) {
          const curCp = String(w.containerParent || "");
          let cpOpts = '<option value=""' + (!curCp ? " selected" : "") + ">None (Root / Tab)</option>";
          containerParents.forEach((cw) => {
            cpOpts += '<option value="' + esc(cw.id) + '"' + (curCp === cw.id ? " selected" : "") + ">" + esc(cw.id + " (" + cw.type + ")") + "</option>";
          });
          html += '<div class="prop-row"><label>Group / Expander Parent</label><select id="wp-container-loc">' + cpOpts + "</select></div>";
        }
        const wCtxArr = Array.isArray(w.contextMenu) ? w.contextMenu : [];
        html +=
          '<div class="prop-row"><label>Tooltip (Hover Hint)</label><input id="wp-tooltip" placeholder="Optional hover tooltip..." value="' + esc(w.tooltip || "") + '"></div>' +
          '<div style="display:flex;gap:12px;align-items:center;font-size:12px;">' +
          '<label><input id="wp-enabled" type="checkbox"' + (w.enabled === 0 || w.enabled === false ? "" : " checked") + '> Enabled</label>' +
          '<label><input id="wp-visible" type="checkbox"' + (w.visible === 0 || w.visible === false ? "" : " checked") + '> Visible</label>' +
          "</div>" +
          '<button type="button" id="wp-edit-ctxmenu" class="tb-btn" style="width:100%;justify-content:center;font-size:11px;margin-top:4px;">▤ Widget Context Menu (' + wCtxArr.length + " item" + (wCtxArr.length === 1 ? "" : "s") + ")</button>";
        if (layout === "grid2" || layout === "grid3") {
          const maxSp = layout === "grid3" ? 3 : 2;
          const sp = Math.min(maxSp, Math.max(1, parseInt(w.colSpan, 10) || 1));
          html += '<div class="prop-row"><label>Grid Column Span</label><select id="wp-cspan">' +
            '<option value="1"' + (sp === 1 ? " selected" : "") + ">1 Column</option>" +
            '<option value="2"' + (sp === 2 ? " selected" : "") + ">2 Columns</option>" +
            (maxSp >= 3 ? ('<option value="3"' + (sp === 3 ? " selected" : "") + ">3 Columns (Full Row)</option>") : "") +
            "</select></div>";
        }
        if (["label", "button", "checkbox", "switch", "link", "group", "badge", "spinner", "togglebutton", "expander", "statusbar"].includes(w.type)) {
          html += '<div class="prop-row"><label>Text</label><input id="wp-text" value="' + esc(w.text || "") + '"></div>';
        }
        if (["entry", "password", "search", "textarea", "slider", "spinbox", "dropdown", "combobox", "listbox", "table", "grid", "calendar", "timepicker", "datetime", "colorpicker", "filepicker", "fontpicker", "browser"].includes(w.type)) {
          html += '<div class="prop-row"><label>Label</label><input id="wp-label" value="' + esc(w.label || "") + '"></div>';
        }
        if (w.type === "image") {
          html += '<div class="prop-row"><label>Image File Path / URL</label><input id="wp-src" placeholder="/path/to/logo.png" value="' + esc(w.src || "") + '"></div>';
          html += '<div class="prop-row"><label>Alt / Fallback Label</label><input id="wp-alt" value="' + esc(w.alt || "") + '"></div>';
        }
        if (w.type === "badge") {
          html += '<div class="prop-row"><label>Badge Variant</label><select id="wp-variant">' +
            '<option value="info"' + ((w.variant || "info") === "info" ? " selected" : "") + ">Info (Blue)</option>" +
            '<option value="success"' + (w.variant === "success" ? " selected" : "") + ">Success (Green)</option>" +
            '<option value="warning"' + (w.variant === "warning" ? " selected" : "") + ">Warning (Amber)</option>" +
            '<option value="error"' + (w.variant === "error" ? " selected" : "") + ">Error (Red)</option>" +
            "</select></div>";
        }
        if (w.type === "timer") {
          html += '<div class="prop-row"><label>Interval (ms, min 20)</label><input id="wp-interval" type="number" min="20" max="3600000" value="' + (w.interval ?? 1000) + '"></div>';
        }
        if (w.type === "spinner") {
          html += '<div class="prop-row"><label><input id="wp-spin-act" type="checkbox"' + (w.active !== 0 ? " checked" : "") + '> Spinning initially</label></div>';
        }
        if (w.type === "filepicker") {
          html += '<div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;">' +
            '<div class="prop-row"><label>Dialog Mode</label><select id="wp-fpmode">' +
            '<option value="open"' + ((w.mode || "open") === "open" ? " selected" : "") + ">Open File</option>" +
            '<option value="save"' + (w.mode === "save" ? " selected" : "") + ">Save File</option>" +
            '<option value="folder"' + (w.mode === "folder" ? " selected" : "") + ">Select Folder</option>" +
            "</select></div>" +
            '<div class="prop-row"><label>Button Text</label><input id="wp-fpbtn" value="' + esc(w.buttonText || "Browse...") + '"></div>' +
            "</div>";
        }
        if (w.type === "link" || w.type === "browser") {
          html += '<div class="prop-row"><label>Target URL</label><input id="wp-url" value="' + esc(w.url || "https://strada-lang.github.io") + '"></div>';
        }
        if (w.type === "browser") {
          html += '<div class="prop-row"><label>Height (px)</label><input id="wp-bheight" type="number" min="80" max="1200" value="' + (w.height ?? 280) + '"></div>';
          html += '<div class="prop-row"><label>Inline HTML (overrides URL if set)</label><textarea id="wp-bhtml" rows="3" placeholder="<h1>Hello</h1>">' + esc(w.html || "") + "</textarea></div>";
        }
        if (w.type === "group" || w.type === "expander") {
          html += '<div class="prop-row"><label>Body Content</label><input id="wp-content" value="' + esc(w.content || "Content area") + '"></div>';
        }
        if (w.type === "expander") {
          html += '<div class="prop-row"><label><input id="wp-exp-init" type="checkbox"' + (w.expanded ? " checked" : "") + '> Expanded initially</label></div>';
        }
        if (w.type === "split") {
          html += '<div class="prop-row"><label>Left Title</label><input id="wp-spl-lt" value="' + esc(w.leftTitle || "Sidebar") + '"></div>';
          html += '<div class="prop-row"><label>Left Content</label><input id="wp-spl-lc" value="' + esc(w.leftContent || "Navigation") + '"></div>';
          html += '<div class="prop-row"><label>Right Title</label><input id="wp-spl-rt" value="' + esc(w.rightTitle || "Details") + '"></div>';
          html += '<div class="prop-row"><label>Right Content</label><input id="wp-spl-rc" value="' + esc(w.rightContent || "Inspector / Content") + '"></div>';
          html += '<div class="prop-row"><label>Divider Position (px)</label><input id="wp-spl-pos" type="number" min="40" max="600" value="' + (w.position ?? 180) + '"></div>';
        }
        if (w.type === "listbox" || w.type === "toolbar") {
          const liStr = Array.isArray(w.items) ? w.items.join(", ") : (w.items || "Item 1, Item 2");
          html += '<div class="prop-row"><label>' + (w.type === "toolbar" ? "Toolbar Buttons" : "List Items") + ' (comma-separated)</label><textarea id="wp-grid-items" rows="3">' + esc(liStr) + "</textarea></div>";
        }
        if (w.type === "spacer") {
          html += '<div class="prop-row"><label>Height (px)</label><input id="wp-sp-sz" type="number" min="4" max="300" value="' + (w.size ?? 24) + '"></div>';
        }
        if (w.type === "tabs") {
          const tabsStr = Array.isArray(w.tabs) ? w.tabs.join(", ") : (w.tabs || "General, Details");
          const tabBodyStr = Array.isArray(w.tabContents) ? w.tabContents.join("\n") : (w.tabContents || "");
          html += '<div class="prop-row"><label>Tab Titles (comma-separated)</label><input id="wp-tabs" value="' + esc(tabsStr) + '"></div>';
          html += '<div class="prop-row"><label>Tab Contents (one per line)</label><textarea id="wp-tab-contents" rows="3">' + esc(tabBodyStr) + "</textarea></div>";
        }
        if (w.type === "table") {
          const colsStr = Array.isArray(w.columns) ? w.columns.join(", ") : (w.columns || "Name, Role");
          const rowsStr = Array.isArray(w.rows) ? w.rows.map((r) => Array.isArray(r) ? r.join(", ") : String(r)).join("\n") : (w.rows || "");
          html += '<div class="prop-row"><label>Columns (comma-separated)</label><input id="wp-cols" value="' + esc(colsStr) + '"></div>';
          html += '<div class="prop-row"><label>Rows (one CSV line per row)</label><textarea id="wp-rows" rows="3">' + esc(rowsStr) + "</textarea></div>";
          html += '<div class="prop-row"><label><input id="wp-editable" type="checkbox"' + (w.editable ? " checked" : "") + "> Editable cells (libui)</label></div>";
        }
        if (w.type === "grid") {
          const itemsStr = Array.isArray(w.items) ? w.items.join(", ") : (w.items || "Cell 1, Cell 2, Cell 3");
          html += '<div class="prop-row"><label>Grid Columns</label><input id="wp-grid-cols" type="number" min="1" max="8" value="' + (w.columns ?? 3) + '"></div>';
          html += '<div class="prop-row"><label>Cell Items (comma-separated)</label><textarea id="wp-grid-items" rows="3">' + esc(itemsStr) + "</textarea></div>";
        }
        if (w.type === "treeview") {
          const nodesArr = Array.isArray(w.nodes) ? w.nodes : [];
          const nodesStr = nodesArr.map((n) => (n.id || "") + "|" + (n.parent || "") + "|" + (n.label || "")).join("\n");
          html += '<div class="prop-row"><label>Tree Nodes (one per line: id|parent|label)</label><textarea id="wp-tree-nodes" rows="4" placeholder="root||Workspace&#10;src|root|src">' + esc(nodesStr) + "</textarea></div>";
        }
        if (w.type === "entry" || w.type === "password" || w.type === "search" || w.type === "textarea" || w.type === "timepicker") {
          html += '<div class="prop-row"><label>Placeholder</label><input id="wp-ph" value="' + esc(w.placeholder || "") + '"></div>';
        }
        if (w.type === "colorpicker") {
          const chex = /^#[0-9a-fA-F]{6}$/.test(String(w.value || "")) ? w.value : "#3b82f6";
          html += '<div class="prop-row"><label>Initial Color</label><input id="wp-val" type="color" value="' + esc(chex) + '"></div>';
        } else if (["entry", "search", "textarea", "slider", "spinbox", "progress", "calendar", "timepicker", "datetime", "combobox", "filepicker"].includes(w.type)) {
          const lblVal = w.type === "calendar" ? "Initial Date (YYYY-MM-DD)" : (w.type === "timepicker" ? "Initial Time (HH:MM)" : (w.type === "datetime" ? "Initial Date & Time" : "Initial Value"));
          html += '<div class="prop-row"><label>' + lblVal + '</label><input id="wp-val" value="' + esc(String(w.value ?? "")) + '"></div>';
        }
        if (w.type === "slider" || w.type === "spinbox") {
          html +=
            '<div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;">' +
            '<div class="prop-row"><label>Min</label><input id="wp-min" type="number" value="' + (w.min ?? 0) + '"></div>' +
            '<div class="prop-row"><label>Max</label><input id="wp-max" type="number" value="' + (w.max ?? 100) + '"></div>' +
            "</div>";
        }
        if (w.type === "dropdown" || w.type === "combobox" || w.type === "radio") {
          html += '<div class="prop-row"><label>Options (comma-separated)</label><input id="wp-opts" value="' + esc(optsStr) + '"></div>';
        }
        if (w.type === "checkbox" || w.type === "switch" || w.type === "togglebutton") {
          html += '<div class="prop-row"><label><input id="wp-chk" type="checkbox"' + (w.checked ? " checked" : "") + "> Checked initially</label></div>";
        }
        if (w.type === "button" || w.type === "label") {
          html +=
            '<div class="prop-row"><label>Style</label><select id="wp-style">' +
            '<option value="default"' + (w.style === "default" ? " selected" : "") + ">Default</option>" +
            '<option value="primary"' + (w.style === "primary" ? " selected" : "") + ">Primary</option>" +
            '<option value="heading"' + (w.style === "heading" ? " selected" : "") + ">Heading</option>" +
            '<option value="destructive"' + (w.style === "destructive" ? " selected" : "") + ">Destructive</option>" +
            "</select></div>";
        }
        html += "</div>";

        if (["label", "button", "entry", "password", "search", "textarea", "checkbox", "switch", "link", "group", "badge", "combobox", "togglebutton", "expander", "statusbar"].includes(w.type)) {
          const colVal = /^#[0-9a-fA-F]{6}$/.test(String(w.textColor || "")) ? w.textColor : "#f8fafc";
          html +=
            '<div class="prop-group">' +
            '<div style="font-size:11px;font-weight:700;color:var(--accent);text-transform:uppercase;">Typography &amp; Text Style</div>' +
            '<div style="display:grid;grid-template-columns:1fr 78px;gap:6px;">' +
            '<div class="prop-row"><label>Font Family</label><select id="wp-ffam">' +
            '<option value=""' + (!w.fontFamily ? " selected" : "") + ">Default</option>" +
            '<option value="sans-serif"' + (w.fontFamily === "sans-serif" ? " selected" : "") + ">Sans-Serif</option>" +
            '<option value="serif"' + (w.fontFamily === "serif" ? " selected" : "") + ">Serif</option>" +
            '<option value="monospace"' + (w.fontFamily === "monospace" ? " selected" : "") + ">Monospace</option>" +
            "</select></div>" +
            '<div class="prop-row"><label>Size (px)</label><input id="wp-fsz" type="number" min="8" max="72" placeholder="Auto" value="' + (w.fontSize ? esc(String(w.fontSize)) : "") + '"></div>' +
            "</div>" +
            '<div style="display:flex;gap:12px;align-items:center;font-size:12px;">' +
            '<label><input id="wp-fbold" type="checkbox"' + (w.fontWeight === "bold" ? " checked" : "") + '> <strong>Bold</strong></label>' +
            '<label><input id="wp-fital" type="checkbox"' + (w.fontItalic ? " checked" : "") + '> <em>Italic</em></label>' +
            "</div>" +
            '<div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;align-items:end;">' +
            '<div class="prop-row"><label>Text Color</label><div style="display:flex;gap:4px;align-items:center;">' +
            '<input id="wp-fcol" type="color" value="' + esc(colVal) + '" style="flex:1;height:28px;padding:1px;">' +
            '<button type="button" id="wp-fcol-clear" class="icon-btn" title="Reset Color">↺</button>' +
            "</div></div>" +
            '<div class="prop-row"><label>Alignment</label><select id="wp-falign">' +
            '<option value=""' + (!w.textAlign ? " selected" : "") + ">Default</option>" +
            '<option value="left"' + (w.textAlign === "left" ? " selected" : "") + ">Left</option>" +
            '<option value="center"' + (w.textAlign === "center" ? " selected" : "") + ">Center</option>" +
            '<option value="right"' + (w.textAlign === "right" ? " selected" : "") + ">Right</option>" +
            "</select></div>" +
            "</div></div>";
        }

        if (["table", "dropdown", "listbox", "treeview"].includes(w.type)) {
          const db = (w.dataBinding && typeof w.dataBinding === "object") ? w.dataBinding : {};
          const dbAuto = db.autoLoad !== undefined ? !!db.autoLoad : true;
          html +=
            '<div class="prop-group">' +
            '<div style="display:flex;justify-content:space-between;align-items:center;">' +
            '<span style="font-size:11px;font-weight:700;color:var(--teal);text-transform:uppercase;">SQLite Data Binding</span>' +
            '<button type="button" id="wp-db-scan" class="tb-btn" style="padding:2px 7px;font-size:10px;">Scan DBs</button>' +
            "</div>" +
            '<div class="prop-row"><label>SQLite Database Path</label><input id="wp-db-path" placeholder="e.g. data/app.db" value="' + esc(db.db || "") + '"></div>' +
            '<div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;">' +
            '<div class="prop-row"><label>Table Name</label><input id="wp-db-table" placeholder="users" value="' + esc(db.table || "") + '"></div>' +
            '<div class="prop-row"><label>Label Column</label><input id="wp-db-col" placeholder="name" value="' + esc(db.column || "") + '"></div>' +
            "</div>" +
            '<div class="prop-row"><label>Custom SQL Query (optional)</label><textarea id="wp-db-query" rows="2" placeholder="SELECT id, name FROM users ORDER BY name;">' + esc(db.query || "") + "</textarea></div>" +
            '<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">' +
            '<label style="font-size:11.5px;"><input id="wp-db-auto" type="checkbox"' + (dbAuto ? " checked" : "") + "> Auto-load on form open</label>" +
            '<button type="button" id="wp-db-gen" class="tb-btn" style="padding:2px 7px;font-size:10px;">+ Load Handler ↗</button>' +
            "</div>" +
            "</div>";
        }

        // Visual Studio ⚡ Events Grid — every click jumps directly into the Full Strada Editor
        html += '<div class="prop-group">' +
          '<div style="font-size:11px;font-weight:700;color:var(--teal);text-transform:uppercase;">⚡ Events (Full Editor)</div>' +
          '<div style="font-size:10.5px;color:var(--text-faint);margin-bottom:2px;">Double-click widget or click an event to edit its Strada handler with autocomplete &amp; hints.</div>';

        const evSpecsForWidget = w.type === "timer"
          ? EVENT_SPECS.filter((s) => s.key === "onTick")
          : EVENT_SPECS.filter((s) => s.key !== "onTick");
        evSpecsForWidget.forEach((spec) => {
          const val = String((w.events && w.events[spec.key]) || "").trim();
          const bound = val !== "";
          html +=
            '<div class="ev-grid-row' + (bound ? " bound" : "") + '">' +
            '<div class="ev-grid-meta">' +
            '<span class="ev-grid-name">' + (bound ? "● " : "○ ") + esc(spec.key) + "</span>" +
            '<span class="ev-grid-fn">' + (bound ? esc(val) : esc(spec.label)) + "</span>" +
            "</div>" +
            '<div class="ev-grid-btns">' +
            '<button type="button" class="tb-btn wp-ev-jump" data-ev="' + esc(spec.key) + '" style="padding:2px 7px;font-size:10px;">' + (bound ? "Edit ↗" : "+ Code ↗") + "</button>" +
            (bound ? '<button type="button" class="icon-btn wp-ev-del" data-ev="' + esc(spec.key) + '" title="Unbind Event">✕</button>' : "") +
            "</div></div>";
        });
        html += "</div>";
      }

      pane.innerHTML = html;

      const bind = (id, fn) => {
        const el = document.getElementById(id);
        if (el) el.addEventListener("input", fn);
      };
      bind("fp-title", (e) => { this.form.title = e.target.value; this._changed({ keepInspector: true }); });
      const fpLayout = document.getElementById("fp-layout");
      if (fpLayout) fpLayout.addEventListener("change", (e) => { this.form.layout = e.target.value; this._changed(); });
      bind("fp-w", (e) => { this.form.width = parseInt(e.target.value, 10) || 400; this._changed({ keepInspector: true }); });
      bind("fp-h", (e) => { this.form.height = parseInt(e.target.value, 10) || 300; this._changed({ keepInspector: true }); });
      bind("fp-pad", (e) => { this.form.padding = parseInt(e.target.value, 10) || 0; this._changed({ keepInspector: true }); });
      const fpFs = document.getElementById("fp-fullscreen");
      if (fpFs) fpFs.addEventListener("change", (e) => { this.form.fullscreen = e.target.checked ? 1 : 0; this._changed(); });
      const fpResiz = document.getElementById("fp-resizable");
      if (fpResiz) fpResiz.addEventListener("change", (e) => { this.form.resizable = e.target.checked ? 1 : 0; this._changed(); });
      const fpPos = document.getElementById("fp-startpos");
      if (fpPos) fpPos.addEventListener("change", (e) => { this.form.startPosition = e.target.value; this._changed(); });
      const fpAcc = document.getElementById("fp-acceptbtn");
      if (fpAcc) fpAcc.addEventListener("change", (e) => { this.form.acceptButton = e.target.value; this._changed(); });
      const fpCan = document.getElementById("fp-cancelbtn");
      if (fpCan) fpCan.addEventListener("change", (e) => { this.form.cancelButton = e.target.value; this._changed(); });
      const fpNoCtx = document.getElementById("fp-no-ctx");
      if (fpNoCtx) fpNoCtx.addEventListener("change", (e) => { this.form.disableDefaultContextMenu = e.target.checked ? 1 : 0; this._changed(); });
      const fpRcJump = document.getElementById("fp-ev-rclick-jump");
      if (fpRcJump) fpRcJump.addEventListener("click", () => this.openHandlerForFormEvent("onRightClick"));
      const fpRcDel = document.getElementById("fp-ev-rclick-del");
      if (fpRcDel) fpRcDel.addEventListener("click", () => {
        if (this.form.events) delete this.form.events.onRightClick;
        this._changed();
      });
      pane.querySelectorAll(".fp-ev-jump").forEach((b) => {
        b.addEventListener("click", () => this.openHandlerForFormEvent(b.dataset.ev));
      });
      pane.querySelectorAll(".fp-ev-del").forEach((btn) => {
        btn.addEventListener("click", () => {
          if (this.form.events) delete this.form.events[btn.dataset.ev];
          this._changed();
        });
      });
      const fpEditCtx = document.getElementById("fp-edit-ctxmenu");
      if (fpEditCtx) fpEditCtx.addEventListener("click", () => { this._ctxTarget = "form"; this.inspectorMode = "contextmenu"; this.selectedContextMenuItemIndex = 0; this.render(); });

      if (w) {
        const defBtn = document.getElementById("wp-edit-def");
        if (defBtn) defBtn.addEventListener("click", () => this.openHandlerForWidget(w, defaultEventForType(w.type)));
        bind("wp-id", (e) => {
          const oldId = w.id;
          w.id = e.target.value;
          if (w.type === "tabs" && oldId) {
            this.form.widgets.forEach((cw) => { if (cw.tabParent === oldId) cw.tabParent = w.id; });
          }
          if ((w.type === "group" || w.type === "expander") && oldId) {
            this.form.widgets.forEach((cw) => { if (cw.containerParent === oldId) cw.containerParent = w.id; });
          }
          this._changed({ keepInspector: true });
        });
        const renBtn = document.getElementById("wp-id-rename");
        if (renBtn) renBtn.addEventListener("click", () => {
          const oldId = String(w.id || "").trim();
          if (!oldId) return;
          const next = window.prompt("Rename widget ID across form & handlers:", oldId);
          if (next === null) return;
          const clean = String(next).trim();
          if (!clean || clean === oldId) return;
          if (this.hooks && typeof this.hooks.onRenameWidget === "function") {
            this.hooks.onRenameWidget(this.form, w, oldId, clean);
          } else {
            w.id = clean;
            this._changed();
          }
        });
        bind("wp-rg", (e) => { w.rowGroup = e.target.value; this._changed({ keepInspector: true }); });
        const expEl = document.getElementById("wp-exp");
        if (expEl) expEl.addEventListener("change", (e) => { w.expand = e.target.checked ? 1 : 0; this._changed(); });
        const tabLocEl = document.getElementById("wp-tab-loc");
        if (tabLocEl) tabLocEl.addEventListener("change", (e) => {
          const v = e.target.value;
          if (!v) { delete w.tabParent; delete w.tabPage; }
          else {
            const sep = v.lastIndexOf("::");
            w.tabParent = v.slice(0, sep);
            w.tabPage = parseInt(v.slice(sep + 2), 10) || 0;
            delete w.containerParent;
          }
          this._changed();
        });
        const cpEl = document.getElementById("wp-container-loc");
        if (cpEl) cpEl.addEventListener("change", (e) => {
          const v = e.target.value;
          if (!v) { delete w.containerParent; }
          else {
            w.containerParent = v;
            delete w.tabParent;
            delete w.tabPage;
          }
          this._changed();
        });
        bind("wp-tooltip", (e) => { w.tooltip = e.target.value; this._changed({ keepInspector: true }); });
        const enEl = document.getElementById("wp-enabled");
        if (enEl) enEl.addEventListener("change", (e) => { if (e.target.checked) delete w.enabled; else w.enabled = 0; this._changed(); });
        const visEl = document.getElementById("wp-visible");
        if (visEl) visEl.addEventListener("change", (e) => { if (e.target.checked) delete w.visible; else w.visible = 0; this._changed(); });
        const wCtxBtn = document.getElementById("wp-edit-ctxmenu");
        if (wCtxBtn) wCtxBtn.addEventListener("click", () => {
          this._ctxTarget = w.id || "form";
          this.inspectorMode = "contextmenu";
          this.selectedContextMenuItemIndex = 0;
          this.render();
        });
        const csEl = document.getElementById("wp-cspan");
        if (csEl) csEl.addEventListener("change", (e) => { w.colSpan = parseInt(e.target.value, 10) || 1; this._changed(); });
        bind("wp-text", (e) => { w.text = e.target.value; this._changed({ keepInspector: true }); });
        bind("wp-label", (e) => { w.label = e.target.value; this._changed({ keepInspector: true }); });
        bind("wp-url", (e) => { w.url = e.target.value; this._changed({ keepInspector: true }); });
        bind("wp-bheight", (e) => { w.height = Math.max(80, parseInt(e.target.value, 10) || 280); this._changed({ keepInspector: true }); });
        bind("wp-bhtml", (e) => { w.html = e.target.value; this._changed({ keepInspector: true }); });
        bind("wp-content", (e) => { w.content = e.target.value; this._changed({ keepInspector: true }); });
        bind("wp-src", (e) => { w.src = e.target.value; this._changed({ keepInspector: true }); });
        bind("wp-alt", (e) => { w.alt = e.target.value; this._changed({ keepInspector: true }); });
        bind("wp-interval", (e) => { w.interval = Math.max(20, parseInt(e.target.value, 10) || 1000); this._changed({ keepInspector: true }); });
        const varEl = document.getElementById("wp-variant");
        if (varEl) varEl.addEventListener("change", (e) => { w.variant = e.target.value; this._changed(); });
        const spActEl = document.getElementById("wp-spin-act");
        if (spActEl) spActEl.addEventListener("change", (e) => { w.active = e.target.checked ? 1 : 0; this._changed(); });
        const fpmEl = document.getElementById("wp-fpmode");
        if (fpmEl) fpmEl.addEventListener("change", (e) => { w.mode = e.target.value; this._changed(); });
        bind("wp-fpbtn", (e) => { w.buttonText = e.target.value; this._changed({ keepInspector: true }); });
        const exInitEl = document.getElementById("wp-exp-init");
        if (exInitEl) exInitEl.addEventListener("change", (e) => { w.expanded = e.target.checked ? 1 : 0; this._changed(); });
        bind("wp-spl-lt", (e) => { w.leftTitle = e.target.value; this._changed({ keepInspector: true }); });
        bind("wp-spl-lc", (e) => { w.leftContent = e.target.value; this._changed({ keepInspector: true }); });
        bind("wp-spl-rt", (e) => { w.rightTitle = e.target.value; this._changed({ keepInspector: true }); });
        bind("wp-spl-rc", (e) => { w.rightContent = e.target.value; this._changed({ keepInspector: true }); });
        bind("wp-spl-pos", (e) => { w.position = parseInt(e.target.value, 10) || 180; this._changed({ keepInspector: true }); });
        bind("wp-sp-sz", (e) => { w.size = Math.max(4, parseInt(e.target.value, 10) || 24); this._changed({ keepInspector: true }); });
        bind("wp-ph", (e) => { w.placeholder = e.target.value; this._changed({ keepInspector: true }); });
        bind("wp-val", (e) => { w.value = e.target.value; this._changed({ keepInspector: true }); });
        const ffEl = document.getElementById("wp-ffam");
        if (ffEl) ffEl.addEventListener("change", (e) => { w.fontFamily = e.target.value; this._changed(); });
        bind("wp-fsz", (e) => {
          const n = parseInt(e.target.value, 10);
          w.fontSize = (n && n > 0) ? n : 0;
          this._changed({ keepInspector: true });
        });
        const fbEl = document.getElementById("wp-fbold");
        if (fbEl) fbEl.addEventListener("change", (e) => { w.fontWeight = e.target.checked ? "bold" : ""; this._changed(); });
        const fiEl = document.getElementById("wp-fital");
        if (fiEl) fiEl.addEventListener("change", (e) => { w.fontItalic = e.target.checked ? 1 : 0; this._changed(); });
        const fcEl = document.getElementById("wp-fcol");
        if (fcEl) fcEl.addEventListener("input", (e) => { w.textColor = e.target.value; this._changed({ keepInspector: true }); });
        const fccEl = document.getElementById("wp-fcol-clear");
        if (fccEl) fccEl.addEventListener("click", () => { w.textColor = ""; this._changed(); });
        const faEl = document.getElementById("wp-falign");
        if (faEl) faEl.addEventListener("change", (e) => { w.textAlign = e.target.value; this._changed(); });
        bind("wp-min", (e) => { w.min = parseInt(e.target.value, 10) || 0; this._changed({ keepInspector: true }); });
        bind("wp-max", (e) => { w.max = parseInt(e.target.value, 10) || 100; this._changed({ keepInspector: true }); });
        bind("wp-opts", (e) => {
          w.options = e.target.value.split(",").map((s) => s.trim()).filter(Boolean);
          this._changed({ keepInspector: true });
        });
        const chkEl = document.getElementById("wp-chk");
        if (chkEl) chkEl.addEventListener("change", (e) => { w.checked = e.target.checked ? 1 : 0; this._changed(); });
        const stEl = document.getElementById("wp-style");
        if (stEl) stEl.addEventListener("change", (e) => { w.style = e.target.value; this._changed(); });
        bind("wp-tabs", (e) => {
          w.tabs = e.target.value.split(",").map((s) => s.trim()).filter(Boolean);
          this._changed({ keepInspector: true });
        });
        bind("wp-tab-contents", (e) => {
          w.tabContents = e.target.value.split("\n");
          this._changed({ keepInspector: true });
        });
        bind("wp-cols", (e) => {
          w.columns = e.target.value.split(",").map((s) => s.trim()).filter(Boolean);
          this._changed({ keepInspector: true });
        });
        bind("wp-rows", (e) => {
          w.rows = e.target.value.split("\n").filter((ln) => ln.trim() !== "").map((ln) => ln.split(",").map((c) => c.trim()));
          this._changed({ keepInspector: true });
        });
        const edEl = document.getElementById("wp-editable");
        if (edEl) edEl.addEventListener("change", (e) => { w.editable = e.target.checked ? 1 : 0; this._changed(); });
        bind("wp-grid-cols", (e) => {
          w.columns = Math.max(1, Math.min(8, parseInt(e.target.value, 10) || 2));
          this._changed({ keepInspector: true });
        });
        bind("wp-grid-items", (e) => {
          w.items = e.target.value.split(",").map((s) => s.trim()).filter(Boolean);
          this._changed({ keepInspector: true });
        });
        bind("wp-tree-nodes", (e) => {
          w.nodes = e.target.value.split("\n").map((ln) => ln.trim()).filter(Boolean).map((ln, idx) => {
            const parts = ln.split("|");
            return {
              id: (parts[0] || ("node_" + (idx + 1))).trim(),
              parent: (parts[1] || "").trim(),
              label: (parts[2] !== undefined ? parts.slice(2).join("|") : (parts[0] || "")).trim()
            };
          });
          this._changed({ keepInspector: true });
        });
        const ensureDb = () => {
          if (!w.dataBinding || typeof w.dataBinding !== "object") w.dataBinding = { autoLoad: 1 };
          return w.dataBinding;
        };
        bind("wp-db-path", (e) => { ensureDb().db = e.target.value; this._changed({ keepInspector: true }); });
        bind("wp-db-table", (e) => { ensureDb().table = e.target.value; this._changed({ keepInspector: true }); });
        bind("wp-db-col", (e) => { ensureDb().column = e.target.value; this._changed({ keepInspector: true }); });
        bind("wp-db-query", (e) => { ensureDb().query = e.target.value; this._changed({ keepInspector: true }); });
        const dbAutoEl = document.getElementById("wp-db-auto");
        if (dbAutoEl) dbAutoEl.addEventListener("change", (e) => { ensureDb().autoLoad = e.target.checked ? 1 : 0; this._changed(); });
        const dbScanBtn = document.getElementById("wp-db-scan");
        if (dbScanBtn) dbScanBtn.addEventListener("click", async () => {
          const b = ensureDb();
          if (!b.db && window.db_discover) {
            const dres = await window.db_discover();
            if (dres && Array.isArray(dres.dbs) && dres.dbs.length > 0) {
              b.db = dres.dbs[0];
              const pEl = document.getElementById("wp-db-path");
              if (pEl) pEl.value = b.db;
            }
          }
          if (b.db && window.db_tables) {
            const tres = await window.db_tables(b.db);
            if (tres && tres.ok && Array.isArray(tres.tables) && tres.tables.length > 0) {
              if (!b.table) b.table = tres.tables[0];
              const tEl = document.getElementById("wp-db-table");
              if (tEl) tEl.value = b.table;
              if (this.hooks.onStatus) this.hooks.onStatus("DB tables found: " + tres.tables.join(", "));
            } else if (this.hooks.onStatus) {
              this.hooks.onStatus((tres && tres.error) || "No tables found in " + b.db);
            }
          } else if (this.hooks.onStatus) {
            this.hooks.onStatus("Enter a SQLite .db path or create a database first.");
          }
          this._changed({ keepInspector: true });
        });
        const dbGenBtn = document.getElementById("wp-db-gen");
        if (dbGenBtn) dbGenBtn.addEventListener("click", () => {
          const b = ensureDb();
          if (!b.query && b.table) {
            b.query = "SELECT * FROM " + sanitizeIdent(b.table, "data") + " LIMIT 200;";
          }
          this._changed({ keepInspector: true });
          if (typeof this.openFormHandler === "function") {
            this.openFormHandler("onLoad");
          } else {
            this.openHandlerForWidget(w, defaultEventForType(w.type));
          }
        });

        pane.querySelectorAll(".wp-ev-jump").forEach((b) => {
          b.addEventListener("click", () => this.openHandlerForWidget(w, b.dataset.ev));
        });
        pane.querySelectorAll(".wp-ev-del").forEach((btn) => {
          btn.addEventListener("click", () => {
            const ek = btn.dataset.ev;
            delete w.events[ek];
            if (ek === "onClick") w.onClick = "";
            this._changed();
          });
        });
      }
    }

    _renderMenuInspector(pane) {
      const esc = global.StradaLang.escHtml;
      if (!Array.isArray(this.form.menubar)) this.form.menubar = [];
      const menus = this.form.menubar;
      if (this.selectedMenuIndex >= menus.length) this.selectedMenuIndex = menus.length - 1;
      const curMenu = menus[this.selectedMenuIndex];

      let html =
        '<div class="prop-group">' +
        '<div style="display:flex;justify-content:space-between;align-items:center;">' +
        '<span style="font-size:11px;font-weight:700;color:var(--teal);text-transform:uppercase;">Application Menubar</span>' +
        '<button type="button" id="mb-add-menu" class="tb-btn" style="padding:2px 7px;font-size:11px;">+ Menu</button>' +
        "</div>";

      if (menus.length === 0) {
        html += '<div style="font-size:11.5px;color:var(--text-faint);">No top-level menus defined. Click + Menu or Reset Defaults.</div>' +
          '<button type="button" id="mb-reset" class="tb-btn" style="font-size:11px;">Load Standard File/Edit/Help</button>';
      } else {
        html += '<div style="display:flex;flex-wrap:wrap;gap:4px;">' +
          menus.map((m, i) =>
            '<button type="button" class="tb-btn mb-sel-menu ' + (i === this.selectedMenuIndex ? "active" : "") + '" data-mi="' + i + '" style="padding:3px 8px;font-size:11px;">' + esc(m.title || "Menu") + "</button>"
          ).join("") +
          "</div>";
      }
      html += "</div>";

      if (curMenu) {
        if (!Array.isArray(curMenu.items)) curMenu.items = [];
        html +=
          '<div class="prop-group">' +
          '<div style="display:flex;justify-content:space-between;align-items:center;">' +
          '<span style="font-size:11px;font-weight:700;color:var(--accent);text-transform:uppercase;">Menu: ' + esc(curMenu.title || "") + "</span>" +
          '<button type="button" id="mb-del-menu" class="icon-btn" title="Delete Menu">✕</button>' +
          "</div>" +
          '<div class="prop-row"><label>Menu Title</label><input id="mb-menu-title" value="' + esc(curMenu.title || "") + '"></div>' +
          '<div style="display:flex;gap:4px;flex-wrap:wrap;">' +
          '<button type="button" id="mb-add-item" class="tb-btn" style="padding:2px 7px;font-size:11px;">+ Item</button>' +
          '<button type="button" id="mb-add-sep" class="tb-btn" style="padding:2px 7px;font-size:11px;">+ Separator</button>' +
          '<button type="button" id="mb-add-quit" class="tb-btn" style="padding:2px 7px;font-size:11px;">+ Quit</button>' +
          "</div>";

        html += '<div style="display:flex;flex-direction:column;gap:4px;margin-top:4px;">';
        curMenu.items.forEach((it, ii) => {
          const isSel = ii === this.selectedMenuItemIndex;
          const lbl = it.type === "separator" ? "─── Separator ───" : (it.label || "Item") + (it.shortcut ? " (" + it.shortcut + ")" : "");
          html +=
            '<div class="pmenu-item ' + (isSel ? "selected" : "") + '" style="border:1px solid var(--border);">' +
            '<span class="mb-sel-item" data-ii="' + ii + '" style="flex:1;">' + esc(lbl) + "</span>" +
            '<button type="button" class="icon-btn mb-up-item" data-ii="' + ii + '" title="Move Up">↑</button>' +
            '<button type="button" class="icon-btn mb-del-item" data-ii="' + ii + '" title="Delete Item">✕</button>' +
            "</div>";
        });
        html += "</div></div>";

        const curItem = curMenu.items[this.selectedMenuItemIndex];
        if (curItem && curItem.type !== "separator") {
          html +=
            '<div class="prop-group">' +
            '<div style="display:flex;justify-content:space-between;align-items:center;">' +
            '<span style="font-size:11px;font-weight:700;color:var(--teal);text-transform:uppercase;">Menu Item Details</span>' +
            '<button type="button" id="mi-edit-code" class="tb-btn" style="padding:2px 7px;font-size:10.5px;">Edit Code ↗</button>' +
            "</div>" +
            '<div class="prop-row"><label>Label</label><input id="mi-label" value="' + esc(curItem.label || "") + '"></div>' +
            '<div class="prop-row"><label>Type</label><select id="mi-type">' +
            ["item", "check", "about", "preferences", "quit"].map((t) =>
              '<option value="' + t + '"' + ((curItem.type || "item") === t ? " selected" : "") + ">" + t + "</option>"
            ).join("") +
            "</select></div>" +
            '<div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;">' +
            '<div class="prop-row"><label>Shortcut</label><input id="mi-sc" placeholder="Cmd+S" value="' + esc(curItem.shortcut || "") + '"></div>' +
            '<div class="prop-row"><label>Action ID</label><input id="mi-act" placeholder="file.save" value="' + esc(curItem.action || "") + '"></div>' +
            "</div>" +
            '<div class="prop-row"><label>Handler Function or Snippet</label><input id="mi-code" placeholder="on_menu_action" value="' + esc(curItem.onClick || "") + '"></div>' +
            "</div>";
        }
      }

      pane.innerHTML = html;

      const addMenu = document.getElementById("mb-add-menu");
      if (addMenu) addMenu.addEventListener("click", () => {
        this.form.menubar.push({
          title: "Menu" + (this.form.menubar.length + 1),
          items: [{ label: "Do Action", type: "item", action: "app.action", shortcut: "", onClick: "on_menu_app_action" }]
        });
        this.selectedMenuIndex = this.form.menubar.length - 1;
        this.selectedMenuItemIndex = 0;
        this._changed();
      });
      const resetBtn = document.getElementById("mb-reset");
      if (resetBtn) resetBtn.addEventListener("click", () => {
        this.form.menubar = defaultMenubar();
        this.selectedMenuIndex = 0;
        this.selectedMenuItemIndex = 0;
        this._changed();
      });

      pane.querySelectorAll(".mb-sel-menu").forEach((b) => {
        b.addEventListener("click", () => {
          this.selectedMenuIndex = parseInt(b.dataset.mi, 10);
          this.selectedMenuItemIndex = 0;
          this.render();
        });
      });

      if (curMenu) {
        const delM = document.getElementById("mb-del-menu");
        if (delM) delM.addEventListener("click", () => {
          this.form.menubar.splice(this.selectedMenuIndex, 1);
          this.selectedMenuIndex = Math.max(0, this.selectedMenuIndex - 1);
          this._changed();
        });
        const mTitle = document.getElementById("mb-menu-title");
        if (mTitle) mTitle.addEventListener("input", (e) => { curMenu.title = e.target.value; this._changed({ keepInspector: true }); });

        const addIt = document.getElementById("mb-add-item");
        if (addIt) addIt.addEventListener("click", () => {
          const n = curMenu.items.length + 1;
          curMenu.items.push({ label: "New Item", type: "item", action: "menu.item_" + n, shortcut: "", onClick: "on_menu_item_" + n });
          this.selectedMenuItemIndex = curMenu.items.length - 1;
          this._changed();
        });
        const addSep = document.getElementById("mb-add-sep");
        if (addSep) addSep.addEventListener("click", () => {
          curMenu.items.push({ type: "separator" });
          this.selectedMenuItemIndex = curMenu.items.length - 1;
          this._changed();
        });
        const addQuit = document.getElementById("mb-add-quit");
        if (addQuit) addQuit.addEventListener("click", () => {
          curMenu.items.push({ label: "Quit", type: "quit", action: "std:quit", shortcut: "Cmd+Q", onClick: "" });
          this.selectedMenuItemIndex = curMenu.items.length - 1;
          this._changed();
        });

        pane.querySelectorAll(".mb-sel-item").forEach((el) => {
          el.addEventListener("click", () => {
            this.selectedMenuItemIndex = parseInt(el.dataset.ii, 10);
            this.render();
          });
        });
        pane.querySelectorAll(".mb-up-item").forEach((el) => {
          el.addEventListener("click", () => {
            const ii = parseInt(el.dataset.ii, 10);
            if (ii > 0) {
              const [it] = curMenu.items.splice(ii, 1);
              curMenu.items.splice(ii - 1, 0, it);
              this.selectedMenuItemIndex = ii - 1;
              this._changed();
            }
          });
        });
        pane.querySelectorAll(".mb-del-item").forEach((el) => {
          el.addEventListener("click", () => {
            const ii = parseInt(el.dataset.ii, 10);
            curMenu.items.splice(ii, 1);
            this.selectedMenuItemIndex = Math.max(0, Math.min(this.selectedMenuItemIndex, curMenu.items.length - 1));
            this._changed();
          });
        });

        const curItem = curMenu.items[this.selectedMenuItemIndex];
        if (curItem && curItem.type !== "separator") {
          const bindI = (id, fn) => { const el = document.getElementById(id); if (el) el.addEventListener("input", fn); };
          bindI("mi-label", (e) => { curItem.label = e.target.value; this._changed({ keepInspector: true }); });
          const miType = document.getElementById("mi-type");
          if (miType) miType.addEventListener("change", (e) => { curItem.type = e.target.value; this._changed(); });
          bindI("mi-sc", (e) => { curItem.shortcut = e.target.value; this._changed({ keepInspector: true }); });
          bindI("mi-act", (e) => { curItem.action = e.target.value; this._changed({ keepInspector: true }); });
          bindI("mi-code", (e) => {
            curItem.onClick = e.target.value;
            if (this.hooks.onDirty) this.hooks.onDirty();
            this.refreshCodegen();
          });
          const miEdit = document.getElementById("mi-edit-code");
          if (miEdit) miEdit.addEventListener("click", () => this.openHandlerForMenuItem(curMenu, curItem, this.selectedMenuIndex, this.selectedMenuItemIndex));
        }
      }
    }

    _renderContextMenuInspector(pane) {
      const esc = global.StradaLang.escHtml;
      const targetWidget = (this._ctxTarget && this._ctxTarget !== "form")
        ? this.form.widgets.find((tw) => String(tw.id || "") === String(this._ctxTarget))
        : null;
      if (!targetWidget) this._ctxTarget = "form";
      const ownerObj = targetWidget || this.form;
      if (!Array.isArray(ownerObj.contextMenu)) ownerObj.contextMenu = [];
      const items = ownerObj.contextMenu;
      if (this.selectedContextMenuItemIndex >= items.length) {
        this.selectedContextMenuItemIndex = Math.max(0, items.length - 1);
      }

      let tgtOpts = '<option value="form"' + (!targetWidget ? " selected" : "") + ">Form / Dialog Background (" + (Array.isArray(this.form.contextMenu) ? this.form.contextMenu.length : 0) + ")</option>";
      this.form.widgets.forEach((tw) => {
        const cnt = Array.isArray(tw.contextMenu) ? tw.contextMenu.length : 0;
        tgtOpts += '<option value="' + esc(tw.id) + '"' + (targetWidget && targetWidget.id === tw.id ? " selected" : "") + ">Widget: " + esc(tw.id + " [" + tw.type + "] (" + cnt + ")") + "</option>";
      });

      let html =
        '<div class="prop-group">' +
        '<div style="display:flex;justify-content:space-between;align-items:center;">' +
        '<span style="font-size:11px;font-weight:700;color:var(--teal);text-transform:uppercase;">Right-Click Context Menu</span>' +
        '<button type="button" id="cm-back-btn" class="tb-btn" style="padding:2px 7px;font-size:10.5px;">← Back</button>' +
        "</div>" +
        '<div class="prop-row"><label>Menu Owner Target</label><select id="cm-target-sel">' + tgtOpts + "</select></div>" +
        '<div style="font-size:11px;color:var(--text-faint);">Right-click any widget or form background in the canvas to test live.</div>' +
        '<div style="display:flex;gap:4px;flex-wrap:wrap;margin-top:4px;">' +
        '<button type="button" id="cm-add-item" class="tb-btn" style="padding:2px 7px;font-size:11px;">+ Item</button>' +
        '<button type="button" id="cm-add-sub" class="tb-btn" style="padding:2px 7px;font-size:11px;">+ Submenu</button>' +
        '<button type="button" id="cm-add-sep" class="tb-btn" style="padding:2px 7px;font-size:11px;">+ Separator</button>' +
        '<button type="button" id="cm-load-starter" class="tb-btn" style="padding:2px 7px;font-size:11px;">Starter Items</button>' +
        "</div>";

      if (items.length === 0) {
        html += '<div style="font-size:11.5px;color:var(--text-faint);margin-top:4px;">No context menu items yet. Click + Item, + Submenu, or Starter Items.</div>';
      } else {
        html += '<div style="display:flex;flex-direction:column;gap:4px;margin-top:6px;">';
        items.forEach((it, idx) => {
          const isSel = idx === this.selectedContextMenuItemIndex;
          const prefix = it.type === "check" && it.checked ? "✓ " : "";
          const suffix = it.type === "submenu" ? " ▸" : (it.shortcut ? (" [" + it.shortcut + "]") : "");
          const lbl = it.type === "separator" ? "─── Separator ───" : (prefix + (it.label || "Item") + suffix);
          html +=
            '<div class="pmenu-item ' + (isSel ? "selected" : "") + '" style="border:1px solid var(--border);">' +
            '<span class="cm-sel-item" data-ci="' + idx + '" style="flex:1;' + (it.enabled === 0 ? "opacity:0.5;" : "") + '">' + esc(lbl) + "</span>" +
            '<button type="button" class="icon-btn cm-up-item" data-ci="' + idx + '" title="Move Up">↑</button>' +
            '<button type="button" class="icon-btn cm-del-item" data-ci="' + idx + '" title="Delete Item">✕</button>' +
            "</div>";
        });
        html += "</div>";
      }
      html += "</div>";

      const cur = items[this.selectedContextMenuItemIndex];
      if (cur && cur.type !== "separator") {
        const itp = cur.type || "item";
        html +=
          '<div class="prop-group">' +
          '<div style="display:flex;justify-content:space-between;align-items:center;">' +
          '<span style="font-size:11px;font-weight:700;color:var(--accent);text-transform:uppercase;">Context Item Details</span>' +
          (itp !== "submenu" ? '<button type="button" id="cm-edit-code" class="tb-btn" style="padding:2px 7px;font-size:10.5px;">Edit Code ↗</button>' : "") +
          "</div>" +
          '<div class="prop-row"><label>Type</label><select id="cm-type">' +
          '<option value="item"' + (itp === "item" ? " selected" : "") + ">Standard Item</option>" +
          '<option value="check"' + (itp === "check" ? " selected" : "") + ">Checkable Item</option>" +
          '<option value="submenu"' + (itp === "submenu" ? " selected" : "") + ">Nested Submenu</option>" +
          '<option value="separator">Separator</option>' +
          "</select></div>" +
          '<div class="prop-row"><label>Label</label><input id="cm-label" value="' + esc(cur.label || "") + '"></div>' +
          '<div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;">' +
          '<div class="prop-row"><label>Action ID</label><input id="cm-action" value="' + esc(cur.action || "") + '"></div>' +
          '<div class="prop-row"><label>Shortcut</label><input id="cm-shortcut" placeholder="Cmd+K" value="' + esc(cur.shortcut || "") + '"></div>' +
          "</div>" +
          '<div style="display:flex;gap:12px;align-items:center;font-size:12px;">' +
          '<label><input id="cm-enabled" type="checkbox"' + (cur.enabled === 0 ? "" : " checked") + "> Enabled</label>" +
          (itp === "check" ? '<label><input id="cm-checked" type="checkbox"' + (cur.checked ? " checked" : "") + "> Checked</label>" : "") +
          "</div>";
        if (itp === "submenu") {
          if (!Array.isArray(cur.submenu)) cur.submenu = [];
          html +=
            '<div class="cm-sub-box">' +
            '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;">' +
            '<span style="font-size:10.5px;font-weight:700;color:var(--teal);">SUBMENU ITEMS (' + cur.submenu.length + ")</span>" +
            '<div style="display:flex;gap:4px;">' +
            '<button type="button" id="cm-sub-add" class="tb-btn" style="padding:1px 6px;font-size:10px;">+ Sub-item</button>' +
            '<button type="button" id="cm-sub-sep" class="tb-btn" style="padding:1px 6px;font-size:10px;">+ Sep</button>' +
            "</div></div>";
          cur.submenu.forEach((sit, si) => {
            if (sit.type === "separator") {
              html +=
                '<div style="display:flex;justify-content:space-between;align-items:center;font-size:10.5px;color:var(--text-faint);margin:3px 0;">' +
                '<span>─── Separator ───</span>' +
                '<button type="button" class="icon-btn cm-sub-del" data-si="' + si + '">✕</button>' +
                "</div>";
            } else {
              html +=
                '<div style="border:1px solid var(--border);border-radius:4px;padding:4px;margin-top:4px;display:flex;flex-direction:column;gap:4px;">' +
                '<div style="display:flex;gap:4px;align-items:center;">' +
                '<input class="cm-sub-lbl" data-si="' + si + '" placeholder="Label" value="' + esc(sit.label || "") + '" style="flex:1;font-size:11px;">' +
                '<button type="button" class="icon-btn cm-sub-code" data-si="' + si + '" title="Edit Sub-item Handler">{ }</button>' +
                '<button type="button" class="icon-btn cm-sub-del" data-si="' + si + '" title="Delete Sub-item">✕</button>' +
                "</div>" +
                '<div style="display:grid;grid-template-columns:1fr 1fr;gap:4px;">' +
                '<input class="cm-sub-act" data-si="' + si + '" placeholder="action" value="' + esc(sit.action || "") + '" style="font-size:10.5px;">' +
                '<input class="cm-sub-fn" data-si="' + si + '" placeholder="on_ctx_sub" value="' + esc(sit.onClick || "") + '" style="font-size:10.5px;">' +
                "</div></div>";
            }
          });
          html += "</div>";
        } else {
          html += '<div class="prop-row"><label>Handler Function or Snippet</label><input id="cm-code" placeholder="on_ctx_action" value="' + esc(cur.onClick || "") + '"></div>';
        }
        html += "</div>";
      }

      pane.innerHTML = html;

      const ownerWId = targetWidget ? String(targetWidget.id || "") : "";
      const backBtn = document.getElementById("cm-back-btn");
      if (backBtn) backBtn.addEventListener("click", () => { this.inspectorMode = "widget"; this.render(); });
      const tgtSel = document.getElementById("cm-target-sel");
      if (tgtSel) tgtSel.addEventListener("change", (e) => {
        this._ctxTarget = e.target.value || "form";
        this.selectedContextMenuItemIndex = 0;
        this.render();
      });
      const addIt = document.getElementById("cm-add-item");
      if (addIt) addIt.addEventListener("click", () => {
        const n = items.length + 1;
        const pfx = ownerWId ? ("on_wctx_" + sanitizeIdent(ownerWId, "w") + "_") : "on_ctx_";
        items.push({ label: "Action " + n, type: "item", action: "ctx.action_" + n, enabled: 1, onClick: pfx + "action_" + n });
        this.selectedContextMenuItemIndex = items.length - 1;
        this._changed();
      });
      const addSub = document.getElementById("cm-add-sub");
      if (addSub) addSub.addEventListener("click", () => {
        const n = items.length + 1;
        const pfx = ownerWId ? ("on_wctx_" + sanitizeIdent(ownerWId, "w") + "_") : "on_ctx_";
        items.push({
          label: "More " + n,
          type: "submenu",
          action: "ctx.more_" + n,
          enabled: 1,
          submenu: [{ label: "Sub Action", type: "item", action: "ctx.sub_" + n, enabled: 1, onClick: pfx + "sub_" + n }]
        });
        this.selectedContextMenuItemIndex = items.length - 1;
        this._changed();
      });
      const addSep = document.getElementById("cm-add-sep");
      if (addSep) addSep.addEventListener("click", () => {
        items.push({ type: "separator" });
        this.selectedContextMenuItemIndex = items.length - 1;
        this._changed();
      });
      const starterBtn = document.getElementById("cm-load-starter");
      if (starterBtn) starterBtn.addEventListener("click", () => {
        ownerObj.contextMenu = [
          { label: "Refresh", type: "item", action: "ctx.refresh", shortcut: "Cmd+R", enabled: 1, onClick: "on_ctx_refresh" },
          { label: "Options", type: "submenu", action: "ctx.opts", enabled: 1, submenu: [
            { label: "Show Hints", type: "check", action: "ctx.hints", checked: 1, enabled: 1, onClick: "on_ctx_hints" },
            { label: "Compact Mode", type: "check", action: "ctx.compact", checked: 0, enabled: 1, onClick: "on_ctx_compact" }
          ]},
          { type: "separator" },
          { label: "Reset", type: "item", action: "ctx.reset", enabled: 1, onClick: "on_ctx_reset" }
        ];
        this.selectedContextMenuItemIndex = 0;
        this._changed();
      });

      pane.querySelectorAll(".cm-sel-item").forEach((el) => {
        el.addEventListener("click", () => {
          this.selectedContextMenuItemIndex = parseInt(el.dataset.ci, 10);
          this.render();
        });
      });
      pane.querySelectorAll(".cm-up-item").forEach((el) => {
        el.addEventListener("click", () => {
          const ci = parseInt(el.dataset.ci, 10);
          if (ci > 0) {
            const [it] = items.splice(ci, 1);
            items.splice(ci - 1, 0, it);
            this.selectedContextMenuItemIndex = ci - 1;
            this._changed();
          }
        });
      });
      pane.querySelectorAll(".cm-del-item").forEach((el) => {
        el.addEventListener("click", () => {
          const ci = parseInt(el.dataset.ci, 10);
          items.splice(ci, 1);
          this.selectedContextMenuItemIndex = Math.max(0, Math.min(this.selectedContextMenuItemIndex, items.length - 1));
          this._changed();
        });
      });

      if (cur && cur.type !== "separator") {
        const bindC = (id, fn) => { const el = document.getElementById(id); if (el) el.addEventListener("input", fn); };
        const tpEl = document.getElementById("cm-type");
        if (tpEl) tpEl.addEventListener("change", (e) => {
          cur.type = e.target.value;
          if (cur.type === "submenu" && !Array.isArray(cur.submenu)) cur.submenu = [];
          this._changed();
        });
        bindC("cm-label", (e) => { cur.label = e.target.value; this._changed({ keepInspector: true }); });
        bindC("cm-action", (e) => { cur.action = e.target.value; this._changed({ keepInspector: true }); });
        bindC("cm-shortcut", (e) => { cur.shortcut = e.target.value; this._changed({ keepInspector: true }); });
        const cEnEl = document.getElementById("cm-enabled");
        if (cEnEl) cEnEl.addEventListener("change", (e) => { cur.enabled = e.target.checked ? 1 : 0; this._changed(); });
        const cChkEl = document.getElementById("cm-checked");
        if (cChkEl) cChkEl.addEventListener("change", (e) => { cur.checked = e.target.checked ? 1 : 0; this._changed(); });
        bindC("cm-code", (e) => {
          cur.onClick = e.target.value;
          if (this.hooks.onDirty) this.hooks.onDirty();
          this.refreshCodegen();
        });
        const cmEdit = document.getElementById("cm-edit-code");
        if (cmEdit) cmEdit.addEventListener("click", () => this.openHandlerForContextMenuItem(cur, this.selectedContextMenuItemIndex, ownerWId));

        const subAdd = document.getElementById("cm-sub-add");
        if (subAdd) subAdd.addEventListener("click", () => {
          if (!Array.isArray(cur.submenu)) cur.submenu = [];
          const sn = cur.submenu.length + 1;
          cur.submenu.push({ label: "Sub " + sn, type: "item", action: "ctx.sub_" + sn, enabled: 1, onClick: "on_ctx_sub_" + sn });
          this._changed();
        });
        const subSep = document.getElementById("cm-sub-sep");
        if (subSep) subSep.addEventListener("click", () => {
          if (!Array.isArray(cur.submenu)) cur.submenu = [];
          cur.submenu.push({ type: "separator" });
          this._changed();
        });
        pane.querySelectorAll(".cm-sub-del").forEach((el) => {
          el.addEventListener("click", () => {
            const si = parseInt(el.dataset.si, 10);
            if (Array.isArray(cur.submenu)) cur.submenu.splice(si, 1);
            this._changed();
          });
        });
        pane.querySelectorAll(".cm-sub-lbl").forEach((el) => {
          el.addEventListener("input", () => {
            const si = parseInt(el.dataset.si, 10);
            if (cur.submenu && cur.submenu[si]) { cur.submenu[si].label = el.value; if (this.hooks.onDirty) this.hooks.onDirty(); this.refreshCodegen(); }
          });
        });
        pane.querySelectorAll(".cm-sub-act").forEach((el) => {
          el.addEventListener("input", () => {
            const si = parseInt(el.dataset.si, 10);
            if (cur.submenu && cur.submenu[si]) { cur.submenu[si].action = el.value; if (this.hooks.onDirty) this.hooks.onDirty(); this.refreshCodegen(); }
          });
        });
        pane.querySelectorAll(".cm-sub-fn").forEach((el) => {
          el.addEventListener("input", () => {
            const si = parseInt(el.dataset.si, 10);
            if (cur.submenu && cur.submenu[si]) { cur.submenu[si].onClick = el.value; if (this.hooks.onDirty) this.hooks.onDirty(); this.refreshCodegen(); }
          });
        });
        pane.querySelectorAll(".cm-sub-code").forEach((el) => {
          el.addEventListener("click", () => {
            const si = parseInt(el.dataset.si, 10);
            if (cur.submenu && cur.submenu[si]) this.openHandlerForContextMenuItem(cur.submenu[si], si, ownerWId);
          });
        });
      }
    }

    _applyPropFilter() {
      const pane = document.getElementById("des-inspector-body");
      if (!pane) return;
      const q = this._propFilter || "";
      pane.querySelectorAll(".prop-row, .ev-grid-row").forEach((row) => {
        if (!q) {
          row.style.display = "";
          return;
        }
        const txt = (row.textContent || "").toLowerCase();
        row.style.display = txt.indexOf(q) >= 0 ? "" : "none";
      });
    }
  }

  global.FormDesigner = FormDesigner;
  global.createDefaultForm = createDefaultForm;
  global.FormEventMeta = { EVENT_SPECS, FORM_EVENT_SPECS, defaultEventForType, sanitizeIdent, collectWidgetEvents };
})(window);
