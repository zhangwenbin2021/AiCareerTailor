declare module "pdfjs-dist/legacy/build/pdf" {
  export function getDocument(...args: any[]): any;
}

declare module "docx-preview" {
  export function renderAsync(...args: any[]): Promise<void>;
}

