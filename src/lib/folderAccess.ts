export function supportsDirectoryPicker(): boolean {
  return typeof window !== "undefined" && "showDirectoryPicker" in window;
}

export async function pickDirectoryForWrite(): Promise<FileSystemDirectoryHandle | null> {
  if (!supportsDirectoryPicker()) return null;
  return window.showDirectoryPicker({ mode: "readwrite" });
}

export async function pickDirectoryForRead(): Promise<FileSystemDirectoryHandle | null> {
  if (!supportsDirectoryPicker()) return null;
  return window.showDirectoryPicker({ mode: "read" });
}

export async function writeJsonFile(
  dirHandle: FileSystemDirectoryHandle,
  filename: string,
  data: unknown,
): Promise<void> {
  const fileHandle = await dirHandle.getFileHandle(filename, { create: true });
  const writable = await fileHandle.createWritable();
  await writable.write(JSON.stringify(data, null, 2));
  await writable.close();
}

export async function readJsonFilesFromDirectory(
  dirHandle: FileSystemDirectoryHandle,
): Promise<{ filename: string; data: unknown }[]> {
  const results: { filename: string; data: unknown }[] = [];

  for await (const entry of dirHandle.values()) {
    if (entry.kind !== "file" || !entry.name.toLowerCase().endsWith(".json")) {
      continue;
    }
    const fileHandle = entry as FileSystemFileHandle;
    const file = await fileHandle.getFile();
    try {
      const text = await file.text();
      results.push({ filename: entry.name, data: JSON.parse(text) as unknown });
    } catch {
      // Skip invalid JSON files during bulk import.
    }
  }

  return results;
}

export async function readJsonFilesFromFileList(
  files: FileList | File[],
): Promise<{ filename: string; data: unknown }[]> {
  const results: { filename: string; data: unknown }[] = [];

  for (const file of Array.from(files)) {
    if (!file.name.toLowerCase().endsWith(".json")) continue;
    try {
      const text = await file.text();
      results.push({ filename: file.name, data: JSON.parse(text) as unknown });
    } catch {
      // Skip invalid JSON files during bulk import.
    }
  }

  return results;
}

export function pickFolderViaInput(
  input: HTMLInputElement,
): Promise<FileList | null> {
  return new Promise((resolve) => {
    input.onchange = () => {
      resolve(input.files);
      input.value = "";
    };
    input.click();
  });
}
