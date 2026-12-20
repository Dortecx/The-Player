#Requires -Version 5.1
[CmdletBinding()]
param(
    [ValidateSet('Official', 'RC')][string]$BuildChannel = 'Official',
    [string]$OutputDirectory,
    [ValidateRange(0, 2147483647)][int]$RcNumber = 0,
    [ValidateSet(115, 180, 600, 900, 1800)][int]$FfmpegDownloadTimeoutSeconds = 115
)

Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"
# Windows PowerShell 5.1 does not always preload this assembly.
Add-Type -AssemblyName System.IO.Compression.FileSystem

$ffmpegAssetUrl = "https://github.com/BtbN/FFmpeg-Builds/releases/download/autobuild-2026-12-18-12-47/ffmpeg-N-130238-gbd505dec27-win64-gpl.zip"
$ffmpegAssetSha256 = "053c0fc56bb5184ec3b19a689de628e89557b006759fe9ccf449f5e885ca7bc8"
$seconvAssetUrl = "https://github.com/SubtitleEdit/subtitleedit/releases/download/v5.5.0-rc8/SeConv-Windows-x64.zip"
$seconvAssetSha256 = "4bb8f956757f7633514b5821986dcdbac3039eaef524204bc2fde6ef27e2fc3f"
$latinNocrUrl = "https://raw.githubusercontent.com/SubtitleEdit/subtitleedit/v5.5.0-rc8/Ocr/Latin.nocr"
$latinNocrSha256 = "709d25d4af6234dfbcd0e87dae7d1d605b55b69a6677dc3facfe8f01e247dcd6"
$tesseractAssetUrl = "https://repo.msys2.org/mingw/ucrt64/mingw-w64-ucrt-x86_64-tesseract-ocr-5.5.6-1-any.pkg.tar.zst"
$tesseractAssetSha256 = "7033fa2a3a62c08d3e2a74257e78a84b28cb9ad58af8b4d06c9cccac0cb5647c"
$tessdataSpaUrl = "https://raw.githubusercontent.com/tesseract-ocr/tessdata_fast/4.1.0/spa.traineddata"
$tessdataSpaSha256 = "6f2e04d02774a18f01bed44b1111f2cd7f3ba7ac9dc4373cd3f898a40ea6b464"
$msys2Ucrt64DatabaseUrl = "https://repo.msys2.org/mingw/ucrt64/ucrt64.db"
$msys2Ucrt64DatabaseSha256 = "1e96f0571d16fa751ec5e3438084b48b3ee061bd6dd3d8ce033b29189030d1f0"
$msys2Ucrt64PackageClosureSha256 = "3a578858b5c9f4be73ea9360aab2dbac0a0bb25cc0c9dd9d42539be1bb2393de"
$msys2Ucrt64PackageUrl = "https://repo.msys2.org/mingw/ucrt64"
$tesseractMsys2PackageName = 'mingw-w64-ucrt-x86_64-tesseract-ocr'

function Write-StageMarker {
    param(
        [Parameter(Mandatory = $true)][string]$Stage,
        [Parameter(Mandatory = $true)][ValidateSet('start', 'complete')][string]$Status
    )

    Write-Host "stage=$Stage status=$Status"
}

function Stop-ProcessTree {
    param([Parameter(Mandatory = $true)][int]$ProcessId)

    $terminator = [System.Diagnostics.Process]::new()
    try {
        $terminator.StartInfo.FileName = 'taskkill.exe'
        $terminator.StartInfo.Arguments = "/PID $ProcessId /T /F"
        $terminator.StartInfo.UseShellExecute = $false
        [void]$terminator.Start()
        if (-not $terminator.WaitForExit(5000)) {
            $terminator.Kill()
            [void]$terminator.WaitForExit(5000)
        }
    }
    finally {
        $terminator.Dispose()
    }
}

function Invoke-BundledProcess {
    param(
        [Parameter(Mandatory = $true)][string]$Executable,
        [Parameter(Mandatory = $true)][string[]]$Arguments,
        [Parameter(Mandatory = $true)][string]$FailureMessage,
        [ValidateRange(1, 905)][int]$TimeoutSeconds = 60,
        [string]$WorkingDirectory,
        [switch]$CaptureOutput
    )

    $process = [System.Diagnostics.Process]::new()
    try {
        $process.StartInfo.FileName = $Executable
        $process.StartInfo.Arguments = (($Arguments | ForEach-Object {
            if ($_ -match '[\s"]') { '"' + $_.Replace('"', '\"') + '"' } else { $_ }
        }) -join ' ')
        $process.StartInfo.UseShellExecute = $false
        if ($WorkingDirectory) { $process.StartInfo.WorkingDirectory = $WorkingDirectory }
        $process.StartInfo.RedirectStandardOutput = $CaptureOutput
        $process.StartInfo.RedirectStandardError = $CaptureOutput
        [void]$process.Start()
        if ($CaptureOutput) {
            $outputTask = $process.StandardOutput.ReadToEndAsync()
            $errorTask = $process.StandardError.ReadToEndAsync()
        }
        if (-not $process.WaitForExit($TimeoutSeconds * 1000)) {
            Stop-ProcessTree -ProcessId $process.Id
            [void]$process.WaitForExit(5000)
            throw "$FailureMessage Timed out after $TimeoutSeconds seconds; terminated the process tree."
        }
        if ($CaptureOutput) {
            $output = $outputTask.GetAwaiter().GetResult()
            [void]$errorTask.GetAwaiter().GetResult()
        }
        if ($process.ExitCode -ne 0) { throw $FailureMessage }
        if ($CaptureOutput) { return $output }
    }
    finally {
        $process.Dispose()
    }
}

$DownloadMaximumBytes = 220200960
$downloadMetadataSchemaVersion = 1

function Test-SafeDownloadStateDirectory {
    param([Parameter(Mandatory = $true)][string]$StateRoot)

    New-Item -ItemType Directory -Force -Path $StateRoot | Out-Null
    $item = Get-Item -LiteralPath $StateRoot -Force
    if ($item -isnot [System.IO.DirectoryInfo] -or ($item.Attributes -band [System.IO.FileAttributes]::ReparsePoint)) {
        throw 'The controlled FFmpeg download state directory is not a safe directory.'
    }
}

function Test-SafeDownloadPartial {
    param(
        [Parameter(Mandatory = $true)][string]$Path,
        [Parameter(Mandatory = $true)][long]$MaximumBytes
    )

    if (-not (Test-Path -LiteralPath $Path -PathType Leaf)) { return $false }
    $item = Get-Item -LiteralPath $Path -Force
    return $item -is [System.IO.FileInfo] -and -not ($item.Attributes -band [System.IO.FileAttributes]::ReparsePoint) -and $item.Length -ge 0 -and $item.Length -le $MaximumBytes
}

function Clear-DownloadState {
    param(
        [Parameter(Mandatory = $true)][string]$StateRoot,
        [Parameter(Mandatory = $true)][string]$PartialPath,
        [Parameter(Mandatory = $true)][string]$MetadataPath
    )

    Test-SafeDownloadStateDirectory -StateRoot $StateRoot
    foreach ($path in @($PartialPath, $MetadataPath)) {
        if (Test-Path -LiteralPath $path) { [System.IO.File]::Delete($path) }
    }
}

function Write-DownloadPartialMetadata {
    param(
        [Parameter(Mandatory = $true)][string]$MetadataPath,
        [Parameter(Mandatory = $true)][string]$Url,
        [Parameter(Mandatory = $true)][string]$Sha256,
        [Parameter(Mandatory = $true)][string]$PartialPath
    )

    $metadata = [ordered]@{ schemaVersion = $downloadMetadataSchemaVersion; url = $Url; sha256 = $Sha256; partialBytes = (Get-Item -LiteralPath $PartialPath -Force).Length }
    [System.IO.File]::WriteAllText($MetadataPath, (($metadata | ConvertTo-Json -Compress) + "`n"), [System.Text.Encoding]::UTF8)
}

function Test-DownloadPartialIdentity {
    param(
        [Parameter(Mandatory = $true)][string]$MetadataPath,
        [Parameter(Mandatory = $true)][string]$PartialPath,
        [Parameter(Mandatory = $true)][string]$Url,
        [Parameter(Mandatory = $true)][string]$Sha256
    )

    if (-not (Test-SafeDownloadPartial -Path $PartialPath -MaximumBytes $DownloadMaximumBytes) -or -not (Test-SafeDownloadPartial -Path $MetadataPath -MaximumBytes 4096)) { return $false }
    try { $metadata = Get-Content -LiteralPath $MetadataPath -Raw | ConvertFrom-Json } catch { return $false }
    $partialBytes = (Get-Item -LiteralPath $PartialPath -Force).Length
    return $metadata.schemaVersion -eq $downloadMetadataSchemaVersion -and $metadata.url -ceq $Url -and $metadata.sha256 -ceq $Sha256 -and $metadata.partialBytes -eq $partialBytes
}

