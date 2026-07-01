# Cyllog PWA icon generator — square PNGs from public/logo-mark.png
param(
  [string]$OutDir = (Join-Path $PSScriptRoot "..\public"),
  [string]$LogoPath = (Join-Path $PSScriptRoot "..\public\logo-mark.png"),
  [double]$LogoScale = 0.6
)

Add-Type -AssemblyName System.Drawing

function New-LogoIcon {
  param([int]$Size)

  if (-not (Test-Path $LogoPath)) {
    throw "Logo not found: $LogoPath"
  }

  $bmp = New-Object System.Drawing.Bitmap $Size, $Size
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
  $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
  $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
  $g.Clear([System.Drawing.Color]::FromArgb(255, 238, 244, 251))

  $logo = [System.Drawing.Image]::FromFile($LogoPath)
  try {
    $pad = [math]::Round($Size * 0.12)
    $inner = $Size - (2 * $pad)
    $fitScale = [math]::Min($inner / $logo.Width, $inner / $logo.Height)
    $scale = $fitScale * $LogoScale
    $w = [math]::Round($logo.Width * $scale)
    $h = [math]::Round($logo.Height * $scale)
    $x = [math]::Round(($Size - $w) / 2)
    $y = [math]::Round(($Size - $h) / 2)
    $g.DrawImage($logo, $x, $y, $w, $h)
  } finally {
    $logo.Dispose()
  }

  $g.Dispose()
  return $bmp
}

function Save-Png {
  param([System.Drawing.Bitmap]$Image, [string]$Path)
  $dir = Split-Path $Path -Parent
  if (-not (Test-Path $dir)) { New-Item -ItemType Directory -Path $dir -Force | Out-Null }
  $Image.Save($Path, [System.Drawing.Imaging.ImageFormat]::Png)
  $Image.Dispose()
  Write-Host "  -> $Path"
}

$pwaDir = Join-Path $OutDir "pwa"
Write-Host "Generating Cyllog PWA icons from $LogoPath ..."

@(32, 180, 192, 512) | ForEach-Object {
  $size = $_
  $icon = New-LogoIcon -Size $size
  switch ($size) {
    32 { Save-Png $icon (Join-Path $OutDir "icon-32.png") }
    180 { Save-Png $icon (Join-Path $OutDir "apple-touch-icon.png") }
    192 { Save-Png $icon (Join-Path $pwaDir "icon-192.png") }
    512 { Save-Png $icon (Join-Path $pwaDir "icon-512.png") }
  }
}

Write-Host "Done."
