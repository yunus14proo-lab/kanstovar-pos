' Kassani qora oynasiz ishga tushiradi. Ish stoliga shu faylning yorlig'ini qo'ying.
Set fso = CreateObject("Scripting.FileSystemObject")
Set shell = CreateObject("WScript.Shell")
folder = fso.GetParentFolderName(WScript.ScriptFullName)
shell.Run """" & folder & "\start-pos.bat""", 0, False
