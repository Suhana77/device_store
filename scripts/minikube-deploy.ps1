# Build images inside minikube's Docker daemon and apply Kubernetes manifests.
# Prerequisites: minikube, kubectl, Docker Desktop (or compatible), docker compose v2.
# Run from repo root:  .\scripts\minikube-deploy.ps1

$ErrorActionPreference = "Stop"
$Root = Split-Path $PSScriptRoot -Parent
if (-not (Test-Path (Join-Path $Root "docker-compose.yml"))) {
    throw "Expected docker-compose.yml under repo root; got: $Root"
}
Set-Location $Root

Write-Host "Starting minikube (if not running)..." -ForegroundColor Cyan
minikube start

Write-Host "Enabling ingress addon (for device-store.local)..." -ForegroundColor Cyan
minikube addons enable ingress 2>$null

Write-Host "Pointing Docker CLI at minikube's Docker..." -ForegroundColor Cyan
minikube docker-env --shell powershell | Invoke-Expression

Write-Host "Building service images (tags must match k8s manifests)..." -ForegroundColor Cyan
docker compose build auth-service catalog-service order-service frontend

Write-Host "Applying kustomize bundle..." -ForegroundColor Cyan
kubectl apply -k k8s/

Write-Host "Waiting for rollouts..." -ForegroundColor Cyan
$deps = @(
    "deployment/auth-service",
    "deployment/catalog-service",
    "deployment/order-service",
    "deployment/gateway",
    "deployment/frontend"
)
foreach ($d in $deps) {
    kubectl -n device-store rollout status $d --timeout=180s
}

$ip = minikube ip
Write-Host ""
Write-Host "Done." -ForegroundColor Green
Write-Host "  NodePort UI: http://${ip}:30080"
Write-Host "  (optional) Add to hosts: $ip device-store.local  then open http://device-store.local"
Write-Host "  Ingress IP may take a minute; check: kubectl -n ingress-nginx get svc"
Write-Host ""
