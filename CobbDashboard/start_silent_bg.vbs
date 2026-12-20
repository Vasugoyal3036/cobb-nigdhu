Set WshShell = CreateObject("WScript.Shell")
Set FSO = CreateObject("Scripting.FileSystemObject")
scriptDir = FSO.GetParentFolderName(WScript.ScriptFullName)
nodeDir = WshShell.ExpandEnvironmentStrings("%LOCALAPPDATA%") & "\Programs\nodejs"
WshShell.Environment("PROCESS")("PATH") = nodeDir & ";" & WshShell.Environment("PROCESS")("PATH")
WshShell.CurrentDirectory = scriptDir
WshShell.Run "cmd.exe /c pm2 start ecosystem.config.js && pm2 save", 0, False
Set WshShell = Nothing
Set FSO = Nothing
