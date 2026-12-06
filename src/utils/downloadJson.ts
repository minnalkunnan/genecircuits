/**
 * Saves data as a pretty-printed .json file.
 *
 * The link is attached to the page and its URL is released a moment after the
 * click: some browsers (Safari, older Firefox) cancel a download whose link is
 * detached or whose URL is revoked immediately.
 */
export function downloadJson(fileName: string, data: unknown): void {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = fileName;
    a.style.display = "none";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
}
