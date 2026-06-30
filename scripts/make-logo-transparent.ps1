# logo.png → tight transparent logo-mark.png
param(
  [string]$InputPath = (Join-Path $PSScriptRoot "..\public\logo.png"),
  [string]$OutputPath = (Join-Path $PSScriptRoot "..\public\logo-mark.png"),
  [int]$Tolerance = 72
)

Add-Type -AssemblyName System.Drawing

function Color-Distance([System.Drawing.Color]$a, [System.Drawing.Color]$b) {
  $dr = [int]$a.R - [int]$b.R
  $dg = [int]$a.G - [int]$b.G
  $db = [int]$a.B - [int]$b.B
  return [math]::Sqrt($dr * $dr + $dg * $dg + $db * $db)
}

function Is-BackgroundPixel([System.Drawing.Color]$pixel, [System.Drawing.Color]$bg, [int]$tol) {
  if ((Color-Distance $pixel $bg) -le $tol) { return $true }
  $max = [math]::Max([int]$pixel.R, [math]::Max([int]$pixel.G, [int]$pixel.B))
  $min = [math]::Min([int]$pixel.R, [math]::Min([int]$pixel.G, [int]$pixel.B))
  $sat = $max - $min
  return $max -ge 215 -and $sat -le 34
}

$src = [System.Drawing.Bitmap]::FromFile($InputPath)
$w = $src.Width
$h = $src.Height

$edgePixels = New-Object System.Collections.Generic.List[System.Drawing.Color]
for ($x = 0; $x -lt $w; $x++) {
  $edgePixels.Add($src.GetPixel($x, 0))
  $edgePixels.Add($src.GetPixel($x, $h - 1))
}
for ($y = 0; $y -lt $h; $y++) {
  $edgePixels.Add($src.GetPixel(0, $y))
  $edgePixels.Add($src.GetPixel($w - 1, $y))
}

$bg = [System.Drawing.Color]::FromArgb(
  255,
  [int](($edgePixels | ForEach-Object { $_.R } | Measure-Object -Average).Average),
  [int](($edgePixels | ForEach-Object { $_.G } | Measure-Object -Average).Average),
  [int](($edgePixels | ForEach-Object { $_.B } | Measure-Object -Average).Average)
)

$alpha = New-Object 'byte[,]' $w, $h
for ($y = 0; $y -lt $h; $y++) {
  for ($x = 0; $x -lt $w; $x++) {
    $alpha[$x, $y] = 255
  }
}

$visited = New-Object 'bool[,]' $w, $h
$queue = New-Object System.Collections.Generic.Queue[object]

for ($x = 0; $x -lt $w; $x++) {
  $queue.Enqueue("$x,0")
  $queue.Enqueue("$x,$($h - 1)")
}
for ($y = 0; $y -lt $h; $y++) {
  $queue.Enqueue("0,$y")
  $queue.Enqueue("$($w - 1),$y")
}

while ($queue.Count -gt 0) {
  $coords = $queue.Dequeue() -split ','
  $x = [int]$coords[0]
  $y = [int]$coords[1]
  if ($x -lt 0 -or $y -lt 0 -or $x -ge $w -or $y -ge $h) { continue }
  if ($visited[$x, $y]) { continue }

  $pixel = $src.GetPixel($x, $y)
  if (-not (Is-BackgroundPixel $pixel $bg $Tolerance)) { continue }

  $visited[$x, $y] = $true
  $alpha[$x, $y] = 0

  $queue.Enqueue("$($x + 1),$y")
  $queue.Enqueue("$($x - 1),$y")
  $queue.Enqueue("$x,$($y + 1)")
  $queue.Enqueue("$x,$($y - 1)")
}

$minX = $w; $minY = $h; $maxX = 0; $maxY = 0
for ($y = 0; $y -lt $h; $y++) {
  for ($x = 0; $x -lt $w; $x++) {
    if ($alpha[$x, $y] -lt 20) { continue }
    if ($x -lt $minX) { $minX = $x }
    if ($y -lt $minY) { $minY = $y }
    if ($x -gt $maxX) { $maxX = $x }
    if ($y -gt $maxY) { $maxY = $y }
  }
}

$pad = 6
$minX = [math]::Max(0, $minX - $pad)
$minY = [math]::Max(0, $minY - $pad)
$maxX = [math]::Min($w - 1, $maxX + $pad)
$maxY = [math]::Min($h - 1, $maxY + $pad)
$cropW = $maxX - $minX + 1
$cropH = $maxY - $minY + 1

$dst = New-Object System.Drawing.Bitmap $cropW, $cropH, ([System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
for ($y = 0; $y -lt $cropH; $y++) {
  for ($x = 0; $x -lt $cropW; $x++) {
    $sx = $minX + $x
    $sy = $minY + $y
    $pixel = $src.GetPixel($sx, $sy)
    $a = $alpha[$sx, $sy]
    $dst.SetPixel($x, $y, [System.Drawing.Color]::FromArgb($a, $pixel.R, $pixel.G, $pixel.B))
  }
}

$dst.Save($OutputPath, [System.Drawing.Imaging.ImageFormat]::Png)
$src.Dispose()
$dst.Dispose()

Write-Host "Wrote $OutputPath (${cropW}x${cropH})"
