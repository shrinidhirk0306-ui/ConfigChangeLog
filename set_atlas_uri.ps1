# set_atlas_uri.ps1
# Securely captures and validates MONGODB_URI and writes it to backend/.env
# without printing, logging, or exposing the URI or database credentials.

param(
    [switch]$Dialog,
    [switch]$Clipboard,
    [switch]$Terminal
)

$ErrorActionPreference = 'Stop'

$envFile = Join-Path $PSScriptRoot "backend\.env"
$placeholderValue = "PASTE_YOUR_MONGODB_ATLAS_CONNECTION_STRING_HERE"

if (-not (Test-Path $envFile)) {
    Write-Host "[ERROR] backend/.env file not found at: $envFile" -ForegroundColor Red
    exit 1
}

function Sanitize-MongoUri {
    param([string]$RawInput)
    if ([string]::IsNullOrWhiteSpace($RawInput)) { return "" }

    # Remove invisible control chars, zero-width chars, and trim outer whitespace
    $cleaned = ($RawInput -replace '[\x00-\x1F\x7F\u200B\uFEFF]', '').Trim()

    # Strip matching surrounding quotes (pass 1)
    if (($cleaned.StartsWith('"') -and $cleaned.EndsWith('"')) -or
        ($cleaned.StartsWith("'") -and $cleaned.EndsWith("'"))) {
        if ($cleaned.Length -ge 2) {
            $cleaned = $cleaned.Substring(1, $cleaned.Length - 2).Trim()
        }
    }

    # Strip accidental MONGODB_URI= prefix if copied directly from .env
    if ($cleaned -match '^(?i)MONGODB_URI\s*=\s*(.+)$') {
        $cleaned = $matches[1].Trim()
    }

    # Strip matching surrounding quotes (pass 2, e.g. MONGODB_URI="mongodb+srv://...")
    if (($cleaned.StartsWith('"') -and $cleaned.EndsWith('"')) -or
        ($cleaned.StartsWith("'") -and $cleaned.EndsWith("'"))) {
        if ($cleaned.Length -ge 2) {
            $cleaned = $cleaned.Substring(1, $cleaned.Length - 2).Trim()
        }
    }

    return $cleaned
}

function Test-MongoUriFormat {
    param([string]$Uri)

    if ([string]::IsNullOrWhiteSpace($Uri)) {
        return @{ Valid = $false; Reason = "Connection string cannot be empty." }
    }

    if ($Uri -eq $placeholderValue) {
        return @{ Valid = $false; Reason = "Connection string is still the placeholder value." }
    }

    if ($Uri -match '\s') {
        return @{ Valid = $false; Reason = "Connection string contains spaces or whitespace characters." }
    }

    if (-not ($Uri.StartsWith("mongodb+srv://") -or $Uri.StartsWith("mongodb://"))) {
        return @{ Valid = $false; Reason = "Connection string must start with 'mongodb+srv://' or 'mongodb://'." }
    }

    if ($Uri -match '<[^>]*>' -or $Uri.Contains('<') -or $Uri.Contains('>')) {
        return @{ Valid = $false; Reason = "Unreplaced template placeholder detected (e.g., <username> or <password>). Please replace placeholders with actual credentials." }
    }

    # Extract authority (everything after scheme:// and before next / or ?)
    $schemeEnd = $Uri.IndexOf("://") + 3
    $remainder = $Uri.Substring($schemeEnd)
    $pathStart = $remainder.IndexOfAny(@('/', '?'))
    $authority = if ($pathStart -ge 0) { $remainder.Substring(0, $pathStart) } else { $remainder }

    if ([string]::IsNullOrWhiteSpace($authority)) {
        return @{ Valid = $false; Reason = "Missing host information after scheme." }
    }

    $atCount = ($authority.ToCharArray() | Where-Object { $_ -eq '@' }).Count
    if ($atCount -eq 0) {
        return @{ Valid = $false; Reason = "Missing credentials/host separator '@'. MongoDB Atlas URIs require 'username:password@cluster-host'." }
    }
    if ($atCount -gt 1) {
        return @{ Valid = $false; Reason = "Multiple '@' symbols detected before the host. Special characters like '@' in your password must be URL-encoded as '%40'." }
    }

    $atIndex = $authority.IndexOf('@')
    $credsPart = $authority.Substring(0, $atIndex)
    $hostPart = $authority.Substring($atIndex + 1)

    if ($credsPart.IndexOf(':') -le 0) {
        return @{ Valid = $false; Reason = "Missing username or password in 'username:password@...'." }
    }

    $passwordPart = $credsPart.Substring($credsPart.IndexOf(':') + 1)
    if ([string]::IsNullOrEmpty($passwordPart)) {
        return @{ Valid = $false; Reason = "Database password appears to be empty." }
    }

    if ($passwordPart.Contains('#')) {
        return @{ Valid = $false; Reason = "Unencoded '#' detected in password. Please URL-encode '#' as '%23'." }
    }

    if ([string]::IsNullOrWhiteSpace($hostPart)) {
        return @{ Valid = $false; Reason = "Missing cluster hostname after '@'." }
    }

    if ($Uri.StartsWith("mongodb+srv://")) {
        if ($hostPart -match ':[0-9]+$') {
            return @{ Valid = $false; Reason = "SRV connection strings ('mongodb+srv://') cannot include a port number." }
        }
        if (-not ($hostPart -match '^[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$')) {
            return @{ Valid = $false; Reason = "Cluster hostname after '@' does not appear to be a valid Atlas domain." }
        }
    } else {
        # Standard mongodb:// supports comma-separated host[:port]
        $hosts = $hostPart.Split(',')
        foreach ($h in $hosts) {
            if (-not ($h -match '^[a-zA-Z0-9.-]+(:[0-9]{1,5})?$')) {
                return @{ Valid = $false; Reason = "Invalid host format in connection string." }
            }
        }
    }

    return @{ Valid = $true; Reason = "Valid MongoDB connection URI." }
}

