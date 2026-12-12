# Strada Studio

A full desktop IDE and Visual Form Designer for **Strada**, built in Strada on top of [strada-ui](../strada-ui).

## Features

- **Visual Strada Code Editor**:
  - Live syntax highlighting for Strada keywords, sigils (`$`, `@`, `%`), namespaces (`core::`, `JSON::`, `libui::`, `gtk4::`, `WebView::`, `MobileBridge::`), regexes, strings, numbers, and comments
  - Gutter diagnostics, wavy error/warning underlines powered by `strada --check`
  - Hover signature hints banner and `Ctrl/Cmd+Space` IntelliSense autocomplete
  - Symbol Outline (`package`, `func`, `has`, `our`, `enum`) & workspace grep search
- **Switchable Editing Keymaps**:
  - **IDE**: Standard Ctrl/Cmd shortcuts, auto-indent, `Tab` multi-line indent, `Cmd/Ctrl+/` comments
  - **Vi / Vim**: Full `NORMAL` / `INSERT` / `VISUAL` / `COMMAND` (`:w`, `:wq`, `:q`, `:e`, `:check`, `:build`, `:run`, `:help`) / `SEARCH` (`/`, `n`, `N`) modal editing with counts, `dd`/`yy`/`cc`/`dw`/`p`/`%`/register support
  - **Emacs**: `C-n`/`C-p`/`C-f`/`C-b`/`C-a`/`C-e`/`C-d`/`C-k`/`C-y` kill-ring, `C-Space` mark, `C-w`/`M-w`, `M-f`/`M-b`/`M-d`, `M-<`/`M->`, `M-g g` goto-line, `C-x C-s` save, `C-x k` close buffer
- **Visual Form Designer (All 4 `strada-ui` Engines)**:
  - Drag-and-drop widget palette (labels, buttons, text/password/multiline inputs, checkboxes, switches, sliders, spinboxes, progress bars, dropdowns, radio groups, separators, 2D canvas)
  - Live desktop or iPhone-bezel form canvas + Inspector panel
  - Real-time Strada code generation targeting:
    1. **`libui`** (`libui-ng` native macOS Cocoa / Linux GTK3 / Windows Win32)
    2. **`gtk4`** (GTK 4 native widgets)
    3. **`webview`** (HTML/CSS/JS hybrid desktop app with `WebView::bind_sync`)
    4. **`mobile`** (iOS & Android via `MobileBridge`)
  - One-click **Export `.strada`** and **Run Preview**
- **Integrated Toolchain**:
  - Project Wizard (`cli`, `libui`, `gtk4`, `webview`, `mobile`)
  - Engine selector & Build / Run / iOS Simulator build
  - Embedded Terminal & interactive Strada Docs browser (`strada --doc`)

## Building & Running

Requires `strada` (`strada-lang`) installed on `PATH` and `../strada-ui` built.

```sh
make all
make test
./strada-studio /path/to/your/project
```
