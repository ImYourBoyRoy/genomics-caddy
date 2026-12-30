; ./src-tauri/windows/hooks.nsh
; NSIS hooks for Genomics Caddy.
; A library (genomes and downloads) is deleted only when the person ticks "Delete app data" on the
; uninstall page, and never during an update. It is found through uninstall-library.txt.
; A folder the person chose loses only the app's own files (`--erase-library`).
;
; Running a newer installer by hand can run the previous version's uninstaller, whose hook (0.2.17
; and earlier) deleted the library without asking. So before any page is shown the installer removes
; that hook's path hint (the app rewrites it at every start) and keeps a copy of the saved settings.

!define MUI_CUSTOMFUNCTION_GUIINIT GcProtectLibrary

Function GcProtectLibrary
  Delete "$LOCALAPPDATA\Genomics Caddy\uninstall-library.txt"
  Delete "$INSTDIR\uninstall-library.txt"
  IfFileExists "$LOCALAPPDATA\com.dna.explorer\EBWebView\Default\Local Storage\*.*" 0 gc_nothing_to_keep
    RMDir /r "$LOCALAPPDATA\Genomics Caddy.settings-keep"
    CreateDirectory "$LOCALAPPDATA\Genomics Caddy.settings-keep"
    CopyFiles /SILENT "$LOCALAPPDATA\com.dna.explorer\EBWebView\Default\Local Storage\*.*" "$LOCALAPPDATA\Genomics Caddy.settings-keep"
  gc_nothing_to_keep:
FunctionEnd

!macro NSIS_HOOK_POSTINSTALL
  IfFileExists "$LOCALAPPDATA\Genomics Caddy.settings-keep\*.*" 0 gc_no_kept_settings
    IfFileExists "$LOCALAPPDATA\com.dna.explorer\EBWebView\Default\Local Storage\*.*" gc_drop_kept_settings
      CreateDirectory "$LOCALAPPDATA\com.dna.explorer\EBWebView\Default\Local Storage"
      CopyFiles /SILENT "$LOCALAPPDATA\Genomics Caddy.settings-keep\*.*" "$LOCALAPPDATA\com.dna.explorer\EBWebView\Default\Local Storage"
    gc_drop_kept_settings:
    RMDir /r "$LOCALAPPDATA\Genomics Caddy.settings-keep"
  gc_no_kept_settings:
!macroend

!macro NSIS_HOOK_PREUNINSTALL
  ${If} $DeleteAppDataCheckboxState = 1
  ${AndIf} $UpdateMode <> 1
    StrCpy $R7 ""
    IfFileExists "$LOCALAPPDATA\Genomics Caddy\uninstall-library.txt" 0 try_instdir_hint
      FileOpen $R8 "$LOCALAPPDATA\Genomics Caddy\uninstall-library.txt" r
      FileRead $R8 $R7
      FileClose $R8
      Goto have_library_hint
    try_instdir_hint:
    IfFileExists "$INSTDIR\uninstall-library.txt" 0 have_library_hint
      FileOpen $R8 "$INSTDIR\uninstall-library.txt" r
      FileRead $R8 $R7
      FileClose $R8
    have_library_hint:
    StrCpy $R9 $R7 "" -1
    ${If} $R9 == "$\r"
    ${OrIf} $R9 == "$\n"
      StrCpy $R7 $R7 -1
    ${EndIf}
    StrCpy $R9 $R7 "" -1
    ${If} $R9 == "$\r"
    ${OrIf} $R9 == "$\n"
      StrCpy $R7 $R7 -1
    ${EndIf}

    ${If} $R7 == "$INSTDIR\Data"
    ${OrIf} $R7 == "$LOCALAPPDATA\Genomics Caddy\Data"
      RMDir /r "$R7"
    ${ElseIf} $R7 != ""
      MessageBox MB_YESNO|MB_ICONEXCLAMATION|MB_DEFBUTTON2 "Also delete the genomes and downloads in your library folder? Other files there are kept.$\r$\n$\r$\n$R7" /SD IDNO IDNO gc_keep_custom_library
        ExecWait '"$INSTDIR\${MAINBINARYNAME}.exe" --erase-library "$R7"'
        RMDir "$R7"
      gc_keep_custom_library:
    ${EndIf}
    RMDir /r "$LOCALAPPDATA\Genomics Caddy\Data"
    Delete "$LOCALAPPDATA\Genomics Caddy\data-location.json"
    Delete "$LOCALAPPDATA\Genomics Caddy\uninstall-library.txt"
    RMDir "$LOCALAPPDATA\Genomics Caddy"
  ${EndIf}
!macroend
