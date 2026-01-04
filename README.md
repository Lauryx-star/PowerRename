# PowerRename

PowerRename is a desktop application built with **Tauri**, **React**, and **Rust** designed to streamline the process of renaming PDF files. It provides a side-by-side view of a PDF document and a file list, allowing for rapid-fire renaming with keyboard shortcuts and automatic workflow progression.

## Features

-   **PDF Preview:** Integrated PDF viewer to see the content while renaming.
-   **Folder Selection:** Easily pick a directory and list all contained PDF files.
-   **Conveyor Belt Workflow:** Automatically moves to the next file in the list after a successful rename, opening the rename input immediately.
-   **Keyboard Optimized:**
    -   `F2`: Start renaming the selected file.
    -   `Enter`: Save the new name.
    -   `Escape`: Cancel renaming.
    -   `Arrow Up / Down`: Navigate through the file list.
-   **Smart Selection:** When renaming, the file extension (`.pdf`) is automatically excluded from the initial text selection for faster editing.
-   **Filename Normalization:** Automatically sanitizes inputs (e.g., replacing spaces with underscores) to ensure consistent naming conventions.

## Tech Stack

-   **Frontend:** React, TypeScript, Vite
-   **Backend:** Rust (Tauri)
-   **PDF Rendering:** `react-pdf`
-   **UI/Styling:** Standard CSS (App.css)

## Getting Started

### Prerequisites

-   [Node.js](https://nodejs.org/) (latest LTS recommended)
-   [Rust](https://www.rust-lang.org/tools/install)
-   System dependencies for Tauri (see [Tauri's setup guide](https://tauri.app/v1/guides/getting-started/prerequisites))

### Installation

1.  Clone the repository:
    ```bash
    git clone https://github.com/Lauryx-star/PowerRename.git
    cd PowerRename
    ```

2.  Install dependencies:
    ```bash
    npm install
    ```

### Development

To run the application in development mode with hot-reloading:
```bash
npm run tauri dev
```

### Build

To create a production-ready bundle and installer:
```bash
npm run tauri build
```
The compiled binaries and installers will be located in `src-tauri/target/release/bundle`.


## Project Structure

-   `src/`: React frontend source code.
    -   `App.tsx`: Main application logic and UI.
    -   `main.tsx`: Entry point for the React app.
-   `src-tauri/`: Rust backend source code.
    -   `src/main.rs` & `lib.rs`: Tauri configuration and command registration.
    -   `src/commands.rs`: Rust functions for file system operations (listing PDFs, reading bytes, renaming).
    -   `tauri.conf.json`: Configuration for the Tauri window and permissions.

## License

[Insert License Type Here, e.g., MIT]