param(
    [string]$Image,
    [string]$LocalImage,
    [string]$BaseUrl = "http://localhost:3000"
)

$ErrorActionPreference = "Stop"

Set-Location (Join-Path $PSScriptRoot "..")

if (-not $Image -and -not $LocalImage) {
    throw "Debes indicar -Image o -LocalImage."
}

function Write-Log {
    param([string]$Message)

    $date = Get-Date -Format "yyyy-MM-dd HH:mm:ss"
    $entry = "[$date] $Message"

    Write-Host $entry
    Add-Content -Path "deployment.log" -Value $entry
}

function Invoke-Docker {
    $DockerArguments = $args

    $result = & docker @DockerArguments

    if ($LASTEXITCODE -ne 0) {
        throw "Docker fallo: $($DockerArguments -join ' ')"
    }

    return $result
}

function Test-Application {
    for ($attempt = 1; $attempt -le 30; $attempt++) {
        try {
            $health = Invoke-RestMethod `
                -Uri "$BaseUrl/health" `
                -TimeoutSec 5

            $tasks = Invoke-WebRequest `
                -Uri "$BaseUrl/api/tareas" `
                -TimeoutSec 5 `
                -UseBasicParsing

            if (
                $health.estado -eq "ok" -and
                $tasks.StatusCode -eq 200 -and
                $tasks.Content.TrimStart().StartsWith("[")
            ) {
                return $true
            }
        }
        catch {
            Write-Log "Esperando aplicacion: intento $attempt/30."
        }

        Start-Sleep -Seconds 3
    }

    return $false
}

function Save-Image {
    param([string]$Reference)

    $lines = @()

    if (Test-Path ".env") {
        $lines = @(Get-Content ".env")
    }

    $lines = @(
        $lines | Where-Object {
            $_ -notmatch '^\s*APP_IMAGE\s*='
        }
    )

    $lines += "APP_IMAGE=$Reference"

    $path = Join-Path (Get-Location) ".env"

    [System.IO.File]::WriteAllLines(
        $path,
        [string[]]$lines,
        [System.Text.UTF8Encoding]::new($false)
    )
}

$originalImage = $env:APP_IMAGE

$mutex = [System.Threading.Mutex]::new(
    $false,
    "Global\TareasDevopsDeployment"
)

$acquired = $mutex.WaitOne(0)

if (-not $acquired) {
    $mutex.Dispose()
    Write-Host "Ya existe un despliegue en ejecucion."
    exit 0
}

try {
    Write-Log "Iniciando verificacion de despliegue."

    Invoke-Docker compose up -d --wait mongo | Out-Host

    $currentContainer = Invoke-Docker compose ps -a -q app
    $previousId = $null

    if ($currentContainer) {
        $previousId = (
            Invoke-Docker inspect `
                --format "{{.Image}}" `
                $currentContainer
        ).Trim()
    }

    if ($LocalImage) {
        $candidate = $LocalImage
    }
    else {
        $channel = "${Image}:approved"

        Write-Log "Consultando $channel."

        Invoke-Docker pull $channel | Out-Host

        $repoDigests = Invoke-Docker image inspect `
            --format "{{json .RepoDigests}}" `
            $channel | ConvertFrom-Json

        $candidate = $repoDigests |
            Where-Object { $_ -like "$Image@sha256:*" } |
            Select-Object -First 1

        if (-not $candidate) {
            throw "No se pudo obtener el digest de la imagen."
        }
    }

    $candidateId = (
        Invoke-Docker image inspect `
            --format "{{.Id}}" `
            $candidate
    ).Trim()

    if ($candidateId -eq $previousId) {
        if (Test-Application) {
            Write-Log "La version aprobada ya esta desplegada."
            Save-Image $candidate
            exit 0
        }
    }

    $rollbackImage = "tareas-devops:rollback"

    if ($previousId) {
        Invoke-Docker tag `
            $previousId `
            $rollbackImage | Out-Host
    }

    try {
        Write-Log "Desplegando $candidate."

        $env:APP_IMAGE = $candidate

        Invoke-Docker compose up `
            -d `
            --no-deps `
            --no-build `
            --pull never `
            --force-recreate `
            app | Out-Host

        if (-not (Test-Application)) {
            throw "La nueva version no supero las pruebas HTTP."
        }

        Save-Image $candidate

        Write-Log "Despliegue exitoso: $candidate."
    }
    catch {
        Write-Log "Error de despliegue: $($_.Exception.Message)"

        if ($previousId) {
            Write-Log "Iniciando rollback."

            $env:APP_IMAGE = $rollbackImage

            Invoke-Docker compose up `
                -d `
                --no-deps `
                --no-build `
                --pull never `
                --force-recreate `
                app | Out-Host

            if (-not (Test-Application)) {
                throw "El rollback tampoco supero las pruebas HTTP."
            }

            Save-Image $rollbackImage

            Write-Log "Rollback exitoso."
        }
        else {
            Invoke-Docker compose stop app | Out-Host

            Write-Log "No existe una version anterior."
        }

        throw "Despliegue rechazado."
    }
}
finally {
    $env:APP_IMAGE = $originalImage

    $mutex.ReleaseMutex()
    $mutex.Dispose()
}