function Read-UriFromDialog {
    try {
        Add-Type -AssemblyName System.Windows.Forms
        Add-Type -AssemblyName System.Drawing
        [System.Windows.Forms.Application]::EnableVisualStyles()

        $form = New-Object System.Windows.Forms.Form
        $form.Text = "ConfigChange Log - MongoDB Atlas Setup"
        $form.Size = New-Object System.Drawing.Size(540, 215)
        $form.StartPosition = "CenterScreen"
        $form.FormBorderStyle = "FixedDialog"
        $form.MaximizeBox = $false
        $form.MinimizeBox = $false
        $form.TopMost = $true

        $label = New-Object System.Windows.Forms.Label
        $label.Location = New-Object System.Drawing.Point(20, 18)
        $label.Size = New-Object System.Drawing.Size(490, 36)
        $label.Text = "Paste your complete MongoDB Atlas connection string below.`r`n(Input is masked and will never be printed or logged):"
        $form.Controls.Add($label)

        $textBox = New-Object System.Windows.Forms.TextBox
        $textBox.Location = New-Object System.Drawing.Point(20, 62)
        $textBox.Size = New-Object System.Drawing.Size(485, 26)
        $textBox.UseSystemPasswordChar = $true
        $textBox.Font = New-Object System.Drawing.Font("Consolas", 10)
        $form.Controls.Add($textBox)

        $pasteBtn = New-Object System.Windows.Forms.Button
        $pasteBtn.Location = New-Object System.Drawing.Point(20, 102)
        $pasteBtn.Size = New-Object System.Drawing.Size(150, 30)
        $pasteBtn.Text = "Paste from Clipboard"
        $pasteBtn.Add_Click({
            try {
                if ([System.Windows.Forms.Clipboard]::ContainsText()) {
                    $textBox.Text = [System.Windows.Forms.Clipboard]::GetText()
                }
            } catch {}
        })
        $form.Controls.Add($pasteBtn)

        $okBtn = New-Object System.Windows.Forms.Button
        $okBtn.Location = New-Object System.Drawing.Point(325, 132)
        $okBtn.Size = New-Object System.Drawing.Size(85, 32)
        $okBtn.Text = "Save URI"
        $okBtn.DialogResult = [System.Windows.Forms.DialogResult]::OK
        $form.AcceptButton = $okBtn
        $form.Controls.Add($okBtn)

        $cancelBtn = New-Object System.Windows.Forms.Button
        $cancelBtn.Location = New-Object System.Drawing.Point(420, 132)
        $cancelBtn.Size = New-Object System.Drawing.Size(85, 32)
        $cancelBtn.Text = "Cancel"
        $cancelBtn.DialogResult = [System.Windows.Forms.DialogResult]::Cancel
        $form.CancelButton = $cancelBtn
        $form.Controls.Add($cancelBtn)

        $form.Add_Shown({
            $form.Activate()
            $textBox.Focus()
        })

        $result = $form.ShowDialog()
        $entered = if ($result -eq [System.Windows.Forms.DialogResult]::OK) { $textBox.Text } else { $null }

        $textBox.Text = ""
        $form.Dispose()
        return $entered
    } catch {
        return $null
    }
}

