// Visual Form Designer for Strada Studio — VB-style Form + Live Code-Behind across libui, gtk4, webview, mobile.
(function (global) {
  "use strict";

  const WIDGET_PALETTE = [
    { type: "label",     icon: "Aa", label: "Label",      defaults: { text: "Label Text", style: "default" } },
    { type: "button",    icon: "▣",  label: "Button",     defaults: { text: "Click Me", style: "primary", events: {} } },
    { type: "entry",     icon: "⌨",  label: "Text Entry", defaults: { label: "Field", placeholder: "Enter text...", value: "" } },
    { type: "password",  icon: "••", label: "Password",   defaults: { label: "Password", placeholder: "Secret...", value: "" } },
    { type: "textarea",  icon: "¶",  label: "Multiline",  defaults: { label: "Notes", placeholder: "Write here...", value: "" } },
    { type: "checkbox",  icon: "☑",  label: "Checkbox",   defaults: { text: "Enable option", checked: 1 } },
    { type: "switch",    icon: "⊶",  label: "Switch",     defaults: { text: "Dark Mode", checked: 0 } },
    { type: "slider",    icon: "⊶",  label: "Slider",     defaults: { label: "Value", min: 0, max: 100, value: 45 } },
    { type: "spinbox",   icon: "±",  label: "Spinbox",    defaults: { label: "Count", min: 0, max: 100, value: 10 } },
    { type: "progress",  icon: "▬",  label: "Progress",   defaults: { value: 65 } },
    { type: "dropdown",  icon: "▾",  label: "Dropdown",   defaults: { label: "Choice", options: ["macOS", "Linux", "Windows"] } },
    { type: "radio",     icon: "◉",  label: "Radio Group",defaults: { options: ["Option A", "Option B", "Option C"] } },
    { type: "separator", icon: "―",  label: "Separator",  defaults: {} },
    { type: "canvas",    icon: "◈",  label: "2D Canvas",  defaults: {} }
  ];

  const EVENT_SPECS = [
    { key: "onClick",       label: "Click / Activate" },
    { key: "onHoverEnter",  label: "Hover Enter" },
    { key: "onHoverLeave",  label: "Hover Leave" },
    { key: "onChange",      label: "Value Changed" },
    { key: "onFocus",       label: "Focus Enter" },
    { key: "onBlur",        label: "Focus Leave" },
    { key: "onDoubleClick", label: "Double Click" },
    { key: "onRightClick",  label: "Right Click" }
  ];

  function defaultEventForType(type) {
    if (["entry", "password", "textarea", "checkbox", "switch", "slider", "spinbox", "dropdown", "radio"].includes(type)) {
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
      this.hooks = hooks || {}; // { onDirty, onSave, onExportStrada, onRunPreview, onOpenFullCode, onStatus }
      this.form = createDefaultForm("libui");
      this.formPath = "";
      this.handlersPath = "";
      this.handlersContent = "";
      this.handlersDiags = [];
      this.checkTimer = null;

      this.selectedIndex = 0;
      this.inspectorMode = "widget"; // "widget" | "menu"
      this.selectedMenuIndex = 0;
      this.selectedMenuItemIndex = 0;
      this.openMenuDropdown = -1;
      this.viewMode = "split";       // "design" | "split"
      this.rightTab = "handlers";    // "handlers" | "ui"
      this.generatedCode = "";
      this.dragIndex = -1;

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

      document.getElementById("des-view-design").addEventListener("click", () => this.setViewMode("design"));
      document.getElementById("des-view-split").addEventListener("click", () => this.setViewMode("split"));
      document.getElementById("des-view-code").addEventListener("click", () => this.popOutCode());
      document.getElementById("des-popout-btn").addEventListener("click", () => this.popOutCode());

      document.getElementById("des-tab-handlers").addEventListener("click", () => this.setRightTab("handlers"));
      document.getElementById("des-tab-ui").addEventListener("click", () => this.setRightTab("ui"));

      document.getElementById("des-vb-obj").addEventListener("change", () => {
        const key = document.getElementById("des-vb-obj").value;
        if (key && !key.startsWith("menu:")) {
          const idx = this.form.widgets.findIndex((w) => w.id === key);
          if (idx >= 0) {
            this.selectedIndex = idx;
            this.inspectorMode = "widget";
            const evSel = document.getElementById("des-vb-ev");
            if (evSel) evSel.value = defaultEventForType(this.form.widgets[idx].type);
            this.render();
          }
        }
      });
      document.getElementById("des-vb-go").addEventListener("click", () => this._handleVbGo());

      // Code-Behind live editor events
      const cbIn = document.getElementById("des-cb-input");
      const cbScroll = document.getElementById("des-cb-scroll");
      cbIn.addEventListener("input", () => {
        this.handlersContent = cbIn.value;
        this._renderCbHighlight();
        if (this.hooks.onDirty) this.hooks.onDirty();
        this._scheduleCbCheck();
      });
      cbIn.addEventListener("click", () => this._renderCbHighlight());
      cbIn.addEventListener("keyup", () => this._renderCbHighlight());
      cbIn.addEventListener("keydown", (ev) => {
        const mod = ev.metaKey || ev.ctrlKey;
        if (mod && ev.key.toLowerCase() === "s") {
          ev.preventDefault();
          if (this.hooks.onSave) this.hooks.onSave();
          return;
        }
        if (ev.key === "Tab") {
          ev.preventDefault();
          const s = cbIn.selectionStart || 0;
          const e = cbIn.selectionEnd || s;
          cbIn.value = cbIn.value.slice(0, s) + "    " + cbIn.value.slice(e);
          cbIn.setSelectionRange(s + 4, s + 4);
          this.handlersContent = cbIn.value;
          this._renderCbHighlight();
          if (this.hooks.onDirty) this.hooks.onDirty();
        } else if (ev.key === "Enter" && !ev.shiftKey && !mod) {
          ev.preventDefault();
          const s = cbIn.selectionStart || 0;
          const v = cbIn.value;
          const ls = v.lastIndexOf("\n", s - 1) + 1;
          const lineBefore = v.slice(ls, s);
          const m = lineBefore.match(/^(\s*)/);
          let indent = m ? m[1] : "";
          if (/\{\s*$/.test(lineBefore)) indent += "    ";
          cbIn.value = v.slice(0, s) + "\n" + indent + v.slice(cbIn.selectionEnd || s);
          const np = s + 1 + indent.length;
          cbIn.setSelectionRange(np, np);
          this.handlersContent = cbIn.value;
          this._renderCbHighlight();
          if (this.hooks.onDirty) this.hooks.onDirty();
        }
      });
      cbScroll.addEventListener("scroll", () => {
        // Sync happens naturally since both are inside cbScroll
      });

      document.getElementById("des-export-btn").addEventListener("click", () => {
        if (this.hooks.onExportStrada) this.hooks.onExportStrada(this.form, this.generatedCode);
      });
      document.getElementById("des-run-btn").addEventListener("click", () => {
        if (this.hooks.onRunPreview) this.hooks.onRunPreview(this.form, this.generatedCode);
      });
      document.getElementById("des-copy-btn").addEventListener("click", () => {
        const text = this.rightTab === "handlers" ? this.handlersContent : this.generatedCode;
        if (navigator.clipboard && text) {
          navigator.clipboard.writeText(text);
          if (this.hooks.onStatus) this.hooks.onStatus("Copied " + (this.rightTab === "handlers" ? "Code-Behind" : "Generated UI") + " to clipboard.");
        }
      });
    }

    setViewMode(mode) {
      this.viewMode = mode === "design" ? "design" : "split";
      document.getElementById("des-body").classList.toggle("code-hidden", this.viewMode === "design");
      document.getElementById("des-view-design").classList.toggle("active", this.viewMode === "design");
      document.getElementById("des-view-split").classList.toggle("active", this.viewMode === "split");
      if (this.viewMode === "split") this._renderCbHighlight();
    }

    setRightTab(tab) {
      this.rightTab = tab === "ui" ? "ui" : "handlers";
      document.getElementById("des-tab-handlers").classList.toggle("active", this.rightTab === "handlers");
      document.getElementById("des-tab-ui").classList.toggle("active", this.rightTab === "ui");
      document.getElementById("des-vb-bar").classList.toggle("hidden", this.rightTab !== "handlers");
      document.getElementById("des-cb-wrap").classList.toggle("hidden", this.rightTab !== "handlers");
      document.getElementById("des-codegen-pre").classList.toggle("hidden", this.rightTab !== "ui");
      if (this.rightTab === "handlers") this._renderCbHighlight();
    }

    popOutCode() {
      const cbIn = document.getElementById("des-cb-input");
      let line = 1;
      if (cbIn && document.activeElement === cbIn) {
        line = cbIn.value.slice(0, cbIn.selectionStart || 0).split("\n").length;
      }
      if (this.hooks.onOpenFullCode && this.handlersPath) {
        this.hooks.onOpenFullCode(this.handlersPath, line, this.handlersContent);
      }
    }

    _scheduleCbCheck() {
      clearTimeout(this.checkTimer);
      this.checkTimer = setTimeout(() => this._runCbCheck(), 550);
    }

    async _runCbCheck() {
      if (!this.handlersPath || !window.code_check) return;
      const res = await window.code_check(this.handlersPath, this.handlersContent || "");
      const st = document.getElementById("des-cb-status");
      if (!res) return;
      this.handlersDiags = res.diagnostics || [];
      if (this.handlersDiags.length === 0) {
        st.textContent = "✓ Handlers clean";
        st.style.color = "var(--teal)";
      } else {
        const d0 = this.handlersDiags[0];
        st.textContent = "⚠ Ln " + (d0.line || 1) + ": " + (d0.message || "error");
        st.style.color = "var(--red)";
      }
      this._renderCbHighlight();
    }

    _renderCbHighlight() {
      const cbIn = document.getElementById("des-cb-input");
      const cbBack = document.getElementById("des-cb-backdrop");
      const cbScroll = document.getElementById("des-cb-scroll");
      if (!cbIn || !cbBack || !cbScroll) return;

      const text = cbIn.value;
      const pos = cbIn.selectionStart || 0;
      const activeLine = text.slice(0, pos).split("\n").length;
      const diagMap = {};
      (this.handlersDiags || []).forEach((d) => {
        if (d.line) diagMap[d.line] = { severity: d.severity || "error", message: d.message || "" };
      });
      cbBack.innerHTML = global.StradaLang.highlightStrada(text, activeLine, diagMap) + "\n";

      cbIn.style.height = "auto";
      const h = Math.max(cbScroll.clientHeight, cbBack.scrollHeight + 40);
      const w = Math.max(cbScroll.clientWidth, cbBack.scrollWidth + 40);
      cbIn.style.height = h + "px";
      cbIn.style.width = w + "px";
    }

    _jumpCbToLine(lineNum) {
      this.setViewMode("split");
      this.setRightTab("handlers");
      const cbIn = document.getElementById("des-cb-input");
      const cbScroll = document.getElementById("des-cb-scroll");
      const lines = cbIn.value.split("\n");
      const target = Math.max(1, Math.min(lines.length, lineNum || 1));
      let offset = 0;
      for (let i = 0; i < target - 1; i++) offset += lines[i].length + 1;
      cbIn.focus();
      cbIn.setSelectionRange(offset, offset);
      cbScroll.scrollTop = Math.max(0, (target - 4) * 21);
      this._renderCbHighlight();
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

      // Save latest textarea content before ensuring handler stub
      if (window.form_handlers_load && this.formPath && this.handlersContent) {
        await window.fs_write(this.handlersPath, this.handlersContent);
      }
      if (window.form_ensure_handler && this.formPath) {
        const res = await window.form_ensure_handler(this.formPath, this.form, fnName, w.id, ev);
        if (res && res.ok) {
          this.handlersPath = res.path;
          this.handlersContent = res.content || "";
          document.getElementById("des-cb-input").value = this.handlersContent;
          this._changed();
          this._jumpCbToLine(res.line || 1);
          this._runCbCheck();
          if (this.hooks.onStatus) {
            this.hooks.onStatus((res.created ? "Created handler " : "Editing handler ") + fnName + "(scalar $ctx)");
          }
          return;
        }
      }
      this._changed();
    }

    async openHandlerForMenuItem(menuObj, itemObj, miIdx, iiIdx) {
      if (!itemObj) return;
      const curVal = String(itemObj.onClick || "").trim();
      const base = itemObj.action || ((menuObj.title || "menu") + "_" + (itemObj.label || iiIdx));
      const fnName = /^[A-Za-z_][A-Za-z0-9_]*$/.test(curVal)
        ? curVal
        : ("on_menu_" + sanitizeIdent(base, "item"));
      itemObj.onClick = fnName;

      if (this.handlersPath && this.handlersContent) {
        await window.fs_write(this.handlersPath, this.handlersContent);
      }
      if (window.form_ensure_handler && this.formPath) {
        const res = await window.form_ensure_handler(this.formPath, this.form, fnName, "menu_" + (itemObj.label || "item"), "onClick");
        if (res && res.ok) {
          this.handlersPath = res.path;
          this.handlersContent = res.content || "";
          document.getElementById("des-cb-input").value = this.handlersContent;
          this._changed();
          this._jumpCbToLine(res.line || 1);
          this._runCbCheck();
          if (this.hooks.onStatus) {
            this.hooks.onStatus((res.created ? "Created menu handler " : "Editing menu handler ") + fnName + "(scalar $ctx)");
          }
          return;
        }
      }
      this._changed();
    }

    async _handleVbGo() {
      const objKey = document.getElementById("des-vb-obj").value;
      const evName = document.getElementById("des-vb-ev").value || "onClick";
      if (!objKey) return;
      if (objKey.startsWith("menu:")) {
        const parts = objKey.split(":");
        const mi = parseInt(parts[1], 10);
        const ii = parseInt(parts[2], 10);
        const m = (this.form.menubar || [])[mi];
        const it = m && (m.items || [])[ii];
        if (m && it) await this.openHandlerForMenuItem(m, it, mi, ii);
      } else {
        const w = this.form.widgets.find((x) => x.id === objKey);
        if (w) await this.openHandlerForWidget(w, evName);
      }
    }

    _refreshVbSelectors() {
      const objSel = document.getElementById("des-vb-obj");
      const evSel = document.getElementById("des-vb-ev");
      if (!objSel || !evSel) return;

      const curObj = objSel.value;
      let opts = "";
      this.form.widgets.forEach((w) => {
        opts += '<option value="' + global.StradaLang.escHtml(w.id) + '">' +
          global.StradaLang.escHtml(w.id + " (" + w.type + ")") + "</option>";
      });
      (this.form.menubar || []).forEach((m, mi) => {
        (m.items || []).forEach((it, ii) => {
          if (it.type === "separator" || it.type === "quit") return;
          opts += '<option value="menu:' + mi + ":" + ii + '">' +
            global.StradaLang.escHtml("Menu: " + (m.title || "Menu") + " → " + (it.label || "Item")) + "</option>";
        });
      });
      objSel.innerHTML = opts;

      const selW = this.form.widgets[this.selectedIndex];
      if (selW && this.inspectorMode === "widget") {
        objSel.value = selW.id;
      } else if (curObj) {
        objSel.value = curObj;
      }

      if (evSel.options.length === 0) {
        evSel.innerHTML = EVENT_SPECS.map((s) =>
          '<option value="' + s.key + '">' + global.StradaLang.escHtml(s.key) + "</option>"
        ).join("");
      }
    }

    _renderPalette() {
      const grid = document.getElementById("des-toolbox-grid");
      grid.innerHTML = "";
      WIDGET_PALETTE.forEach((item) => {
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

    async loadForm(jsonOrObj, formPath) {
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
      this.selectedIndex = this.form.widgets.length > 0 ? 0 : -1;
      this.selectedMenuIndex = this.form.menubar.length > 0 ? 0 : -1;
      this.selectedMenuItemIndex = 0;
      this.openMenuDropdown = -1;

      if (this.formPath && window.form_handlers_load) {
        const res = await window.form_handlers_load(this.formPath, this.form);
        if (res && res.ok) {
          this.handlersPath = res.path;
          this.handlersContent = res.content || "";
          document.getElementById("des-cb-input").value = this.handlersContent;
          this._renderCbHighlight();
          this._runCbCheck();
        }
      }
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
      this.inspectorMode = "widget";
      this._changed();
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

    _changed() {
      if (this.hooks.onDirty) this.hooks.onDirty();
      this.render();
      this.refreshCodegen();
    }

    async refreshCodegen() {
      try {
        const res = await window.form_generate(this.form, this.form.engine);
        if (res && res.ok) {
          this.generatedCode = res.code;
          const pre = document.getElementById("des-codegen-pre");
          pre.innerHTML = global.StradaLang.highlightStrada(res.code, -1, null);
        }
      } catch (e) {
        document.getElementById("des-codegen-pre").textContent = "Codegen error: " + e.message;
      }
    }

    render() {
      document.getElementById("des-engine").value = this.form.engine || "libui";
      const menuBtn = document.getElementById("des-menus-btn");
      if (menuBtn) menuBtn.classList.toggle("active", this.inspectorMode === "menu");
      this._refreshVbSelectors();
      this._renderCanvas();
      this._renderInspector();
    }

    _buildWidgetNode(w, idx) {
      const node = document.createElement("div");
      node.className = "w-node" + (this.inspectorMode === "widget" && idx === this.selectedIndex ? " selected" : "");
      node.draggable = true;
      node.title = "Click to select · Double-click to edit Code-Behind handler";

      node.addEventListener("click", (ev) => {
        ev.stopPropagation();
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
      node.addEventListener("dragstart", () => { this.dragIndex = idx; });
      node.addEventListener("dragover", (ev) => ev.preventDefault());
      node.addEventListener("drop", (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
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
        '<button class="icon-btn" title="Edit Code-Behind Handler">{ }</button>' +
        '<button class="icon-btn" title="Move Up">↑</button>' +
        '<button class="icon-btn" title="Move Down">↓</button>' +
        '<button class="icon-btn" title="Delete">✕</button>';
      const [bCode, bUp, bDn, bDel] = acts.querySelectorAll("button");
      bCode.addEventListener("click", (e) => { e.stopPropagation(); this.openHandlerForWidget(w, defaultEventForType(w.type)); });
      bUp.addEventListener("click", (e) => { e.stopPropagation(); this.moveWidget(idx, -1); });
      bDn.addEventListener("click", (e) => { e.stopPropagation(); this.moveWidget(idx, 1); });
      bDel.addEventListener("click", (e) => { e.stopPropagation(); this.deleteWidget(idx); });
      node.appendChild(acts);

      const body = document.createElement("div");
      body.innerHTML = this._renderWidgetMock(w);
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
      frame.className = "preview-frame engine-" + eng;

      if (isMobile) {
        frame.innerHTML = '<div class="phone-notch"><div class="phone-island"></div></div>';
      }

      const tb = document.createElement("div");
      tb.className = "preview-titlebar";
      if (eng === "libui" || eng === "webview") {
        tb.innerHTML = '<div class="mac-dots"><i></i><i></i><i></i></div><span>' +
          global.StradaLang.escHtml(this.form.title || "Strada App") +
          '</span><span style="font-size:10px;color:var(--text-faint);">' + eng + "</span>";
      } else if (eng === "gtk4") {
        tb.innerHTML = '<span style="font-size:10px;color:var(--teal);">GTK 4</span><span>' +
          global.StradaLang.escHtml(this.form.title || "Strada App") +
          '</span><span style="font-size:11px;color:var(--text-dim);">✕</span>';
      } else {
        tb.innerHTML = '<span style="font-size:11px;color:var(--teal);">9:41</span><span>' +
          global.StradaLang.escHtml(this.form.title || "Mobile App") +
          '</span><span style="font-size:10px;color:var(--text-faint);">iOS/Android</span>';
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
          items: [{ label: "Action", type: "item", action: "custom.act", shortcut: "", onClick: 'say("Menu clicked");' }]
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

      canvas.addEventListener("click", () => {
        if (this.openMenuDropdown >= 0) {
          this.openMenuDropdown = -1;
          this.render();
        }
      });
      canvas.addEventListener("dragover", (ev) => ev.preventDefault());
      canvas.addEventListener("drop", (ev) => {
        ev.preventDefault();
        const newType = ev.dataTransfer.getData("text/strada-widget");
        if (newType) this.addWidget(newType);
      });

      if (this.form.widgets.length === 0) {
        const empty = document.createElement("div");
        empty.style.cssText = "padding:32px;text-align:center;color:var(--text-faint);border:1px dashed var(--border-strong);border-radius:8px;grid-column:1 / -1;";
        empty.textContent = "Click or drag widgets from the left Toolbox. Double-click any widget to edit its Code-Behind.";
        canvas.appendChild(empty);
      }

      let curRowName = "";
      let curRowEl = null;
      this.form.widgets.forEach((w, idx) => {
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
      if (isMobile) {
        const home = document.createElement("div");
        home.className = "phone-home";
        home.innerHTML = '<div class="phone-bar"></div>';
        frame.appendChild(home);
      }

      vp.innerHTML = "";
      vp.appendChild(frame);
    }

    _renderWidgetMock(w) {
      const esc = global.StradaLang.escHtml;
      const text = esc(w.text || w.label || w.id);
      const lbl = w.label ? '<div style="font-size:11px;color:var(--text-dim);margin-bottom:3px;">' + esc(w.label) + "</div>" : "";
      switch (w.type) {
        case "label":
          return '<div class="mock-lbl ' + (w.style === "heading" ? "heading" : "") + '">' + text + "</div>";
        case "button":
          return '<div class="mock-btn ' + (w.style || "") + '">' + text + "</div>";
        case "entry":
          return lbl + '<div class="mock-input">' + esc(w.value || w.placeholder || "Text entry...") + "</div>";
        case "password":
          return lbl + '<div class="mock-input">••••••••</div>';
        case "textarea":
          return lbl + '<div class="mock-input" style="min-height:54px;">' + esc(w.value || w.placeholder || "Multiline text...") + "</div>";
        case "checkbox":
          return '<div style="display:flex;align-items:center;gap:8px;font-size:13px;">' + (w.checked ? "☑" : "☐") + " <span>" + text + "</span></div>";
        case "switch":
          return '<div style="display:flex;justify-content:space-between;align-items:center;font-size:13px;"><span>' + text + '</span><span style="padding:2px 9px;border-radius:12px;background:' + (w.checked ? "var(--accent)" : "var(--surface-2)") + ';font-size:11px;">' + (w.checked ? "ON" : "OFF") + "</span></div>";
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
      const esc = global.StradaLang.escHtml;
      const layout = this.form.layout || "vertical";
      let html =
        '<div class="prop-group">' +
        '<div style="font-size:11px;font-weight:700;color:var(--teal);text-transform:uppercase;">Form Layout &amp; Properties</div>' +
        '<div class="prop-row"><label>Window Title</label><input id="fp-title" value="' + esc(this.form.title || "") + '"></div>' +
        '<div class="prop-row"><label>Layout Mode</label><select id="fp-layout">' +
        '<option value="vertical"' + (layout === "vertical" ? " selected" : "") + ">Vertical Stack</option>" +
        '<option value="grid2"' + (layout === "grid2" ? " selected" : "") + ">2-Column Grid</option>" +
        '<option value="horizontal"' + (layout === "horizontal" ? " selected" : "") + ">Horizontal Row</option>" +
        "</select></div>" +
        '<div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;">' +
        '<div class="prop-row"><label>Width</label><input id="fp-w" type="number" value="' + (this.form.width || 520) + '"></div>' +
        '<div class="prop-row"><label>Height</label><input id="fp-h" type="number" value="' + (this.form.height || 440) + '"></div>' +
        "</div>" +
        '<div class="prop-row"><label>Padding / Spacing</label><input id="fp-pad" type="number" value="' + (this.form.padding ?? 16) + '"></div>' +
        "</div>";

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
          '<div class="prop-row"><label>ID / Variable Name</label><input id="wp-id" value="' + esc(w.id || "") + '"></div>' +
          '<div style="display:grid;grid-template-columns:1fr auto;gap:6px;align-items:end;">' +
          '<div class="prop-row"><label>Horizontal Row Group (optional)</label><input id="wp-rg" placeholder="e.g. actions" value="' + esc(w.rowGroup || "") + '"></div>' +
          '<div class="prop-row" style="padding-bottom:5px;"><label><input id="wp-exp" type="checkbox"' + (w.expand ? " checked" : "") + "> Fill</label></div>" +
          "</div>";
        if (w.type === "label" || w.type === "button" || w.type === "checkbox" || w.type === "switch") {
          html += '<div class="prop-row"><label>Text</label><input id="wp-text" value="' + esc(w.text || "") + '"></div>';
        }
        if (w.type === "entry" || w.type === "password" || w.type === "textarea" || w.type === "slider" || w.type === "spinbox" || w.type === "dropdown") {
          html += '<div class="prop-row"><label>Label</label><input id="wp-label" value="' + esc(w.label || "") + '"></div>';
        }
        if (w.type === "entry" || w.type === "password" || w.type === "textarea") {
          html += '<div class="prop-row"><label>Placeholder</label><input id="wp-ph" value="' + esc(w.placeholder || "") + '"></div>';
        }
        if (w.type === "entry" || w.type === "textarea" || w.type === "slider" || w.type === "spinbox" || w.type === "progress") {
          html += '<div class="prop-row"><label>Initial Value</label><input id="wp-val" value="' + esc(String(w.value ?? "")) + '"></div>';
        }
        if (w.type === "slider" || w.type === "spinbox") {
          html +=
            '<div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;">' +
            '<div class="prop-row"><label>Min</label><input id="wp-min" type="number" value="' + (w.min ?? 0) + '"></div>' +
            '<div class="prop-row"><label>Max</label><input id="wp-max" type="number" value="' + (w.max ?? 100) + '"></div>' +
            "</div>";
        }
        if (w.type === "dropdown" || w.type === "radio") {
          html += '<div class="prop-row"><label>Options (comma-separated)</label><input id="wp-opts" value="' + esc(optsStr) + '"></div>';
        }
        if (w.type === "checkbox" || w.type === "switch") {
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

        // Universal Multi-Event Triggers Section (Code-Behind + inline support)
        html += '<div class="prop-group">' +
          '<div style="font-size:11px;font-weight:700;color:var(--teal);text-transform:uppercase;">Events &amp; Code-Behind</div>' +
          '<div style="display:flex;gap:6px;">' +
          '<select id="wp-ev-add" class="tb-select" style="flex:1;">' +
          '<option value="">+ Add Event Handler...</option>' +
          EVENT_SPECS.map((s) => '<option value="' + s.key + '">' + esc(s.key + " — " + s.label) + "</option>").join("") +
          "</select></div>";

        const activeEvents = Object.keys(w.events).filter((k) => w.events[k] !== undefined);
        if (activeEvents.length === 0) {
          html += '<div style="font-size:11px;color:var(--text-faint);">Double-click this widget on the form canvas or pick an event above to jump into its Strada handler function.</div>';
        }
        activeEvents.forEach((ek) => {
          html +=
            '<div class="ev-card">' +
            '<div class="ev-card-hdr"><span>⚡ ' + esc(ek) + '</span>' +
            '<div style="display:flex;gap:4px;">' +
            '<button type="button" class="tb-btn wp-ev-jump" data-ev="' + esc(ek) + '" style="padding:1px 6px;font-size:10px;">Edit ↗</button>' +
            '<button type="button" class="icon-btn wp-ev-del" data-ev="' + esc(ek) + '" title="Remove Event">✕</button></div></div>' +
            '<input class="wp-ev-code" data-ev="' + esc(ek) + '" value="' + esc(w.events[ek] || "") + '" placeholder="handler_fn_name">' +
            "</div>";
        });
        html += "</div>";
      }

      pane.innerHTML = html;

      const bind = (id, fn) => {
        const el = document.getElementById(id);
        if (el) el.addEventListener("input", fn);
      };
      bind("fp-title", (e) => { this.form.title = e.target.value; this._changed(); });
      const fpLayout = document.getElementById("fp-layout");
      if (fpLayout) fpLayout.addEventListener("change", (e) => { this.form.layout = e.target.value; this._changed(); });
      bind("fp-w", (e) => { this.form.width = parseInt(e.target.value, 10) || 400; this._changed(); });
      bind("fp-h", (e) => { this.form.height = parseInt(e.target.value, 10) || 300; this._changed(); });
      bind("fp-pad", (e) => { this.form.padding = parseInt(e.target.value, 10) || 0; this._changed(); });

      if (w) {
        const defBtn = document.getElementById("wp-edit-def");
        if (defBtn) defBtn.addEventListener("click", () => this.openHandlerForWidget(w, defaultEventForType(w.type)));
        bind("wp-id", (e) => { w.id = e.target.value; this._changed(); });
        bind("wp-rg", (e) => { w.rowGroup = e.target.value; this._changed(); });
        const expEl = document.getElementById("wp-exp");
        if (expEl) expEl.addEventListener("change", (e) => { w.expand = e.target.checked ? 1 : 0; this._changed(); });
        bind("wp-text", (e) => { w.text = e.target.value; this._changed(); });
        bind("wp-label", (e) => { w.label = e.target.value; this._changed(); });
        bind("wp-ph", (e) => { w.placeholder = e.target.value; this._changed(); });
        bind("wp-val", (e) => { w.value = e.target.value; this._changed(); });
        bind("wp-min", (e) => { w.min = parseInt(e.target.value, 10) || 0; this._changed(); });
        bind("wp-max", (e) => { w.max = parseInt(e.target.value, 10) || 100; this._changed(); });
        bind("wp-opts", (e) => {
          w.options = e.target.value.split(",").map((s) => s.trim()).filter(Boolean);
          this._changed();
        });
        const chkEl = document.getElementById("wp-chk");
        if (chkEl) chkEl.addEventListener("change", (e) => { w.checked = e.target.checked ? 1 : 0; this._changed(); });
        const stEl = document.getElementById("wp-style");
        if (stEl) stEl.addEventListener("change", (e) => { w.style = e.target.value; this._changed(); });

        const addEvEl = document.getElementById("wp-ev-add");
        if (addEvEl) {
          addEvEl.addEventListener("change", (e) => {
            const ek = e.target.value;
            if (!ek) return;
            this.openHandlerForWidget(w, ek);
          });
        }
        pane.querySelectorAll(".wp-ev-jump").forEach((b) => {
          b.addEventListener("click", () => this.openHandlerForWidget(w, b.dataset.ev));
        });
        pane.querySelectorAll(".wp-ev-code").forEach((inp) => {
          inp.addEventListener("input", (e) => {
            const ek = inp.dataset.ev;
            w.events[ek] = e.target.value;
            if (ek === "onClick") w.onClick = e.target.value;
            if (this.hooks.onDirty) this.hooks.onDirty();
            this.refreshCodegen();
          });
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
            '<div class="prop-row"><label>Handler Function or Strada Snippet</label><input id="mi-code" placeholder="on_menu_action" value="' + esc(curItem.onClick || "") + '"></div>' +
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
        if (mTitle) mTitle.addEventListener("input", (e) => { curMenu.title = e.target.value; this._changed(); });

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
          bindI("mi-label", (e) => { curItem.label = e.target.value; this._changed(); });
          const miType = document.getElementById("mi-type");
          if (miType) miType.addEventListener("change", (e) => { curItem.type = e.target.value; this._changed(); });
          bindI("mi-sc", (e) => { curItem.shortcut = e.target.value; this._changed(); });
          bindI("mi-act", (e) => { curItem.action = e.target.value; this._changed(); });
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
  }

  global.FormDesigner = FormDesigner;
  global.createDefaultForm = createDefaultForm;
})(window);
