# Scatter-Gather Cleanup Script
# Run this to clean up any existing containers/networks/volumes

Write-Host "Cleaning up Scatter-Gather containers, networks, and volumes..."

# Stop and remove containers
$containers = @(
    "scatter-gather-ui",
    "scatter-gather-nginx", 
    "scatter-gather-doc-search-1",
    "scatter-gather-doc-search-2", 
    "scatter-gather-doc-search-3",
    "scatter-gather-redis-1",
    "scatter-gather-redis-2",
    "scatter-gather-redis-3"
)

foreach ($container in $containers) {
    Write-Host "Removing container: $container"
    docker stop $container 2>$null
    docker rm $container 2>$null
}

# Remove networks
$networks = @(
    "scatter-gather-frontend",
    "scatter-gather-backend"
)

foreach ($network in $networks) {
    Write-Host "Removing network: $network"
    docker network rm $network 2>$null
}

# Remove volumes  
$volumes = @(
    "scatter-gather-nginx-cache"
)

foreach ($volume in $volumes) {
    Write-Host "Removing volume: $volume"
    docker volume rm $volume 2>$null
}

# Remove images
$images = @(
    "scatter-gather-ui:latest",
    "scatter-gather-ui:v1.0",
    "scatter-gather-doc-search:latest", 
    "scatter-gather-doc-search:v1.0"
)

foreach ($image in $images) {
    Write-Host "Removing image: $image"
    docker rmi $image 2>$null
}

Write-Host "Cleanup complete!"
Write-Host "You can now run 'docker-compose up --build' to start with fresh containers."