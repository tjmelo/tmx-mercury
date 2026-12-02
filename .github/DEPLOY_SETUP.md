# Automatic Deploy Setup

This project is configured with a GitHub Actions workflow that automatically deploys whenever there is a merge into the `main` branch.

## Required Secrets

For the workflow to run correctly, you need to configure the following secrets in the GitHub repository:

### 1. Docker Hub Secrets

Go to: `Settings` → `Secrets and variables` → `Actions` → `Repository secrets`

Add the following secrets:

- `DOCKER_USERNAME`: Your Docker Hub username
- `DOCKER_PASSWORD`: Your Docker Hub password or access token

### 2. How to get Docker Hub credentials

1. Go to [Docker Hub](https://hub.docker.com)
2. Log in to your account
3. Go to `Account Settings` → `Security`
4. Create a new `Access Token` if you prefer to use a token instead of your password
5. Use the token as `DOCKER_PASSWORD`

## Environment Variables

The workflow uses the following environment variables:

### Workflow Global Variables
- `REGISTRY`: docker.io (Docker Hub registry)
- `IMAGE_NAME`: Image name based on the GitHub repository
- `TMX_PATH`: tmx-mercury (project path)
- `TMX_NAME`: "TMX Mercury" (project name)
- `PROJECT_NAME`: tmx-mercury (project name)
- `PROJECT_VERSION`: Version based on the branch/ref
- `PORT`: 3000 (application port)
- `NODE_ENV`: production (production environment)

### Docker Build Variables
All the variables above are passed as build-args to Docker, enabling:
- Dynamic container configuration
- Automatic versioning
- Deployment flexibility

## What the Workflow Does

### Test Job (always runs)
1. **Checkout** the code
2. **Set up** Node.js 20
3. **Install** dependencies
4. **Run** the following commands:
   - `npm run prefetch`
   - `npm run prelint`
   - `npm run prestart`
   - `npm run test`
   - `npm run lint`

### Build and Deploy Job (main branch only)
1. **Build** the application (`npm run build`) with NODE_ENV=production
2. **Build** the Docker image with all environment variables
3. **Push** the image to Docker Hub (docker.io)
4. **Deploy** to GitHub Pages (`npm run deploy`)

## Docker Image Tags

Images are automatically tagged with:
- `latest` (for the main branch)
- `main` (for the main branch)
- `main-<commit-sha>` (for specific commits)

## Workflow Structure

```
.github/workflows/deploy.yml
```

The workflow is configured to:
- Run on pushes and pull requests to the `main` branch
- Use Node.js 20 (compatible with the Dockerfile)
- Cache npm dependencies
- Build for multiple platforms (linux/amd64, linux/arm64)
- Use Docker Buildx caching for faster builds

## Monitoring

You can track deployment status in:
- The GitHub `Actions` tab
- Detailed logs for each step
- Email notifications (if configured)

## Troubleshooting

### Docker Hub Login Error
- Check that the `DOCKER_USERNAME` and `DOCKER_PASSWORD` secrets are configured
- Confirm that the credentials are correct
- For organizations, use a personal access token

### Build Error
- Check that all required files are in the repository
- Confirm that the Dockerfile is correct
- Check the GitHub Actions logs for specific details

### GitHub Pages Deploy Error
- Check that GitHub Pages is enabled for the repository
- Confirm that the `GITHUB_TOKEN` has adequate permissions
- Check that the `npm run deploy` command works locally
