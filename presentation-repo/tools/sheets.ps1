Add-Type -AssemblyName System.Drawing
$dir = Join-Path $PSScriptRoot '..\shots\audit'
$out = Join-Path $PSScriptRoot '..\shots\sheets'
New-Item -ItemType Directory -Force -Path $out | Out-Null

function Make-Sheet([string]$prefix, [int[]]$ids, [string]$name) {
  $cols = 2; $cellW = 760; $cellH = 300; $pad = 8
  $rows = [Math]::Ceiling($ids.Count / $cols)
  $W = $cols * $cellW + ($cols + 1) * $pad
  $H = $rows * $cellH + ($rows + 1) * $pad
  $bmp = New-Object System.Drawing.Bitmap($W, $H)
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.Clear([System.Drawing.Color]::FromArgb(8, 24, 34))
  $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
  $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
  for ($k = 0; $k -lt $ids.Count; $k++) {
    $id = '{0:d2}' -f $ids[$k]
    $file = Join-Path $dir "$prefix-$id.png"
    if (-not (Test-Path $file)) { continue }
    $img = [System.Drawing.Image]::FromFile($file)
    $col = $k % $cols; $row = [Math]::Floor($k / $cols)
    $x = $pad + $col * ($cellW + $pad); $y = $pad + $row * ($cellH + $pad)
    # fit contain
    $scale = [Math]::Min($cellW / $img.Width, $cellH / $img.Height)
    $w = [int]($img.Width * $scale); $h = [int]($img.Height * $scale)
    $g.DrawImage($img, $x + [int](($cellW - $w) / 2), $y + [int](($cellH - $h) / 2), $w, $h)
    $img.Dispose()
  }
  $g.Dispose()
  $bmp.Save((Join-Path $out "$name.png"), [System.Drawing.Imaging.ImageFormat]::Png)
  $bmp.Dispose()
}

$sets = @(
  @{ ids = 1..12; name = '1-12' },
  @{ ids = 13..24; name = '13-24' },
  @{ ids = 25..35; name = '25-35' }
)
foreach ($s in $sets) {
  Make-Sheet 'q' $s.ids "questions-$($s.name)"
  Make-Sheet 'a' $s.ids "answers-$($s.name)"
}
Write-Output 'sheets done'
