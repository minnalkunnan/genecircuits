import { benchFileName, benchProject, isBenchFile, readBenchProject } from "../saveBench";
import { PRESETS } from "../presets";

const savedFile = (cons = PRESETS.andgate.make()) => JSON.parse(JSON.stringify(benchProject("My AND gate", "andgate", 20, cons)));

describe("saving a Brick Bench project", () => {
    test("the saved project keeps every gene with its coefficients", () => {
        const cons = PRESETS.andgate.make();
        const saved = savedFile(cons);
        expect(saved).toMatchObject({ format: "brick-bench", version: 1, projectName: "My AND gate", preset: "andgate", simulationLength: 20 });
        expect(saved.constructs).toEqual(cons);
    });

    test("the file is named after the project, with a fallback", () => {
        expect(benchFileName("Repressilator run")).toBe("Repressilator run.json");
        expect(benchFileName("   ")).toBe("circuit.json");
    });
});

describe("opening a Brick Bench project", () => {
    test("a saved file reads back to the same project", () => {
        const cons = PRESETS.repressilator.make();
        expect(readBenchProject(savedFile(cons))).toEqual(benchProject("My AND gate", "andgate", 20, cons));
    });

    test("only Brick Bench files are recognised as such", () => {
        expect(isBenchFile(savedFile())).toBe(true);
        expect(isBenchFile({ circuitSettings: {}, nodes: [], edges: [] })).toBe(false);
        expect(isBenchFile(null)).toBe(false);
    });

    test("damaged files are refused with a reason", () => {
        const noCoefficient = savedFile();
        delete noCoefficient.constructs[0].beta;
        expect(readBenchProject(noCoefficient)).toBe("Invalid file: gene 1 is missing coefficient beta.");

        const badPart = savedFile();
        badPart.constructs[2].parts[0].L = "Z";
        expect(readBenchProject(badPart)).toBe("Invalid file: in gene 3, a op part has an unknown letter.");

        const noGenes = { ...savedFile(), constructs: "none" };
        expect(readBenchProject(noGenes)).toBe("Invalid file: constructs must be a list.");
    });
});