function Invoke-ResumableFfmpegDownload {
    param(
        [Parameter(Mandatory = $true)][string]$Curl,
        [Parameter(Mandatory = $true)][string]$Url,
        [Parameter(Mandatory = $true)][string]$Sha256,
        [Parameter(Mandatory = $true)][string]$StageArchive,
        [Parameter(Mandatory = $true)][int]$TimeoutSeconds,
        [Parameter(Mandatory = $true)][string]$StateRoot
    )

    Test-SafeDownloadStateDirectory -StateRoot $StateRoot
    $partialArchive = Join-Path $StateRoot 'ffmpeg-master-latest-win64-gpl.zip.partial'
    $downloadMetadata = Join-Path $StateRoot 'download-metadata.json'
    $downloadLock = Join-Path $StateRoot 'download.lock'
    $lockStream = $null
    try {
        try { $lockStream = [System.IO.File]::Open($downloadLock, [System.IO.FileMode]::CreateNew, [System.IO.FileAccess]::ReadWrite, [System.IO.FileShare]::None) }
        catch { throw 'Another portable build is using the controlled FFmpeg download state.' }

        $resume = Test-DownloadPartialIdentity -MetadataPath $downloadMetadata -PartialPath $partialArchive -Url $Url -Sha256 $Sha256
        if (-not $resume) { Clear-DownloadState -StateRoot $StateRoot -PartialPath $partialArchive -MetadataPath $downloadMetadata }
        if (-not (Test-Path -LiteralPath $partialArchive)) { [System.IO.File]::WriteAllBytes($partialArchive, [byte[]]@()) }
        if (-not (Test-SafeDownloadPartial -Path $partialArchive -MaximumBytes $DownloadMaximumBytes)) {
            Clear-DownloadState -StateRoot $StateRoot -PartialPath $partialArchive -MetadataPath $downloadMetadata
            throw 'FFmpeg download partial path is unsafe or exceeds the 210 MiB limit.'
        }
        Write-DownloadPartialMetadata -MetadataPath $downloadMetadata -Url $Url -Sha256 $Sha256 -PartialPath $partialArchive

        $arguments = @('--fail', '--location', '--connect-timeout', '30', '--max-time', [string]$TimeoutSeconds, '--output', $partialArchive)
        if ($resume) { $arguments += @('--continue-at', '-') }
        $arguments += $Url
        $process = [System.Diagnostics.Process]::new()
        try {
            $process.StartInfo.FileName = $Curl
            $process.StartInfo.Arguments = (($arguments | ForEach-Object { if ($_ -match '[\s"]') { '"' + $_.Replace('"', '\"') + '"' } else { $_ } }) -join ' ')
            $process.StartInfo.UseShellExecute = $false
            [void]$process.Start()
            $timedOut = -not $process.WaitForExit(($TimeoutSeconds + 5) * 1000)
            if ($timedOut) { Stop-ProcessTree -ProcessId $process.Id; [void]$process.WaitForExit(5000) }
            $result = [pscustomobject]@{ TimedOut = $timedOut; ExitCode = if ($timedOut) { -1 } else { $process.ExitCode } }
        }
        finally { $process.Dispose() }

        $transientCurlExitCodes = @(5, 6, 7, 18, 28, 35, 52, 55, 56)
        if ($result.TimedOut -or $transientCurlExitCodes -contains $result.ExitCode) {
            if (Test-SafeDownloadPartial -Path $partialArchive -MaximumBytes $DownloadMaximumBytes) {
                Write-DownloadPartialMetadata -MetadataPath $downloadMetadata -Url $Url -Sha256 $Sha256 -PartialPath $partialArchive
            }
            else { Clear-DownloadState -StateRoot $StateRoot -PartialPath $partialArchive -MetadataPath $downloadMetadata }
            throw "FFmpeg asset download was interrupted; a bounded partial was retained for exact-identity resume."
        }
        if ($result.ExitCode -ne 0 -or -not (Test-SafeDownloadPartial -Path $partialArchive -MaximumBytes $DownloadMaximumBytes)) {
            Clear-DownloadState -StateRoot $StateRoot -PartialPath $partialArchive -MetadataPath $downloadMetadata
            throw 'FFmpeg asset download failed; retained state was removed.'
        }
        $actualFfmpegSha256 = (Get-FileHash -LiteralPath $partialArchive -Algorithm SHA256).Hash.ToLowerInvariant()
        if ($actualFfmpegSha256 -ne $Sha256) {
            Clear-DownloadState -StateRoot $StateRoot -PartialPath $partialArchive -MetadataPath $downloadMetadata
            throw "FFmpeg archive SHA-256 mismatch. Expected $Sha256 but got $actualFfmpegSha256."
        }
        Copy-Item -LiteralPath $partialArchive -Destination $StageArchive
        Clear-DownloadState -StateRoot $StateRoot -PartialPath $partialArchive -MetadataPath $downloadMetadata
    }
    finally {
        if ($lockStream) { $lockStream.Dispose(); [System.IO.File]::Delete($downloadLock) }
    }
}

function Invoke-VerifiedAssetDownload {
    param(
        [Parameter(Mandatory = $true)][string]$Curl,
        [Parameter(Mandatory = $true)][string]$Url,
        [Parameter(Mandatory = $true)][string]$Sha256,
        [Parameter(Mandatory = $true)][string]$Destination,
        [Parameter(Mandatory = $true)][int]$TimeoutSeconds
    )

    Invoke-BundledProcess -Executable $Curl -Arguments @('--fail', '--location', '--connect-timeout', '30', '--max-time', [string]$TimeoutSeconds, '--output', $Destination, $Url) -FailureMessage 'Verified portable OCR asset download failed.' -TimeoutSeconds ($TimeoutSeconds + 5)
    $actual = (Get-FileHash -LiteralPath $Destination -Algorithm SHA256).Hash.ToLowerInvariant()
    if ($actual -ne $Sha256) { throw "Portable OCR asset SHA-256 mismatch. Expected $Sha256 but got $actual." }
}

function Get-Msys2DescField {
    param(
        [Parameter(Mandatory = $true)][string]$Text,
        [Parameter(Mandatory = $true)][string]$Field
    )

    $pattern = '(?ms)^%' + [regex]::Escape($Field) + '%\r?\n(?<value>.*?)(?:\r?\n){2}'
    $match = [regex]::Match($Text, $pattern)
    if (-not $match.Success) { return @() }
    return @($match.Groups['value'].Value -split "`r?`n" | Where-Object { $_ })
}

function Test-Msys2DescParser {
    $sample = "%NAME%`nmingw-w64-ucrt-x86_64-example`n`n%DEPENDS%`nmingw-w64-ucrt-x86_64-curl>=8.0`nmingw-w64-ucrt-x86_64-icu`n`n%FILENAME%`nmingw-w64-ucrt-x86_64-example-1.0-1-any.pkg.tar.zst`n`n%SHA256SUM%`n0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef`n`n"
    $name = @(Get-Msys2DescField -Text $sample -Field 'NAME')
    $depends = @(Get-Msys2DescField -Text $sample -Field 'DEPENDS')
    $filename = @(Get-Msys2DescField -Text $sample -Field 'FILENAME')
    $sha256 = @(Get-Msys2DescField -Text $sample -Field 'SHA256SUM')
    if ($name.Count -ne 1 -or $name[0] -ne 'mingw-w64-ucrt-x86_64-example' -or $depends.Count -ne 2 -or $depends[0] -ne 'mingw-w64-ucrt-x86_64-curl>=8.0' -or $depends[1] -ne 'mingw-w64-ucrt-x86_64-icu' -or $filename.Count -ne 1 -or $filename[0] -ne 'mingw-w64-ucrt-x86_64-example-1.0-1-any.pkg.tar.zst' -or $sha256.Count -ne 1 -or $sha256[0] -ne '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef') {
        throw 'MSYS2 desc parser smoke check failed.'
    }
}

function ConvertFrom-Msys2PackageSpec {
    param([Parameter(Mandatory = $true)][string]$Spec)

    $match = [regex]::Match($Spec, '^(?<name>mingw-w64-ucrt-x86_64-[A-Za-z0-9_.+\-]+)(?:(?<operator>>=|<=|=|>|<)(?<version>.+))?$')
    if (-not $match.Success) { return $null }
    return [pscustomobject]@{ Name = $match.Groups['name'].Value; Operator = $match.Groups['operator'].Value; Version = $match.Groups['version'].Value }
}

function Compare-Msys2Versions {
    param([Parameter(Mandatory = $true)][string]$Left, [Parameter(Mandatory = $true)][string]$Right)

    $leftTokens = @([regex]::Matches($Left, '\d+|[A-Za-z]+|[^A-Za-z0-9]') | ForEach-Object { $_.Value })
    $rightTokens = @([regex]::Matches($Right, '\d+|[A-Za-z]+|[^A-Za-z0-9]') | ForEach-Object { $_.Value })
    $length = [Math]::Max($leftTokens.Count, $rightTokens.Count)
    for ($index = 0; $index -lt $length; $index++) {
        $leftToken = if ($index -lt $leftTokens.Count) { $leftTokens[$index] } else { '' }
        $rightToken = if ($index -lt $rightTokens.Count) { $rightTokens[$index] } else { '' }
        if ($leftToken -eq $rightToken) { continue }
        if ($leftToken -match '^\d+$' -and $rightToken -match '^\d+$') {
            $leftNumber = $leftToken.TrimStart('0'); if (-not $leftNumber) { $leftNumber = '0' }
            $rightNumber = $rightToken.TrimStart('0'); if (-not $rightNumber) { $rightNumber = '0' }
            if ($leftNumber.Length -ne $rightNumber.Length) { return $(if ($leftNumber.Length -lt $rightNumber.Length) { -1 } else { 1 }) }
            return [string]::CompareOrdinal($leftNumber, $rightNumber)
        }
        return [string]::Compare($leftToken, $rightToken, [System.StringComparison]::OrdinalIgnoreCase)
    }
    return 0
}

function Test-Msys2PackageSpecConstraint {
    param([Parameter(Mandatory = $true)]$Candidate, [Parameter(Mandatory = $true)]$Required)

    if (-not $Required.Operator) { return $true }
    if (-not $Candidate.Version) { return $false }
    $comparison = Compare-Msys2Versions -Left $Candidate.Version -Right $Required.Version
    switch ($Required.Operator) {
        '=' { return $comparison -eq 0 }
        '>=' { return $comparison -ge 0 }
        '<=' { return $comparison -le 0 }
        '>' { return $comparison -gt 0 }
        '<' { return $comparison -lt 0 }
        default { throw "Unsupported MSYS2 package constraint $($Required.Operator)." }
    }
}

