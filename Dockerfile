FROM alpine:3.19 AS build

RUN apk add --no-cache yarn git coreutils openjdk17

WORKDIR /build
COPY . .

WORKDIR /build/client
RUN yarn install --frozen-lockfile && yarn build

WORKDIR /build/server
RUN ./gradlew --no-daemon :elkgraph-web:stageDistribution

FROM alpine:3.19

LABEL authors="Arnd Plumhoff <plumhoff@email.uni-kiel.de>, Sascha Hoppe <sho@informatik.uni-kiel.de>"

ARG ELKLIVE_HOME=/elklive
ARG ELKLIVE_UID=1000
ARG ELKLIVE_GID=1000

RUN apk add --no-cache openjdk17-jre-headless curl \
 && addgroup -g "${ELKLIVE_GID}" elklive \
 && adduser elklive -h "${ELKLIVE_HOME}" -D -u "${ELKLIVE_UID}" -G elklive

WORKDIR "${ELKLIVE_HOME}"
COPY --from=build /build/server/elkgraph-web/build/distribution/ ./

USER elklive
EXPOSE 8080
CMD ["./run"]
