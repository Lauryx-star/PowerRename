import { open } from "@tauri-apps/plugin-dialog";
import { invoke } from "@tauri-apps/api/core";
import { Document, Page } from "react-pdf";
import { useEffect, useMemo, useRef, useState } from "react";

type FileEntry = {
    name: string;
    path: string;
    kind: "pdf" | "image";
    ext: string;
};

function normalizeFilenameKeepExt(originalName: string, userInput: string) {
    const trimmed = userInput.trim().replace(/\s+/g, "_");
    if (!trimmed) return "";

    const lastDot = originalName.lastIndexOf(".");
    const ext = lastDot > 0 ? originalName.slice(lastDot) : ""; // ".pdf" / ".png" / ""

    const base = trimmed.includes(".") ? trimmed.split(".")[0] : trimmed;

    return `${base}${ext}`;
}

function selectNameWithoutExtension(input: HTMLInputElement) {
    const v = input.value ?? "";
    const lower = v.toLowerCase();

    const lastDot = lower.lastIndexOf(".");
    if (lastDot > 0) {
        input.setSelectionRange(0, lastDot);
    } else {
        input.select();
    }
}

export default function App() {
    const [dir, setDir] = useState<string>("");
    const [files, setFiles] = useState<FileEntry[]>([]);
    const [selected, setSelected] = useState<FileEntry | null>(null);

    const [pdfBytes, setPdfBytes] = useState<number[] | null>(null);
    const [numPages, setNumPages] = useState<number>(0);

    // Rename workflow
    const [isRenaming, setIsRenaming] = useState<boolean>(false);
    const [renameValue, setRenameValue] = useState<string>("");
    const renameInputRef = useRef<HTMLInputElement | null>(null);

    const [imageUrl, setImageUrl] = useState<string | null>(null);

    const scale = 1.2;

    const pdfFile = useMemo(() => {
        if (!pdfBytes) return null;
        return { data: new Uint8Array(pdfBytes) };
    }, [pdfBytes]);

    async function loadAndSelect(entry: FileEntry | null) {
        setSelected(entry);

        // Cleanup pdf
        setNumPages(0);
        setPdfBytes(null);

        // Image cleanup
        setImageUrl((prev) => {
            if (prev) URL.revokeObjectURL(prev);
            return null;
        });

        setIsRenaming(false);
        setRenameValue(entry?.name ?? "");

        if (!entry) return;

        try {
            const bytes = await invoke<number[]>("read_file_bytes", { path: entry.path });

            if (entry.kind === "pdf") {
                setPdfBytes(bytes);
                return;
            }

            if (entry.kind === "image") {
                const u8 = new Uint8Array(bytes);
                const mime =
                    entry.ext === "png" ? "image/png" :
                        entry.ext === "jpg" || entry.ext === "jpeg" ? "image/jpeg" :
                            entry.ext === "webp" ? "image/webp" :
                                entry.ext === "gif" ? "image/gif" :
                                    "application/octet-stream";

                const blob = new Blob([u8], { type: mime });
                const url = URL.createObjectURL(blob);
                setImageUrl(url);
            }
        } catch (e) {
            console.error(e);
            setPdfBytes(null);
        }
    }

    async function pickFolder() {
        const picked = await open({ directory: true, multiple: false });
        if (!picked || Array.isArray(picked)) return;

        setDir(picked);

        const pdfs = await invoke<FileEntry[]>("list_files", { dir: picked });
        // optional: sort by name
        pdfs.sort((a, b) => a.name.localeCompare(b.name));

        setFiles(pdfs);

        const first = pdfs[0] ?? null;
        await loadAndSelect(first);
    }

    function beginRename() {
        if (!selected) return;
        setIsRenaming(true);
        setRenameValue(selected.name);

        // Fokus/Select nach dem Render
        setTimeout(() => {
            const el = renameInputRef.current;
            if (!el) return;
            el.focus();
            selectNameWithoutExtension(el);
        }, 0);
    }

    function cancelRename() {
        setIsRenaming(false);
        setRenameValue(selected?.name ?? "");
    }

    async function commitRename() {
        if (!selected) return;

        const newName = normalizeFilenameKeepExt(selected.name, renameValue);
        if (!newName) return;

        // wenn gleich, einfach schließen
        if (newName === selected.name) {
            setIsRenaming(false);
            return;
        }

        const oldPath = selected.path;

        try {
            const newPath = await invoke<string>("rename_file", {
                oldPath,
                newName,
            });

            // Liste updaten + sortieren
            const updated = files
                .map((f) => (f.path === oldPath ? { ...f, name: newName, path: newPath } : f))
                .sort((a, b) => a.name.localeCompare(b.name));

            setFiles(updated);

            // neuen Index finden
            const newIdx = updated.findIndex((f) => f.path === newPath);
            const newSelected = updated[newIdx] ?? null;

            setIsRenaming(false);

            // direkt neu selektieren (lädt preview neu)
            await loadAndSelect(newSelected);

            // Auto-next: direkt nächste Datei auswählen (wenn vorhanden)
            const next = updated[newIdx + 1] ?? null;
            if (next) {
                await loadAndSelect(next);

                // 🔥 sofort wieder Rename starten (Conveyor Belt Mode)
                setTimeout(() => {
                    beginRename();
                }, 0);
            }
        } catch (e) {
            console.error(e);
            // Quick & dirty: später Toast
            alert(String(e));
        }
    }

    // Keyboard workflow: ↑ ↓, F2
    useEffect(() => {
        function onKeyDown(e: KeyboardEvent) {
            if (!selected) return;

            // Wenn Rename-Input aktiv ist, sollen Enter/Esc dort wirken
            const typingInRename = document.activeElement === renameInputRef.current;
            if (typingInRename) return;

            if (e.key === "F2") {
                e.preventDefault();
                beginRename();
                return;
            }

            if (e.key === "ArrowDown" || e.key === "ArrowUp") {
                e.preventDefault();
                const idx = files.findIndex((f) => f.path === selected.path);
                const nextIdx = e.key === "ArrowDown" ? idx + 1 : idx - 1;
                const next = files[nextIdx];
                if (next) loadAndSelect(next);
            }
        }

        window.addEventListener("keydown", onKeyDown);
        return () => window.removeEventListener("keydown", onKeyDown);
    }, [files, selected]); // eslint-disable-line react-hooks/exhaustive-deps

    // Wenn selection sich ändert: renameValue synchron halten (für Footer/Buttons)
    useEffect(() => {
        setRenameValue(selected?.name ?? "");
    }, [selected]);

    return (
        <div className="app-container">
            {/* MAIN */}
            <div className="main-content">
                <div className="sidebar">
                    <button onClick={pickFolder}>Ordner wählen</button>

                    <div className="dir-info">{dir || "Kein Ordner gewählt"}</div>

                    <div className="file-list-container">
                        {files.length === 0 ? (
                            <div className="empty-message">Keine PDFs oder Bilder gefunden.</div>
                        ) : (
                            <ul className="file-list">
                                {files.map((f) => (
                                    <li key={f.path}>
                                        <button
                                            onClick={() => loadAndSelect(f)}
                                            className={`file-item-button ${selected?.path === f.path ? "selected" : ""}`}
                                        >
                                            {f.name}
                                        </button>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </div>
                </div>

                <div className="content-area">
                    {/* Rename bar */}
                    <div style={{ display: "flex", gap: 8, alignItems: "center", marginBottom: 12 }}>
                        {!isRenaming ? (
                            <>
                                <div style={{ fontWeight: 600 }}>
                                    {selected ? selected.name : "Keine Datei ausgewählt"}
                                </div>
                                <button disabled={!selected} onClick={beginRename}>
                                    Umbenennen (F2)
                                </button>
                            </>
                        ) : (
                            <>
                                <input
                                    ref={renameInputRef}
                                    value={renameValue}
                                    onChange={(e) => setRenameValue(e.target.value)}
                                    onKeyDown={(e) => {
                                        if (e.key === "Enter") {
                                            e.preventDefault();
                                            commitRename();
                                        }
                                        if (e.key === "Escape") {
                                            e.preventDefault();
                                            cancelRename();
                                        }
                                    }}
                                    style={{ flex: 1 }}
                                />
                                <button onClick={commitRename}>Speichern (Enter)</button>
                                <button onClick={cancelRename}>Abbrechen (Esc)</button>
                            </>
                        )}
                    </div>

                    {/* Document Preview */}
                    { selected?.kind === "pdf" && pdfFile ? (
                        <Document
                            file={pdfFile}
                            onLoadSuccess={({ numPages }) => setNumPages(numPages)}
                            loading={<div className="empty-message">Lade PDF…</div>}
                            error={<div style={{ color: "crimson" }}>PDF konnte nicht geladen werden.</div>}
                        >
                            {Array.from({ length: numPages }, (_, i) => (
                                <div
                                    key={`wrap_${i + 1}`}
                                    style={{ display: "flex", justifyContent: "center", padding: "16px 0" }}
                                >
                                    <div
                                        style={{
                                            background: "white",
                                            padding: 8,
                                            borderRadius: 10,
                                            boxShadow: "0 6px 18px rgba(0,0,0,0.12)",
                                            border: "1px solid rgba(0,0,0,0.08)",
                                        }}
                                    >
                                        <Page
                                            pageNumber={i + 1}
                                            scale={scale}
                                            renderAnnotationLayer={false}
                                            renderTextLayer={false}
                                        />
                                    </div>
                                </div>
                            ))}
                        </Document>
                    ) : selected?.kind === "image" && imageUrl ? (
                        <div className="image-preview">
                            <img
                                src={imageUrl}
                                alt={selected.name}
                                style={{ maxWidth: "100%", maxHeight: "calc(100vh - 140px", objectFit: "contain" }}
                                />
                        </div>
                        )
                        : (
                        <div className="empty-message">{selected ? "Lade Vorschau…" : "Keine Datei ausgewählt"}</div>
                    )}
                </div>
            </div>

            {/* FOOTER */}
            <footer className="app-footer" title={selected?.path}>
                {selected ? (
                    <>
                        Aktuelle Datei: <span className="current-path">{selected.path}</span>
                    </>
                ) : (
                    "Keine Datei ausgewählt"
                )}
            </footer>
        </div>
    );
}
