"use client";

import { Editor } from "@tinymce/tinymce-react";

export default function TinyMCEEditor({
  value,
  onChange,
  minHeight,
}: {
  value: string;
  onChange: (html: string) => void;
  minHeight: number;
}) {
  return (
    <div className="rounded-lg border border-neutral-200 bg-white">
      <Editor
        value={value}
        onEditorChange={(next) => onChange(next)}
        init={{
          height: minHeight,
          menubar: false,
          statusbar: false,
          branding: false,
          plugins: ["advlist", "lists", "link"],
          toolbar:
            "bold italic underline | bullist numlist | link unlink | removeformat",
          paste_as_text: true,
          convert_urls: false,
          link_default_target: "_blank",
          content_style:
            'body{font-family:Inter,"Noto Sans CJK SC","PingFang SC","Microsoft YaHei",ui-sans-serif,system-ui,sans-serif;font-size:14px;line-height:1.6;color:#1f2937;}',
        }}
      />
    </div>
  );
}
