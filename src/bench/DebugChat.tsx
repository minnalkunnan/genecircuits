import { FormEvent, useEffect, useRef, useState } from "react";
import { ChatRole, DebugContext, localDebugReply } from "./debugSnapshot";

const INK = "var(--bb-ink)";
const MUT = "var(--bb-mut)";
const PANEL = "var(--bb-panel)";
const FIELD = "var(--bb-field)";
const LINE = "var(--bb-line)";
const GO = "var(--bb-go)";

const PROMPTS = [
    "Why is this gene unfinished?",
    "Why isn't this wired?",
    "Why won't this oscillate?",
    "What does the graph show?",
];

const ROLES: { id: ChatRole; label: string }[] = [
    { id: "student", label: "Student" },
    { id: "advanced", label: "Advanced" },
    { id: "researcher", label: "Researcher" },
];

type Msg = { role: "user" | "assistant"; text: string };

/**
 * Model hook. The committed bench answers from the circuit on screen.
 * Replace this body with a fetch to wire a model up for a demo.
 */
async function askModel(_role: ChatRole, _snapshot: string, _messages: Msg[]): Promise<string | null> {
    return null;
}

export default function DebugChat({ context }: { context: DebugContext }) {
    const [open, setOpen] = useState(false);
    const [role, setRole] = useState<ChatRole>("student");
    const [draft, setDraft] = useState("");
    const [busy, setBusy] = useState(false);
    const [messages, setMessages] = useState<Msg[]>([]);
    const scroller = useRef<HTMLDivElement>(null);

    useEffect(() => {
        scroller.current?.scrollTo({ top: scroller.current.scrollHeight });
    }, [messages, open, busy]);

    const send = async (text: string) => {
        const question = text.trim();
        if (!question || busy) return;
        const history = [...messages, { role: "user" as const, text: question }];
        setMessages(history);
        setDraft("");
        setBusy(true);
        const model = await askModel(role, "", history);
        setMessages((cur) => [...cur, { role: "assistant", text: model ?? localDebugReply(question, context, role) }]);
        setBusy(false);
    };

    const onSubmit = (e: FormEvent) => {
        e.preventDefault();
        void send(draft);
    };

    return (
        <div style={{ position: "fixed", left: 16, bottom: 16, zIndex: 70, maxHeight: "calc(100vh - 24px)", display: "flex", flexDirection: "column", alignItems: "flex-start", fontFamily: "inherit" }}>
            {open && (
                <section aria-label="Debug chat" style={{
                    width: "min(380px, calc(100vw - 32px))", height: "min(440px, calc(100vh - 110px))",
                    marginBottom: 10, display: "flex", flexDirection: "column", minHeight: 0, overflow: "hidden",
                    background: PANEL, color: INK, border: `2px solid ${GO}`, borderRadius: 14,
                    boxShadow: "0 18px 48px rgba(0,0,0,.45), 0 0 0 1px rgba(74,222,128,.25)",
                }}>
                    <header style={{ display: "flex", alignItems: "center", gap: 8, padding: "10px 12px", borderBottom: `1px solid ${LINE}` }}>
                        <div style={{ flex: 1 }}>
                            <div style={{ fontSize: 14, fontWeight: 600 }}>Debug</div>
                            <div style={{ fontSize: 11, color: MUT }}>Answers from the bench</div>
                        </div>
                        <select value={role} aria-label="Who is asking" onChange={(e) => setRole(e.target.value as ChatRole)}
                            style={{ background: FIELD, color: INK, border: `1px solid ${LINE}`, borderRadius: 7, padding: "4px 6px", fontSize: 12 }}>
                            {ROLES.map((r) => <option key={r.id} value={r.id}>{r.label}</option>)}
                        </select>
                    </header>
                    <div ref={scroller} style={{ flex: "1 1 auto", minHeight: 0, overflow: "auto", padding: "10px 12px", display: "flex", flexDirection: "column", gap: 8 }}>
                        {messages.length === 0 && (
                            <div style={{ fontSize: 13, lineHeight: 1.45, color: MUT }}>
                                Pick a question below, or type your own. Replies use the genes and the trace on this bench.
                            </div>
                        )}
                        {messages.map((m, i) => (
                            <div key={i} style={{
                                alignSelf: m.role === "user" ? "flex-end" : "flex-start",
                                maxWidth: "92%", background: m.role === "user" ? "var(--bb-on)" : FIELD,
                                border: `1px solid ${LINE}`, borderRadius: 10, padding: "7px 9px", fontSize: 13, lineHeight: 1.4,
                            }}>
                                {m.text}
                            </div>
                        ))}
                    </div>
                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6, padding: "8px 10px 0", flex: "0 0 auto" }}>
                        {PROMPTS.map((p) => (
                            <button key={p} type="button" onClick={() => void send(p)} disabled={busy}
                                style={{ background: FIELD, color: INK, border: `1px solid ${LINE}`, borderRadius: 8, padding: "8px 10px", cursor: "pointer", fontSize: 12, lineHeight: 1.3, textAlign: "left" }}>
                                {p}
                            </button>
                        ))}
                    </div>
                    <form onSubmit={onSubmit} style={{ display: "flex", gap: 6, padding: 10, borderTop: `1px solid ${LINE}`, flex: "0 0 auto" }}>
                        <input value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Ask about this circuit" aria-label="Message"
                            style={{ flex: 1, background: FIELD, color: INK, border: `1px solid ${LINE}`, borderRadius: 8, padding: "8px 10px", fontSize: 13 }} />
                        <button type="submit" disabled={busy || !draft.trim()}
                            style={{ background: GO, color: "var(--bb-go-ink)", border: "none", borderRadius: 8, padding: "8px 12px", fontWeight: 600, cursor: "pointer" }}>
                            Send
                        </button>
                    </form>
                </section>
            )}
            <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open}
                style={{ width: 64, height: 64, borderRadius: 999, border: "2px solid var(--bb-go-ink)", background: GO, color: "var(--bb-go-ink)", fontWeight: 700, cursor: "pointer", boxShadow: "0 10px 24px rgba(0,0,0,.4), 0 0 0 4px rgba(74,222,128,.28)" }}>
                {open ? "Close" : "Debug"}
            </button>
        </div>
    );
}
