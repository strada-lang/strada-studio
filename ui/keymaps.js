// Keymap engine for Strada Studio: Standard IDE, Vi/Vim modal, and Emacs modes.
(function (global) {
  "use strict";

  class UndoHistory {
    constructor(initialValue = "", selStart = 0, selEnd = 0, maxSize = 500) {
      this.maxSize = Math.max(2, maxSize || 500);
      this.coalesceMs = 650;
      this.reset(initialValue, selStart, selEnd);
    }

    reset(value = "", selStart = 0, selEnd = 0) {
      this.undoStack = [{
        value: String(value ?? ""),
        selStart: Number(selStart) || 0,
        selEnd: Number(selEnd) || 0,
        time: 0,
        kind: "init"
      }];
      this.redoStack = [];
      this.groupBroken = true;
    }

    breakGroup() {
      this.groupBroken = true;
    }

    canUndo() {
      return this.undoStack.length > 1;
    }

    canRedo() {
      return this.redoStack.length > 0;
    }

    record(value, selStart = 0, selEnd = 0, kind = "edit", now = Date.now()) {
      const val = String(value ?? "");
      const s = Number(selStart) || 0;
      const e = Number(selEnd) || 0;
      const top = this.undoStack[this.undoStack.length - 1];
      if (top && val === top.value) return false;

      let canCoalesce = false;
      if (!this.groupBroken &&
          this.undoStack.length > 1 &&
          (kind === "insert" || kind === "delete") &&
          top && top.kind === kind &&
          (now - top.time) <= this.coalesceMs &&
          Math.abs(val.length - top.value.length) === 1) {
        if (kind === "delete") {
          canCoalesce = true;
        } else {
          const ch = (s > 0 && s <= val.length) ? val[s - 1] : "";
          const prevCh = (s > 1 && s <= val.length) ? val[s - 2] : "";
          if (ch !== "\n" && ch !== "\r" && !(/\s/.test(ch) && /\S/.test(prevCh))) {
            canCoalesce = true;
          }
        }
      }

      if (canCoalesce) {
        top.value = val;
        top.selStart = s;
        top.selEnd = e;
        top.time = now;
        this.redoStack = [];
        return true;
      }

      this.undoStack.push({ value: val, selStart: s, selEnd: e, time: now, kind });
      if (this.undoStack.length > this.maxSize) {
        this.undoStack.shift();
      }
      this.redoStack = [];
      this.groupBroken = (kind !== "insert" && kind !== "delete");
      return true;
    }

    undo() {
      if (this.undoStack.length <= 1) return null;
      const cur = this.undoStack.pop();
      this.redoStack.push(cur);
      this.groupBroken = true;
      return this.undoStack[this.undoStack.length - 1];
    }

    redo() {
      if (this.redoStack.length === 0) return null;
      const next = this.redoStack.pop();
      this.undoStack.push(next);
      this.groupBroken = true;
      return next;
    }
  }

  class KeymapController {
    constructor(textarea, hooks) {
      this.ta = textarea;
      this.hooks = hooks || {}; // { onModeChange, onCommand, onChange, onUndo, onRedo, onUndoBreak, onStatus, onSave, onBuild, onRun, onFind, onAutocomplete }
      this.mode = "ide";        // "ide" | "vim" | "emacs"
      this.vimState = "NORMAL"; // "NORMAL" | "INSERT" | "VISUAL" | "COMMAND" | "SEARCH"
      this.vimPending = "";     // "d", "y", "g", "c", "r", ">", "<"
      this.vimVisualAnchor = 0;
      this.vimRegister = "";
      this.vimRegisterLinewise = false;
      this.vimCmdBuf = "";
      this.lastSearch = "";

      this.emacsPrefix = "";    // "", "C-x", "M-g"
      this.emacsMark = null;
      this.emacsKillRing = "";
      this.emacsLastWasKill = false;
    }

    setMode(m) {
      this.mode = m;
      this.vimState = "NORMAL";
      this.vimPending = "";
      this.emacsPrefix = "";
      this.emacsMark = null;
      this._emitMode();
    }

    _emitMode() {
      let badge = "IDE";
      let msg = "";
      if (this.mode === "vim") {
        badge = "VIM · " + this.vimState;
        if (this.vimState === "COMMAND") msg = ":" + this.vimCmdBuf;
        else if (this.vimState === "SEARCH") msg = "/" + this.vimCmdBuf;
        else if (this.vimPending) msg = "pending: " + this.vimPending;
      } else if (this.mode === "emacs") {
        badge = "EMACS";
        if (this.emacsPrefix) msg = this.emacsPrefix + " -";
        else if (this.emacsMark !== null) msg = "Mark set";
      }
      if (this.hooks.onModeChange) this.hooks.onModeChange(badge, msg, this.mode, this.vimState);
    }

    // Text helpers
    _val() { return this.ta.value; }

    _setVal(newVal, selStart, selEnd) {
      this.ta.value = newVal;
      const s = Math.max(0, Math.min(newVal.length, selStart));
      const e = Math.max(0, Math.min(newVal.length, selEnd !== undefined ? selEnd : s));
      this.ta.setSelectionRange(s, e);
      if (this.hooks.onChange) this.hooks.onChange("programmatic");
    }

    _lineBounds(pos) {
      const v = this._val();
      const start = v.lastIndexOf("\n", Math.max(0, pos - 1)) + 1;
      let end = v.indexOf("\n", pos);
      if (end < 0) end = v.length;
      return { start, end };
    }

    _moveVert(pos, delta) {
      const v = this._val();
      const cur = this._lineBounds(pos);
      const col = pos - cur.start;
      if (delta < 0) {
        if (cur.start === 0) return 0;
        const prevEnd = cur.start - 1;
        const prev = this._lineBounds(prevEnd);
        return Math.min(prev.end, prev.start + col);
      } else {
        if (cur.end >= v.length) return v.length;
        const nextStart = cur.end + 1;
        const next = this._lineBounds(nextStart);
        return Math.min(next.end, nextStart + col);
      }
    }

    _wordForward(pos) {
      const v = this._val();
      let i = pos;
      if (i >= v.length) return v.length;
      if (/\w/.test(v[i])) {
        while (i < v.length && /\w/.test(v[i])) i++;
      } else if (!/\s/.test(v[i])) {
        while (i < v.length && !/\w|\s/.test(v[i])) i++;
      }
      while (i < v.length && /\s/.test(v[i])) i++;
      return i;
    }

    _wordBackward(pos) {
      const v = this._val();
      let i = Math.max(0, pos - 1);
      while (i > 0 && /\s/.test(v[i])) i--;
      if (i > 0 && /\w/.test(v[i])) {
        while (i > 0 && /\w/.test(v[i - 1])) i--;
      } else {
        while (i > 0 && !/\w|\s/.test(v[i - 1])) i--;
      }
      return i;
    }

    _toggleComment() {
      const v = this._val();
      const s = this.ta.selectionStart;
      const e = this.ta.selectionEnd;
      const b1 = this._lineBounds(s).start;
      const b2 = this._lineBounds(e).end;
      const block = v.slice(b1, b2);
      const lines = block.split("\n");
      const allCommented = lines.every(l => l.trim() === "" || /^\s*#/.test(l));
      const updated = lines.map(l => {
        if (allCommented) return l.replace(/^(\s*)#\s?/, "$1");
        return l.trim() === "" ? l : l.replace(/^(\s*)/, "$1# ");
      }).join("\n");
      this._setVal(v.slice(0, b1) + updated + v.slice(b2), b1, b1 + updated.length);
    }

    _indentSelection(outdent) {
      const v = this._val();
      const s = this.ta.selectionStart;
      const e = this.ta.selectionEnd;
      if (s === e && !outdent) {
        const next = v.slice(0, s) + "    " + v.slice(e);
        this._setVal(next, s + 4);
        return;
      }
      const b1 = this._lineBounds(s).start;
      const b2 = this._lineBounds(e).end;
      const lines = v.slice(b1, b2).split("\n");
      const updated = lines.map(l => {
        if (outdent) return l.replace(/^(?:    |\t)/, "");
        return "    " + l;
      }).join("\n");
      this._setVal(v.slice(0, b1) + updated + v.slice(b2), b1, b1 + updated.length);
    }

    _autoIndentNewline() {
      const v = this._val();
      const s = this.ta.selectionStart;
      const e = this.ta.selectionEnd;
      const { start } = this._lineBounds(s);
      const lineBefore = v.slice(start, s);
      const indentMatch = lineBefore.match(/^(\s*)/);
      let indent = indentMatch ? indentMatch[1] : "";
      if (/\{\s*$/.test(lineBefore)) indent += "    ";
      const next = v.slice(0, s) + "\n" + indent + v.slice(e);
      this._setVal(next, s + 1 + indent.length);
    }

    _matchBracket(pos) {
      const v = this._val();
      const pairs = { "(": ")", "[": "]", "{": "}", ")": "(", "]": "[", "}": "{" };
      const ch = v[pos];
      if (!pairs[ch]) return pos;
      const target = pairs[ch];
      const forward = (ch === "(" || ch === "[" || ch === "{");
      let depth = 0;
      if (forward) {
        for (let i = pos; i < v.length; i++) {
          if (v[i] === ch) depth++;
          else if (v[i] === target && --depth === 0) return i;
        }
      } else {
        for (let i = pos; i >= 0; i--) {
          if (v[i] === ch) depth++;
          else if (v[i] === target && --depth === 0) return i;
        }
      }
      return pos;
    }

    _moveLine(delta) {
      const v = this._val();
      const lines = v.split("\n");
      const pos = this.ta.selectionStart || 0;
      const before = v.slice(0, pos);
      const li = before.split("\n").length - 1;
      const col = pos - (before.lastIndexOf("\n") + 1);
      const target = li + delta;
      if (target < 0 || target >= lines.length) return;
      const tmp = lines[li];
      lines[li] = lines[target];
      lines[target] = tmp;
      const next = lines.join("\n");
      let off = 0;
      for (let i = 0; i < target; i++) off += lines[i].length + 1;
      off += Math.min(col, lines[target].length);
      this._setVal(next, off, off);
    }

    _duplicateLine() {
      const v = this._val();
      const pos = this.ta.selectionStart || 0;
      const { start, end } = this._lineBounds(pos);
      const lineText = v.slice(start, end);
      const next = v.slice(0, end) + "\n" + lineText + v.slice(end);
      const newPos = pos + lineText.length + 1;
      this._setVal(next, newPos, newPos);
    }

    _deleteLine() {
      const v = this._val();
      const pos = this.ta.selectionStart || 0;
      const { start, end } = this._lineBounds(pos);
      const delStart = (end < v.length) ? start : Math.max(0, start - 1);
      const delEnd = (end < v.length) ? end + 1 : end;
      const next = v.slice(0, delStart) + v.slice(delEnd);
      const newPos = Math.min(start, next.length);
      this._setVal(next, newPos, newPos);
    }

    handleKeyDown(ev) {
      const mod = ev.metaKey || ev.ctrlKey;
      const kl = ev.key.toLowerCase();

      // Visual Studio Navigation & Refactoring
      if (ev.key === "F12") {
        ev.preventDefault();
        if (ev.shiftKey) { if (this.hooks.onFindRefs) this.hooks.onFindRefs(); }
        else { if (this.hooks.onGoToDef) this.hooks.onGoToDef(); }
        return true;
      }
      if (ev.key === "F2" && !mod && !ev.altKey) {
        ev.preventDefault();
        if (this.hooks.onRenameSym) this.hooks.onRenameSym();
        return true;
      }
      if (ev.shiftKey && ev.altKey && kl === "f") {
        ev.preventDefault();
        if (this.hooks.onFormat) this.hooks.onFormat();
        return true;
      }
      if (ev.shiftKey && ev.altKey && ev.key === "ArrowDown") {
        ev.preventDefault();
        this._duplicateLine();
        return true;
      }
      if (ev.altKey && !ev.shiftKey && !mod && (ev.key === "ArrowUp" || ev.key === "ArrowDown")) {
        ev.preventDefault();
        this._moveLine(ev.key === "ArrowUp" ? -1 : 1);
        return true;
      }
      if (mod && ev.shiftKey && kl === "k") {
        ev.preventDefault();
        this._deleteLine();
        return true;
      }
      if (mod && !ev.shiftKey && kl === "p" && !(this.mode === "emacs" && ev.ctrlKey && !ev.metaKey)) {
        ev.preventDefault();
        if (this.hooks.onQuickOpen) this.hooks.onQuickOpen();
        return true;
      }
      if (mod && !ev.shiftKey && kl === "g" && !(this.mode === "emacs" && ev.ctrlKey && !ev.metaKey)) {
        ev.preventDefault();
        if (this.hooks.onGoToLine) this.hooks.onGoToLine();
        return true;
      }

      // Undo / Redo across modes (Cmd/Ctrl+Z, Shift+Cmd/Ctrl+Z, Cmd/Ctrl+Y)
      if (mod && !ev.shiftKey && kl === "z" && !(this.mode === "emacs" && ev.ctrlKey && !ev.metaKey)) {
        ev.preventDefault();
        if (this.hooks.onUndo) this.hooks.onUndo();
        return true;
      }
      if ((mod && ev.shiftKey && kl === "z") ||
          (mod && !ev.shiftKey && kl === "y" && !(this.mode === "emacs" && ev.ctrlKey && !ev.metaKey))) {
        ev.preventDefault();
        if (this.hooks.onRedo) this.hooks.onRedo();
        return true;
      }

      // Global IDE shortcuts across all modes
      if (mod && kl === "s" && !(this.mode === "emacs" && ev.ctrlKey && !ev.metaKey)) {
        ev.preventDefault();
        if (this.hooks.onSave) this.hooks.onSave();
        return true;
      }
      if (mod && kl === "b") {
        ev.preventDefault();
        if (this.hooks.onBuild) this.hooks.onBuild();
        return true;
      }
      if (((mod && kl === "r") && !(this.mode === "vim" && this.vimState === "NORMAL" && ev.ctrlKey && !ev.metaKey)) || ev.key === "F5") {
        ev.preventDefault();
        if (this.hooks.onRun) this.hooks.onRun();
        return true;
      }
      if (mod && ev.shiftKey && ev.key.toLowerCase() === "p") {
        ev.preventDefault();
        if (this.hooks.onPalette) this.hooks.onPalette();
        return true;
      }
      if (mod && ev.key.toLowerCase() === "f") {
        ev.preventDefault();
        if (this.hooks.onFind) this.hooks.onFind();
        return true;
      }
      if (mod && ev.key === "/") {
        ev.preventDefault();
        this._toggleComment();
        return true;
      }
      if (ev.ctrlKey && ev.code === "Space" && this.mode !== "emacs") {
        ev.preventDefault();
        if (this.hooks.onAutocomplete) this.hooks.onAutocomplete(true);
        return true;
      }

      if (this.mode === "vim") return this._handleVim(ev);
      if (this.mode === "emacs") return this._handleEmacs(ev);
      return this._handleStandard(ev);
    }

    _handleStandard(ev) {
      if (ev.key === "Tab") {
        ev.preventDefault();
        this._indentSelection(ev.shiftKey);
        return true;
      }
      if (ev.key === "Enter" && !ev.shiftKey && !ev.metaKey && !ev.ctrlKey) {
        ev.preventDefault();
        this._autoIndentNewline();
        return true;
      }
      return false;
    }

    _handleVim(ev) {
      const k = ev.key;

      // Command / Search minibuffer input
      if (this.vimState === "COMMAND" || this.vimState === "SEARCH") {
        ev.preventDefault();
        if (k === "Escape") {
          this.vimState = "NORMAL";
          this.vimCmdBuf = "";
          this._emitMode();
          return true;
        }
        if (k === "Backspace") {
          this.vimCmdBuf = this.vimCmdBuf.slice(0, -1);
          this._emitMode();
          return true;
        }
        if (k === "Enter") {
          const cmd = this.vimCmdBuf.trim();
          const kind = this.vimState;
          this.vimState = "NORMAL";
          this.vimCmdBuf = "";
          if (kind === "COMMAND") this._execVimEx(cmd);
          else this._execVimSearch(cmd, 1);
          this._emitMode();
          return true;
        }
        if (k.length === 1 && !ev.ctrlKey && !ev.metaKey) {
          this.vimCmdBuf += k;
          this._emitMode();
        }
        return true;
      }

      if (this.vimState === "INSERT") {
        if (k === "Escape" || (ev.ctrlKey && k === "[")) {
          ev.preventDefault();
          this.vimState = "NORMAL";
          const pos = Math.max(0, this.ta.selectionStart - 1);
          this.ta.setSelectionRange(pos, pos);
          if (this.hooks.onUndoBreak) this.hooks.onUndoBreak();
          this._emitMode();
          return true;
        }
        return this._handleStandard(ev);
      }

      if (ev.metaKey) return false;
      ev.preventDefault();
      const v = this._val();
      let pos = this.ta.selectionStart;

      if (k === "Escape") {
        this.vimState = "NORMAL";
        this.vimPending = "";
        this.ta.setSelectionRange(pos, pos);
        this._emitMode();
        return true;
      }

      // Single-char replace pending
      if (this.vimPending === "r" && k.length === 1) {
        this.vimPending = "";
        if (pos < v.length && v[pos] !== "\n") {
          this._setVal(v.slice(0, pos) + k + v.slice(pos + 1), pos);
        }
        this._emitMode();
        return true;
      }

      // Operator-pending two-key commands
      if (this.vimPending) {
        const combo = this.vimPending + k;
        this.vimPending = "";
        if (combo === "dd" || combo === "cc") {
          const { start, end } = this._lineBounds(pos);
          const delEnd = end < v.length ? end + 1 : end;
          const delStart = (delEnd === end && start > 0) ? start - 1 : start;
          this.vimRegister = v.slice(start, end) + "\n";
          this.vimRegisterLinewise = true;
          if (combo === "cc") {
            this._setVal(v.slice(0, start) + v.slice(end), start);
            this.vimState = "INSERT";
          } else {
            this._setVal(v.slice(0, delStart) + v.slice(delEnd), Math.min(start, v.length));
          }
          this._emitMode();
          return true;
        }
        if (combo === "yy") {
          const { start, end } = this._lineBounds(pos);
          this.vimRegister = v.slice(start, end) + "\n";
          this.vimRegisterLinewise = true;
          this._emitMode();
          return true;
        }
        if (combo === "dw" || combo === "cw") {
          const endW = this._wordForward(pos);
          this.vimRegister = v.slice(pos, endW);
          this.vimRegisterLinewise = false;
          this._setVal(v.slice(0, pos) + v.slice(endW), pos);
          if (combo === "cw") this.vimState = "INSERT";
          this._emitMode();
          return true;
        }
        if (combo === "gg") {
          this._setVimPos(0);
          this._emitMode();
          return true;
        }
        if (combo === ">>" || combo === "<<") {
          this._indentSelection(combo === "<<");
          this._emitMode();
          return true;
        }
        this._emitMode();
        return true;
      }

      // Motions
      if (k === "h" || k === "ArrowLeft") { this._setVimPos(Math.max(0, pos - 1)); }
      else if (k === "l" || k === "ArrowRight") { this._setVimPos(Math.min(v.length, pos + 1)); }
      else if (k === "j" || k === "ArrowDown") { this._setVimPos(this._moveVert(pos, 1)); }
      else if (k === "k" || k === "ArrowUp") { this._setVimPos(this._moveVert(pos, -1)); }
      else if (k === "w") { this._setVimPos(this._wordForward(pos)); }
      else if (k === "b") { this._setVimPos(this._wordBackward(pos)); }
      else if (k === "0") { this._setVimPos(this._lineBounds(pos).start); }
      else if (k === "^") {
        const { start, end } = this._lineBounds(pos);
        const m = v.slice(start, end).match(/^\s*/);
        this._setVimPos(start + (m ? m[0].length : 0));
      }
      else if (k === "$") {
        const { end } = this._lineBounds(pos);
        this._setVimPos(Math.max(0, end));
      }
      else if (k === "G") { this._setVimPos(v.length); }
      else if (k === "%") { this._setVimPos(this._matchBracket(pos)); }
      else if (k === "n") { this._execVimSearch(this.lastSearch, 1); }
      else if (k === "N") { this._execVimSearch(this.lastSearch, -1); }

      // Mode entries
      else if (k === "i") { this.vimState = "INSERT"; }
      else if (k === "a") { this.vimState = "INSERT"; this.ta.setSelectionRange(Math.min(v.length, pos + 1), Math.min(v.length, pos + 1)); }
      else if (k === "I") {
        const { start, end } = this._lineBounds(pos);
        const m = v.slice(start, end).match(/^\s*/);
        const p = start + (m ? m[0].length : 0);
        this.vimState = "INSERT";
        this.ta.setSelectionRange(p, p);
      }
      else if (k === "A") {
        const { end } = this._lineBounds(pos);
        this.vimState = "INSERT";
        this.ta.setSelectionRange(end, end);
      }
      else if (k === "o") {
        const { start, end } = this._lineBounds(pos);
        const m = v.slice(start, end).match(/^(\s*)/);
        const ind = m ? m[1] : "";
        this._setVal(v.slice(0, end) + "\n" + ind + v.slice(end), end + 1 + ind.length);
        this.vimState = "INSERT";
      }
      else if (k === "O") {
        const { start, end } = this._lineBounds(pos);
        const m = v.slice(start, end).match(/^(\s*)/);
        const ind = m ? m[1] : "";
        this._setVal(v.slice(0, start) + ind + "\n" + v.slice(start), start + ind.length);
        this.vimState = "INSERT";
      }
      else if (k === "v") {
        this.vimState = this.vimState === "VISUAL" ? "NORMAL" : "VISUAL";
        this.vimVisualAnchor = pos;
      }
      else if (k === ":") { this.vimState = "COMMAND"; this.vimCmdBuf = ""; }
      else if (k === "/") { this.vimState = "SEARCH"; this.vimCmdBuf = ""; }

      // Operators & edits
      else if (k === "d" || k === "y" || k === "c" || k === "g" || k === "r" || k === ">" || k === "<") {
        if (this.vimState === "VISUAL" && (k === "d" || k === "y" || k === "c")) {
          const s = Math.min(this.ta.selectionStart, this.ta.selectionEnd);
          const e = Math.max(this.ta.selectionStart, this.ta.selectionEnd);
          this.vimRegister = v.slice(s, e);
          this.vimRegisterLinewise = false;
          if (k === "d" || k === "c") {
            this._setVal(v.slice(0, s) + v.slice(e), s);
          }
          this.vimState = (k === "c") ? "INSERT" : "NORMAL";
        } else {
          this.vimPending = k;
        }
      }
      else if (k === "x") {
        if (pos < v.length && v[pos] !== "\n") {
          this.vimRegister = v[pos];
          this.vimRegisterLinewise = false;
          this._setVal(v.slice(0, pos) + v.slice(pos + 1), pos);
        }
      }
      else if (k === "D" || k === "C") {
        const { end } = this._lineBounds(pos);
        this.vimRegister = v.slice(pos, end);
        this.vimRegisterLinewise = false;
        this._setVal(v.slice(0, pos) + v.slice(end), pos);
        if (k === "C") this.vimState = "INSERT";
      }
      else if (k === "p" || k === "P") {
        if (this.vimRegister) {
          if (this.vimRegisterLinewise) {
            const { start, end } = this._lineBounds(pos);
            if (k === "p") {
              this._setVal(v.slice(0, end) + "\n" + this.vimRegister.replace(/\n$/, "") + v.slice(end), end + 1);
            } else {
              this._setVal(v.slice(0, start) + this.vimRegister + v.slice(start), start);
            }
          } else {
            const insAt = (k === "p" && pos < v.length) ? pos + 1 : pos;
            this._setVal(v.slice(0, insAt) + this.vimRegister + v.slice(insAt), insAt + this.vimRegister.length);
          }
        }
      }
      else if (k === "J") {
        const { end } = this._lineBounds(pos);
        if (end < v.length) {
          const next = v.slice(0, end) + " " + v.slice(end + 1).replace(/^\s+/, "");
          this._setVal(next, end);
        }
      }
      else if (k === "u") {
        if (this.hooks.onUndo) this.hooks.onUndo();
      }
      else if (ev.ctrlKey && k === "r") {
        if (this.hooks.onRedo) this.hooks.onRedo();
      }

      this._emitMode();
      return true;
    }

    _setVimPos(newPos) {
      if (this.vimState === "VISUAL") {
        const a = Math.min(this.vimVisualAnchor, newPos);
        const b = Math.max(this.vimVisualAnchor, newPos);
        this.ta.setSelectionRange(a, b);
      } else {
        this.ta.setSelectionRange(newPos, newPos);
      }
    }

    _execVimEx(cmd) {
      if (cmd === "w") { if (this.hooks.onSave) this.hooks.onSave(); }
      else if (cmd === "wq") { if (this.hooks.onSave) this.hooks.onSave(); if (this.hooks.onCloseTab) this.hooks.onCloseTab(); }
      else if (cmd === "q") { if (this.hooks.onCloseTab) this.hooks.onCloseTab(); }
      else if (cmd === "check") { if (this.hooks.onCheck) this.hooks.onCheck(); }
      else if (cmd === "build") { if (this.hooks.onBuild) this.hooks.onBuild(); }
      else if (cmd === "run") { if (this.hooks.onRun) this.hooks.onRun(); }
      else if (/^set\s+(ide|vim|emacs)$/.test(cmd)) {
        const m = cmd.match(/^set\s+(ide|vim|emacs)$/);
        if (this.hooks.onSwitchKeymap) this.hooks.onSwitchKeymap(m[1]);
      } else if (/^\d+$/.test(cmd)) {
        this._gotoLine(parseInt(cmd, 10));
      }
    }

    _execVimSearch(query, dir) {
      if (!query) return;
      this.lastSearch = query;
      const v = this._val();
      const pos = this.ta.selectionStart;
      let hit = dir >= 0 ? v.indexOf(query, pos + 1) : v.lastIndexOf(query, Math.max(0, pos - 1));
      if (hit < 0) hit = dir >= 0 ? v.indexOf(query, 0) : v.lastIndexOf(query);
      if (hit >= 0) this.ta.setSelectionRange(hit, hit + query.length);
    }

    _gotoLine(lineNo) {
      const lines = this._val().split("\n");
      const target = Math.max(1, Math.min(lines.length, lineNo));
      let off = 0;
      for (let i = 0; i < target - 1; i++) off += lines[i].length + 1;
      this.ta.setSelectionRange(off, off);
    }

    _handleEmacs(ev) {
      const k = ev.key;
      const ctrl = ev.ctrlKey && !ev.metaKey;
      const meta = ev.altKey;
      const v = this._val();
      const pos = this.ta.selectionStart;

      // Cancel prefix / mark
      if (ctrl && k.toLowerCase() === "g") {
        ev.preventDefault();
        this.emacsPrefix = "";
        this.emacsMark = null;
        this._emitMode();
        return true;
      }

      // Handle C-x prefix
      if (this.emacsPrefix === "C-x") {
        ev.preventDefault();
        this.emacsPrefix = "";
        if (ctrl && k.toLowerCase() === "s") {
          if (this.hooks.onSave) this.hooks.onSave();
        } else if (k.toLowerCase() === "k") {
          if (this.hooks.onCloseTab) this.hooks.onCloseTab();
        } else if (k.toLowerCase() === "u") {
          if (this.hooks.onUndo) this.hooks.onUndo();
        }
        this._emitMode();
        return true;
      }

      // Handle M-g prefix
      if (this.emacsPrefix === "M-g") {
        ev.preventDefault();
        this.emacsPrefix = "";
        if (k.toLowerCase() === "g") {
          const ln = prompt("Goto line:", "1");
          if (ln && /^\d+$/.test(ln.trim())) this._gotoLine(parseInt(ln.trim(), 10));
        }
        this._emitMode();
        return true;
      }

      if (ctrl) {
        const kl = k.toLowerCase();
        if (kl === "x") { ev.preventDefault(); this.emacsPrefix = "C-x"; this._emitMode(); return true; }
        if (kl === "f") { ev.preventDefault(); this._setEmacsPos(Math.min(v.length, pos + 1)); return true; }
        if (kl === "b") { ev.preventDefault(); this._setEmacsPos(Math.max(0, pos - 1)); return true; }
        if (kl === "n") { ev.preventDefault(); this._setEmacsPos(this._moveVert(pos, 1)); return true; }
        if (kl === "p") { ev.preventDefault(); this._setEmacsPos(this._moveVert(pos, -1)); return true; }
        if (kl === "a") { ev.preventDefault(); this._setEmacsPos(this._lineBounds(pos).start); return true; }
        if (kl === "e") { ev.preventDefault(); this._setEmacsPos(this._lineBounds(pos).end); return true; }
        if (kl === "v") { ev.preventDefault(); let p = pos; for (let i = 0; i < 18; i++) p = this._moveVert(p, 1); this._setEmacsPos(p); return true; }
        if (kl === "d") {
          ev.preventDefault();
          if (pos < v.length) this._setVal(v.slice(0, pos) + v.slice(pos + 1), pos);
          return true;
        }
        if (kl === "k") {
          ev.preventDefault();
          const { end } = this._lineBounds(pos);
          const delEnd = (pos === end && end < v.length) ? end + 1 : end;
          const killed = v.slice(pos, delEnd);
          this.emacsKillRing = this.emacsLastWasKill ? (this.emacsKillRing + killed) : killed;
          this.emacsLastWasKill = true;
          this._setVal(v.slice(0, pos) + v.slice(delEnd), pos);
          return true;
        }
        if (kl === "y") {
          ev.preventDefault();
          this.emacsLastWasKill = false;
          if (this.emacsKillRing) {
            this._setVal(v.slice(0, pos) + this.emacsKillRing + v.slice(pos), pos + this.emacsKillRing.length);
          }
          return true;
        }
        if (ev.code === "Space" || k === "@") {
          ev.preventDefault();
          this.emacsMark = pos;
          this._emitMode();
          return true;
        }
        if (kl === "w" && this.emacsMark !== null) {
          ev.preventDefault();
          const a = Math.min(this.emacsMark, pos);
          const b = Math.max(this.emacsMark, pos);
          this.emacsKillRing = v.slice(a, b);
          this.emacsMark = null;
          this._setVal(v.slice(0, a) + v.slice(b), a);
          this._emitMode();
          return true;
        }
        if (kl === "s") {
          ev.preventDefault();
          if (this.hooks.onFind) this.hooks.onFind();
          return true;
        }
        if (kl === "t" && pos > 0 && pos < v.length) {
          ev.preventDefault();
          const next = v.slice(0, pos - 1) + v[pos] + v[pos - 1] + v.slice(pos + 1);
          this._setVal(next, pos + 1);
          return true;
        }
        if (k === "_" || k === "/") {
          ev.preventDefault();
          if (this.hooks.onUndo) this.hooks.onUndo();
          return true;
        }
      }

      if (meta && !ev.ctrlKey) {
        const kl = k.toLowerCase();
        if (kl === "f") { ev.preventDefault(); this._setEmacsPos(this._wordForward(pos)); return true; }
        if (kl === "b") { ev.preventDefault(); this._setEmacsPos(this._wordBackward(pos)); return true; }
        if (kl === "v") { ev.preventDefault(); let p = pos; for (let i = 0; i < 18; i++) p = this._moveVert(p, -1); this._setEmacsPos(p); return true; }
        if (k === "<") { ev.preventDefault(); this._setEmacsPos(0); return true; }
        if (k === ">") { ev.preventDefault(); this._setEmacsPos(v.length); return true; }
        if (kl === "g") { ev.preventDefault(); this.emacsPrefix = "M-g"; this._emitMode(); return true; }
        if (kl === "w" && this.emacsMark !== null) {
          ev.preventDefault();
          const a = Math.min(this.emacsMark, pos);
          const b = Math.max(this.emacsMark, pos);
          this.emacsKillRing = v.slice(a, b);
          this.emacsMark = null;
          this.ta.setSelectionRange(pos, pos);
          this._emitMode();
          return true;
        }
        if (kl === "d") {
          ev.preventDefault();
          const endW = this._wordForward(pos);
          this.emacsKillRing = v.slice(pos, endW);
          this._setVal(v.slice(0, pos) + v.slice(endW), pos);
          return true;
        }
      }

      this.emacsLastWasKill = false;
      return this._handleStandard(ev);
    }

    _setEmacsPos(newPos) {
      this.emacsLastWasKill = false;
      if (this.emacsMark !== null) {
        const a = Math.min(this.emacsMark, newPos);
        const b = Math.max(this.emacsMark, newPos);
        this.ta.setSelectionRange(a, b);
      } else {
        this.ta.setSelectionRange(newPos, newPos);
      }
    }
  }

  global.UndoHistory = UndoHistory;
  global.KeymapController = KeymapController;
})(window);
