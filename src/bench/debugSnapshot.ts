import { Analysis } from "./analyse";

export type ChatRole = "student" | "advanced" | "researcher";

export type SimSeries = { names: string[]; time: number[]; values: number[][] };

export type TraceShape = "flat" | "rising" | "falling" | "oscillating" | "settles";

export type TraceReading = {
    name: string;
    values: number[];
    start: number;
    end: number;
    min: number;
    max: number;
    peaks: number;
    shape: TraceShape;
};

export type DebugContext = {
    genes: { name: string; gap: string | null; n: number; K: number; init: number; gamma: number }[];
    wiring: string[];
    summary: string;
    notes: string[];
    simError: string | null;
    traces: TraceReading[];
};

function downsample(values: number[], count: number): number[] {
    if (values.length <= count) return values;
    const out: number[] = [];
    for (let i = 0; i < count; i++) out.push(values[Math.round((i * (values.length - 1)) / (count - 1))]);
    return out;
}

export function readTrace(name: string, values: number[]): TraceReading {
    const sample = downsample(values, 40);
    const start = sample[0] ?? 0;
    const end = sample[sample.length - 1] ?? 0;
    const min = sample.length ? Math.min(...sample) : 0;
    const max = sample.length ? Math.max(...sample) : 0;
    const span = max - min;
    let peaks = 0;
    for (let i = 1; i < sample.length - 1; i++) {
        if (sample[i] > sample[i - 1] && sample[i] > sample[i + 1] && sample[i] > min + span * 0.25) peaks++;
    }
    const scale = Math.max(Math.abs(max), Math.abs(min), 1);
    let shape: TraceShape;
    if (span < Math.max(0.02, scale * 0.02)) shape = "flat";
    else if (peaks >= 2) shape = "oscillating";
    else if (end - start > span * 0.5) shape = "rising";
    else if (start - end > span * 0.5) shape = "falling";
    else shape = "settles";
    return { name, values, start, end, min, max, peaks, shape };
}

export function buildDebugContext(an: Analysis, sim: SimSeries | null, simError: string | null): DebugContext {
    const byId = new Map(an.info.map((x) => [x.c.id, x]));
    const genes = an.info.map((x) => ({
        name: x.full,
        gap: x.gap,
        n: x.c.n,
        K: x.c.K,
        init: x.c.init,
        gamma: x.c.gamma,
    }));
    const wiring = an.edges.map((e) => {
        const source = byId.get(e.s)?.full ?? `gene ${e.s}`;
        const target = byId.get(e.t)?.full ?? `gene ${e.t}`;
        const verb = e.pol === "rep" ? "represses" : "activates";
        const copies = e.mult > 1 ? ` (${e.mult} operator copies)` : "";
        return `${source} ${verb} ${target} at operator ${e.letter}${copies}`;
    });
    const traces = sim
        ? sim.names.map((name, index) => readTrace(name, sim.values.map((row) => row[index] ?? 0)))
        : [];
    return { genes, wiring, summary: an.main, notes: an.notes.map((n) => n.text), simError, traces };
}

/** Student-facing wording. Never pass through HTTP paths, status codes, or tracebacks. */
export function plainSimError(message: string): string {
    if (/isn't running|didn't finish/.test(message)) return message;
    if (/failed to fetch|network|econnrefused|could not reach|not reachable/i.test(message)) {
        return "The simulator isn't running, so there's no graph yet.";
    }
    return "The simulation didn't finish, so there's no graph yet.";
}

function traceLine(trace: TraceReading): string {
    return `${trace.name}: start ${trace.start.toFixed(2)}, end ${trace.end.toFixed(2)}, min ${trace.min.toFixed(2)}, max ${trace.max.toFixed(2)}, ${trace.peaks} peaks — ${trace.shape}`;
}

