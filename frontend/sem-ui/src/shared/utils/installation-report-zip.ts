import JSZip from "jszip";

/** `<facility>_<project>.pdf`, with characters file systems refuse replaced by "_". */
export function installationReportFilename(facilityName: string, projectName: string): string {
  const sanitize = (value: string) => value.replace(/[<>:"/\\|?*\x00-\x1f]/g, "_").trim();
  return `${sanitize(facilityName)}_${sanitize(projectName)}.pdf`;
}

/** Whether a file starts with the PDF header. Some stores serve PDFs as octet-stream. */
export async function isPdfFile(file: Blob): Promise<boolean> {
  const header = await file.slice(0, 5).text();
  return header.startsWith("%PDF-");
}

export interface InstallationReportFile {
  facilityName: string;
  projectName: string;
  data: Blob;
}

/** One ZIP of the reports. Reports sharing a name go in folders 2/, 3/, … rather than overwrite. */
export function createInstallationReportZip(files: InstallationReportFile[]): Promise<Blob> {
  const zip = new JSZip();
  const paths = new Set<string>();

  for (const file of files) {
    const filename = installationReportFilename(file.facilityName, file.projectName);
    let path = filename;
    let duplicate = 2;
    while (paths.has(path)) {
      path = `${duplicate++}/${filename}`;
    }
    paths.add(path);
    zip.file(path, file.data);
  }

  return zip.generateAsync({ type: "blob" });
}

/** The ZIP's download name, after the field plan or project whose reports it holds. */
export function installationReportsZipName(id: string): string {
  return `Installation_Reports_${id}.zip`;
}

/** Saves a file through a temporary link. */
export function saveFile(file: Blob, filename: string) {
  const url = URL.createObjectURL(file);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  // Revoked later: some browsers read the URL after click() returns.
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