function Resolve-Msys2PackageRecord {
    param([Parameter(Mandatory = $true)]$Required, [Parameter(Mandatory = $true)][hashtable]$Records, [Parameter(Mandatory = $true)][hashtable]$Providers)

    if ($Records.ContainsKey($Required.Name)) {
        $candidate = [pscustomobject]@{ Record = $Records[$Required.Name]; Version = $Records[$Required.Name].Version }
        if (Test-Msys2PackageSpecConstraint -Candidate $candidate -Required $Required) { return $candidate.Record }
        throw "Verified MSYS2 DB package $($Required.Name) does not satisfy $($Required.Operator)$($Required.Version)."
    }
    $candidates = @($Providers[$Required.Name] | Where-Object { Test-Msys2PackageSpecConstraint -Candidate $_ -Required $Required })
    if ($candidates.Count -eq 0) { throw "Verified MSYS2 DB is missing required UCRT64 package or provide $($Required.Name)." }
    if ($candidates.Count -ne 1) { throw "Verified MSYS2 DB has ambiguous providers for $($Required.Name)." }
    return $candidates[0].Record
}

function Get-Msys2PackageClosureDigest {
    param([Parameter(Mandatory = $true)][object[]]$Packages)

    $lines = @($Packages | Sort-Object Name | ForEach-Object { "$($_.Name)`t$($_.Filename)`t$($_.Sha256)" })
    $canonical = ($lines -join "`n") + "`n"
    $sha256 = [System.Security.Cryptography.SHA256]::Create()
    try { return ([System.BitConverter]::ToString($sha256.ComputeHash([System.Text.Encoding]::UTF8.GetBytes($canonical))) -replace '-', '').ToLowerInvariant() }
    finally { $sha256.Dispose() }
}

function Resolve-Msys2PackageClosure {
    param(
        [Parameter(Mandatory = $true)][string]$DatabaseRoot,
        [Parameter(Mandatory = $true)][string]$RootPackage
    )

    $records = @{}
    $providers = @{}
    foreach ($desc in (Get-ChildItem -LiteralPath $DatabaseRoot -Recurse -File -Filter 'desc')) {
        $text = Get-Content -LiteralPath $desc.FullName -Raw
        $name = @(Get-Msys2DescField -Text $text -Field 'NAME')
        $filename = @(Get-Msys2DescField -Text $text -Field 'FILENAME')
        $sha256 = @(Get-Msys2DescField -Text $text -Field 'SHA256SUM')
        $version = @(Get-Msys2DescField -Text $text -Field 'VERSION')
        if ($name.Count -ne 1 -or $filename.Count -ne 1 -or $sha256.Count -ne 1 -or $version.Count -ne 1) { continue }
        if ($sha256[0] -notmatch '^[a-f0-9]{64}$') { throw "MSYS2 DB has an invalid %SHA256SUM% for $($name[0])." }
        if ($records.ContainsKey($name[0])) { throw "MSYS2 DB contains duplicate package metadata for $($name[0])." }
        $record = [pscustomobject]@{ Name = $name[0]; Version = $version[0]; Filename = $filename[0]; Sha256 = $sha256[0]; Depends = @(Get-Msys2DescField -Text $text -Field 'DEPENDS'); Provides = @(Get-Msys2DescField -Text $text -Field 'PROVIDES') }
        $records[$record.Name] = $record
        foreach ($provideText in $record.Provides) {
            $provide = ConvertFrom-Msys2PackageSpec -Spec $provideText
            if (-not $provide) { continue }
            if (-not $providers.ContainsKey($provide.Name)) { $providers[$provide.Name] = @() }
            $providers[$provide.Name] += [pscustomobject]@{ Record = $record; Version = $provide.Version }
        }
    }
    if (-not $records.ContainsKey($RootPackage)) { throw "Verified MSYS2 DB does not contain $RootPackage." }

    $pending = [System.Collections.Generic.Queue[object]]::new()
    $pending.Enqueue((ConvertFrom-Msys2PackageSpec -Spec $RootPackage))
    $resolved = @{}
    while ($pending.Count -gt 0) {
        $required = $pending.Dequeue()
        if (-not $required) { continue }
        $record = Resolve-Msys2PackageRecord -Required $required -Records $records -Providers $providers
        if ($resolved.ContainsKey($record.Name)) { continue }
        $resolved[$record.Name] = $record
        foreach ($dependency in $record.Depends) { $pending.Enqueue((ConvertFrom-Msys2PackageSpec -Spec $dependency)) }
    }
    $closure = @($resolved.Values | Sort-Object Name)
    if ($closure.Count -ne 49) { throw "Verified MSYS2 UCRT64 Tesseract closure changed: expected 49 packages, got $($closure.Count)." }
    [void](Get-Msys2PackageClosureDigest -Packages $closure)
    return $closure
}

function Test-Msys2ProviderResolver {
    $providerRecord = [pscustomobject]@{ Name = 'mingw-w64-ucrt-x86_64-llvm'; Version = '20.1.0-1' }
    $required = ConvertFrom-Msys2PackageSpec -Spec 'mingw-w64-ucrt-x86_64-omp>=20.0'
    $providers = @{ 'mingw-w64-ucrt-x86_64-omp' = @([pscustomobject]@{ Record = $providerRecord; Version = '20.1.0-1' }) }
    $resolved = Resolve-Msys2PackageRecord -Required $required -Records @{} -Providers $providers
    if ($resolved.Name -ne $providerRecord.Name) { throw 'MSYS2 provides resolver smoke check failed.' }
}

function Get-PeImportedDllNames {
    param([Parameter(Mandatory = $true)][string]$Path)

    $bytes = [System.IO.File]::ReadAllBytes($Path)
    if ($bytes.Length -lt 512 -or [System.BitConverter]::ToUInt16($bytes, 0) -ne 0x5a4d) { throw "Not a PE executable: $Path" }
    $pe = [System.BitConverter]::ToInt32($bytes, 0x3c)
    if ($pe -lt 0 -or $pe + 264 -gt $bytes.Length -or [System.BitConverter]::ToUInt32($bytes, $pe) -ne 0x4550) { throw "Invalid PE header: $Path" }
    $sectionCount = [System.BitConverter]::ToUInt16($bytes, $pe + 6)
    $optional = $pe + 24
    $magic = [System.BitConverter]::ToUInt16($bytes, $optional)
    $dataDirectory = $optional + $(if ($magic -eq 0x20b) { 112 } elseif ($magic -eq 0x10b) { 96 } else { throw "Unsupported PE header: $Path" })
    $importRva = [System.BitConverter]::ToUInt32($bytes, $dataDirectory + 8)
    if ($importRva -eq 0) { return @() }
    $sections = $optional + [System.BitConverter]::ToUInt16($bytes, $pe + 20)
    $rvaToOffset = {
        param([uint32]$Rva)
        for ($index = 0; $index -lt $sectionCount; $index++) {
            $section = $sections + (40 * $index)
            $virtualAddress = [System.BitConverter]::ToUInt32($bytes, $section + 12)
            $virtualSize = [System.BitConverter]::ToUInt32($bytes, $section + 8)
            $rawSize = [System.BitConverter]::ToUInt32($bytes, $section + 16)
            if ($Rva -ge $virtualAddress -and $Rva -lt ($virtualAddress + [Math]::Max($virtualSize, $rawSize))) { return [int]($Rva - $virtualAddress + [System.BitConverter]::ToUInt32($bytes, $section + 20)) }
        }
        throw "PE RVA does not map to a section: $Path"
    }
    $imports = @()
    for ($descriptor = & $rvaToOffset $importRva; $descriptor + 20 -le $bytes.Length; $descriptor += 20) {
        $nameRva = [System.BitConverter]::ToUInt32($bytes, $descriptor + 12)
        if ($nameRva -eq 0) { break }
        $offset = & $rvaToOffset $nameRva
        $end = $offset
        while ($end -lt $bytes.Length -and $bytes[$end] -ne 0) { $end++ }
        if ($end -eq $bytes.Length) { throw "Unterminated PE import name: $Path" }
        $imports += [System.Text.Encoding]::ASCII.GetString($bytes, $offset, $end - $offset).ToLowerInvariant()
    }
    return @($imports | Sort-Object -Unique)
}

