import { Construct, LETTERS, Part } from "./parts";

/** Window event the top ribbon fires when Save is pressed in Brick Bench mode. */
export const BENCH_SAVE_EVENT = "benchSave";
export type BenchSaveDetail = { projectName: string };

/** Window event the Open dialog fires with a validated Brick Bench project. */
export const BENCH_LOAD_EVENT = "benchLoad";

export type BenchProject = {
    format: "brick-bench";
    version: 1;
    projectName: string;
    preset: string;
    simulationLength: number;
    constructs: Construct[];
};

export function benchProject(projectName: string, preset: string, T: number, cons: Construct[]): BenchProject {
    return { format: "brick-bench", version: 1, projectName, preset, simulationLength: T, constructs: cons };
}

export function benchFileName(projectName: string): string {
    return `${projectName.trim() || "circuit"}.json`;
}

/** True when a parsed file was saved from Brick Bench rather than the canvas builder. */
export function isBenchFile(data: unknown): boolean {
    return typeof data === "object" && data !== null && (data as { format?: unknown }).format === "brick-bench";
}

const num = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const COEFFICIENTS = ["gamma", "beta", "init", "basal", "K", "n"] as const;

function partError(p: unknown): string | null {
    if (typeof p !== "object" || p === null) return "a part is not an object";
    const part = p as Record<string, unknown>;
    if (!num(part.id)) return "a part is missing its id";
    switch (part.t) {
        case "prom":
            return null;
        case "op":
        case "dbd":
            return LETTERS.includes(part.L as never) ? null : `a ${part.t} part has an unknown letter`;
        case "dom":
            return part.pol === "act" || part.pol === "rep" ? null : "an effector domain is neither act nor rep";
        case "fp":
            return typeof part.name === "string" && typeof part.color === "string" ? null : "a fluorophore is missing its name or color";
        default:
            return `unknown part type "${String(part.t)}"`;
    }
}

/** The project in a parsed Brick Bench file, or a message saying why it can't be loaded. */
export function readBenchProject(data: unknown): BenchProject | string {
    if (!isBenchFile(data)) return "Invalid file: not a Brick Bench project.";
    const d = data as Record<string, unknown>;
    if (d.version !== 1) return `Invalid file: unsupported Brick Bench version ${String(d.version)}.`;
    if (!num(d.simulationLength) || d.simulationLength <= 0) return "Invalid file: simulationLength must be a positive number.";
    if (!Array.isArray(d.constructs)) return "Invalid file: constructs must be a list.";
    for (const [i, c] of (d.constructs as unknown[]).entries()) {
        const where = `gene ${i + 1}`;
        if (typeof c !== "object" || c === null) return `Invalid file: ${where} is not an object.`;
        const con = c as Record<string, unknown>;
        if (!num(con.id)) return `Invalid file: ${where} is missing its id.`;
        if (!Array.isArray(con.parts) || con.parts.length === 0) return `Invalid file: ${where} has no parts.`;
        for (const p of con.parts) {
            const err = partError(p);
            if (err) return `Invalid file: in ${where}, ${err}.`;
        }
        for (const k of COEFFICIENTS) if (!num(con[k])) return `Invalid file: ${where} is missing coefficient ${k}.`;
        if (con.name !== undefined && typeof con.name !== "string") return `Invalid file: ${where} has a non-text name.`;
    }
    return {
        format: "brick-bench",
        version: 1,
        projectName: typeof d.projectName === "string" ? d.projectName : "",
        preset: typeof d.preset === "string" ? d.preset : "blank",
        simulationLength: d.simulationLength,
        constructs: (d.constructs as Construct[]).map((c) => ({ ...c, parts: c.parts.map((p) => ({ ...p }) as Part) })),
    };
}
