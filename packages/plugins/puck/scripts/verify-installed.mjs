import { spawnSync } from "node:child_process";
import { resolve } from "node:path";

const host = process.argv[2];
if (!host)
	throw new Error("Pass the independent host directory containing the installed Puck package.");
const program = `
import assert from 'node:assert/strict';
import { realpathSync } from 'node:fs';
import { sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { emptyDocument, parseDocument } from '@emdash-cms/plugin-puck/document';
import { exportField, importField } from '@emdash-cms/plugin-puck/fields';
import { createPuckExtensions, definePuckComponent } from '@emdash-cms/plugin-puck/extensions';

const resolved = ['document', 'fields', 'extensions'].map(entry =>
  fileURLToPath(import.meta.resolve('@emdash-cms/plugin-puck/' + entry)));
for (const entry of resolved) assert.ok(realpathSync(entry).startsWith(realpathSync('.') + sep), 'Package must be installed inside the host');
const extensions = createPuckExtensions([definePuckComponent({
  name: 'NativeNote', sets: ['fragment'], slots: [],
  parseProps(props) {
    if (typeof props.text !== 'string') throw new Error('Text required');
    return { text: props.text };
  },
  config: { fields: { text: { type: 'text' } }, render: () => null },
})]);
const document = emptyDocument('fragment');
document.data.content = [{ type: 'NativeNote', props: { id: 'note', text: 'Installed helper round trip' } }];
const encoded = exportField(document, undefined, extensions);
const restored = importField(encoded, 'fragment', undefined, extensions);
assert.deepEqual(restored, parseDocument(document, 'fragment', extensions));
assert.throws(() => importField(encoded, 'fragment'), /Unsupported component/);
console.log(JSON.stringify({ installedHelperRoundTrip: true, resolved }, null, 2));
`;
const result = spawnSync(process.execPath, ["--input-type=module", "-e", program], {
	cwd: resolve(host),
	stdio: "inherit",
});
if (result.error) throw result.error;
process.exitCode = result.status ?? 1;
