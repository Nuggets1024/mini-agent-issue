import { useState } from "react";
import { MarkdownView } from "./MarkdownView";
import { Tabs } from "@base-ui-components/react/tabs";

/**
 * 编辑器：分栏模式（左编辑右预览）+ 纯编辑 + 纯预览 三视图
 * 冷淡风：Base UI 无样式组件，边框与间距靠 Tailwind
 */
export function IssueEditor({
  value,
  onChange,
  placeholder = "Write markdown..."
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
}) {
  const [mode, setMode] = useState<"split" | "edit" | "preview">("split");

  const editor = (
    <textarea
      className="textarea min-h-[280px] h-full resize-y"
      value={value}
      onChange={e => onChange(e.target.value)}
      placeholder={placeholder}
      spellCheck={false}
    />
  );

  const preview = (
    <div className="panel-soft p-3 min-h-[280px] overflow-auto">
      {value.trim()
        ? <MarkdownView>{value}</MarkdownView>
        : <div className="text-ink-faint text-sm">Nothing to preview</div>}
    </div>
  );

  return (
    <div>
      <Tabs.Root
        value={mode}
        onValueChange={(v: any) => setMode(v)}
        className="mb-2"
      >
        <Tabs.List className="inline-flex border border-line rounded-md p-0.5 bg-bg-soft">
          {(["split", "edit", "preview"] as const).map(k => (
            <Tabs.Tab
              key={k}
              value={k}
              className="px-3 py-1 text-xs text-ink-muted rounded data-[selected]:bg-bg data-[selected]:text-ink data-[selected]:shadow-sm"
            >
              {k}
            </Tabs.Tab>
          ))}
          <Tabs.Indicator />
        </Tabs.List>
      </Tabs.Root>

      {mode === "split" && (
        <div className="grid grid-cols-2 gap-3">
          {editor}
          {preview}
        </div>
      )}
      {mode === "edit" && editor}
      {mode === "preview" && preview}
    </div>
  );
}
