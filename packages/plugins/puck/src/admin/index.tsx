import { FieldProfileSettings } from "./FieldProfileSettings.js";
import { SiteSections } from "./SiteSections.js";
import { VisualField } from "./VisualField.js";
import { VisualPages } from "./VisualPages.js";

export const fieldSettings = {
	visual: { label: "Puck visual editor", fieldTypes: ["json"], render: FieldProfileSettings },
	page: {
		label: "Puck full page",
		fieldTypes: ["json"],
		render: (props: React.ComponentProps<typeof FieldProfileSettings>) => (
			<FieldProfileSettings {...props} componentSet="page" />
		),
	},
};

export const pages = {
	"/pages": VisualPages,
	"/site": SiteSections,
	"/theme": () => <SiteSections initialKind="theme" />,
};
export const fields = {
	visual: VisualField,
	page: (props: React.ComponentProps<typeof VisualField>) => (
		<VisualField {...props} componentSet="page" />
	),
};

export { Editor } from "./Editor.js";
export { VisualField } from "./VisualField.js";
export function createPuckAdmin(extensions: import("../core/extensions.js").PuckExtensions) {
	return {
		fieldSettings: {
			visual: {
				...fieldSettings.visual,
				render: (props: React.ComponentProps<typeof FieldProfileSettings>) => (
					<FieldProfileSettings {...props} extensions={extensions} />
				),
			},
			page: {
				...fieldSettings.page,
				render: (props: React.ComponentProps<typeof FieldProfileSettings>) => (
					<FieldProfileSettings {...props} componentSet="page" extensions={extensions} />
				),
			},
		},
		pages: {
			"/pages": () => <VisualPages extensions={extensions} />,
			"/site": () => <SiteSections extensions={extensions} />,
			"/theme": () => <SiteSections extensions={extensions} initialKind="theme" />,
		},
		fields: {
			visual: (props: React.ComponentProps<typeof VisualField>) => (
				<VisualField {...props} extensions={extensions} />
			),
			page: (props: React.ComponentProps<typeof VisualField>) => (
				<VisualField {...props} componentSet="page" extensions={extensions} />
			),
		},
	};
}
