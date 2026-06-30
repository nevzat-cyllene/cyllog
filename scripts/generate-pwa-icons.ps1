# Cyllog PWA icon generator — square PNGs with brand gradient + "C" mark (maskable 16% padding)
param(
  [string]$OutDir = (Join-Path $PSScriptRoot "..\public")
)

Add-Type -AssemblyName System.Drawing

function New-CyllogIcon {
  param([int]$Size)

  $bmp = New-Object System.Drawing.Bitmap $Size, $Size
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
  $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
  $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality

  $pad = [math]::Round($Size * 0.16)
  $inner = $Size - (2 * $pad)
  $radius = [math]::Round($inner * 0.22)

  $bgRect = New-Object System.Drawing.Rectangle $pad, $pad, $inner, $inner
  $path = New-Object System.Drawing.Drawing2D.GraphicsPath
  $path.AddArc($bgRect.X, $bgRect.Y, $radius * 2, $radius * 2, 180, 90)
  $path.AddArc($bgRect.Right - $radius * 2, $bgRect.Y, $radius * 2, $radius * 2, 270, 90)
  $path.AddArc($bgRect.Right - $radius * 2, $bgRect.Bottom - $radius * 2, $radius * 2, $radius * 2, 0, 90)
  $path.AddArc($bgRect.X, $bgRect.Bottom - $radius * 2, $radius * 2, $radius * 2, 90, 90)
  $path.CloseFigure()

  $brush = New-Object System.Drawing.Drawing2D.LinearGradientBrush (
    $bgRect,
    [System.Drawing.Color]::FromArgb(255, 11, 18, 36),
    [System.Drawing.Color]::FromArgb(255, 29, 78, 216),
    45
  )
  $g.FillPath($brush, $path)

  $glowBrush = New-Object System.Drawing.Drawing2D.PathGradientBrush $path
  $glowBrush.CenterColor = [System.Drawing.Color]::FromArgb(60, 147, 197, 253)
  $glowBrush.SurroundColors = @([System.Drawing.Color]::FromArgb(0, 37, 99, 235))
  $g.FillPath($glowBrush, $path)

  $penWidth = [math]::Max(2, [math]::Round($inner * 0.086))
  $cx = $Size / 2
  $cy = $Size / 2
  $arcR = $inner * 0.28
  $rect = New-Object System.Drawing.RectangleF ($cx - $arcR), ($cy - $arcR), ($arcR * 2), ($arcR * 2)

  $markPen = New-Object System.Drawing.Pen ([System.Drawing.Color]::FromArgb(255, 191, 219, 254)), $penWidth
  $markPen.StartCap = [System.Drawing.Drawing2D.LineCap]::Round
  $markPen.EndCap = [System.Drawing.Drawing2D.LineCap]::Round
  $g.DrawArc($markPen, $rect, 55, 250)

  $dotR = [math]::Max(1, [math]::Round($inner * 0.02))
  $dotX = $cx + $arcR * 0.72 - $dotR
  $dotY = $cy - $arcR * 0.72 - $dotR
  $g.FillEllipse(
    (New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(255, 191, 219, 254))),
    $dotX, $dotY, ($dotR * 2), ($dotR * 2)
  )

  $g.Dispose()
  $brush.Dispose()
  $glowBrush.Dispose()
  $markPen.Dispose()
  $path.Dispose()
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
Write-Host "Generating Cyllog PWA icons in $OutDir ..."

@(32, 180, 192, 512) | ForEach-Object {
  $size = $_
  $icon = New-CyllogIcon -Size $size
  switch ($size) {
    32 { Save-Png $icon (Join-Path $OutDir "icon-32.png") }
    180 { Save-Png $icon (Join-Path $OutDir "apple-touch-icon.png") }
    192 { Save-Png $icon (Join-Path $pwaDir "icon-192.png") }
    512 { Save-Png $icon (Join-Path $pwaDir "icon-512.png") }
  }
}

Write-Host "Done."