function Get-TesseractSystemDlls {
    # Exact Windows system DLL allowlist for a UCRT64 runtime. Keep third-party/MSYS2 DLLs out: they must be packaged and resolved recursively below.
    return @(
        'advapi32.dll', 'bcrypt.dll', 'bcryptprimitives.dll', 'cabinet.dll', 'combase.dll', 'crypt32.dll', 'cryptbase.dll', 'cryptsp.dll',
        'dhcpcsvc.dll', 'dnsapi.dll', 'gdi32.dll', 'imm32.dll', 'iphlpapi.dll', 'kernel32.dll', 'kernelbase.dll', 'msvcp_win.dll',
        'ncrypt.dll', 'netapi32.dll', 'normaliz.dll', 'ntdll.dll', 'ole32.dll', 'oleacc.dll', 'oleaut32.dll', 'propsys.dll', 'psapi.dll',
        'rpcrt4.dll', 'secur32.dll', 'securitybaseapi.dll', 'setupapi.dll', 'shell32.dll', 'shcore.dll', 'shlwapi.dll', 'ucrtbase.dll',
        'user32.dll', 'userenv.dll', 'version.dll', 'winhttp.dll', 'wininet.dll', 'winmm.dll', 'winspool.drv', 'winscard.dll', 'ws2_32.dll',
        'wsock32.dll', 'wldap32.dll', 'wtsapi32.dll', 'xmllite.dll',
        # Explicit Windows Core API-set imports observed in the real minimal runtime closure; any other api-ms DLL remains a closure error.
        'api-ms-win-core-synch-l1-2-0.dll',
        # Complete explicit UCRT API-set imports permitted for this closure; any other api-ms DLL remains a closure error.
        'api-ms-win-crt-conio-l1-1-0.dll', 'api-ms-win-crt-convert-l1-1-0.dll', 'api-ms-win-crt-environment-l1-1-0.dll',
        'api-ms-win-crt-filesystem-l1-1-0.dll', 'api-ms-win-crt-heap-l1-1-0.dll', 'api-ms-win-crt-locale-l1-1-0.dll',
        'api-ms-win-crt-math-l1-1-0.dll', 'api-ms-win-crt-multibyte-l1-1-0.dll', 'api-ms-win-crt-private-l1-1-0.dll',
        'api-ms-win-crt-process-l1-1-0.dll', 'api-ms-win-crt-runtime-l1-1-0.dll', 'api-ms-win-crt-stdio-l1-1-0.dll',
        'api-ms-win-crt-string-l1-1-0.dll', 'api-ms-win-crt-time-l1-1-0.dll', 'api-ms-win-crt-utility-l1-1-0.dll'
    )
}

function Copy-TesseractRuntimeClosure {
    param(
        [Parameter(Mandatory = $true)][string]$RuntimeRoot,
        [Parameter(Mandatory = $true)][hashtable]$SourceDlls
    )

    $systemDlls = @(Get-TesseractSystemDlls)
    $queue = [System.Collections.Generic.Queue[string]]::new()
    $queue.Enqueue((Join-Path $RuntimeRoot 'tesseract.exe'))
    $seen = @{}
    while ($queue.Count -gt 0) {
        $binary = $queue.Dequeue()
        $binaryName = [System.IO.Path]::GetFileName($binary).ToLowerInvariant()
        if ($seen.ContainsKey($binaryName)) { continue }
        $seen[$binaryName] = $true
        foreach ($import in @(Get-PeImportedDllNames -Path $binary)) {
            if ($systemDlls -contains $import) { continue }
            if (-not $SourceDlls.ContainsKey($import)) { throw "Tesseract source closure is missing imported DLL $import required by $binaryName." }
            $destination = Join-Path $RuntimeRoot $import
            if (-not (Test-Path -LiteralPath $destination -PathType Leaf)) { Copy-Item -LiteralPath $SourceDlls[$import] -Destination $destination }
            $queue.Enqueue($destination)
        }
    }
}

function ConvertTo-TesseractSmokeDiagnostic {
    param([Parameter(Mandatory = $true)][AllowEmptyString()][string]$Text, [Parameter(Mandatory = $true)][string]$RuntimeRoot)

    if ($null -eq $Text) { $Text = '' }
    $safe = $Text.Replace($RuntimeRoot, '<runtime>') -replace '[\r\n\t]+', ' '
    $safe = [regex]::Replace($safe, '[A-Za-z]:\\[^ ]+', '<path>')
    $safe = $safe.Trim()
    if ($safe.Length -gt 512) { $safe = $safe.Substring(0, 512) + '…' }
    return $safe
}

function Invoke-TesseractListLanguagesProbe {
    param([Parameter(Mandatory = $true)][string]$RuntimeRoot)

    $process = [System.Diagnostics.Process]::new()
    try {
        $process.StartInfo.FileName = Join-Path $RuntimeRoot 'tesseract.exe'
        $process.StartInfo.Arguments = '--list-langs'
        $process.StartInfo.WorkingDirectory = $RuntimeRoot
        $process.StartInfo.UseShellExecute = $false
        $process.StartInfo.RedirectStandardOutput = $true
        $process.StartInfo.RedirectStandardError = $true
        [void]$process.Start()
        $stdoutTask = $process.StandardOutput.ReadToEndAsync()
        $stderrTask = $process.StandardError.ReadToEndAsync()
        $timedOut = -not $process.WaitForExit(30000)
        if ($timedOut) { Stop-ProcessTree -ProcessId $process.Id; [void]$process.WaitForExit(5000) }
        return [pscustomobject]@{ ExitCode = if ($timedOut) { -1 } else { $process.ExitCode }; TimedOut = $timedOut; Stdout = $stdoutTask.GetAwaiter().GetResult(); Stderr = $stderrTask.GetAwaiter().GetResult() }
    }
    finally { $process.Dispose() }
}

function Test-TesseractSpaLanguageList {
    param([Parameter(Mandatory = $true)][AllowEmptyString()][string]$Output)

    # Accept only the language token immediately following Tesseract's `(...):` list marker, never a path suffix such as tessdata\spa.
    return $Output -match '(?ms)\(\d+\):\s*spa(?:\s|$)'
}

function Test-TesseractSpaLanguageListSmoke {
    $valid = "List of available languages in `<runtime>` (1):`nspa`n"
    $pathLike = "List of available languages in `<runtime>` (1):`ntessdata\spa`n"
    if (-not (Test-TesseractSpaLanguageList -Output $valid) -or (Test-TesseractSpaLanguageList -Output $pathLike)) { throw 'Tesseract language-list parser smoke check failed.' }
}

function Invoke-TesseractRuntimeSmoke {
    param([Parameter(Mandatory = $true)][string]$RuntimeRoot)

    # Different Windows Tesseract builds interpret TESSDATA_PREFIX differently. Probe the staged runtime and persist the sole value that finds spa for T2.
    $previousPrefix = [Environment]::GetEnvironmentVariable('TESSDATA_PREFIX', 'Process')
    $matches = @()
    $diagnostics = @()
    try {
        foreach ($candidate in @($RuntimeRoot, (Join-Path $RuntimeRoot 'tessdata'))) {
            [Environment]::SetEnvironmentVariable('TESSDATA_PREFIX', $candidate, 'Process')
            $probe = Invoke-TesseractListLanguagesProbe -RuntimeRoot $RuntimeRoot
            $candidateLabel = if ($candidate -eq $RuntimeRoot) { '<runtime>' } else { '<runtime>/tessdata' }
            $diagnostic = "tesseract-list-langs-probe prefix=$candidateLabel exit=$($probe.ExitCode) timeout=$($probe.TimedOut) stdout=$(ConvertTo-TesseractSmokeDiagnostic -Text $probe.Stdout -RuntimeRoot $RuntimeRoot) stderr=$(ConvertTo-TesseractSmokeDiagnostic -Text $probe.Stderr -RuntimeRoot $RuntimeRoot)"
            Write-Host $diagnostic
            $diagnostics += $diagnostic
            if ($probe.ExitCode -eq 0 -and (Test-TesseractSpaLanguageList -Output $probe.Stdout)) { $matches += $candidate }
        }
        if ($matches.Count -ne 1) { throw "Tesseract smoke found no unique TESSDATA_PREFIX for runtime/tessdata/spa.traineddata (matches=$($matches.Count)); $($diagnostics -join '; ')" }
        $selectedPrefix = $matches[0]
        [Environment]::SetEnvironmentVariable('TESSDATA_PREFIX', $selectedPrefix, 'Process')
        $version = Invoke-BundledProcess -Executable (Join-Path $RuntimeRoot 'tesseract.exe') -Arguments @('--version') -FailureMessage 'Packaged Tesseract --version smoke check failed.' -TimeoutSeconds 30 -WorkingDirectory $RuntimeRoot -CaptureOutput
        if ($version -notmatch 'tesseract 5\.5\.6') { throw 'Packaged Tesseract version does not match the pinned 5.5.6 release.' }
        return $selectedPrefix
    }
    finally {
        [Environment]::SetEnvironmentVariable('TESSDATA_PREFIX', $previousPrefix, 'Process')
    }
}

function Test-TesseractRuntimeClosure {
    param(
        [Parameter(Mandatory = $true)][string]$RuntimeRoot,
        [Parameter(Mandatory = $true)][string]$TessdataPrefix
    )

    $systemDlls = @(Get-TesseractSystemDlls)
    $runtimeDlls = @{}
    Get-ChildItem -LiteralPath $RuntimeRoot -File -Filter '*.dll' | ForEach-Object { $runtimeDlls[$_.Name.ToLowerInvariant()] = $_.FullName }
    $queue = [System.Collections.Generic.Queue[string]]::new()
    $queue.Enqueue((Join-Path $RuntimeRoot 'tesseract.exe'))
    $seen = @{}
    $manifestFiles = @()
    while ($queue.Count -gt 0) {
        $binary = $queue.Dequeue()
        $binaryName = [System.IO.Path]::GetFileName($binary).ToLowerInvariant()
        if ($seen.ContainsKey($binaryName)) { continue }
        $seen[$binaryName] = $true
        if (-not (Test-Path -LiteralPath $binary -PathType Leaf)) { throw "Tesseract runtime closure is missing $binaryName." }
        $imports = @(Get-PeImportedDllNames -Path $binary)
        foreach ($import in $imports) {
            if ($systemDlls -contains $import) { continue }
            if (-not $runtimeDlls.ContainsKey($import)) { throw "Tesseract runtime closure is missing imported DLL $import required by $binaryName." }
            $queue.Enqueue($runtimeDlls[$import])
        }
        $manifestFiles += [ordered]@{ path = "runtime/$binaryName"; sha256 = (Get-FileHash -LiteralPath $binary -Algorithm SHA256).Hash.ToLowerInvariant(); imports = $imports }
    }
    return [ordered]@{ schemaVersion = 1; engine = 'tesseract-ocr-5.5.6-1'; tessdataPrefix = $TessdataPrefix; files = @($manifestFiles | Sort-Object path) }
}

