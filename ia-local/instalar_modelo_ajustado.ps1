# Instala em outra máquina um modelo já ajustado do assistente (ex.: nexus-recomendador-v5), sem treinar de novo.
#
# A pasta do modelo (fora do git, por ter ~1,6 GB) traz: modelo.gguf, Modelfile e status.json.
# Uso (PowerShell, na raiz do projeto):
#   powershell -ExecutionPolicy Bypass -File .\ia-local\instalar_modelo_ajustado.ps1 -PastaModelo "C:\Downloads\nexus-recomendador-v5"
#
# O script copia a pasta para ia-local\treinamentos\<nome> e registra o modelo no Ollama com o mesmo nome.
# Na subida, a aplicação encontra a versão mais recente CONCLUIDA que também esteja no Ollama e passa a usá-la no chat.
param(
    [Parameter(Mandatory = $true)][string]$PastaModelo
)
$ErrorActionPreference = "Stop"
$iaLocal = $PSScriptRoot
$nome = Split-Path $PastaModelo -Leaf

$ollama = Get-Command ollama -ErrorAction SilentlyContinue
if ($ollama) { $ollama = $ollama.Source } else {
    $padrao = Join-Path $env:LOCALAPPDATA "Programs\Ollama\ollama.exe"
    if (Test-Path $padrao) { $ollama = $padrao } else { throw "Ollama não encontrado. Instale em https://ollama.com/download e rode de novo." }
}
foreach ($arquivo in "modelo.gguf", "Modelfile", "status.json") {
    if (-not (Test-Path (Join-Path $PastaModelo $arquivo))) { throw "Faltou $arquivo em $PastaModelo." }
}
if ($nome -notmatch '^nexus-recomendador-v\d+$') { throw "A pasta deve se chamar nexus-recomendador-vN (ex.: nexus-recomendador-v5)." }

$destino = Join-Path $iaLocal "treinamentos\$nome"
New-Item -ItemType Directory -Force -Path $destino | Out-Null
Write-Host "Copiando $nome para $destino ..."
Copy-Item -Path (Join-Path $PastaModelo "*") -Destination $destino -Force

Write-Host "Registrando $nome no Ollama ..."
Push-Location $destino
try { & $ollama create $nome -f Modelfile; if ($LASTEXITCODE -ne 0) { throw "ollama create falhou." } }
finally { Pop-Location }

Write-Host "Baixando o modelo base qwen2.5:1.5b (reserva, se o ajustado não for encontrado) ..."
& $ollama pull qwen2.5:1.5b
& $ollama list
Write-Host "Pronto. Reinicie a aplicação: o log deve mostrar 'Modelo ajustado $nome recuperado do provedor e em uso no chat'."
