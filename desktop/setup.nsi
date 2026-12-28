; One-file Windows setup. Per user, no administrator rights, clean uninstall. The player chooses the folder; /S /D=C:\folder does it without questions.
; Removing deletes only the files that the setup brought (CLEAN, written by build.sh), so a folder with other things in it is safe.
; Its own window: a steel plate with cut corners, 960 x 540. The pictures are in setup_art/ (made by make_pictures.py); buttons are part of the picture,
; the real Windows buttons lie outside the visible part, so Enter, Escape and screen readers work as usual.
Unicode true
!include LogicLib.nsh
!include nsDialogs.nsh
!include WinMessages.nsh
!include FileFunc.nsh
Name "Strategic Destruction"
Caption "Strategic Destruction ${VERSION}"
UninstallCaption "Strategic Destruction"
OutFile "${OUT}"
RequestExecutionLevel user
SetCompressor /SOLID lzma
!define UN "Software\Microsoft\Windows\CurrentVersion\Uninstall\StrategicDestruction"
!define FOLDER "Strategic Destruction"
!define EXE "Strategic Destruction.exe"
!include "${CLEANFILE}"
InstallDir "$LOCALAPPDATA\Programs\${FOLDER}"
InstallDirRegKey HKCU "${UN}" "InstallLocation"
Icon "${ART}/game.ico"
UninstallIcon "${ART}/game.ico"
XPStyle off
InstallColors FF9632 0A0808
InstProgressFlags smooth colored
ShowInstDetails nevershow
ShowUninstDetails nevershow
AutoCloseWindow true
!define W 960
!define H 540
Var Pic
Var Img
Var Coil
Var CoilImg
Var MX
Var MY
Var Field
Var Font
Var Old

; the window without its Windows frame, centred, with cut corners. The standard parts are moved out of sight
!macro SKIN un
Function ${un}skin
  System::Call 'user32::GetWindowLong(p $HWNDPARENT, i -16) i .r0'
  IntOp $0 $0 & 0xFF30FFFF
  IntOp $0 $0 | 0x80000000
  System::Call 'user32::SetWindowLong(p $HWNDPARENT, i -16, i r0)'
  System::Call 'user32::GetWindowLong(p $HWNDPARENT, i -20) i .r0'
  IntOp $0 $0 & 0xFFFDFCFE
  System::Call 'user32::SetWindowLong(p $HWNDPARENT, i -20, i r0)'
  System::Call 'user32::GetSystemMetrics(i 0) i .r1'
  System::Call 'user32::GetSystemMetrics(i 1) i .r2'
  IntOp $1 $1 - ${W}
  IntOp $1 $1 / 2
  IntOp $2 $2 - ${H}
  IntOp $2 $2 / 2
  System::Call 'user32::SetWindowPos(p $HWNDPARENT, p 0, i r1, i r2, i ${W}, i ${H}, i 0x34)'
  System::Call '*(i 30, i 0, i 930, i 0, i 960, i 30, i 960, i 510, i 930, i 540, i 30, i 540, i 0, i 510, i 0, i 30) p .r3'
  System::Call 'gdi32::CreatePolygonRgn(p r3, i 8, i 1) p .r4'
  System::Free $3
  System::Call 'user32::SetWindowRgn(p $HWNDPARENT, p r4, i 1)'
  ${ForEach} $5 1 3 + 1
    GetDlgItem $6 $HWNDPARENT $5
    System::Call 'user32::MoveWindow(p r6, i 100, i 2000, i 90, i 24, i 0)'
  ${Next}
  ${ForEach} $5 1028 1045 + 1
    GetDlgItem $6 $HWNDPARENT $5
    ${If} $6 <> 0
      ShowWindow $6 0
    ${EndIf}
  ${Next}
  GetDlgItem $6 $HWNDPARENT 1256
  ShowWindow $6 0
  GetDlgItem $6 $HWNDPARENT 1018
  System::Call 'user32::MoveWindow(p r6, i 0, i 0, i ${W}, i ${H}, i 0)'
  InitPluginsDir
FunctionEnd

; where in the picture was the click? A click beside the buttons moves the window
Function ${un}mouse
  System::Call '*(i, i) p .r0'
  System::Call 'user32::GetCursorPos(p r0)'
  System::Call 'user32::ScreenToClient(p $HWNDPARENT, p r0)'
  System::Call '*$0(i .r1, i .r2)'
  System::Free $0
  StrCpy $MX $1
  StrCpy $MY $2
