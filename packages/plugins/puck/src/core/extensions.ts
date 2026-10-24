import type { ComponentConfig, Plugin, Metadata } from "@puckeditor/core";

import { DocumentValidationError } from "./errors.js";
import { COMPONENTS, type ComponentSet } from "./registry.js";

const COMPONENT_NAME = /^[A-Z][A-Za-z0-9_]{0,49}$/;
type Props = Record<string, unknown>;
export interface TrustedComponent<P extends Props = Props> {
	name: string;
	sets: readonly ComponentSet[];
	slots: readonly (keyof P & string)[];
	/** Must validate every stored prop and authoritatively derive locked values. Runs on reads and writes. */
	parseProps: (value: Props) => P;
	/** Shared native config, including the public renderer and optional editor resolvers. */
	config: ComponentConfig<{ props: P }>;
}
export interface PuckExtensions {
	components: Readonly<Record<string, TrustedComponent>>;
	plugins: Plugin[];
	metadata: Metadata;
}
export const NO_EXTENSIONS: PuckExtensions = Object.freeze({
	components: Object.freeze({}),
	plugins: [],
	metadata: {},
});

/** Typed authoring boundary; heterogeneous component props are erased only at registration. */
export function definePuckComponent<P extends Props>(
	definition: TrustedComponent<P>,
): TrustedComponent {
	return definition as unknown as TrustedComponent;
}

/** Site-owned modules only. Never load these definitions from saved JSON or remote editor input. */
export function createPuckExtensions(
	components: readonly TrustedComponent[],
	options: { plugins?: Plugin[]; metadata?: Metadata } = {},
): PuckExtensions {
	const registered: Record<string, TrustedComponent> = Object.create(null);
	for (const component of components) {
		if (
			!COMPONENT_NAME.test(component.name) ||
			Object.hasOwn(COMPONENTS, component.name) ||
			Object.hasOwn(registered, component.name)
		)
			throw new DocumentValidationError(
				"Extension component names must be unique and cannot replace built-in blocks",
			);
		if (
			!component.sets.length ||
			component.sets.some((set) => set !== "page" && set !== "fragment") ||
			typeof component.parseProps !== "function" ||
			typeof component.config.render !== "function"
		)
			throw new DocumentValidationError(
				"Extensions require component sets, a parser and a shared renderer",
			);
		for (const slot of component.slots)
			if (component.config.fields?.[slot]?.type !== "slot")
				throw new DocumentValidationError("Extension slots must declare native slot fields");
		for (const [name, field] of Object.entries(component.config.fields ?? {})) {
			if (field.type === "slot" && !component.slots.includes(name))
				throw new DocumentValidationError("Every extension slot must be registered for validation");
		}
		registered[component.name] = component;
	}
	for (const plugin of options.plugins ?? []) {
		if (plugin.overrides?.header || plugin.overrides?.headerActions)
			throw new DocumentValidationError("Extensions cannot replace the EmDash publication header");
	}
	return {
		components: Object.freeze(registered),
		plugins: [...(options.plugins ?? [])],
		metadata: { ...options.metadata },
	};
}

export function componentDefinitions(extensions: PuckExtensions) {
	return { ...COMPONENTS, ...extensions.components };
}
