// src/components/editor/MarkdownEditor.tsx
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Bold, Bookmark, Clipboard, Code2, Columns, Copy, Edit3, Eraser, Eye, Heading1, History, Image as ImageIcon, Italic, Languages, Link, List, MessageSquare, PaintBucket, Palette, PanelLeftClose, PanelLeftOpen, Paperclip, Quote, Redo2, Scissors, Search, Sparkles, Table, Undo2, Wand2, X } from "lucide-react";
import { db } from "../../services/database";
import { readAssetDataUrl, saveFileAsset, saveImageAsset } from "../../services/filesystem";
import { runAiTextAction } from "../../services/ai";
import { Fragment, jsx, jsxs } from "react/jsx-runtime";
var fontColorChoices = [
  { label: "\u7EA2\u8272", value: "#ef4444", token: "ef4444" },
  { label: "\u6A59\u8272", value: "#f97316", token: "f97316" },
  { label: "\u84DD\u8272", value: "#3b82f6", token: "3b82f6" },
  { label: "\u7EFF\u8272", value: "#22c55e", token: "22c55e" },
  { label: "\u7D2B\u8272", value: "#a855f7", token: "a855f7" }
];
var backgroundColorChoices = [
  { label: "\u9EC4\u8272", value: "#fef3c7", token: "fef3c7" },
  { label: "\u7EFF\u8272", value: "#dcfce7", token: "dcfce7" },
  { label: "\u84DD\u8272", value: "#dbeafe", token: "dbeafe" },
  { label: "\u7C89\u8272", value: "#fce7f3", token: "fce7f3" },
  { label: "\u7070\u8272", value: "#e5e7eb", token: "e5e7eb" }
];
var SLASH_FAVORITE_CATEGORY = "\u5E38\u7528";
var SLASH_ALL_CATEGORY = "\u5168\u90E8";
var slashCommands = [
  { key: "paragraph", label: "\u6B63\u6587", category: "\u57FA\u7840", hint: "\u666E\u901A\u6587\u672C", keywords: ["p", "text"], insert: "" },
  { key: "h1", label: "\u4E00\u7EA7\u6807\u9898", category: "\u6807\u9898", hint: "# \u6807\u9898", keywords: ["title"], insert: "# \u6807\u9898" },
  { key: "h2", label: "\u4E8C\u7EA7\u6807\u9898", category: "\u6807\u9898", hint: "## \u6807\u9898", keywords: ["title"], insert: "## \u6807\u9898" },
  { key: "h3", label: "\u4E09\u7EA7\u6807\u9898", category: "\u6807\u9898", hint: "### \u6807\u9898", keywords: ["title"], insert: "### \u6807\u9898" },
  { key: "bold", label: "\u52A0\u7C97", category: "\u683C\u5F0F", hint: "**\u52A0\u7C97**", keywords: ["b"], insert: "**\u52A0\u7C97\u6587\u672C**", cursorOffset: 6 },
  { key: "italic", label: "\u659C\u4F53", category: "\u683C\u5F0F", hint: "*\u659C\u4F53*", keywords: ["i"], insert: "*\u659C\u4F53\u6587\u672C*", cursorOffset: 5 },
  { key: "strike", label: "\u5220\u9664\u7EBF", category: "\u683C\u5F0F", hint: "~~\u5220\u9664~~", keywords: ["del"], insert: "~~\u5220\u9664\u6587\u672C~~", cursorOffset: 6 },
  { key: "inline-code", label: "\u884C\u5185\u4EE3\u7801", category: "\u683C\u5F0F", hint: "`\u4EE3\u7801`", keywords: ["code"], insert: "`\u4EE3\u7801`", cursorOffset: 3 },
  { key: "link", label: "\u94FE\u63A5", category: "\u5A92\u4F53", hint: "\u5F39\u6846\u8F93\u5165\u94FE\u63A5\u5730\u5740", keywords: ["url"], action: "link" },
  { key: "image", label: "\u56FE\u7247", category: "\u5A92\u4F53", hint: "\u9009\u62E9\u672C\u5730\u56FE\u7247", keywords: ["img"], action: "image" },
  { key: "file-link", label: "\u6587\u4EF6\u9644\u4EF6", category: "\u5A92\u4F53", hint: "\u9009\u62E9\u672C\u5730\u6587\u4EF6", keywords: ["file", "\u9644\u4EF6"], action: "file" },
  { key: "ul", label: "\u65E0\u5E8F\u5217\u8868", category: "\u5217\u8868", hint: "- \u5217\u8868\u9879", keywords: ["list"], insert: "- \u5217\u8868\u9879" },
  { key: "ol", label: "\u6709\u5E8F\u5217\u8868", category: "\u5217\u8868", hint: "1. \u5217\u8868\u9879", keywords: ["list"], insert: "1. \u5217\u8868\u9879" },
  { key: "task", label: "\u5F85\u529E\u4E8B\u9879", category: "\u5217\u8868", hint: "- [ ] \u5F85\u529E", keywords: ["todo"], insert: "- [ ] \u5F85\u529E\u4E8B\u9879" },
  { key: "quote", label: "\u5F15\u7528", category: "\u5F15\u7528", hint: "> \u5F15\u7528\u5185\u5BB9", keywords: ["quote"], insert: "> \u5F15\u7528\u5185\u5BB9" },
  { key: "code-block", label: "\u4EE3\u7801\u5757", category: "\u4EE3\u7801", hint: "```", keywords: ["code"], insert: "```\n\u4EE3\u7801\n```", cursorOffset: 5 },
  { key: "table", label: "\u81EA\u5B9A\u4E49\u8868\u683C", category: "\u8868\u683C", hint: "\u9009\u62E9\u884C\u5217", keywords: ["table"], action: "table" },
  { key: "table-basic", label: "\u57FA\u7840\u8868\u683C", category: "\u8868\u683C", hint: "3 \u5217\u793A\u4F8B", keywords: ["table"], insert: "| \u9879\u76EE | \u8BF4\u660E | \u72B6\u6001 |\n| --- | --- | --- |\n| \u793A\u4F8B | \u5185\u5BB9 | \u8FDB\u884C\u4E2D |" },
  { key: "daily-note", label: "\u65E5\u8BB0\u6A21\u677F", category: "\u6A21\u677F", hint: "\u5F15\u5BFC\u586B\u5199\u4ECA\u65E5\u8BB0\u5F55", keywords: ["daily"], action: "daily-template" },
  { key: "meeting", label: "\u4F1A\u8BAE\u7EAA\u8981", category: "\u6A21\u677F", hint: "\u5F15\u5BFC\u586B\u5199\u4F1A\u8BAE\u5185\u5BB9", keywords: ["meeting"], action: "meeting-template" },
  { key: "weekly", label: "\u5468\u62A5", category: "\u6A21\u677F", hint: "\u5F15\u5BFC\u586B\u5199\u5468\u62A5", keywords: ["weekly"], action: "weekly-template" }
];
var slashFavoriteCommandKeys = /* @__PURE__ */ new Set(["h1", "bold", "link", "image", "file-link", "table", "daily-note", "meeting"]);
var slashCategoryOrder = [SLASH_FAVORITE_CATEGORY, "\u57FA\u7840", "\u6807\u9898", "\u683C\u5F0F", "\u5A92\u4F53", "\u5217\u8868", "\u5F15\u7528", "\u4EE3\u7801", "\u8868\u683C", "\u6A21\u677F", SLASH_ALL_CATEGORY];
function slugify(text) {
  return text.toLowerCase().replace(/[^\w\u4e00-\u9fa5]+/g, "-").replace(/^-+|-+$/g, "");
}
function colorFromToken(token) {
  const clean = token.replace(/[^a-fA-F0-9]/g, "").slice(0, 6);
  return clean.length === 3 || clean.length === 6 ? `#${clean}` : "#000000";
}
function markdownUrlTransform(url) {
  return url;
}
function escapeMarkdownLinkText(text) {
  return text.replace(/\\/g, "\\\\").replace(/\[/g, "\\[").replace(/\]/g, "\\]");
}
function escapeMarkdownTitle(text) {
  return text.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
}
function stripMarkdownFormatting(text) {
  return text.replace(/\[([^\]]+)\]\([^)]+\)/g, "$1").replace(/(`|\*\*|__|~~|==)/g, "").replace(/^#{1,6}\s+/gm, "").replace(/^>\s?/gm, "").replace(/^(\s*)([-*+]|\d+\.)\s+/gm, "$1");
}
function isExternalImage(src) {
  return /^(https?:|data:|blob:)/i.test(src);
}
function resolveImagePath(src, folderPath) {
  if (!src || isExternalImage(src)) return src;
  if (/^[a-zA-Z]:[\\/]/.test(src) || src.startsWith("\\\\") || src.startsWith("/")) return src;
  return `${folderPath.replace(/[\\/]$/, "")}/${src}`;
}
function MarkdownImage({ src, alt, folderPath, onZoom, ...props }) {
  const [imageSrc, setImageSrc] = useState(src || "");
  useEffect(() => {
    const resolved = resolveImagePath(src || "", folderPath);
    if (!resolved || isExternalImage(resolved)) {
      setImageSrc(resolved);
      return;
    }
    let cancelled = false;
    readAssetDataUrl(resolved).then((dataUrl) => {
      if (!cancelled) setImageSrc(dataUrl);
    }).catch(() => {
      if (!cancelled) setImageSrc("");
    });
    return () => {
      cancelled = true;
    };
  }, [folderPath, src]);
  if (!imageSrc) return /* @__PURE__ */ jsx("span", { className: "block text-xs text-text-light-secondary dark:text-text-dark-secondary", children: "\u56FE\u7247\u52A0\u8F7D\u4E2D..." });
  return /* @__PURE__ */ jsx("img", { src: imageSrc, alt: alt || "", className: "cursor-zoom-in", onClick: (event) => {
    event.stopPropagation();
    onZoom(imageSrc, alt || "");
  }, ...props });
}
function createMdComponents(folderPath, onZoom) {
  return {
    h1: ({ children, ...props }) => /* @__PURE__ */ jsx("h1", { id: slugify(String(children)), ...props, children }),
    h2: ({ children, ...props }) => /* @__PURE__ */ jsx("h2", { id: slugify(String(children)), ...props, children }),
    h3: ({ children, ...props }) => /* @__PURE__ */ jsx("h3", { id: slugify(String(children)), ...props, children }),
    img: ({ src, alt, ...props }) => /* @__PURE__ */ jsx(MarkdownImage, { src: src || "", alt, folderPath, onZoom, ...props }),
    a: ({ href, title, children, ...props }) => {
      const link = String(href || "");
      if (link.startsWith("king-wiki-color:")) return /* @__PURE__ */ jsx("span", { style: { color: colorFromToken(link.slice("king-wiki-color:".length)) }, children });
      if (link.startsWith("king-wiki-bg:")) return /* @__PURE__ */ jsx("span", { className: "markdown-bg-color", style: { backgroundColor: colorFromToken(link.slice("king-wiki-bg:".length)) }, children });
      if (link.startsWith("king-wiki-bookmark:")) return /* @__PURE__ */ jsx("span", { id: link.slice("king-wiki-bookmark:".length), className: "markdown-bookmark", title: title || "\u4E66\u7B7E", children });
      if (link.startsWith("king-wiki-comment:")) return /* @__PURE__ */ jsx("span", { className: "markdown-comment", title: title || "\u6279\u6CE8", children });
      return /* @__PURE__ */ jsx("a", { href, title, ...props, children });
    }
  };
}
function caretViewportPosition(textarea, cursor) {
  const rect = textarea.getBoundingClientRect();
  return { left: Math.min(window.innerWidth - 420, Math.max(12, rect.left + 20)), top: Math.min(window.innerHeight - 360, Math.max(12, rect.top + 24 + Math.floor(cursor / 80) * 20 - textarea.scrollTop)) };
}
function MarkdownEditor({ file, onSave, onCreateCopy, headingTargetId, onHeadingTargetHandled, reloadToken = 0, sidebarCollapsed = false, tocCollapsed = false, onToggleSidebar, onToggleToc, onReplace }) {
  const [editContent, setEditContent] = useState("");
  const [saveStatus, setSaveStatus] = useState("saved");
  const [viewMode, setViewMode] = useState("preview");
  const [previewEditing, setPreviewEditing] = useState(false);
  const [slashOpen, setSlashOpen] = useState(false);
  const [slashQuery, setSlashQuery] = useState("");
  const [slashCategory, setSlashCategory] = useState(SLASH_FAVORITE_CATEGORY);
  const [slashIndex, setSlashIndex] = useState(0);
  const [slashFocusTarget, setSlashFocusTarget] = useState("commands");
  const [slashRange, setSlashRange] = useState(null);
  const [slashPosition, setSlashPosition] = useState(null);
  const [tablePickerOpen, setTablePickerOpen] = useState(false);
  const [imageZoom, setImageZoom] = useState(null);
  const [versions, setVersions] = useState([]);
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const [editHistoryState, setEditHistoryState] = useState({ canUndo: false, canRedo: false });
  const [sharedScrollTop, setSharedScrollTop] = useState(0);
  const [sharedScrollHeight, setSharedScrollHeight] = useState(1);
  const [aiBusy, setAiBusy] = useState(null);
  const [editorMessage, setEditorMessage] = useState("");
  const [aiContinueDialog, setAiContinueDialog] = useState(null);
  const [aiContinueInstruction, setAiContinueInstruction] = useState("");
  const [contextMenu, setContextMenu] = useState(null);
  const autoSaveTimerRef = useRef(null);
  const lastSavedContentRef = useRef("");
  const editorViewportRef = useRef(null);
  const previewViewportRef = useRef(null);
  const editorContentRef = useRef(null);
  const previewContentRef = useRef(null);
  const sharedScrollRef = useRef(null);
  const textAreaRef = useRef(null);
  const aiContinueInputRef = useRef(null);
  const contextMenuRef = useRef(null);
  const moreMenuRef = useRef(null);
  const imageInputRef = useRef(null);
  const fileInputRef = useRef(null);
  const pendingImageRangeRef = useRef(null);
  const pendingFileRangeRef = useRef(null);
  const lastSelectionRangeRef = useRef(null);
  const editHistoryRef = useRef([""]);
  const editHistoryIndexRef = useRef(0);
  const mdComponents = useMemo(() => createMdComponents(file?.folderPath || "", (src, alt) => setImageZoom({ src, alt })), [file?.folderPath]);
  const slashCategoryItems = useMemo(() => {
    const existing = Array.from(new Set(slashCommands.map((command) => command.category)));
    const ordered = slashCategoryOrder.filter((category) => category === SLASH_FAVORITE_CATEGORY || category === SLASH_ALL_CATEGORY || existing.includes(category));
    return ordered.map((name) => ({ name, count: name === SLASH_FAVORITE_CATEGORY ? slashCommands.filter((command) => slashFavoriteCommandKeys.has(command.key)).length : name === SLASH_ALL_CATEGORY ? slashCommands.length : slashCommands.filter((command) => command.category === name).length }));
  }, []);
  const filteredSlashCommands = useMemo(() => {
    const query = slashQuery.trim().toLowerCase();
    if (query) return slashCommands.filter((command) => [command.key, command.label, command.hint, command.category, ...command.keywords || []].join(" ").toLowerCase().includes(query));
    if (slashCategory === SLASH_FAVORITE_CATEGORY) return slashCommands.filter((command) => slashFavoriteCommandKeys.has(command.key));
    if (slashCategory === SLASH_ALL_CATEGORY) return slashCommands;
    return slashCommands.filter((command) => command.category === slashCategory);
  }, [slashCategory, slashQuery]);
  const updateEditHistoryState = useCallback(() => setEditHistoryState({ canUndo: editHistoryIndexRef.current > 0, canRedo: editHistoryIndexRef.current < editHistoryRef.current.length - 1 }), []);
  const resetEditHistory = useCallback((content) => {
    editHistoryRef.current = [content];
    editHistoryIndexRef.current = 0;
    updateEditHistoryState();
  }, [updateEditHistoryState]);
  const pushEditHistory = useCallback((content) => {
    const current = editHistoryRef.current[editHistoryIndexRef.current];
    if (current === content) return;
    const next = editHistoryRef.current.slice(0, editHistoryIndexRef.current + 1);
    next.push(content);
    if (next.length > 100) next.shift();
    editHistoryRef.current = next;
    editHistoryIndexRef.current = next.length - 1;
    updateEditHistoryState();
  }, [updateEditHistoryState]);
  const applyEditHistory = useCallback((direction) => {
    const nextIndex = editHistoryIndexRef.current + direction;
    if (nextIndex < 0 || nextIndex >= editHistoryRef.current.length) return;
    editHistoryIndexRef.current = nextIndex;
    const content = editHistoryRef.current[nextIndex];
    setEditContent(content);
    setSaveStatus(content !== lastSavedContentRef.current ? "unsaved" : "saved");
    updateEditHistoryState();
  }, [updateEditHistoryState]);
  const refreshVersions = useCallback(() => setVersions(file ? db.getFileVersions(file.path) : []), [file]);
  useEffect(() => {
    setSlashIndex(0);
  }, [slashCategory, slashQuery]);
  useEffect(() => {
    if (slashQuery.trim()) setSlashFocusTarget("commands");
  }, [slashQuery]);
  useEffect(() => {
    if (!file) {
      setEditContent("");
      resetEditHistory("");
      setVersions([]);
      setContextMenu(null);
      return;
    }
    setEditContent(file.content);
    resetEditHistory(file.content);
    setVersions(db.getFileVersions(file.path));
    lastSavedContentRef.current = file.content;
    setSaveStatus("saved");
    setViewMode("preview");
    setContextMenu(null);
    lastSelectionRangeRef.current = null;
  }, [file?.path, reloadToken, resetEditHistory]);
  const doSave = useCallback(async (content) => {
    if (!file) return;
    setSaveStatus("saving");
    await onSave(file.path, content);
    lastSavedContentRef.current = content;
    db.addFileVersion(file.path, content, "\u81EA\u52A8\u4FDD\u5B58");
    refreshVersions();
    setSaveStatus("saved");
  }, [file, onSave, refreshVersions]);
  const handleContentChange = useCallback((content) => {
    setEditContent(content);
    pushEditHistory(content);
    setSaveStatus(content === lastSavedContentRef.current ? "saved" : "unsaved");
  }, [pushEditHistory]);
  useEffect(() => {
    if (!file || saveStatus !== "unsaved") return;
    if (autoSaveTimerRef.current) window.clearTimeout(autoSaveTimerRef.current);
    autoSaveTimerRef.current = window.setTimeout(() => {
      autoSaveTimerRef.current = null;
      void doSave(editContent);
    }, 900);
    return () => {
      if (autoSaveTimerRef.current) window.clearTimeout(autoSaveTimerRef.current);
    };
  }, [doSave, editContent, file, saveStatus]);
  useEffect(() => {
    const handler = (event) => {
      const modifier = event.ctrlKey || event.metaKey;
      if (modifier && event.key.toLowerCase() === "s") {
        event.preventDefault();
        void doSave(editContent);
      }
      if (modifier && event.key.toLowerCase() === "z") {
        event.preventDefault();
        applyEditHistory(event.shiftKey ? 1 : -1);
      }
      if (modifier && event.key.toLowerCase() === "y") {
        event.preventDefault();
        applyEditHistory(1);
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [applyEditHistory, doSave, editContent]);
  const normalizeRange = (range) => ({ start: Math.min(range.start, range.end), end: Math.max(range.start, range.end) });
  const rememberSelectionRange = (range) => {
    const textarea = textAreaRef.current;
    const next = normalizeRange(range || { start: textarea?.selectionStart ?? editContent.length, end: textarea?.selectionEnd ?? editContent.length });
    if (next.start !== next.end) lastSelectionRangeRef.current = next;
    return next;
  };
  const currentSelectionRange = () => rememberSelectionRange();
  const flashEditorMessage = (message) => {
    setEditorMessage(message);
    window.setTimeout(() => setEditorMessage((current) => current === message ? "" : current), 2600);
  };
  const focusEditor = () => {
    if (viewMode === "preview") setPreviewEditing(true);
    requestAnimationFrame(() => textAreaRef.current?.focus());
  };
  const replaceRange = (start, end, text, cursorOffset = text.length) => {
    const next = `${editContent.slice(0, start)}${text}${editContent.slice(end)}`;
    handleContentChange(next);
    focusEditor();
    requestAnimationFrame(() => {
      const pos = start + cursorOffset;
      textAreaRef.current?.setSelectionRange(pos, pos);
    });
  };
  const insertAtSelection = (before, after = "", placeholder = "") => {
    const range = currentSelectionRange();
    const selected = editContent.slice(range.start, range.end) || placeholder;
    replaceRange(range.start, range.end, `${before}${selected}${after}`, before.length + selected.length);
  };
  const insertBlock = (block) => {
    const range = currentSelectionRange();
    const prefix = range.start > 0 && !editContent.slice(0, range.start).endsWith("\n") ? "\n" : "";
    const suffix = editContent.slice(range.end).startsWith("\n") ? "" : "\n";
    replaceRange(range.start, range.end, `${prefix}${block}${suffix}`);
  };
  const makeTable = (rows, cols) => [`| ${Array.from({ length: cols }, (_, index) => `\u6807\u9898${index + 1}`).join(" | ")} |`, `| ${Array.from({ length: cols }, () => "---").join(" | ")} |`, ...Array.from({ length: rows }, () => `| ${Array.from({ length: cols }, () => "\u5185\u5BB9").join(" | ")} |`)].join("\n");
  const fileToDataUrl = (selectedFile) => new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(reader.error || new Error("\u8BFB\u53D6\u6587\u4EF6\u5931\u8D25\u3002"));
    reader.readAsDataURL(selectedFile);
  });
  const saveAndInsertImage = async (imageFile, range, successMessage) => {
    if (!file) return;
    setEditorMessage("\u6B63\u5728\u4FDD\u5B58\u56FE\u7247...");
    try {
      const dataUrl = await fileToDataUrl(imageFile);
      const saved = await saveImageAsset(file.folderPath, dataUrl, imageFile.name || void 0);
      const alt = (imageFile.name || "\u56FE\u7247").replace(/\.[^.]+$/, "") || "\u56FE\u7247";
      replaceRange(range.start, range.end, `![${alt}](${saved.markdownPath})`);
      flashEditorMessage(successMessage);
    } catch (error) {
      flashEditorMessage(error instanceof Error ? error.message : "\u4FDD\u5B58\u56FE\u7247\u5931\u8D25\u3002");
    }
  };
  const openImagePicker = (range) => {
    pendingImageRangeRef.current = range || currentSelectionRange();
    imageInputRef.current?.click();
  };
  const handleImageInputChange = async (event) => {
    const imageFile = event.target.files?.[0];
    event.target.value = "";
    if (imageFile) await saveAndInsertImage(imageFile, pendingImageRangeRef.current || currentSelectionRange(), "\u56FE\u7247\u5DF2\u63D2\u5165\u3002");
  };
  const handleEditorPaste = async (event) => {
    const imageFile = Array.from(event.clipboardData.items).find((item) => item.type.startsWith("image/"))?.getAsFile();
    if (!imageFile) return;
    event.preventDefault();
    await saveAndInsertImage(imageFile, currentSelectionRange(), "\u56FE\u7247\u5DF2\u7C98\u8D34\u3002");
  };
  const insertLink = (range) => {
    const nextRange = range || currentSelectionRange();
    const selected = editContent.slice(nextRange.start, nextRange.end).trim();
    const url = window.prompt("\u8BF7\u8F93\u5165\u94FE\u63A5\u5730\u5740", selected.startsWith("http") ? selected : "https://");
    if (url === null) return;
    const href = url.trim();
    if (!href) {
      flashEditorMessage("\u94FE\u63A5\u5730\u5740\u4E0D\u80FD\u4E3A\u7A7A\u3002");
      return;
    }
    const text = window.prompt("\u8BF7\u8F93\u5165\u94FE\u63A5\u663E\u793A\u6587\u5B57", selected && selected !== href ? selected : "\u94FE\u63A5\u6587\u672C");
    if (text === null) return;
    replaceRange(nextRange.start, nextRange.end, `[${escapeMarkdownLinkText(text.trim() || href)}](${href})`);
  };
  const lineList = (value, checkbox = false) => value.split(/\r?\n|；|;/).map((item) => item.trim()).filter(Boolean).map((item) => checkbox ? `- [ ] ${item}` : `- ${item}`).join("\n");
  const buildTemplate = (action) => {
    if (action === "daily-template") {
      const title = window.prompt("\u65E5\u8BB0\u6807\u9898", `\u4ECA\u65E5\u8BB0\u5F55 ${(/* @__PURE__ */ new Date()).toLocaleDateString("zh-CN")}`);
      if (title === null) return null;
      const done = window.prompt("\u4ECA\u5929\u5B8C\u6210\u4E86\u4EC0\u4E48\uFF1F\u53EF\u7528\u6362\u884C\u6216\u5206\u53F7\u5206\u9694", "");
      if (done === null) return null;
      const plan = window.prompt("\u63A5\u4E0B\u6765\u8BA1\u5212\u505A\u4EC0\u4E48\uFF1F\u53EF\u7528\u6362\u884C\u6216\u5206\u53F7\u5206\u9694", "");
      if (plan === null) return null;
      return `## ${title.trim() || "\u4ECA\u65E5\u8BB0\u5F55"}

### \u5B8C\u6210

${lineList(done) || "- "}

### \u8BA1\u5212

${lineList(plan, true) || "- [ ] "}`;
    }
    if (action === "meeting-template") {
      const topic = window.prompt("\u4F1A\u8BAE\u4E3B\u9898", "\u4F1A\u8BAE\u7EAA\u8981");
      if (topic === null) return null;
      const people = window.prompt("\u53C2\u4F1A\u4EBA", "");
      if (people === null) return null;
      const agenda = window.prompt("\u4F1A\u8BAE\u8BAE\u9898\uFF0C\u53EF\u7528\u6362\u884C\u6216\u5206\u53F7\u5206\u9694", "");
      if (agenda === null) return null;
      const result = window.prompt("\u4F1A\u8BAE\u7ED3\u8BBA\uFF0C\u53EF\u7528\u6362\u884C\u6216\u5206\u53F7\u5206\u9694", "");
      if (result === null) return null;
      const actions = window.prompt("\u884C\u52A8\u9879\uFF0C\u53EF\u7528\u6362\u884C\u6216\u5206\u53F7\u5206\u9694", "");
      if (actions === null) return null;
      return `## ${topic.trim() || "\u4F1A\u8BAE\u7EAA\u8981"}

- \u65F6\u95F4\uFF1A${(/* @__PURE__ */ new Date()).toLocaleString("zh-CN", { hour12: false })}
- \u53C2\u4F1A\u4EBA\uFF1A${people.trim()}

### \u8BAE\u9898

${lineList(agenda) || "- "}

### \u7ED3\u8BBA

${lineList(result) || "- "}

### \u884C\u52A8\u9879

${lineList(actions, true) || "- [ ] "}`;
    }
    if (action === "weekly-template") {
      const title = window.prompt("\u5468\u62A5\u6807\u9898", `\u5468\u62A5 ${(/* @__PURE__ */ new Date()).toLocaleDateString("zh-CN")}`);
      if (title === null) return null;
      const done = window.prompt("\u672C\u5468\u5B8C\u6210\uFF0C\u53EF\u7528\u6362\u884C\u6216\u5206\u53F7\u5206\u9694", "");
      if (done === null) return null;
      const next = window.prompt("\u4E0B\u5468\u8BA1\u5212\uFF0C\u53EF\u7528\u6362\u884C\u6216\u5206\u53F7\u5206\u9694", "");
      if (next === null) return null;
      const risks = window.prompt("\u98CE\u9669\u4E0E\u9700\u8981\u534F\u52A9\uFF0C\u53EF\u7559\u7A7A", "");
      if (risks === null) return null;
      return `## ${title.trim() || "\u5468\u62A5"}

### \u672C\u5468\u5B8C\u6210

${lineList(done) || "- "}

### \u4E0B\u5468\u8BA1\u5212

${lineList(next, true) || "- [ ] "}

### \u98CE\u9669\u4E0E\u9700\u8981\u534F\u52A9

${lineList(risks) || "- \u65E0"}`;
    }
    return null;
  };
  const saveAndInsertFile = async (selectedFile, range) => {
    if (!file) return;
    setEditorMessage("\u6B63\u5728\u4FDD\u5B58\u9644\u4EF6...");
    try {
      const dataUrl = await fileToDataUrl(selectedFile);
      const saved = await saveFileAsset(file.folderPath, dataUrl, selectedFile.name || "\u9644\u4EF6");
      const label = (selectedFile.name || "\u9644\u4EF6").trim() || "\u9644\u4EF6";
      replaceRange(range.start, range.end, `[${escapeMarkdownLinkText(label)}](${saved.markdownPath})`);
      flashEditorMessage("\u9644\u4EF6\u5DF2\u63D2\u5165\u3002");
    } catch (error) {
      flashEditorMessage(error instanceof Error ? error.message : "\u4FDD\u5B58\u9644\u4EF6\u5931\u8D25\u3002");
    }
  };
  const openFilePicker = (range) => {
    pendingFileRangeRef.current = range || currentSelectionRange();
    if (!fileInputRef.current) {
      flashEditorMessage("\u6587\u4EF6\u9009\u62E9\u5668\u8FD8\u6CA1\u51C6\u5907\u597D\uFF0C\u8BF7\u7A0D\u540E\u518D\u8BD5\u3002");
      return;
    }
    fileInputRef.current.click();
  };
  const handleFileInputChange = async (event) => {
    const selectedFile = event.target.files?.[0];
    event.target.value = "";
    if (selectedFile) await saveAndInsertFile(selectedFile, pendingFileRangeRef.current || currentSelectionRange());
  };
  const getContextRange = () => {
    const textarea = textAreaRef.current;
    const fallback = lastSelectionRangeRef.current;
    const start = contextMenu?.start ?? fallback?.start ?? textarea?.selectionStart ?? editContent.length;
    const end = contextMenu?.end ?? fallback?.end ?? textarea?.selectionEnd ?? editContent.length;
    return normalizeRange({ start, end });
  };
  const closeContextMenu = () => setContextMenu(null);
  useEffect(() => {
    if (!contextMenu) return;
    const close = () => setContextMenu(null);
    const handlePointerDown = (event) => {
      const target = event.target;
      if (target && contextMenuRef.current?.contains(target)) return;
      close();
    };
    const handleKeyDown = (event) => {
      if (event.key === "Escape") close();
    };
    window.addEventListener("pointerdown", handlePointerDown);
    window.addEventListener("resize", close);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("pointerdown", handlePointerDown);
      window.removeEventListener("resize", close);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [contextMenu]);
  const replaceContextSelection = (text, cursorOffset = text.length) => {
    const range = getContextRange();
    closeContextMenu();
    replaceRange(range.start, range.end, text, cursorOffset);
  };
  const copySelectedText = async () => {
    const range = getContextRange();
    if (range.start === range.end) return;
    await navigator.clipboard?.writeText(editContent.slice(range.start, range.end));
    closeContextMenu();
    flashEditorMessage("\u5DF2\u590D\u5236\u3002");
  };
  const cutSelectedText = async () => {
    const range = getContextRange();
    if (range.start === range.end) return;
    await navigator.clipboard?.writeText(editContent.slice(range.start, range.end));
    closeContextMenu();
    replaceRange(range.start, range.end, "", 0);
  };
  const pasteClipboardText = async () => {
    const range = getContextRange();
    try {
      const text = await navigator.clipboard.readText();
      closeContextMenu();
      if (text) replaceRange(range.start, range.end, text);
    } catch {
      flashEditorMessage("\u8BF7\u4F7F\u7528 Ctrl+V \u7C98\u8D34\u3002");
    }
  };
  const wrapContextSelection = (before, after, placeholder) => {
    const range = getContextRange();
    const selected = editContent.slice(range.start, range.end) || placeholder;
    replaceContextSelection(`${before}${selected}${after}`, before.length + selected.length);
  };
  const prefixContextLines = (prefix, placeholder) => {
    const range = getContextRange();
    const selected = editContent.slice(range.start, range.end) || placeholder;
    replaceContextSelection(selected.split("\n").map((line) => line ? prefix + line : prefix.trimEnd()).join("\n"));
  };
  const applyContextColor = (type, color) => {
    const range = getContextRange();
    const selected = editContent.slice(range.start, range.end) || "\u6587\u672C";
    replaceContextSelection(`[${escapeMarkdownLinkText(selected)}](king-wiki-${type}:${color.token})`);
  };
  const addBookmark = () => {
    const range = getContextRange();
    const selected = editContent.slice(range.start, range.end) || "\u4E66\u7B7E";
    replaceContextSelection(`\u{1F516} [${escapeMarkdownLinkText(selected)}](king-wiki-bookmark:bookmark-${Date.now().toString(36)})`);
  };
  const addComment = () => {
    const range = getContextRange();
    const selected = editContent.slice(range.start, range.end) || "\u6279\u6CE8";
    const comment = window.prompt("\u6279\u6CE8\u5185\u5BB9", "");
    if (comment === null) return;
    replaceContextSelection(`[${escapeMarkdownLinkText(selected)}](king-wiki-comment:comment-${Date.now().toString(36)}${comment.trim() ? ` "${escapeMarkdownTitle(comment.trim())}"` : ""})`);
  };
  const clearContextFormatting = () => {
    const range = getContextRange();
    if (range.start !== range.end) replaceContextSelection(stripMarkdownFormatting(editContent.slice(range.start, range.end)));
  };
  const runContextAiAction = async (action) => {
    if (!file || aiBusy) return;
    const range = getContextRange();
    const selected = editContent.slice(range.start, range.end);
    if (!selected.trim()) return;
    const lang = action === "translate" ? window.prompt("\u76EE\u6807\u8BED\u8A00", "\u4E2D\u6587") : void 0;
    if (action === "translate" && lang === null) return;
    const question = action === "ask" ? window.prompt("\u60F3\u95EE AI \u4EC0\u4E48\uFF1F", "\u8BF7\u89E3\u91CA\u8FD9\u6BB5\u5185\u5BB9\u7684\u8981\u70B9") : void 0;
    if (action === "ask" && question === null) return;
    closeContextMenu();
    setAiBusy(action);
    try {
      const result = await runAiTextAction({ action, text: selected, context: editContent, targetLanguage: lang || void 0, config: db.getSettings().aiModel });
      if (action === "translate") replaceRange(range.start, range.end, result.trim());
      else replaceRange(range.end, range.end, `

${action === "ask" ? `### AI \u95EE\u7B54

> ${question || ""}

` : ""}${result.trim()}`);
      flashEditorMessage("AI \u5904\u7406\u5B8C\u6210\u3002");
    } catch (error) {
      flashEditorMessage(error instanceof Error ? error.message : "AI \u5904\u7406\u5931\u8D25\u3002");
    } finally {
      setAiBusy(null);
    }
  };
  const handleEditorContextMenu = (event) => {
    event.preventDefault();
    event.currentTarget.focus();
    setSlashOpen(false);
    setTablePickerOpen(false);
    const margin = 12;
    const menuWidth = 352;
    const maxHeight = Math.max(260, Math.min(620, window.innerHeight - margin * 2));
    const left = Math.max(margin, Math.min(event.clientX, window.innerWidth - menuWidth - margin));
    const top = Math.max(margin, Math.min(event.clientY, window.innerHeight - maxHeight - margin));
    const currentRange = normalizeRange({ start: event.currentTarget.selectionStart, end: event.currentTarget.selectionEnd });
    const contextRange = currentRange.start === currentRange.end && lastSelectionRangeRef.current ? lastSelectionRangeRef.current : rememberSelectionRange(currentRange);
    setContextMenu({ left, top, maxHeight, start: contextRange.start, end: contextRange.end });
  };
  const runAiAction = async (action) => {
    if (action === "ask" || !file || aiBusy) return;
    const range = currentSelectionRange();
    const selected = editContent.slice(range.start, range.end);
    const source = action === "continue" ? editContent.slice(0, range.end || editContent.length) : selected || editContent;
    if (!source.trim()) return;
    const lang = action === "translate" ? window.prompt("\u76EE\u6807\u8BED\u8A00", "\u4E2D\u6587") : void 0;
    if (action === "translate" && lang === null) return;
    setAiBusy(action);
    try {
      const result = await runAiTextAction({ action, text: source, context: editContent, targetLanguage: lang || void 0, config: db.getSettings().aiModel });
      if (action === "continue") replaceRange(range.end || editContent.length, range.end || editContent.length, `

${result.trim()}`);
      else if (selected) replaceRange(range.start, range.end, result.trim());
      else handleContentChange(result.trim());
      flashEditorMessage("AI \u5904\u7406\u5B8C\u6210\u3002");
    } catch (error) {
      flashEditorMessage(error instanceof Error ? error.message : "AI \u5904\u7406\u5931\u8D25\u3002");
    } finally {
      setAiBusy(null);
    }
  };
  const openTablePicker = () => {
    const textarea = textAreaRef.current;
    if (textarea) setSlashPosition(caretViewportPosition(textarea, textarea.selectionStart));
    setTablePickerOpen(true);
  };
  const applyCommand = (command) => {
    if (command.action === "table") {
      setTablePickerOpen(true);
      setSlashOpen(false);
      return;
    }
    if (command.action === "image") {
      openImagePicker(slashRange);
      setSlashOpen(false);
      return;
    }
    if (command.action === "file") {
      openFilePicker(slashRange);
      setSlashOpen(false);
      return;
    }
    if (command.action === "link") {
      insertLink(slashRange);
      setSlashOpen(false);
      return;
    }
    if (command.action === "daily-template" || command.action === "meeting-template" || command.action === "weekly-template") {
      const text2 = buildTemplate(command.action);
      setSlashOpen(false);
      if (text2) {
        const range2 = slashRange;
        if (range2) replaceRange(range2.start, range2.end, text2);
        else insertBlock(text2);
      }
      return;
    }
    const text = command.insert || "";
    const offset = command.cursorOffset ?? text.length;
    const range = slashRange;
    setSlashOpen(false);
    setSlashRange(null);
    setSlashQuery("");
    if (range) replaceRange(range.start, range.end, text, offset);
    else insertBlock(text);
  };
  const insertTableFromPicker = (rows, cols) => {
    const table = makeTable(rows, cols);
    const range = slashRange;
    setTablePickerOpen(false);
    setSlashOpen(false);
    setSlashRange(null);
    if (range) replaceRange(range.start, range.end, table);
    else insertBlock(table);
  };
  const updateSlashState = (value, cursor) => {
    const line = value.slice(0, cursor).split("\n").pop() || "";
    const match = line.match(/(?:^|\s)\/([\w\-\u4e00-\u9fa5]*)$/);
    if (!match) {
      setSlashOpen(false);
      return;
    }
    const start = cursor - match[0].trimStart().length;
    setSlashOpen(true);
    setSlashQuery(match[1]);
    setSlashRange({ start, end: cursor });
    if (textAreaRef.current) setSlashPosition(caretViewportPosition(textAreaRef.current, cursor));
  };
  const handleEditorChange = (value) => {
    handleContentChange(value);
    requestAnimationFrame(() => {
      if (textAreaRef.current) updateSlashState(value, textAreaRef.current.selectionStart);
    });
  };
  const openAiContinueDialog = (triggerStart, triggerEnd) => {
    if (!file || aiBusy) return;
    setSlashOpen(false);
    setTablePickerOpen(false);
    setAiContinueInstruction("");
    setAiContinueDialog({ triggerStart, triggerEnd });
    requestAnimationFrame(() => aiContinueInputRef.current?.focus());
  };
  const closeAiContinueDialog = () => {
    if (aiBusy) return;
    setAiContinueDialog(null);
    setAiContinueInstruction("");
    requestAnimationFrame(() => textAreaRef.current?.focus());
  };
  const submitAiContinueDialog = async () => {
    if (!file || !aiContinueDialog || aiBusy) return;
    const { triggerStart, triggerEnd } = aiContinueDialog;
    const source = editContent.slice(0, triggerStart);
    const instruction = aiContinueInstruction.trim();
    if (!source.trim() && !instruction) {
      flashEditorMessage("\u9700\u8981\u4E00\u4E9B\u5185\u5BB9\u6216\u6307\u4EE4\u624D\u80FD\u7EED\u5199\u3002");
      return;
    }
    const context = instruction ? `${source}

\u7528\u6237\u6307\u4EE4\uFF1A${instruction}` : source;
    setAiBusy("continue");
    try {
      const result = await runAiTextAction({ action: "continue", text: context, context, config: db.getSettings().aiModel });
      const prefix = triggerStart > 0 && !editContent.slice(0, triggerStart).endsWith("\n") ? "\n\n" : "";
      replaceRange(triggerStart, triggerEnd, `${prefix}${result.trim()}`);
      setAiContinueDialog(null);
      setAiContinueInstruction("");
      flashEditorMessage("AI \u7EED\u5199\u5B8C\u6210\u3002");
    } catch (error) {
      flashEditorMessage(error instanceof Error ? error.message : "AI \u7EED\u5199\u5931\u8D25\u3002");
    } finally {
      setAiBusy(null);
    }
  };
  const handleEditorKeyDown = (event) => {
    const textarea = event.currentTarget;
    const hasModifier = event.ctrlKey || event.metaKey || event.altKey;
    if (slashOpen) {
      const hasQuery = slashQuery.trim().length > 0;
      if (event.key === "Escape") {
        event.preventDefault();
        setSlashOpen(false);
        return;
      }
      if (!hasQuery && event.key === "ArrowLeft") {
        event.preventDefault();
        setSlashFocusTarget("categories");
        moveSlashCategory(-1);
        return;
      }
      if (!hasQuery && event.key === "ArrowRight") {
        event.preventDefault();
        setSlashFocusTarget("categories");
        moveSlashCategory(1);
        return;
      }
      if (!hasQuery && slashFocusTarget === "categories" && event.key === "ArrowUp") {
        event.preventDefault();
        moveSlashCategory(-1);
        return;
      }
      if (!hasQuery && slashFocusTarget === "categories" && event.key === "ArrowDown") {
        event.preventDefault();
        moveSlashCategory(1);
        return;
      }
      if (!hasQuery && slashFocusTarget === "categories" && (event.key === "Enter" || event.key === "Tab")) {
        event.preventDefault();
        setSlashFocusTarget("commands");
        return;
      }
      if (event.key === "ArrowDown" && filteredSlashCommands.length) {
        event.preventDefault();
        setSlashFocusTarget("commands");
        setSlashIndex((index) => (index + 1) % filteredSlashCommands.length);
        return;
      }
      if (event.key === "ArrowUp" && filteredSlashCommands.length) {
        event.preventDefault();
        setSlashFocusTarget("commands");
        setSlashIndex((index) => (index - 1 + filteredSlashCommands.length) % filteredSlashCommands.length);
        return;
      }
      if ((event.key === "Enter" || event.key === "Tab") && filteredSlashCommands.length) {
        event.preventDefault();
        applyCommand(filteredSlashCommands[Math.min(slashIndex, filteredSlashCommands.length - 1)]);
        return;
      }
    }
    if (event.key === " " && !hasModifier && !slashOpen && !tablePickerOpen && !aiBusy && !aiContinueDialog && !event.nativeEvent.isComposing && textarea.selectionStart === textarea.selectionEnd && editContent.slice(Math.max(0, textarea.selectionStart - 2), textarea.selectionStart) === "  ") {
      event.preventDefault();
      openAiContinueDialog(textarea.selectionStart - 2, textarea.selectionStart);
    }
  };
  const moveSlashCategory = (direction) => {
    const current = slashCategoryItems.findIndex((category) => category.name === slashCategory);
    const next = (Math.max(0, current) + direction + slashCategoryItems.length) % slashCategoryItems.length;
    setSlashCategory(slashCategoryItems[next].name);
    setSlashIndex(0);
  };
  const updateSharedScrollMetrics = () => {
    const nextHeight = Math.max(editorContentRef.current?.scrollHeight ?? 0, previewContentRef.current?.scrollHeight ?? 0, editorViewportRef.current?.clientHeight ?? 1, 1);
    setSharedScrollHeight(nextHeight);
  };
  useEffect(() => {
    updateSharedScrollMetrics();
  }, [editContent, viewMode]);
  const handleSharedScroll = () => setSharedScrollTop(sharedScrollRef.current?.scrollTop ?? 0);
  const handleSyncedWheel = (event) => {
    if (!sharedScrollRef.current) return;
    event.preventDefault();
    sharedScrollRef.current.scrollTop += event.deltaY;
  };
  const rollbackToVersion = async (version) => {
    if (!file) return;
    setEditContent(version.content);
    pushEditHistory(version.content);
    await doSave(version.content);
    setHistoryOpen(false);
  };
  const formatVersionTime = (value) => {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? value : date.toLocaleString("zh-CN", { hour12: false });
  };
  useEffect(() => {
    if (!headingTargetId || !previewViewportRef.current) return;
    requestAnimationFrame(() => {
      previewViewportRef.current?.querySelector(`#${CSS.escape(headingTargetId)}`)?.scrollIntoView({ block: "start" });
      onHeadingTargetHandled?.();
    });
  }, [headingTargetId, onHeadingTargetHandled]);
  const renderEditorHeader = () => {
    const saveStatusText = saveStatus === "saved" ? "\u5DF2\u4FDD\u5B58" : saveStatus === "saving" ? "\u4FDD\u5B58\u4E2D" : "\u672A\u4FDD\u5B58";
    return /* @__PURE__ */ jsxs("div", { className: "flex h-10 items-center gap-2 border-b border-border-light dark:border-border-dark bg-surface-light dark:bg-surface-dark px-3", children: [
      /* @__PURE__ */ jsxs("div", { className: "flex items-center gap-1 shrink-0", children: [
        /* @__PURE__ */ jsx("button", { className: "btn-icon", onClick: onToggleSidebar, title: sidebarCollapsed ? "\u663E\u793A\u6587\u4EF6\u680F" : "\u9690\u85CF\u6587\u4EF6\u680F", disabled: !onToggleSidebar, children: sidebarCollapsed ? /* @__PURE__ */ jsx(PanelLeftOpen, { size: 15 }) : /* @__PURE__ */ jsx(PanelLeftClose, { size: 15 }) }),
        /* @__PURE__ */ jsx("button", { className: "btn-icon", onClick: onToggleToc, title: tocCollapsed ? "\u5C55\u5F00\u76EE\u5F55" : "\u9690\u85CF\u76EE\u5F55", disabled: !file || !onToggleToc, children: tocCollapsed ? /* @__PURE__ */ jsx(PanelLeftOpen, { size: 15 }) : /* @__PURE__ */ jsx(PanelLeftClose, { size: 15 }) }),
        /* @__PURE__ */ jsx("button", { className: "btn-icon", onClick: onReplace, title: "\u66FF\u6362\u5F53\u524D\u6587\u4EF6\uFF0C\u5FEB\u6377\u952E Ctrl+H", disabled: !file || !onReplace, children: /* @__PURE__ */ jsx(Search, { size: 15 }) })
      ] }),
      /* @__PURE__ */ jsxs("div", { className: "min-w-0 flex flex-1 items-center gap-2 border-l border-border-light dark:border-border-dark pl-3", children: [
        file && saveStatus === "unsaved" && /* @__PURE__ */ jsx("span", { className: "text-amber-500 text-sm font-bold", children: "*" }),
        /* @__PURE__ */ jsx("h1", { className: "truncate text-sm font-medium leading-snug text-text-light dark:text-text-dark", title: file?.fileName || "\u672A\u6253\u5F00\u6587\u4EF6", children: file ? file.name : "\u672A\u6253\u5F00\u6587\u4EF6" }),
        file && /* @__PURE__ */ jsx("span", { className: "rounded-full bg-surface-light-alt dark:bg-surface-dark-alt px-2 py-0.5 text-[11px] text-text-light-secondary dark:text-text-dark-secondary", children: saveStatusText })
      ] }),
      /* @__PURE__ */ jsxs("div", { className: "flex items-center gap-1 shrink-0", children: [
        /* @__PURE__ */ jsx("button", { className: "btn-icon", onClick: () => applyEditHistory(-1), disabled: !file || !editHistoryState.canUndo, title: "\u64A4\u9500", children: /* @__PURE__ */ jsx(Undo2, { size: 15 }) }),
        /* @__PURE__ */ jsx("button", { className: "btn-icon", onClick: () => applyEditHistory(1), disabled: !file || !editHistoryState.canRedo, title: "\u91CD\u505A", children: /* @__PURE__ */ jsx(Redo2, { size: 15 }) }),
        /* @__PURE__ */ jsx("button", { className: "btn-icon", onClick: () => {
          refreshVersions();
          setHistoryOpen((value) => !value);
        }, disabled: !file, title: "\u5386\u53F2\u7248\u672C", children: /* @__PURE__ */ jsx(History, { size: 15 }) }),
        /* @__PURE__ */ jsx("span", { className: "mx-1 h-4 w-px bg-border-light dark:bg-border-dark" }),
        /* @__PURE__ */ jsx("button", { className: "btn-icon", onClick: () => {
          setViewMode("edit");
          setPreviewEditing(false);
        }, disabled: !file, title: "\u7F16\u8F91", children: /* @__PURE__ */ jsx(Edit3, { size: 15 }) }),
        /* @__PURE__ */ jsx("button", { className: "btn-icon", onClick: () => {
          setViewMode("both");
          setPreviewEditing(false);
        }, disabled: !file, title: "\u7F16\u8F91\u548C\u9884\u89C8", children: /* @__PURE__ */ jsx(Columns, { size: 15 }) }),
        /* @__PURE__ */ jsx("button", { className: "btn-icon", onClick: () => {
          setViewMode("preview");
          setPreviewEditing(false);
        }, disabled: !file, title: "\u9884\u89C8", children: /* @__PURE__ */ jsx(Eye, { size: 15 }) })
      ] })
    ] });
  };
  const renderToolbar = () => /* @__PURE__ */ jsxs("div", { className: "flex flex-wrap items-center gap-1 border-b border-border-light dark:border-border-dark bg-surface-light-alt dark:bg-surface-dark-alt px-4 py-1.5", children: [
    /* @__PURE__ */ jsx("button", { className: "editor-tool-btn", onClick: () => insertAtSelection("**", "**", "\u52A0\u7C97\u6587\u672C"), title: "\u52A0\u7C97", children: /* @__PURE__ */ jsx(Bold, { size: 14 }) }),
    /* @__PURE__ */ jsx("button", { className: "editor-tool-btn", onClick: () => insertAtSelection("*", "*", "\u659C\u4F53\u6587\u672C"), title: "\u659C\u4F53", children: /* @__PURE__ */ jsx(Italic, { size: 14 }) }),
    /* @__PURE__ */ jsx("button", { className: "editor-tool-btn", onClick: () => insertBlock("# \u4E00\u7EA7\u6807\u9898"), title: "\u4E00\u7EA7\u6807\u9898", children: /* @__PURE__ */ jsx(Heading1, { size: 15 }) }),
    /* @__PURE__ */ jsx("button", { className: "editor-tool-btn", onClick: () => insertBlock("- \u5217\u8868\u9879"), title: "\u5217\u8868", children: /* @__PURE__ */ jsx(List, { size: 15 }) }),
    /* @__PURE__ */ jsx("button", { className: "editor-tool-btn", onClick: () => openImagePicker(), title: "\u9009\u62E9\u672C\u5730\u56FE\u7247", children: /* @__PURE__ */ jsx(ImageIcon, { size: 15 }) }),
    /* @__PURE__ */ jsx("button", { className: "editor-tool-btn", onClick: () => insertLink(), title: "\u63D2\u5165\u94FE\u63A5", children: /* @__PURE__ */ jsx(Link, { size: 15 }) }),
    /* @__PURE__ */ jsx("button", { className: "editor-tool-btn", onClick: () => openFilePicker(), title: "\u9009\u62E9\u672C\u5730\u6587\u4EF6\u9644\u4EF6", children: /* @__PURE__ */ jsx(Paperclip, { size: 15 }) }),
    /* @__PURE__ */ jsx("button", { className: "editor-tool-btn", onClick: openTablePicker, title: "\u8868\u683C", children: /* @__PURE__ */ jsx(Table, { size: 15 }) }),
    /* @__PURE__ */ jsx("button", { className: "editor-tool-btn", onClick: () => void runAiAction("proofread"), disabled: Boolean(aiBusy), title: "\u667A\u80FD\u6821\u5BF9", children: /* @__PURE__ */ jsx(Wand2, { size: 15 }) }),
    /* @__PURE__ */ jsx("button", { className: "editor-tool-btn", onClick: () => void runAiAction("translate"), disabled: Boolean(aiBusy), title: "\u667A\u80FD\u7FFB\u8BD1", children: /* @__PURE__ */ jsx(Languages, { size: 15 }) }),
    /* @__PURE__ */ jsx("button", { className: "editor-tool-btn", onClick: () => void runAiAction("continue"), disabled: Boolean(aiBusy), title: "\u667A\u80FD\u7EED\u5199", children: /* @__PURE__ */ jsx(Sparkles, { size: 15 }) }),
    /* @__PURE__ */ jsx("span", { className: "ml-2 text-xs text-text-light-secondary dark:text-text-dark-secondary", children: aiBusy ? "\u667A\u80FD\u52A9\u624B\u6B63\u5728\u5904\u7406..." : editorMessage })
  ] });
  const runMenuAction = (event, action) => {
    event.preventDefault();
    event.stopPropagation();
    void action();
  };
  const renderEditorContextMenu = () => {
    if (!contextMenu) return null;
    const range = getContextRange();
    const hasSelection = range.start !== range.end;
    const selectedText = editContent.slice(range.start, range.end);
    const menu = /* @__PURE__ */ jsxs("div", { className: "editor-context-menu", ref: contextMenuRef, style: { left: contextMenu.left, top: contextMenu.top, maxHeight: contextMenu.maxHeight }, onPointerDown: (event) => event.stopPropagation(), onMouseDown: (event) => event.stopPropagation(), onClick: (event) => event.stopPropagation(), children: [
      /* @__PURE__ */ jsx("div", { className: "editor-context-menu-title", children: hasSelection ? `\u5DF2\u9009\u62E9 ${selectedText.length} \u4E2A\u5B57\u7B26` : "\u7F16\u8F91\u52A9\u624B" }),
      /* @__PURE__ */ jsxs("div", { className: "editor-context-menu-actions", children: [
        /* @__PURE__ */ jsxs("button", { type: "button", className: "editor-context-menu-action", onMouseDown: (event) => runMenuAction(event, copySelectedText), disabled: !hasSelection, children: [
          /* @__PURE__ */ jsx(Copy, { size: 15 }),
          /* @__PURE__ */ jsx("span", { children: "\u590D\u5236" }),
          /* @__PURE__ */ jsx("small", { children: "Ctrl+C" })
        ] }),
        /* @__PURE__ */ jsxs("button", { type: "button", className: "editor-context-menu-action", onMouseDown: (event) => runMenuAction(event, cutSelectedText), disabled: !hasSelection, children: [
          /* @__PURE__ */ jsx(Scissors, { size: 15 }),
          /* @__PURE__ */ jsx("span", { children: "\u526A\u5207" }),
          /* @__PURE__ */ jsx("small", { children: "Ctrl+X" })
        ] }),
        /* @__PURE__ */ jsxs("button", { type: "button", className: "editor-context-menu-action", onMouseDown: (event) => runMenuAction(event, pasteClipboardText), children: [
          /* @__PURE__ */ jsx(Clipboard, { size: 15 }),
          /* @__PURE__ */ jsx("span", { children: "\u7C98\u8D34" }),
          /* @__PURE__ */ jsx("small", { children: "Ctrl+V" })
        ] })
      ] }),
      /* @__PURE__ */ jsx("div", { className: "editor-context-menu-divider" }),
      /* @__PURE__ */ jsxs("div", { className: "editor-context-menu-group-label", children: [
        /* @__PURE__ */ jsx(PaintBucket, { size: 13 }),
        "\u683C\u5F0F"
      ] }),
      /* @__PURE__ */ jsxs("button", { type: "button", className: "editor-context-menu-item", onMouseDown: (event) => runMenuAction(event, () => wrapContextSelection("**", "**", "\u52A0\u7C97\u6587\u672C")), children: [
        /* @__PURE__ */ jsx(Bold, { size: 14 }),
        "\u52A0\u7C97"
      ] }),
      /* @__PURE__ */ jsxs("button", { type: "button", className: "editor-context-menu-item", onMouseDown: (event) => runMenuAction(event, () => wrapContextSelection("*", "*", "\u659C\u4F53\u6587\u672C")), children: [
        /* @__PURE__ */ jsx(Italic, { size: 14 }),
        "\u659C\u4F53"
      ] }),
      /* @__PURE__ */ jsxs("button", { type: "button", className: "editor-context-menu-item", onMouseDown: (event) => runMenuAction(event, () => wrapContextSelection("`", "`", "\u4EE3\u7801")), children: [
        /* @__PURE__ */ jsx(Code2, { size: 14 }),
        "\u884C\u5185\u4EE3\u7801"
      ] }),
      /* @__PURE__ */ jsxs("button", { type: "button", className: "editor-context-menu-item", onMouseDown: (event) => runMenuAction(event, () => prefixContextLines("> ", "\u5F15\u7528\u5185\u5BB9")), children: [
        /* @__PURE__ */ jsx(Quote, { size: 14 }),
        "\u5F15\u7528"
      ] }),
      /* @__PURE__ */ jsxs("button", { type: "button", className: "editor-context-menu-item", onMouseDown: (event) => runMenuAction(event, clearContextFormatting), disabled: !hasSelection, children: [
        /* @__PURE__ */ jsx(Eraser, { size: 14 }),
        "\u6E05\u9664\u683C\u5F0F"
      ] }),
      /* @__PURE__ */ jsx("div", { className: "editor-context-menu-divider" }),
      /* @__PURE__ */ jsxs("div", { className: "editor-context-menu-quick-grid", children: [
        /* @__PURE__ */ jsxs("button", { type: "button", className: "editor-context-menu-chip", onMouseDown: (event) => runMenuAction(event, () => {
          closeContextMenu();
          insertLink(range);
        }), children: [
          /* @__PURE__ */ jsx(Link, { size: 13 }),
          "\u94FE\u63A5"
        ] }),
        /* @__PURE__ */ jsxs("button", { type: "button", className: "editor-context-menu-chip", onMouseDown: (event) => runMenuAction(event, () => {
          closeContextMenu();
          openImagePicker(range);
        }), children: [
          /* @__PURE__ */ jsx(ImageIcon, { size: 13 }),
          "\u56FE\u7247"
        ] }),
        /* @__PURE__ */ jsxs("button", { type: "button", className: "editor-context-menu-chip", onMouseDown: (event) => runMenuAction(event, () => {
          closeContextMenu();
          openFilePicker(range);
        }), children: [
          /* @__PURE__ */ jsx(Paperclip, { size: 13 }),
          "\u9644\u4EF6"
        ] }),
        /* @__PURE__ */ jsxs("button", { type: "button", className: "editor-context-menu-chip", onMouseDown: (event) => runMenuAction(event, addBookmark), children: [
          /* @__PURE__ */ jsx(Bookmark, { size: 13 }),
          "\u4E66\u7B7E"
        ] }),
        /* @__PURE__ */ jsxs("button", { type: "button", className: "editor-context-menu-chip", onMouseDown: (event) => runMenuAction(event, addComment), children: [
          /* @__PURE__ */ jsx(MessageSquare, { size: 13 }),
          "\u6279\u6CE8"
        ] }),
        /* @__PURE__ */ jsxs("button", { type: "button", className: "editor-context-menu-chip", onMouseDown: (event) => runMenuAction(event, () => replaceContextSelection(makeTable(2, 3))), children: [
          /* @__PURE__ */ jsx(Table, { size: 13 }),
          "\u8868\u683C"
        ] })
      ] }),
      /* @__PURE__ */ jsx("div", { className: "editor-context-menu-divider" }),
      /* @__PURE__ */ jsxs("div", { className: "editor-context-menu-group-label", children: [
        /* @__PURE__ */ jsx(Palette, { size: 13 }),
        "\u6587\u5B57\u989C\u8272"
      ] }),
      /* @__PURE__ */ jsx("div", { className: "editor-context-menu-colors", children: fontColorChoices.map((color) => /* @__PURE__ */ jsxs("button", { type: "button", className: "editor-context-menu-color", onMouseDown: (event) => runMenuAction(event, () => applyContextColor("color", color)), children: [
        /* @__PURE__ */ jsx("span", { className: "editor-context-menu-color-dot", style: { backgroundColor: color.value } }),
        color.label
      ] }, color.token)) }),
      /* @__PURE__ */ jsxs("div", { className: "editor-context-menu-group-label", children: [
        /* @__PURE__ */ jsx(PaintBucket, { size: 13 }),
        "\u80CC\u666F\u989C\u8272"
      ] }),
      /* @__PURE__ */ jsx("div", { className: "editor-context-menu-colors", children: backgroundColorChoices.map((color) => /* @__PURE__ */ jsxs("button", { type: "button", className: "editor-context-menu-color", onMouseDown: (event) => runMenuAction(event, () => applyContextColor("bg", color)), children: [
        /* @__PURE__ */ jsx("span", { className: "editor-context-menu-color-dot", style: { backgroundColor: color.value } }),
        color.label
      ] }, color.token)) }),
      /* @__PURE__ */ jsx("div", { className: "editor-context-menu-divider" }),
      /* @__PURE__ */ jsxs("div", { className: "editor-context-menu-group-label", children: [
        /* @__PURE__ */ jsx(Sparkles, { size: 13 }),
        "AI"
      ] }),
      /* @__PURE__ */ jsxs("div", { className: "editor-context-menu-ai-grid", children: [
        /* @__PURE__ */ jsxs("button", { type: "button", className: "editor-context-menu-ai-card", onMouseDown: (event) => runMenuAction(event, () => runContextAiAction("continue")), disabled: !hasSelection || Boolean(aiBusy), children: [
          /* @__PURE__ */ jsx("span", { className: "editor-context-menu-primary-text", children: "\u7EED\u5199" }),
          /* @__PURE__ */ jsx("small", { children: "\u63A5\u7740\u8FD9\u6BB5\u5199" })
        ] }),
        /* @__PURE__ */ jsxs("button", { type: "button", className: "editor-context-menu-ai-card", onMouseDown: (event) => runMenuAction(event, () => runContextAiAction("translate")), disabled: !hasSelection || Boolean(aiBusy), children: [
          /* @__PURE__ */ jsx("span", { className: "editor-context-menu-primary-text", children: "\u7FFB\u8BD1" }),
          /* @__PURE__ */ jsx("small", { children: "\u9009\u62E9\u76EE\u6807\u8BED\u8A00" })
        ] }),
        /* @__PURE__ */ jsxs("button", { type: "button", className: "editor-context-menu-ai-card", onMouseDown: (event) => runMenuAction(event, () => runContextAiAction("ask")), disabled: !hasSelection || Boolean(aiBusy), children: [
          /* @__PURE__ */ jsx("span", { className: "editor-context-menu-primary-text", children: "\u63D0\u95EE" }),
          /* @__PURE__ */ jsx("small", { children: "\u89E3\u91CA\u9009\u4E2D\u5185\u5BB9" })
        ] })
      ] })
    ] });
    return createPortal(menu, document.body);
  };
  const renderSlashMenu = () => /* @__PURE__ */ jsxs(Fragment, { children: [
    slashOpen && /* @__PURE__ */ jsxs("div", { className: "slash-menu", style: slashPosition || void 0, children: [
      /* @__PURE__ */ jsxs("div", { className: "slash-menu-header", children: [
        /* @__PURE__ */ jsx("span", { children: "\u63D2\u5165\u5185\u5BB9" }),
        /* @__PURE__ */ jsx("span", { children: "\u2190/\u2192 \u5207\u6362\u5206\u7C7B \xB7 \u2191/\u2193 \u9009\u62E9 \xB7 Enter \u63D2\u5165" })
      ] }),
      /* @__PURE__ */ jsxs("div", { className: "slash-menu-body", children: [
        /* @__PURE__ */ jsx("div", { className: "slash-menu-categories", children: slashCategoryItems.map((category) => /* @__PURE__ */ jsxs("button", { className: `slash-menu-category-btn ${category.name === slashCategory ? "slash-menu-category-btn-active " : ""}${slashFocusTarget === "categories" && category.name === slashCategory ? "slash-menu-category-btn-focused" : ""}`, onMouseDown: (event) => {
          event.preventDefault();
          setSlashCategory(category.name);
          setSlashIndex(0);
          setSlashFocusTarget("categories");
        }, children: [
          /* @__PURE__ */ jsx("span", { children: category.name }),
          /* @__PURE__ */ jsx("span", { children: category.count })
        ] }, category.name)) }),
        /* @__PURE__ */ jsx("div", { className: "slash-menu-results", children: /* @__PURE__ */ jsx("div", { className: "slash-menu-list", children: filteredSlashCommands.length ? filteredSlashCommands.map((command, index) => /* @__PURE__ */ jsxs("button", { className: `slash-menu-item ${slashFocusTarget === "commands" && index === slashIndex ? "slash-menu-item-active" : ""}`, onMouseDown: (event) => {
          event.preventDefault();
          applyCommand(command);
        }, children: [
          /* @__PURE__ */ jsxs("span", { children: [
            /* @__PURE__ */ jsx("span", { className: "block font-medium", children: command.label }),
            /* @__PURE__ */ jsx("span", { className: "block text-xs text-text-light-secondary dark:text-text-dark-secondary", children: command.hint })
          ] }),
          /* @__PURE__ */ jsx("span", { className: "slash-menu-category", children: command.category })
        ] }, command.key)) : /* @__PURE__ */ jsx("div", { className: "px-3 py-6 text-center text-sm text-text-light-secondary dark:text-text-dark-secondary", children: "\u6CA1\u6709\u5339\u914D\u7684\u547D\u4EE4" }) }) })
      ] }),
      /* @__PURE__ */ jsx("div", { className: "slash-menu-footer", children: "\u76F4\u63A5\u8F93\u5165\u5173\u952E\u8BCD\u641C\u7D22\uFF1B\u7A7A\u641C\u7D22\u65F6\u53EF\u7528\u5DE6\u53F3\u65B9\u5411\u952E\u6D4F\u89C8\u5206\u7C7B\u3002" })
    ] }),
    tablePickerOpen && /* @__PURE__ */ jsx("div", { className: "table-picker", style: slashPosition || void 0, children: /* @__PURE__ */ jsx("div", { className: "grid grid-cols-6 gap-1", children: Array.from({ length: 36 }, (_, index) => {
      const rows = Math.floor(index / 6) + 1;
      const cols = index % 6 + 1;
      return /* @__PURE__ */ jsx("button", { className: "table-picker-cell", onMouseDown: (event) => {
        event.preventDefault();
        insertTableFromPicker(rows, cols);
      }, title: `${rows} \u884C \xD7 ${cols} \u5217` }, `${rows}-${cols}`);
    }) }) })
  ] });
  const renderHistoryPanel = () => historyOpen && /* @__PURE__ */ jsxs("div", { className: "history-panel", children: [
    /* @__PURE__ */ jsxs("div", { className: "flex items-center justify-between border-b border-border-light dark:border-border-dark px-3 py-2", children: [
      /* @__PURE__ */ jsx("span", { children: "\u5386\u53F2\u7248\u672C" }),
      /* @__PURE__ */ jsx("button", { className: "btn-icon", onClick: () => setHistoryOpen(false), children: /* @__PURE__ */ jsx(X, { size: 14 }) })
    ] }),
    /* @__PURE__ */ jsx("div", { className: "max-h-[60vh] overflow-auto p-2 text-xs", children: versions.map((version) => /* @__PURE__ */ jsx("div", { className: "mb-2 rounded border border-border-light dark:border-border-dark p-2", children: /* @__PURE__ */ jsxs("div", { className: "flex justify-between", children: [
      /* @__PURE__ */ jsx("span", { children: formatVersionTime(version.createdAt) }),
      /* @__PURE__ */ jsx("button", { className: "btn-ghost", onClick: () => void rollbackToVersion(version), children: "\u6062\u590D" })
    ] }) }, version.id)) })
  ] });
  const renderAiContinueDialog = () => aiContinueDialog && /* @__PURE__ */ jsx("div", { className: "ai-continue-backdrop", onMouseDown: (event) => {
    if (event.target === event.currentTarget) closeAiContinueDialog();
  }, children: /* @__PURE__ */ jsxs("div", { className: "ai-continue-dialog", onMouseDown: (event) => event.stopPropagation(), children: [
    /* @__PURE__ */ jsxs("div", { className: "ai-continue-header", children: [
      /* @__PURE__ */ jsxs("div", { children: [
        /* @__PURE__ */ jsx("div", { className: "text-sm font-semibold", children: "AI \u7EED\u5199" }),
        /* @__PURE__ */ jsx("div", { className: "text-xs text-text-light-secondary dark:text-text-dark-secondary", children: "\u8F93\u5165\u989D\u5916\u6307\u4EE4\u6216\u76F4\u63A5\u63D0\u4EA4\uFF0CAI \u5C06\u7EE7\u7EED\u5F53\u524D\u5185\u5BB9" })
      ] }),
      /* @__PURE__ */ jsx("button", { type: "button", className: "btn-icon", onClick: closeAiContinueDialog, disabled: Boolean(aiBusy), title: "\u5173\u95ED", children: /* @__PURE__ */ jsx(X, { size: 16 }) })
    ] }),
    /* @__PURE__ */ jsx("textarea", { ref: aiContinueInputRef, className: "ai-continue-input", value: aiContinueInstruction, onChange: (event) => setAiContinueInstruction(event.target.value), onKeyDown: (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        closeAiContinueDialog();
      }
      if ((event.ctrlKey || event.metaKey) && event.key === "Enter") {
        event.preventDefault();
        void submitAiContinueDialog();
      }
    }, placeholder: "\u8F93\u5165\u989D\u5916\u6307\u4EE4\u8BA9 AI \u7EED\u5199...\u7559\u7A7A\u5219\u81EA\u52A8\u7EED\u5199", disabled: Boolean(aiBusy) }),
    /* @__PURE__ */ jsxs("div", { className: "ai-continue-actions", children: [
      /* @__PURE__ */ jsx("span", { children: aiBusy === "continue" ? "AI \u6B63\u5728\u7EED\u5199..." : "Ctrl + Enter \u63D0\u4EA4" }),
      /* @__PURE__ */ jsxs("div", { className: "flex items-center gap-2", children: [
        /* @__PURE__ */ jsx("button", { type: "button", className: "btn-ghost", onClick: closeAiContinueDialog, disabled: Boolean(aiBusy), children: "\u53D6\u6D88" }),
        /* @__PURE__ */ jsx("button", { type: "button", className: "btn-primary", onClick: () => void submitAiContinueDialog(), disabled: Boolean(aiBusy), children: aiBusy === "continue" ? "\u7EED\u5199\u4E2D..." : "\u7EED\u5199" })
      ] })
    ] })
  ] }) });
  const renderEditableArea = (synced, compact = false) => /* @__PURE__ */ jsxs("div", { className: compact ? "relative" : "relative px-8 py-6", children: [
    /* @__PURE__ */ jsx("textarea", { ref: textAreaRef, className: compact ? "preview-edit-textarea" : "w-full resize-none overflow-hidden bg-transparent text-sm font-mono leading-relaxed text-text-light dark:text-text-dark outline-none block", style: { minHeight: synced ? "calc(100vh - 160px)" : "calc(100vh - 160px)" }, value: editContent, onChange: (event) => handleEditorChange(event.target.value), onKeyDown: handleEditorKeyDown, onPaste: handleEditorPaste, onContextMenu: handleEditorContextMenu, onSelect: (event) => rememberSelectionRange({ start: event.currentTarget.selectionStart, end: event.currentTarget.selectionEnd }), onKeyUp: (event) => rememberSelectionRange({ start: event.currentTarget.selectionStart, end: event.currentTarget.selectionEnd }), onClick: (event) => {
      rememberSelectionRange({ start: event.currentTarget.selectionStart, end: event.currentTarget.selectionEnd });
      updateSlashState(editContent, event.currentTarget.selectionStart);
    }, spellCheck: false }),
    renderSlashMenu(),
    renderEditorContextMenu()
  ] });
  const handlePreviewDoubleClick = () => {
    if (!file) return;
    setViewMode("both");
    setPreviewEditing(false);
    requestAnimationFrame(() => textAreaRef.current?.focus());
  };
  const renderPreviewMarkdown = (editable = false) => /* @__PURE__ */ jsx("div", { className: "px-8 py-6 select-text", children: editContent ? /* @__PURE__ */ jsx("div", { className: `markdown-body ${editable ? "editable-preview" : ""}`, onDoubleClick: () => editable && handlePreviewDoubleClick(), children: /* @__PURE__ */ jsx(ReactMarkdown, { remarkPlugins: [remarkGfm], components: mdComponents, urlTransform: markdownUrlTransform, children: editContent }) }) : /* @__PURE__ */ jsx("div", { className: "text-text-light-secondary dark:text-text-dark-secondary text-sm italic", onDoubleClick: () => editable && handlePreviewDoubleClick(), children: "\u53CC\u51FB\u5F00\u59CB\u7F16\u8F91..." }) });
  const renderPreview = () => previewEditing ? renderEditableArea(false, true) : renderPreviewMarkdown(true);
  if (!file) return /* @__PURE__ */ jsxs("div", { className: "relative flex-1 flex flex-col h-full overflow-hidden min-w-0", children: [
    renderEditorHeader(),
    /* @__PURE__ */ jsx("div", { className: "flex-1 flex items-center justify-center text-text-light-secondary dark:text-text-dark-secondary", children: /* @__PURE__ */ jsxs("div", { className: "text-center", children: [
      /* @__PURE__ */ jsx("div", { className: "text-6xl mb-4 opacity-20", children: "\u{1F4C4}" }),
      /* @__PURE__ */ jsx("p", { className: "text-sm", children: "\u9009\u62E9\u4E00\u4E2A .md \u6587\u4EF6\u5F00\u59CB\u7F16\u8F91" })
    ] }) })
  ] });
  return /* @__PURE__ */ jsxs("div", { className: "relative flex-1 flex flex-col h-full overflow-hidden min-w-0", children: [
    /* @__PURE__ */ jsx("input", { ref: imageInputRef, type: "file", accept: "image/*", className: "absolute h-0 w-0 opacity-0 pointer-events-none", tabIndex: -1, onChange: handleImageInputChange }),
    /* @__PURE__ */ jsx("input", { ref: fileInputRef, type: "file", className: "absolute h-0 w-0 opacity-0 pointer-events-none", tabIndex: -1, onChange: handleFileInputChange }),
    renderEditorHeader(),
    renderToolbar(),
    renderHistoryPanel(),
    renderAiContinueDialog(),
    viewMode === "both" ? /* @__PURE__ */ jsxs("div", { className: "flex-1 grid grid-cols-[minmax(0,1fr)_14px_minmax(0,1fr)] overflow-hidden", children: [
      /* @__PURE__ */ jsx("div", { ref: editorViewportRef, className: "overflow-hidden", onWheel: handleSyncedWheel, children: /* @__PURE__ */ jsx("div", { ref: editorContentRef, style: { transform: `translateY(-${sharedScrollTop}px)` }, children: renderEditableArea(true) }) }),
      /* @__PURE__ */ jsx("div", { ref: sharedScrollRef, className: "shared-scrollbar border-x border-border-light dark:border-border-dark bg-surface-light-alt dark:bg-surface-dark-alt", onScroll: handleSharedScroll, children: /* @__PURE__ */ jsx("div", { style: { height: sharedScrollHeight } }) }),
      /* @__PURE__ */ jsx("div", { ref: previewViewportRef, className: "overflow-hidden", onWheel: handleSyncedWheel, children: /* @__PURE__ */ jsx("div", { ref: previewContentRef, style: { transform: `translateY(-${sharedScrollTop}px)` }, children: renderPreviewMarkdown(false) }) })
    ] }) : viewMode === "edit" ? /* @__PURE__ */ jsx("div", { ref: editorViewportRef, className: "flex-1 overflow-auto", children: /* @__PURE__ */ jsx("div", { ref: editorContentRef, children: renderEditableArea(false) }) }) : /* @__PURE__ */ jsx("div", { ref: previewViewportRef, className: "flex-1 overflow-auto", children: /* @__PURE__ */ jsx("div", { ref: previewContentRef, children: renderPreview() }) }),
    imageZoom && /* @__PURE__ */ jsxs("div", { className: "image-zoom-backdrop", onClick: () => setImageZoom(null), children: [
      /* @__PURE__ */ jsx("button", { className: "image-zoom-close", onClick: () => setImageZoom(null), children: /* @__PURE__ */ jsx(X, { size: 18 }) }),
      /* @__PURE__ */ jsx("img", { src: imageZoom.src, alt: imageZoom.alt, className: "image-zoom-img", onClick: (event) => event.stopPropagation() })
    ] })
  ] });
}
export {
  MarkdownEditor
};