FunctionEnd
Function ${un}drag
  System::Call 'user32::ReleaseCapture()'
  SendMessage $HWNDPARENT ${WM_NCLBUTTONDOWN} 2 0
FunctionEnd
; $0: 1 = left button, 2 = right button or the cross, 0 = elsewhere
Function ${un}hit
  Call ${un}mouse
  StrCpy $0 0
  ${If} $MY >= 440
  ${AndIf} $MY <= 490
    ${If} $MX >= 250
    ${AndIf} $MX <= 474
      StrCpy $0 1
    ${ElseIf} $MX >= 486
    ${AndIf} $MX <= 710
      StrCpy $0 2
    ${EndIf}
  ${ElseIf} $MY >= 28
  ${AndIf} $MY <= 64
  ${AndIf} $MX >= 896
  ${AndIf} $MX <= 932
    StrCpy $0 2
  ${EndIf}
FunctionEnd
!macroend
!insertmacro SKIN ""
!insertmacro SKIN "un."

!macro PICTURE file click
  !insertmacro PICTURE2 ${file} ${click} ""
!macroend
!macro PICTURE2 file click extra
  nsDialogs::Create 1018
  Pop $0
  System::Call 'user32::MoveWindow(p r0, i 0, i 0, i ${W}, i ${H}, i 0)'
  File "/oname=$PLUGINSDIR\${file}.bmp" "${ART}/${file}.bmp"
  nsDialogs::CreateControl STATIC ${DEFAULT_STYLES}|${SS_BITMAP}|${SS_NOTIFY} 0 0 0 ${W} ${H} ""
  Pop $Pic
  System::Call 'user32::LoadImage(p 0, t "$PLUGINSDIR\${file}.bmp", i 0, i 0, i 0, i 0x10) p .s'
  Pop $Img
  SendMessage $Pic ${STM_SETIMAGE} 0 $Img
  GetFunctionAddress $0 ${click}
  nsDialogs::OnClick $Pic $0
  !if "${extra}" != ""
    Call ${extra}
  !endif
  nsDialogs::Show
  System::Call 'gdi32::DeleteObject(p $Img)'
!macroend

; ---------- setup ----------
Page custom welcome chosen
Page instfiles "" progress ""
Page custom finish
Function .onGUIInit
  Call skin
FunctionEnd
Function welcome
  GetDlgItem $0 $HWNDPARENT 1
  SendMessage $0 ${WM_SETTEXT} 0 "STR:Install"
  !insertmacro PICTURE2 welcome welcomeClick field
FunctionEnd
; the folder: a real text field in the dark slot of the picture
Function field
  nsDialogs::CreateControl EDIT ${WS_CHILD}|${WS_VISIBLE}|${WS_CLIPSIBLINGS}|${WS_TABSTOP}|${ES_AUTOHSCROLL} 0 0 0 10 10 "$INSTDIR"
  Pop $Field
  System::Call 'user32::SetWindowPos(p $Field, p 0, i 276, i 393, i 396, i 20, i 0x10)'
  System::Call 'gdi32::CreateFont(i -15, i 0, i 0, i 0, i 400, i 0, i 0, i 0, i 1, i 0, i 0, i 5, i 0, t "Segoe UI") p .s'
  Pop $Font
  SendMessage $Field ${WM_SETFONT} $Font 1
  SendMessage $Field ${EM_LIMITTEXT} 200 0
  SetCtlColors $Field FFE9D2 0C0A0A
FunctionEnd
; $R1 = a folder as text -> without quotes, blanks and closing backslashes
Function tidy
  ${Do}
    StrCpy $R2 $R1 1
    ${If} $R2 == " "
    ${OrIf} $R2 == '"'
      StrCpy $R1 $R1 "" 1
    ${Else}
      ${ExitDo}
    ${EndIf}
  ${Loop}
  ${Do}
    StrCpy $R2 $R1 1 -1
    ${If} $R2 == " "
    ${OrIf} $R2 == '"'
    ${OrIf} $R2 == "\"
      StrCpy $R1 $R1 -1
    ${Else}
      ${ExitDo}
    ${EndIf}
  ${Loop}
FunctionEnd
; the game gets a folder of its own inside $R1, unless $R1 is one already
Function own
  ${GetFileName} $R1 $R2
  ${If} $R2 != "${FOLDER}"
  ${AndIfNot} ${FileExists} "$R1\${EXE}"
    StrCpy $R1 "$R1\${FOLDER}"
  ${EndIf}
