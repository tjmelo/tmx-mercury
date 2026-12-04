# Automatic Deploy Setup

This project is configured with a GitHub Actions workflow that deploys **only when a `v*` tag is
pushed**. Merging into `main` prepares the next release but does not publish anything, because an
external host loads the deployed `remoteEntry.js` at runtime.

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
- `PROJECT_VERSION`: Version based on the release tag
- `PORT`: 3000 (application port)
- `NODE_ENV`: production (production environment)
- `PUBLIC_URL`: `/tmx-mercury/` for the Pages build, so assets and the router basename resolve from the project path

### Docker Build Variables
All the variables above are passed as build-args to Docker, enabling:
- Dynamic container configuration
- Automatic versioning
- Deployment flexibility

## What the Workflow Does

### Test Job (pull requests, `main` pushes and `v*` tags)
1. **Checkout** the code
2. **Set up** Node.js 20
3. **Install** dependencies
4. **Run** the following commands:
   - `yarn prefetch`
   - `yarn prelint`
   - `yarn prestart`
   - `yarn test`
   - `yarn lint`

### Prepare Release Job (`main` pushes, not release commits)
1. Run `yarn release` (`standard-version`: version bump + changelog)
2. Push the `release/next` branch and open or update its pull request
3. Enable auto-merge on that pull request

### Tag Release Job (release commit merged into `main`)
1. Read the version from `package.json`
2. Create and push `vX.Y.Z` if it does not exist
3. Dispatch the deploy workflow for that tag

The explicit dispatch is required because a tag pushed with the default `GITHUB_TOKEN` does not
trigger a new workflow run. A human pushing a `v*` tag uses the normal `push` trigger.

### Build and Deploy Job (`v*` tags only)
1. **Build** the application (`yarn build`) with NODE_ENV=production
2. **Build** the Docker image with all environment variables
3. **Push** the image to Docker Hub (docker.io) as `vX.Y.Z` and `latest`
4. **Deploy** the build artifact to GitHub Pages

The `github-pages` environment must allow `v*` tags. Add the rule in
`Settings` → `Environments` → `github-pages` → `Deployment branches and tags`, or with:

```sh
gh api --method POST \
  repos/tjmelo/tmx-mercury/environments/github-pages/deployment-branch-policies \
  -f name='v*' -f type='tag'
```

## Docker Image Tags

Images are automatically tagged with:
- `vX.Y.Z` (the release version from `package.json`)
- `latest` (updated on every release tag)

## Workflow Structure

```
.github/workflows/deploy.yml
```

The workflow is configured to:
- Run tests on pull requests and pushes to `main`
- Prepare releases on `main` pushes
- Deploy only on `v*` tag pushes (or an explicit dispatch for a tag)
- Use Node.js 20 (compatible with the Dockerfile)
- Cache yarn dependencies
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
- Check that GitHub Pages is enabled for the repository with **Source: GitHub Actions**
- Confirm that the `GITHUB_TOKEN` has `pages: write` and `id-token: write` permissions
- Confirm the `github-pages` environment allows the `v*` tag (see above)
- Check that the `actions/deploy-pages` job received the build artifact
