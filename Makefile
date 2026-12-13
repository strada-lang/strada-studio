# Makefile for Strada Studio
# Cross-platform build (macOS, Linux, Windows/MSYS2)

STRADA        ?= strada
STRADA_UI_DIR ?= $(abspath ../strada-ui)
WEBVIEW_DIR   := $(STRADA_UI_DIR)/webview
WEBVIEW_INC   := $(WEBVIEW_DIR)/vendor/webview/core/include
WEBVIEW_A     := $(WEBVIEW_DIR)/build/libwebview.a
WEBVIEW_O     := $(WEBVIEW_DIR)/WebView.o

UNAME_S := $(shell uname -s 2>/dev/null || echo Windows)

ifeq ($(UNAME_S),Darwin)
    WEBVIEW_CFLAGS  = -DWEBVIEW_STATIC -I$(WEBVIEW_INC)
    WEBVIEW_LDFLAGS = $(WEBVIEW_A) -Wl,-framework,WebKit -Wl,-framework,Cocoa -lc++ -ldl
    EXE_EXT         =
else ifneq (,$(findstring MINGW,$(UNAME_S))$(findstring MSYS,$(UNAME_S))$(findstring CYGWIN,$(UNAME_S)))
    WEBVIEW_CFLAGS  = -DWEBVIEW_STATIC -I$(WEBVIEW_INC)
    WEBVIEW_LDFLAGS = $(WEBVIEW_A) -ladvapi32 -lole32 -lshell32 -lshlwapi -luser32 -lversion -lstdc++
    EXE_EXT         = .exe
else
    WK_PKG := $(shell pkg-config --exists gtk4 webkitgtk-6.0 && echo "gtk4 webkitgtk-6.0" || \
                      (pkg-config --exists gtk+-3.0 webkit2gtk-4.1 && echo "gtk+-3.0 webkit2gtk-4.1" || \
                       echo "gtk+-3.0 webkit2gtk-4.0"))
    WK_LIBS := $(shell pkg-config --libs $(WK_PKG) 2>/dev/null)
    WEBVIEW_CFLAGS  = -DWEBVIEW_STATIC -I$(WEBVIEW_INC)
    WEBVIEW_LDFLAGS = $(WEBVIEW_A) $(WK_LIBS) -lstdc++ -ldl -lpthread -lutil
    TEST_LDFLAGS    = -lutil
    EXE_EXT         =
endif

MODULES = src/Workspace.strada src/Settings.strada src/Compiler.strada src/Analyzer.strada src/FormCodeGen.strada src/FormHandlers.strada src/ProjectMeta.strada src/ProjectGen.strada src/Solution.strada src/DataExplorer.strada src/LocalHistory.strada src/HttpClient.strada src/CodeGenAssist.strada src/Git.strada src/TestRunner.strada src/Debugger.strada src/Terminal.strada
MOD_OBJS = src/Workspace.o src/Settings.o src/Compiler.o src/Analyzer.o src/FormCodeGen.o src/FormHandlers.o src/ProjectMeta.o src/ProjectGen.o src/Solution.o src/DataExplorer.o src/LocalHistory.o src/HttpClient.o src/CodeGenAssist.o src/Git.o src/TestRunner.o src/Debugger.o src/Terminal.o

TARGET = strada-studio$(EXE_EXT)
TEST_BIN = t/test_studio$(EXE_EXT)

.PHONY: all webview-dep app open-app test run clean

all: webview-dep $(TARGET)

webview-dep:
	$(MAKE) -C $(WEBVIEW_DIR) lib

%.o: %.strada
	$(STRADA) -M $<

$(TARGET): src/main.strada $(MOD_OBJS) $(WEBVIEW_O) $(WEBVIEW_A)
	$(STRADA) $(WEBVIEW_CFLAGS) src/main.strada -o $(TARGET) $(WEBVIEW_LDFLAGS)

APP_BUNDLE = Strada Studio.app

app: all
	mkdir -p "$(APP_BUNDLE)/Contents/MacOS" "$(APP_BUNDLE)/Contents/Resources/ui" "$(APP_BUNDLE)/Contents/Resources/assets"
	cp $(TARGET) "$(APP_BUNDLE)/Contents/MacOS/$(TARGET)"
	cp -R ui/* "$(APP_BUNDLE)/Contents/Resources/ui/"
	cp assets/StradaStudio.icns "$(APP_BUNDLE)/Contents/Resources/StradaStudio.icns"
	cp assets/StradaStudio.png "$(APP_BUNDLE)/Contents/Resources/assets/StradaStudio.png"
	printf '<?xml version="1.0" encoding="UTF-8"?>\n<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">\n<plist version="1.0"><dict>\n  <key>CFBundleName</key><string>Strada Studio</string>\n  <key>CFBundleDisplayName</key><string>Strada Studio</string>\n  <key>CFBundleIdentifier</key><string>org.strada.studio</string>\n  <key>CFBundleVersion</key><string>1.0.0</string>\n  <key>CFBundleShortVersionString</key><string>1.0.0</string>\n  <key>CFBundlePackageType</key><string>APPL</string>\n  <key>CFBundleExecutable</key><string>$(TARGET)</string>\n  <key>CFBundleIconFile</key><string>StradaStudio</string>\n  <key>NSHighResolutionCapable</key><true/>\n</dict></plist>\n' > "$(APP_BUNDLE)/Contents/Info.plist"

open-app: app
	open "$(APP_BUNDLE)"

$(TEST_BIN): t/test_studio.strada $(MOD_OBJS)
	$(STRADA) t/test_studio.strada -o $(TEST_BIN) $(TEST_LDFLAGS)

test: $(TEST_BIN)
	./$(TEST_BIN)

run: all
	./$(TARGET) $(WORKSPACE)

clean:
	rm -rf "$(APP_BUNDLE)"
	rm -f $(TARGET) $(TEST_BIN) $(MOD_OBJS) src/*.c t/*.c
