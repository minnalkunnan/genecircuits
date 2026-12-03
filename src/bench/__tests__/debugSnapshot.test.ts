import { analyse } from "../analyse";
import { buildDebugContext, formatSnapshot, localDebugReply, readTrace } from "../debugSnapshot";
import { PRESETS } from "../presets";

describe("debug snapshot", () => {
    test("a wave with several peaks is oscillating and a flat line is flat", () => {
        const wave = Array.from({ length: 80 }, (_, i) => Math.sin(i / 4));
        expect(readTrace("GFP", wave).shape).toBe("oscillating");
        expect(readTrace("GFP", Array.from({ length: 20 }, () => 1)).shape).toBe("flat");
        expect(readTrace("GFP", [0, 0.2, 0.5, 0.8, 1]).shape).toBe("rising");
    });

    test("the repressilator snapshot includes the loop and an unrun trace", () => {
        const ctx = buildDebugContext(analyse(PRESETS.repressilator.make()), null, null);
        const text = formatSnapshot(ctx);
        expect(text).toMatch(/oscillation is possible/i);
        expect(text).toMatch(/represses/);
        expect(text).toMatch(/Last run: not run/);
        expect(localDebugReply("Why won't this oscillate?", ctx, "student")).toMatch(/Press Play/);
    });

    test("an empty bench tells the student to add a part", () => {
        const ctx = buildDebugContext(analyse([]), null, null);
        expect(localDebugReply("what is wrong?", ctx, "student")).toMatch(/empty/);
    });

    test("a finished circuit is not described with a server error", () => {
        const ctx = buildDebugContext(analyse(PRESETS.repressilator.make()), null, "HTTP /api/simulate failed with status 500");
        const unfinished = localDebugReply("Why is this gene unfinished?", ctx, "advanced");
        const howto = localDebugReply("How to use this bench", ctx, "student");
        expect(unfinished).toMatch(/complete/);
        expect(unfinished).not.toMatch(/HTTP|api\/simulate|500/);
        expect(howto).toMatch(/Drag a part/);
        expect(howto).not.toMatch(/HTTP|api\/simulate/);
        expect(localDebugReply("What does the graph show?", ctx, "student")).toBe("The simulation didn't finish, so there's no graph yet.");
    });
});
