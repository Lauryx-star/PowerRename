import { Document, Page, Thumbnail } from "react-pdf";
import { useEffect, useRef, useState } from "react";

const PAGE_SCALE = 1.2;
const THUMBNAIL_WIDTH = 96;

type ThumbnailItemProps = {
    pageNumber: number;
    active: boolean;
    onSelect: (pageNumber: number) => void;
};

function ThumbnailItem({ pageNumber, active, onSelect }: ThumbnailItemProps) {
    const ref = useRef<HTMLLIElement | null>(null);
    const [visible, setVisible] = useState<boolean>(false);

    // Only render a thumbnail once it comes near the visible part of the list
    useEffect(() => {
        const el = ref.current;
        if (!el || visible) return;

        const observer = new IntersectionObserver(
            (entries) => {
                if (entries.some((entry) => entry.isIntersecting)) setVisible(true);
            },
            { root: el.closest(".thumbnail-list"), rootMargin: "300px 0px" },
        );
        observer.observe(el);
        return () => observer.disconnect();
    }, [visible]);

    // Keep the current page's thumbnail in view
    useEffect(() => {
        if (active) ref.current?.scrollIntoView({ block: "nearest" });
    }, [active]);

    const placeholder = <div className="thumbnail-placeholder" />;

    return (
        <li
            ref={ref}
            className={`thumbnail-item ${active ? "active" : ""}`}
            aria-current={active ? "page" : undefined}
        >
            {visible ? (
                <Thumbnail
                    pageNumber={pageNumber}
                    width={THUMBNAIL_WIDTH}
                    loading={placeholder}
                    onItemClick={() => onSelect(pageNumber)}
                />
            ) : (
                placeholder
            )}
            <div className="thumbnail-number">{pageNumber}</div>
        </li>
    );
}

export default function PdfPreview({ file }: { file: { data: Uint8Array } }) {
    const [numPages, setNumPages] = useState<number>(0);
    const [currentPage, setCurrentPage] = useState<number>(1);
    // Its direct children are the page wrappers, in page order
    const scrollRef = useRef<HTMLDivElement | null>(null);

    // The current page is the one at the vertical middle of the visible area
    function updateCurrentPage() {
        const el = scrollRef.current;
        if (!el) return;

        // The last page may be too short to ever reach the middle
        const atEnd = el.scrollTop > 0 && el.scrollTop + el.clientHeight >= el.scrollHeight - 1;
        if (atEnd) {
            setCurrentPage(numPages);
            return;
        }

        const middle = el.getBoundingClientRect().top + el.clientHeight / 2;
        const next = Array.from(el.children).findIndex(
            (page) => page.getBoundingClientRect().bottom > middle,
        );
        if (next >= 0) setCurrentPage(next + 1);
    }

    function goToPage(pageNumber: number) {
        const el = scrollRef.current;
        const page = el?.children[pageNumber - 1];
        if (!el || !page) return;
        el.scrollTop += page.getBoundingClientRect().top - el.getBoundingClientRect().top;
    }

    const pageNumbers = Array.from({ length: numPages }, (_, i) => i + 1);

    return (
        <Document
            className="pdf-document"
            file={file}
            onLoadSuccess={({ numPages }) => setNumPages(numPages)}
            loading={<div className="preview-area empty-message">Loading PDF…</div>}
            error={<div className="preview-area" style={{ color: "crimson" }}>PDF could not be loaded.</div>}
        >
            <div className="preview-area" ref={scrollRef} onScroll={updateCurrentPage}>
                {pageNumbers.map((pageNumber) => (
                    <div key={pageNumber} style={{ display: "flex", padding: "16px 0" }}>
                        <div
                            style={{
                                // Unlike justify-content, this keeps the left edge reachable when the page is too wide
                                margin: "0 auto",
                                background: "white",
                                padding: 8,
                                borderRadius: 10,
                                boxShadow: "0 6px 18px rgba(0,0,0,0.12)",
                                border: "1px solid rgba(0,0,0,0.08)",
                            }}
                        >
                            <Page
                                pageNumber={pageNumber}
                                scale={PAGE_SCALE}
                                renderAnnotationLayer={false}
                                renderTextLayer={false}
                            />
                        </div>
                    </div>
                ))}
            </div>

            <aside className="thumbnail-panel" aria-label="Pages">
                <ul className="thumbnail-list">
                    {pageNumbers.map((pageNumber) => (
                        <ThumbnailItem
                            key={pageNumber}
                            pageNumber={pageNumber}
                            active={pageNumber === currentPage}
                            onSelect={goToPage}
                        />
                    ))}
                </ul>
                <div className="page-indicator">
                    {numPages > 0 ? `Page ${currentPage} of ${numPages}` : "…"}
                </div>
            </aside>
        </Document>
    );
}