FunctionEnd
Function browse
  ${NSD_GetText} $Field $R1
  Call tidy
  ${DoWhile} $R1 != ""
    ${If} ${FileExists} "$R1\*.*"
      ${ExitDo}
    ${EndIf}
    ${GetParent} $R1 $R1
  ${Loop}
  nsDialogs::SelectFolderDialog "Choose where Strategic Destruction goes. It gets a folder of its own there." "$R1"
  Pop $R1
  ${If} $R1 != "error"
    Call tidy
    Call own
    ${NSD_SetText} $Field $R1
  ${EndIf}
FunctionEnd
Function welcomeClick
  Pop $0
  Call hit
  ${If} $MY >= 384
  ${AndIf} $MY <= 422
  ${AndIf} $MX >= 170
  ${AndIf} $MX <= 790
    ${If} $MX >= 684
      Call browse
    ${Else}
      ${NSD_SetFocus} $Field
    ${EndIf}
    Return
  ${EndIf}
  ${If} $0 = 1
    GetDlgItem $1 $HWNDPARENT 1
    SendMessage $1 ${BM_CLICK} 0 0 /TIMEOUT=50
  ${ElseIf} $0 = 2
    SendMessage $HWNDPARENT ${WM_CLOSE} 0 0
  ${Else}
    Call drag
  ${EndIf}
FunctionEnd

; the battlefield: one picture behind, the strip that gets light on top of it, the progress bar in its glass tube
!macro GUN un file
  FindWindow $R0 "#32770" "" $HWNDPARENT
  System::Call 'user32::MoveWindow(p $R0, i 0, i 0, i ${W}, i ${H}, i 0)'
  System::Call 'user32::GetWindow(p $R0, i 5) p .s'
  Pop $R2
  ${DoWhile} $R2 <> 0
    ShowWindow $R2 0
    System::Call 'user32::GetWindow(p $R2, i 2) p .s'
    Pop $R2
  ${Loop}
  File "/oname=$PLUGINSDIR\${file}.bmp" "${ART}/${file}.bmp"
  System::Call 'user32::CreateWindowEx(i 0, t "STATIC", t "", i 0x5400000E, i 0, i 0, i ${W}, i ${H}, p $R0, p 0, p 0, p 0) p .s'
  Pop $Pic
  System::Call 'user32::LoadImage(p 0, t "$PLUGINSDIR\${file}.bmp", i 0, i 0, i 0, i 0x10) p .s'
  Pop $Img
  SendMessage $Pic ${STM_SETIMAGE} 0 $Img
  System::Call 'user32::SetWindowPos(p $Pic, p 1, i 0, i 0, i 0, i 0, i 0x13)'
  System::Call 'user32::CreateWindowEx(i 0, t "STATIC", t "", i 0x5400000E, i 22, i 246, i 916, i 186, p $R0, p 0, p 0, p 0) p .s'
  Pop $Coil
  System::Call 'user32::SetWindowPos(p $Coil, p 0, i 0, i 0, i 0, i 0, i 0x13)'
  GetDlgItem $R2 $R0 1004
  System::Call 'user32::GetWindowLong(p $R2, i -20) i .r9'
  IntOp $9 $9 & 0xFFFDFDFF
  System::Call 'user32::SetWindowLong(p $R2, i -20, i r9)'
  System::Call 'user32::GetWindowLong(p $R2, i -16) i .r9'
  IntOp $9 $9 & 0xFF7FFFFF
  System::Call 'user32::SetWindowLong(p $R2, i -16, i r9)'
  System::Call 'user32::SetWindowPos(p $R2, p 0, i 150, i 462, i 660, i 16, i 0x20)'
  System::Call 'uxtheme::SetWindowTheme(p $R2, w " ", w " ")'
  SendMessage $R2 0x409 0 0x3296FF
  SendMessage $R2 0x2001 0 0x08080A
  ShowWindow $R2 5
!macroend
!macro COILS
  File "/oname=$PLUGINSDIR\coil0.bmp" "${ART}/coil0.bmp"
  File "/oname=$PLUGINSDIR\coil1.bmp" "${ART}/coil1.bmp"
  File "/oname=$PLUGINSDIR\coil2.bmp" "${ART}/coil2.bmp"
  File "/oname=$PLUGINSDIR\coil3.bmp" "${ART}/coil3.bmp"
  File "/oname=$PLUGINSDIR\coil4.bmp" "${ART}/coil4.bmp"
  File "/oname=$PLUGINSDIR\coil5.bmp" "${ART}/coil5.bmp"
  File "/oname=$PLUGINSDIR\coil6.bmp" "${ART}/coil6.bmp"
  File "/oname=$PLUGINSDIR\coil7.bmp" "${ART}/coil7.bmp"
