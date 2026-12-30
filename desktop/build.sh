#!/bin/bash
# desktop/build.sh <version>: makes out/Strategic-Destruction-Setup.exe on Linux (needs: node, npm, curl, unzip, nsis)
set -euo pipefail
VERSION=${1:-0.0.0}; cd "$(dirname "$0")/.."; ROOT=$PWD; C=$ROOT/.cache; O=$ROOT/out; W=$O/w/Strategic-Destruction
ELECTRON=45.8.2; ELECTRON_SHA=995589212d0daceb6e37e828dcc565765c343aba9bf2b7acbc4f912c8b1be3b3; THREE=0.160.0
mkdir -p "$C"; rm -rf "$O"; mkdir -p "$W"
Z=$C/electron-$ELECTRON.zip; [ -f "$Z" ] || curl -fsSL -o "$Z" "https://github.com/electron/electron/releases/download/v$ELECTRON/electron-v$ELECTRON-win32-x64.zip"
echo "$ELECTRON_SHA  $Z" | sha256sum -c -
[ -d "$C/three" ] || { (cd "$C" && npm pack --silent "three@$THREE" >/dev/null && tar xzf "three-$THREE.tgz" && mv package three); }
unzip -q "$Z" -d "$W"; mv "$W/electron.exe" "$W/Strategic Destruction.exe"; rm -f "$W/resources/default_app.asar"
A=$W/resources/app; S=$A/site; mkdir -p "$S/three/build" "$S/three/examples"
cp desktop/main.js desktop/preload.js "$A/"; sed "s/0\.0\.0/$VERSION/" desktop/package.json > "$A/package.json"
cp game/*.js game/index.html "$S/"; cp -r game/ui "$S/"; rm -f "$S/eco_check.js"
cp "$C/three/build/three.module.js" "$S/three/build/"; cp -r "$C/three/examples/jsm" "$S/three/examples/"; cp "$C/three/LICENSE" "$S/three/"
sed -i "s#https://cdn.jsdelivr.net/npm/three@$THREE/#./three/#g" "$S/index.html"
if grep -q "cdn.jsdelivr" "$S/index.html"; then echo "index.html still loads from the web"; exit 1; fi
find "$W/locales" -name '*.pak' ! -name 'en-US.pak' ! -name 'nb.pak' -delete
# what the uninstaller may delete: exactly the files and folders of this build
{ echo '!macro CLEAN D'; (cd "$W"; find . -mindepth 1 -maxdepth 1 -type f -printf '  Delete "${D}\\%f"\n'; find . -mindepth 1 -maxdepth 1 -type d -printf '  RMDir /r "${D}\\%f"\n'); printf '  Delete "${D}\\game.ico"\n  Delete "${D}\\Uninstall.exe"\n  RMDir "${D}"\n!macroend\n'; } > "$O/clean.nsh"
makensis -V2 "-DCLEANFILE=$O/clean.nsh" "-DVERSION=$VERSION" "-DSRC=$W" "-DART=$ROOT/desktop/setup_art" "-DOUT=$O/Strategic-Destruction-Setup.exe" desktop/setup.nsi
rm -rf "$O/w" "$O/clean.nsh"; ls -la "$O"
