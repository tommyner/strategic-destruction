; One-file Windows setup. Per user, no administrator rights, fixed folder, clean uninstall.
Unicode true
!include MUI2.nsh
Name "Strategic Destruction"
OutFile "${OUT}"
RequestExecutionLevel user
SetCompressor /SOLID lzma
InstallDir "$LOCALAPPDATA\Programs\Strategic Destruction"
BrandingText "Strategic Destruction - test version"
!define MUI_FINISHPAGE_RUN "$INSTDIR\Strategic Destruction.exe"
!define MUI_FINISHPAGE_RUN_TEXT "Play Strategic Destruction now"
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "English"
!define UN "Software\Microsoft\Windows\CurrentVersion\Uninstall\StrategicDestruction"
Section
  retry:
  IfFileExists "$INSTDIR\Strategic Destruction.exe" 0 fresh
    ClearErrors
    Delete "$INSTDIR\Strategic Destruction.exe"
    IfErrors 0 fresh
    MessageBox MB_RETRYCANCEL "Strategic Destruction is still running. Close it, then press Retry." IDRETRY retry
    Abort
  fresh:
  ; the game was called Steel Horizon before version 0.9: that copy is replaced (settings are kept)
  Delete "$LOCALAPPDATA\Programs\Steel Horizon\Steel Horizon.exe"
  RMDir /r "$LOCALAPPDATA\Programs\Steel Horizon"
  Delete "$SMPROGRAMS\Steel Horizon.lnk"
  Delete "$DESKTOP\Steel Horizon.lnk"
  DeleteRegKey HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\SteelHorizon"
  RMDir /r "$INSTDIR\resources\app"
  SetOutPath "$INSTDIR"
  File /r "${SRC}/*.*"
  WriteUninstaller "$INSTDIR\Uninstall.exe"
  CreateShortcut "$SMPROGRAMS\Strategic Destruction.lnk" "$INSTDIR\Strategic Destruction.exe"
  CreateShortcut "$DESKTOP\Strategic Destruction.lnk" "$INSTDIR\Strategic Destruction.exe"
  WriteRegStr HKCU "${UN}" "DisplayName" "Strategic Destruction"
  WriteRegStr HKCU "${UN}" "UninstallString" '"$INSTDIR\Uninstall.exe"'
  WriteRegStr HKCU "${UN}" "DisplayVersion" "${VERSION}"
SectionEnd
Section Uninstall
  RMDir /r "$LOCALAPPDATA\Programs\Strategic Destruction"
  Delete "$SMPROGRAMS\Strategic Destruction.lnk"
  Delete "$DESKTOP\Strategic Destruction.lnk"
  DeleteRegKey HKCU "${UN}"
SectionEnd