function ConvertTo-PowerShellSingleQuotedLiteral {
    param([Parameter(Mandatory = $true)][string]$Value)

    return "'" + $Value.Replace("'", "''") + "'"
}

function Get-PortableReleaseLayout {
    param(
        [Parameter(Mandatory = $true)][string]$RepoRoot,
        [Parameter(Mandatory = $true)][string]$Version,
        [Parameter(Mandatory = $true)][ValidateSet('Official', 'RC')][string]$BuildChannel,
        [string]$OutputDirectory,
        [Parameter(Mandatory = $true)][int]$RcNumber
    )

    if ($BuildChannel -eq 'RC' -and $RcNumber -lt 1) {
        throw 'RC builds require -RcNumber with a value of at least 1.'
    }
    if ($BuildChannel -eq 'Official' -and $RcNumber -ne 0) {
        throw 'Official builds do not accept -RcNumber; use -BuildChannel RC for release candidates.'
    }

    $releaseName = if ($BuildChannel -eq 'RC') {
        if ($RcNumber -eq 1) { "The-Player-$Version-windows" } else { "The-Player-$Version-rc$RcNumber-windows" }
    } else {
        "The-Player-$Version-windows"
    }
    $outputDirectoryName = if ($BuildChannel -eq 'RC') { 'portable-win-rc' } else { 'portable-win' }
    $outputRoot = if ([string]::IsNullOrWhiteSpace($OutputDirectory)) {
        Join-Path $RepoRoot $outputDirectoryName
    } else {
        [System.IO.Path]::GetFullPath($OutputDirectory)
    }
    return [pscustomobject]@{
        ReleaseName = $releaseName
        OutputRoot = $outputRoot
        ArchivePath = Join-Path $outputRoot "$releaseName.zip"
    }
}

