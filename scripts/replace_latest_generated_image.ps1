param(
  [Parameter(Mandatory = $true)]
  [string]$TargetPath
)

$ErrorActionPreference = 'Stop'

$generatedRoot = 'C:\Users\ciara\.codex\generated_images'
$source = Get-ChildItem $generatedRoot -Recurse -File |
  Sort-Object LastWriteTimeUtc -Descending |
  Select-Object -First 1

if (-not $source) {
  throw 'No generated image file found.'
}

$targetFullPath = [System.IO.Path]::GetFullPath($TargetPath)
$targetDir = Split-Path -Parent $targetFullPath
$targetExtension = [System.IO.Path]::GetExtension($targetFullPath).ToLowerInvariant()

New-Item -ItemType Directory -Force -Path $targetDir | Out-Null

if ($targetExtension -eq '.png') {
  Copy-Item -LiteralPath $source.FullName -Destination $targetFullPath -Force
} elseif ($targetExtension -in @('.jpg', '.jpeg')) {
  Add-Type -AssemblyName System.Drawing

  $image = [System.Drawing.Image]::FromFile($source.FullName)
  try {
    $jpegCodec = [System.Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() |
      Where-Object { $_.MimeType -eq 'image/jpeg' } |
      Select-Object -First 1

    $qualityEncoder = [System.Drawing.Imaging.Encoder]::Quality
    $encoderParameters = New-Object System.Drawing.Imaging.EncoderParameters(1)
    $encoderParameters.Param[0] = New-Object System.Drawing.Imaging.EncoderParameter($qualityEncoder, 95L)

    $image.Save($targetFullPath, $jpegCodec, $encoderParameters)
  } finally {
    $image.Dispose()
  }
} else {
  Copy-Item -LiteralPath $source.FullName -Destination $targetFullPath -Force
}

Write-Output "Replaced $targetFullPath using $($source.FullName)"
