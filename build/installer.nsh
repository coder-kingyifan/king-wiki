!macro RegisterMarkdownContextMenu Extension
  WriteRegStr HKCU "Software\Classes\SystemFileAssociations\${Extension}\shell\KingWikiOpen" "" "使用 king-wiki 打开"
  WriteRegStr HKCU "Software\Classes\SystemFileAssociations\${Extension}\shell\KingWikiOpen" "Icon" "$INSTDIR\king-wiki.exe"
  WriteRegStr HKCU "Software\Classes\SystemFileAssociations\${Extension}\shell\KingWikiOpen\command" "" "$\"$INSTDIR\king-wiki.exe$\" $\"%1$\""
!macroend

!macro RegisterMarkdownContextMenus
  !insertmacro RegisterMarkdownContextMenu ".md"
  !insertmacro RegisterMarkdownContextMenu ".markdown"
  !insertmacro RegisterMarkdownContextMenu ".mdown"
  System::Call 'shell32::SHChangeNotify(i, i, i, i) v (0x08000000, 0, 0, 0)'
!macroend

!macro UnregisterMarkdownContextMenu Extension
  DeleteRegKey HKCU "Software\Classes\SystemFileAssociations\${Extension}\shell\KingWikiOpen"
!macroend

!macro UnregisterMarkdownContextMenus
  !insertmacro UnregisterMarkdownContextMenu ".md"
  !insertmacro UnregisterMarkdownContextMenu ".markdown"
  !insertmacro UnregisterMarkdownContextMenu ".mdown"
  System::Call 'shell32::SHChangeNotify(i, i, i, i) v (0x08000000, 0, 0, 0)'
!macroend

!ifndef BUILD_UNINSTALLER
  !include LogicLib.nsh
  !include nsDialogs.nsh

  Var CreateDesktopShortcutCheckbox
  Var CreateDesktopShortcutState

  !macro customPageAfterChangeDir
    Page custom DesktopShortcutPage DesktopShortcutPageLeave
  !macroend

  Function DesktopShortcutPage

    nsDialogs::Create 1018
    Pop $0
    ${If} $0 == error
      Abort
    ${EndIf}

    ${NSD_CreateCheckbox} 0 0 100% 12u "创建桌面快捷方式"
    Pop $CreateDesktopShortcutCheckbox
    ${NSD_SetState} $CreateDesktopShortcutCheckbox ${BST_CHECKED}

    nsDialogs::Show
  FunctionEnd

  Function DesktopShortcutPageLeave
    ${NSD_GetState} $CreateDesktopShortcutCheckbox $CreateDesktopShortcutState
  FunctionEnd

  !macro customInstall
    !insertmacro RegisterMarkdownContextMenus

    ${IfNot} ${Silent}
      ${If} $CreateDesktopShortcutState != ${BST_CHECKED}
        ${If} ${FileExists} "$newDesktopLink"
          WinShell::UninstShortcut "$newDesktopLink"
          Delete "$newDesktopLink"
          System::Call 'shell32::SHChangeNotify(i, i, i, i) v (0x08000000, 0, 0, 0)'
        ${EndIf}
      ${EndIf}
    ${EndIf}
  !macroend
!else
  !macro customUnInstall
    !insertmacro UnregisterMarkdownContextMenus
  !macroend
!endif
