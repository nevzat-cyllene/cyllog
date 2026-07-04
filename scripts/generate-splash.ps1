Add-Type -AssemblyName System.Drawing

function New-Splash([int]$w, [int]$h, [string]$path) {
  $bmp = New-Object Drawing.Bitmap $w, $h
  $g = [Drawing.Graphics]::FromImage($bmp)
  $g.SmoothingMode = [Drawing.Drawing2D.SmoothingMode]::HighQuality
  $g.Clear([Drawing.Color]::FromArgb(255, 5, 8, 22))
  $logoPath = Join-Path $PSScriptRoot "..\public\logo-mark.png"
  $cy = [int]($h * 0.42)
  if (Test-Path $logoPath) {
    $logo = [Drawing.Image]::FromFile((Resolve-Path $logoPath))
    $lw = [Math]::Max(96, [int]($w * 0.12))
    $lh = [int]($logo.Height * ($lw / [double]$logo.Width))
    $x = [int](($w - $lw) / 2)
    $y = $cy - $lh - 24
    $g.DrawImage($logo, $x, $y, $lw, $lh)
    $logo.Dispose()
  }
  $sf = New-Object Drawing.StringFormat
  $sf.Alignment = [Drawing.StringAlignment]::Center
  $font = New-Object Drawing.Font "Segoe UI", 32, ([Drawing.FontStyle]::Bold)
  $brush = New-Object Drawing.SolidBrush ([Drawing.Color]::FromArgb(255, 248, 250, 252))
  $g.DrawString("Cyllog", $font, $brush, ($w / 2), $cy, $sf)
  $font2 = New-Object Drawing.Font "Segoe UI", 11, ([Drawing.FontStyle]::Bold)
  $brush2 = New-Object Drawing.SolidBrush ([Drawing.Color]::FromArgb(255, 95, 114, 150))
  $g.DrawString("RATIONAL LIFEOS", $font2, $brush2, ($w / 2), ($cy + 48), $sf)
  $font3 = New-Object Drawing.Font "Segoe UI", 13, ([Drawing.FontStyle]::Regular)
  $brush3 = New-Object Drawing.SolidBrush ([Drawing.Color]::FromArgb(255, 163, 180, 212))
  $g.DrawString("Veriyi isle, butunu gor, sekillendir.", $font3, $brush3, ($w / 2), ($cy + 88), $sf)
  $dir = Split-Path $path -Parent
  if (!(Test-Path $dir)) { New-Item -ItemType Directory -Path $dir -Force | Out-Null }
  $bmp.Save($path, [Drawing.Imaging.ImageFormat]::Png)
  $g.Dispose()
  $bmp.Dispose()
  $font.Dispose()
  $font2.Dispose()
  $font3.Dispose()
  $brush.Dispose()
  $brush2.Dispose()
  $brush3.Dispose()
}

$root = Join-Path $PSScriptRoot "..\public\splash"
$sizes = @(
  @{ w = 1170; h = 2532; n = "iphone14.png" },
  @{ w = 1284; h = 2778; n = "iphone14max.png" },
  @{ w = 1125; h = 2436; n = "iphone-x.png" },
  @{ w = 1242; h = 2688; n = "iphone-xsmax.png" },
  @{ w = 750; h = 1334; n = "iphone-8.png" },
  @{ w = 2048; h = 2732; n = "ipad.png" }
)
foreach ($s in $sizes) {
  $path = Join-Path $root $s.n
  New-Splash $s.w $s.h $path
  Write-Host "wrote $($s.n)"
}
