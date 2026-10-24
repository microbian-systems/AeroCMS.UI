# Install the native Puck candidate in another host

The current candidate requires the coordinated EmDash core, EmDash admin and Puck packages from this working tree. Stock npm `emdash@1.3.1` lacks publication-time SEO, revision-checked deletion and the complete admin/discovery integration. The plugin's route-error and revision helpers do not require additional host exports. See [host architecture and compatibility](HOST-COMPATIBILITY.md) for the exact boundary. Release the required host capabilities and verify their package versions before distributing Puck as a standalone registry installation.

## Package the candidate

Build the workspace, then create tarballs for `emdash`, `@emdash-cms/admin` and `@emdash-cms/plugin-puck`. Use a separate directory for the archives. `pnpm pack` resolves the workspace and catalog dependency declarations to installable versions.

The following commands run from the EmDash repository root; replace the destination with your package-output directory.

```sh
pnpm build
pnpm --dir packages/core pack --pack-destination /absolute/path/to/packages
pnpm --dir packages/admin pack --pack-destination /absolute/path/to/packages
pnpm --dir packages/plugins/puck pack --pack-destination /absolute/path/to/packages
```

Create a separate Astro app with the Node adapter and React integration. Copy the three archives into its `vendor/` directory. Install the core and Puck archives as direct dependencies. Override the transitive admin dependency to the matching archive so the host uses the new field controls and entry context.

The independent acceptance host uses the following dependency configuration.

```json title="package.json (dependencies)"
{
  "@astrojs/node": "11.1.5",
  "@astrojs/react": "7.0.0",
  "@emdash-cms/plugin-puck": "file:vendor/emdash-cms-plugin-puck-0.1.0.tgz",
  "@lingui/core": "5.9.5",
  "@lingui/react": "5.9.5",
  "astro": "7.3.2",
  "emdash": "file:vendor/emdash-1.3.1.tgz",
  "react": "19.2.4",
  "react-dom": "19.2.4"
}
```

Configure the admin override in the new host and run `pnpm install` there. Keep its lockfile and archive checksums with the installation record. The candidate retains its development version numbers, so a version number alone does not distinguish it from a published package.

```yaml title="pnpm-workspace.yaml"
packages: []
overrides:
  '@emdash-cms/admin': file:vendor/emdash-cms-admin-1.3.1.tgz
```

## Configure the host

The following minimal host uses its own SQLite database and uploads directory. Choose an unused port and keep the database path relative to this new app.

```js title="astro.config.mjs"
import node from "@astrojs/node";
import react from "@astrojs/react";
import { defineConfig } from "astro/config";
import emdash, { local } from "emdash/astro";
import { sqlite } from "emdash/db";
import { puckPlugin } from "@emdash-cms/plugin-puck";
import { puckIntegration } from "@emdash-cms/plugin-puck/integration";

export default defineConfig({
  site: "http://127.0.0.1:4325",
  output: "server",
  adapter: node({ mode: "standalone" }),
  server: { host: "127.0.0.1", port: 4325 },
  integrations: [
    react(),
    puckIntegration({ routing: { basePath: "" } }),
    emdash({
      database: sqlite({ url: "file:./data.db" }),
      storage: local({ directory: "./uploads", baseUrl: "/_emdash/api/media/file" }),
      plugins: [puckPlugin()],
    }),
  ],
});
```

Run the app, complete EmDash setup and open **Visual Pages**. Select **Set up EmDash publishing** once, then create, save and publish a page. Explicit host routes remain reserved; new visual pages use root paths in this configuration. See [routing](ROUTING.md) for delegated routes and homepage support.

Native entry templates using `getEmDashEntry` also need EmDash's live collection registration.

```ts title="src/live.config.ts"
import { defineLiveCollection } from "astro:content";
import { emdashLoader } from "emdash/runtime";

export const collections = {
  _emdash: defineLiveCollection({ loader: emdashLoader() }),
};
```

For published-content blocks, replace the default plugin factory with the host-configured source module from [published content](CONTENT-QUERIES.md). For content fields, follow [field adoption](FIELD-ADOPTION.md), including the host template, binding allowlist and query/preview cache helpers. These features require deliberate host configuration; installing the package does not modify existing collections or templates.

## Verify native helper imports

The `document`, `fields` and `extensions` exports contain compiled JavaScript and declarations. They can be loaded by Node without a TypeScript loader. The admin, renderer and Astro-specific source exports are consumed by Astro's build pipeline.

From a checkout containing the candidate, run the installed-package check against the independent host directory.

```sh
node packages/plugins/puck/scripts/verify-installed.mjs /absolute/path/to/host
```

The check requires resolution inside that host and round-trips an extension document through the installed import/export helpers. Follow it with the host's build, typecheck and browser workflow. The [second-host acceptance record](SECOND-HOST-ACCEPTANCE.md) distinguishes these checks from production deployment and Cloudflare/D1 acceptance.
