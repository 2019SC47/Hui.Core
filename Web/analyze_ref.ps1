Add-Type -AssemblyName System.Drawing

$path = "C:\Users\29125\.gemini\antigravity\brain\dcea0de0-3a71-47b3-ad9f-647038adf03c\.user_uploaded\media_1790441393799.png"
$bmp = [System.Drawing.Bitmap]::FromFile($path)
$w = $bmp.Width
$h = $bmp.Height

# 寻找白色弹窗卡片的上边界和下边界（在中央列 X = 512）
$topY = -1
$bottomY = -1
for ($y = 0; $y -lt $h; $y++) {
    $c = $bmp.GetPixel(512, $y)
    if ($c.R -gt 250 -and $c.G -gt 250 -and $c.B -gt 250) {
        if ($topY -eq -1) { $topY = $y }
        $bottomY = $y
    }
}

# 寻找白色弹窗卡片的左边界和右边界（在 Y = 150）
$leftX = -1
$rightX = -1
for ($x = 0; $x -lt $w; $x++) {
    $c = $bmp.GetPixel($x, 150)
    if ($c.R -gt 250 -and $c.G -gt 250 -and $c.B -gt 250) {
        if ($leftX -eq -1) { $leftX = $x }
        $rightX = $x
    }
}

Write-Host "Card bounds: Left=$leftX, Top=$topY, Right=$rightX, Bottom=$bottomY, Width=$($rightX - $leftX), Height=$($bottomY - $topY)"

# 寻找 22娘（左下角）在图像中的边界（在卡片左下角区域 X from 0 to 300, Y from 300 to $h）
$min22X = 9999; $max22X = -1; $min22Y = 9999; $max22Y = -1
for ($y = 300; $y -lt $h; $y++) {
    for ($x = 0; $x -lt 300; $x++) {
        $c = $bmp.GetPixel($x, $y)
        # 蓝色头发或红眼或皮肤
        if (($c.B -gt 150 -and $c.R -lt 120) -or ($c.R -gt 200 -and $c.G -lt 100)) {
            if ($x -lt $min22X) { $min22X = $x }
            if ($x -gt $max22X) { $max22X = $x }
            if ($y -lt $min22Y) { $min22Y = $y }
            if ($y -gt $max22Y) { $max22Y = $y }
        }
    }
}
Write-Host "22 Mascot Bounds in Image: X=[$min22X, $max22X], Y=[$min22Y, $max22Y]"

# 寻找 33娘（右下角）在图像中的边界（X from 700 to $w, Y from 300 to $h）
$min33X = 9999; $max33X = -1; $min33Y = 9999; $max33Y = -1
for ($y = 300; $y -lt $h; $y++) {
    for ($x = 700; $x -lt $w; $x++) {
        $c = $bmp.GetPixel($x, $y)
        # 浅蓝灰头发或红眼
        if (($c.B -gt 180 -and $c.R -gt 160 -and $c.R -lt 230) -or ($c.R -gt 200 -and $c.G -lt 100)) {
            if ($x -lt $min33X) { $min33X = $x }
            if ($x -gt $max33X) { $max33X = $x }
            if ($y -lt $min33Y) { $min33Y = $y }
            if ($y -gt $max33Y) { $max33Y = $y }
        }
    }
}
Write-Host "33 Mascot Bounds in Image: X=[$min33X, $max33X], Y=[$min33Y, $max33Y]"

$bmp.Dispose()
