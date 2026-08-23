; Empêche l'installation d'une seconde copie de Nexus sur le même appareil
; (ex: une fois sur C:\, une autre fois sur une clé USB) tant que
; l'installation existante n'a pas été désinstallée.
!macro customInit
  ReadRegStr $0 HKCU "Software\Nexus" "InstallLocation"
  ${If} $0 != ""
  ${AndIf} $0 != $INSTDIR
    IfFileExists "$0\Nexus.exe" 0 skip_dup_check
      MessageBox MB_ICONSTOP|MB_OK "Nexus est déjà installé sur cet ordinateur dans :$\r$\n$0$\r$\n$\r$\nVeuillez désinstaller cette version existante avant d'en installer une nouvelle, afin d'éviter les installations en double sur le même appareil."
      Abort
    skip_dup_check:
  ${EndIf}
!macroend

!macro customInstall
  WriteRegStr HKCU "Software\Nexus" "InstallLocation" "$INSTDIR"
!macroend

!macro customUnInstall
  DeleteRegKey HKCU "Software\Nexus"
!macroend