!macroend
!macro LIGHT n
  ${IfNot} ${Silent}
    System::Call 'user32::LoadImage(p 0, t "$PLUGINSDIR\coil${n}.bmp", i 0, i 0, i 0, i 0x10) p .s'
    Pop $CoilImg
    SendMessage $Coil ${STM_SETIMAGE} 0 $CoilImg $9
    ${If} $9 <> 0
      System::Call 'gdi32::DeleteObject(p r9)'
    ${EndIf}
  ${EndIf}
!macroend
Function progress
  !insertmacro COILS
  !insertmacro GUN "" install
  !insertmacro LIGHT 0
FunctionEnd

; where is the game now? It moves when another folder is chosen, and only one copy stays
Function .onInit
  ReadRegStr $Old HKCU "${UN}" "InstallLocation"
  ${If} $Old == ""
    StrCpy $Old "$LOCALAPPDATA\Programs\${FOLDER}"
  ${EndIf}
  ${IfNot} ${FileExists} "$Old\${EXE}"
    StrCpy $Old ""
  ${EndIf}
FunctionEnd
Section "Game" GAME
  retry:
    ClearErrors
    ${If} $Old != ""
      Delete "$Old\${EXE}"
    ${EndIf}
    Delete "$INSTDIR\${EXE}"
    IfErrors 0 fresh
    MessageBox MB_RETRYCANCEL "Strategic Destruction is still running. Close it, then press Retry." /SD IDCANCEL IDRETRY retry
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
  !insertmacro LIGHT 1
  File /r /x "*.exe" /x "*.dll" /x "resources" "${SRC}/*.*"
  !insertmacro LIGHT 2
  File /r /x "*.exe" "${SRC}/*.dll"
  !insertmacro LIGHT 4
  File "${SRC}/*.exe"
  !insertmacro LIGHT 5
  File /r "${SRC}/resources"
  File "${ART}/game.ico"
  !insertmacro LIGHT 6
  WriteUninstaller "$INSTDIR\Uninstall.exe"
  CreateShortcut "$SMPROGRAMS\Strategic Destruction.lnk" "$INSTDIR\Strategic Destruction.exe" "" "$INSTDIR\game.ico"
  CreateShortcut "$DESKTOP\Strategic Destruction.lnk" "$INSTDIR\Strategic Destruction.exe" "" "$INSTDIR\game.ico"
  WriteRegStr HKCU "${UN}" "DisplayName" "Strategic Destruction"
  WriteRegStr HKCU "${UN}" "DisplayIcon" "$INSTDIR\game.ico"
  WriteRegStr HKCU "${UN}" "UninstallString" '"$INSTDIR\Uninstall.exe"'
  WriteRegStr HKCU "${UN}" "DisplayVersion" "${VERSION}"
  WriteRegStr HKCU "${UN}" "InstallLocation" "$INSTDIR"
  ${If} $Old != ""
  ${AndIf} $Old != $INSTDIR
    !insertmacro CLEAN "$Old"
  ${EndIf}
  !insertmacro LIGHT 7
  ${IfNot} ${Silent}
    Sleep 700
  ${EndIf}
SectionEnd

; Install was pressed: is the folder all right?
Function chosen
  ${NSD_GetText} $Field $R1
  Call tidy
  StrCpy $R2 $R1 1 1
  StrLen $R3 $R1
  ${If} $R2 != ":"
  ${OrIf} $R3 < 2
    MessageBox MB_OK|MB_ICONEXCLAMATION "Please choose a folder on a drive, for example D:\Games."
    Abort
  ${EndIf}
  StrCpy $R2 $R1 1 2
  ${If} $R2 != ""
  ${AndIf} $R2 != "\"
    MessageBox MB_OK|MB_ICONEXCLAMATION "Please choose a folder on a drive, for example D:\Games."
    Abort
  ${EndIf}
  ; a folder that holds other things is not filled up: the game goes into its own folder in there
  ${If} $R3 = 2
    Call own
  ${ElseIf} ${FileExists} "$R1\*.*"
    ${DirState} "$R1" $R2
    ${If} $R2 = 1
      Call own
    ${EndIf}
  ${EndIf}
  StrCpy $R4 $R1 3
  System::Call 'kernel32::GetDriveType(t "$R4") i .s'
  Pop $R2
  ${If} $R2 < 2
    MessageBox MB_OK|MB_ICONEXCLAMATION "There is no drive $R4 on this computer. Please choose another folder."
    Abort
  ${EndIf}
  SectionGetSize ${GAME} $R5
  IntOp $R5 $R5 / 1024
  IntOp $R5 $R5 + 20
  ClearErrors
  ${DriveSpace} "$R4" "/D=F /S=M" $R6
  ${IfNot} ${Errors}
  ${AndIf} $R6 < $R5
    MessageBox MB_OK|MB_ICONEXCLAMATION "The game needs $R5 MB, but drive $R4 has only $R6 MB free. Please choose another drive."
    Abort
  ${EndIf}
  ClearErrors
  CreateDirectory "$R1"
  FileOpen $R2 "$R1\setup-test.tmp" w
  ${If} ${Errors}
    MessageBox MB_OK|MB_ICONEXCLAMATION "Windows does not allow this setup to write to$\r$\n$R1$\r$\n$\r$\nPlease choose another folder, for example D:\Games."
    Abort
  ${EndIf}
  FileClose $R2
  Delete "$R1\setup-test.tmp"
  StrCpy $INSTDIR $R1
