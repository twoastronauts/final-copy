; Keep Explorer's Open With label and icon consistent across upgrades.
!macro customInstall
  !define FC_APP "Software\Classes\Applications\Final Copy.exe"
  !define FC_CACHE "Software\Classes\Local Settings\Software\Microsoft\Windows\Shell\MuiCache"
  WriteRegStr SHELL_CONTEXT "${FC_APP}" "FriendlyAppName" "Final Copy"
  WriteRegStr SHELL_CONTEXT "${FC_APP}\DefaultIcon" "" "$INSTDIR\Final Copy.exe,0"
  WriteRegStr SHELL_CONTEXT "${FC_APP}\shell\open\command" "" '"$INSTDIR\Final Copy.exe" "%1"'
  !insertmacro FinalCopyFileType "Final Draft XML screenplay"
  !insertmacro FinalCopyFileType "Screenplay template"
  ReadRegStr $0 HKCU "${FC_CACHE}" "$INSTDIR\Final Copy.exe.FriendlyAppName"
  ${If} $0 == "Electron"
    WriteRegStr HKCU "${FC_CACHE}" "$INSTDIR\Final Copy.exe.FriendlyAppName" "Final Copy"
    WriteRegStr HKCU "${FC_CACHE}" "$INSTDIR\Final Copy.exe.ApplicationCompany" "Final Copy contributors"
  ${EndIf}
  System::Call 'shell32::SHChangeNotify(i 0x08000000, i 0, p 0, p 0)'
  !undef FC_CACHE
  !undef FC_APP
!macroend

!macro FinalCopyFileType CLASS
  WriteRegStr SHELL_CONTEXT "Software\Classes\${CLASS}\Application" "ApplicationName" "Final Copy"
  WriteRegStr SHELL_CONTEXT "Software\Classes\${CLASS}\Application" "ApplicationIcon" "$INSTDIR\Final Copy.exe,0"
  WriteRegStr SHELL_CONTEXT "Software\Classes\${CLASS}\shell\open\command" "" '"$INSTDIR\Final Copy.exe" "%1"'
!macroend

!macro customUnInstall
  ReadRegStr $0 SHELL_CONTEXT "Software\Classes\Applications\Final Copy.exe\shell\open\command" ""
  ${If} $0 == '"$INSTDIR\Final Copy.exe" "%1"'
    DeleteRegKey SHELL_CONTEXT "Software\Classes\Applications\Final Copy.exe"
  ${EndIf}
!macroend