function Test-PortableArchiveOwnership {
    param(
        [Parameter(Mandatory = $true)][string]$ArchivePath,
        [Parameter(Mandatory = $true)][string]$ReleaseName
    )

    try {
        $archive = [System.IO.Compression.ZipFile]::OpenRead($ArchivePath)
        try {
            $entries = @($archive.Entries | ForEach-Object { $_.FullName.Replace('/', '\') })
            return @(
                "$ReleaseName\runtime\node.exe",
                "$ReleaseName\runtime\ffmpeg.exe",
                "$ReleaseName\runtime\ffprobe.exe",
                "$ReleaseName\runtime\seconv.exe",
                "$ReleaseName\runtime\Latin.nocr",
                "$ReleaseName\runtime\tesseract.exe",
                "$ReleaseName\runtime\tessdata\spa.traineddata",
                "$ReleaseName\third_party\Tesseract-OCR-NOTICE.md",
                "$ReleaseName\third_party\tesseract\tesseract-runtime-manifest.json",
                "$ReleaseName\third_party\tesseract\tesseract-msys2-package-manifest.json",
                "$ReleaseName\third_party\FFmpeg-GPL-NOTICE.md",
                "$ReleaseName\third_party\SeConv-NOTICE.md",
                "$ReleaseName\third_party\SeConv-SOURCE.md",
                "$ReleaseName\app\public\vendor\hls.js\hls.min.js",
                "$ReleaseName\app\public\vendor\hls.js\LICENSE"
            ) | ForEach-Object { $entries -contains $_ } | Where-Object { -not $_ } | Measure-Object | Select-Object -ExpandProperty Count | ForEach-Object { $_ -eq 0 }
        }
        finally {
            $archive.Dispose()
        }
    }
    catch {
        return $false
    }
}

function Remove-SupersededPortableReleaseCandidates {
    param(
        [Parameter(Mandatory = $true)][string]$RepoRoot,
        [Parameter(Mandatory = $true)][string]$Version
    )

    $candidateRoot = Join-Path $RepoRoot 'portable-win-rc'
    if (-not (Test-Path -LiteralPath $candidateRoot -PathType Container)) { return }
    $rootItem = Get-Item -LiteralPath $candidateRoot -Force
    if ($rootItem -isnot [System.IO.DirectoryInfo] -or ($rootItem.Attributes -band [System.IO.FileAttributes]::ReparsePoint)) {
        throw 'The portable RC directory is not a safe directory.'
    }

    $baseCandidateName = "The-Player-$Version-windows.zip"
    $numberedCandidatePattern = "^The-Player-$([regex]::Escape($Version))-rc(?<number>(?:[2-9]|[1-9][0-9]+))-windows\.zip$"
    $candidates = foreach ($candidate in Get-ChildItem -LiteralPath $candidateRoot -File -Force) {
        if ($candidate.Attributes -band [System.IO.FileAttributes]::ReparsePoint) { continue }
        $number = if ($candidate.Name -ceq $baseCandidateName) { 1 } elseif ($candidate.Name -match $numberedCandidatePattern) {
            try { [int]$Matches['number'] } catch { continue }
        } else {
            continue
        }
        $candidateReleaseName = if ($number -eq 1) { "The-Player-$Version-windows" } else { "The-Player-$Version-rc$number-windows" }
        if (Test-PortableArchiveOwnership -ArchivePath $candidate.FullName -ReleaseName $candidateReleaseName) {
            [pscustomobject]@{ Number = $number; FullName = $candidate.FullName }
        }
    }

    $newest = @($candidates | Sort-Object Number -Descending | Select-Object -First 1)
    if ($newest.Count -eq 0) { return }
    foreach ($candidate in $candidates) {
        if ($candidate.Number -ne $newest[0].Number) {
            [System.IO.File]::Delete($candidate.FullName)
        }
    }
}

function Invoke-BundledFfmpeg {
    param(
        [Parameter(Mandatory = $true)][string]$Ffmpeg,
        [Parameter(Mandatory = $true)][string[]]$Arguments,
        [Parameter(Mandatory = $true)][string]$FailureMessage,
        [ValidateRange(1, 300)][int]$TimeoutSeconds = 60,
        [string]$WorkingDirectory
    )

    Invoke-BundledProcess -Executable $Ffmpeg -Arguments $Arguments -FailureMessage $FailureMessage -TimeoutSeconds $TimeoutSeconds -WorkingDirectory $WorkingDirectory
}

function Get-HlsPlaylistArtifactUri {
    param(
        [Parameter(Mandatory = $true)][string]$Playlist,
        [string]$Tag,
        [string]$Extension
    )

    $lines = @($Playlist -split "`r?`n")
    if ($Tag) {
        $line = $lines | Where-Object { $_ -match ("^\s*#" + [regex]::Escape($Tag) + ":") } | Select-Object -First 1
        $match = if ($line) { [regex]::Match($line, 'URI\s*=\s*["''](?<uri>[^"'']+)["'']', [System.Text.RegularExpressions.RegexOptions]::IgnoreCase) } else { $null }
        $uri = if ($match -and $match.Success) { $match.Groups['uri'].Value } else { $null }
    }
    elseif ($Extension) {
        $uri = $lines | Where-Object { $_ -match ("^\s*[^#\s]+\." + [regex]::Escape($Extension) + "\s*$") } | ForEach-Object { $_.Trim() } | Select-Object -First 1
    }
    else {
        throw 'An HLS playlist tag or artifact extension is required.'
    }

    $expectedExtension = if ($Extension) { $Extension } else { 'mp4' }
    $artifactDescription = if ($Tag) { $Tag } else { $Extension }
    if (-not $uri -or $uri -notmatch ("^[A-Za-z0-9][A-Za-z0-9._%\-]*\." + [regex]::Escape($expectedExtension) + "$")) {
        throw "HLS playlist has no safe $artifactDescription artifact reference."
    }
    return $uri
}

function Write-HlsFixtureFailureDiagnostic {
    param(
        [Parameter(Mandatory = $true)][string]$Playlist,
        [Parameter(Mandatory = $true)][string]$HlsRoot
    )

    Write-Host 'fixture-hls-diagnostic=video-playlist'
    foreach ($line in ($Playlist -split "`r?`n")) {
        $trimmed = $line.Trim()
        if (-not $trimmed) { continue }
        if ($trimmed -match '^#[A-Za-z0-9:,.=_"'' -]+$' -or $trimmed -match '^[A-Za-z0-9][A-Za-z0-9._%\-]*\.(m3u8|m4s|mp4|vtt)$') {
            Write-Host "fixture-video-playlist: $trimmed"
        }
        else {
            Write-Host 'fixture-video-playlist: [unsafe line omitted]'
        }
    }
    foreach ($artifact in (Get-ChildItem -LiteralPath $HlsRoot -File | Sort-Object Name)) {
        if ($artifact.Name -match '^[A-Za-z0-9][A-Za-z0-9._%\-]*\.(m3u8|m4s|mp4|vtt)$') {
            Write-Host "fixture-hls-file: $($artifact.Name)"
        }
    }
}

function Test-BundledMuxedFmp4Artifacts {
    param(
        [Parameter(Mandatory = $true)][string]$Ffprobe,
        [Parameter(Mandatory = $true)][string]$InitPath,
        [Parameter(Mandatory = $true)][string]$MediaPath
    )

    if (-not (Test-Path -LiteralPath $InitPath -PathType Leaf) -or -not (Test-Path -LiteralPath $MediaPath -PathType Leaf)) {
        throw 'Muxed fMP4 HLS init or media artifact is missing.'
    }
    $combinedPath = "$MediaPath.fixture.mp4"
    $combined = [System.IO.MemoryStream]::new()
    try {
        $initBytes = [System.IO.File]::ReadAllBytes($InitPath)
        $mediaBytes = [System.IO.File]::ReadAllBytes($MediaPath)
        $combined.Write($initBytes, 0, $initBytes.Length)
        $combined.Write($mediaBytes, 0, $mediaBytes.Length)
        [System.IO.File]::WriteAllBytes($combinedPath, $combined.ToArray())
        $probeOutput = Invoke-BundledProcess -Executable $Ffprobe -Arguments @('-v', 'error', '-show_streams', '-of', 'json', $combinedPath) -FailureMessage "Bundled FFprobe could not inspect the muxed fMP4 init/media artifacts." -TimeoutSeconds 30 -CaptureOutput
    }
    finally {
        $combined.Dispose()
        Remove-Item -LiteralPath $combinedPath -Force -ErrorAction SilentlyContinue
    }
    $probe = $probeOutput | ConvertFrom-Json
    if (-not ($probe.streams | Where-Object { $_.codec_type -eq "video" -and $_.codec_name -eq "h264" })) {
        throw "Muxed fMP4 HLS artifacts have no H.264 video stream."
    }
    if (-not ($probe.streams | Where-Object { $_.codec_type -eq "audio" -and $_.codec_name -eq "aac" })) {
        throw "Muxed fMP4 HLS artifacts have no AAC audio stream."
    }
}

function Test-BundledHlsSubtitleFixture {
    param(
        [Parameter(Mandatory = $true)][string]$Ffmpeg,
        [Parameter(Mandatory = $true)][string]$Ffprobe,
        [Parameter(Mandatory = $true)][string]$FixtureRoot
    )

    New-Item -ItemType Directory -Force -Path $FixtureRoot | Out-Null
    $subtitlePath = Join-Path $FixtureRoot "fixture.srt"
    $sourcePath = Join-Path $FixtureRoot "fixture.mkv"
    $hlsRoot = Join-Path $FixtureRoot "hls"
    Set-Content -LiteralPath $subtitlePath -Encoding ASCII -NoNewline -Value "1`r`n00:00:00,000 --> 00:00:00,750`r`nPortable subtitle fixture`r`n"

    Write-StageMarker -Stage 'fixture-create' -Status 'start'
    Invoke-BundledFfmpeg -Ffmpeg $Ffmpeg -Arguments @('-hide_banner', '-y', '-v', 'error', '-f', 'lavfi', '-i', 'testsrc2=size=128x72:rate=12', '-f', 'lavfi', '-i', 'sine=frequency=440:sample_rate=48000', '-f', 'lavfi', '-i', 'sine=frequency=880:sample_rate=48000', '-i', $subtitlePath, '-map', '0:v:0', '-map', '1:a:0', '-map', '2:a:0', '-map', '3:0', '-t', '1', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-c:s', 'srt', $sourcePath) -FailureMessage 'Bundled GPL FFmpeg could not create the x264 MKV subtitle fixture.'
    Write-StageMarker -Stage 'fixture-create' -Status 'complete'

    Write-StageMarker -Stage 'fixture-ffprobe-validation' -Status 'start'
    $probeOutput = Invoke-BundledProcess -Executable $Ffprobe -Arguments @('-v', 'error', '-show_streams', '-of', 'json', $sourcePath) -FailureMessage 'Bundled FFprobe could not inspect the MKV subtitle fixture.' -TimeoutSeconds 30 -CaptureOutput
    Write-StageMarker -Stage 'fixture-ffprobe-validation' -Status 'complete'
    $probe = $probeOutput | ConvertFrom-Json
    if (-not ($probe.streams | Where-Object { $_.codec_type -eq "subtitle" })) {
        throw "Bundled FFprobe did not find the embedded text subtitle fixture."
    }

    New-Item -ItemType Directory -Force -Path $hlsRoot | Out-Null
    Invoke-BundledFfmpeg -Ffmpeg $Ffmpeg -Arguments @('-hide_banner', '-y', '-v', 'error', '-i', $sourcePath, '-t', '1', '-map', '0:v:0', '-map', '0:1', '-map', '0:3', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-c:s', 'webvtt', '-f', 'hls', '-hls_time', '1', '-hls_list_size', '0', '-hls_flags', 'temp_file', '-hls_segment_type', 'fmp4', '-hls_fmp4_init_filename', 'init.mp4', '-hls_segment_filename', (Join-Path $hlsRoot 'segment_%v_%05d.m4s'), '-master_pl_name', 'master.m3u8', '-var_stream_map', 'v:0,a:0,s:0,sgroup:subs', (Join-Path $hlsRoot 'media_%v.m3u8')) -FailureMessage 'Bundled GPL FFmpeg could not generate the selected-track muxed x264 fMP4 HLS subtitle fixture.' -WorkingDirectory $hlsRoot

    $masterPath = Join-Path $hlsRoot "master.m3u8"
    $master = Get-Content -LiteralPath $masterPath -Raw
    if ($master -match '(?m)^#EXT-X-MEDIA:TYPE=AUDIO,') { throw "Selected-track HLS master must not declare alternate audio renditions." }
    $subtitleMatch = [regex]::Match($master, '(?m)^#EXT-X-MEDIA:(?=.*TYPE=SUBTITLES).*URI="([^"]+)"')
    if (-not $subtitleMatch.Success) { throw "HLS master playlist has no EXT-X-MEDIA subtitle rendition." }
    $videoVariant = [regex]::Match($master, '(?m)^#EXT-X-STREAM-INF:.*SUBTITLES="subs".*$')
    if (-not $videoVariant.Success) { throw "Muxed HLS video variant is not attached to the subtitle group." }
    $masterLines = $master -split "`r?`n"
    $videoVariantIndex = [array]::IndexOf($masterLines, $videoVariant.Value)
    $videoPlaylistUri = $masterLines[$videoVariantIndex + 1].Trim()
    if ($videoPlaylistUri -notmatch '^[A-Za-z0-9][A-Za-z0-9._-]*\.m3u8$') { throw "Muxed HLS master has no safe video playlist reference." }
    $videoPlaylist = Get-Content -LiteralPath (Join-Path $hlsRoot $videoPlaylistUri) -Raw
    try {
        $initUri = Get-HlsPlaylistArtifactUri -Playlist $videoPlaylist -Tag 'EXT-X-MAP'
        $videoSegmentUri = Get-HlsPlaylistArtifactUri -Playlist $videoPlaylist -Extension 'm4s'
        Test-BundledMuxedFmp4Artifacts -Ffprobe $Ffprobe -InitPath (Join-Path $hlsRoot $initUri) -MediaPath (Join-Path $hlsRoot $videoSegmentUri)
    }
    catch {
        Write-HlsFixtureFailureDiagnostic -Playlist $videoPlaylist -HlsRoot $hlsRoot
        throw
    }
    $subtitlePlaylist = Join-Path $hlsRoot $subtitleMatch.Groups[1].Value
    if (-not (Test-Path -LiteralPath $subtitlePlaylist -PathType Leaf)) { throw "HLS subtitle rendition is not retrievable from the generated artifact." }
    $vttUri = Get-Content -LiteralPath $subtitlePlaylist | Where-Object { $_ -match '^\s*[^#\s]+\.vtt\s*$' } | Select-Object -First 1
    if (-not $vttUri) { throw "HLS subtitle rendition has no WebVTT artifact." }
    $vttPath = Join-Path $hlsRoot $vttUri.Trim()
    if (-not (Test-Path -LiteralPath $vttPath -PathType Leaf)) { throw "HLS WebVTT artifact is not retrievable from the generated artifact." }
    if (-not (Get-Content -LiteralPath $vttPath -Raw).StartsWith("WEBVTT")) { throw "HLS WebVTT artifact is invalid." }
}

$isWindowsPlatform = ($PSVersionTable.PSEdition -eq "Desktop") -or ((Get-Variable -Name IsWindows -ValueOnly -ErrorAction SilentlyContinue) -eq $true)
if (-not $isWindowsPlatform) {
    throw "Windows portable packaging must be built on Windows so the packaged runtime is a Windows node.exe."
}

$repoRoot = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
$packageJsonPath = Join-Path $repoRoot "package.json"
$package = Get-Content -LiteralPath $packageJsonPath -Raw | ConvertFrom-Json
$releaseLayout = Get-PortableReleaseLayout -RepoRoot $repoRoot -Version $package.version -BuildChannel $BuildChannel -OutputDirectory $OutputDirectory -RcNumber $RcNumber
$releaseName = $releaseLayout.ReleaseName
$outputRoot = $releaseLayout.OutputRoot
$archivePath = $releaseLayout.ArchivePath
$tempRoot = [System.IO.Path]::GetFullPath($env:TEMP)
$stageRoot = Join-Path $tempRoot "the-player-$($package.version)-$PID"
$packageRoot = Join-Path $stageRoot $releaseName
$appRoot = Join-Path $packageRoot "app"
$runtimeRoot = Join-Path $packageRoot "runtime"

Test-Msys2DescParser
Test-Msys2ProviderResolver
Test-TesseractSpaLanguageListSmoke

$nodeCommand = Get-Command node -CommandType Application -ErrorAction Stop
$nodeVersionText = (Invoke-BundledProcess -Executable $nodeCommand.Source -Arguments @('-p', 'process.versions.node') -FailureMessage 'Node version check failed.' -TimeoutSeconds 30 -CaptureOutput).Trim()
$nodeVersion = [version]$nodeVersionText
if ($nodeVersion.Major -lt 18) {
    throw "Node >=18 is required to build the portable package. Found $nodeVersionText at $($nodeCommand.Source)."
}

if ((Split-Path -Leaf $nodeCommand.Source).ToLowerInvariant() -ne "node.exe") {
    throw "The resolved Node runtime is not node.exe: $($nodeCommand.Source)"
}

if (Test-Path -LiteralPath $archivePath) {
    throw "Refusing to overwrite existing portable ZIP: $archivePath"
}

New-Item -ItemType Directory -Force -Path $outputRoot | Out-Null

$stageCreated = $false
try {
    if (Test-Path -LiteralPath $stageRoot) {
        throw "Temporary staging directory already exists: $stageRoot"
    }
    New-Item -ItemType Directory -Path $stageRoot | Out-Null
    $stageCreated = $true
    New-Item -ItemType Directory -Force -Path $appRoot, $runtimeRoot | Out-Null

    Copy-Item -LiteralPath $packageJsonPath -Destination $appRoot
    Copy-Item -LiteralPath (Join-Path $repoRoot "server.js") -Destination $appRoot
    Copy-Item -LiteralPath (Join-Path $repoRoot "README.md") -Destination $appRoot
    Copy-Item -LiteralPath (Join-Path $repoRoot "public") -Destination $appRoot -Recurse
    Copy-Item -LiteralPath $nodeCommand.Source -Destination (Join-Path $runtimeRoot "node.exe")

    $ffmpegArchive = Join-Path $stageRoot "ffmpeg-master-latest-win64-gpl.zip"
    $ffmpegExtractRoot = Join-Path $stageRoot "ffmpeg-extract"
    $curlCommand = Get-Command curl.exe -CommandType Application -ErrorAction SilentlyContinue
    if (-not $curlCommand) {
        throw 'Windows curl.exe is required to download the pinned FFmpeg asset, but was not found.'
    }
    $downloadStateRoot = Join-Path $tempRoot 'the-player-ffmpeg-download-v1'
    Write-StageMarker -Stage 'download' -Status 'start'
    Invoke-ResumableFfmpegDownload -Curl $curlCommand.Source -Url $ffmpegAssetUrl -Sha256 $ffmpegAssetSha256 -StageArchive $ffmpegArchive -TimeoutSeconds $FfmpegDownloadTimeoutSeconds -StateRoot $downloadStateRoot
    Write-StageMarker -Stage 'download' -Status 'complete'
    Write-StageMarker -Stage 'extract' -Status 'start'
    $extractCommand = "Expand-Archive -LiteralPath $(ConvertTo-PowerShellSingleQuotedLiteral $ffmpegArchive) -DestinationPath $(ConvertTo-PowerShellSingleQuotedLiteral $ffmpegExtractRoot) -ErrorAction Stop"
    Invoke-BundledProcess -Executable 'powershell.exe' -Arguments @('-NoLogo', '-NoProfile', '-NonInteractive', '-Command', $extractCommand) -FailureMessage 'Verified FFmpeg archive extraction failed.' -TimeoutSeconds 120
    Write-StageMarker -Stage 'extract' -Status 'complete'
    $ffmpegExe = Get-ChildItem -LiteralPath $ffmpegExtractRoot -Recurse -File -Filter "ffmpeg.exe" | Select-Object -First 1
    $ffprobeExe = Get-ChildItem -LiteralPath $ffmpegExtractRoot -Recurse -File -Filter "ffprobe.exe" | Select-Object -First 1
    if (-not $ffmpegExe -or -not $ffprobeExe) { throw "Verified BtbN GPL archive did not contain ffmpeg.exe and ffprobe.exe." }
    $thirdPartyRoot = Join-Path $packageRoot "third_party"
    $ffmpegNoticeRoot = Join-Path $thirdPartyRoot "ffmpeg"
    New-Item -ItemType Directory -Force -Path $ffmpegNoticeRoot | Out-Null
    Copy-Item -LiteralPath (Join-Path $repoRoot "third_party\FFmpeg-GPL-NOTICE.md") -Destination $thirdPartyRoot
    $archiveNotices = Get-ChildItem -LiteralPath $ffmpegExtractRoot -Recurse -File | Where-Object { $_.Name -match '^(LICENSE|COPYING|NOTICE)(\..+)?$' }
    if (-not $archiveNotices) { throw "Verified BtbN GPL archive did not contain a license or notice file." }
    foreach ($notice in $archiveNotices) {
        Copy-Item -LiteralPath $notice.FullName -Destination (Join-Path $ffmpegNoticeRoot ("btbn-" + $notice.Name))
    }

    $fixtureRoot = Join-Path $stageRoot "hls-subtitle-fixture"
    Test-BundledHlsSubtitleFixture -Ffmpeg $ffmpegExe.FullName -Ffprobe $ffprobeExe.FullName -FixtureRoot $fixtureRoot
    Copy-Item -LiteralPath $ffmpegExe.FullName -Destination (Join-Path $runtimeRoot "ffmpeg.exe")
    Copy-Item -LiteralPath $ffprobeExe.FullName -Destination (Join-Path $runtimeRoot "ffprobe.exe")

    $seconvArchive = Join-Path $stageRoot 'SeConv-Windows-x64.zip'
    $latinNocrPath = Join-Path $stageRoot 'Latin.nocr'
    $seconvExtractRoot = Join-Path $stageRoot 'seconv-extract'
    Write-StageMarker -Stage 'ocr-download' -Status 'start'
    Invoke-VerifiedAssetDownload -Curl $curlCommand.Source -Url $seconvAssetUrl -Sha256 $seconvAssetSha256 -Destination $seconvArchive -TimeoutSeconds $FfmpegDownloadTimeoutSeconds
    Invoke-VerifiedAssetDownload -Curl $curlCommand.Source -Url $latinNocrUrl -Sha256 $latinNocrSha256 -Destination $latinNocrPath -TimeoutSeconds $FfmpegDownloadTimeoutSeconds
    Write-StageMarker -Stage 'ocr-download' -Status 'complete'
    Expand-Archive -LiteralPath $seconvArchive -DestinationPath $seconvExtractRoot -Force
    $seconvExe = Get-ChildItem -LiteralPath $seconvExtractRoot -Recurse -File -Filter 'seconv.exe' | Select-Object -First 1
    $seconvLicense = Get-ChildItem -LiteralPath $seconvExtractRoot -Recurse -File -Filter 'LICENSE' | Select-Object -First 1
    if (-not $seconvExe -or -not $seconvLicense) { throw 'Verified SeConv archive is missing seconv.exe or LICENSE.' }
    foreach ($name in @('seconv.exe', 'libHarfBuzzSharp.dll', 'libSkiaSharp.dll')) {
        $asset = Get-ChildItem -LiteralPath $seconvExe.DirectoryName -File -Filter $name | Select-Object -First 1
        if (-not $asset) { throw "Verified SeConv archive is missing $name." }
        Copy-Item -LiteralPath $asset.FullName -Destination (Join-Path $runtimeRoot $name)
    }
    Copy-Item -LiteralPath $latinNocrPath -Destination (Join-Path $runtimeRoot 'Latin.nocr')

    $tessdataRoot = Join-Path $runtimeRoot 'tessdata'
    $msys2Database = Join-Path $stageRoot 'ucrt64.db'
    $msys2DatabaseRoot = Join-Path $stageRoot 'ucrt64-db'
    $msys2PackageRoot = Join-Path $stageRoot 'ucrt64-packages'
    $msys2ExtractRoot = Join-Path $stageRoot 'ucrt64-extract'
    $tesseractNoticeRoot = Join-Path $thirdPartyRoot 'tesseract'
    New-Item -ItemType Directory -Force -Path $tessdataRoot, $msys2DatabaseRoot, $msys2PackageRoot, $msys2ExtractRoot, $tesseractNoticeRoot | Out-Null
    $tarCommand = Get-Command tar.exe -CommandType Application -ErrorAction SilentlyContinue
    if (-not $tarCommand) { throw 'Windows tar.exe with Zstandard support is required to extract the pinned Tesseract package.' }
    Write-StageMarker -Stage 'tesseract-download' -Status 'start'
    Invoke-VerifiedAssetDownload -Curl $curlCommand.Source -Url $msys2Ucrt64DatabaseUrl -Sha256 $msys2Ucrt64DatabaseSha256 -Destination $msys2Database -TimeoutSeconds $FfmpegDownloadTimeoutSeconds
    Invoke-BundledProcess -Executable $tarCommand.Source -Arguments @('-xf', $msys2Database, '-C', $msys2DatabaseRoot) -FailureMessage 'Verified MSYS2 UCRT64 DB extraction failed.' -TimeoutSeconds 120
    $msys2Packages = @(Resolve-Msys2PackageClosure -DatabaseRoot $msys2DatabaseRoot -RootPackage $tesseractMsys2PackageName)
    $msys2PackageClosureSha256 = Get-Msys2PackageClosureDigest -Packages $msys2Packages
    if ($msys2PackageClosureSha256 -ne $msys2Ucrt64PackageClosureSha256) { throw "Verified MSYS2 UCRT64 Tesseract closure digest mismatch. Expected $msys2Ucrt64PackageClosureSha256 but got $msys2PackageClosureSha256." }
    Write-Host "tesseract-msys2-closure-sha256=$msys2PackageClosureSha256"
    $tesseractPackage = @($msys2Packages | Where-Object { $_.Name -eq $tesseractMsys2PackageName })
    if ($tesseractPackage.Count -ne 1 -or $tesseractPackage[0].Filename -ne 'mingw-w64-ucrt-x86_64-tesseract-ocr-5.5.6-1-any.pkg.tar.zst' -or $tesseractPackage[0].Sha256 -ne $tesseractAssetSha256) { throw 'Verified MSYS2 DB does not match the approved pinned Tesseract package.' }
    foreach ($packageRecord in $msys2Packages) {
        $archive = Join-Path $msys2PackageRoot $packageRecord.Filename
        Invoke-VerifiedAssetDownload -Curl $curlCommand.Source -Url "$msys2Ucrt64PackageUrl/$($packageRecord.Filename)" -Sha256 $packageRecord.Sha256 -Destination $archive -TimeoutSeconds $FfmpegDownloadTimeoutSeconds
    }
    Invoke-VerifiedAssetDownload -Curl $curlCommand.Source -Url $tessdataSpaUrl -Sha256 $tessdataSpaSha256 -Destination (Join-Path $tessdataRoot 'spa.traineddata') -TimeoutSeconds $FfmpegDownloadTimeoutSeconds
    Write-StageMarker -Stage 'tesseract-download' -Status 'complete'

    $sourceDlls = @{}
    $sourceDllHashes = @{}
    foreach ($packageRecord in $msys2Packages) {
        $packageExtractRoot = Join-Path $msys2ExtractRoot $packageRecord.Name
        New-Item -ItemType Directory -Force -Path $packageExtractRoot | Out-Null
        Invoke-BundledProcess -Executable $tarCommand.Source -Arguments @('-xf', (Join-Path $msys2PackageRoot $packageRecord.Filename), '-C', $packageExtractRoot) -FailureMessage "Verified MSYS2 package extraction failed: $($packageRecord.Filename)." -TimeoutSeconds 120
        $binRoot = Join-Path $packageExtractRoot 'ucrt64\bin'
        if (Test-Path -LiteralPath $binRoot -PathType Container) {
            foreach ($dll in (Get-ChildItem -LiteralPath $binRoot -File -Filter '*.dll')) {
                $dllName = $dll.Name.ToLowerInvariant()
                $dllHash = (Get-FileHash -LiteralPath $dll.FullName -Algorithm SHA256).Hash.ToLowerInvariant()
                if ($sourceDlls.ContainsKey($dllName)) {
                    if ($sourceDllHashes[$dllName] -ne $dllHash) { throw "Verified MSYS2 packages provide conflicting runtime DLL $dllName." }
                    continue
                }
                $sourceDlls[$dllName] = $dll.FullName
                $sourceDllHashes[$dllName] = $dllHash
            }
        }
        $licenseRoot = Join-Path $packageExtractRoot 'ucrt64\share\licenses'
        if (Test-Path -LiteralPath $licenseRoot -PathType Container) {
            Copy-Item -LiteralPath $licenseRoot -Destination (Join-Path $tesseractNoticeRoot ("licenses-" + $packageRecord.Name)) -Recurse
        }
    }
    $tesseractExtractRoot = Join-Path $msys2ExtractRoot $tesseractMsys2PackageName
    $tesseractExe = Join-Path $tesseractExtractRoot 'ucrt64\bin\tesseract.exe'
    if (-not (Test-Path -LiteralPath $tesseractExe -PathType Leaf)) { throw 'Pinned MSYS2 Tesseract package did not contain ucrt64/bin/tesseract.exe.' }
    Copy-Item -LiteralPath $tesseractExe -Destination (Join-Path $runtimeRoot 'tesseract.exe')
    Copy-TesseractRuntimeClosure -RuntimeRoot $runtimeRoot -SourceDlls $sourceDlls
    Copy-Item -LiteralPath (Join-Path $repoRoot 'third_party\Tesseract-OCR-NOTICE.md') -Destination $thirdPartyRoot
    $tesseractPackageManifest = [ordered]@{ schemaVersion = 1; database = [ordered]@{ url = $msys2Ucrt64DatabaseUrl; sha256 = $msys2Ucrt64DatabaseSha256 }; closure = [ordered]@{ packageCount = $msys2Packages.Count; sha256 = $msys2PackageClosureSha256; canonicalFormat = 'NAME<TAB>FILENAME<TAB>SHA256<LF>, sorted ordinal by NAME' }; packages = @($msys2Packages | ForEach-Object { [ordered]@{ name = $_.Name; filename = $_.Filename; sha256 = $_.Sha256; depends = $_.Depends } }) }
    [System.IO.File]::WriteAllText((Join-Path $tesseractNoticeRoot 'tesseract-msys2-package-manifest.json'), (($tesseractPackageManifest | ConvertTo-Json -Depth 8) + "`n"), [System.Text.Encoding]::UTF8)
    $tessdataPrefix = Invoke-TesseractRuntimeSmoke -RuntimeRoot $runtimeRoot
    $tesseractManifest = Test-TesseractRuntimeClosure -RuntimeRoot $runtimeRoot -TessdataPrefix $tessdataPrefix
    [System.IO.File]::WriteAllText((Join-Path $tesseractNoticeRoot 'tesseract-runtime-manifest.json'), (($tesseractManifest | ConvertTo-Json -Depth 8) + "`n"), [System.Text.Encoding]::UTF8)
    $seconvNoticeRoot = Join-Path $thirdPartyRoot 'seconv'
    New-Item -ItemType Directory -Force -Path $seconvNoticeRoot | Out-Null
    Copy-Item -LiteralPath $seconvLicense.FullName -Destination (Join-Path $seconvNoticeRoot 'LICENSE')
    Copy-Item -LiteralPath (Join-Path $repoRoot 'third_party\SeConv-NOTICE.md') -Destination $thirdPartyRoot
    Copy-Item -LiteralPath (Join-Path $repoRoot 'third_party\SeConv-SOURCE.md') -Destination $thirdPartyRoot

    $launcherTemplates = @{
        "start.cmd" = "start.cmd.template"
        "LAN.cmd" = "LAN.cmd.template"
    }
    foreach ($launcher in $launcherTemplates.GetEnumerator()) {
        $template = Join-Path $PSScriptRoot $launcher.Value
        $destination = Join-Path $packageRoot $launcher.Key
        $content = [System.Text.RegularExpressions.Regex]::Replace((Get-Content -LiteralPath $template -Raw), "\r?\n", "`r`n")
        [System.IO.File]::WriteAllText($destination, $content, [System.Text.Encoding]::ASCII)
    }

    $forbiddenPathNames = @("node_modules", ".git", ".atl", "test", "tests", "backup", "backups", ".config", "log", "logs", "profile", "profiles", "token", "tokens", "credential", "credentials")
    $forbiddenStagedPaths = Get-ChildItem -LiteralPath $packageRoot -Recurse -Force | Where-Object {
        $relativePath = $_.FullName.Substring($packageRoot.Length).TrimStart([char[]]@('\', '/'))
        ($relativePath -split '[\\/]') | Where-Object { $forbiddenPathNames -icontains $_ }
    }
    if ($forbiddenStagedPaths) {
        $paths = $forbiddenStagedPaths | ForEach-Object { $_.FullName.Substring($packageRoot.Length).TrimStart([char[]]@('\', '/')) }
        throw "Forbidden path(s) found in staged package: $($paths -join ', ')"
    }

    Write-StageMarker -Stage 'archive-create' -Status 'start'
    $archiveCommand = "Compress-Archive -LiteralPath $(ConvertTo-PowerShellSingleQuotedLiteral $packageRoot) -DestinationPath $(ConvertTo-PowerShellSingleQuotedLiteral $archivePath) -CompressionLevel Optimal -ErrorAction Stop"
    Invoke-BundledProcess -Executable 'powershell.exe' -Arguments @('-NoLogo', '-NoProfile', '-NonInteractive', '-Command', $archiveCommand) -FailureMessage 'Portable ZIP creation failed.' -TimeoutSeconds 120
    Write-StageMarker -Stage 'archive-create' -Status 'complete'
    $archive = [System.IO.Compression.ZipFile]::OpenRead($archivePath)
    try {
        $archiveEntries = @($archive.Entries | ForEach-Object { $_.FullName.Replace('/', '\') })
        foreach ($requiredEntry in @(
            "$releaseName\runtime\node.exe",
            "$releaseName\runtime\ffmpeg.exe",
            "$releaseName\runtime\ffprobe.exe",
            "$releaseName\runtime\seconv.exe",
            "$releaseName\runtime\Latin.nocr",
            "$releaseName\runtime\tesseract.exe",
            "$releaseName\runtime\tessdata\spa.traineddata",
            "$releaseName\third_party\Tesseract-OCR-NOTICE.md",
            "$releaseName\third_party\tesseract\tesseract-runtime-manifest.json",
            "$releaseName\third_party\tesseract\tesseract-msys2-package-manifest.json",
            "$releaseName\third_party\FFmpeg-GPL-NOTICE.md",
            "$releaseName\third_party\SeConv-NOTICE.md",
            "$releaseName\third_party\SeConv-SOURCE.md",
            "$releaseName\app\public\vendor\hls.js\hls.min.js",
            "$releaseName\app\public\vendor\hls.js\LICENSE"
        )) {
            if ($archiveEntries -notcontains $requiredEntry) { throw "Portable ZIP is missing required entry: $requiredEntry" }
        }
        if (-not ($archiveEntries | Where-Object { $_ -like "$releaseName\third_party\ffmpeg\btbn-*" })) {
            throw "Portable ZIP is missing the license/notices extracted from the verified BtbN GPL archive."
        }
    }
    finally {
        $archive.Dispose()
    }

    if ($BuildChannel -eq 'Official') {
        Remove-SupersededPortableReleaseCandidates -RepoRoot $repoRoot -Version $package.version
    }
}
finally {
    if ($stageCreated -and (Test-Path -LiteralPath $stageRoot) -and ((Split-Path -Parent $stageRoot) -eq $tempRoot)) {
        Remove-Item -LiteralPath $stageRoot -Recurse -Force
    }
}

Write-Host "Portable Windows package created: $archivePath"
Write-Host "Included app files under $releaseName\app, Node runtime under $releaseName\runtime, and launchers $releaseName\start.cmd (local-only) and $releaseName\LAN.cmd (LAN shared mode)."
