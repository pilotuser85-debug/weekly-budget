!include "MUI2.nsh"
Name "Weekly Budget"
OutFile "dist\WeeklyBudget-Setup.exe"
InstallDir "$LOCALAPPDATA\Programs\Weekly Budget"
InstallDirRegKey HKCU "Software\WeeklyBudget" "InstallDir"
RequestExecutionLevel user
SetCompressor /SOLID lzma
!define MUI_ABORTWARNING
!define MUI_ICON "icon.ico"
!define MUI_UNICON "icon.ico"
!insertmacro MUI_PAGE_DIRECTORY
!insertmacro MUI_PAGE_INSTFILES
!define MUI_FINISHPAGE_RUN "$INSTDIR\Weekly Budget.exe"
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "English"
Function .onInstSuccess
  IfSilent 0 +2
  Exec '"$INSTDIR\Weekly Budget.exe"'
FunctionEnd
Section "Install"
  nsExec::Exec 'taskkill /F /IM "Weekly Budget.exe"'
  Sleep 1500
  IfSilent 0 +2
  Sleep 2000
  SetOutPath "$INSTDIR"
  File /r "dist\win-unpacked\*.*"
  File "icon.ico"
  WriteUninstaller "$INSTDIR\Uninstall.exe"
  CreateDirectory "$SMPROGRAMS\Weekly Budget"
  CreateShortcut "$SMPROGRAMS\Weekly Budget\Weekly Budget.lnk" "$INSTDIR\Weekly Budget.exe" "" "$INSTDIR\icon.ico" 0
  CreateShortcut "$SMPROGRAMS\Weekly Budget\Uninstall Weekly Budget.lnk" "$INSTDIR\Uninstall.exe"
  CreateShortcut "$DESKTOP\Weekly Budget.lnk" "$INSTDIR\Weekly Budget.exe" "" "$INSTDIR\icon.ico" 0
  WriteRegStr HKCU "Software\WeeklyBudget" "InstallDir" "$INSTDIR"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\WeeklyBudget" "DisplayVersion" "1.10.42"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\WeeklyBudget" "DisplayName" "Weekly Budget"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\WeeklyBudget" "UninstallString" '"$INSTDIR\Uninstall.exe"'
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\WeeklyBudget" "DisplayIcon" "$INSTDIR\icon.ico"
SectionEnd
Section "Uninstall"
  Delete "$SMPROGRAMS\Weekly Budget\*.*"
  RMDir "$SMPROGRAMS\Weekly Budget"
  Delete "$DESKTOP\Weekly Budget.lnk"
  RMDir /r "$INSTDIR"
  DeleteRegKey HKCU "Software\WeeklyBudget"
  DeleteRegKey HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\WeeklyBudget"
SectionEnd