FunctionEnd

Function finish
  GetDlgItem $0 $HWNDPARENT 1
  SendMessage $0 ${WM_SETTEXT} 0 "STR:Close"
  !insertmacro PICTURE finish finishClick
FunctionEnd
Function finishClick
  Pop $0
  Call hit
  ${If} $0 = 1
    SetOutPath "$INSTDIR"
    Exec '"$INSTDIR\Strategic Destruction.exe"'
  ${EndIf}
  ${If} $0 = 0
    Call drag
  ${Else}
    GetDlgItem $1 $HWNDPARENT 1
    SendMessage $1 ${BM_CLICK} 0 0 /TIMEOUT=50
  ${EndIf}
FunctionEnd

; ---------- uninstall ----------
UninstPage custom un.ask
UninstPage instfiles "" un.progress ""
UninstPage custom un.done
Function un.onGUIInit
  Call un.skin
FunctionEnd
Function un.ask
  GetDlgItem $0 $HWNDPARENT 1
  SendMessage $0 ${WM_SETTEXT} 0 "STR:Remove"
  !insertmacro PICTURE remove un.askClick
FunctionEnd
Function un.askClick
  Pop $0
  Call un.hit
  ${If} $0 = 1
    GetDlgItem $1 $HWNDPARENT 1
    SendMessage $1 ${BM_CLICK} 0 0 /TIMEOUT=50
  ${ElseIf} $0 = 2
    SendMessage $HWNDPARENT ${WM_CLOSE} 0 0
  ${Else}
    Call un.drag
  ${EndIf}
FunctionEnd
Function un.progress
  File "/oname=$PLUGINSDIR\coil0.bmp" "${ART}/coil0.bmp"
  !insertmacro GUN "un." removing
  !insertmacro LIGHT 0
FunctionEnd
Function un.done
  GetDlgItem $0 $HWNDPARENT 1
  SendMessage $0 ${WM_SETTEXT} 0 "STR:Close"
  !insertmacro PICTURE removed un.doneClick
FunctionEnd
Function un.doneClick
  Pop $0
  Call un.mouse
  ${If} $MY >= 440
  ${AndIf} $MX >= 368
  ${AndIf} $MX <= 592
    StrCpy $0 1
  ${ElseIf} $MY <= 64
  ${AndIf} $MX >= 896
    StrCpy $0 1
  ${Else}
    StrCpy $0 0
  ${EndIf}
  ${If} $0 = 1
    GetDlgItem $1 $HWNDPARENT 1
    SendMessage $1 ${BM_CLICK} 0 0 /TIMEOUT=50
  ${Else}
    Call un.drag
  ${EndIf}
FunctionEnd
Section Uninstall
  SetAutoClose true
  SetOutPath "$TEMP"
  again:
    ClearErrors
    Delete "$INSTDIR\${EXE}"
    IfErrors 0 free
    MessageBox MB_RETRYCANCEL "Strategic Destruction is still running. Close it, then press Retry." /SD IDCANCEL IDRETRY again
    Abort
  free:
  !insertmacro CLEAN "$INSTDIR"
  Delete "$SMPROGRAMS\Strategic Destruction.lnk"
  Delete "$DESKTOP\Strategic Destruction.lnk"
  DeleteRegKey HKCU "${UN}"
  DeleteRegKey HKCU "Software\Classes\strategicdestruction"
SectionEnd
