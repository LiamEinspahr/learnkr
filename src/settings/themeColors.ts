/* Every color variable defined in src/index.css, with a name and a note on where it shows up, so
the Settings page can say more than "--hill". The defaults here must match index.css: they are
what the color pickers show while a color is not overridden.

A role color (Primary, Secondary, ...) is defined in index.css as another color, e.g.
--primary: var(--amethyst). Until you set it, it follows that color, Amethyst included when you
change Amethyst. */
export type ThemeColorGroup = "surfaces" | "text" | "accents" | "hovers" | "roles";

export type ThemeColor = {
    name: string;
    label: string;
    description: string;
    group: ThemeColorGroup;
    defaultValue: string;
    followsColor?: string;
};

export const THEME_COLOR_GROUPS: { id: ThemeColorGroup; title: string; description: string }[] = [
    {
        id: "surfaces",
        title: "Backgrounds & borders",
        description: "The layers every page is built from, darkest to lightest.",
    },
    { id: "text", title: "Text", description: "" },
    {
        id: "accents",
        title: "Accent colors",
        description: "Each page leans on one or two of these for its buttons and highlights.",
    },
    {
        id: "hovers",
        title: "Hover shades",
        description: "What an accent turns into under the mouse. They do not follow their accent: change both.",
    },
    {
        id: "roles",
        title: "Roles",
        description: "Named uses that follow an accent color until you set them yourself.",
    },
];

export const THEME_COLORS: ThemeColor[] = [
    {
        name: "bg",
        label: "Page background",
        description: "The backdrop behind every page.",
        group: "surfaces",
        defaultValue: "#0a0a0a",
    },
    {
        name: "surface",
        label: "Panel background",
        description: "The header bar, page cards, modals and side panels.",
        group: "surfaces",
        defaultValue: "#101010",
    },
    {
        name: "hill",
        label: "Raised background",
        description: "Inputs, table rows, chips and boxes that sit inside a panel.",
        group: "surfaces",
        defaultValue: "#1f1f1f",
    },
    {
        name: "mountain",
        label: "Borders",
        description: "Outlines around panels, inputs and tables, and plain buttons.",
        group: "surfaces",
        defaultValue: "#333333",
    },
    {
        name: "text",
        label: "Main text",
        description: "Titles, body text and button text.",
        group: "text",
        defaultValue: "#f5f5f5",
    },
    {
        name: "text-muted",
        label: "Secondary text",
        description: "Descriptions, hints, field labels and empty-list messages.",
        group: "text",
        defaultValue: "#b0b0b0",
    },
    {
        name: "red",
        label: "Red",
        description: "Delete buttons and confirm dialogs, Engine error badges.",
        group: "accents",
        defaultValue: "#cd2e3a",
    },
    {
        name: "raspberry",
        label: "Raspberry",
        description: "The Notes page: toolbar, search box and the selected category filter.",
        group: "accents",
        defaultValue: "#b81272",
    },
    {
        name: "fuchsia",
        label: "Fuchsia",
        description: "Not used anywhere yet.",
        group: "accents",
        defaultValue: "#c81557",
    },
    {
        name: "magenta",
        label: "Magenta",
        description: "Main buttons on Notes, Engine and Review, and the glow on focused boxes.",
        group: "accents",
        defaultValue: "#a02489",
    },
    {
        name: "amethyst",
        label: "Amethyst",
        description: "Header links and main buttons (through Primary), some search box borders.",
        group: "accents",
        defaultValue: "#7e3599",
    },
    {
        name: "indigo",
        label: "Indigo",
        description: "Toolbars and search boxes on Categories, Daily Notes and Resources.",
        group: "accents",
        defaultValue: "#5340a1",
    },
    {
        name: "blue",
        label: "Blue",
        description: "Categories and Daily Notes cards, selected items, the Home page button.",
        group: "accents",
        defaultValue: "#0047a0",
    },
    {
        name: "okay",
        label: "Green",
        description: "Success messages, finished states and review counts.",
        group: "accents",
        defaultValue: "#31ab41",
    },
    {
        name: "red-hover",
        label: "Red hover",
        description: "Red buttons under the mouse; also Engine error text and learning counts.",
        group: "hovers",
        defaultValue: "#cf535d",
    },
    {
        name: "raspberry-hover",
        label: "Raspberry hover",
        description: "One Notes control under the mouse.",
        group: "hovers",
        defaultValue: "#cc3e72",
    },
    {
        name: "fuchsia-hover",
        label: "Fuchsia hover",
        description: "Not used anywhere yet.",
        group: "hovers",
        defaultValue: "#b93180",
    },
    {
        name: "magenta-hover",
        label: "Magenta hover",
        description: "Magenta buttons under the mouse.",
        group: "hovers",
        defaultValue: "#a24190",
    },
    {
        name: "amethyst-hover",
        label: "Amethyst hover",
        description: "Header links and main buttons under the mouse.",
        group: "hovers",
        defaultValue: "#854a9b",
    },
    {
        name: "indigo-hover",
        label: "Indigo hover",
        description: "Buttons in the controls bar under the mouse.",
        group: "hovers",
        defaultValue: "#6f62a4",
    },
    {
        name: "blue-hover",
        label: "Blue hover",
        description: "Blue buttons under the mouse.",
        group: "hovers",
        defaultValue: "#2d5f9d",
    },
    {
        name: "primary",
        label: "Primary",
        description: "Header links, main buttons in modals, focus outlines.",
        group: "roles",
        defaultValue: "#7e3599",
        followsColor: "amethyst",
    },
    {
        name: "secondary",
        label: "Secondary",
        description: "Buttons in the controls bar under a page title.",
        group: "roles",
        defaultValue: "#5340a1",
        followsColor: "indigo",
    },
    {
        name: "tertiary",
        label: "Tertiary",
        description: "Not used anywhere yet.",
        group: "roles",
        defaultValue: "#0047a0",
        followsColor: "blue",
    },
    {
        name: "accent",
        label: "Accent",
        description: "Not used anywhere yet.",
        group: "roles",
        defaultValue: "#a02489",
        followsColor: "magenta",
    },
    {
        name: "highlight",
        label: "Highlight",
        description: "Errors and warnings on Review, the Vocabulary delete button.",
        group: "roles",
        defaultValue: "#cd2e3a",
        followsColor: "red",
    },
];

const THEME_COLORS_BY_NAME = new Map(THEME_COLORS.map((color) => [color.name, color]));

export function isThemeColorName(name: string): boolean {
    return THEME_COLORS_BY_NAME.has(name);
}

/* The color a variable shows right now: your override, else what it follows, else the default. */
export function resolveThemeColor(name: string, overrides: Record<string, string>): string {
    const override = overrides[name];

    if (override) {
        return override;
    }

    const color = THEME_COLORS_BY_NAME.get(name);

    if (!color) {
        return "#000000";
    }

    return color.followsColor ? resolveThemeColor(color.followsColor, overrides) : color.defaultValue;
}

/* Turns "#ABC", "abc" or "#aabbcc" into "#aabbcc"; anything else into null. */
export function normalizeHexColor(input: string): string | null {
    const trimmed = input.trim().replace(/^#/, "").toLowerCase();

    if (/^[0-9a-f]{6}$/.test(trimmed)) {
        return `#${trimmed}`;
    }

    if (/^[0-9a-f]{3}$/.test(trimmed)) {
        return `#${trimmed.split("").map((digit) => digit + digit).join("")}`;
    }

    return null;
}
