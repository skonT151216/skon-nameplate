Unicode True
!include "MUI2.nsh"
!include "x64.nsh"
!include "FileFunc.nsh"
!define APP "명패 만들기"
!define KEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\SkonNameplate"
Name "${APP}"
OutFile "..\dist\Nameplate-Setup-${VERSION}.exe"
RequestExecutionLevel user
InstallDir "$LOCALAPPDATA\Programs\SkonNameplate"
SetCompressor /SOLID lzma
BrandingText "${APP} ${VERSION}"
VIProductVersion "${VERSION}.0"
VIAddVersionKey /LANG=1042 "ProductName" "${APP}"
VIAddVersionKey /LANG=1042 "FileDescription" "${APP} 설치"
VIAddVersionKey /LANG=1042 "FileVersion" "${VERSION}"
VIAddVersionKey /LANG=1042 "LegalCopyright" "SKON"
!define MUI_ICON "icon.ico"
!define MUI_UNICON "icon.ico"
!define MUI_FINISHPAGE_RUN "$INSTDIR\Nameplate.exe"
!define MUI_FINISHPAGE_RUN_TEXT "${APP} 바로 실행"
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "Korean"
Function .onInit
  StrCpy $INSTDIR "$LOCALAPPDATA\Programs\SkonNameplate"
  ${IfNot} ${RunningX64}
    MessageBox MB_ICONSTOP "64비트 윈도우 10 이상에서 사용할 수 있습니다."
    Abort
  ${EndIf}
FunctionEnd
Section
  nsExec::Exec 'taskkill /F /IM Nameplate.exe'
  Pop $0
  Sleep 500
  SetOutPath "$INSTDIR"
  File /r "..\dist\win-unpacked\*.*"
  WriteUninstaller "$INSTDIR\Uninstall.exe"
  CreateShortcut "$DESKTOP\${APP}.lnk" "$INSTDIR\Nameplate.exe"
  CreateShortcut "$SMPROGRAMS\${APP}.lnk" "$INSTDIR\Nameplate.exe"
  WriteRegStr HKCU "${KEY}" "DisplayName" "${APP}"
  WriteRegStr HKCU "${KEY}" "DisplayVersion" "${VERSION}"
  WriteRegStr HKCU "${KEY}" "Publisher" "SKON"
  WriteRegStr HKCU "${KEY}" "DisplayIcon" "$INSTDIR\Nameplate.exe"
  WriteRegStr HKCU "${KEY}" "UninstallString" '"$INSTDIR\Uninstall.exe"'
  WriteRegDWORD HKCU "${KEY}" "NoModify" 1
  WriteRegDWORD HKCU "${KEY}" "NoRepair" 1
  ; 자동 업데이트(/S /RELAUNCH)일 때는 설치가 끝나면 프로그램을 다시 연다
  ${GetParameters} $1
  ClearErrors
  ${GetOptions} $1 "/RELAUNCH" $2
  ${IfNot} ${Errors}
    Exec '"$INSTDIR\Nameplate.exe"'
  ${EndIf}
SectionEnd
Section "Uninstall"
  nsExec::Exec 'taskkill /F /IM Nameplate.exe'
  Pop $0
  Sleep 500
  SetOutPath "$TEMP"
  Delete "$DESKTOP\${APP}.lnk"
  Delete "$SMPROGRAMS\${APP}.lnk"
  RMDir /r "$LOCALAPPDATA\Programs\SkonNameplate"
  DeleteRegKey HKCU "${KEY}"
SectionEnd
