# Read-only: finds the GTA Connected client and collects the text near its liveMods messages.
# Best results: start GTA IV through GTA Connected, join your server, leave it running, then run this.
# Manual override:  .\find_livemods.ps1 -Folder "D:\path\to\GTAC"
param([string]$Folder = "")

# GTA IV is 32-bit, so re-run in 32-bit PowerShell to see everything loaded into it
$ps32 = "$env:windir\SysWOW64\WindowsPowerShell\v1.0\powershell.exe"
if ([Environment]::Is64BitProcess -and $env:windir -and (Test-Path $ps32)) {
    & $ps32 -NoProfile -ExecutionPolicy Bypass -File $PSCommandPath -Folder $Folder
    return
}

$roots = New-Object System.Collections.Generic.List[string]
$files = New-Object System.Collections.Generic.List[string]
function Add-Root($p) {
    if ($p -and (Test-Path -LiteralPath $p -PathType Container) -and -not $roots.Contains($p)) { $roots.Add($p) }
}

Add-Root $Folder

# 1) The running game: every non-Windows module loaded into it, and where those live
foreach ($proc in Get-Process -ErrorAction SilentlyContinue) {
    if ($proc.ProcessName -notmatch "GTAIV|EFLC|Connected|GTAC") { continue }
    Write-Host "Found running process: $($proc.ProcessName)"
    try {
        foreach ($m in $proc.Modules) {
            if ($m.FileName -and $m.FileName -notlike "$env:windir\*") { $files.Add($m.FileName) }
        }
    } catch { Write-Host "  could not list its modules (try PowerShell as administrator)" }
    if ($proc.Path -and $proc.ProcessName -match "Connected|GTAC") { Add-Root (Split-Path $proc.Path) }
}

# 2) Installed-programs list in the registry
$keys = "HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall\*",
        "HKLM:\SOFTWARE\WOW6432Node\Microsoft\Windows\CurrentVersion\Uninstall\*",
        "HKCU:\SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall\*"
Get-ItemProperty $keys -ErrorAction SilentlyContinue |
    Where-Object { $_.DisplayName -match "Theft Auto Connected|GTA Connected" } |
    ForEach-Object {
        Add-Root $_.InstallLocation
        if ($_.DisplayIcon) { Add-Root (Split-Path ($_.DisplayIcon -replace '"|,\d+$', '')) }
    }

# 3) Desktop and Start menu shortcuts
$shell = New-Object -ComObject WScript.Shell -ErrorAction SilentlyContinue
if ($shell) {
    $places = "$env:USERPROFILE\Desktop", "$env:PUBLIC\Desktop",
              "$env:APPDATA\Microsoft\Windows\Start Menu", "$env:ProgramData\Microsoft\Windows\Start Menu"
    Get-ChildItem $places -Recurse -Filter *.lnk -ErrorAction SilentlyContinue |
        Where-Object { $_.Name -match "Connected|GTAC" } |
        ForEach-Object {
            $target = $shell.CreateShortcut($_.FullName).TargetPath
            if ($target) { Add-Root (Split-Path $target) }
        }
}

# 4) No folder yet: look for it by name on every drive (can take a few minutes)
if ($roots.Count -eq 0) {
    Write-Host "Searching all drives, please wait..."
    $drives = Get-PSDrive -PSProvider FileSystem | ForEach-Object { $_.Root }
    Get-ChildItem $drives -Directory -Recurse -Depth 4 -Force -ErrorAction SilentlyContinue |
        Where-Object { $_.Name -match "Theft Auto Connected|GTA ?Connected|Jack's Mini Network|^GTAC$" } |
        ForEach-Object { Add-Root $_.FullName }
}

# Also check the game's own folder
foreach ($f in @($files)) {
    if ($f -match "\\(GTAIV|EFLC)\.exe$") { Add-Root (Split-Path $f) }
}

foreach ($root in $roots) {
    Get-ChildItem -LiteralPath $root -Recurse -File -ErrorAction SilentlyContinue |
        Where-Object { $_.Extension -in ".dll", ".exe", ".asi" } |
        ForEach-Object { $files.Add($_.FullName) }
}
$files = @($files | Sort-Object -Unique)

$latin1 = [Text.Encoding]::GetEncoding(28591)   # one byte = one character
$out = Join-Path (Get-Location).Path "livemods_strings.txt"
"Folders: $($roots -join '; ')" | Set-Content -LiteralPath $out
"Files checked: $($files.Count)" | Add-Content -LiteralPath $out

$matched = 0
foreach ($path in $files) {
    try { $text = $latin1.GetString([IO.File]::ReadAllBytes($path)) } catch { continue }
    $hits = [regex]::Matches($text, "liveMods|models known now|content\.dat")
    if ($hits.Count -eq 0) { continue }

    $matched++
    "`n===== $path =====" | Add-Content -LiteralPath $out
    $done = 0
    foreach ($hit in $hits) {
        $start = [Math]::Max($done, $hit.Index - 4000)
        $end = [Math]::Min($text.Length, $hit.Index + 4000)
        if ($end -le $start) { continue }
        $chunk = $text.Substring($start, $end - $start)
        [regex]::Matches($chunk, "[\x20-\x7E]{3,}") | ForEach-Object { $_.Value } | Add-Content -LiteralPath $out
        $done = $end
    }
}
"Files with matches: $matched" | Add-Content -LiteralPath $out

if ($matched -eq 0) {
    "`nAll files checked:" | Add-Content -LiteralPath $out
    $files | Add-Content -LiteralPath $out
}
Write-Host "Folders found: $($roots.Count), files checked: $($files.Count), matches: $matched"
Write-Host "Done. Send back: $out"