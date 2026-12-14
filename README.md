# ElkGraph Web

A web page with a text editor for ELK Graph and a synchronized graphical view.

[Check it out here.](https://rtsys.informatik.uni-kiel.de/elklive/)

Uses:

- [ELK](http://www.eclipse.org/elk)
- [elkjs](https://github.com/OpenKieler/elkjs)
- [sprotty](https://github.com/eclipse/sprotty)

## How to Run

### Gitpod

[![Open in Gitpod](https://gitpod.io/button/open-in-gitpod.svg)](https://gitpod.io/#https://github.com/OpenKieler/elkgraph-web)

The easiest way to start working with this project is to open it in
[gitpod.io](https://gitpod.io) with the button above.

### Build Locally

If you would like to compile and run it on your own machine, follow the instructions below.

Prerequisites: [yarn](https://yarnpkg.com/), [Java](https://jdk.java.net)

```
git clone https://github.com/kieler/elk-live.git
cd elk-live/client
yarn install
yarn run build

cd ../server
./gradlew buildAndRun
```

Then point your web browser to http://localhost:8080/

Each  subsequent run should work with `./gradlew onlyRun` without rebuilding the layout jars.

### Build and Run a Standalone Distribution

Build the client first, then stage the server and client together. Use JDK 17 for
the Gradle build.

```sh
cd client
yarn install --frozen-lockfile
yarn build
cd ../server
./gradlew :elkgraph-web:stageDistribution
./elkgraph-web/build/distribution/run
```

Open http://localhost:8080/. The entire `server/elkgraph-web/build/distribution`
directory can be copied to another machine with Java 17 and a POSIX shell.
Run the launcher from the copied directory and send it SIGTERM to stop the
server. Keep the directory structure intact so Java can find the historical
layout engines and Jetty can find the static client files.

## Docker

Run a published image with:

```sh
docker run --rm -p 8080:8080 ghcr.io/kieler/elk-live
```

To build from this checkout:

```sh
docker build -t elk-live .
docker run --rm -p 8080:8080 elk-live
```

Open http://localhost:8080/. The image build downloads dependencies and the
example/model data. The final image runs the staged distribution directly with
Java. Run `docker compose up --build` to build and serve it on the same
host port. For a different fixed port, set `HOST_PORT=8082:` in `.env`.
If you set `HOST_PORT=` for a dynamically assigned port, find it with
`docker compose port elkweb 8080`.

### Test a pull request image

After the Docker checks pass on a pull request from this repository, pull its
multi-architecture preview image by PR number. For example, to test PR 141:

```sh
docker run --rm --pull always -p 8080:8080 ghcr.io/kieler/elk-live:pr-141
```

Open http://localhost:8080/. The preview tag updates after new commits pass
the checks.

For fork and Dependabot pull requests, download the matching
`elk-live-pr-<number>-amd64` or `elk-live-pr-<number>-arm64` artifact from the
workflow run. Extract the download and load the image. For example, an amd64
image for PR 141 can be started as follows:

```sh
docker load -i elk-live-amd64.tar.gz
docker run --rm -p 8080:8080 elk-live:pr-141-amd64
```

## Hosting
If you would like to host elk-live yourself you can use the automatically built [Docker container](https://github.com/kieler/elk-live/pkgs/container/elk-live). There is also an [example configuration](https://github.com/kieler/elk-live/blob/master/docker-compose.yml) for Docker Compose.

## Adding ELK Versions

The textual editor and examples use Java ELK on the server. The JSON editor
and models browser use elkjs in the browser. Update each side according to the
versions you want to expose.

### Java ELK

1. Add the released version to `elkVersions` in
   [server/settings.gradle](server/settings.gradle). Gradle creates a project
   for it and stages its wrapper and dependencies alongside the other releases.
2. Add the same version to `javaElkVersions` in
   [client/webpack.config.js](client/webpack.config.js). This updates the
   version selectors in the textual editor and examples.
3. Check artifact availability for the layout algorithms in
   [server/elk-layout-version/build.gradle](server/elk-layout-version/build.gradle).
   If a new algorithm is added to the list, restrict it to releases that
   actually publish its artifact.
4. To change the default Java engine and the language and conversion libraries,
   update `versions.elk` in [server/build.gradle](server/build.gradle) and
   check the dependencies in
   [server/elkgraph-web/build.gradle](server/elkgraph-web/build.gradle).
   The textual editor calls this server-side choice `snapshot`. Adding a
   historical release does not change it.

### elkjs

1. Add an exact npm alias in [client/package.json](client/package.json),
   following the existing `elkjs-<key>` entries. Run `yarn install` in
   `client` and commit the updated `yarn.lock`. If you want to advance
   `elkjs-latest` as well, refresh its lockfile resolution and verify the
   resolved version. The JSON editor's default and the models browser use it.
2. In [client/webpack.config.js](client/webpack.config.js), copy the alias's
   `lib/elk-worker.min.js` into `elk-<key>`. In
   [the JSON page template](client/src/json/json_template.html), add an option
   with `value="<key>"`. The option value, npm alias suffix, and worker
   directory suffix must match.

Rebuild the client and stage the distribution. Start it with the standalone
launcher and lay out a graph using each newly added version. If you updated
the defaults, also check textual editing, JSON editing, models, and conversion
as applicable.

## How to Release
Make sure to update the version number in the `package.json` file.

To release a new version simply [add a new release](https://github.com/kieler/elk-live/releases/new) and tag it (e.g. with ` v0.1.1`).

This will build the selected branch and docker image, which will be tagged as `latest`.
