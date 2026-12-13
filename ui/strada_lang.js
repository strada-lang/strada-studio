// Strada lexical syntax highlighter & editor helpers (based on editors/vim/syntax/strada.vim)
(function (global) {
  "use strict";

  const KEYWORDS = new Set([
    "func", "fn", "package", "extends", "with", "enum", "version",
    "async", "await", "return", "bless", "overload",
    "before", "after", "around", "tie", "untie", "tied", "goto",
    "if", "elsif", "else", "unless", "while", "until", "for", "foreach", "do",
    "next", "last", "redo", "try", "catch", "finally", "throw", "die", "warn",
    "use", "no", "import_lib", "import_object", "import_archive", "link_lib",
    "BEGIN", "END", "__C__"
  ]);

  const STORAGE = new Set([
    "my", "our", "local", "const", "has", "extern", "private", "state",
    "ro", "rw", "required", "lazy", "builder"
  ]);

  const TYPES = new Set([
    "int", "num", "str", "scalar", "array", "hash", "void", "dynamic", "bool",
    "int8", "int16", "int32", "int64", "uint8", "uint16", "uint32", "uint64",
    "byte", "size_t", "char", "float", "double"
  ]);

  const CONSTANTS = new Set([
    "undef", "STDIN", "STDOUT", "STDERR", "__PACKAGE__", "__FILE__", "__LINE__"
  ]);

  const WORD_OPS = new Set([
    "eq", "ne", "lt", "gt", "le", "ge", "cmp", "x", "isa", "can"
  ]);

  const BUILTINS = new Set([
    "say", "print", "printf", "sprintf", "push", "pop", "shift", "unshift",
    "splice", "keys", "values", "each", "exists", "delete", "defined", "ref",
    "length", "substr", "index", "rindex", "join", "split", "map", "grep", "sort",
    "reverse", "chomp", "chop", "uc", "lc", "ucfirst", "lcfirst", "trim",
    "size", "wantarray", "sleep", "chr", "ord", "hex", "oct", "abs",
    "slurp", "spew", "open", "close", "eof", "read", "seek", "tell",
    "select", "bytes", "char_at", "byte_at", "typeof", "match", "replace", "replace_all"
  ]);

  function escHtml(s) {
    return String(s ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
  }

  function span(cls, text) {
    return '<span class="' + cls + '">' + escHtml(text) + "</span>";
  }

  function highlightLine(line, state, occWord) {
    let i = 0;
    const n = line.length;
    let out = "";

    if (state.inPod) {
      if (/^=cut\b/.test(line)) {
        state.inPod = false;
      }
      return span("tok-cmt", line);
    }

    if (!state.inComment && /^=[A-Za-z]\w*/.test(line)) {
      state.inPod = true;
      return span("tok-cmt", line);
    }

    while (i < n) {
      if (state.inComment) {
        const end = line.indexOf("*/", i);
        if (end < 0) {
          out += span("tok-cmt", line.slice(i));
          return out;
        }
        out += span("tok-cmt", line.slice(i, end + 2));
        i = end + 2;
        state.inComment = false;
        continue;
      }

      const ch = line[i];

      // Line comment
      if (ch === "#") {
        out += span("tok-cmt", line.slice(i));
        break;
      }

      // Block comment start
      if (ch === "/" && line[i + 1] === "*") {
        const end = line.indexOf("*/", i + 2);
        if (end < 0) {
          out += span("tok-cmt", line.slice(i));
          state.inComment = true;
          break;
        }
        out += span("tok-cmt", line.slice(i, end + 2));
        i = end + 2;
        continue;
      }

      // Double or single quoted string
      if (ch === '"' || ch === "'") {
        const quote = ch;
        let j = i + 1;
        while (j < n) {
          if (line[j] === "\\") {
            j += 2;
            continue;
          }
          if (line[j] === quote) {
            j++;
            break;
          }
          j++;
        }
        out += span("tok-str", line.slice(i, j));
        i = j;
        continue;
      }

      // Regex after =~ or !~
      if ((ch === "=" || ch === "!") && line[i + 1] === "~") {
        out += span("tok-op", ch + "~");
        i += 2;
        while (i < n && (line[i] === " " || line[i] === "\t")) {
          out += line[i++];
        }
        if (line[i] === "/") {
          let j = i + 1;
          while (j < n) {
            if (line[j] === "\\") { j += 2; continue; }
            if (line[j] === "/") { j++; break; }
            j++;
          }
          while (j < n && /[gimsx]/.test(line[j])) j++;
          out += span("tok-rx", line.slice(i, j));
          i = j;
        }
        continue;
      }

      // Sigil variables ($foo, @arr, %hash, $$ref, $_, $1)
      if (ch === "$" || ch === "@" || ch === "%") {
        const rest = line.slice(i);
        const m = rest.match(/^(?:\$\$?[A-Za-z_]\w*|\$\d+|\$[_&]|[@%][A-Za-z_]\w*|[@%]_)/);
        if (m) {
          out += span("tok-sigil", m[0]);
          i += m[0].length;
          continue;
        }
      }

      // Numbers (hex or decimal/float)
      if (/[0-9]/.test(ch)) {
        const rest = line.slice(i);
        const m = rest.match(/^(?:0[xX][0-9A-Fa-f]+|\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)/);
        if (m) {
          out += span("tok-num", m[0]);
          i += m[0].length;
          continue;
        }
      }

      // Identifiers / namespaces / calls
      if (/[A-Za-z_]/.test(ch)) {
        const rest = line.slice(i);
        const m = rest.match(/^[A-Za-z_]\w*(?:::[A-Za-z_]\w*)*/);
        if (m) {
          const word = m[0];
          const after = line[i + word.length];
          const occ = (occWord && word === occWord) ? " tok-occ" : "";
          if (word.indexOf("::") >= 0) {
            out += span("tok-ns" + occ, word);
          } else if (KEYWORDS.has(word)) {
            out += span("tok-kw" + occ, word);
          } else if (STORAGE.has(word)) {
            out += span("tok-storage" + occ, word);
          } else if (TYPES.has(word)) {
            out += span("tok-type" + occ, word);
          } else if (CONSTANTS.has(word)) {
            out += span("tok-const" + occ, word);
          } else if (WORD_OPS.has(word)) {
            out += span("tok-op" + occ, word);
          } else if (BUILTINS.has(word) || after === "(") {
            out += span("tok-fn" + occ, word);
          } else if (occ) {
            out += span("tok-occ", word);
          } else {
            out += escHtml(word);
          }
          i += word.length;
          continue;
        }
      }

      // Arrow / comparison operators
      if (line.slice(i, i + 2) === "->" || line.slice(i, i + 2) === "=>" ||
          line.slice(i, i + 2) === "//" || line.slice(i, i + 2) === "&&" ||
          line.slice(i, i + 2) === "||") {
        out += span("tok-op", line.slice(i, i + 2));
        i += 2;
        continue;
      }

      out += escHtml(ch);
      i++;
    }
    return out;
  }

  function applyLineMarks(lineHtml, ranges) {
    if (!ranges || !ranges.length) return lineHtml;
    const sorted = ranges
      .filter((r) => r && r.ec > r.sc)
      .slice()
      .sort((a, b) => a.sc - b.sc);
    if (!sorted.length) return lineHtml;

    const s = String(lineHtml || "");
    const n = s.length;
    let i = 0;
    let col = 0;
    let ri = 0;
    let openCls = null;
    let out = "";

    const targetClsAt = (c) => {
      while (ri < sorted.length && c >= sorted[ri].ec) ri++;
      if (ri < sorted.length && c >= sorted[ri].sc && c < sorted[ri].ec) {
        return sorted[ri].cls || "find-hit";
      }
      return null;
    };

    while (i < n) {
      if (s[i] === "<") {
        const gt = s.indexOf(">", i);
        if (gt >= 0) {
          if (openCls) {
            out += "</mark>";
            out += s.slice(i, gt + 1);
            out += '<mark class="' + openCls + '">';
          } else {
            out += s.slice(i, gt + 1);
          }
          i = gt + 1;
          continue;
        }
      }

      let atom = s[i];
      let step = 1;
      if (s[i] === "&") {
        const em = s.slice(i, i + 12).match(/^&[A-Za-z0-9#]+;/);
        if (em) {
          atom = em[0];
          step = em[0].length;
        }
      }

      const want = targetClsAt(col);
      if (want !== openCls) {
        if (openCls) out += "</mark>";
        if (want) out += '<mark class="' + want + '">';
        openCls = want;
      }
      out += atom;
      i += step;
      col += 1;
    }
    if (openCls) out += "</mark>";
    return out;
  }

  function highlightStrada(text, activeLine, diagMap, debugLine, highlightWord, marksByLine) {
    const lines = text.split("\n");
    const state = { inComment: false, inPod: false };
    const html = new Array(lines.length);
    for (let idx = 0; idx < lines.length; idx++) {
      const ln = idx + 1;
      let raw = null;
      if (diagMap) {
        raw = typeof diagMap.get === "function" ? diagMap.get(ln) : diagMap[ln];
      }
      const sev = raw ? (typeof raw === "string" ? raw : raw.severity) : null;
      let cls = "code-line";
      if (ln === activeLine) cls += " active-line";
      if (debugLine && ln === debugLine) cls += " debug-line";
      if (sev === "error") cls += " diag-err";
      else if (sev === "warning") cls += " diag-warn";
      let rendered = highlightLine(lines[idx], state, highlightWord);
      if (marksByLine && marksByLine[ln] && marksByLine[ln].length) {
        rendered = applyLineMarks(rendered, marksByLine[ln]);
      }
      html[idx] = '<span class="' + cls + '">' + (rendered || " ") + "</span>";
    }
    return html.join("");
  }

  function highlightPlain(text, activeLine, debugLine, marksByLine) {
    const lines = text.split("\n");
    return lines.map((l, idx) => {
      const ln = idx + 1;
      let cls = "code-line";
      if (ln === activeLine) cls += " active-line";
      if (debugLine && ln === debugLine) cls += " debug-line";
      let rendered = escHtml(l);
      if (marksByLine && marksByLine[ln] && marksByLine[ln].length) {
        rendered = applyLineMarks(rendered, marksByLine[ln]);
      }
      return '<span class="' + cls + '">' + (rendered || " ") + "</span>";
    }).join("");
  }

  function formatStrada(text, tabSize) {
    const indentUnit = " ".repeat(Math.max(2, Math.min(8, Number(tabSize) || 4)));
    const lines = String(text ?? "").replace(/\r\n/g, "\n").split("\n");
    const out = [];
    let depth = 0;
    let inBlockCmt = false;

    for (let li = 0; li < lines.length; li++) {
      const raw = lines[li].replace(/\s+$/, "");
      const trimmed = raw.trim();
      if (trimmed.length === 0) {
        if (out.length === 0 || out[out.length - 1] !== "") out.push("");
        continue;
      }

      if (inBlockCmt) {
        out.push(indentUnit.repeat(Math.max(0, depth)) + trimmed);
        if (trimmed.indexOf("*/") >= 0) inBlockCmt = false;
        continue;
      }

      let leadingClose = 0;
      for (let ci = 0; ci < trimmed.length; ci++) {
        if (trimmed[ci] === "}") leadingClose++;
        else break;
      }
      const lineDepth = Math.max(0, depth - leadingClose);
      out.push(indentUnit.repeat(lineDepth) + trimmed);

      // Update brace balance ignoring strings & comments
      let opens = 0;
      let closes = 0;
      let inStr = "";
      for (let i = 0; i < trimmed.length; i++) {
        const ch = trimmed[i];
        if (inStr) {
          if (ch === "\\") { i++; continue; }
          if (ch === inStr) inStr = "";
          continue;
        }
        if (ch === "#") break;
        if (ch === "/" && trimmed[i + 1] === "*") {
          const endC = trimmed.indexOf("*/", i + 2);
          if (endC < 0) { inBlockCmt = true; break; }
          i = endC + 1;
          continue;
        }
        if (ch === '"' || ch === "'") { inStr = ch; continue; }
        if (ch === "{") opens++;
        else if (ch === "}") closes++;
      }
      depth = Math.max(0, depth + opens - closes);
    }

    while (out.length > 0 && out[out.length - 1] === "") out.pop();
    return out.join("\n") + "\n";
  }

  function findMatchingBracket(text, pos) {
    const s = String(text ?? "");
    const opens = { "(": ")", "[": "]", "{": "}" };
    const closes = { ")": "(", "]": "[", "}": "{" };
    let idx = -1;
    if (pos >= 0 && pos < s.length && (opens[s[pos]] || closes[s[pos]])) idx = pos;
    else if (pos > 0 && pos - 1 < s.length && (opens[s[pos - 1]] || closes[s[pos - 1]])) idx = pos - 1;
    if (idx < 0) return null;

    const ch = s[idx];
    if (opens[ch]) {
      const target = opens[ch];
      let d = 0;
      let inStr = "";
      for (let i = idx; i < s.length; i++) {
        const c = s[i];
        if (inStr) { if (c === "\\") { i++; continue; } if (c === inStr) inStr = ""; continue; }
        if (c === '"' || c === "'") { inStr = c; continue; }
        if (c === ch) d++;
        else if (c === target && --d === 0) return { open: idx, close: i, char: ch, matchChar: target };
      }
    } else {
      const target = closes[ch];
      let d = 0;
      for (let i = idx; i >= 0; i--) {
        const c = s[i];
        if (c === ch) d++;
        else if (c === target && --d === 0) return { open: i, close: idx, char: target, matchChar: ch };
      }
    }
    return null;
  }

  function suggestQuickFixes(text, lineNum, diagMessage) {
    const fixes = [];
    const lines = String(text ?? "").split("\n");
    const idx = Math.max(0, Math.min(lines.length - 1, (Number(lineNum) || 1) - 1));
    const curLine = lines[idx] || "";
    const trimmed = curLine.trim();
    const msg = String(diagMessage || "");

    if (trimmed.length > 0 && !/[;{},:(\\]$/.test(trimmed) && !trimmed.startsWith("#")) {
      fixes.push({
        title: "Insert missing ';' at end of line " + (idx + 1),
        apply: (src) => {
          const arr = String(src ?? "").split("\n");
          if (idx < arr.length) arr[idx] = arr[idx].replace(/\s*$/, ";");
          return arr.join("\n");
        }
      });
    }

    const pkgs = ["StradaGUI", "libui", "gtk4", "WebView", "MobileBridge", "JSON"];
    pkgs.forEach((p) => {
      const reUse = new RegExp("^\\s*use\\s+" + p + "\\s*;", "m");
      if ((curLine.indexOf(p + "::") >= 0 || msg.indexOf(p) >= 0) && !reUse.test(text)) {
        fixes.push({
          title: "Add missing 'use " + p + ";' import",
          apply: (src) => "use " + p + ";\n" + String(src ?? "")
        });
      }
    });

    const opens = (text.match(/\{/g) || []).length;
    const closes = (text.match(/\}/g) || []).length;
    if (opens > closes) {
      fixes.push({
        title: "Insert missing closing '}'",
        apply: (src) => String(src ?? "").replace(/\n*$/, "\n}\n")
      });
    }

    return fixes;
  }

  global.StradaLang = {
    highlightStrada,
    highlightPlain,
    applyLineMarks,
    formatStrada,
    findMatchingBracket,
    suggestQuickFixes,
    escHtml
  };
})(window);