export function formatSnapshot(ctx: DebugContext): string {
    const genes = ctx.genes.length
        ? ctx.genes.map((g, i) => `${i + 1}. ${g.name} — ${g.gap ? `incomplete: ${g.gap}` : "complete"} — n=${g.n} K=${g.K} init=${g.init} loss=${g.gamma}`).join("\n")
        : "(empty)";
    const wiring = ctx.wiring.length ? ctx.wiring.map((w) => `- ${w}`).join("\n") : "- nothing is wired";
    const notes = ctx.notes.length ? ctx.notes.map((n) => `- ${n}`).join("\n") : "- none";
    let trace = "Last run: not run";
    if (ctx.simError) trace = plainSimError(ctx.simError);
    else if (ctx.traces.length) trace = ctx.traces.map(traceLine).join("\n");
    return `Genes (${ctx.genes.length}):\n${genes}\nWiring:\n${wiring}\nSummary: ${ctx.summary}\nNotes:\n${notes}\nTrace:\n${trace}`;
}

function gapSentence(ctx: DebugContext): string {
    const gaps = ctx.genes.filter((g) => g.gap);
    if (!gaps.length) return "";
    return gaps.map((g) => `${g.name} is unfinished: ${g.gap}.`).join(" ");
}

function traceSentence(ctx: DebugContext): string {
    if (ctx.simError) return plainSimError(ctx.simError);
    if (!ctx.traces.length) return "Press Play to draw the graph, then ask again.";
    return ctx.traces.map((t) => `${t.name} is ${t.shape} (${t.peaks} peaks, ${t.min.toFixed(2)} to ${t.max.toFixed(2)}).`).join(" ");
}

const HOW_TO = "Drag a part from the left onto a gene, or tap it to add it to the selected gene. The order is operator, then promoter, then a fluorophore or a DNA-binding domain followed by + or −. Press Play to see the trace.";

export function localDebugReply(question: string, ctx: DebugContext, role: ChatRole): string {
    if (!ctx.genes.length) return "The bench is empty. Drag an operator or a promoter in to start a gene, then ask again.";
    const q = question.toLowerCase();
    const gaps = gapSentence(ctx);
    const lines: string[] = [];
    if (/\bhow\b|use this|help me|get started|what do i|tutorial/.test(q)) {
        lines.push(HOW_TO);
    } else if (/unfinished|incomplete|missing part|not finished/.test(q)) {
        lines.push(gaps
            ? `${gaps} Add the missing part and that note goes away.`
            : "Every gene on the bench is complete. A gene is unfinished only when it is missing a promoter, a coding sequence, or an effector after the DNA-binding domain.");
    } else if (/oscill|clock|cycle|period/.test(q)) {
        lines.push(ctx.summary);
        const hill = ctx.notes.find((n) => /hill/i.test(n));
        if (hill) lines.push(hill);
        else if (/oscillation is possible/i.test(ctx.summary)) lines.push(ctx.traces.length ? traceSentence(ctx) : "Press Play to see whether the trace actually cycles.");
        else if (gaps) lines.push(gaps);
    } else if (/wire|connect|arrow|regulat/.test(q)) {
        lines.push(ctx.wiring.length
            ? ctx.wiring.slice(0, 4).join(". ") + "."
            : "Nothing is wired yet. A transcription factor connects only when its DNA-binding letter matches an operator on a gene.");
    } else if (/graph|trace|plot|curve|concentr|simul|press play|\bplay\b/.test(q)) {
        lines.push(traceSentence(ctx));
    } else {
        lines.push(ctx.summary);
        if (gaps) lines.push(gaps);
        else if (ctx.notes[0]) lines.push(ctx.notes[0]);
    }
    if (role === "researcher") {
        const extra = ctx.notes.filter((n) => !lines.includes(n)).slice(0, 2);
        lines.push(...extra);
    }
    if (role !== "student" && /oscill|hill|\bn\b|param/.test(q)) {
        lines.push(ctx.genes.map((g) => `${g.name} n=${g.n} K=${g.K}`).join("; ") + ".");
    }
    return lines.filter(Boolean).join(" ");
}
