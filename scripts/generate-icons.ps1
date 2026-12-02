# Gera os ícones do PWA a partir da logo oficial (src/app/images/logo.png).
# A logo é desenhada centralizada sobre o fundo grafite usado pelo app.
param(
  [string]$Root = (Split-Path -Parent $PSScriptRoot)
)

Add-Type -AssemblyName System.Drawing

$logoPath = Join-Path $Root 'src/app/images/logo.png'
$publicDir = Join-Path $Root 'public'

if (-not (Test-Path $logoPath)) {
  throw "Logo não encontrada em $logoPath"
}

# Fundo do ícone (mesmo grafite do tema escuro).
$background = [System.Drawing.ColorTranslator]::FromHtml('#141416')

function New-Icon {
  param([int]$Size, [string]$FileName)

  $source = [System.Drawing.Image]::FromFile($logoPath)
  try {
    $bitmap = New-Object System.Drawing.Bitmap($Size, $Size)
    try {
      $graphics = [System.Drawing.Graphics]::FromImage($bitmap)
      try {
        $graphics.Clear($background)
        $graphics.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
        $graphics.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
        $graphics.CompositingQuality = [System.Drawing.Drawing2D.CompositingQuality]::HighQuality

        # A logo é larga (wordmark). Ocupa 72% da largura para sobrar área
        # segura no ícone maskable do Android.
        $width = [int]($Size * 0.72)
        $height = [int]($width * $source.Height / $source.Width)
        $x = [int](($Size - $width) / 2)
        $y = [int](($Size - $height) / 2)

        $graphics.DrawImage($source, $x, $y, $width, $height)
      } finally {
        $graphics.Dispose()
      }

      $target = Join-Path $publicDir $FileName
      $bitmap.Save($target, [System.Drawing.Imaging.ImageFormat]::Png)
      Write-Host "Gerado $FileName (${Size}x${Size})"
    } finally {
      $bitmap.Dispose()
    }
  } finally {
    $source.Dispose()
  }
}

New-Icon -Size 192 -FileName 'icon-192.png'
New-Icon -Size 512 -FileName 'icon-512.png'
New-Icon -Size 180 -FileName 'apple-touch-icon.png'
