; One-file Windows setup. Per user, no administrator rights, fixed folder, clean uninstall.
Unicode true
!include MUI2.nsh
Name "Steel Horizon"
OutFile "${OUT}"
RequestExecutionLevel user
SetCompressor /SOLID lzma
InstallDir "$LOCALAPPDATA\Programs\Steel Horizon"
BrandingText "Steel Horizon - test version"
!define MUI_FINISHPAGE_RUN "$INSTDIR\Steel Horizon.exe"
!define MUI_FINISHPAGE_RUN_TEXT "Play Steel Horizon now"
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "English"
!define UN "Software\Microsoft\Windows\CurrentVersion\Uninstall\SteelHorizon"
Section
  retry:
  IfFileExists "$INSTDIR\Steel Horizon.exe" 0 fresh
    ClearErrors
    Delete "$INSTDIR\Steel Horizon.exe"
    IfErrors 0 fresh
    MessageBox MB_RETRYCANCEL "Steel Horizon is still running. Close it, then press Retry." IDRETRY retry
    Abort
  fresh:
  RMDir /r "$INSTDIR\resources\app"
  SetOutPath "$INSTDIR"
  File /r "${SRC}/*.*"
  WriteUninstaller "$INSTDIR\Uninstall.exe"
  CreateShortcut "$SMPROGRAMS\Steel Horizon.lnk" "$INSTDIR\Steel Horizon.exe"
  CreateShortcut "$DESKTOP\Steel Horizon.lnk" "$INSTDIR\Steel Horizon.exe"
  WriteRegStr HKCU "${UN}" "DisplayName" "Steel Horizon"
  WriteRegStr HKCU "${UN}" "UninstallString" '"$INSTDIR\Uninstall.exe"'
  WriteRegStr HKCU "${UN}" "DisplayVersion" "${VERSION}"
SectionEnd
Section Uninstall
  RMDir /r "$LOCALAPPDATA\Programs\Steel Horizon"
  Delete "$SMPROGRAMS\Steel Horizon.lnk"
  Delete "$DESKTOP\Steel Horizon.lnk"
  DeleteRegKey HKCU "${UN}"
SectionEnd
