# Register trusted Puck extensions

Use a site-owned module to register additional components and native Puck plugins. Registration is code configuration; editors cannot install JavaScript or change schemas through saved page JSON. The default palette remains unchanged.

## Define one shared registry

Import `definePuckComponent` and `createPuckExtensions` from `@emdash-cms/plugin-puck/extensions`. Each component supplies:

- A unique name, beginning with an uppercase letter, of at most 50 characters. Built-in names cannot be replaced.
- `sets`: `page`, `fragment`, or both.
- `slots`: every top-level native slot field to walk recursively.
- `parseProps`: a synchronous validator for all persisted properties. Its input includes the instance ID; exclude that ID from its return value. Validate external IDs, URLs, ranges and unknown properties. Derive managed values from authoritative inputs rather than trusting submitted labels or `readOnly` metadata.
- `config`: Puck's component configuration, including a shared public `render` function, fields, defaults and optional `resolveFields`, `resolveData`, `resolvePermissions` and metadata.

Use a strict schema in `parseProps`. The document parser adds the original instance ID and validates nested slots, component sets, duplicate IDs, depth, component count and total document size. Registry mismatches fail with an unsupported-component error; data is never silently dropped.

The executable example in [native-extension-fixture.tsx](tests/native-extension-fixture.tsx) combines radio, object, external and custom fields. Its asynchronous editor resolver derives a title and marks fields read-only. The shared validator independently derives that title and resource label before persistence and public rendering. It also demonstrates conditional fields, component permissions, runtime metadata and an additional native plugin panel.

Native resolver permissions control editor interactions. They do not authorize a CMS write. EmDash checks the authenticated actor on each request. A component's schema must validate or derive every managed value; any restriction depending on the previous saved document requires a site-owned `content:beforeSave` policy. Setting `delete: false` in a Puck resolver alone does not prevent an authorized author from submitting a document without that block.

## Connect the registry to the host

Export one registry as `extensions` from a shared module that is safe to import in the browser and on the server. Keep credentials and private data out of that module and its metadata. Use the same registry at all boundaries:

| Boundary                          | Configuration                                                                                                                                     |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| Native EmDash plugin entrypoint   | Export a factory returning `createPlugin({ extensions, adminEntry })` from the package root.                                                      |
| Plugin descriptor in Astro config | Call `puckPlugin({ entrypoint, adminEntry })` with the resolvable module names of your native server/admin wrappers.                              |
| Admin entrypoint                  | Export `pages`, `fields` and `fieldSettings` from `createPuckAdmin(extensions)` in `@emdash-cms/plugin-puck/admin`.                               |
| Native API route module           | Export `ALL = createPuckApi(extensions)` from `@emdash-cms/plugin-puck/api`; configure its absolute path as `puckIntegration({ apiEntrypoint })`. |
| Public lookup                     | Pass `extensions` as the fourth argument of `getVisualPage(locals, slug, url, extensions)`.                                                       |
| Astro or React rendering          | Pass `extensions` to `<PuckContent>` or `<Renderer>`.                                                                                             |
| Direct document parsing           | Pass `extensions` as the third argument of `parseDocument(value, componentSet, extensions)`.                                                      |

Example admin wrapper:

```tsx
import { createPuckAdmin } from "@emdash-cms/plugin-puck/admin";
import { extensions } from "./extensions.js";

export const { pages, fields, fieldSettings } = createPuckAdmin(extensions);
```

Use the configured native server factory for the normal EmDash content hooks as well as the standalone page API. This ensures ordinary content-editor saves and visual-page saves enforce the same schema. Existing hosts using `puckPlugin()` and `puckIntegration()` need no changes.

## Native plugins and transforms

`createPuckExtensions(components, { plugins, metadata })` accepts trusted native Puck plugins. Puck retains its default Blocks, Outline and Fields panels while adding registered panels. Plugins may use native field transforms and compatible overrides. Replacing the publication header or header actions is rejected so the EmDash save/publish controller remains authoritative.

Editor transforms and asynchronous resolvers are not automatically executed by public `<Render>`. Their final values must pass `parseProps`, and the shared renderer must implement equivalent public output. A transform that only changes an editor widget is editor-only by design. Do not put required public behavior solely in an editor plugin.

Custom field renderers receive Puck's `readOnly` argument. Disable their controls and guard their change callbacks. The bundled media, appearance, layout and theme controls do both. `VisualField` also accepts an optional host-supplied `readOnly`; the current standard EmDash field widget contract does not supply a separate field ACL, so this does not invent one.

## Compatibility boundaries

Version 1 and version 2 documents remain readable. New saves use the existing version-2 envelope and original `/visual/<slug>` URLs. Native `readOnly` node metadata is deliberately rederived from trusted resolvers, rather than accepted as authorization from persisted JSON.

Legacy nonempty `data.zones` is still rejected explicitly. This plugin has only authored slot documents; automatic migration of unknown DropZone names could lose content. Importing an external legacy Puck document requires a separate previewable import with a declared zone-to-slot mapping. Experimental fullscreen/virtualization flags and deprecated APIs remain outside the stable restoration scope.

## Run the development fixture

The monorepo demo can mount the authenticated fixture when `PUCK_NATIVE_TESTS=1` is set before starting its dev server. Visit `/_emdash/puck-native-fixture` in a logged-in editor session. The fixture does not write to the site's database. Its save action validates a local snapshot and renders that snapshot through the shared public renderer. Separate runtime tests exercise real EmDash persistence and publication.

The fixture route is absent from production builds and ordinary demo sessions. Run the browser suite with that development flag enabled; its N4 test must not be skipped. Server tests are in `tests/runtime.test.ts`, registry tests in `tests/extensions.test.tsx`, and browser tests in `tests/admin.spec.ts`.
