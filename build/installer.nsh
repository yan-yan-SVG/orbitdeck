; ---------------------------------------------------------------------------
; electron-builder custom NSIS hook - auto-detected at build/installer.nsh
;
; Problem this fixes:
;   The uninstaller template calls `SetOutPath $INSTDIR` inside un.onInit,
;   which pins the uninstaller process working directory to the install
;   folder. Windows refuses to remove a directory that is the current
;   working directory of a live process, so `RMDir /r $INSTDIR` silently
;   fails and the user is left with an empty "OrbitDeck" folder after
;   uninstalling.
;
; Fix:
;   Move the working directory to %TEMP% right after the uninstaller starts.
;   The uninstall section can then delete $INSTDIR completely.
; ---------------------------------------------------------------------------
!macro customUnInit
  SetOutPath $TEMP
!macroend
