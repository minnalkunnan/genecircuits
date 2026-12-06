import {
    Dialog,
    Flex,
    Box,
    Text,
    Button,
} from "@radix-ui/themes";
import {
    Upload,
    Import,
} from "lucide-react";
import React, { useState } from "react";
import { validateProjectJson } from "../utils";
import { useAlert } from "../components/Alerts/AlertProvider";
import { useWindowStateContext } from "../hooks";
import { BENCH_LOAD_EVENT, isBenchFile, readBenchProject } from "../bench/saveBench";

interface ImportWindowProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
}

export default function ImportWindow({ open, onOpenChange }: ImportWindowProps) {
    const [dragActive, setDragActive] = useState(false);
    const [selectedFile, setSelectedFile] = useState<File | null>(null);
    const { showAlert } = useAlert();
    const { setCircuitSettings } = useWindowStateContext();

    const handleCircuitImport = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;
        setSelectedFile(file);
    };

    const processFile = (file: File) => {
        const reader = new FileReader();
        reader.onload = (event) => {
            try {
            const result = JSON.parse(event.target?.result as string);
            if (isBenchFile(result)) {
                const project = readBenchProject(result);
                if (typeof project === "string") {
                    showAlert(project);
                    return;
                }
                setCircuitSettings((prev) => ({ ...prev, projectName: project.projectName || prev.projectName }));
                window.dispatchEvent(new CustomEvent(BENCH_LOAD_EVENT, { detail: project }));
                setSelectedFile(null);
                return;
            }
            const errorMessage = validateProjectJson(result);
            if (errorMessage) {
                showAlert(errorMessage);
                return;
            }
        
            const { circuitSettings, nodes, edges, proteins, hillCoefficients } = result;
            window.dispatchEvent(
                new CustomEvent("circuitImport", {
                detail: { circuitSettings, nodes, edges, proteins, hillCoefficients }
                })
            );
            setSelectedFile(null);
            } catch (err) {
            console.error("Error parsing file:", err);
            showAlert("Failed to parse JSON file.");
            }
        };
        reader.readAsText(file);
    };

    const handleSelectImport = () => {
        if (selectedFile) processFile(selectedFile);
    };

    const handleDrag = (e: React.DragEvent) => {
        e.preventDefault();
        e.stopPropagation();
        setDragActive(e.type === "dragenter" || e.type === "dragover");
    };

    const handleDrop = (e: React.DragEvent) => {
        e.preventDefault();
        e.stopPropagation();
        setDragActive(false);
        if (e.dataTransfer.files && e.dataTransfer.files[0]) {
            const file = e.dataTransfer.files[0];
            setSelectedFile(file);
        }
    };

    // Closing the dialog drops any file that was chosen but not imported
    const handleOpenChange = (next: boolean) => {
        if (!next) {
            setSelectedFile(null);
            setDragActive(false);
        }
        onOpenChange(next);
    };

    return (
        <Dialog.Root open={open} onOpenChange={handleOpenChange}>
            <Dialog.Content maxWidth="480px" style={{ padding: "2em" }}>
                <Flex direction="column" mb="4">
                    <Dialog.Title>Open Project</Dialog.Title>
                    <Dialog.Description>
                        Open a project (.json file) saved from this app.
                    </Dialog.Description>
                </Flex>

                <Flex direction="column" gap="4">
                    <Box
                        onDragEnter={handleDrag}
                        onDragOver={handleDrag}
                        onDragLeave={handleDrag}
                        onDrop={handleDrop}
                        style={{
                            border: `dashed 1px ${dragActive ? "var(--accent-9)" : "var(--gray-a7)"}`,
                            borderRadius: "12px",
                            padding: "56px 24px",
                            transition: "all 0.2s ease",
                            backgroundColor: dragActive ? "var(--accent-a3)" : "var(--gray-a2)"
                        }}
                    >
                        <Flex direction="column" align="center" justify="center" gap="3">
                            <Box
                                style={{
                                    backgroundColor: "var(--gray-a3)",
                                    borderRadius: "50%",
                                    padding: "12px",
                                    display: "flex",
                                    alignItems: "center",
                                    justifyContent: "center"
                                }}
                            >
                                <Upload width="24px" height="24px" color={selectedFile ? "var(--accent-9)" : "var(--gray-9)"} />
                            </Box>

                            {selectedFile && (
                                <Flex direction="column" align="center" gap="1">
                                    <Text size="3" weight="medium" color="green">
                                        {selectedFile.name}
                                    </Text>
                                    <Text size="1" color="gray">
                                        {selectedFile.size > 100000
                                            ? `${(selectedFile.size / 1024 / 1024).toFixed(2)} MB`
                                            : `${(selectedFile.size / 1024).toFixed(2)} KB`}
                                    </Text>
                                </Flex>
                            )}

                            <Flex direction="column" align="center" gap="1">
                                <Flex align="center" gap="1">
                                    <label
                                        htmlFor="file-upload"
                                        style={{
                                            cursor: "pointer",
                                            color: "var(--accent-9)",
                                            fontWeight: "500"
                                        }}
                                    >
                                        {selectedFile ? "Choose a different file" : "Choose file"}
                                        <input
                                            id="file-upload"
                                            name="file-upload"
                                            type="file"
                                            className="sr-only"
                                            accept=".json"
                                            onChange={handleCircuitImport}
                                            style={{ display: "none" }}
                                        />
                                    </label>
                                    {!selectedFile && <Text size="2" color="gray">or drag and drop</Text>}
                                </Flex>
                                {!selectedFile && <Text size="1" color="gray">Supports .json files up to 10MB</Text>}
                            </Flex>
                        </Flex>
                    </Box>

                    <Flex justify="end" gap="3">
                        <Dialog.Close>
                            <Button variant="soft" color="gray" size="3">Cancel</Button>
                        </Dialog.Close>
                        <Dialog.Close>
                            <Button variant="solid" size="3" disabled={!selectedFile} onClick={handleSelectImport}>
                                <Import size={16} />
                                Open
                            </Button>
                        </Dialog.Close>
                    </Flex>
                </Flex>
            </Dialog.Content>
        </Dialog.Root>
    );
}
