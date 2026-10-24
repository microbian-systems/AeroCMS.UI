import { z } from "zod";

import { ReadOnlyField } from "../src/admin/ReadOnlyField.js";
import { emptyDocument, parseDocument } from "../src/core/document.js";
import { createPuckExtensions, definePuckComponent } from "../src/core/extensions.js";

const choices = [
	{ id: "alpha", title: "Alpha resource" },
	{ id: "beta", title: "Beta resource" },
];
const schema = z
	.object({
		variant: z.enum(["simple", "detail"]),
		settings: z.object({ prefix: z.string().max(100) }).strict(),
		reference: z.object({ id: z.enum(["alpha", "beta"]), title: z.string().max(100) }).strict(),
		resolved: z.string().max(300),
		locked: z.string().max(100),
	})
	.strict();
type ProbeProps = z.infer<typeof schema>;
function canonical(value: Record<string, unknown>): ProbeProps {
	const { id: _id, ...props } = value;
	const parsed = schema.parse(props);
	const reference = choices.find((item) => item.id === parsed.reference.id)!;
	return {
		...parsed,
		reference: { ...reference },
		resolved: `${parsed.settings.prefix}: ${reference.title}`,
		locked: "Managed by the server",
	};
}
export const nativeProbe = definePuckComponent<ProbeProps>({
	name: "NativeProbe",
	sets: ["page", "fragment"],
	slots: [],
	parseProps: canonical,
	config: {
		label: "Native extension probe",
		defaultProps: {
			variant: "simple",
			settings: { prefix: "Resource" },
			reference: choices[0],
			resolved: "Resource: Alpha resource",
			locked: "Managed by the server",
		},
		fields: {
			variant: {
				type: "radio",
				label: "Detail level",
				options: [
					{ label: "Simple", value: "simple" },
					{ label: "Detailed", value: "detail" },
				],
			},
			settings: {
				type: "object",
				label: "Resource settings",
				objectFields: { prefix: { type: "text", label: "Prefix" } },
			},
			reference: {
				type: "external",
				showSearch: true,
				label: "Resource",
				fetchList: async ({ query }) =>
					choices.filter((item) => item.title.toLowerCase().includes(query.toLowerCase())),
				getItemSummary: (item) => item.title,
			},
			resolved: { type: "text", label: "Resolved title" },
			locked: {
				type: "custom",
				label: "Managed value",
				render: ({ value, onChange, readOnly }) => (
					<ReadOnlyField readOnly={readOnly}>
						<label>
							Managed value
							<input
								value={value}
								onChange={(event) => {
									if (!readOnly) onChange(event.target.value);
								}}
							/>
						</label>
					</ReadOnlyField>
				),
			},
		},
		resolveData: async ({ props }) => ({
			props: { ...props, ...canonical(props) },
			readOnly: { resolved: true, locked: true },
		}),
		resolveFields: async ({ props }, { fields }) => {
			const { settings: _settings, ...rest } = fields;
			return props.variant === "detail" ? fields : rest;
		},
		resolvePermissions: async () => ({ delete: false, duplicate: false }),
		render: ({ resolved, variant, locked, puck }) => (
			<section
				ref={puck.dragRef}
				data-native-probe={variant}
				data-source={String(puck.metadata.source)}
			>
				<h2>{resolved}</h2>
				<p>{locked}</p>
			</section>
		),
	},
});
export const nativeExtensions = createPuckExtensions([nativeProbe], {
	metadata: { source: "trusted-fixture" },
	plugins: [
		{
			name: "extension-inspector",
			label: "Extension inspector",
			render: () => <p>Trusted native plugin is active.</p>,
		},
	],
});
export function nativeDocument() {
	return parseDocument(
		{
			...emptyDocument(),
			data: {
				root: { props: {} },
				content: [
					{
						type: "NativeProbe",
						props: { id: "native-probe", ...nativeProbe.config.defaultProps },
					},
					{ type: "Image", props: { id: "native-image", image: { id: "", url: "" }, alt: "" } },
					{ type: "Grid", props: { id: "native-grid", content: [], layout: { columns: 2 } } },
				],
			},
		},
		"page",
		nativeExtensions,
	);
}
