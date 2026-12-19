' Windows only: starts Wasla in the background with no console window.
' Double-click this file, or point a shortcut / Task Scheduler entry at it.
' Logs go to data\server.log next to this file.
Set fso = CreateObject("Scripting.FileSystemObject")
Set sh = CreateObject("WScript.Shell")
here = fso.GetParentFolderName(WScript.ScriptFullName)
If Not fso.FolderExists(here & "\data") Then fso.CreateFolder(here & "\data")
sh.CurrentDirectory = here
sh.Run "cmd /c node server.mjs >> data\server.log 2>&1", 0, False
