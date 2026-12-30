; ./src-tauri/windows/hooks.nsh
; NSIS hooks for Genomics Caddy.
; A library (genomes and downloads) is deleted only when the person ticks "Delete app data" on the
; uninstall page, and never during an update. It is found through uninstall-library.txt, which the
; app writes as UTF-16LE. A folder the person chose loses only the app's own files.
;
; Running a newer installer by hand can run the previous version's uninstaller, whose hook (0.2.17
; and earlier) removes the webview's saved settings (medications, diary) without asking. So before
; any page is shown the installer keeps a copy of them, and removes that hook's path hint so it asks
; nothing about libraries (the app rewrites the hint at every start).
;
; $LOCALAPPDATA follows the shell context (ProgramData for all-users installs), so these hooks read
; the person's own folder from the environment.

!define MUI_CUSTOMFUNCTION_GUIINIT GcProtectLibrary

Function GcProtectLibrary
  Push $0
  ReadEnvStr $0 LOCALAPPDATA
  Delete "$0\Genomics Caddy\uninstall-library.txt"
  Delete "$INSTDIR\uninstall-library.txt"
  IfFileExists "$0\com.dna.explorer\EBWebView\Default\Local Storage\*.*" 0 gc_nothing_to_keep
    RMDir /r "$0\Genomics Caddy.settings-keep"
    CreateDirectory "$0\Genomics Caddy.settings-keep"
    CopyFiles /SILENT "$0\com.dna.explorer\EBWebView\Default\Local Storage\*.*" "$0\Genomics Caddy.settings-keep"
  gc_nothing_to_keep:
  Pop $0
FunctionEnd

!macro NSIS_HOOK_POSTINSTALL
  Push $0
  ReadEnvStr $0 LOCALAPPDATA
  IfFileExists "$0\Genomics Caddy.settings-keep\*.*" 0 gc_no_kept_settings
    IfFileExists "$0\com.dna.explorer\EBWebView\Default\Local Storage\*.*" gc_drop_kept_settings
      CreateDirectory "$0\com.dna.explorer\EBWebView\Default\Local Storage"
      CopyFiles /SILENT "$0\Genomics Caddy.settings-keep\*.*" "$0\com.dna.explorer\EBWebView\Default\Local Storage"
    gc_drop_kept_settings:
    RMDir /r "$0\Genomics Caddy.settings-keep"
  gc_no_kept_settings:
  Pop $0
!macroend

!macro NSIS_HOOK_PREUNINSTALL
  ${If} $DeleteAppDataCheckboxState = 1
  ${AndIf} $UpdateMode <> 1
    ReadEnvStr $R6 LOCALAPPDATA
    StrCpy $R7 ""
    ClearErrors
    FileOpen $R8 "$R6\Genomics Caddy\uninstall-library.txt" r
    IfErrors 0 gc_read_hint
    ClearErrors
    FileOpen $R8 "$INSTDIR\uninstall-library.txt" r
    IfErrors gc_no_hint
    gc_read_hint:
      FileReadUTF16LE $R8 $R7
      FileClose $R8
    gc_no_hint:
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

    ; 0 = the library was removed or there was none; anything else keeps it and its pointer.
    StrCpy $R5 0
    ${If} $R7 == "$INSTDIR\Data"
    ${OrIf} $R7 == "$R6\Genomics Caddy\Data"
      StrCpy $R5 1
      ExecWait '"$INSTDIR\${MAINBINARYNAME}.exe" --erase-library "$R7"' $R5
      ${If} $R5 = 0
        RMDir /r "$R7"
      ${EndIf}
    ${ElseIf} $R7 != ""
      MessageBox MB_YESNO|MB_ICONEXCLAMATION|MB_DEFBUTTON2 "Also delete the genomes and downloads in your library folder? Other files there are kept.$\r$\n$\r$\n$R7" /SD IDNO IDNO gc_keep_custom_library
        StrCpy $R5 1
        ExecWait '"$INSTDIR\${MAINBINARYNAME}.exe" --erase-library "$R7"' $R5
        ${If} $R5 = 0
          RMDir "$R7"
        ${EndIf}
      gc_keep_custom_library:
    ${EndIf}

    ${If} $R5 = 0
      RMDir /r "$R6\Genomics Caddy\Data"
      Delete "$R6\Genomics Caddy\data-location.json"
      Delete "$R6\Genomics Caddy\uninstall-library.txt"
      RMDir "$R6\Genomics Caddy"
    ${Else}
      MessageBox MB_OK|MB_ICONEXCLAMATION "Your library could not be erased, so it was kept. Close Genomics Caddy first if it is open.$\r$\n$\r$\n$R7" /SD IDOK
    ${EndIf}
  ${EndIf}
!macroend
