#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

export DEVELOPER_DIR=/Applications/Xcode.app/Contents/Developer
XCODEBUILD="$DEVELOPER_DIR/usr/bin/xcodebuild"
export PATH="/Users/drukhal/.blood/bin:/opt/homebrew/bin:$PATH"

ARCHIVE_ONLY=0
if [[ "${1:-}" == "--archive-only" ]]; then
  ARCHIVE_ONLY=1
fi

VERSION="$(/usr/libexec/PlistBuddy -c 'Print :CFBundleShortVersionString' ios/Bleedr/Info.plist)"
BUILD="$(/usr/libexec/PlistBuddy -c 'Print :CFBundleVersion' ios/Bleedr/Info.plist)"

ARCHIVE_DIR="$HOME/Library/Developer/Xcode/Archives/$(date +%Y-%m-%d)"
ARCHIVE_PATH="$ARCHIVE_DIR/Bleedr-${VERSION}-b${BUILD}.xcarchive"
EXPORT_PATH="/tmp/Bleedr-export-${VERSION}-b${BUILD}"

echo "Archiving Bleedr v${VERSION} (build ${BUILD})..."
mkdir -p "$ARCHIVE_DIR"
rm -rf "$ARCHIVE_PATH" "$EXPORT_PATH"

"$XCODEBUILD" \
  -workspace ios/Bleedr.xcworkspace \
  -scheme Bleedr \
  -configuration Release \
  -destination 'generic/platform=iOS' \
  -archivePath "$ARCHIVE_PATH" \
  -allowProvisioningUpdates \
  archive

if [[ "$ARCHIVE_ONLY" -eq 1 ]]; then
  echo "Archive created at: $ARCHIVE_PATH"
  exit 0
fi

EXPORT_ARGS=(
  -exportArchive
  -archivePath "$ARCHIVE_PATH"
  -exportOptionsPlist ios/ExportOptions.plist
  -exportPath "$EXPORT_PATH"
  -allowProvisioningUpdates
)

if [[ -n "${ASC_KEY_PATH:-}" && -n "${ASC_KEY_ID:-}" && -n "${ASC_ISSUER_ID:-}" ]]; then
  echo "Using App Store Connect API key authentication (${ASC_KEY_ID})."
  EXPORT_ARGS+=(
    -authenticationKeyPath "$ASC_KEY_PATH"
    -authenticationKeyID "$ASC_KEY_ID"
    -authenticationKeyIssuerID "$ASC_ISSUER_ID"
  )
fi

echo "Uploading Bleedr v${VERSION} (build ${BUILD}) to App Store Connect..."
"$XCODEBUILD" "${EXPORT_ARGS[@]}"
echo "Upload complete for Bleedr v${VERSION} (build ${BUILD})."
