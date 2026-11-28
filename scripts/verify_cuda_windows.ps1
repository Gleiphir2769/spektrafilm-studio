param(
    [Parameter(Mandatory)][string]$BinDir,
    [string]$DataDir = (Join-Path $PSScriptRoot '../data'),
    [switch]$WithLut
)
$ErrorActionPreference = 'Stop'
$bin = (Resolve-Path $BinDir).Path
$data = (Resolve-Path $DataDir).Path
$caseDir = New-Item -ItemType Directory -Path (Join-Path ([IO.Path]::GetTempPath()) ('spektra-check-' + [guid]::NewGuid()))
$previousBackend = $env:SPEKTRAFILM_BACKEND
try {
    Add-Type -AssemblyName System.Drawing
    $inputImage = Join-Path $caseDir 'ramp.png'
    $bmp = [Drawing.Bitmap]::new(96, 64)
    try {
        for ($y = 0; $y -lt 64; $y++) {
            for ($x = 0; $x -lt 96; $x++) {
                $bmp.SetPixel($x, $y, [Drawing.Color]::FromArgb(2*$x, 4*$y, $x+$y))
            }
        }
        $bmp.Save($inputImage, [Drawing.Imaging.ImageFormat]::Png)
    } finally { $bmp.Dispose() }
    $params = Join-Path $caseDir 'params.json'
    $config = @{
        camera = @{ auto_exposure = $false }
        film_render = @{ grain = @{ active = $false }; halation = @{ active = $true } }
        print_render = @{ glare = @{ active = $false } }
        settings = @{ use_enlarger_lut = $WithLut.IsPresent; use_scanner_lut = $WithLut.IsPresent }
    }
    $config | ConvertTo-Json -Depth 5 | Set-Content -Encoding Ascii $params
    foreach ($run in @('cpu-f64', 'cuda-f64', 'cuda-f32')) {
        $env:SPEKTRAFILM_BACKEND, $precision = $run.Split('-')
        $exe = if ($precision -eq 'f64') { 'spektrafilm-f64.exe' } else { 'spektrafilm.exe' }
        & (Join-Path $bin $exe) process $inputImage --film kodak_gold_200 --data-dir $data --params $params --raw-out (Join-Path $caseDir "$run.bin") -o (Join-Path $caseDir "$run.png")
        if ($LASTEXITCODE) { throw "$run failed" }
    }
    $cpu = [IO.File]::ReadAllBytes((Join-Path $caseDir 'cpu-f64.bin'))
    $gpu = [IO.File]::ReadAllBytes((Join-Path $caseDir 'cuda-f64.bin'))
    if ($cpu.Length -ne 96*64*3*8 -or $gpu.Length -ne $cpu.Length) { throw 'Incorrect output shape' }
    $max = 0.0
    for ($i = 0; $i -lt $cpu.Length; $i += 8) {
        $delta = [Math]::Abs([BitConverter]::ToDouble($cpu,$i) - [BitConverter]::ToDouble($gpu,$i))
        $max = [Math]::Max($max,$delta)
    }
    Write-Output "CUDA vs CPU FP64 maximum absolute error: $max"
    if ([double]::IsNaN($max) -or $max -gt 1e-10) { throw 'FP64 comparison failed' }
} finally {
    $env:SPEKTRAFILM_BACKEND = $previousBackend
    # The directory is exclusively created above. Only remove this run's files.
    Get-ChildItem -LiteralPath $caseDir.FullName -File | Remove-Item
    [IO.Directory]::Delete($caseDir.FullName)
}