function Read-UriFromTerminal {
    Write-Host "Paste or type your MongoDB Atlas URI (Ctrl+V supported), then press Enter:" -ForegroundColor Yellow
    Write-Host -NoNewline "MongoDB Atlas URI: " -ForegroundColor Cyan

    $buffer = New-Object System.Text.StringBuilder
    $inEscape = $false

    while ($true) {
        $key = [Console]::ReadKey($true)

        # Ignore ANSI escape sequences (e.g., bracketed paste \e[200~ / \e[201~)
        if ($key.KeyChar -eq [char]27) {
            $inEscape = $true
            continue
        }
        if ($inEscape) {
            if ($key.KeyChar -eq '~' -or ([char]::IsLetter($key.KeyChar) -and $key.KeyChar -ne '[')) {
                $inEscape = $false
            }
            continue
        }

        if ($key.Key -eq [ConsoleKey]::Enter) {
            Write-Host ""
            break
        }
        elseif ($key.Key -eq [ConsoleKey]::Backspace) {
            if ($buffer.Length -gt 0) {
                $buffer.Remove($buffer.Length - 1, 1) | Out-Null
                Write-Host -NoNewline "`b `b"
            }
        }
        elseif (($key.Key -eq [ConsoleKey]::V -and ($key.Modifiers -band [ConsoleModifiers]::Control)) -or
                $key.KeyChar -eq [char]22) {
            try {
                $clip = Get-Clipboard -Raw -ErrorAction Stop
                if (-not [string]::IsNullOrEmpty($clip)) {
                    $cleanClip = $clip -replace '[\r\n]', ''
                    $buffer.Append($cleanClip) | Out-Null
                    Write-Host -NoNewline ("*" * [Math]::Min($cleanClip.Length, 24))
                    if ($cleanClip.Length -gt 24) {
                        Write-Host -NoNewline ("... [+$($cleanClip.Length - 24) masked chars]")
                    }
                }
            } catch {}
        }
        elseif (-not [char]::IsControl($key.KeyChar)) {
            $buffer.Append($key.KeyChar) | Out-Null
            Write-Host -NoNewline "*"
        }
    }

    $result = $buffer.ToString()
    $buffer.Clear() | Out-Null
    return $result
}

function Save-MongoUriToEnv {
    param(
        [string]$FilePath,
        [string]$UriValue
    )

    $lines = [System.IO.File]::ReadAllLines($FilePath)
    $updatedLines = New-Object System.Collections.Generic.List[string]
    $replaced = $false

    foreach ($line in $lines) {
        if ($line -match '^\s*MONGODB_URI\s*=') {
            # Use literal string concatenation to prevent regex $ backreference expansion in passwords
            $updatedLines.Add("MONGODB_URI=" + $UriValue)
            $replaced = $true
        } else {
            $updatedLines.Add($line)
        }
    }

    if (-not $replaced) {
        $updatedLines.Add("MONGODB_URI=" + $UriValue)
    }

    $utf8NoBom = New-Object System.Text.UTF8Encoding($false)
    $finalText = ($updatedLines -join "`r`n") + "`r`n"
    [System.IO.File]::WriteAllText($FilePath, $finalText, $utf8NoBom)
}

Write-Host "==========================================================" -ForegroundColor Cyan
Write-Host "  ConfigChange Log - Secure MongoDB Atlas Setup Helper   " -ForegroundColor Cyan
Write-Host "==========================================================" -ForegroundColor Cyan
Write-Host ""

