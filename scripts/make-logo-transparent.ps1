# Remove solid background from logo.png → logo-mark.png (transparent PNG)
param(
  [string]$InputPath = (Join-Path $PSScriptRoot "..\public\logo.png"),
  [string]$OutputPath = (Join-Path $PSScriptRoot "..\public\logo-mark.png"),
  [int]$Tolerance = 42
)

Add-Type -AssemblyName System.Drawing

function Color-Distance([System.Drawing.Color]$a, [System.Drawing.Color]$b) {
  $dr = [int]$a.R - [int]$b.R
  $dg = [int]$a.G - [int]$b.G
  $db = [int]$a.B - [int]$b.B
  return [math]::Sqrt($dr * $dr + $dg * $dg + $db * $db)
}

function Is-Background([System.Drawing.Color]$pixel, [System.Drawing.Color]$bg, [int]$tol) {
  return (Color-Distance $pixel $bg) -le $tol
}

$src = [System.Drawing.Bitmap]::FromFile($InputPath)
$w = $src.Width
$h = $src.Height

$bgSamples = @(
  $src.GetPixel(0, 0),
  $src.GetPixel($w - 1, 0),
  $src.GetPixel(0, $h - 1),
  $src.GetPixel($w - 1, $h - 1)
)
$bg = [System.Drawing.Color]::FromArgb(
  255,
  [int](($bgSamples | ForEach-Object { $_.R } | Measure-Object -Average).Average),
  [int](($bgSamples | ForEach-Object { $_.G } | Measure-Object -Average).Average),
  [int](($bgSamples | ForEach-Object { $_.B } | Measure-Object -Average).Average)
)

$dst = New-Object System.Drawing.Bitmap $w, $h, ([System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
$visited = New-Object 'bool[,]' $w, $h
$queue = New-Object System.Collections.Generic.Queue[object]

for ($x = 0; $x -lt $w; $x++) {
  $queue.Enqueue(@($x, 0))
  $queue.Enqueue(@($x, $h - 1))
}
for ($y = 0; $y -lt $h; $y++) {
  $queue.Enqueue(@(0, $y))
  $queue.Enqueue(@($w - 1, $y))
}

while ($queue.Count -gt 0) {
  $item = $queue.Dequeue()
  $x = $item[0]
  $y = $item[1]
  if ($x -lt 0 -or $y -lt 0 -or $x -ge $w -or $y -ge $h) { continue }
  if ($visited[$x, $y]) { continue }

  $pixel = $src.GetPixel($x, $y)
  if (-not (Is-Background $pixel $bg $Tolerance)) { continue }

  $visited[$x, $y] = $true
  $dst.SetPixel($x, $y, [System.Drawing.Color]::FromArgb(0, 0, 0, 0))

  $queue.Enqueue(@($x + 1, $y))
  $queue.Enqueue(@($x - 1, $y))
  $queue.Enqueue(@($x, $y + 1))
  $queue.Enqueue(@($x, $y - 1))
}

for ($y = 0; $y -lt $h; $y++) {
  for ($x = 0; $x -lt $w; $x++) {
    if ($visited[$x, $y]) { continue }
    $dst.SetPixel($x, $y, $src.GetPixel($x, $y))
  }
}

$dst.Save($OutputPath, [System.Drawing.Imaging.ImageFormat]::Png)
$src.Dispose()
$dst.Dispose()

Write-Host "Wrote transparent logo: $OutputPath"
