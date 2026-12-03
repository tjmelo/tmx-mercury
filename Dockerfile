FROM node:20-alpine

ARG TMX_PATH=tmx-mercury
ARG TMX_NAME="TMX Mercury"
ARG PROJECT_NAME=tmx-mercury
ARG PROJECT_VERSION=latest
ARG NODE_ENV=production
ARG PORT=3000

ENV TMX_PATH=${TMX_PATH} \
    TMX_NAME=${TMX_NAME} \
    PROJECT_NAME=${PROJECT_NAME} \
    PROJECT_VERSION=${PROJECT_VERSION} \
    NODE_ENV=${NODE_ENV} \
    PORT=${PORT}

LABEL name=${TMX_NAME}

LABEL version="v1.3.3"

LABEL description="It show a listed county for states in Brazil"

WORKDIR /${TMX_PATH}

COPY package.json yarn.lock ./

# `yarn start` runs webpack's dev server (ts-node + loaders), so devDependencies
# are required even though the container runs with NODE_ENV=production.
RUN corepack enable && yarn install --frozen-lockfile --ignore-scripts --production=false

COPY . .

EXPOSE ${PORT}

CMD [ "yarn", "start" ]