$mode = "dialog"
if ($Clipboard) { $mode = "clipboard" }
elseif ($Terminal) { $mode = "terminal" }
elseif ($Dialog) { $mode = "dialog" }
elseif (-not [Environment]::UserInteractive) { $mode = "terminal" }
else {
    Write-Host "Choose how to securely enter your MongoDB Atlas connection string:" -ForegroundColor White
    Write-Host "  [1] Masked Password Dialog (Default - press Enter, best for full Ctrl+V paste)" -ForegroundColor Green
    Write-Host "  [2] Read directly from Windows Clipboard (silent, nothing echoed)" -ForegroundColor Gray
    Write-Host "  [3] Masked Terminal Input (supports Ctrl+V and hidden typing)" -ForegroundColor Gray
    Write-Host ""
    $choice = (Read-Host "Select option [1/2/3] (default 1)").Trim()
    switch ($choice) {
        "2" { $mode = "clipboard" }
        "3" { $mode = "terminal" }
        default { $mode = "dialog" }
    }
    Write-Host ""
}

$validUri = $null

while ($true) {
    $rawUri = $null

    if ($mode -eq "dialog") {
        Write-Host "Opening secure masked input dialog... (Check your screen)" -ForegroundColor Yellow
        $rawUri = Read-UriFromDialog
        if ($null -eq $rawUri) {
            Write-Host "[CANCELLED] Dialog was closed or cancelled. Exiting without changes." -ForegroundColor Yellow
            exit 1
        }
    }
    elseif ($mode -eq "clipboard") {
        $rawUri = Get-Clipboard -Raw -ErrorAction SilentlyContinue
        if ([string]::IsNullOrWhiteSpace($rawUri)) {
            Write-Host "[ERROR] Clipboard is empty. Copy your MongoDB Atlas URI first, then retry." -ForegroundColor Red
            exit 1
        }
        Write-Host "Read connection string silently from Windows Clipboard." -ForegroundColor Gray
    }
    else {
        $rawUri = Read-UriFromTerminal
    }

    $sanitized = Sanitize-MongoUri -RawInput $rawUri
    $rawUri = $null

    $validation = Test-MongoUriFormat -Uri $sanitized
    if ($validation.Valid) {
        $validUri = $sanitized
        $sanitized = $null
        break
    }

    $sanitized = $null
    Write-Host ""
    Write-Host "[INVALID URI] $($validation.Reason)" -ForegroundColor Red

    if ($mode -eq "clipboard") {
        Write-Host "Please copy the complete MongoDB Atlas URI (mongodb+srv://...) and run the script again." -ForegroundColor Yellow
        exit 1
    }

    $retry = (Read-Host "Would you like to try entering it again? (Y/n)").Trim()
    if ($retry -eq "n" -or $retry -eq "N") {
        Write-Host "Aborted without modifying backend/.env." -ForegroundColor Yellow
        exit 1
    }
    Write-Host ""
}

Save-MongoUriToEnv -FilePath $envFile -UriValue $validUri

# Verify saved file safely without displaying the URI or credentials
$savedLines = [System.IO.File]::ReadAllLines($envFile)
$verifiedScheme = ""
$preservedKeys = New-Object System.Collections.Generic.List[string]
$isPlaceholder = $true

foreach ($line in $savedLines) {
    $trimmed = $line.Trim()
    if (-not $trimmed -or $trimmed.StartsWith('#')) { continue }
    $eqIdx = $trimmed.IndexOf('=')
    if ($eqIdx -gt 0) {
        $k = $trimmed.Substring(0, $eqIdx).Trim()
        $v = $trimmed.Substring($eqIdx + 1).Trim()
        if ($k -eq "MONGODB_URI") {
            $isPlaceholder = ($v -eq $placeholderValue) -or [string]::IsNullOrWhiteSpace($v)
            if ($v.StartsWith("mongodb+srv://")) { $verifiedScheme = "mongodb+srv://" }
            elseif ($v.StartsWith("mongodb://")) { $verifiedScheme = "mongodb://" }
        } else {
            $preservedKeys.Add($k)
        }
    }
}

$validUri = $null
[GC]::Collect()

Write-Host ""
if (-not $isPlaceholder -and $verifiedScheme) {
    Write-Host "[SUCCESS] MONGODB_URI has been securely saved and verified in backend/.env!" -ForegroundColor Green
    Write-Host "  Scheme Detected : $verifiedScheme (Credentials & URI hidden)" -ForegroundColor Gray
    Write-Host "  Preserved Keys  : $($preservedKeys -join ', ')" -ForegroundColor Gray
    Write-Host ""
    Write-Host "Next step: cd backend; node test_atlas_connection.js" -ForegroundColor Cyan
} else {
    Write-Host "[ERROR] Verification failed after writing backend/.env." -ForegroundColor Red
    exit 1
}
