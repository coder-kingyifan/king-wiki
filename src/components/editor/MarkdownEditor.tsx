// @ts-nocheck
// src/components/editor/MarkdownEditor.tsx
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { AlignCenter, AlignJustify, AlignLeft, AlignRight, Bold, Bookmark, Brackets, CheckSquare, Clipboard, Code2, Columns, Copy, Edit3, Eraser, Eye, FileDown, FileText, Hash, Heading1, Heading2, Heading3, Highlighter, History, Image as ImageIcon, Italic, Languages, Link, List, ListOrdered, ListTree, MessageSquare, Minus, MousePointer2, PaintBucket, Palette, PanelLeftClose, PanelLeftOpen, Paperclip, Printer, Quote, Redo2, Scissors, Search, SmilePlus, Sparkles, Strikethrough, Table, Type, Underline, Undo2, Wand2, Hand, Maximize2, Minimize2, ZoomIn, ZoomOut, X } from "lucide-react";
import { db } from "../../services/database";
import { readAssetDataUrl, saveFileAsset, saveImageAsset } from "../../services/filesystem";
import { runAiTextAction } from "../../services/ai";
import { TocPanel } from "./TocPanel";
import { Fragment, jsx, jsxs } from "react/jsx-runtime";
var fontColorChoices = [
  { label: "红色", value: "#ef4444", token: "ef4444" },
  { label: "橙色", value: "#f97316", token: "f97316" },
  { label: "黄色", value: "#eab308", token: "eab308" },
  { label: "绿色", value: "#22c55e", token: "22c55e" },
  { label: "青色", value: "#06b6d4", token: "06b6d4" },
  { label: "蓝色", value: "#3b82f6", token: "3b82f6" },
  { label: "紫色", value: "#a855f7", token: "a855f7" },
  { label: "粉色", value: "#ec4899", token: "ec4899" },
  { label: "棕色", value: "#92400e", token: "92400e" },
  { label: "灰色", value: "#6b7280", token: "6b7280" },
  { label: "黑色", value: "#111827", token: "111827" },
  { label: "自定义", value: "#111827", token: "custom", custom: true }
];
var backgroundColorChoices = [
  { label: "浅黄", value: "#fef3c7", token: "fef3c7" },
  { label: "浅绿", value: "#dcfce7", token: "dcfce7" },
  { label: "浅蓝", value: "#dbeafe", token: "dbeafe" },
  { label: "浅紫", value: "#ede9fe", token: "ede9fe" },
  { label: "浅粉", value: "#fce7f3", token: "fce7f3" },
  { label: "浅红", value: "#fee2e2", token: "fee2e2" },
  { label: "浅橙", value: "#ffedd5", token: "ffedd5" },
  { label: "浅青", value: "#cffafe", token: "cffafe" },
  { label: "浅灰", value: "#e5e7eb", token: "e5e7eb" },
  { label: "深灰", value: "#374151", token: "374151" },
  { label: "自定义", value: "#fef3c7", token: "custom", custom: true }
];
const LARGE_MARKDOWN_PREVIEW_BYTES = 1024 * 1024;
const LARGE_MARKDOWN_PREVIEW_LABEL = "1 MB";
var commentColorChoices = [
  { label: "\u9ec4\u8272", value: "#f59e0b", token: "f59e0b" },
  { label: "\u7ea2\u8272", value: "#ef4444", token: "ef4444" },
  { label: "\u7eff\u8272", value: "#22c55e", token: "22c55e" },
  { label: "\u84dd\u8272", value: "#3b82f6", token: "3b82f6" },
  { label: "\u7d2b\u8272", value: "#a855f7", token: "a855f7" },
  { label: "\u7c89\u8272", value: "#ec4899", token: "ec4899" }
];
var SLASH_FAVORITE_CATEGORY = "\u5E38\u7528";
var SLASH_ALL_CATEGORY = "\u5168\u90E8";
var emojiGroups = [
  { label: "\u5e38\u7528", items: ["\u{1F600}", "\u{1F603}", "\u{1F604}", "\u{1F601}", "\u{1F606}", "\u{1F605}", "\u{1F602}", "\u{1F923}", "\u263A\uFE0F", "\u{1F60A}", "\u{1F607}", "\u{1F642}", "\u{1F609}", "\u{1F60D}", "\u{1F970}", "\u{1F618}", "\u{1F617}", "\u{1F61A}", "\u{1F619}", "\u{1F60B}", "\u{1F61B}", "\u{1F61C}", "\u{1F92A}", "\u{1F61D}", "\u{1F911}", "\u{1F917}", "\u{1F92D}", "\u{1F92B}", "\u{1F914}", "\u{1F910}", "\u{1F928}", "\u{1F610}", "\u{1F611}", "\u{1F636}", "\u{1FAE5}", "\u{1F60F}", "\u{1F612}", "\u{1F644}", "\u{1F62C}", "\u{1F62E}\u200D\u{1F4A8}", "\u{1F925}", "\u{1F60C}", "\u{1F614}", "\u{1F62A}", "\u{1F924}", "\u{1F634}"] },
  { label: "\u8868\u60c5", items: ["\u{1F637}", "\u{1F912}", "\u{1F915}", "\u{1F922}", "\u{1F92E}", "\u{1F927}", "\u{1F975}", "\u{1F976}", "\u{1F974}", "\u{1F635}", "\u{1F635}\u200D\u{1F4AB}", "\u{1F92F}", "\u{1F920}", "\u{1F973}", "\u{1F978}", "\u{1F60E}", "\u{1F913}", "\u{1F9D0}", "\u{1F615}", "\u{1FAE4}", "\u{1F61F}", "\u{1F641}", "\u2639\uFE0F", "\u{1F62E}", "\u{1F62F}", "\u{1F632}", "\u{1F633}", "\u{1F97A}", "\u{1F979}", "\u{1F626}", "\u{1F627}", "\u{1F628}", "\u{1F630}", "\u{1F625}", "\u{1F622}", "\u{1F62D}", "\u{1F631}", "\u{1F616}", "\u{1F623}", "\u{1F61E}", "\u{1F613}", "\u{1F629}", "\u{1F62B}", "\u{1F971}", "\u{1F624}", "\u{1F621}", "\u{1F620}", "\u{1F92C}", "\u{1F608}", "\u{1F47F}", "\u{1F480}", "\u{1F4A9}"] },
  { label: "\u624b\u52bf", items: ["\u{1F44B}", "\u{1F91A}", "\u{1F590}\uFE0F", "\u270B", "\u{1F596}", "\u{1FAF1}", "\u{1FAF2}", "\u{1FAF3}", "\u{1FAF4}", "\u{1F44C}", "\u{1F90C}", "\u{1F90F}", "\u270C\uFE0F", "\u{1F91E}", "\u{1FAF0}", "\u{1F91F}", "\u{1F918}", "\u{1F919}", "\u{1F448}", "\u{1F449}", "\u{1F446}", "\u{1F595}", "\u{1F447}", "\u261D\uFE0F", "\u{1FAF5}", "\u{1F44D}", "\u{1F44E}", "\u270A", "\u{1F44A}", "\u{1F91B}", "\u{1F91C}", "\u{1F44F}", "\u{1F64C}", "\u{1FAF6}", "\u{1F450}", "\u{1F932}", "\u{1F91D}", "\u{1F64F}", "\u270D\uFE0F", "\u{1F485}", "\u{1F4AA}", "\u{1F9BE}", "\u{1F9BF}", "\u{1F9B5}", "\u{1F9B6}", "\u{1F442}", "\u{1F443}", "\u{1F9E0}", "\u{1FAC0}", "\u{1FAC1}", "\u{1F9B7}", "\u{1F9B4}", "\u{1F440}", "\u{1F441}\uFE0F", "\u{1F445}", "\u{1F444}"] },
  { label: "\u6807\u8bb0", items: ["\u2705", "\u2611\uFE0F", "\u2714\uFE0F", "\u274C", "\u2716\uFE0F", "\u26A0\uFE0F", "\u{1F6A8}", "\u2757", "\u2755", "\u2753", "\u2754", "\u{1F4A1}", "\u{1F4CC}", "\u{1F4CD}", "\u{1F516}", "\u{1F3F7}\uFE0F", "\u2B50", "\u{1F31F}", "\u2728", "\u{1F525}", "\u{1F4AF}", "\u{1F3AF}", "\u{1F680}", "\u{1F3C6}", "\u{1F947}", "\u{1F948}", "\u{1F949}", "\u{1F514}", "\u{1F515}", "\u23F0", "\u23F3", "\u231B", "\u{1F50D}", "\u{1F50E}", "\u{1F512}", "\u{1F513}", "\u{1F510}", "\u{1F511}", "\u{1F6E1}\uFE0F", "\u{1F9F2}", "\u{1F9ED}", "\u{1F4A5}", "\u{1F4AB}", "\u{1F4AC}", "\u{1F5E8}\uFE0F", "\u{1F5EF}\uFE0F", "\u{1F4AD}"] },
  { label: "\u6587\u6863", items: ["\u{1F4DA}", "\u{1F4D6}", "\u{1F4D5}", "\u{1F4D7}", "\u{1F4D8}", "\u{1F4D9}", "\u{1F4D3}", "\u{1F4D4}", "\u{1F4D2}", "\u{1F4C4}", "\u{1F4C3}", "\u{1F4DC}", "\u{1F4DD}", "\u{1F4CB}", "\u{1F4C1}", "\u{1F4C2}", "\u{1F5C2}\uFE0F", "\u{1F5C3}\uFE0F", "\u{1F5C4}\uFE0F", "\u{1F5D3}\uFE0F", "\u{1F4C5}", "\u{1F4C6}", "\u{1F4C7}", "\u{1F4C8}", "\u{1F4C9}", "\u{1F4CA}", "\u{1F4CE}", "\u{1F587}\uFE0F", "\u2702\uFE0F", "\u{1F4E6}", "\u{1F4E8}", "\u{1F4E7}", "\u2709\uFE0F", "\u{1F4E5}", "\u{1F4E4}", "\u{1F4BE}", "\u{1F4BF}", "\u{1F4C0}", "\u{1F5A5}\uFE0F", "\u{1F4BB}", "\u2328\uFE0F", "\u{1F5B1}\uFE0F", "\u{1F5A8}\uFE0F", "\u{1F4F1}", "\u{1F4F7}", "\u{1F3A5}"] },
  { label: "\u81ea\u7136", items: ["\u{1F30D}", "\u{1F30E}", "\u{1F30F}", "\u{1F315}", "\u{1F319}", "\u2600\uFE0F", "\u{1F31E}", "\u2B50", "\u{1F31F}", "\u2601\uFE0F", "\u26C5", "\u26C8\uFE0F", "\u{1F327}\uFE0F", "\u{1F328}\uFE0F", "\u2744\uFE0F", "\u{1F4A7}", "\u{1F30A}", "\u{1F308}", "\u{1F32A}\uFE0F", "\u{1F331}", "\u{1F332}", "\u{1F333}", "\u{1F334}", "\u{1F335}", "\u{1F33E}", "\u{1F33F}", "\u2618\uFE0F", "\u{1F340}", "\u{1F341}", "\u{1F342}", "\u{1F343}", "\u{1F338}", "\u{1F339}", "\u{1F33A}", "\u{1F33B}", "\u{1F33C}", "\u{1F337}", "\u{1F490}", "\u{1FAB4}", "\u{1F41D}", "\u{1F98B}", "\u{1F41E}", "\u{1F41F}", "\u{1F980}", "\u{1F419}", "\u{1F433}"] },
  { label: "\u98df\u7269", items: ["\u{1F34E}", "\u{1F34A}", "\u{1F34B}", "\u{1F34C}", "\u{1F349}", "\u{1F347}", "\u{1F353}", "\u{1FAD0}", "\u{1F345}", "\u{1F951}", "\u{1F346}", "\u{1F954}", "\u{1F955}", "\u{1F33D}", "\u{1F336}\uFE0F", "\u{1F96C}", "\u{1F966}", "\u{1F9C4}", "\u{1F9C5}", "\u{1F344}", "\u{1F35E}", "\u{1F950}", "\u{1F956}", "\u{1FAD3}", "\u{1F968}", "\u{1F9C0}", "\u{1F95A}", "\u{1F373}", "\u{1F95E}", "\u{1F9C7}", "\u{1F969}", "\u{1F354}", "\u{1F35F}", "\u{1F355}", "\u{1F32D}", "\u{1F96A}", "\u{1F32E}", "\u{1F32F}", "\u{1F957}", "\u{1F37F}", "\u{1F9C2}", "\u{1F36A}", "\u{1F382}", "\u{1F370}", "\u{1F36B}", "\u2615", "\u{1F375}", "\u{1F9CB}", "\u{1F964}"] },
  { label: "\u65c5\u884c", items: ["\u{1F697}", "\u{1F695}", "\u{1F699}", "\u{1F68C}", "\u{1F68E}", "\u{1F3CE}\uFE0F", "\u{1F693}", "\u{1F691}", "\u{1F692}", "\u{1F69A}", "\u{1F69B}", "\u{1F69C}", "\u{1F6B2}", "\u{1F6F4}", "\u{1F6F5}", "\u{1F3CD}\uFE0F", "\u2708\uFE0F", "\u{1F6EB}", "\u{1F6EC}", "\u{1F681}", "\u{1F6A2}", "\u26F5", "\u{1F6A4}", "\u{1F6F3}\uFE0F", "\u2693", "\u{1F680}", "\u{1F6F8}", "\u{1F6A6}", "\u{1F6A7}", "\u{1F5FA}\uFE0F", "\u{1F5FF}", "\u{1F5FD}", "\u{1F5FC}", "\u{1F3F0}", "\u{1F3EF}", "\u{1F3DF}\uFE0F", "\u{1F3A1}", "\u{1F3A2}", "\u{1F3A0}", "\u26F2", "\u26F1\uFE0F", "\u{1F3D6}\uFE0F", "\u{1F3DD}\uFE0F", "\u{1F3D4}\uFE0F", "\u26F0\uFE0F", "\u{1F3D5}\uFE0F"] },
  { label: "\u751f\u6d3b", items: ["\u{1F389}", "\u{1F38A}", "\u{1F381}", "\u{1F380}", "\u{1F388}", "\u{1F386}", "\u{1F387}", "\u{1F9E8}", "\u{1F3C6}", "\u{1F3C5}", "\u26BD", "\u{1F3C0}", "\u{1F3C8}", "\u26BE", "\u{1F3BE}", "\u{1F3D0}", "\u{1F3B1}", "\u{1F3D3}", "\u{1F3B5}", "\u{1F3B6}", "\u{1F3A4}", "\u{1F3A7}", "\u{1F3B7}", "\u{1F3B8}", "\u{1F3B9}", "\u{1F3BA}", "\u{1F3BB}", "\u{1F3AC}", "\u{1F3AE}", "\u{1F579}\uFE0F", "\u{1F9E9}", "\u{1F3B2}", "\u{1F3AF}", "\u{1F3A8}", "\u{1F9F5}", "\u{1FAA1}", "\u{1F48E}", "\u{1F4B0}", "\u{1F4B5}", "\u{1F4B3}", "\u{1F4A4}", "\u2764\uFE0F", "\u{1F9E1}", "\u{1F49B}", "\u{1F49A}", "\u{1F499}", "\u{1F49C}", "\u{1F90D}"] },
  { label: "\u7b26\u53f7", items: ["\u{1F7E5}", "\u{1F7E7}", "\u{1F7E8}", "\u{1F7E9}", "\u{1F7E6}", "\u{1F7EA}", "\u{1F7EB}", "\u2B1B", "\u2B1C", "\u{1F534}", "\u{1F7E0}", "\u{1F7E1}", "\u{1F7E2}", "\u{1F535}", "\u{1F7E3}", "\u{1F7E4}", "\u26AB", "\u26AA", "\u{1F53A}", "\u{1F53B}", "\u{1F539}", "\u{1F538}", "\u25AA\uFE0F", "\u25AB\uFE0F", "\u25FE", "\u25FD", "\u25FC\uFE0F", "\u25FB\uFE0F", "\u27A1\uFE0F", "\u2B05\uFE0F", "\u2B06\uFE0F", "\u2B07\uFE0F", "\u2197\uFE0F", "\u2198\uFE0F", "\u2199\uFE0F", "\u2196\uFE0F", "\u267B\uFE0F", "\u267E\uFE0F", "\u303D\uFE0F", "\u2733\uFE0F", "\u2747\uFE0F", "\u00A9\uFE0F", "\u00AE\uFE0F", "\u2122\uFE0F"] }
];
var codeThemeChoices = [
  { key: "default", label: "\u9ed8\u8ba4" },
  { key: "blue", label: "\u84dd\u8272" },
  { key: "purple", label: "\u7d2b\u8272" },
  { key: "green", label: "\u7eff\u8272" },
  { key: "amber", label: "\u7425\u73c0" },
  { key: "dark", label: "\u6df1\u8272" }
];
var codeStyleChoices = [
  { key: "soft", label: "\u67d4\u548c" },
  { key: "card", label: "\u5361\u7247" },
  { key: "terminal", label: "\u7ec8\u7aef" },
  { key: "minimal", label: "\u6781\u7b80" }
];
var translationSourceLanguageOptions = ["自动检测", "中文", "英文", "日文", "韩文", "法文", "德文", "西班牙文", "葡萄牙文", "俄文", "意大利文", "阿拉伯文"];
var translationTargetLanguageOptions = ["中文", "英文", "日文", "韩文", "法文", "德文", "西班牙文", "葡萄牙文", "俄文", "意大利文", "阿拉伯文"];
function createTranslationDirection(sourceLanguage, targetLanguage) {
  return (sourceLanguage || "自动检测") + " → " + (targetLanguage || "中文");
}
function parseTranslationDirection(direction) {
  const parts = String(direction || "").split(/\s*\u2192\s*/);
  return {
    sourceLanguage: parts[0] || "自动检测",
    targetLanguage: parts[1] || "中文"
  };
}
function getTranslationTargetLanguage(direction) {
  return parseTranslationDirection(direction).targetLanguage || "中文";
}
function getAiBusyCopy(action) {
  if (action === "translate") return { title: "AI 正在努力翻译中", description: "正在识别语言并生成译文，请稍等一下。", cancel: "取消翻译" };
  if (action === "proofread-review" || action === "proofread") return { title: "AI 正在努力校验中", description: "正在逐段检查内容，请稍等一下。", cancel: "取消校验" };
  if (action === "continue") return { title: "AI 正在努力续写中", description: "正在延续当前内容，请稍等一下。", cancel: "取消续写" };
  if (action === "contract-template") return { title: "AI 正在起草合同中", description: "正在生成可编辑的合同模板，请稍等一下。", cancel: "取消起草" };
  if (["summary", "outline", "mindmap", "todo", "rewrite-polish", "explain", "explain-term", "custom-generate"].includes(action)) return { title: "AI 正在整理内容中", description: "正在分析选中内容并生成结果，请稍等一下。", cancel: "取消生成" };
  return { title: "AI 正在努力干活中", description: "正在处理当前任务，请稍等一下。", cancel: "取消任务" };
}
var aiGeneratedActionMeta = {
  "contract-template": { title: "AI 合同模板", summary: "AI 已生成合同模板，确认应用后才会写入文档。", emptyMessage: "AI 没有返回合同模板，请稍后重试或补充合同背景。", category: "合同" },
  summary: { title: "AI 摘要", summary: "AI 已生成摘要，确认应用后才会写入文档。", emptyMessage: "AI 没有返回摘要，请稍后重试或检查内容。", category: "摘要" },
  outline: { title: "AI 提纲", summary: "AI 已生成文档提纲，确认应用后才会写入文档。", emptyMessage: "AI 没有返回提纲，请稍后重试或补充主题。", category: "提纲" },
  mindmap: { title: "AI 脑图", summary: "AI 已生成 Markdown 脑图，确认应用后才会写入文档。", emptyMessage: "AI 没有返回脑图，请稍后重试或检查内容。", category: "脑图" },
  todo: { title: "AI 待办清单", summary: "AI 已提取待办事项，确认应用后才会写入文档。", emptyMessage: "AI 没有提取到待办事项，请稍后重试或补充内容。", category: "待办" },
  "rewrite-polish": { title: "AI 润色改写", summary: "AI 已生成润色版本，确认应用后才会替换原文。", emptyMessage: "AI 没有返回润色内容，请稍后重试或检查内容。", category: "润色", replace: true },
  explain: { title: "AI 解释说明", summary: "AI 已生成解释说明，确认应用后才会写入文档。", emptyMessage: "AI 没有返回解释内容，请稍后重试或检查内容。", category: "解释" },
  "explain-term": { title: "AI 名词解释", summary: "AI 已生成名词解释，确认应用后才会写入文档。", emptyMessage: "AI 没有返回名词解释，请稍后重试或换个词。", category: "名词解释" },
  "custom-generate": { title: "AI 自定义生成", summary: "AI 已根据你的要求生成内容，确认应用后才会写入文档。", emptyMessage: "AI 没有返回内容，请调整要求后重试。", category: "自定义" }
};
var aiGeneratedActionKeys = new Set(Object.keys(aiGeneratedActionMeta));
function stripAiJsonFence(value) {
  return String(value || "").trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "").trim();
}
function parseProofreadReviewResult(raw, source) {
  try {
    const parsed = JSON.parse(stripAiJsonFence(raw));
    const issues = Array.isArray(parsed?.issues) ? parsed.issues : [];
    return {
      issues: issues.map((issue, index) => ({
        id: "proofread-" + Date.now() + "-" + index,
        original: String(issue?.original || ""),
        reason: String(issue?.reason || "AI 未说明原因"),
        suggestion: String(issue?.suggestion || ""),
        category: String(issue?.category || "表达"),
        applied: false
      })).filter((issue) => issue.original && issue.suggestion),
      revisedMarkdown: String(parsed?.revisedMarkdown || source)
    };
  } catch {
    return {
      issues: [{
        id: "proofread-fallback-" + Date.now(),
        original: source,
        reason: "AI 没有按要求返回结构化纠错 JSON，先把返回内容作为整体建议展示，避免直接覆盖原文。",
        suggestion: String(raw || "").trim(),
        category: "结构化失败",
        applied: false
      }].filter((issue) => issue.suggestion),
      revisedMarkdown: String(raw || "").trim() || source
    };
  }
}
function splitMarkdownReviewBlocks(value) {
  return String(value || "").split(/(\n\s*\n+)/).reduce((blocks, part) => {
    if (!part) return blocks;
    if (/^\n\s*\n+$/.test(part) && blocks.length) blocks[blocks.length - 1] += part;
    else blocks.push(part);
    return blocks;
  }, []).map((item) => item.trim()).filter(Boolean);
}
function buildTranslationReviewItems(source, translated, direction) {
  const sourceBlocks = splitMarkdownReviewBlocks(source);
  const translatedBlocks = splitMarkdownReviewBlocks(translated);
  const useBlocks = sourceBlocks.length > 1 && sourceBlocks.length === translatedBlocks.length;
  const originals = useBlocks ? sourceBlocks : [source];
  const suggestions = useBlocks ? translatedBlocks : [translated];
  return originals.map((original, index) => ({
    id: "translate-" + Date.now() + "-" + index,
    original,
    reason: "按「" + direction + "」翻译，保留 Markdown 结构并按段落对照。",
    suggestion: suggestions[index] || "",
    category: "翻译",
    applied: false
  })).filter((item) => item.original && item.suggestion);
}
function replaceFirstReviewMatch(content, original, suggestion) {
  const index = content.indexOf(original);
  if (index < 0) return { content, replaced: false };
  return { content: content.slice(0, index) + suggestion + content.slice(index + original.length), replaced: true };
}
function applyReviewItemToContent(content, item) {
  if (item.applyMode === "replace-all") return { content: item.suggestion, replaced: true };
  if (item.applyMode === "insert") {
    const index = Math.max(0, Math.min(Number(item.insertAt) || 0, content.length));
    return { content: content.slice(0, index) + item.suggestion + content.slice(index), replaced: true };
  }
  if (item.applyMode === "replace-range") {
    const start = Math.max(0, Math.min(Number(item.start) || 0, content.length));
    const end = Math.max(start, Math.min(Number(item.end) || start, content.length));
    return { content: content.slice(0, start) + item.suggestion + content.slice(end), replaced: true };
  }
  return replaceFirstReviewMatch(content, item.original, item.suggestion);
}
function formatFileDateTime(value) {
  if (!value) return "-";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? String(value) : date.toLocaleString("zh-CN", { hour12: false });
}
function formatFileSize(value) {
  const size = Number(value);
  if (!Number.isFinite(size) || size < 0) return "-";
  if (size < 1024) return `${size} B`;
  const units = ["KB", "MB", "GB"];
  let next = size / 1024;
  for (const unit of units) {
    if (next < 1024 || unit === "GB") return `${next.toFixed(next >= 10 ? 1 : 2)} ${unit}`;
    next /= 1024;
  }
  return "-";
}
function plainTextFromMarkdown(value) {
  return String(value || "").replace(/```[\s\S]*?```/g, " ").replace(/`[^`]*`/g, " ").replace(/!\[[^\]]*\]\([^)]*\)/g, " ").replace(/\[([^\]]+)\]\([^)]*\)/g, "$1").replace(/[>#*_~|\-\[\]()]|^\s*\d+\.\s+/gm, " ");
}
function getMarkdownWordStats(value) {
  const raw = String(value || "");
  const text = plainTextFromMarkdown(raw);
  const chinesePattern = /[\u4e00-\u9fa5]/g;
  const chineseChars = (text.match(chinesePattern) || []).length;
  const latinWords = (text.replace(chinesePattern, " ").match(/[A-Za-z0-9]+(?:[-'][A-Za-z0-9]+)?/g) || []).length;
  const noPunctuationText = text.replace(/[\s\p{P}\p{S}]/gu, "");
  const chineseNoPunctuation = (noPunctuationText.match(chinesePattern) || []).length;
  const latinNoPunctuation = (noPunctuationText.replace(chinesePattern, " ").match(/[A-Za-z0-9]+(?:[-'][A-Za-z0-9]+)?/g) || []).length;
  return {
    words: chineseChars + latinWords,
    wordsNoPunctuation: chineseNoPunctuation + latinNoPunctuation,
    characters: raw.length,
    charactersNoSpaces: raw.replace(/\s/g, "").length,
    lines: raw.split(/\r?\n/).length
  };
}
function escapeExportHtml(value) {
  return String(value || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}
async function resolveExportImageSrc(src, folderPath) {
  const value = String(src || "").trim();
  if (!value) return "";
  if (isExternalImage(value)) return value;
  const resolved = resolveImagePath(value, folderPath || "");
  try {
    return await readAssetDataUrl(resolved);
  } catch {
    return value;
  }
}
async function renderExportInlineMarkdown(text, folderPath) {
  const value = String(text || "");
  const imagePattern = /!\[([^\]]*)\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g;
  let html = "";
  let lastIndex = 0;
  let match;
  while ((match = imagePattern.exec(value)) !== null) {
    html += escapeExportHtml(value.slice(lastIndex, match.index));
    const alt = escapeExportHtml(match[1] || "图片");
    const src = await resolveExportImageSrc(match[2], folderPath);
    html += src ? `<img src="${escapeExportHtml(src)}" alt="${alt}" />` : `<span>${alt}</span>`;
    lastIndex = match.index + match[0].length;
  }
  html += escapeExportHtml(value.slice(lastIndex));
  return html;
}
async function markdownToExportHtml(markdown, folderPath = "") {
  const lines = String(markdown || "").split(/\r?\n/);
  const html = [];
  let inCode = false;
  let codeLines = [];
  const flushCode = () => {
    if (!codeLines.length) return;
    html.push("<pre><code>" + escapeExportHtml(codeLines.join("\n")) + "</code></pre>");
    codeLines = [];
  };
  for (const line of lines) {
    if (/^```/.test(line.trim())) {
      if (inCode) { flushCode(); inCode = false; }
      else { inCode = true; codeLines = []; }
      continue;
    }
    if (inCode) { codeLines.push(line); continue; }
    const heading = line.match(/^(#{1,6})\s+(.*)$/);
    if (heading) {
      const level = heading[1].length;
      html.push("<h" + level + ">" + await renderExportInlineMarkdown(heading[2], folderPath) + "</h" + level + ">");
    } else if (/^>\s?/.test(line)) {
      html.push("<blockquote>" + await renderExportInlineMarkdown(line.replace(/^>\s?/, ""), folderPath) + "</blockquote>");
    } else if (/^\s*([-*+] |\d+\. )/.test(line)) {
      html.push("<p>• " + await renderExportInlineMarkdown(line.replace(/^\s*([-*+] |\d+\. )/, ""), folderPath) + "</p>");
    } else if (line.trim()) {
      html.push("<p>" + await renderExportInlineMarkdown(line, folderPath) + "</p>");
    } else {
      html.push("<br />");
    }
  }
  if (inCode) flushCode();
  return html.join("\n");
}
async function buildExportHtml(title, markdown, folderPath = "") {
  const safeTitle = escapeExportHtml(title);
  return "<!doctype html><html><head><meta charset=\"utf-8\"><title>" + safeTitle + "</title><style>body{font-family:-apple-system,BlinkMacSystemFont,Segoe UI,sans-serif;line-height:1.7;color:#111827;padding:40px;max-width:900px;margin:0 auto;}h1,h2,h3,h4,h5,h6{line-height:1.3;margin:1.4em 0 .6em;}p{margin:.7em 0;}img{max-width:100%;height:auto;display:block;margin:1em auto;}pre{background:#f3f4f6;border-radius:8px;padding:14px;white-space:pre-wrap;}blockquote{border-left:4px solid #d1d5db;margin:1em 0;padding-left:1em;color:#4b5563;}@media print{body{padding:20px;}}</style></head><body><h1>" + safeTitle + "</h1>" + await markdownToExportHtml(markdown, folderPath) + "</body></html>";
}function safeExportFileName(name, ext) {
  return String(name || "document").replace(/[\\/:*?"<>|]/g, "_").replace(/\.md$/i, "") + ext;
}
function buildHistoryLineDiff(before, after, maxRows = Number.POSITIVE_INFINITY) {
  const beforeLines = String(before || "").split(/\r?\n/);
  const afterLines = String(after || "").split(/\r?\n/);
  let beforeIndex = 0;
  let afterIndex = 0;
  const rows = [];
  while (beforeIndex < beforeLines.length || afterIndex < afterLines.length) {
    const beforeLine = beforeLines[beforeIndex];
    const afterLine = afterLines[afterIndex];
    if (beforeLine === afterLine) {
      rows.push({ type: "same", text: beforeLine || " " });
      beforeIndex += 1;
      afterIndex += 1;
    } else if (afterLines[afterIndex + 1] === beforeLine) {
      rows.push({ type: "added", text: afterLine || " " });
      afterIndex += 1;
    } else if (beforeLines[beforeIndex + 1] === afterLine) {
      rows.push({ type: "removed", text: beforeLine || " " });
      beforeIndex += 1;
    } else {
      if (beforeIndex < beforeLines.length) rows.push({ type: "removed", text: beforeLine || " " });
      if (afterIndex < afterLines.length) rows.push({ type: "added", text: afterLine || " " });
      beforeIndex += 1;
      afterIndex += 1;
    }
    if (rows.length >= maxRows) {
      rows.push({ type: "same", text: "... 只展示前 " + maxRows + " 行差异" });
      break;
    }
  }
  return rows;
}
function normalizeHistoryLabel(label) {
  const normalized = String(label || "").trim();
  const defaultLabels = new Set([
    "保存版本",
    "自动保存",
    String.fromCharCode(28103, 28614, 29928, 37911, 22559, 28272),
    "淇濆瓨鐗堟湰",
    "鑷姩淇濆瓨"
  ]);
  return defaultLabels.has(normalized) ? "" : normalized;
}
function formatHistoryVersionTitle(versionNumber, isCurrent) {
  return `第${versionNumber}版${isCurrent ? "（当前）" : ""}`;
}
function summarizeHistoryDiff(before, after) {
  const rows = buildHistoryLineDiff(before, after);
  return {
    added: rows.filter((row) => row.type === "added").length,
    removed: rows.filter((row) => row.type === "removed").length
  };
}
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
  { key: "weekly", label: "\u5468\u62A5", category: "\u6A21\u677F", hint: "\u5F15\u5BFC\u586B\u5199\u5468\u62A5", keywords: ["weekly"], action: "weekly-template" },
  { key: "ai-contract", label: "AI \u5408\u540C\u6A21\u677F", category: "AI", hint: "\u751F\u6210\u53EF\u7F16\u8F91\u7684\u5408\u540C\u6A21\u677F", keywords: ["ai", "contract", "\u5408\u540C"], action: "contract-template" },
  { key: "ai-summary", label: "AI \u6458\u8981", category: "AI", hint: "\u63D0\u70BC\u8981\u70B9\u548C\u7ED3\u8BBA", keywords: ["ai", "summary", "\u6458\u8981"], action: "summary" },
  { key: "ai-outline", label: "AI \u63D0\u7EB2", category: "AI", hint: "\u751F\u6210\u6587\u6863\u5927\u7EB2", keywords: ["ai", "outline", "\u63D0\u7EB2"], action: "outline" },
  { key: "ai-mindmap", label: "AI \u8111\u56FE", category: "AI", hint: "\u751F\u6210 Markdown \u5C42\u7EA7\u8111\u56FE", keywords: ["ai", "mindmap", "\u8111\u56FE"], action: "mindmap" },
  { key: "ai-todo", label: "AI \u5F85\u529E", category: "AI", hint: "\u63D0\u53D6\u4EFB\u52A1\u6E05\u5355", keywords: ["ai", "todo", "\u5F85\u529E"], action: "todo" },
  { key: "ai-custom", label: "AI \u81EA\u5B9A\u4E49\u751F\u6210", category: "AI", hint: "\u8F93\u5165\u6307\u4EE4\uFF0C\u8BA9 AI \u751F\u6210\u4F60\u8981\u7684\u5185\u5BB9", keywords: ["ai", "custom", "prompt", "\u81EA\u5B9A\u4E49"], action: "custom-generate" }
];
var slashFavoriteCommandKeys = /* @__PURE__ */ new Set(["h1", "bold", "link", "image", "file-link", "table", "daily-note", "meeting", "ai-contract", "ai-summary"]);
var slashCategoryOrder = [SLASH_FAVORITE_CATEGORY, "AI", "\u57FA\u7840", "\u6807\u9898", "\u683C\u5F0F", "\u5A92\u4F53", "\u5217\u8868", "\u5F15\u7528", "\u4EE3\u7801", "\u8868\u683C", "\u6A21\u677F", SLASH_ALL_CATEGORY];
function slugify(text) {
  return text.toLowerCase().replace(/[^\w\u4e00-\u9fa5]+/g, "-").replace(/^-+|-+$/g, "");
}
function colorFromToken(token) {
  const clean = token.replace(/[^a-fA-F0-9]/g, "").slice(0, 6);
  return clean.length === 3 || clean.length === 6 ? `#${clean}` : "#000000";
}
function commentBackgroundFromToken(token) {
  return `${colorFromToken(token)}24`;
}
function markdownUrlTransform(url) {
  return url;
}
function isExternalMarkdownLink(link) {
  return /^(https?:)?\/\//i.test(link) || /^(mailto|tel):/i.test(link);
}
function normalizeExternalMarkdownLink(link) {
  const value = String(link || "").trim();
  if (/^\/\//.test(value)) return "https:" + value;
  return value;
}
function escapeMarkdownLinkText(text) {
  return text.replace(/\\/g, "\\\\").replace(/\[/g, "\\[").replace(/\]/g, "\\]").replace(/\|/g, "\\|");
}
function unescapeMarkdownLinkText(text) {
  return String(text || "").replace(/\\([\\[\]\|])/g, "$1");
}
function makeColorMarkdown(text, type, token) {
  return "[" + escapeMarkdownLinkText(text) + "](king-wiki-" + type + ":" + token + ")";
}
function isMarkdownTableSeparatorCell(text) {
  return /^\s*:?-{3,}:?\s*$/.test(text);
}
function applyColorMarkdownToSelection(text, type, token) {
  const wrapSegment = (segment) => segment ? makeColorMarkdown(segment, type, token) : segment;
  const wrapWithWhitespace = (segment) => {
    const match = segment.match(/^(\s*)([\s\S]*?)(\s*)$/);
    if (!match || !match[2] || isMarkdownTableSeparatorCell(match[2])) return segment;
    return match[1] + wrapSegment(match[2]) + match[3];
  };
  if (!text.includes("\n") && !text.includes("|")) return wrapSegment(text);
  return text.split(/(\r?\n)/).map((line) => {
    if (/^\r?\n$/.test(line) || !line.trim()) return line;
    if (!line.includes("|")) return wrapWithWhitespace(line);
    return line.split(/(\|)/).map((segment) => segment === "|" ? segment : wrapWithWhitespace(segment)).join("");
  }).join("");
}
function findEnclosingKingWikiMarkdown(content, range) {
  const normalized = { start: Math.min(range.start, range.end), end: Math.max(range.start, range.end) };
  const lineStart = content.lastIndexOf("\n", Math.max(0, normalized.start - 1)) + 1;
  const nextLineBreak = content.indexOf("\n", normalized.end);
  const lineEnd = nextLineBreak >= 0 ? nextLineBreak : content.length;
  const lineText = content.slice(lineStart, lineEnd);
  const stylePattern = /\[((?:\\.|[^\\\]])*)\]\((king-wiki-[^)\s"]+)(?:\s+"(?:\\.|[^"\\])*")?\)/g;
  let match;
  while ((match = stylePattern.exec(lineText))) {
    const fullStart = lineStart + match.index;
    const fullEnd = fullStart + match[0].length;
    const labelStart = fullStart + 1;
    const labelEnd = labelStart + match[1].length;
    const selectionInsideLabel = normalized.start >= labelStart && normalized.end <= labelEnd;
    const selectionCoversLink = normalized.start <= fullStart && normalized.end >= fullEnd;
    if (selectionInsideLabel || selectionCoversLink) return { start: fullStart, end: fullEnd, text: unescapeMarkdownLinkText(match[1]), href: match[2] };
  }
  return null;
}
function findEnclosingKingWikiColorMarkdown(content, range, type) {
  const normalized = { start: Math.min(range.start, range.end), end: Math.max(range.start, range.end) };
  const lineStart = content.lastIndexOf("\n", Math.max(0, normalized.start - 1)) + 1;
  const nextLineBreak = content.indexOf("\n", normalized.end);
  const lineEnd = nextLineBreak >= 0 ? nextLineBreak : content.length;
  const lineText = content.slice(lineStart, lineEnd);
  const stylePattern = /\[((?:\\.|[^\\\]])*)\]\(king-wiki-(color|bg):[^)\s"]+(?:\s+"(?:\\.|[^"\\])*")?\)/g;
  let match;
  while ((match = stylePattern.exec(lineText))) {
    const fullStart = lineStart + match.index;
    const fullEnd = fullStart + match[0].length;
    const labelStart = fullStart + 1;
    const labelEnd = labelStart + match[1].length;
    const styleType = match[2];
    if (!(type === "color" || type === "bg") || !(styleType === "color" || styleType === "bg")) continue;
    const selectionInsideLabel = normalized.start >= labelStart && normalized.end <= labelEnd;
    const selectionCoversLink = normalized.start <= fullStart && normalized.end >= fullEnd;
    if (selectionInsideLabel || selectionCoversLink) return { start: fullStart, end: fullEnd, text: content.slice(labelStart, labelEnd) };
  }
  return null;
}
function escapeMarkdownTitle(text) {
  return text.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
}
function makeCommentMarkdown(text, comment = "\u6279\u6ce8", color = "f59e0b") {
  return `[${escapeMarkdownLinkText(text)}](king-wiki-comment:comment-${Date.now().toString(36)}:${color} "${escapeMarkdownTitle(comment)}")`;
}
function stripMarkdownFormatting(text) {
  return text.replace(/\[([^\]]+)\]\([^)]+\)/g, "$1").replace(/(`|\*\*|__|~~|==)/g, "").replace(/^#{1,6}\s+/gm, "").replace(/^>\s?/gm, "").replace(/^(\s*)([-*+]|\d+\.)\s+/gm, "$1");
}
function inferMarkdownFormats(markdown) {
  const source = String(markdown || "");
  const formats = [];
  const add = (format) => {
    const key = `${format.kind}:${format.type || ""}:${format.token || ""}:${format.before || ""}:${format.after || ""}`;
    if (!formats.some((item) => `${item.kind}:${item.type || ""}:${item.token || ""}:${item.before || ""}:${item.after || ""}` === key)) formats.push(format);
  };
  if (/(^|[^*])\*\*[^*][\s\S]*?\*\*/.test(source) || /__[^_][\s\S]*?__/.test(source)) add({ kind: "wrap", before: "**", after: "**" });
  if (/(^|[^*])\*[^*\s][\s\S]*?\*(?!\*)/.test(source) || /(^|[^_])_[^_\s][\s\S]*?_(?!_)/.test(source)) add({ kind: "wrap", before: "*", after: "*" });
  if (/~~[\s\S]+?~~/.test(source)) add({ kind: "wrap", before: "~~", after: "~~" });
  const stylePattern = /\]\(king-wiki-(color|bg|align|size|font|decor):([^\s)"']+)/g;
  let match;
  while ((match = stylePattern.exec(source))) add({ kind: "style", type: match[1], token: match[2] });
  return formats;
}
function collectMarkdownFormatSample(content, range) {
  const source = String(content || "");
  const sample = [source.slice(range.start, range.end)];
  const addContainingMatches = (pattern) => {
    let match;
    while ((match = pattern.exec(source))) {
      if (match.index <= range.start && range.end <= match.index + match[0].length) sample.push(match[0]);
    }
  };
  addContainingMatches(/\[[^\]]+\]\(king-wiki-(?:color|bg|align|size|font|decor):[^\s)"']+\)/g);
  addContainingMatches(/\*\*[\s\S]+?\*\*/g);
  addContainingMatches(/~~[\s\S]+?~~/g);
  addContainingMatches(/(^|[^*])\*[^*\s][\s\S]*?\*(?!\*)/g);
  return Array.from(new Set(sample.filter(Boolean))).join("\n");
}
function applyMarkdownFormatsToSelection(text, formats) {
  let next = text || "文本";
  for (const format of formats || []) {
    if (format.kind === "style") next = applyColorMarkdownToSelection(next, format.type, format.token);
    if (format.kind === "wrap") next = `${format.before}${next}${format.after}`;
  }
  return next;
}
function isExternalImage(src) {
  return /^(https?:|data:|blob:)/i.test(src);
}
function decodeMarkdownAssetPath(src) {
  const value = String(src || "").trim();
  if (!/%[0-9a-fA-F]{2}/.test(value)) return value;
  try {
    return decodeURI(value);
  } catch {
    return value;
  }
}
function normalizeLocalAssetPath(filePath) {
  const value = String(filePath || "").replace(/\\/g, "/");
  const prefixMatch = value.match(/^([a-zA-Z]:\/|[a-zA-Z]:|\/\/[^/]+\/[^/]+|\/)/);
  const prefix = prefixMatch?.[0] || "";
  const rest = prefix ? value.slice(prefix.length) : value;
  const parts = [];
  rest.split("/").forEach((part) => {
    if (!part || part === ".") return;
    if (part === "..") {
      if (parts.length && parts[parts.length - 1] !== "..") parts.pop();
      else if (!prefix) parts.push(part);
      return;
    }
    parts.push(part);
  });
  const normalized = `${prefix}${parts.join("/")}`;
  return /^[a-zA-Z]:/.test(normalized) ? normalized.replace(/\//g, "\\") : normalized;
}
function resolveImagePath(src, folderPath) {
  const value = decodeMarkdownAssetPath(src);
  if (!value || isExternalImage(value)) return value;
  if (/^[a-zA-Z]:[\\/]/.test(value) || value.startsWith("\\\\") || value.startsWith("/")) return normalizeLocalAssetPath(value);
  return normalizeLocalAssetPath(`${String(folderPath || "").replace(/[\\/]$/, "")}/${value}`);
}
function MarkdownImage({ src, alt, folderPath, onZoom, ...props }) {
  const [imageSrc, setImageSrc] = useState(src || "");
  const imagePointerRef = useRef(null);
  const lastImageZoomRef = useRef(0);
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
  const zoomImage = () => {
    lastImageZoomRef.current = Date.now();
    onZoom(imageSrc, alt || "");
  };
  const stopImagePointer = (event) => {
    event.preventDefault();
    event.stopPropagation();
  };
  return /* @__PURE__ */ jsx("span", { className: "preview-image-hitbox", role: "button", tabIndex: 0, contentEditable: false, suppressContentEditableWarning: true, onPointerDown: (event) => {
    imagePointerRef.current = { id: event.pointerId, x: event.clientX, y: event.clientY };
    event.currentTarget.setPointerCapture?.(event.pointerId);
    stopImagePointer(event);
  }, onPointerUp: (event) => {
    const start = imagePointerRef.current;
    imagePointerRef.current = null;
    stopImagePointer(event);
    if (!start || start.id !== event.pointerId) return;
    if (Math.hypot(event.clientX - start.x, event.clientY - start.y) > 8) return;
    zoomImage();
  }, onPointerCancel: (event) => {
    imagePointerRef.current = null;
    stopImagePointer(event);
  }, onMouseDown: stopImagePointer, onDragStart: stopImagePointer, onClick: (event) => {
    event.preventDefault();
    event.stopPropagation();
    if (Date.now() - lastImageZoomRef.current < 250) return;
    zoomImage();
  }, onKeyDown: (event) => {
    if (event.key !== "Enter" && event.key !== " ") return;
    event.preventDefault();
    event.stopPropagation();
    zoomImage();
  }, children: /* @__PURE__ */ jsx("img", { ...props, src: imageSrc, alt: alt || "", "data-markdown-src": src || "", draggable: false }) });
}
function createMdComponents(folderPath, onZoom, activePreviewEditLine = null, activePreviewRawEditor = null, onOpenLink = null, onToggleTask = null, onOpenTag = null, onOpenWikiLink = null) {
  const editableBlockProps = (props, extra = {}) => {
    const line = Number(props["data-source-line"] || props["data-line"]);
    const hasLine = Number.isFinite(line);
    const className = [props.className, hasLine ? "preview-editable-block" : "", activePreviewEditLine === line ? "preview-editing-block" : ""].filter(Boolean).join(" ");
    return {
      ...props,
      ...(hasLine ? {
        "data-preview-editable-block": "true",
        "data-preview-line": line,
        contentEditable: activePreviewEditLine === line,
        suppressContentEditableWarning: true,
        tabIndex: activePreviewEditLine === line ? 0 : void 0
      } : {}),
      ...extra,
      className: className || void 0
    };
  };
  const rawEditableProps = (props, type) => {
    const line = Number(props["data-source-line"] || props["data-line"]);
    const hasLine = Number.isFinite(line);
    const activeRange = activePreviewRawEditor?.range;
    const active = hasLine && activePreviewRawEditor?.type === type && (activePreviewRawEditor?.line === line || activeRange?.startLine === line || activeRange?.endLine === line || line >= activeRange?.startLine && line <= activeRange?.endLine);
    const className = [props.className, hasLine ? "preview-raw-editable" : "", hasLine ? `preview-raw-${type}` : "", active ? "preview-raw-editing" : ""].filter(Boolean).join(" ");
    return {
      ...props,
      ...(hasLine ? {
        "data-preview-raw-editable": "true",
        "data-preview-raw-type": type,
        "data-preview-line": line,
        contentEditable: active,
        suppressContentEditableWarning: true,
        tabIndex: 0
      } : {}),
      className: className || void 0
    };
  };
  return {
    p: ({ children, ...props }) => /* @__PURE__ */ jsx("p", { ...editableBlockProps(props), children }),
    li: ({ children, ...props }) => /* @__PURE__ */ jsx("li", { ...editableBlockProps(props), children }),
    h1: ({ children, ...props }) => /* @__PURE__ */ jsx("h1", { ...editableBlockProps(props, { id: slugify(String(children)) }), children }),
    h2: ({ children, ...props }) => /* @__PURE__ */ jsx("h2", { ...editableBlockProps(props, { id: slugify(String(children)) }), children }),
    h3: ({ children, ...props }) => /* @__PURE__ */ jsx("h3", { ...editableBlockProps(props, { id: slugify(String(children)) }), children }),
    h4: ({ children, ...props }) => /* @__PURE__ */ jsx("h4", { ...editableBlockProps(props, { id: slugify(String(children)) }), children }),
    h5: ({ children, ...props }) => /* @__PURE__ */ jsx("h5", { ...editableBlockProps(props, { id: slugify(String(children)) }), children }),
    h6: ({ children, ...props }) => /* @__PURE__ */ jsx("h6", { ...editableBlockProps(props, { id: slugify(String(children)) }), children }),
    pre: ({ children, ...props }) => /* @__PURE__ */ jsx("pre", { ...rawEditableProps(props, "code"), children }),
    table: ({ children, ...props }) => /* @__PURE__ */ jsx("table", { ...rawEditableProps(props, "table"), children }),
    img: ({ src, alt, ...props }) => /* @__PURE__ */ jsx(MarkdownImage, { src: src || "", alt, folderPath, onZoom, ...props }),
    input: ({ type, checked, disabled, ...props }) => {
      if (type !== "checkbox") return /* @__PURE__ */ jsx("input", { type, checked, disabled, ...props });
      return /* @__PURE__ */ jsx("input", { ...props, type: "checkbox", checked: Boolean(checked), disabled: false, readOnly: true, onClick: (event) => {
        event.preventDefault();
        event.stopPropagation();
        const item = event.currentTarget.closest?.("li[data-preview-line]");
        const line = Number(item?.getAttribute("data-preview-line"));
        if (Number.isFinite(line)) onToggleTask?.(line, !Boolean(checked));
      } });
    },
    a: ({ href, title, children, ...props }) => {
      const link = String(href || "");
      if (link.startsWith("king-wiki-color:")) return /* @__PURE__ */ jsx("span", { "data-king-wiki-href": link, style: { color: colorFromToken(link.slice("king-wiki-color:".length)) }, children });
      if (link.startsWith("king-wiki-bg:")) return /* @__PURE__ */ jsx("span", { "data-king-wiki-href": link, className: "markdown-bg-color", style: { backgroundColor: colorFromToken(link.slice("king-wiki-bg:".length)) }, children });
      if (link.startsWith("king-wiki-align:")) return /* @__PURE__ */ jsx("span", { "data-king-wiki-href": link, className: "markdown-align", style: { textAlign: link.slice("king-wiki-align:".length) || "left" }, children });
      if (link.startsWith("king-wiki-size:")) {
        const sizeMap = { xs: "0.75em", sm: "0.875em", base: "1em", lg: "1.125em", xl: "1.25em", "2xl": "1.5em", "3xl": "1.875em", "4xl": "2.25em" };
        return /* @__PURE__ */ jsx("span", { "data-king-wiki-href": link, style: { fontSize: sizeMap[link.slice("king-wiki-size:".length)] || "1em" }, children });
      }
      if (link.startsWith("king-wiki-font:")) {
        const fontMap = { sans: "-apple-system, BlinkMacSystemFont, Segoe UI, sans-serif", serif: "Georgia, Times New Roman, serif", mono: "SFMono-Regular, Consolas, Liberation Mono, monospace", kai: "KaiTi, STKaiti, serif", yahei: "Microsoft YaHei, PingFang SC, sans-serif", song: "SimSun, Songti SC, serif", hei: "SimHei, Heiti SC, sans-serif" };
        return /* @__PURE__ */ jsx("span", { "data-king-wiki-href": link, style: { fontFamily: fontMap[link.slice("king-wiki-font:".length)] || "inherit" }, children });
      }
      if (link.startsWith("king-wiki-decor:")) {
        const decor = link.slice("king-wiki-decor:".length);
        return /* @__PURE__ */ jsx("span", { "data-king-wiki-href": link, style: { textDecoration: decor === "underline" ? "underline" : decor === "line-through" ? "line-through" : "none" }, children });
      }
      if (link.startsWith("king-wiki-bookmark:")) return /* @__PURE__ */ jsx("span", { "data-king-wiki-href": link, "data-king-wiki-title": title || "", id: link.slice("king-wiki-bookmark:".length), className: "markdown-bookmark", title: title || "\u4E66\u7B7E", children });
      if (link.startsWith("king-wiki-comment:")) {
        const [, colorToken = "f59e0b"] = link.slice("king-wiki-comment:".length).split(":");
        return /* @__PURE__ */ jsx("span", { "data-king-wiki-href": link, "data-king-wiki-title": title || "", className: "markdown-comment", title: title || "\u6279\u6CE8", style: { borderBottomColor: colorFromToken(colorToken), backgroundColor: commentBackgroundFromToken(colorToken) }, children });
      }
      if (link.startsWith("king-wiki-link:")) {
        const label = decodeURIComponent(link.slice("king-wiki-link:".length));
        return /* @__PURE__ */ jsx("button", { type: "button", className: "markdown-wiki-link", title: "打开双链文档", contentEditable: false, suppressContentEditableWarning: true, onClick: (event) => {
          event.preventDefault();
          event.stopPropagation();
          const item = event.currentTarget.closest?.("[data-preview-line]");
          const line = Number(item?.getAttribute("data-preview-line"));
          onOpenWikiLink?.(label, Number.isFinite(line) ? line : undefined);
        }, children });
      }
      if (link.startsWith("king-wiki-tag:")) {
        const tag = decodeURIComponent(link.slice("king-wiki-tag:".length));
        return /* @__PURE__ */ jsx("button", { type: "button", className: "markdown-tag", contentEditable: false, suppressContentEditableWarning: true, onClick: (event) => {
          event.preventDefault();
          event.stopPropagation();
          onOpenTag?.(tag, event.currentTarget);
        }, children });
      }
      const openLink = (event) => {
        if (!link || link.startsWith("#")) return;
        event.preventDefault();
        event.stopPropagation();
        onOpenLink?.(normalizeExternalMarkdownLink(link));
      };
      return /* @__PURE__ */ jsx("a", { href, title, target: isExternalMarkdownLink(link) ? "_blank" : void 0, rel: isExternalMarkdownLink(link) ? "noopener noreferrer" : void 0, onClick: openLink, ...props, children });
    }
  };
}
function caretViewportPosition(textarea, cursor) {
  const rect = textarea.getBoundingClientRect();
  return { left: Math.min(window.innerWidth - 420, Math.max(12, rect.left + 20)), top: Math.min(window.innerHeight - 360, Math.max(12, rect.top + 24 + Math.floor(cursor / 80) * 20 - textarea.scrollTop)) };
}
function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
function buildFindPattern(query, wildcard, caseSensitive) {
  if (!query) return null;
  try {
    return new RegExp(wildcard ? query : escapeRegExp(query), caseSensitive ? "g" : "gi");
  } catch {
    return null;
  }
}
function buildFindMatches(content, query, caseSensitive, wildcard) {
  const pattern = buildFindPattern(query, wildcard, caseSensitive);
  if (!pattern) return [];
  const matches = [];
  let match;
  while ((match = pattern.exec(content)) !== null) {
    matches.push({ start: match.index, end: match.index + match[0].length, text: match[0], groups: match.slice(1) });
    if (match[0].length === 0) pattern.lastIndex += 1;
  }
  return matches;
}
function applyFindReplacement(match, replacement, wildcard) {
  if (!wildcard) return replacement;
  return replacement.replace(/\$(\$|&|\d{1,2})/g, (token, key) => {
    if (key === "$") return "$";
    if (key === "&") return match.text;
    const index = Number(key) - 1;
    return match.groups?.[index] ?? token;
  });
}
function textNodesIn(element) {
  if (!element) return [];
  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT, {
    acceptNode: (node) => node.nodeValue?.trim() ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT
  });
  const nodes = [];
  let node = walker.nextNode();
  while (node) {
    nodes.push(node);
    node = walker.nextNode();
  }
  return nodes;
}
function compactMarkdownSearchText(value) {
  const source = String(value || "");
  const chars = [];
  const indexes = [];
  for (let index = 0; index < source.length; index += 1) {
    const char = source[index];
    if (/\s/.test(char)) continue;
    if (/[>#*_`~\[\]()!\-]/.test(char)) continue;
    chars.push(char.toLowerCase());
    indexes.push(index);
  }
  return { text: chars.join(""), indexes };
}
function markdownTagTextNodes(value, position) {
  const text = String(value || "");
  const nodes = [];
  const pattern = /(^|\s)#([\p{L}\p{N}_-]{1,40})(?=\s|$|[，。！？、,.!?;；:：)）\]】])/gu;
  let cursor = 0;
  let match;
  while ((match = pattern.exec(text))) {
    const prefix = match[1] || "";
    const tag = match[2] || "";
    const hashStart = match.index + prefix.length;
    if (hashStart > cursor) nodes.push({ type: "text", value: text.slice(cursor, hashStart), position });
    nodes.push({ type: "link", url: `king-wiki-tag:${encodeURIComponent(tag)}`, title: "标签", children: [{ type: "text", value: `#${tag}`, position }], position });
    cursor = hashStart + tag.length + 1;
  }
  if (!nodes.length) return null;
  if (cursor < text.length) nodes.push({ type: "text", value: text.slice(cursor), position });
  return nodes;
}
function pushTaggedTextNodes(nodes, value, position) {
  if (!value) return;
  const tagged = markdownTagTextNodes(value, position);
  if (tagged) nodes.push(...tagged);
  else nodes.push({ type: "text", value, position });
}
function markdownInlineTextNodes(value, position) {
  const text = String(value || "");
  const wikiPattern = /\[\[([^\]]+)\]\]/g;
  const nodes = [];
  let cursor = 0;
  let match;
  while ((match = wikiPattern.exec(text))) {
    const label = String(match[1] || "").trim();
    if (!label) continue;
    pushTaggedTextNodes(nodes, text.slice(cursor, match.index), position);
    nodes.push({ type: "link", url: "king-wiki-link:" + encodeURIComponent(label), title: "双链", children: [{ type: "text", value: `[[${label}]]`, position }], position });
    cursor = match.index + match[0].length;
  }
  if (!nodes.length) return markdownTagTextNodes(value, position);
  pushTaggedTextNodes(nodes, text.slice(cursor), position);
  return nodes;
}
function addSourceLineAttributes(node) {
  if (!node || typeof node !== "object") return;
  if (node.position?.start?.line && node.type !== "text" && node.type !== "inlineCode") {
    node.data = node.data || {};
    node.data.hProperties = node.data.hProperties || {};
    const className = node.data.hProperties.className;
    node.data.hProperties.className = className ? `${className} code-line` : "code-line";
    node.data.hProperties["data-line"] = node.position.start.line;
    node.data.hProperties["data-source-line"] = node.position.start.line;
  }
  if (Array.isArray(node.children)) {
    const skipTagLinks = ["link", "linkReference", "definition", "code", "inlineCode"].includes(node.type);
    if (!skipTagLinks) node.children = node.children.flatMap((child) => child?.type === "text" ? markdownInlineTextNodes(child.value, child.position) || [child] : [child]);
    node.children.forEach(addSourceLineAttributes);
  }
}
function remarkSourceLine() {
  return (tree) => addSourceLineAttributes(tree);
}
const codeLineClass = "code-line";
function clampNumber(value, min, max) {
  return Math.max(min, Math.min(max, value));
}
function countRenderedLines(value) {
  return String(value || "").replace(/\n$/, "").split("\n").length || 1;
}
function hasClosedDetailsParent(element) {
  for (let parent = element.parentElement; parent; parent = parent.parentElement) {
    if (parent.tagName === "DETAILS" && !parent.open) return true;
  }
  return false;
}
function isPreviewAnchorVisible(element) {
  if (hasClosedDetailsParent(element)) return false;
  const style = window.getComputedStyle(element);
  if (style.display === "none" || style.visibility === "hidden") return false;
  const bounds = element.getBoundingClientRect();
  return bounds.height > 0 && bounds.width > 0;
}
function getPreviewLineAnchors(root) {
  const anchors = [{ element: root, line: -1 }];
  for (const element of root.getElementsByClassName(codeLineClass)) {
    if (!(element instanceof HTMLElement)) continue;
    const line = Number(element.getAttribute("data-line"));
    if (Number.isNaN(line)) continue;
    if (element.tagName === "CODE" && element.parentElement?.tagName === "PRE") {
      const lineCount = countRenderedLines(element.textContent);
      anchors.push({ element: element.parentElement, line, codeElement: element, endLine: line + lineCount - 1 });
    } else if (element.tagName === "PRE") {
      continue;
    } else if (element.tagName === "UL" || element.tagName === "OL") {
      continue;
    } else {
      anchors.push({ element, line });
    }
  }
  return anchors.filter((anchor) => anchor.line < 0 || isPreviewAnchorVisible(anchor.element)).sort((a, b) => a.line - b.line);
}
function getPreviewElementsForSourceLine(root, targetLine) {
  const lineNumber = Math.floor(targetLine);
  const anchors = getPreviewLineAnchors(root);
  let previous = anchors[0];
  for (const anchor of anchors) {
    if (anchor.line === lineNumber) return { previous: anchor };
    if (anchor.line > lineNumber) return { previous, next: anchor };
    previous = anchor;
  }
  return { previous };
}
function getPreviewElementBounds(anchor, root) {
  const rootBounds = root.getBoundingClientRect();
  const bounds = anchor.element.getBoundingClientRect();
  const top = bounds.top - rootBounds.top;
  if (anchor.codeElement) return { top, height: bounds.height };
  const codeLineChild = anchor.element.querySelector(`.${codeLineClass}`);
  if (codeLineChild && codeLineChild instanceof HTMLElement) {
    const childBounds = codeLineChild.getBoundingClientRect();
    return { top, height: Math.max(1, childBounds.top - bounds.top) };
  }
  return { top, height: bounds.height };
}
function getPreviewContentBounds(anchor, root) {
  const bounds = getPreviewElementBounds(anchor, root);
  if (!anchor.codeElement) return bounds;
  const style = window.getComputedStyle(anchor.element);
  const paddingTop = Number.parseFloat(style.paddingTop) || 0;
  const paddingBottom = Number.parseFloat(style.paddingBottom) || 0;
  return { top: bounds.top + paddingTop, height: Math.max(1, bounds.height - paddingTop - paddingBottom) };
}
const previewEditableTagNames = /* @__PURE__ */ new Set(["P", "H1", "H2", "H3", "H4", "H5", "H6", "LI"]);
function isPreviewEditableElement(element) {
  if (!(element instanceof HTMLElement)) return false;
  if (!previewEditableTagNames.has(element.tagName)) return false;
  if (!element.getAttribute("data-source-line") && !element.getAttribute("data-line")) return false;
  if (element.closest("pre, table")) return false;
  if (element.querySelector("input, textarea, select, table, pre")) return false;
  return true;
}
function getPreviewEditableBlock(target) {
  const element = target?.nodeType === Node.ELEMENT_NODE ? target : target?.parentElement;
  const block = element?.closest?.('[data-preview-editable-block="true"]');
  return block instanceof HTMLElement ? block : null;
}
function getPreviewSourceLine(element) {
  if (!(element instanceof HTMLElement)) return null;
  const readLine = (node) => {
    const line = Number(node?.getAttribute?.("data-preview-line") || node?.getAttribute?.("data-source-line") || node?.getAttribute?.("data-line"));
    return Number.isFinite(line) ? line : null;
  };
  const directLine = readLine(element);
  if (directLine) return directLine;
  const child = element.querySelector?.("[data-preview-line], [data-source-line], [data-line]");
  return child instanceof HTMLElement ? readLine(child) : null;
}
function getPreviewRawEditableTarget(target) {
  const element = target?.nodeType === Node.ELEMENT_NODE ? target : target?.parentElement;
  const block = element?.closest?.("pre, table");
  if (!(block instanceof HTMLElement)) return null;
  const type = block.tagName === "TABLE" ? "table" : "code";
  const line = getPreviewSourceLine(block);
  if (!line) return null;
  return { element: block, type, line };
}
function distanceToRect(point, rect) {
  const dx = point.x < rect.left ? rect.left - point.x : point.x > rect.right ? point.x - rect.right : 0;
  const dy = point.y < rect.top ? rect.top - point.y : point.y > rect.bottom ? point.y - rect.bottom : 0;
  return Math.hypot(dx, dy);
}
function getCaretRangeAtPoint(point) {
  if (!point) return null;
  const directRange = document.caretRangeFromPoint?.(point.x, point.y);
  if (directRange) return directRange;
  const position = document.caretPositionFromPoint?.(point.x, point.y);
  if (!position) return null;
  const range = document.createRange();
  range.setStart(position.offsetNode, position.offset);
  range.collapse(true);
  return range;
}
function collapsedRangeAt(node, offset) {
  const range = document.createRange();
  range.setStart(node, Math.max(0, Math.min(offset, node.nodeValue?.length || 0)));
  range.collapse(true);
  return range;
}
function getClosestTextCaretRange(element, point) {
  if (!point) return null;
  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT, {
    acceptNode(node) {
      if (!node.nodeValue) return NodeFilter.FILTER_REJECT;
      if (node.parentElement?.closest?.("script, style")) return NodeFilter.FILTER_REJECT;
      return NodeFilter.FILTER_ACCEPT;
    }
  });
  let best = null;
  while (walker.nextNode()) {
    const node = walker.currentNode;
    const text = node.nodeValue || "";
    const length = text.length;
    if (!length) continue;
    const step = length > 1200 ? Math.ceil(length / 1200) : 1;
    for (let start = 0; start < length; start += step) {
      const end = Math.min(length, start + step);
      const range = document.createRange();
      range.setStart(node, start);
      range.setEnd(node, end);
      const rects = Array.from(range.getClientRects()).filter((rect) => rect.width || rect.height);
      for (const rect of rects) {
        const distance = distanceToRect(point, rect);
        const xRatio = rect.width ? Math.max(0, Math.min(1, (point.x - rect.left) / rect.width)) : 0;
        const offset = step > 1 ? Math.round(start + xRatio * (end - start)) : point.x > rect.left + rect.width / 2 ? end : start;
        if (!best || distance < best.distance) best = { distance, range: collapsedRangeAt(node, offset) };
      }
    }
  }
  return best?.range || null;
}
function getPreviewRawEditableTargetNear(target, root, point) {
  const direct = getPreviewRawEditableTarget(target);
  if (direct) return direct;
  if (!root || !point) return null;
  const blocks = Array.from(root.querySelectorAll("pre, table")).filter((item) => item instanceof HTMLElement);
  let best = null;
  for (const block of blocks) {
    const rect = block.getBoundingClientRect();
    const expanded = { left: rect.left - 28, right: rect.right + 28, top: rect.top - 18, bottom: rect.bottom + 18 };
    if (point.x < expanded.left || point.x > expanded.right || point.y < expanded.top || point.y > expanded.bottom) continue;
    const line = getPreviewSourceLine(block);
    if (!line) continue;
    const type = block.tagName === "TABLE" ? "table" : "code";
    const distance = distanceToRect(point, rect);
    if (!best || distance < best.distance) best = { element: block, type, line, distance };
  }
  return best ? { element: best.element, type: best.type, line: best.line } : null;
}
function getPreviewEditableBlockNear(target, root, point) {
  const direct = getPreviewEditableBlock(target);
  if (direct && isPreviewEditableElement(direct)) return direct;
  if (!root || !point) return null;
  const blocks = Array.from(root.querySelectorAll('[data-preview-editable-block="true"]')).filter((item) => item instanceof HTMLElement && isPreviewEditableElement(item));
  let best = null;
  for (const block of blocks) {
    const rect = block.getBoundingClientRect();
    const expanded = { left: rect.left - 56, right: rect.right + 56, top: rect.top - 12, bottom: rect.bottom + 12 };
    if (point.x < expanded.left || point.x > expanded.right || point.y < expanded.top || point.y > expanded.bottom) continue;
    const distance = distanceToRect(point, rect);
    if (!best || distance < best.distance) best = { element: block, distance };
  }
  return best?.element || null;
}
function setCaretInsideElementAtPoint(element, point) {
  const selection = window.getSelection();
  if (!selection) return;
  let range = getCaretRangeAtPoint(point);
  if (!range || !element.contains(range.startContainer)) range = getClosestTextCaretRange(element, point);
  if (!range || !element.contains(range.startContainer)) {
    range = document.createRange();
    range.selectNodeContents(element);
    range.collapse(false);
  }
  selection.removeAllRanges();
  selection.addRange(range);
}
function serializePreviewInlineMarkdown(node) {
  if (!node) return "";
  if (node.nodeType === Node.TEXT_NODE) return String(node.nodeValue || "").replace(/\u00a0/g, " ");
  if (!(node instanceof HTMLElement)) return "";
  const tagName = node.tagName;
  if (tagName === "BR") return "\n";
  if (tagName === "IMG") return `![${node.getAttribute("alt") || "图片"}](${node.getAttribute("data-markdown-src") || node.getAttribute("src") || ""})`;
  const content = Array.from(node.childNodes).map(serializePreviewInlineMarkdown).join("");
  if (!content) return "";
  if (tagName === "STRONG" || tagName === "B") return `**${content}**`;
  if (tagName === "EM" || tagName === "I") return `*${content}*`;
  if (tagName === "S" || tagName === "DEL") return `~~${content}~~`;
  if (tagName === "CODE") return `\`${content.replace(/`/g, "\\`")}\``;
  const kingWikiHref = node.getAttribute("data-king-wiki-href") || "";
  if (kingWikiHref.startsWith("king-wiki-")) {
    const kingWikiTitle = node.getAttribute("data-king-wiki-title") || node.getAttribute("title") || "";
    return `[${escapeMarkdownLinkText(content)}](${kingWikiHref}${kingWikiTitle ? ` "${escapeMarkdownTitle(kingWikiTitle)}"` : ""})`;
  }
  if (tagName === "A") {
    const href = node.getAttribute("href") || "";
    const title = node.getAttribute("title") || "";
    if (!href) return content;
    return `[${escapeMarkdownLinkText(content)}](${href}${title ? ` "${escapeMarkdownTitle(title)}"` : ""})`;
  }
  if (tagName === "DIV") return `\n${content}`;
  return content;
}
function markdownLinePrefix(line) {
  const patterns = [/^(\s{0,3}#{1,6}\s+)(.*)$/, /^(\s*>\s?)(.*)$/, /^(\s*[-*+]\s+)(.*)$/, /^(\s*\d+[.)]\s+)(.*)$/];
  for (const pattern of patterns) {
    const match = String(line || "").match(pattern);
    if (match) return match[1];
  }
  return "";
}
function isEffectivelyEmptyPreviewMarkdown(markdown) {
  const text = String(markdown || "").replace(/\u200b/g, "").trim();
  return !text || /^[*_~`\s]+$/.test(text);
}
function isMarkdownBlockBoundary(line) {
  const text = String(line || "");
  if (!text.trim()) return true;
  return /^\s{0,3}(#{1,6}\s+|([-*+]\s+)|(\d+[.)]\s+)|>|(```|~~~)|(-{3,}|\*{3,}|_{3,})\s*$)/.test(text) || /^\s*\|.*\|\s*$/.test(text);
}
function findPreviewInlineBlockLineRange(lines, index) {
  const current = lines[index] || "";
  if (/^\s{0,3}#{1,6}\s+/.test(current)) return { start: index, end: index };
  if (/^\s*([-*+]\s+|\d+[.)]\s+)/.test(current)) {
    let end = index;
    for (let cursor = index + 1; cursor < lines.length; cursor += 1) {
      const line = lines[cursor] || "";
      if (!line.trim()) break;
      if (/^\s*([-*+]\s+|\d+[.)]\s+)/.test(line)) break;
      end = cursor;
    }
    return { start: index, end };
  }
  if (/^\s*>/.test(current)) {
    let end = index;
    for (let cursor = index + 1; cursor < lines.length; cursor += 1) {
      if (!/^\s*>/.test(lines[cursor] || "")) break;
      end = cursor;
    }
    return { start: index, end };
  }
  let end = index;
  for (let cursor = index + 1; cursor < lines.length; cursor += 1) {
    const line = lines[cursor] || "";
    if (isMarkdownBlockBoundary(line)) break;
    end = cursor;
  }
  return { start: index, end };
}
function replacePreviewLineMarkdown(content, lineNumber, markdown) {
  const lines = String(content || "").split("\n");
  const index = lineNumber - 1;
  if (index < 0 || index >= lines.length) return content;
  const normalized = String(markdown || "").replace(/\r/g, "");
  const range = findPreviewInlineBlockLineRange(lines, index);
  if (isEffectivelyEmptyPreviewMarkdown(normalized)) {
    lines.splice(range.start, range.end - range.start + 1);
    return lines.join("\n").replace(/^\n+|\n+$/g, "");
  }
  const prefix = markdownLinePrefix(lines[range.start]);
  const replacement = normalized.split("\n");
  replacement[0] = prefix + (replacement[0] || "");
  lines.splice(range.start, range.end - range.start + 1, ...replacement);
  return lines.join("\n");
}
function replacePreviewLineRangeMarkdown(content, startLineNumber, endLineNumber, markdown) {
  const lines = String(content || "").split("\n");
  if (!lines.length) return content;
  const startIndex = Math.max(0, Math.min(lines.length - 1, startLineNumber - 1));
  const endIndex = Math.max(0, Math.min(lines.length - 1, endLineNumber - 1));
  const firstRange = findPreviewInlineBlockLineRange(lines, Math.min(startIndex, endIndex));
  const lastRange = findPreviewInlineBlockLineRange(lines, Math.max(startIndex, endIndex));
  const rangeStart = Math.min(firstRange.start, lastRange.start);
  const rangeEnd = Math.max(firstRange.end, lastRange.end);
  const normalized = String(markdown || "").replace(/\r/g, "");
  if (isEffectivelyEmptyPreviewMarkdown(normalized)) {
    lines.splice(rangeStart, rangeEnd - rangeStart + 1);
    return lines.join("\n").replace(/^\n+|\n+$/g, "");
  }
  const prefix = markdownLinePrefix(lines[rangeStart]);
  const replacement = normalized.split("\n");
  replacement[0] = prefix + (replacement[0] || "");
  lines.splice(rangeStart, rangeEnd - rangeStart + 1, ...replacement);
  return lines.join("\n");
}
function lineStartOffsetsFromText(content) {
  const offsets = [0];
  for (let index = 0; index < content.length; index += 1) {
    if (content[index] === "\n") offsets.push(index + 1);
  }
  return offsets;
}
function sourceRangeFromLineRange(content, startLineIndex, endLineIndex) {
  const offsets = lineStartOffsetsFromText(content);
  const lines = String(content || "").split("\n");
  const start = offsets[Math.max(0, startLineIndex)] ?? 0;
  const end = endLineIndex + 1 < lines.length ? offsets[endLineIndex + 1] - 1 : content.length;
  return { start, end, text: content.slice(start, end) };
}
function findMarkdownCodeBlockRange(content, lineNumber) {
  const lines = String(content || "").split("\n");
  const target = Math.max(0, Math.min(lines.length - 1, lineNumber - 1));
  let start = target;
  for (let index = target; index >= 0; index -= 1) {
    if (/^\s*(```|~~~)/.test(lines[index])) {
      start = index;
      break;
    }
  }
  let end = target;
  for (let index = Math.max(start + 1, target); index < lines.length; index += 1) {
    if (/^\s*(```|~~~)/.test(lines[index])) {
      end = index;
      break;
    }
    end = index;
  }
  return { ...sourceRangeFromLineRange(content, start, end), startLine: start + 1, endLine: end + 1, type: "code" };
}
function findMarkdownTableRange(content, lineNumber) {
  const lines = String(content || "").split("\n");
  const hasTableCell = (line) => /\|/.test(line || "");
  let start = Math.max(0, Math.min(lines.length - 1, lineNumber - 1));
  while (start > 0 && hasTableCell(lines[start - 1])) start -= 1;
  let end = Math.max(0, Math.min(lines.length - 1, lineNumber - 1));
  while (end < lines.length - 1 && hasTableCell(lines[end + 1])) end += 1;
  return { ...sourceRangeFromLineRange(content, start, end), startLine: start + 1, endLine: end + 1, type: "table" };
}
function findMarkdownPreviewBlockRange(content, lineNumber, type) {
  if (!lineNumber || lineNumber < 1) return null;
  if (type === "table") return findMarkdownTableRange(content, lineNumber);
  return findMarkdownCodeBlockRange(content, lineNumber);
}
function createEditorMeasureLine(text, style) {
  const line = document.createElement("div");
  line.textContent = text || String.fromCharCode(8203);
  line.style.minHeight = style.lineHeight;
  return line;
}
function getEditorLineForScrollTop(textarea, content, editorScrollTop) {
  const style = window.getComputedStyle(textarea);
  const lineHeight = Number.parseFloat(style.lineHeight) || 22;
  const targetTop = Math.max(0, editorScrollTop - textarea.offsetTop);
  const measure = document.createElement("div");
  measure.style.position = "absolute";
  measure.style.visibility = "hidden";
  measure.style.pointerEvents = "none";
  measure.style.left = "-10000px";
  measure.style.top = "0";
  measure.style.width = `${textarea.clientWidth}px`;
  measure.style.boxSizing = style.boxSizing;
  measure.style.font = style.font;
  measure.style.fontSize = style.fontSize;
  measure.style.fontFamily = style.fontFamily;
  measure.style.fontWeight = style.fontWeight;
  measure.style.letterSpacing = style.letterSpacing;
  measure.style.lineHeight = style.lineHeight;
  measure.style.tabSize = style.tabSize;
  measure.style.whiteSpace = "pre-wrap";
  measure.style.overflowWrap = "break-word";
  measure.style.wordBreak = "normal";
  measure.style.padding = "0";
  measure.style.border = "0";
  String(content || "").split(/\r?\n/).forEach((line) => measure.appendChild(createEditorMeasureLine(line, style)));
  document.body.appendChild(measure);
  let low = 0;
  let high = measure.children.length - 1;
  while (low < high) {
    const mid = Math.floor((low + high) / 2);
    const child = measure.children[mid];
    if (child.offsetTop + child.offsetHeight <= targetTop) low = mid + 1;
    else high = mid;
  }
  const current = measure.children[low];
  const top = current?.offsetTop ?? 0;
  const height = Math.max(current?.offsetHeight ?? lineHeight, lineHeight);
  const progress = clampNumber((targetTop - top) / height, 0, 0.999);
  document.body.removeChild(measure);
  return Math.max(1, low + 1 + progress);
}
function getEditorScrollTopForLine(textarea, content, lineIndex) {
  const style = window.getComputedStyle(textarea);
  const measure = document.createElement("div");
  measure.style.position = "absolute";
  measure.style.visibility = "hidden";
  measure.style.pointerEvents = "none";
  measure.style.left = "-10000px";
  measure.style.top = "0";
  measure.style.width = `${textarea.clientWidth}px`;
  measure.style.boxSizing = style.boxSizing;
  measure.style.font = style.font;
  measure.style.fontSize = style.fontSize;
  measure.style.fontFamily = style.fontFamily;
  measure.style.fontWeight = style.fontWeight;
  measure.style.letterSpacing = style.letterSpacing;
  measure.style.lineHeight = style.lineHeight;
  measure.style.tabSize = style.tabSize;
  measure.style.whiteSpace = "pre-wrap";
  measure.style.overflowWrap = "break-word";
  measure.style.wordBreak = "normal";
  measure.style.padding = "0";
  measure.style.border = "0";
  String(content || "").split(/\r?\n/).forEach((line) => measure.appendChild(createEditorMeasureLine(line, style)));
  document.body.appendChild(measure);
  const targetLine = measure.children[Math.max(0, Math.min(lineIndex, measure.children.length - 1))];
  const targetTop = Math.max(0, textarea.offsetTop + (targetLine?.offsetTop ?? 0) - 24);
  document.body.removeChild(measure);
  return targetTop;
}
function MarkdownEditor({ file, onSave, onCreateCopy, headingTargetId, onHeadingTargetHandled, reloadToken = 0, sidebarCollapsed = false, tocCollapsed = false, onToggleSidebar, onToggleToc, searchTarget, onOpenWikiLink }) {
  const [editContent, setEditContent] = useState("");
  const [saveStatus, setSaveStatus] = useState("saved");
  const [viewMode, setViewMode] = useState("preview");
  const [previewEditing, setPreviewEditing] = useState(false);
  const [previewInlineEditLine, setPreviewInlineEditLine] = useState(null);
  const [previewInlineEditor, setPreviewInlineEditor] = useState(null);
  const [previewRawEditor, setPreviewRawEditor] = useState(null);
  const [previewRawText, setPreviewRawText] = useState("");
  const [formatPainter, setFormatPainter] = useState(null);
  const [toolbarTab, setToolbarTab] = useState("quick");
  const [emojiCategory, setEmojiCategory] = useState(emojiGroups[0].label);
  const [codeTheme, setCodeTheme] = useState("default");
  const [codeStyle, setCodeStyle] = useState("soft");
  const [previewFullscreen, setPreviewFullscreen] = useState(false);
  const [previewScale, setPreviewScale] = useState(100);
  const [previewPanEnabled, setPreviewPanEnabled] = useState(false);
  const [previewPanning, setPreviewPanning] = useState(false);
  const [fullscreenTocOpen, setFullscreenTocOpen] = useState(true);
  const [laserPointerEnabled, setLaserPointerEnabled] = useState(false);
  const [laserPoint, setLaserPoint] = useState(null);
  const [fullscreenAnnotateEnabled, setFullscreenAnnotateEnabled] = useState(false);
  const [fullscreenToolsPosition, setFullscreenToolsPosition] = useState(null);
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
  const [historyOpen, setHistoryOpen] = useState(false);
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const [editHistoryState, setEditHistoryState] = useState({ canUndo: false, canRedo: false });
  const [sharedScrollTop, setSharedScrollTop] = useState(0);
  const [sharedScrollHeight, setSharedScrollHeight] = useState(1);
  const [sharedScrollMetrics, setSharedScrollMetrics] = useState({ scrollable: 0, editorScrollable: 0, previewScrollable: 0 });
  const [aiBusy, setAiBusy] = useState(null);
  const [editorMessage, setEditorMessage] = useState("");
  const [aiContinueDialog, setAiContinueDialog] = useState(null);
  const [aiContinueInstruction, setAiContinueInstruction] = useState("");
  const [aiPromptDialog, setAiPromptDialog] = useState(null);
  const [aiPromptInstruction, setAiPromptInstruction] = useState("");
  const [aiQuickPrompt, setAiQuickPrompt] = useState("");
  const [translationDirection, setTranslationDirection] = useState("自动检测 → 中文");
  const [aiReview, setAiReview] = useState(null);
  const [linkDialog, setLinkDialog] = useState(null);
  const [commentDialog, setCommentDialog] = useState(null);
  const [wordStatsOpen, setWordStatsOpen] = useState(false);
  const [findOpen, setFindOpen] = useState(false);
  const [findQuery, setFindQuery] = useState("");
  const [findCaseSensitive, setFindCaseSensitive] = useState(false);
  const [findWildcard, setFindWildcard] = useState(false);
  const [findActiveIndex, setFindActiveIndex] = useState(0);
  const [replaceExpanded, setReplaceExpanded] = useState(false);
  const [replaceText, setReplaceText] = useState("");
  const wordStats = useMemo(() => editContent.length > LARGE_MARKDOWN_PREVIEW_BYTES ? { words: 0, wordsNoPunctuation: 0, characters: editContent.length, charactersNoSpaces: editContent.replace(/\s/g, "").length, lines: editContent.split(/\r?\n/).length } : getMarkdownWordStats(editContent), [editContent]);
  const currentFileSize = useMemo(() => Number.isFinite(file?.size) ? file.size : new Blob([editContent]).size, [editContent, file?.size]);
  const isLargeMarkdownPreview = currentFileSize > LARGE_MARKDOWN_PREVIEW_BYTES;
  const [contextMenu, setContextMenu] = useState(null);
  const [tagPopover, setTagPopover] = useState(null);
  const autoSaveTimerRef = useRef(null);
  const lastSavedContentRef = useRef("");
  const editorViewportRef = useRef(null);
  const previewViewportRef = useRef(null);
  const editorContentRef = useRef(null);
  const previewContentRef = useRef(null);
  const fullscreenPreviewViewportRef = useRef(null);
  const previewPanRef = useRef({ active: false, pointerId: -1, startX: 0, startY: 0, scrollLeft: 0, scrollTop: 0 });
  const previewAppendRef = useRef(null);
  const previewPointerRef = useRef({ x: 0, y: 0, dragging: false });
  const previewInlineDraftRef = useRef(null);
  const previewInlineDeleteLockRef = useRef(null);
  const previewRawDraftRef = useRef(null);
  const pendingPreviewScrollRestoreRef = useRef(null);
  const pendingContextViewportRestoreRef = useRef(null);
  const previewRawTextareaRef = useRef(null);
  const dirtyFilePathRef = useRef(null);
  const previewEmptyCommitRef = useRef({ text: "", at: 0 });
  const previewAppendCommitRef = useRef({ text: "", at: 0 });
  const latestEditContentRef = useRef("");
  const fullscreenToolsDragRef = useRef({ active: false, pointerId: -1, offsetX: 0, offsetY: 0 });
  const lastFullscreenSelectionRef = useRef("");
  const sharedScrollRef = useRef(null);
  const pendingBothScrollLineRef = useRef(null);
  const textAreaRef = useRef(null);
  const findInputRef = useRef(null);
  const aiContinueInputRef = useRef(null);
  const aiAbortRef = useRef(null);
  const contextMenuRef = useRef(null);
  const tagPopoverRef = useRef(null);
  const moreMenuRef = useRef(null);
  const dismissedSlashRef = useRef(null);
  const wordStatsRef = useRef(null);
  const imageInputRef = useRef(null);
  const fileInputRef = useRef(null);
  const colorInputRef = useRef(null);
  const pendingColorActionRef = useRef(null);
  const pendingImageRangeRef = useRef(null);
  const pendingFileRangeRef = useRef(null);
  const lastSelectionRangeRef = useRef(null);
  const toolbarInsertRangeRef = useRef(null);
  const pendingPreviewCaretRef = useRef(null);
  const skipNextFindAutoScrollRef = useRef(false);
  const pendingPreviewSelectionRef = useRef(null);
  const editHistoryRef = useRef([""]);
  const editHistoryIndexRef = useRef(0);
  const findMatches = useMemo(() => buildFindMatches(editContent, findQuery, findCaseSensitive, findWildcard), [editContent, findCaseSensitive, findQuery, findWildcard]);
  const slashCategoryItems = useMemo(() => {
    const existing = Array.from(new Set(slashCommands.map((command) => command.category)));
    const ordered = slashCategoryOrder.filter((category) => category === SLASH_FAVORITE_CATEGORY || category === SLASH_ALL_CATEGORY || existing.includes(category));
    return ordered.map((name) => ({ name, count: name === SLASH_FAVORITE_CATEGORY ? slashCommands.filter((command) => slashFavoriteCommandKeys.has(command.key)).length : name === SLASH_ALL_CATEGORY ? slashCommands.length : slashCommands.filter((command) => command.category === name).length }));
  }, []);
  const openMarkdownLink = useCallback((link) => {
    const url = normalizeExternalMarkdownLink(link);
    if (!url || url.startsWith("#")) return;
    const electronApi = window.electronAPI;
    if (isExternalMarkdownLink(url) && electronApi?.openExternal) {
      void electronApi.openExternal(url);
      return;
    }
    if (isExternalMarkdownLink(url)) window.open(url, "_blank", "noopener,noreferrer");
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
      latestEditContentRef.current = "";
      dirtyFilePathRef.current = null;
      setEditContent("");
      resetEditHistory("");
      setVersions([]);
      setContextMenu(null);
      setPreviewFullscreen(false);
      setPreviewPanEnabled(false);
      setPreviewPanning(false);
      setPreviewInlineEditLine(null);
      setPreviewRawEditor(null);
      setPreviewRawText("");
      previewInlineDraftRef.current = null;
      previewInlineDeleteLockRef.current = null;
      previewRawDraftRef.current = null;
      setFormatPainter(null);
      return;
    }
    latestEditContentRef.current = file.content;
    dirtyFilePathRef.current = null;
    setEditContent(file.content);
    resetEditHistory(file.content);
    setVersions(db.getFileVersions(file.path));
    lastSavedContentRef.current = file.content;
    setSaveStatus("saved");
    setViewMode("preview");
    setPreviewFullscreen(false);
    setPreviewPanEnabled(false);
    setPreviewPanning(false);
    setPreviewInlineEditLine(null);
    setPreviewRawEditor(null);
    setPreviewRawText("");
    previewInlineDraftRef.current = null;
    previewInlineDeleteLockRef.current = null;
    previewRawDraftRef.current = null;
    setFormatPainter(null);
    setLaserPointerEnabled(false);
    setLaserPoint(null);
    setFullscreenAnnotateEnabled(false);
    setContextMenu(null);
    setCommentDialog(null);
    lastSelectionRangeRef.current = null;
  }, [file?.path, reloadToken, resetEditHistory]);
  useEffect(() => {
    const handleExternalFileUpdate = (event) => {
      if (!file || event.detail?.filePath !== file.path) return;
      const content = String(event.detail?.content || "");
      latestEditContentRef.current = content;
      dirtyFilePathRef.current = null;
      lastSavedContentRef.current = content;
      setEditContent(content);
      resetEditHistory(content);
      setSaveStatus("saved");
    };
    window.addEventListener("kingwiki-file-content-updated", handleExternalFileUpdate);
    return () => window.removeEventListener("kingwiki-file-content-updated", handleExternalFileUpdate);
  }, [file?.path, resetEditHistory]);
  useEffect(() => {
    if (viewMode !== "preview" || previewFullscreen) {
      setPreviewInlineEditLine(null);
      setPreviewRawEditor(null);
      setPreviewRawText("");
      previewInlineDraftRef.current = null;
      previewInlineDeleteLockRef.current = null;
      previewRawDraftRef.current = null;
    }
  }, [previewFullscreen, viewMode]);
  const doSave = useCallback(async (content, versionLabel = "自动保存") => {
    if (!file) return;
    setSaveStatus("saving");
    await onSave(file.path, content);
    lastSavedContentRef.current = content;
    if (dirtyFilePathRef.current === file.path && latestEditContentRef.current === content) dirtyFilePathRef.current = null;
    db.addFileVersion(file.path, content, versionLabel);
    refreshVersions();
    setSaveStatus("saved");
  }, [file, onSave, refreshVersions]);
  const handleContentChange = useCallback((content) => {
    latestEditContentRef.current = content;
    dirtyFilePathRef.current = content === lastSavedContentRef.current ? null : file?.path || null;
    setEditContent(content);
    pushEditHistory(content);
    setSaveStatus(content === lastSavedContentRef.current ? "saved" : "unsaved");
  }, [file?.path, pushEditHistory]);
  useEffect(() => {
    const handleRemoveWikiLink = (event) => {
      if (!file) return;
      const detail = event.detail || {};
      if (detail.filePath && detail.filePath !== file.path) return;
      const label = String(detail.label || '').trim();
      if (!label) return;
      const pattern = new RegExp(`\\[\\[\\s*${escapeRegExp(label)}\\s*\\]\\]`);
      const lines = editContent.split(/\r?\n/);
      const requestedLine = Number(detail.lineNumber);
      let changed = false;
      if (Number.isFinite(requestedLine) && requestedLine >= 1 && requestedLine <= lines.length && pattern.test(lines[requestedLine - 1])) {
        lines[requestedLine - 1] = lines[requestedLine - 1].replace(pattern, label);
        changed = true;
      } else {
        const index = lines.findIndex(line => pattern.test(line));
        if (index >= 0) {
          lines[index] = lines[index].replace(pattern, label);
          changed = true;
        }
      }
      if (!changed) {
        flashEditorMessage('没有找到可取消的双链。');
        return;
      }
      const next = lines.join('\n');
      handleContentChange(next);
      void doSave(next, '取消双链');
      flashEditorMessage(`已取消双链 [[${label}]]。`);
    };
    window.addEventListener('kingwiki-remove-wiki-link', handleRemoveWikiLink);
    return () => window.removeEventListener('kingwiki-remove-wiki-link', handleRemoveWikiLink);
  }, [doSave, editContent, file, handleContentChange]);
  const toggleTaskAtPreviewLine = useCallback((lineNumber, checked) => {
    if (!file) return;
    const lines = editContent.split(/\r?\n/);
    const index = Math.max(0, Math.min(lines.length - 1, Number(lineNumber) - 1));
    const line = lines[index];
    if (typeof line !== "string") return;
    const nextLine = line.replace(/^(\s*[-*+]\s+\[)[ xX](\]\s+.*)$/, "$1" + (checked ? "x" : " ") + "$2");
    if (nextLine === line) return;
    lines[index] = nextLine;
    const next = lines.join("\n");
    handleContentChange(next);
    void doSave(next, "任务状态更新");
    flashEditorMessage(checked ? "任务已标记完成。" : "任务已取消完成。");
  }, [doSave, editContent, file, handleContentChange]);
  const currentTagHits = useMemo(() => {
    const hits = new Map();
    editContent.split(/\r?\n/).forEach((line, index) => {
      for (const match of line.matchAll(/(^|\s)#([\p{L}\p{N}_-]{1,40})(?=\s|$|[，。！？、,.!?;；:：)）\]】])/gu)) {
        const tag = String(match[2] || "");
        if (!tag) continue;
        if (!hits.has(tag)) hits.set(tag, []);
        hits.get(tag).push({ lineNumber: index + 1, text: line.trim() || `第 ${index + 1} 行` });
      }
    });
    return hits;
  }, [editContent]);
  const openTagPopover = useCallback((tag, target) => {
    const bounds = target?.getBoundingClientRect?.();
    const left = bounds ? Math.min(window.innerWidth - 360, Math.max(12, bounds.left)) : 24;
    const top = bounds ? Math.min(window.innerHeight - 280, Math.max(12, bounds.bottom + 8)) : 24;
    setTagPopover({ tag, left, top });
  }, []);
  const mdComponents = useMemo(() => createMdComponents(file?.folderPath || "", (src, alt) => setImageZoom({ src, alt }), previewInlineEditLine, previewRawEditor, openMarkdownLink, toggleTaskAtPreviewLine, openTagPopover, onOpenWikiLink), [file?.folderPath, onOpenWikiLink, openMarkdownLink, openTagPopover, previewInlineEditLine, previewRawEditor, toggleTaskAtPreviewLine]);
  useEffect(() => {
    if (!file || saveStatus !== "unsaved" || dirtyFilePathRef.current !== file.path) return;
    if (autoSaveTimerRef.current) window.clearTimeout(autoSaveTimerRef.current);
    autoSaveTimerRef.current = window.setTimeout(() => {
      autoSaveTimerRef.current = null;
      if (dirtyFilePathRef.current === file.path) void doSave(editContent);
    }, 900);
    return () => {
      if (autoSaveTimerRef.current) window.clearTimeout(autoSaveTimerRef.current);
    };
  }, [doSave, editContent, file, saveStatus]);
  useEffect(() => {
    const handler = (event) => {
      if (event.defaultPrevented) return;
      const modifier = event.ctrlKey || event.metaKey;
      if (event.key === "Escape") {
        if (imageZoom) {
          event.preventDefault();
          setImageZoom(null);
          return;
        }
        if (aiReview) {
          event.preventDefault();
          setAiReview(null);
          return;
        }
        if (aiContinueDialog && !aiBusy) {
          event.preventDefault();
          setAiContinueDialog(null);
          setAiContinueInstruction("");
          return;
        }
        if (aiPromptDialog && !aiBusy) {
          event.preventDefault();
          setAiPromptDialog(null);
          setAiPromptInstruction("");
          return;
        }
        if (commentDialog) {
          event.preventDefault();
          setCommentDialog(null);
          setFullscreenAnnotateEnabled(false);
          return;
        }
        if (linkDialog) {
          event.preventDefault();
          setLinkDialog(null);
          return;
        }
        if (contextMenu) {
          event.preventDefault();
          setContextMenu(null);
          return;
        }
        if (slashOpen || tablePickerOpen) {
          event.preventDefault();
          setSlashOpen(false);
          setTablePickerOpen(false);
          return;
        }
        if (historyOpen) {
          event.preventDefault();
          setHistoryOpen(false);
          return;
        }
        if (moreMenuOpen) {
          event.preventDefault();
          setMoreMenuOpen(false);
          return;
        }
        if (wordStatsOpen) {
          event.preventDefault();
          setWordStatsOpen(false);
          return;
        }
        if (findOpen) {
          event.preventDefault();
          setFindOpen(false);
          return;
        }
        if (previewRawEditor) {
          event.preventDefault();
          previewRawDraftRef.current = null;
          setPreviewRawEditor(null);
          setPreviewRawText("");
          return;
        }
        if (formatPainter) {
          event.preventDefault();
          setFormatPainter(null);
          return;
        }
        if (previewFullscreen) {
          event.preventDefault();
          setPreviewFullscreen(false);
          setPreviewPanEnabled(false);
          setPreviewPanning(false);
          setLaserPointerEnabled(false);
          setLaserPoint(null);
          setFullscreenAnnotateEnabled(false);
          return;
        }
      }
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
  }, [aiBusy, aiContinueDialog, aiPromptDialog, aiReview, applyEditHistory, commentDialog, contextMenu, doSave, editContent, findOpen, formatPainter, historyOpen, imageZoom, linkDialog, moreMenuOpen, previewFullscreen, previewRawEditor, slashOpen, tablePickerOpen, wordStatsOpen]);
  const normalizeRange = (range) => ({ start: Math.min(range.start, range.end), end: Math.max(range.start, range.end) });
  const normalizeRangeWithMeta = (range) => ({ ...range, ...normalizeRange(range) });
  const rememberSelectionRange = (range) => {
    const textarea = textAreaRef.current;
    const next = normalizeRangeWithMeta(range || { start: textarea?.selectionStart ?? editContent.length, end: textarea?.selectionEnd ?? editContent.length });
    lastSelectionRangeRef.current = next;
    toolbarInsertRangeRef.current = null;
    return next;
  };
  const currentSelectionRange = () => {
    if (viewMode === "preview" && !previewFullscreen) {
      const previewRange = locatePreviewSelectionInSource?.() || locatePreviewCaretInSource?.();
      if (previewRange) {
        const next = normalizeRangeWithMeta(previewRange);
        lastSelectionRangeRef.current = next;
        return next;
      }
    }
    const textarea = textAreaRef.current;
    if (textarea) return rememberSelectionRange({ start: textarea.selectionStart, end: textarea.selectionEnd });
    const fallback = lastSelectionRangeRef.current ? normalizeRangeWithMeta(lastSelectionRangeRef.current) : null;
    if (fallback && (fallback.start !== 0 || fallback.end !== 0 || editContent.length === 0)) return fallback;
    return normalizeRangeWithMeta({ start: editContent.length, end: editContent.length });
  };
  const flashEditorMessage = (message) => {
    setEditorMessage(message);
    window.setTimeout(() => setEditorMessage((current) => current === message ? "" : current), 2600);
  };
  const capturePreviewScrollSnapshot = () => ({
    previewTop: previewViewportRef.current?.scrollTop ?? 0,
    fullscreenTop: fullscreenPreviewViewportRef.current?.scrollTop ?? 0,
    sharedTop: sharedScrollRef.current?.scrollTop ?? null,
    windowTop: window.scrollY ?? 0,
    until: Date.now() + 700
  });
  const restorePreviewScrollSnapshot = (snapshot) => {
    if (!snapshot) return;
    if (previewViewportRef.current) previewViewportRef.current.scrollTop = snapshot.previewTop;
    if (fullscreenPreviewViewportRef.current) fullscreenPreviewViewportRef.current.scrollTop = snapshot.fullscreenTop;
    if (sharedScrollRef.current && snapshot.sharedTop !== null) {
      sharedScrollRef.current.scrollTop = snapshot.sharedTop;
      setSharedScrollTop(snapshot.sharedTop);
    }
    if (window.scrollY !== snapshot.windowTop) window.scrollTo(window.scrollX, snapshot.windowTop);
  };
  const queuePreviewScrollRestore = (snapshot) => {
    pendingPreviewScrollRestoreRef.current = snapshot;
    restorePreviewScrollSnapshot(snapshot);
    requestAnimationFrame(() => {
      restorePreviewScrollSnapshot(snapshot);
      requestAnimationFrame(() => restorePreviewScrollSnapshot(snapshot));
    });
    [30, 120, 300, 650].forEach((delay) => window.setTimeout(() => restorePreviewScrollSnapshot(snapshot), delay));
  };
  const openFindPanel = useCallback((withReplace = false) => {
    setFindOpen(true);
    if (withReplace) setReplaceExpanded(true);
    requestAnimationFrame(() => findInputRef.current?.focus());
  }, []);
  const closeFindPanel = () => {
    setFindOpen(false);
    setFindQuery("");
  };
  const toggleFindPanel = () => {
    if (findOpen) {
      closeFindPanel();
      return;
    }
    openFindPanel(false);
  };
  const moveFindMatch = (direction) => {
    if (!findMatches.length) return;
    setFindActiveIndex((index) => (index + direction + findMatches.length) % findMatches.length);
  };
  const scrollToSourceLine = (lineNumber) => {
    const textarea = textAreaRef.current;
    const lineIndex = Math.max(0, Number(lineNumber || 1) - 1);
    const scrollEditor = () => {
      if (!textarea) return;
      const targetTop = getEditorScrollTopForLine(textarea, editContent, lineIndex);
      if (viewMode === "both" && sharedScrollRef.current) {
        const editorScrollable = Math.max(0, (editorContentRef.current?.scrollHeight ?? 0) - (editorViewportRef.current?.clientHeight ?? 0));
        const sharedScrollable = Math.max(0, sharedScrollRef.current.scrollHeight - sharedScrollRef.current.clientHeight);
        const nextTop = editorScrollable > 0 ? Math.min(sharedScrollable, targetTop / editorScrollable * sharedScrollable) : targetTop;
        sharedScrollRef.current.scrollTop = nextTop;
        setSharedScrollTop(nextTop);
      } else if (editorViewportRef.current) {
        editorViewportRef.current.scrollTop = targetTop;
      }
      textarea.scrollTop = targetTop;
    };
    const scrollPreview = () => {
      const roots = [previewContentRef.current, fullscreenPreviewViewportRef.current].filter(Boolean);
      for (const root of roots) {
        const candidates = Array.from(root.querySelectorAll('[data-preview-line]')).filter((item) => item instanceof HTMLElement);
        const target = candidates.find((item) => Number(item.getAttribute('data-preview-line')) >= lineIndex + 1) || candidates[candidates.length - 1];
        if (!target) continue;
        const viewport = root === fullscreenPreviewViewportRef.current ? fullscreenPreviewViewportRef.current : previewViewportRef.current;
        if (viewport) viewport.scrollTop = Math.max(0, target.offsetTop - 80);
        target.classList.add('preview-line-flash');
        window.setTimeout(() => target.classList.remove('preview-line-flash'), 1400);
        return;
      }
      scrollEditor();
    };
    scrollEditor();
    if (viewMode === "preview" || viewMode === "both" || previewFullscreen) {
      requestAnimationFrame(scrollPreview);
      window.setTimeout(scrollPreview, 80);
      window.setTimeout(scrollPreview, 240);
    }
  };
  const scrollEditorToMatch = (match) => {
    const textarea = textAreaRef.current;
    if (!textarea || !match) return;
    const line = editContent.slice(0, match.start).split("\n").length - 1;
    const style = window.getComputedStyle(textarea);
    const lineHeight = Number.parseFloat(style.lineHeight) || Number.parseFloat(style.fontSize) * 1.6 || 22;
    const targetTop = Math.max(0, line * lineHeight - 80);
    if (viewMode === "both" && sharedScrollRef.current) {
      const editorScrollable = Math.max(0, (editorContentRef.current?.scrollHeight ?? 0) - (editorViewportRef.current?.clientHeight ?? 0));
      const sharedScrollable = Math.max(0, sharedScrollRef.current.scrollHeight - sharedScrollRef.current.clientHeight);
      const nextTop = editorScrollable > 0 ? Math.min(sharedScrollable, targetTop / editorScrollable * sharedScrollable) : targetTop;
      sharedScrollRef.current.scrollTop = nextTop;
      setSharedScrollTop(nextTop);
      return;
    }
    const viewport = previewEditing ? previewViewportRef.current : editorViewportRef.current;
    if (viewport) viewport.scrollTop = targetTop;
    textarea.scrollTop = targetTop;
  };
  useEffect(() => {
    const handleFindShortcut = (event) => {
      const modifier = event.ctrlKey || event.metaKey;
      if (!modifier || event.shiftKey) return;
      const key = event.key.toLowerCase();
      if (key !== "f" && key !== "h") return;
      event.preventDefault();
      openFindPanel(key === "h");
    };
    window.addEventListener("keydown", handleFindShortcut);
    return () => window.removeEventListener("keydown", handleFindShortcut);
  }, [openFindPanel]);
  useEffect(() => {
    if (!searchTarget) return;
    if (!searchTarget.query) {
      setFindOpen(false);
      setFindQuery("");
      setFindActiveIndex(0);
      return;
    }
    setFindOpen(true);
    setReplaceExpanded(false);
    setFindQuery(searchTarget.query);
    setFindActiveIndex(Math.max(0, searchTarget.matchIndex || 0));
    if (searchTarget.lineNumber) {
      requestAnimationFrame(() => scrollToSourceLine(searchTarget.lineNumber));
      window.setTimeout(() => scrollToSourceLine(searchTarget.lineNumber), 160);
    }
    requestAnimationFrame(() => findInputRef.current?.focus());
  }, [searchTarget?.token]);
  useEffect(() => {
    setFindActiveIndex(0);
  }, [findCaseSensitive, findQuery, findWildcard]);
  useEffect(() => {
    if (!findMatches.length) return;
    if (findActiveIndex >= findMatches.length) setFindActiveIndex(0);
  }, [findActiveIndex, findMatches.length]);
  useEffect(() => {
    if (!findOpen || !findMatches.length) return;
    if (skipNextFindAutoScrollRef.current) {
      skipNextFindAutoScrollRef.current = false;
      return;
    }
    const match = findMatches[findActiveIndex] || findMatches[0];
    if (!match) return;
    requestAnimationFrame(() => {
      scrollEditorToMatch(match);
      const textarea = textAreaRef.current;
      if (!textarea || (viewMode === "preview" && !previewEditing)) return;
      textarea.focus();
      textarea.setSelectionRange(match.start, match.end);
    });
  }, [findActiveIndex, findMatches, findOpen, previewEditing, viewMode]);
  useEffect(() => {
    const highlightApi = CSS.highlights;
    highlightApi?.delete("king-wiki-search-match");
    highlightApi?.delete("king-wiki-search-current");
    const pattern = buildFindPattern(findQuery, findWildcard, findCaseSensitive);
    if (!findOpen || !findQuery || !pattern || !highlightApi || typeof Highlight === "undefined") return;

    const roots = [previewContentRef.current, fullscreenPreviewViewportRef.current].filter(Boolean);
    const matchRanges = [];
    const currentRanges = [];

    roots.forEach((root) => {
      let occurrence = 0;
      textNodesIn(root).forEach((node) => {
        const value = node.nodeValue || "";
        pattern.lastIndex = 0;
        let match;
        while ((match = pattern.exec(value)) !== null) {
          const range = document.createRange();
          range.setStart(node, match.index);
          range.setEnd(node, match.index + match[0].length);
          if (occurrence === findActiveIndex) currentRanges.push(range);
          else matchRanges.push(range);
          occurrence += 1;
          if (match[0].length === 0) pattern.lastIndex += 1;
        }
      });
    });

    if (matchRanges.length) highlightApi.set("king-wiki-search-match", new Highlight(...matchRanges));
    if (currentRanges.length) {
      highlightApi.set("king-wiki-search-current", new Highlight(...currentRanges));
      requestAnimationFrame(() => {
        const rect = currentRanges[0].getBoundingClientRect();
        if (rect.width || rect.height) {
          const centerX = rect.left + rect.width / 2;
          const centerY = rect.top + rect.height / 2;
          const container = currentRanges[0].startContainer.parentElement;
          container?.scrollIntoView({ block: "center", inline: "nearest" });
        }
      });
    }

    return () => {
      highlightApi.delete("king-wiki-search-match");
      highlightApi.delete("king-wiki-search-current");
    };
  }, [editContent, findActiveIndex, findCaseSensitive, findOpen, findQuery, findWildcard, viewMode, previewEditing, previewFullscreen]);
  const focusEditor = () => {
    if (viewMode === "preview") {
      setPreviewInlineEditLine(null);
      requestAnimationFrame(() => previewViewportRef.current?.focus?.());
      return;
    }
    requestAnimationFrame(() => textAreaRef.current?.focus());
  };
  const replaceRange = (start, end, text, cursorOffset = text.length, options = {}) => {
    const next = `${editContent.slice(0, start)}${text}${editContent.slice(end)}`;
    handleContentChange(next);
    if (options.focus === false) {
      if (!options.keepSelection) window.getSelection()?.removeAllRanges();
      return next;
    }
    focusEditor();
    requestAnimationFrame(() => {
      const pos = start + cursorOffset;
      textAreaRef.current?.setSelectionRange(pos, pos);
    });
    return next;
  };
  useEffect(() => {
    const handleTemplateInsert = (event) => {
      if (!file) {
        flashEditorMessage("请先打开一个文件再插入模板。");
        return;
      }
      const content = String(event.detail?.content || "");
      if (!content.trim()) return;
      const textarea = textAreaRef.current;
      const start = textarea?.selectionStart ?? editContent.length;
      const end = textarea?.selectionEnd ?? start;
      const prefix = start > 0 && !editContent.slice(0, start).endsWith("\n") ? "\n\n" : "";
      const suffix = end < editContent.length && !content.endsWith("\n") ? "\n" : "";
      const insertLine = editContent.slice(0, start + prefix.length).split("\n").length;
      replaceRange(start, end, `${prefix}${content}${suffix}`, prefix.length);
      requestAnimationFrame(() => scrollToSourceLine(insertLine));
      window.setTimeout(() => scrollToSourceLine(insertLine), 120);
      window.setTimeout(() => scrollToSourceLine(insertLine), 320);
      flashEditorMessage("\u6a21\u677f\u5df2\u63d2\u5165\u5f53\u524d\u6587\u6863\uff0c\u5e76\u5df2\u5b9a\u4f4d\u5230\u63d2\u5165\u4f4d\u7f6e\u3002");
    };
    window.addEventListener("kingwiki-insert-template", handleTemplateInsert);
    return () => window.removeEventListener("kingwiki-insert-template", handleTemplateInsert);
  }, [editContent, file, replaceRange]);
  const replaceCurrentFindMatch = () => {
    const match = findMatches[findActiveIndex];
    if (!match) return;
    const nextReplacement = applyFindReplacement(match, replaceText, findWildcard);
    replaceRange(match.start, match.end, nextReplacement, nextReplacement.length);
    flashEditorMessage("已替换当前匹配。");
  };
  const replaceAllFindMatches = () => {
    if (!findMatches.length) return;
    let cursor = 0;
    let next = "";
    findMatches.forEach((match) => {
      next += editContent.slice(cursor, match.start) + applyFindReplacement(match, replaceText, findWildcard);
      cursor = match.end;
    });
    next += editContent.slice(cursor);
    handleContentChange(next);
    setFindActiveIndex(0);
    flashEditorMessage(`已替换 ${findMatches.length} 处。`);
  };
  const selectPreviewText = (text, sourceRange = null) => {
    const root = previewContentRef.current;
    const query = String(text || "");
    if (!root || !query.trim()) return false;
    const content = latestEditContentRef.current || editContent;
    const normalizedRange = sourceRange ? normalizeRange(sourceRange) : null;
    const sourceLine = normalizedRange ? content.slice(0, Math.max(0, normalizedRange.start)).split("\n").length : null;
    const lineStart = normalizedRange ? content.lastIndexOf("\n", Math.max(0, normalizedRange.start - 1)) + 1 : 0;
    const beforeSelection = normalizedRange ? content.slice(lineStart, normalizedRange.start) : "";
    const occurrenceIndex = normalizedRange ? Math.max(0, beforeSelection.split(query).length - 1) : 0;
    const selector = sourceLine ? '[data-preview-editable-block="true"][data-preview-line="' + sourceLine + '"]' : "";
    const lineRoots = selector ? Array.from(root.querySelectorAll(selector)).filter((item) => item instanceof HTMLElement) : [];
    const searchRoots = lineRoots.length ? lineRoots : [root];
    for (const searchRoot of searchRoots) {
      const walker = document.createTreeWalker(searchRoot, NodeFilter.SHOW_TEXT, {
        acceptNode: (node) => node.nodeValue?.trim() ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT
      });
      const nodes = [];
      let combined = "";
      let currentNode = walker.nextNode();
      while (currentNode) {
        const start = combined.length;
        const value = currentNode.nodeValue || "";
        combined += value;
        nodes.push({ node: currentNode, start, end: combined.length });
        currentNode = walker.nextNode();
      }
      let startIndex = -1;
      let fromIndex = 0;
      for (let index = 0; index <= occurrenceIndex; index += 1) {
        startIndex = combined.indexOf(query, fromIndex);
        if (startIndex < 0) break;
        fromIndex = startIndex + query.length;
      }
      if (startIndex < 0) continue;
      const endIndex = startIndex + query.length;
      const startNode = nodes.find((item) => item.start <= startIndex && startIndex <= item.end);
      const endNode = nodes.find((item) => item.start <= endIndex && endIndex <= item.end);
      if (!startNode || !endNode) continue;
      const range = document.createRange();
      range.setStart(startNode.node, Math.max(0, startIndex - startNode.start));
      range.setEnd(endNode.node, Math.max(0, endIndex - endNode.start));
      const selection = window.getSelection();
      if (!selection) return false;
      selection.removeAllRanges();
      selection.addRange(range);
      return true;
    }
    return false;
  };
  const restorePreviewSelection = (text, sourceRange = null, attempt = 0) => {
    if (viewMode !== "preview" || previewFullscreen || !text) return;
    requestAnimationFrame(() => {
      if (selectPreviewText(text, sourceRange)) return;
      if (attempt < 6) restorePreviewSelection(text, sourceRange, attempt + 1);
    });
  };
  const queuePreviewCaretAfterInsert = (insertedText, sourceRange) => {
    if (viewMode !== "preview" || previewFullscreen || !insertedText || !sourceRange) return;
    const content = latestEditContentRef.current || editContent;
    const line = content.slice(0, Math.max(0, sourceRange.start)).split("\n").length;
    if (!Number.isFinite(line)) return;
    pendingPreviewCaretRef.current = { insertedText, sourceRange: normalizeRangeWithMeta(sourceRange), line };
    setPreviewInlineEditLine(line);
  };
  useLayoutEffect(() => {
    const pending = pendingPreviewCaretRef.current;
    if (!pending || viewMode !== "preview" || previewFullscreen) return;
    let cancelled = false;
    const delays = [0, 16, 40, 80, 140, 220, 340, 500];
    const timers = delays.map((delay) => window.setTimeout(() => {
      if (cancelled || pendingPreviewCaretRef.current !== pending) return;
      const block = previewContentRef.current?.querySelector(`[data-preview-line="${pending.line}"]`);
      if (!(block instanceof HTMLElement) || !block.isContentEditable) return;
      block.focus({ preventScroll: true });
      if (!selectPreviewText(pending.insertedText, pending.sourceRange)) return;
      const selection = window.getSelection();
      if (selection?.rangeCount) selection.collapseToEnd();
      pendingPreviewCaretRef.current = null;
    }, delay));
    return () => {
      cancelled = true;
      timers.forEach((timer) => window.clearTimeout(timer));
    };
  }, [editContent, previewInlineEditLine, previewFullscreen, viewMode]);
  const closePreviewEditingState = () => {
    setPreviewEditing(false);
    setPreviewInlineEditLine(null);
    setPreviewRawEditor(null);
    setPreviewRawText("");
    previewInlineDraftRef.current = null;
    previewInlineDeleteLockRef.current = null;
    previewRawDraftRef.current = null;
  };
  const preservePreviewSelectionAfterToolbar = (range, selected) => {
    if (viewMode !== "preview" || previewFullscreen || !selected || range.start === range.end) return;
    lastSelectionRangeRef.current = normalizeRange(range);
    pendingPreviewSelectionRef.current = selected;
    restorePreviewSelection(selected, range);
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
  const getPlainTextOffsetInElement = (element, range) => {
    try {
      if (!element || !range) return String(element?.textContent || "").length;
      const beforeRange = document.createRange();
      beforeRange.selectNodeContents(element);
      beforeRange.setEnd(range.startContainer, range.startOffset);
      return String(beforeRange.toString() || "").length;
    } catch {
      return String(element?.textContent || "").length;
    }
  };
  const insertTextIntoActivePreview = (text) => {
    if (viewMode !== "preview" || previewFullscreen) return false;
    const selection = window.getSelection();
    const domRange = selection?.rangeCount ? selection.getRangeAt(0) : null;
    const root = previewContentRef.current;
    const withinPreview = Boolean(root && domRange?.startContainer && root.contains(domRange.startContainer));
    const activePreviewElement = document.activeElement instanceof HTMLElement && root?.contains(document.activeElement) ? document.activeElement : null;
    const editableTarget = withinPreview ? domRange.startContainer.nodeType === Node.ELEMENT_NODE ? domRange.startContainer : domRange.startContainer.parentElement : activePreviewElement;
    const appendTarget = editableTarget?.closest?.(".preview-append-area, .preview-empty-editable");
    if (appendTarget instanceof HTMLElement && appendTarget.isContentEditable) {
      const draftText = String(appendTarget.textContent || "");
      const offset = Math.max(0, Math.min(domRange && appendTarget.contains(domRange.startContainer) ? getPlainTextOffsetInElement(appendTarget, domRange) : draftText.length, draftText.length));
      const nextDraft = `${draftText.slice(0, offset)}${text}${draftText.slice(offset)}`;
      const isEmptyEditor = appendTarget.classList.contains("preview-empty-editable") && !editContent.trim();
      const prefix = isEmptyEditor || !editContent ? "" : editContent.endsWith("\n\n") ? "" : editContent.endsWith("\n") ? "\n" : "\n\n";
      const insertAt = isEmptyEditor ? 0 : editContent.length;
      const inserted = `${prefix}${nextDraft}`;
      replaceRange(insertAt, insertAt, inserted, inserted.length, { focus: false, keepSelection: true });
      toolbarInsertRangeRef.current = { start: insertAt + inserted.length, end: insertAt + inserted.length };
      lastSelectionRangeRef.current = toolbarInsertRangeRef.current;
      queuePreviewCaretAfterInsert(text, { start: insertAt + prefix.length + offset, end: insertAt + prefix.length + offset + text.length });
      appendTarget.innerText = "";
      previewAppendCommitRef.current = { text: `${file?.path || ""}\n${nextDraft}`, at: Date.now() };
      return true;
    }
    const sourceRange = withinPreview ? locatePreviewSelectionInSource?.() || locatePreviewCaretInSource?.() : null;
    const range = sourceRange ? normalizeRangeWithMeta(sourceRange) : toolbarInsertRangeRef.current ? normalizeRangeWithMeta(toolbarInsertRangeRef.current) : null;
    if (!range) return false;
    replaceRange(range.start, range.end, text, text.length, { focus: false, keepSelection: true });
    const cursor = range.start + text.length;
    toolbarInsertRangeRef.current = { start: cursor, end: cursor };
    lastSelectionRangeRef.current = toolbarInsertRangeRef.current;
    queuePreviewCaretAfterInsert(text, { start: range.start, end: range.start + text.length });
    return true;
  };
  const insertToolbarText = (text) => {
    if (insertTextIntoActivePreview(text)) return;
    const range = viewMode === "preview" && !previewFullscreen && toolbarInsertRangeRef.current ? normalizeRangeWithMeta(toolbarInsertRangeRef.current) : currentSelectionRange();
    replaceRange(range.start, range.end, text, text.length, { focus: viewMode !== "preview", keepSelection: viewMode === "preview" });
    const cursor = range.start + text.length;
    toolbarInsertRangeRef.current = { start: cursor, end: cursor };
    lastSelectionRangeRef.current = toolbarInsertRangeRef.current;
    if (viewMode !== "preview") requestAnimationFrame(() => textAreaRef.current?.setSelectionRange(cursor, cursor));
  };
  const wrapToolbarSelection = (before, after = "", placeholder = "") => {
    const range = currentSelectionRange();
    const selected = editContent.slice(range.start, range.end) || placeholder;
    replaceRange(range.start, range.end, `${before}${selected}${after}`, before.length + selected.length, { focus: viewMode !== "preview", keepSelection: viewMode === "preview" });
    preservePreviewSelectionAfterToolbar(range, selected);
  };
  const prefixToolbarLines = (prefix, placeholder) => {
    const range = currentSelectionRange();
    const selected = editContent.slice(range.start, range.end) || placeholder;
    replaceRange(range.start, range.end, selected.split("\n").map((line) => line ? prefix + line : prefix.trimEnd()).join("\n"), void 0, { focus: viewMode !== "preview", keepSelection: viewMode === "preview" });
    preservePreviewSelectionAfterToolbar(range, selected);
  };
  const applyToolbarStyle = (type, token, placeholder = "\u6587\u672C") => {
    const range = currentSelectionRange();
    const selected = editContent.slice(range.start, range.end) || placeholder;
    replaceRange(range.start, range.end, applyColorMarkdownToSelection(selected, type, token), void 0, { focus: viewMode !== "preview", keepSelection: viewMode === "preview" });
    preservePreviewSelectionAfterToolbar(range, selected);
  };
  const applyToolbarColor = (type, color) => {
    const range = currentSelectionRange();
    const selected = editContent.slice(range.start, range.end) || "\u6587\u672C";
    if (color.custom) {
      pendingColorActionRef.current = { type, range, selected, source: viewMode === "preview" ? "preview" : void 0 };
      if (!colorInputRef.current) {
        flashEditorMessage("\u989C\u8272\u9009\u62E9\u5668\u8FD8\u6CA1\u51C6\u5907\u597D\uFF0C\u8BF7\u7A0D\u540E\u518D\u8BD5\u3002");
        return;
      }
      colorInputRef.current.value = color.value;
      colorInputRef.current.click();
      return;
    }
    replaceRange(range.start, range.end, applyColorMarkdownToSelection(selected, type, color.token), void 0, { focus: viewMode !== "preview", keepSelection: viewMode === "preview" });
    preservePreviewSelectionAfterToolbar(range, selected);
  };
  const isSameRange = (left, right) => Boolean(left && right && left.start === right.start && left.end === right.end);
  const activateFormatPainter = (locked = false) => {
    const range = currentSelectionRange();
    if (range.start === range.end) {
      flashEditorMessage("请先选中一段已经设置格式的文字。");
      return;
    }
    const formats = inferMarkdownFormats(collectMarkdownFormatSample(editContent, range));
    if (!formats.length) {
      flashEditorMessage("没有识别到可复制的文字格式。");
      return;
    }
    setFormatPainter({ formats, locked, sourceRange: range });
    flashEditorMessage(locked ? "格式刷已锁定，选择文字即可连续应用。" : "格式刷已开启，选择一段文字即可应用。");
  };
  const cancelFormatPainter = () => {
    if (!formatPainter) return;
    setFormatPainter(null);
    flashEditorMessage("格式刷已取消。");
  };
  const handleFormatPainterClick = (event) => {
    if (event?.detail > 1) return;
    if (formatPainter) {
      cancelFormatPainter();
      return;
    }
    activateFormatPainter(false);
  };
  const handleFormatPainterDoubleClick = (event) => {
    event.preventDefault();
    activateFormatPainter(true);
  };
  const applyFormatPainterToRange = (range, source = viewMode) => {
    if (!formatPainter?.formats?.length || !range || range.start === range.end) return false;
    if (isSameRange(range, formatPainter.sourceRange)) return false;
    const selected = editContent.slice(range.start, range.end) || "文本";
    replaceRange(range.start, range.end, applyMarkdownFormatsToSelection(selected, formatPainter.formats), void 0, { focus: source !== "preview", keepSelection: source === "preview" });
    if (source === "preview") preservePreviewSelectionAfterToolbar(range, selected);
    if (!formatPainter.locked) setFormatPainter(null);
    flashEditorMessage(formatPainter.locked ? "格式已应用，可继续选择文字。" : "格式已应用。");
    return true;
  };
  const clearToolbarFormatting = () => {
    const range = currentSelectionRange();
    if (range.start !== range.end) replaceRange(range.start, range.end, stripMarkdownFormatting(editContent.slice(range.start, range.end)), void 0, { focus: viewMode !== "preview" });
  };
  const makeTable = (rows, cols) => [`| ${Array.from({ length: cols }, (_, index) => `\u6807\u9898${index + 1}`).join(" | ")} |`, `| ${Array.from({ length: cols }, () => "---").join(" | ")} |`, ...Array.from({ length: rows }, () => `| ${Array.from({ length: cols }, () => "\u5185\u5BB9").join(" | ")} |`)].join("\n");
  const fileToDataUrl = (selectedFile) => new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(reader.error || new Error("\u8BFB\u53D6\u6587\u4EF6\u5931\u8D25\u3002"));
    reader.readAsDataURL(selectedFile);
  });
  const saveAndInsertImage = async (imageFile, range, successMessage, insertPrefix = "") => {
    if (!file) return;
    setEditorMessage("\u6B63\u5728\u4FDD\u5B58\u56FE\u7247...");
    try {
      const dataUrl = await fileToDataUrl(imageFile);
      const saved = await saveImageAsset(file.folderPath, dataUrl, imageFile.name || void 0);
      const alt = (imageFile.name || "\u56FE\u7247").replace(/\.[^.]+$/, "") || "\u56FE\u7247";
      const imageMarkdown = `${insertPrefix}![${alt}](${saved.markdownPath})`;
      let next;
      if (range?.previewLine && Number.isFinite(range.previewInlineOffset) && typeof range.previewLineMarkdown === "string") {
        const inlineOffset = Math.max(0, Math.min(range.previewInlineOffset, range.previewLineMarkdown.length));
        const lineMarkdown = `${range.previewLineMarkdown.slice(0, inlineOffset)}${imageMarkdown}${range.previewLineMarkdown.slice(inlineOffset)}`;
        next = replacePreviewLineMarkdown(latestEditContentRef.current || editContent, range.previewLine, lineMarkdown);
        handleContentChange(next);
        lastSelectionRangeRef.current = { start: range.start + imageMarkdown.length, end: range.start + imageMarkdown.length };
        previewInlineDraftRef.current = null;
        setPreviewInlineEditLine(null);
      } else {
        next = replaceRange(range.start, range.end, imageMarkdown);
      }
      await doSave(next, "插入图片");
      flashEditorMessage(successMessage || "图片已插入并保存。");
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
    setSlashOpen(false);
    setTablePickerOpen(false);
    setLinkDialog({
      range: nextRange,
      href: selected.startsWith("http") ? selected : "https://",
      text: selected && !selected.startsWith("http") ? selected : "链接文本"
    });
  };
  const closeLinkDialog = () => {
    setLinkDialog(null);
    requestAnimationFrame(() => textAreaRef.current?.focus());
  };
  const submitLinkDialog = () => {
    if (!linkDialog) return;
    const href = String(linkDialog.href || "").trim();
    if (!href) {
      flashEditorMessage("链接地址不能为空。");
      return;
    }
    const label = String(linkDialog.text || "").trim() || href;
    const range = linkDialog.range || currentSelectionRange();
    setLinkDialog(null);
    replaceRange(range.start, range.end, "[" + escapeMarkdownLinkText(label) + "](" + href + ")");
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
      const next = replaceRange(range.start, range.end, `[${escapeMarkdownLinkText(label)}](${saved.markdownPath})`);
      await doSave(next, "插入附件");
      flashEditorMessage("附件已插入并保存。");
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
  const getSourceLineFromSelectionNode = (node, root) => {
    let element = node?.nodeType === Node.ELEMENT_NODE ? node : node?.parentElement;
    while (element && root?.contains(element)) {
      const line = element.getAttribute?.("data-source-line") || element.getAttribute?.("data-line") || element.getAttribute?.("data-preview-line");
      if (line) return Number(line);
      element = element.parentElement;
    }
    return null;
  };
  const getLineOffset = (line) => {
    if (!line || line <= 1) return 0;
    let currentLine = 1;
    for (let index = 0; index < editContent.length; index += 1) {
      if (editContent[index] === "\n") {
        currentLine += 1;
        if (currentLine >= line) return index + 1;
      }
    }
    return editContent.length;
  };
  const locatePreviewCaretInSource = () => {
    const selection = window.getSelection();
    if (!selection || !selection.isCollapsed || selection.rangeCount === 0) return null;
    const range = selection.getRangeAt(0);
    const root = [previewContentRef.current, fullscreenPreviewViewportRef.current].find((item) => item && range.startContainer && item.contains(range.startContainer));
    if (!root) return null;
    const block = getPreviewEditableBlock(range.startContainer);
    if (!block || !root.contains(block)) return null;
    const line = Number(block.getAttribute("data-preview-line"));
    if (!Number.isFinite(line)) return null;
    let beforeMarkdown = "";
    let blockMarkdown = "";
    try {
      const beforeRange = document.createRange();
      beforeRange.selectNodeContents(block);
      beforeRange.setEnd(range.startContainer, range.startOffset);
      const wrapper = document.createElement("span");
      wrapper.appendChild(beforeRange.cloneContents());
      beforeMarkdown = serializePreviewInlineMarkdown(wrapper).replace(/\n{3,}/g, "\n\n");
      blockMarkdown = serializePreviewInlineMarkdown(block).replace(/\n{3,}/g, "\n\n").trim();
    } catch {
      return null;
    }
    const content = latestEditContentRef.current || editContent;
    const lines = content.split("\n");
    const lineText = lines[line - 1] || "";
    const lineStart = getLineOffset(line);
    const lineEnd = line < lines.length ? Math.max(lineStart, getLineOffset(line + 1) - 1) : content.length;
    const prefixLength = markdownLinePrefix(lineText).length;
    const inlineOffset = Math.max(0, Math.min(beforeMarkdown.length, blockMarkdown.length));
    const offset = Math.max(lineStart + prefixLength, Math.min(lineStart + prefixLength + inlineOffset, lineEnd));
    return { start: offset, end: offset, text: "", previewLine: line, previewInlineOffset: inlineOffset, previewLineMarkdown: blockMarkdown };
  };
  const locatePreviewSelectionInSource = () => {
    const selection = window.getSelection();
    if (!selection || selection.isCollapsed || selection.rangeCount === 0) return null;
    const anchorNode = selection.anchorNode;
    const focusNode = selection.focusNode;
    const root = [previewContentRef.current, fullscreenPreviewViewportRef.current].find((item) => item && anchorNode && focusNode && item.contains(anchorNode) && item.contains(focusNode));
    if (!root) return null;
    const selectedText = selection.toString().replace(/\s+/g, " ").trim();
    if (!selectedText) return null;
    const range = selection.getRangeAt(0);
    const startLine = getSourceLineFromSelectionNode(range.startContainer, root);
    const endLine = getSourceLineFromSelectionNode(range.endContainer, root);
    const minLine = Math.min(startLine || 1, endLine || startLine || 1);
    const maxLine = Math.max(startLine || minLine, endLine || startLine || minLine);
    const hasSourceLine = Boolean(startLine || endLine);
    let preferredStart = null;
    if (hasSourceLine && startLine) {
      const startBlock = getPreviewEditableBlock(range.startContainer);
      if (startBlock && root.contains(startBlock)) {
        try {
          const beforeRange = document.createRange();
          beforeRange.selectNodeContents(startBlock);
          beforeRange.setEnd(range.startContainer, range.startOffset);
          const wrapper = document.createElement("span");
          wrapper.appendChild(beforeRange.cloneContents());
          const beforeMarkdown = serializePreviewInlineMarkdown(wrapper).replace(/\n{3,}/g, "\n\n");
          const lineText = (latestEditContentRef.current || editContent).split("\n")[startLine - 1] || "";
          preferredStart = getLineOffset(startLine) + markdownLinePrefix(lineText).length + beforeMarkdown.length;
        } catch {
          preferredStart = null;
        }
      }
    }
    const searchStart = hasSourceLine ? getLineOffset(minLine) : 0;
    const searchEnd = hasSourceLine ? getLineOffset(maxLine + 1) : editContent.length;
    const searchAreas = [
      { offset: searchStart, text: editContent.slice(searchStart, searchEnd) },
      ...(hasSourceLine ? [] : [{ offset: 0, text: editContent }])
    ];
    const chooseBestMatch = (matches) => {
      if (!matches.length) return null;
      if (preferredStart === null) return matches[0];
      return matches.reduce((best, item) => Math.abs(item.start - preferredStart) < Math.abs(best.start - preferredStart) ? item : best, matches[0]);
    };
    for (const area of searchAreas) {
      const exactMatches = [];
      let exactIndex = area.text.indexOf(selectedText);
      while (exactIndex >= 0) {
        exactMatches.push({ start: area.offset + exactIndex, end: area.offset + exactIndex + selectedText.length, text: selectedText });
        exactIndex = area.text.indexOf(selectedText, exactIndex + Math.max(1, selectedText.length));
      }
      const exactMatch = chooseBestMatch(exactMatches);
      if (exactMatch) return exactMatch;
      const pattern = selectedText.split(/\s+/).filter(Boolean).map(escapeRegExp).join("\\s+");
      if (!pattern) continue;
      const regex = new RegExp(pattern, "g");
      const fuzzyMatches = [];
      let match;
      while ((match = regex.exec(area.text)) !== null) {
        fuzzyMatches.push({ start: area.offset + match.index, end: area.offset + match.index + match[0].length, text: match[0] });
        if (match[0].length === 0) regex.lastIndex += 1;
      }
      const fuzzyMatch = chooseBestMatch(fuzzyMatches);
      if (fuzzyMatch) return fuzzyMatch;
    }
    const selectedCompact = compactMarkdownSearchText(selectedText);
    const contentCompact = compactMarkdownSearchText(editContent);
    if (selectedCompact.text) {
      const compactIndex = contentCompact.text.indexOf(selectedCompact.text);
      if (compactIndex >= 0) {
        const start = contentCompact.indexes[compactIndex];
        const end = contentCompact.indexes[compactIndex + selectedCompact.text.length - 1] + 1;
        return { start, end, text: editContent.slice(start, end) };
      }
    }
    return null;
  };
  const isPreviewSelectionTarget = (target) => {
    if (target?.closest?.('input, textarea, select, [contenteditable="true"]')) return false;
    const selection = window.getSelection();
    if (!selection || selection.isCollapsed || selection.rangeCount === 0) return false;
    const root = previewContentRef.current;
    return Boolean(root && selection.anchorNode && selection.focusNode && root.contains(selection.anchorNode) && root.contains(selection.focusNode));
  };
  const markdownFromRangeFragment = (range) => {
    const wrapper = document.createElement("span");
    wrapper.appendChild(range.cloneContents());
    return serializePreviewInlineMarkdown(wrapper).replace(/\n{3,}/g, "\n\n");
  };
  const previewEditableBlocksInRange = (root, range) => Array.from(root.querySelectorAll('[data-preview-editable-block="true"]')).filter((item) => {
    if (!(item instanceof HTMLElement)) return false;
    try {
      const blockRange = document.createRange();
      blockRange.selectNodeContents(item);
      return range.compareBoundaryPoints(Range.END_TO_START, blockRange) > 0 && range.compareBoundaryPoints(Range.START_TO_END, blockRange) < 0;
    } catch {
      return false;
    }
  });
  const clearPreviewSelectionState = (selection) => {
    selection.removeAllRanges();
    previewInlineDraftRef.current = null;
    setPreviewInlineEditLine(null);
    lastSelectionRangeRef.current = null;
  };
  const replacePreviewSelectionByBlocks = (selection, domRange, root, text) => {
    const blocks = previewEditableBlocksInRange(root, domRange);
    const startBlock = getPreviewEditableBlock(domRange.startContainer) || blocks[0];
    const endBlock = getPreviewEditableBlock(domRange.endContainer) || blocks[blocks.length - 1];
    if (!startBlock || !endBlock) return false;
    const startLine = Number(startBlock.getAttribute("data-preview-line"));
    const endLine = Number(endBlock.getAttribute("data-preview-line"));
    if (!Number.isFinite(startLine) || !Number.isFinite(endLine)) return false;
    try {
      const beforeRange = document.createRange();
      beforeRange.selectNodeContents(startBlock);
      if (startBlock.contains(domRange.startContainer)) beforeRange.setEnd(domRange.startContainer, domRange.startOffset);
      else beforeRange.collapse(true);
      const afterRange = document.createRange();
      afterRange.selectNodeContents(endBlock);
      if (endBlock.contains(domRange.endContainer)) afterRange.setStart(domRange.endContainer, domRange.endOffset);
      else afterRange.collapse(false);
      const replacementMarkdown = markdownFromRangeFragment(beforeRange) + text + markdownFromRangeFragment(afterRange);
      const content = latestEditContentRef.current || editContent;
      const next = startBlock === endBlock ? replacePreviewLineMarkdown(content, startLine, replacementMarkdown) : replacePreviewLineRangeMarkdown(content, startLine, endLine, replacementMarkdown);
      if (next === content) return false;
      handleContentChange(next);
      clearPreviewSelectionState(selection);
      return true;
    } catch {
      return false;
    }
  };
  const replaceCurrentPreviewSelection = (text) => {
    const selection = window.getSelection();
    if (!selection || selection.isCollapsed || selection.rangeCount === 0) return false;
    const domRange = selection.getRangeAt(0);
    const root = [previewContentRef.current, fullscreenPreviewViewportRef.current].find((item) => item && domRange.commonAncestorContainer && item.contains(domRange.commonAncestorContainer));
    if (root && replacePreviewSelectionByBlocks(selection, domRange, root, text)) return true;
    if (root) {
      const selectedText = selection.toString().replace(/\s+/g, " ").trim();
      const rootText = String(root.innerText || "").replace(/\s+/g, " ").trim();
      if (selectedText && rootText && selectedText === rootText) {
        handleContentChange(text);
        clearPreviewSelectionState(selection);
        return true;
      }
    }
    const range = locatePreviewSelectionInSource();
    if (!range || range.start === range.end) return false;
    replaceRange(range.start, range.end, text, text.length, { focus: false });
    selection.removeAllRanges();
    lastSelectionRangeRef.current = { start: range.start + text.length, end: range.start + text.length };
    return true;
  };
  useEffect(() => {
    if (viewMode !== "preview" || previewFullscreen) return;
    const handlePreviewSelectionKeyDown = (event) => {
      if (!isPreviewSelectionTarget(event.target)) return;
      if (event.key === "Backspace" || event.key === "Delete") {
        if (replaceCurrentPreviewSelection("")) {
          event.preventDefault();
          event.stopPropagation();
        }
        return;
      }
      if (event.key === "Enter") {
        if (replaceCurrentPreviewSelection("\n")) {
          event.preventDefault();
          event.stopPropagation();
        }
        return;
      }
      if (event.key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey) {
        if (replaceCurrentPreviewSelection(event.key)) {
          event.preventDefault();
          event.stopPropagation();
        }
      }
    };
    const handlePreviewSelectionPaste = (event) => {
      if (!isPreviewSelectionTarget(event.target)) return;
      const text = event.clipboardData?.getData("text/plain") || "";
      if (!text) return;
      if (replaceCurrentPreviewSelection(text)) {
        event.preventDefault();
        event.stopPropagation();
      }
    };
    window.addEventListener("keydown", handlePreviewSelectionKeyDown, true);
    window.addEventListener("paste", handlePreviewSelectionPaste, true);
    return () => {
      window.removeEventListener("keydown", handlePreviewSelectionKeyDown, true);
      window.removeEventListener("paste", handlePreviewSelectionPaste, true);
    };
  });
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
  useEffect(() => {
    if (!tagPopover) return;
    const close = () => setTagPopover(null);
    const handlePointerDown = (event) => {
      const target = event.target;
      if (target && tagPopoverRef.current?.contains(target)) return;
      close();
    };
    const handleKeyDown = (event) => {
      if (event.key === "Escape") close();
    };
    window.addEventListener("pointerdown", handlePointerDown, true);
    window.addEventListener("keydown", handleKeyDown, true);
    window.addEventListener("resize", close);
    return () => {
      window.removeEventListener("pointerdown", handlePointerDown, true);
      window.removeEventListener("keydown", handleKeyDown, true);
      window.removeEventListener("resize", close);
    };
  }, [tagPopover]);
  useEffect(() => {
    if (!moreMenuOpen) return;
    const close = () => setMoreMenuOpen(false);
    const handlePointerDown = (event) => {
      const target = event.target;
      if (target && moreMenuRef.current?.contains(target)) return;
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
  }, [moreMenuOpen]);
  useEffect(() => {
    if (!wordStatsOpen) return;
    const close = () => setWordStatsOpen(false);
    const handlePointerDown = (event) => {
      const target = event.target;
      if (target && wordStatsRef.current?.contains(target)) return;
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
  }, [wordStatsOpen]);
  const applyContextViewportSnapshot = (snapshot) => {
    if (!snapshot) return;
    if (snapshot.editorTop !== null && editorViewportRef.current) editorViewportRef.current.scrollTop = snapshot.editorTop;
    if (snapshot.previewTop !== null && previewViewportRef.current) previewViewportRef.current.scrollTop = snapshot.previewTop;
    if (snapshot.sharedTop !== null && sharedScrollRef.current) {
      sharedScrollRef.current.scrollTop = snapshot.sharedTop;
      setSharedScrollTop(snapshot.sharedTop);
    }
    if (snapshot.textareaTop !== null && textAreaRef.current) textAreaRef.current.scrollTop = snapshot.textareaTop;
  };
  const restoreViewportAfterContextEdit = () => {
    const snapshot = {
      editorTop: editorViewportRef.current?.scrollTop ?? null,
      previewTop: previewViewportRef.current?.scrollTop ?? null,
      sharedTop: sharedScrollRef.current?.scrollTop ?? null,
      textareaTop: textAreaRef.current?.scrollTop ?? null,
      until: Date.now() + 500,
    };
    skipNextFindAutoScrollRef.current = true;
    pendingContextViewportRestoreRef.current = snapshot;
    applyContextViewportSnapshot(snapshot);
    requestAnimationFrame(() => applyContextViewportSnapshot(pendingContextViewportRestoreRef.current));
    window.setTimeout(() => applyContextViewportSnapshot(pendingContextViewportRestoreRef.current), 80);
    window.setTimeout(() => applyContextViewportSnapshot(pendingContextViewportRestoreRef.current), 240);
  };
  const replaceContextSelection = (text, cursorOffset = text.length) => {
    const range = getContextRange();
    restoreViewportAfterContextEdit();
    closeContextMenu();
    replaceRange(range.start, range.end, text, cursorOffset, { focus: false });
  };
  const semanticContextSelection = (fallback = "文本") => {
    const range = getContextRange();
    const enclosing = findEnclosingKingWikiMarkdown(editContent, range);
    const targetRange = enclosing ? { start: enclosing.start, end: enclosing.end } : range;
    const selected = enclosing?.text || editContent.slice(range.start, range.end) || fallback;
    return { range: targetRange, selected };
  };
  const copySelectedText = async () => {
    const range = getContextRange();
    if (range.start === range.end) return;
    await navigator.clipboard?.writeText(editContent.slice(range.start, range.end));
    closeContextMenu();
    flashEditorMessage("\u5DF2\u590D\u5236\u3002");
  };
  const copyPanelContent = async (source) => {
    const text = source === "preview" ? previewContentRef.current?.innerText?.trim() || editContent : editContent;
    if (!text) {
      flashEditorMessage("\u6CA1\u6709\u53EF\u590D\u5236\u7684\u5185\u5BB9\u3002");
      return;
    }
    try {
      await navigator.clipboard?.writeText(text);
      flashEditorMessage("\u5DF2\u590D\u5236\u3002");
    } catch {
      flashEditorMessage("\u590D\u5236\u5931\u8D25\uFF0C\u8BF7\u624B\u52A8\u590D\u5236\u3002");
    }
  };
  const cutSelectedText = async () => {
    const range = getContextRange();
    if (range.start === range.end) return;
    await navigator.clipboard?.writeText(editContent.slice(range.start, range.end));
    const shouldFocus = contextMenu?.source !== "preview";
    closeContextMenu();
    replaceRange(range.start, range.end, "", 0, { focus: shouldFocus });
  };
  const pasteClipboardText = async () => {
    const range = getContextRange();
    try {
      const text = await navigator.clipboard.readText();
      const shouldFocus = contextMenu?.source !== "preview";
      closeContextMenu();
      if (text) replaceRange(range.start, range.end, text, text.length, { focus: shouldFocus });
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
  const buildContextColorReplacement = (range, selected, type, token) => {
    const existing = findEnclosingKingWikiColorMarkdown(editContent, range, type);
    const targetRange = existing ? { start: existing.start, end: existing.end } : range;
    const targetText = existing?.text || selected || "\u6587\u672C";
    return { range: targetRange, selected: targetText, markdown: applyColorMarkdownToSelection(targetText, type, token) };
  };
  const applyContextColor = (type, color) => {
    const range = getContextRange();
    const selected = editContent.slice(range.start, range.end) || "\u6587\u672C";
    if (color.custom) {
      pendingColorActionRef.current = { type, range, selected, source: contextMenu?.source };
      closeContextMenu();
      if (!colorInputRef.current) {
        flashEditorMessage("\u989C\u8272\u9009\u62E9\u5668\u8FD8\u6CA1\u51C6\u5907\u597D\uFF0C\u8BF7\u7A0D\u540E\u518D\u8BD5\u3002");
        return;
      }
      colorInputRef.current.value = color.value;
      colorInputRef.current.click();
      return;
    }
    const source = contextMenu?.source;
    const replacement = buildContextColorReplacement(range, selected, type, color.token);
    closeContextMenu();
    replaceRange(replacement.range.start, replacement.range.end, replacement.markdown, void 0, { focus: source !== "preview", keepSelection: source === "preview" });
    if (source === "preview") {
      previewInlineDraftRef.current = null;
      setPreviewInlineEditLine(null);
      preservePreviewSelectionAfterToolbar(replacement.range, replacement.selected);
    }
  };
  const handleColorInputChange = (event) => {
    const pending = pendingColorActionRef.current;
    pendingColorActionRef.current = null;
    if (!pending) return;
    const token = event.currentTarget.value.replace(/^#/, "").toLowerCase();
    const replacement = buildContextColorReplacement(pending.range, pending.selected, pending.type, token);
    replaceRange(replacement.range.start, replacement.range.end, replacement.markdown, void 0, { focus: pending.source !== "preview", keepSelection: pending.source === "preview" });
    if (pending.source === "preview") {
      previewInlineDraftRef.current = null;
      setPreviewInlineEditLine(null);
      preservePreviewSelectionAfterToolbar(replacement.range, replacement.selected);
    }
  };
  const addBookmark = () => {
    const semantic = semanticContextSelection("书签");
    const selected = stripMarkdownFormatting(semantic.selected).trim() || "书签";
    restoreViewportAfterContextEdit();
    closeContextMenu();
    replaceRange(semantic.range.start, semantic.range.end, `🔖 [${escapeMarkdownLinkText(selected)}](king-wiki-bookmark:bookmark-${Date.now().toString(36)})`, void 0, { focus: false });
  };
  const addWikiLink = () => {
    const semantic = semanticContextSelection("");
    const selected = stripMarkdownFormatting(semantic.selected).trim();
    const input = selected || window.prompt("输入双链页面名", "");
    const title = String(input || "").trim().replace(/[\[\]\r\n]+/g, " ").replace(/\s+/g, " ");
    if (!title) {
      flashEditorMessage("没有可创建的双链标题。");
      return;
    }
    restoreViewportAfterContextEdit();
    closeContextMenu();
    replaceRange(semantic.range.start, semantic.range.end, `[[${title}]]`, title.length + 2, { focus: false });
    flashEditorMessage(`已创建双链 [[${title}]]。`);
  };
  const normalizeTagName = (value) => String(value || "").trim().replace(/^#+/, "").replace(/[^\p{L}\p{N}_-]+/gu, "-").replace(/^-+|-+$/g, "");
  const selectedTextToTagName = (value) => {
    const clean = normalizeTagName(stripMarkdownFormatting(value).trim());
    return /^#?[\p{L}\p{N}_-]{1,40}$/u.test(clean) ? clean.replace(/^#/, "") : "";
  };
  const addTagToMarkdownLines = (range, tag) => {
    const normalizedRange = normalizeRange(range);
    const selectedEnd = normalizedRange.end > normalizedRange.start && editContent[normalizedRange.end - 1] === "\n" ? normalizedRange.end - 1 : normalizedRange.end;
    const lineStart = editContent.lastIndexOf("\n", Math.max(0, normalizedRange.start - 1)) + 1;
    const nextLineBreak = editContent.indexOf("\n", selectedEnd);
    const lineEnd = nextLineBreak >= 0 ? nextLineBreak : editContent.length;
    const block = editContent.slice(lineStart, lineEnd);
    const tagPattern = new RegExp(`(^|\\s)#${escapeRegExp(tag)}(?=\\s|$)`, "u");
    const lines = block.split("\n");
    let changed = false;
    const nextBlock = lines.map((line) => {
      if (!line.trim()) return line;
      if (tagPattern.test(line)) return line;
      const trailing = line.match(/\s*$/)?.[0] || "";
      const body = line.slice(0, line.length - trailing.length);
      changed = true;
      return body ? `${body} #${tag}${trailing}` : `#${tag}`;
    }).join("\n");
    const replacement = changed ? nextBlock : (block.trim() ? nextBlock : `#${tag}`);
    const replaceStart = block.trim() ? lineStart : normalizedRange.start;
    const replaceEnd = block.trim() ? lineEnd : normalizedRange.end;
    if (!changed && block.trim()) return false;
    restoreViewportAfterContextEdit();
    closeContextMenu();
    replaceRange(replaceStart, replaceEnd, replacement, replacement.length, { focus: false });
    return true;
  };
  const addQuickTag = () => {
    const range = getContextRange();
    const selected = semanticContextSelection("").selected;
    const selectedTag = selectedTextToTagName(selected);
    const input = selectedTag || window.prompt("输入标签名（不用输入 #）", "");
    const tag = normalizeTagName(input);
    if (!tag) {
      flashEditorMessage("没有可添加的标签名。");
      return;
    }
    const changed = addTagToMarkdownLines(range, tag);
    flashEditorMessage(changed ? `已添加标签 #${tag}。` : `这一行已经有 #${tag}。`);
  };
  const openCommentDialog = (range, selectedText, source = contextMenu?.source) => {
    setCommentDialog({ range, text: selectedText || "\u6279\u6ce8", comment: "", color: "f59e0b", source });
  };
  const closeCommentDialog = () => setCommentDialog(null);
  const submitCommentDialog = () => {
    if (!commentDialog) return;
    const note = String(commentDialog.comment || "").trim() || "\u6279\u6ce8";
    replaceRange(commentDialog.range.start, commentDialog.range.end, makeCommentMarkdown(commentDialog.text, note, commentDialog.color), void 0, { focus: commentDialog.source !== "preview" });
    setCommentDialog(null);
    setFullscreenAnnotateEnabled(false);
    flashEditorMessage("\u5df2\u6dfb\u52a0\u6279\u6ce8\u3002");
  };
  const addComment = () => {
    const range = getContextRange();
    const selected = editContent.slice(range.start, range.end) || "\u6279\u6ce8";
    closeContextMenu();
    openCommentDialog(range, selected);
  };
  const clearContextFormatting = () => {
    const range = getContextRange();
    if (range.start !== range.end) replaceContextSelection(stripMarkdownFormatting(editContent.slice(range.start, range.end)));
  };
  const startAiRequest = (busyState) => {
    const controller = new AbortController();
    aiAbortRef.current = controller;
    setAiBusy(busyState);
    return controller;
  };
  const finishAiRequest = (controller) => {
    if (aiAbortRef.current === controller) aiAbortRef.current = null;
    setAiBusy(null);
  };
  const isAiCancelError = (error, controller) => controller.signal.aborted || String(error?.message || error).includes("AI 生成已取消") || String(error?.message || error).toLowerCase().includes("abort");
  const handleAiRequestError = (error, controller, fallbackMessage) => {
    flashEditorMessage(isAiCancelError(error, controller) ? "AI 生成已取消。" : error instanceof Error ? error.message : fallbackMessage);
  };
  const cancelAiRequest = () => {
    const controller = aiAbortRef.current;
    if (!controller || controller.signal.aborted) return;
    controller.abort();
    setAiBusy(null);
    flashEditorMessage("AI 生成已取消。");
  };
  const runContextAiAction = async (action) => {
    if (!file || aiBusy) return;
    const range = getContextRange();
    const selected = editContent.slice(range.start, range.end);
    if (action === "continue") {
      closeContextMenu();
      await runAiAction("continue", { range });
      return;
    }
    if (!selected.trim()) {
      flashEditorMessage("请先选中要处理的文字。");
      return;
    }
    if (action === "ask") {
      closeContextMenu();
      openAiPromptDialog("ask", range);
      return;
    }
    const lang = action === "translate" ? getTranslationTargetLanguage(translationDirection) : void 0;
    if (["translate", "rewrite-polish", "explain", "explain-term"].includes(action)) {
      closeContextMenu();
      await runAiAction(action, { range, useRangeText: true, targetLanguage: lang || void 0 });
      return;
    }
    closeContextMenu();
    const aiRequest = startAiRequest(action);
    try {
      const result = await runAiTextAction({ action, text: selected, context: editContent, targetLanguage: lang || void 0, config: db.getSettings().aiModel, signal: aiRequest.signal });
      if (aiRequest.signal.aborted) return;
      const suggestion = result.trim();
      const prefix = suggestion && range.end > 0 && !editContent.slice(0, range.end).endsWith("\n") ? "\n\n" : "";
      const insertText = suggestion ? prefix + suggestion : "";
      openAiReview({
        mode: "continue",
        title: "AI 生成结果",
        summary: "AI 已生成内容，确认应用后才会写入文档。",
        emptyMessage: "AI 没有返回内容，请稍后重试或检查模型配置。",
        items: insertText ? [{
          id: action + "-" + Date.now(),
          original: selected || "当前位置",
          reason: "把 AI 生成内容插入到当前位置后面。",
          suggestion: insertText,
          category: "生成",
          applied: false,
          applyMode: "insert",
          insertAt: range.end
        }] : [],
        revisedMarkdown: editContent.slice(0, range.end) + insertText + editContent.slice(range.end)
      });
      flashEditorMessage("AI 生成结果已生成，请在面板中确认。");
    } catch (error) {
      handleAiRequestError(error, aiRequest, "AI 处理失败。");
    } finally {
      finishAiRequest(aiRequest);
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
  const rememberPreviewSelectionRange = (includeCaret = false) => {
    if (previewFullscreen) return null;
    const selectionRange = locatePreviewSelectionInSource() || (includeCaret ? locatePreviewCaretInSource() : null);
    if (!selectionRange) return null;
    const next = normalizeRangeWithMeta(selectionRange);
    lastSelectionRangeRef.current = next;
    toolbarInsertRangeRef.current = null;
    return next;
  };
  const handlePreviewSelectionChange = () => {
    const range = rememberPreviewSelectionRange(true);
    if (range && range.start !== range.end) applyFormatPainterToRange(range, "preview");
    return range;
  };
  const handlePreviewContextMenu = (event) => {
    if (previewEditing) return;
    const selection = window.getSelection();
    const selectedText = selection && !selection.isCollapsed ? selection.toString().trim() : "";
    const selectionRange = rememberPreviewSelectionRange();
    const appendTarget = event.target?.closest?.(".preview-append-area");
    if (!selectionRange && !appendTarget && !selectedText) return;
    const contextRange = selectionRange || { start: editContent.length, end: editContent.length };
    event.preventDefault();
    event.stopPropagation();
    setSlashOpen(false);
    setTablePickerOpen(false);
    const margin = 12;
    const menuWidth = 352;
    const maxHeight = Math.max(260, Math.min(620, window.innerHeight - margin * 2));
    const left = Math.max(margin, Math.min(event.clientX, window.innerWidth - menuWidth - margin));
    const top = Math.max(margin, Math.min(event.clientY, window.innerHeight - maxHeight - margin));
    setContextMenu({ left, top, maxHeight, start: contextRange.start, end: contextRange.end, source: "preview" });
  };
  const openAiReview = (review) => {
    setAiReview(review);
    closePreviewEditingState();
  };
  const applyAiReviewItem = (itemId) => {
    if (!aiReview) return;
    const item = aiReview.items.find((entry) => entry.id === itemId);
    if (!item || item.applied) return;
    const replaced = applyReviewItemToContent(editContent, item);
    if (!replaced.replaced) {
      flashEditorMessage("原文片段已变化，无法自动应用这一条。");
      return;
    }
    handleContentChange(replaced.content);
    closePreviewEditingState();
    const nextItems = aiReview.items.map((entry) => entry.id === itemId ? { ...entry, applied: true } : entry);
    if (nextItems.every((entry) => entry.applied)) setAiReview(null);
    else setAiReview({ ...aiReview, items: nextItems });
  };
  const applyAllAiReviewItems = () => {
    if (!aiReview) return;
    let nextContent = editContent;
    let appliedCount = 0;
    const pendingCount = aiReview.items.filter((item) => !item.applied).length;
    const nextItems = aiReview.items.map((item) => {
      if (item.applied) return item;
      const replaced = applyReviewItemToContent(nextContent, item);
      if (!replaced.replaced) return item;
      nextContent = replaced.content;
      appliedCount += 1;
      return { ...item, applied: true };
    });
    if (!appliedCount) {
      flashEditorMessage("没有可自动应用的建议，可能原文已经变化。");
      return;
    }
    handleContentChange(nextContent);
    closePreviewEditingState();
    if (appliedCount === pendingCount) {
      setAiReview(null);
      flashEditorMessage("已应用全部 AI 校验结果。");
      return;
    }
    setAiReview({ ...aiReview, items: nextItems });
    flashEditorMessage("已应用 " + appliedCount + " 条，剩余建议因原文变化未能自动应用。");
  };
  const rerunTranslationReview = async (direction) => {
    const source = aiReview?.sourceMarkdown || editContent;
    if (!source.trim() || aiBusy) return;
    setTranslationDirection(direction);
    const aiRequest = startAiRequest("translate");
    try {
      const targetLanguage = getTranslationTargetLanguage(direction);
      const result = await runAiTextAction({ action: "translate", text: source, context: editContent, targetLanguage, config: db.getSettings().aiModel, signal: aiRequest.signal });
      if (aiRequest.signal.aborted) return;
      const translated = result.trim();
      setAiReview({
        ...aiReview,
        mode: "translate",
        title: "全文翻译对比",
        direction,
        sourceMarkdown: source,
        summary: "AI 已完成翻译对比，确认后可逐段应用或全部替换。",
        emptyMessage: "AI 没有返回译文，请稍后重试或检查模型配置。",
        items: buildTranslationReviewItems(source, translated, direction),
        revisedMarkdown: translated
      });
      flashEditorMessage("翻译方向已更新，请在面板中确认。");
    } catch (err) {
      if (!isAiCancelError(err, aiRequest)) console.error(err);
      handleAiRequestError(err, aiRequest, "翻译失败，请检查 AI 配置或稍后重试。");
    } finally {
      finishAiRequest(aiRequest);
    }
  };
  const runAiAction = async (action, options = {}) => {
    if (action === "ask" || !file || aiBusy) return;
    const range = normalizeRange(options.range || currentSelectionRange());
    const selectedText = options.useRangeText ? editContent.slice(range.start, range.end) : options.range ? "" : editContent.slice(range.start, range.end);
    const baseContent = options.range && !options.useRangeText ? editContent.slice(0, range.start) + editContent.slice(range.end) : editContent;
    const generatedMeta = aiGeneratedActionMeta[action];
    if (action === "custom-generate" && !options.instruction) {
      openAiPromptDialog("custom-generate", range);
      return;
    }
    const selectedOnlyActions = new Set(["translate", "rewrite-polish", "explain", "explain-term"]);
    if (selectedOnlyActions.has(action) && !selectedText.trim()) {
      flashEditorMessage("请先选中要处理的文字。");
      return;
    }
    const source = action === "continue" ? editContent.slice(0, range.end || editContent.length) : action === "custom-generate" ? selectedText.trim() ? selectedText : "" : selectedOnlyActions.has(action) ? selectedText : generatedMeta && selectedText.trim() ? selectedText : baseContent;
    if (!source.trim() && action !== "contract-template" && action !== "custom-generate") return;
    const aiRequest = startAiRequest(action);
    try {
      if (action === "proofread") {
        const result = await runAiTextAction({ action: "proofread-review", text: source, context: editContent, config: db.getSettings().aiModel, signal: aiRequest.signal });
      if (aiRequest.signal.aborted) return;
        const parsed = parseProofreadReviewResult(result, source);
        openAiReview({
          mode: "proofread",
          title: "AI 校验结果",
          summary: parsed.issues.length ? "发现 " + parsed.issues.length + " 处可疑问题，确认后可逐条应用。" : "AI 已完成逐段检查，没有发现明确需要修改的内容。",
          emptyMessage: "没有发现可修改项。你可以继续编辑，或调整原文后再次纠错。",
          items: parsed.issues,
          revisedMarkdown: parsed.revisedMarkdown
        });
        flashEditorMessage(parsed.issues.length ? "纠错建议已生成，请在面板中确认。" : "纠错完成：没有发现可修改项。");
        return;
      }
      if (action === "translate") {
        const targetLanguage = options.targetLanguage || getTranslationTargetLanguage(translationDirection);
        const result = await runAiTextAction({ action: "translate", text: source, context: editContent, targetLanguage, config: db.getSettings().aiModel, signal: aiRequest.signal });
      if (aiRequest.signal.aborted) return;
        const translated = result.trim();
        const selectedTranslate = selectedText.trim();
        openAiReview({
          mode: "translate",
          title: selectedTranslate ? "选中翻译结果" : "全文翻译对比",
          direction: options.targetLanguage ? "选中 → " + targetLanguage : translationDirection,
          sourceMarkdown: source,
          summary: selectedTranslate ? "AI 已翻译选中内容，确认应用后只会替换这次选中的文字。" : "AI 已完成翻译对比，确认后可逐段应用或全部替换。",
          emptyMessage: "AI 没有返回译文，请稍后重试或检查模型配置。",
          items: selectedTranslate && translated ? [{
            id: "translate-selection-" + Date.now(),
            original: selectedText,
            reason: "替换当前选中的文字，不处理全文。",
            suggestion: translated,
            category: "翻译",
            applied: false,
            applyMode: "replace-range",
            start: range.start,
            end: range.end
          }] : buildTranslationReviewItems(source, translated, translationDirection),
          revisedMarkdown: selectedTranslate ? editContent.slice(0, range.start) + translated + editContent.slice(range.end) : translated
        });
        flashEditorMessage("翻译结果已生成，请在面板中确认。");
        return;
      }
      const actionContext = action === "custom-generate" ? options.instruction || "生成一段可直接使用的 Markdown" : editContent;
      const result = await runAiTextAction({ action, text: source, context: actionContext, config: db.getSettings().aiModel, signal: aiRequest.signal });
      if (aiRequest.signal.aborted) return;
      if (generatedMeta) {
        const generated = result.trim();
        const insertAt = range.end || editContent.length;
        const replaceRangeMode = options.range && range.start !== range.end;
        const replaceMode = Boolean(generatedMeta.replace);
        const suggestion = generated && !replaceMode && !replaceRangeMode && insertAt > 0 && !editContent.slice(0, insertAt).endsWith("\n") ? "\n\n" + generated : generated;
        const item = suggestion.trim() ? {
          id: action + "-" + Date.now(),
          original: replaceMode ? source : editContent.slice(Math.max(0, insertAt - 300), insertAt) || "\u5F53\u524D\u4F4D\u7F6E",
          reason: replaceMode ? "AI \u5DF2\u751F\u6210\u6DA6\u8272\u7248\u672C\uFF0C\u5E94\u7528\u540E\u4F1A\u66FF\u6362\u9009\u4E2D\u6216\u5168\u6587\u3002" : "AI \u5DF2\u751F\u6210\u5185\u5BB9\uFF0C\u5E94\u7528\u540E\u624D\u4F1A\u5199\u5165\u6587\u6863\u3002",
          suggestion,
          category: generatedMeta.category,
          applied: false,
          applyMode: replaceMode ? range.start === range.end ? "replace-all" : "replace-range" : replaceRangeMode ? "replace-range" : "insert",
          insertAt,
          start: range.start,
          end: range.end
        } : null;
        openAiReview({
          mode: replaceMode ? "proofread" : "continue",
          title: generatedMeta.title,
          summary: generatedMeta.summary,
          emptyMessage: generatedMeta.emptyMessage,
          items: item ? [item] : [],
          revisedMarkdown: replaceMode ? range.start === range.end ? generated : editContent.slice(0, range.start) + generated + editContent.slice(range.end) : editContent.slice(0, range.start) + suggestion + editContent.slice(replaceRangeMode ? range.end : range.start)
        });
        flashEditorMessage(generatedMeta.title + "已生成，请在面板中确认。");
        return;
      }
      if (action === "continue") {
        const insertAt = range.end || editContent.length;
        const prefix = insertAt > 0 && !editContent.slice(0, insertAt).endsWith("\n") ? "\n\n" : "";
        const suggestion = prefix + result.trim();
        openAiReview({
          mode: "continue",
          title: "\u667A\u80FD\u7EED\u5199\u7ED3\u679C",
          summary: "AI \u5DF2\u751F\u6210\u7EED\u5199\u5185\u5BB9\uFF0C\u786E\u8BA4\u5E94\u7528\u540E\u624D\u4F1A\u5199\u5165\u6587\u6863\u3002",
          emptyMessage: "AI \u6CA1\u6709\u8FD4\u56DE\u7EED\u5199\u5185\u5BB9\uFF0C\u8BF7\u7A0D\u540E\u91CD\u8BD5\u6216\u68C0\u67E5\u6A21\u578B\u914D\u7F6E\u3002",
          items: suggestion.trim() ? [{
            id: "continue-" + Date.now(),
            original: editContent.slice(Math.max(0, insertAt - 300), insertAt) || "\u5F53\u524D\u4F4D\u7F6E",
            reason: "\u5C06\u5728\u5F53\u524D\u4F4D\u7F6E\u540E\u63D2\u5165\u7EED\u5199\u5185\u5BB9\uFF0C\u4E0D\u4F1A\u81EA\u52A8\u4FEE\u6539\u539F\u6587\u3002",
            suggestion,
            category: "\u7EED\u5199",
            applied: false,
            applyMode: "insert",
            insertAt
          }] : [],
          revisedMarkdown: editContent.slice(0, insertAt) + suggestion + editContent.slice(insertAt)
        });
        flashEditorMessage("\u7EED\u5199\u7ED3\u679C\u5DF2\u751F\u6210\uFF0C\u8BF7\u5728\u9762\u677F\u4E2D\u786E\u8BA4\u3002");
        return;
      }
      flashEditorMessage("AI 处理完成。");
    } catch (error) {
      handleAiRequestError(error, aiRequest, "AI 处理失败。");
    } finally {
      finishAiRequest(aiRequest);
    }
  };
  const openTablePicker = () => {
    const textarea = textAreaRef.current;
    if (textarea) setSlashPosition(caretViewportPosition(textarea, textarea.selectionStart));
    setTablePickerOpen(true);
  };
  const applyCommand = (command) => {
    if (command.action === "table") {
      const range = slashRange;
      const textarea = textAreaRef.current;
      if (range) {
        dismissedSlashRef.current = {
          value: textarea?.value ?? editContent,
          start: range.start,
          end: range.end,
          query: slashQuery
        };
      }
      setSlashOpen(false);
      setSlashQuery("");
      setSlashRange(range);
      setSlashPosition(textarea ? caretViewportPosition(textarea, range?.end ?? textarea.selectionStart) : slashPosition);
      requestAnimationFrame(() => setTablePickerOpen(true));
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
      const range = slashRange;
      setSlashOpen(false);
      setSlashRange(null);
      setSlashQuery("");
      requestAnimationFrame(() => insertLink(range));
      return;
    }
    if (aiGeneratedActionKeys.has(command.action)) {
      const range = slashRange;
      setSlashOpen(false);
      setSlashRange(null);
      setSlashQuery("");
      requestAnimationFrame(() => void runAiAction(command.action, { range }));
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
    const match = line.match(/\/([\w\-\u4e00-\u9fa5]*)$/);
    if (!match) {
      dismissedSlashRef.current = null;
      setSlashOpen(false);
      return;
    }
    const start = cursor - match[0].length;
    const nextRange = { start, end: cursor };
    const nextQuery = match[1];
    const dismissed = dismissedSlashRef.current;
    if (dismissed && dismissed.value === value && dismissed.start === nextRange.start && dismissed.end === nextRange.end && dismissed.query === nextQuery) {
      setSlashOpen(false);
      return;
    }
    dismissedSlashRef.current = null;
    setSlashOpen(true);
    setTablePickerOpen(false);
    setSlashQuery(nextQuery);
    setSlashRange(nextRange);
    if (textAreaRef.current) setSlashPosition(caretViewportPosition(textAreaRef.current, cursor));
  };
  const openSlashMenuAtCursor = (textarea) => {
    const cursor = textarea.selectionStart;
    dismissedSlashRef.current = null;
    setSlashOpen(true);
    setTablePickerOpen(false);
    setSlashQuery("");
    setSlashCategory(SLASH_FAVORITE_CATEGORY);
    setSlashFocusTarget("commands");
    setSlashIndex(0);
    setSlashRange({ start: cursor, end: cursor });
    setSlashPosition(caretViewportPosition(textarea, cursor));
  };
  const closeSlashMenu = () => {
    const textarea = textAreaRef.current;
    const value = textarea?.value ?? editContent;
    const cursor = textarea?.selectionStart ?? slashRange?.end ?? 0;
    const line = value.slice(0, cursor).split("\n").pop() || "";
    const match = line.match(/\/([\w\-\u4e00-\u9fa5]*)$/);
    dismissedSlashRef.current = match ? { value, start: cursor - match[0].length, end: cursor, query: match[1] } : null;
    setSlashOpen(false);
    setTablePickerOpen(false);
    setSlashRange(null);
    setSlashQuery("");
  };
  useEffect(() => {
    if (!slashOpen && !tablePickerOpen) return;
    const handleSlashEscape = (event) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      event.stopPropagation();
      closeSlashMenu();
      requestAnimationFrame(() => textAreaRef.current?.focus());
    };
    document.addEventListener("keydown", handleSlashEscape, true);
    return () => document.removeEventListener("keydown", handleSlashEscape, true);
  }, [slashOpen, tablePickerOpen]);
  const handleEditorChange = (value) => {
    handleContentChange(value);
    requestAnimationFrame(() => {
      if (textAreaRef.current) updateSlashState(value, textAreaRef.current.selectionStart);
    });
  };
  const submitAiQuickPrompt = async () => {
    const instruction = aiQuickPrompt.trim();
    if (!instruction) {
      flashEditorMessage("请输入想让 AI 做什么。");
      return;
    }
    const range = currentSelectionRange();
    setAiQuickPrompt("");
    await runAiAction("custom-generate", { range, useRangeText: range.start !== range.end, instruction });
  };
  const openAiPromptDialog = (action, range) => {
    if (!file || aiBusy) return;
    const normalizedRange = normalizeRange(range || currentSelectionRange());
    setSlashOpen(false);
    setTablePickerOpen(false);
    setContextMenu(null);
    setAiPromptInstruction("");
    setAiPromptDialog({ action, range: normalizedRange });
    requestAnimationFrame(() => aiContinueInputRef.current?.focus());
  };
  const closeAiPromptDialog = () => {
    if (aiBusy) return;
    setAiPromptDialog(null);
    setAiPromptInstruction("");
    requestAnimationFrame(() => textAreaRef.current?.focus());
  };
  const submitAiPromptDialog = async () => {
    if (!file || !aiPromptDialog || aiBusy) return;
    const instruction = aiPromptInstruction.trim();
    if (!instruction) {
      flashEditorMessage("请先输入要让 AI 做什么。");
      return;
    }
    const range = normalizeRange(aiPromptDialog.range || currentSelectionRange());
    const selected = editContent.slice(range.start, range.end);
    if (aiPromptDialog.action === "custom-generate") {
      setAiPromptDialog(null);
      setAiPromptInstruction("");
      await runAiAction("custom-generate", { range, useRangeText: true, instruction });
      return;
    }
    const aiRequest = startAiRequest("ask");
    try {
      const context = `用户问题：${instruction}\n\n请只围绕下面选中的内容回答，不要处理全文。`;
      const result = await runAiTextAction({ action: "ask", text: selected, context, config: db.getSettings().aiModel, signal: aiRequest.signal });
      if (aiRequest.signal.aborted) return;
      const suggestion = result.trim();
      setAiPromptDialog(null);
      setAiPromptInstruction("");
      openAiReview({
        mode: "continue",
        title: "AI 提问结果",
        summary: "AI 已回答你的问题，确认应用后才会写入文档。",
        emptyMessage: "AI 没有返回回答，请换个问题再试。",
        items: suggestion ? [{
          id: "ask-" + Date.now(),
          original: selected || "当前位置",
          reason: "把针对选中内容的回答插入到当前位置后面。",
          suggestion: `\n\n### AI 提问\n\n> ${instruction}\n\n${suggestion}`,
          category: "提问",
          applied: false,
          applyMode: "insert",
          insertAt: range.end
        }] : [],
        revisedMarkdown: editContent.slice(0, range.end) + (suggestion ? `\n\n### AI 提问\n\n> ${instruction}\n\n${suggestion}` : "") + editContent.slice(range.end)
      });
      flashEditorMessage("AI 提问结果已生成，请在面板中确认。");
    } catch (error) {
      handleAiRequestError(error, aiRequest, "AI 提问失败。");
    } finally {
      finishAiRequest(aiRequest);
    }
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
    const aiRequest = startAiRequest("continue");
    try {
      const result = await runAiTextAction({ action: "continue", text: context, context, config: db.getSettings().aiModel, signal: aiRequest.signal });
      if (aiRequest.signal.aborted) return;
      const prefix = triggerStart > 0 && !editContent.slice(0, triggerStart).endsWith("\n") ? "\n\n" : "";
      const suggestion = `${prefix}${result.trim()}`;
      setAiContinueDialog(null);
      setAiContinueInstruction("");
      openAiReview({
        mode: "continue",
        title: "\u667A\u80FD\u7EED\u5199\u7ED3\u679C",
        summary: "AI \u5DF2\u751F\u6210\u7EED\u5199\u5185\u5BB9\uFF0C\u786E\u8BA4\u5E94\u7528\u540E\u624D\u4F1A\u5199\u5165\u6587\u6863\u3002",
        emptyMessage: "AI \u6CA1\u6709\u8FD4\u56DE\u7EED\u5199\u5185\u5BB9\uFF0C\u8BF7\u7A0D\u540E\u91CD\u8BD5\u6216\u68C0\u67E5\u6A21\u578B\u914D\u7F6E\u3002",
        items: suggestion.trim() ? [{
          id: "continue-" + Date.now(),
          original: editContent.slice(Math.max(0, triggerStart - 300), triggerStart) || "\u5F53\u524D\u4F4D\u7F6E",
          reason: "\u5C06\u5728\u5F53\u524D\u4F4D\u7F6E\u540E\u63D2\u5165\u7EED\u5199\u5185\u5BB9\uFF0C\u4E0D\u4F1A\u81EA\u52A8\u4FEE\u6539\u539F\u6587\u3002",
          suggestion,
          category: "\u7EED\u5199",
          applied: false,
          applyMode: "insert",
          insertAt: triggerStart
        }] : [],
        revisedMarkdown: editContent.slice(0, triggerStart) + suggestion + editContent.slice(triggerEnd)
      });
      flashEditorMessage("AI \u7EED\u5199\u5B8C\u6210\u3002");
    } catch (error) {
      handleAiRequestError(error, aiRequest, "AI \u7EED\u5199\u5931\u8D25\u3002");
    } finally {
      finishAiRequest(aiRequest);
    }
  };
  const handleEditorKeyDown = (event) => {
    const textarea = event.currentTarget;
    const hasModifier = event.ctrlKey || event.metaKey || event.altKey;
    if (slashOpen) {
      if (event.key === "Escape") {
        event.preventDefault();
        closeSlashMenu();
        return;
      }
      if (event.key === "ArrowLeft") {
        event.preventDefault();
        setSlashFocusTarget("categories");
        return;
      }
      if (event.key === "ArrowRight") {
        event.preventDefault();
        setSlashFocusTarget("commands");
        return;
      }
      if (slashFocusTarget === "categories" && event.key === "ArrowUp") {
        event.preventDefault();
        moveSlashCategory(-1);
        return;
      }
      if (slashFocusTarget === "categories" && event.key === "ArrowDown") {
        event.preventDefault();
        moveSlashCategory(1);
        return;
      }
      if (slashFocusTarget === "commands" && event.key === "ArrowDown" && filteredSlashCommands.length) {
        event.preventDefault();
        setSlashIndex((index) => (index + 1) % filteredSlashCommands.length);
        return;
      }
      if (slashFocusTarget === "commands" && event.key === "ArrowUp" && filteredSlashCommands.length) {
        event.preventDefault();
        setSlashIndex((index) => (index - 1 + filteredSlashCommands.length) % filteredSlashCommands.length);
        return;
      }
      if ((event.key === "Enter" || event.key === "Tab") && filteredSlashCommands.length) {
        event.preventDefault();
        applyCommand(filteredSlashCommands[Math.min(slashIndex, filteredSlashCommands.length - 1)]);
        return;
      }
    }
    if (tablePickerOpen && event.key === "Escape") {
      event.preventDefault();
      closeSlashMenu();
      return;
    }
    if (event.key === "/" && !hasModifier && !slashOpen && !tablePickerOpen && !aiBusy && !aiContinueDialog && !event.nativeEvent.isComposing && textarea.selectionStart === textarea.selectionEnd) {
      openSlashMenuAtCursor(textarea);
      return;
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
    const editorViewportHeight = Math.max(editorViewportRef.current?.clientHeight ?? 0, 1);
    const previewViewportHeight = Math.max(previewViewportRef.current?.clientHeight ?? 0, 1);
    const editorScrollable = Math.max(0, (editorContentRef.current?.scrollHeight ?? 0) - editorViewportHeight);
    const previewScrollable = Math.max(0, (previewContentRef.current?.scrollHeight ?? 0) - previewViewportHeight);
    const scrollable = editorScrollable > 0 ? editorScrollable : previewScrollable;
    setSharedScrollMetrics({ scrollable, editorScrollable, previewScrollable });
    setSharedScrollHeight(Math.max(editorViewportHeight, previewViewportHeight) + scrollable);
    setSharedScrollTop((value) => Math.min(value, scrollable));
  };
  const syncTextareaHeight = () => {
    const textarea = textAreaRef.current;
    if (!textarea) return;
    const viewport = editorViewportRef.current;
    const previousViewportScrollTop = viewport?.scrollTop ?? 0;
    const previousTextareaScrollTop = viewMode === "both" ? 0 : textarea.scrollTop;
    const selectionStart = textarea.selectionStart;
    const selectionEnd = textarea.selectionEnd;
    const activeElement = document.activeElement;
    textarea.style.height = "auto";
    textarea.style.height = `${Math.max(textarea.scrollHeight, viewport?.clientHeight ?? 0, 240)}px`;
    if (viewport && activeElement === textarea) viewport.scrollTop = previousViewportScrollTop;
    textarea.scrollTop = previousTextareaScrollTop;
    if (activeElement === textarea) textarea.setSelectionRange(selectionStart, selectionEnd);
  };
  useLayoutEffect(() => {
    const snapshot = pendingPreviewScrollRestoreRef.current;
    if (!snapshot) return;
    restorePreviewScrollSnapshot(snapshot);
    if (Date.now() > snapshot.until) pendingPreviewScrollRestoreRef.current = null;
  });
  useLayoutEffect(() => {
    syncTextareaHeight();
    updateSharedScrollMetrics();
    if (viewMode === "both" && pendingBothScrollLineRef.current !== null) {
      const line = pendingBothScrollLineRef.current;
      pendingBothScrollLineRef.current = null;
      requestAnimationFrame(() => {
        const textarea = textAreaRef.current;
        const shared = sharedScrollRef.current;
        const editorViewport = editorViewportRef.current;
        const previewViewport = previewViewportRef.current;
        if (!textarea || !shared) return;
        const targetTop = getEditorScrollTopForLine(textarea, editContent, Math.max(0, line - 1));
        const editorScrollable = Math.max(0, (editorContentRef.current?.scrollHeight ?? 0) - Math.max(editorViewport?.clientHeight ?? 0, 1));
        const previewScrollable = Math.max(0, (previewContentRef.current?.scrollHeight ?? 0) - Math.max(previewViewport?.clientHeight ?? 0, 1));
        const scrollable = editorScrollable > 0 ? editorScrollable : previewScrollable;
        const nextTop = clampNumber(targetTop, 0, scrollable || targetTop);
        if (editorViewport) editorViewport.scrollTop = 0;
        if (previewViewport) previewViewport.scrollTop = 0;
        textarea.scrollTop = 0;
        shared.scrollTop = nextTop;
        setSharedScrollTop(nextTop);
      });
    }
    if (viewMode !== "both" || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => updateSharedScrollMetrics());
    [editorViewportRef.current, previewViewportRef.current, editorContentRef.current, previewContentRef.current].filter(Boolean).forEach((node) => observer.observe(node));
    window.addEventListener("resize", updateSharedScrollMetrics);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", updateSharedScrollMetrics);
    };
  }, [editContent, viewMode, findOpen, replaceExpanded, previewScale]);
  useLayoutEffect(() => {
    const snapshot = pendingContextViewportRestoreRef.current;
    if (!snapshot) return;
    applyContextViewportSnapshot(snapshot);
    if (Date.now() > snapshot.until) pendingContextViewportRestoreRef.current = null;
  }, [editContent, viewMode, previewScale]);
  const handleSharedScroll = () => setSharedScrollTop(sharedScrollRef.current?.scrollTop ?? 0);
  const handleSyncedWheel = (event) => {
    if (!sharedScrollRef.current) return;
    event.preventDefault();
    sharedScrollRef.current.scrollTop += event.deltaY;
  };
  const capturePreviewTopSourceLine = () => {
    const viewport = previewViewportRef.current;
    const root = previewContentRef.current;
    if (!viewport || !root) return null;
    const top = viewport.scrollTop;
    const anchors = getPreviewLineAnchors(root).filter((anchor) => anchor.line > 0);
    if (!anchors.length) return null;
    const target = anchors.find((anchor) => {
      const bounds = getPreviewElementBounds(anchor, root);
      return bounds.top + bounds.height >= top + 8;
    }) || anchors[anchors.length - 1];
    return target?.line || null;
  };
  const enterBothMode = () => {
    pendingBothScrollLineRef.current = viewMode === "preview" ? capturePreviewTopSourceLine() : null;
    setViewMode("both");
    setPreviewEditing(false);
    setPreviewInlineEditLine(null);
    setPreviewRawEditor(null);
    setPreviewRawText("");
    previewInlineDraftRef.current = null;
    previewInlineDeleteLockRef.current = null;
    previewRawDraftRef.current = null;
  };
  const rollbackToVersion = async (version) => {
    if (!file) return;
    const versionIndex = versions.findIndex((item) => item.id === version.id);
    const versionNumber = versionIndex >= 0 ? versions.length - versionIndex : 1;
    setEditContent(version.content);
    pushEditHistory(version.content);
    await doSave(version.content, `恢复了第${versionNumber}版的内容`);
    setHistoryOpen(false);
  };
  const formatVersionTime = (value) => {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? value : date.toLocaleString("zh-CN", { hour12: false });
  };
  const scrollEditorToHeading = useCallback((id) => {
    const textarea = textAreaRef.current;
    const viewport = editorViewportRef.current;
    if (!textarea || !viewport) return false;

    const lines = editContent.split("\n");
    const lineIndex = lines.findIndex((line) => {
      const match = line.match(/^(#{1,6})\s+(.+)/);
      if (!match) return false;
      const text = match[2].replace(/[*_`~\[\]()#]/g, "").trim();
      return slugify(text) === id;
    });

    if (lineIndex < 0) return false;

    const lineStart = lines.slice(0, lineIndex).join("\n").length + (lineIndex > 0 ? 1 : 0);
    const lineEnd = lineStart + lines[lineIndex].length;
    const targetTop = getEditorScrollTopForLine(textarea, editContent, lineIndex);

    if (viewMode === "both" && sharedScrollRef.current) {
      const editorViewportHeight = Math.max(viewport.clientHeight || 0, 1);
      const previewViewportHeight = Math.max(previewViewportRef.current?.clientHeight ?? 0, 1);
      const editorScrollable = Math.max(0, (editorContentRef.current?.scrollHeight ?? 0) - editorViewportHeight);
      const previewScrollable = Math.max(0, (previewContentRef.current?.scrollHeight ?? 0) - previewViewportHeight);
      const scrollable = editorScrollable > 0 ? editorScrollable : previewScrollable;
      const nextTop = clampNumber(targetTop, 0, scrollable || targetTop);
      sharedScrollRef.current.scrollTop = nextTop;
      setSharedScrollTop(nextTop);
      textarea.scrollTop = 0;
    } else {
      viewport.scrollTop = targetTop;
      textarea.scrollTop = targetTop;
    }

    textarea.focus();
    textarea.setSelectionRange(lineStart, lineEnd);
    return true;
  }, [editContent, viewMode]);

  const scrollPreviewToHeading = useCallback((id) => {
    const viewport = previewViewportRef.current;
    const content = previewContentRef.current;
    const target = content?.querySelector(`#${CSS.escape(id)}`);
    if (!viewport || !content || !(target instanceof HTMLElement)) return false;

    if (viewMode !== "both") {
      viewport.scrollTop = Math.max(0, target.offsetTop - 12);
    }

    target.classList.add("heading-highlight");
    window.setTimeout(() => target.classList.remove("heading-highlight"), 1500);
    return true;
  }, [viewMode]);

  useEffect(() => {
    if (!headingTargetId) return;
    requestAnimationFrame(() => {
      if (viewMode === "edit") {
        scrollEditorToHeading(headingTargetId);
      } else {
        scrollPreviewToHeading(headingTargetId);
        scrollEditorToHeading(headingTargetId);
      }
      onHeadingTargetHandled?.();
    });
  }, [headingTargetId, onHeadingTargetHandled, scrollEditorToHeading, scrollPreviewToHeading, viewMode]);
  const duplicateCurrentFile = async () => {
    if (!file || !onCreateCopy) return;
    setMoreMenuOpen(false);
    await onCreateCopy(file.path);
  };
  const openHistoryFromMore = () => {
    if (!file) return;
    refreshVersions();
    setHistoryOpen(true);
    setMoreMenuOpen(false);
  };
  const printCurrentFilePreview = async () => {
    if (!file) return;
    setMoreMenuOpen(false);
    const title = `${file.name || file.fileName} - 打印预览`;
    const html = await buildExportHtml(file.name || file.fileName, editContent, file.folderPath);
    const api = window.electronAPI;
    if (api?.printHtml) {
      try {
        const result = await api.printHtml(html, title);
        if (!result?.canceled) flashEditorMessage("已打开打印预览。");
      } catch (error) {
        console.error(error);
        flashEditorMessage(error instanceof Error ? error.message : "打印失败。");
      }
      return;
    }

    const printWindow = window.open("", "_blank", "width=980,height=720");
    if (!printWindow) {
      flashEditorMessage("打印预览窗口被浏览器拦截，请允许弹出窗口。");
      return;
    }
    printWindow.document.open();
    printWindow.document.write(html);
    printWindow.document.close();
    printWindow.document.title = title;
    printWindow.setTimeout(() => {
      printWindow.focus();
      printWindow.print();
    }, 250);
  };
  const exportCurrentFileAsPdf = async () => {
    if (!file) return;
    setMoreMenuOpen(false);
    const api = window.electronAPI;
    if (!api?.exportPdf) {
      flashEditorMessage("\u5bfc\u51fa PDF \u4ec5\u684c\u9762\u7248\u53ef\u7528\u3002");
      return;
    }
    try {
      const html = await buildExportHtml(file.name || file.fileName, editContent, file.folderPath);
      const result = await api.exportPdf(html, safeExportFileName(file.fileName || file.name, ".pdf"));
      if (!result?.canceled) flashEditorMessage("PDF \u5df2\u5bfc\u51fa\u3002");
    } catch (error) {
      console.error(error);
      flashEditorMessage(error instanceof Error ? error.message : "PDF \u5bfc\u51fa\u5931\u8d25\u3002");
    }
  };
  const exportCurrentFileAsWord = async () => {
    if (!file) return;
    setMoreMenuOpen(false);
    const html = await buildExportHtml(file.name || file.fileName, editContent, file.folderPath);
    const blob = new Blob([html], { type: "application/msword;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = safeExportFileName(file.fileName || file.name, ".doc");
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    flashEditorMessage("Word \u6587\u4ef6\u5df2\u5bfc\u51fa\u3002");
  };
  const exportCurrentFileAsHtml = async () => {
    if (!file) return;
    setMoreMenuOpen(false);
    const html = await buildExportHtml(file.name || file.fileName, editContent, file.folderPath);
    const blob = new Blob([html], { type: "text/html;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = safeExportFileName(file.fileName || file.name, ".html");
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    flashEditorMessage("HTML \u6587\u4ef6\u5df2\u5bfc\u51fa\u3002");
  };
  const renderFindBar = () => !findOpen ? null : (
    <div className="find-bar">
      <div className="flex flex-1 items-center gap-2 min-w-0">
        <input
          ref={findInputRef}
          className="input-base h-8 min-w-40 flex-1"
          value={findQuery}
          onChange={(event) => setFindQuery(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              moveFindMatch(event.shiftKey ? -1 : 1);
            }
            if (event.key === "Escape") closeFindPanel();
          }}
          placeholder={findWildcard ? "正则/通配符：例：\"([^\"]*)\"" : "查找文档内容，全部匹配会自动标注"}
        />
        <span className="w-20 shrink-0 text-center text-xs tabular-nums text-text-light-secondary dark:text-text-dark-secondary">
          {findQuery ? `${findMatches.length ? findActiveIndex + 1 : 0}/${findMatches.length}` : "0/0"}
        </span>
        <button type="button" className="btn-ghost h-8 px-2" onClick={() => moveFindMatch(-1)} disabled={!findMatches.length} title="上一个匹配">↑</button>
        <button type="button" className="btn-ghost h-8 px-2" onClick={() => moveFindMatch(1)} disabled={!findMatches.length} title="下一个匹配">↓</button>
        <label className="flex shrink-0 items-center gap-1 text-xs text-text-light-secondary dark:text-text-dark-secondary" title="开启后按正则表达式匹配，可用 (...) 捕获，替换中用 $1、$2 引用">
          <input type="checkbox" checked={findWildcard} onChange={(event) => setFindWildcard(event.target.checked)} />
          通配/正则
        </label>
        <label className="flex shrink-0 items-center gap-1 text-xs text-text-light-secondary dark:text-text-dark-secondary">
          <input type="checkbox" checked={findCaseSensitive} onChange={(event) => setFindCaseSensitive(event.target.checked)} />
          区分大小写        </label>
        <button type="button" className="btn-ghost h-8 px-3" onClick={() => setReplaceExpanded((value) => !value)}>{replaceExpanded ? "收起替换" : "替换"}</button>
        <button type="button" className="btn-icon h-8 w-8" onClick={closeFindPanel} title="关闭查找"><X size={15} /></button>
      </div>
      {replaceExpanded && (
        <div className="flex items-center gap-2 border-t border-border-light pt-2 dark:border-border-dark">
          <input
            className="input-base h-8 min-w-40 flex-1"
            value={replaceText}
            onChange={(event) => setReplaceText(event.target.value)}
            placeholder={findWildcard ? "替换为：例：$1" : "替换为，留空表示删除"}
          />
          <button type="button" className="btn-ghost h-8 px-3" onClick={replaceCurrentFindMatch} disabled={!findMatches.length}>替换当前</button>
          <button type="button" className="btn-primary h-8 px-3" onClick={replaceAllFindMatches} disabled={!findMatches.length}>全部替换</button>
        </div>
      )}
    </div>
  );
  const renderMoreMenu = () => /* @__PURE__ */ jsxs("div", { className: "relative", ref: moreMenuRef, children: [
    /* @__PURE__ */ jsx("button", { className: "btn-icon", onClick: () => setMoreMenuOpen((value) => !value), disabled: !file, title: "更多", children: "⋯" }),
    moreMenuOpen && /* @__PURE__ */ jsxs("div", { className: "context-menu absolute right-0 top-8 z-50 w-64", onPointerDown: (event) => event.stopPropagation(), children: [
      /* @__PURE__ */ jsxs("button", { type: "button", className: "context-menu-item", onClick: duplicateCurrentFile, disabled: !file || !onCreateCopy, children: [
        /* @__PURE__ */ jsx(Copy, { size: 14 }),
        "创建副本"
      ] }),
      /* @__PURE__ */ jsxs("button", { type: "button", className: "context-menu-item", onClick: openHistoryFromMore, disabled: !file, children: [
        /* @__PURE__ */ jsx(History, { size: 14 }),
        "历史版本"
      ] }),
      /* @__PURE__ */ jsx("div", { className: "context-menu-divider" }),
      /* @__PURE__ */ jsxs("button", { type: "button", className: "context-menu-item", onClick: printCurrentFilePreview, disabled: !file, children: [
        /* @__PURE__ */ jsx(Printer, { size: 14 }),
        "打印预览"
      ] }),
      /* @__PURE__ */ jsxs("button", { type: "button", className: "context-menu-item", onClick: exportCurrentFileAsPdf, disabled: !file, children: [
        /* @__PURE__ */ jsx(FileDown, { size: 14 }),
        "导出 PDF"
      ] }),
      /* @__PURE__ */ jsxs("button", { type: "button", className: "context-menu-item", onClick: exportCurrentFileAsWord, disabled: !file, children: [
        /* @__PURE__ */ jsx(FileText, { size: 14 }),
        "导出 Word"
      ] }),
      /* @__PURE__ */ jsxs("button", { type: "button", className: "context-menu-item", onClick: exportCurrentFileAsHtml, disabled: !file, children: [
        /* @__PURE__ */ jsx(Code2, { size: 14 }),
        "\u5bfc\u51fa HTML"
      ] }),
      /* @__PURE__ */ jsx("div", { className: "context-menu-divider" }),
      /* @__PURE__ */ jsxs("div", { className: "px-3 py-2 text-xs leading-relaxed text-text-light-secondary dark:text-text-dark-secondary", children: [
        /* @__PURE__ */ jsxs("div", { children: ["文档更新人：", file?.creator || "local user"] }),
        /* @__PURE__ */ jsxs("div", { children: ["更新时间：", formatFileDateTime(file?.updatedAt)] }),
        /* @__PURE__ */ jsxs("div", { children: ["创建时间：", formatFileDateTime(file?.createdAt)] }),
        /* @__PURE__ */ jsxs("div", { children: ["文件大小：", formatFileSize(currentFileSize)] })
      ] })
    ] })
  ] });
  const renderEditorHeader = () => {
    const saveStatusText = saveStatus === "saved" ? "\u5DF2\u4FDD\u5B58" : saveStatus === "saving" ? "\u4FDD\u5B58\u4E2D" : "\u672A\u4FDD\u5B58";
    const showSidebarToggle = Boolean(sidebarCollapsed && onToggleSidebar);
    const showTocToggle = Boolean(file && tocCollapsed && onToggleToc);
    return /* @__PURE__ */ jsxs("div", { className: "flex h-10 items-center gap-2 border-b border-border-light dark:border-border-dark bg-surface-light dark:bg-surface-dark px-3", children: [
      (showSidebarToggle || showTocToggle) && /* @__PURE__ */ jsxs("div", { className: "flex items-center gap-1 shrink-0", children: [
        showSidebarToggle && /* @__PURE__ */ jsx("button", { className: "btn-icon", onClick: onToggleSidebar, title: "\u663E\u793A\u5DE5\u4F5C\u533A", children: /* @__PURE__ */ jsx(PanelLeftOpen, { size: 15 }) }),
        showTocToggle && /* @__PURE__ */ jsx("button", { className: "btn-icon", onClick: onToggleToc, title: "\u5C55\u5F00\u76EE\u5F55", children: /* @__PURE__ */ jsx(PanelLeftOpen, { size: 15 }) })
      ] }),
      /* @__PURE__ */ jsxs("div", { className: "min-w-0 flex flex-1 items-center gap-2", children: [
        file && saveStatus === "unsaved" && /* @__PURE__ */ jsx("span", { className: "text-amber-500 text-sm font-bold", children: "*" }),
        /* @__PURE__ */ jsx("h1", { className: "truncate text-sm font-medium leading-snug text-text-light dark:text-text-dark", title: file?.fileName || "\u672A\u6253\u5F00\u6587\u4EF6", children: file ? file.name : "\u672A\u6253\u5F00\u6587\u4EF6" })
      ] }),
      /* @__PURE__ */ jsxs("div", { className: "flex items-center gap-1 shrink-0", children: [
        /* @__PURE__ */ jsx("button", { className: "btn-icon", onClick: toggleFindPanel, title: "查找当前文件，快捷键 Ctrl+F；替换 Ctrl+H", disabled: !file, children: /* @__PURE__ */ jsx(Search, { size: 15 }) }),
        /* @__PURE__ */ jsx("span", { className: "mx-1 h-4 w-px bg-border-light dark:bg-border-dark" }),
        /* @__PURE__ */ jsx("button", { className: "btn-icon", onClick: () => applyEditHistory(-1), disabled: !file || !editHistoryState.canUndo, title: "\u64A4\u9500", children: /* @__PURE__ */ jsx(Undo2, { size: 15 }) }),
        /* @__PURE__ */ jsx("button", { className: "btn-icon", onClick: () => applyEditHistory(1), disabled: !file || !editHistoryState.canRedo, title: "\u91CD\u505A", children: /* @__PURE__ */ jsx(Redo2, { size: 15 }) }),
        /* @__PURE__ */ jsx("button", { className: "btn-icon", onClick: () => {
          refreshVersions();
          setHistoryOpen((value) => !value);
        }, disabled: !file, title: "\u5386\u53F2\u7248\u672C", children: /* @__PURE__ */ jsx(History, { size: 15 }) }),
        /* @__PURE__ */ jsx("button", { className: "btn-icon", onClick: printCurrentFilePreview, disabled: !file, title: "打印预览", children: /* @__PURE__ */ jsx(Printer, { size: 15 }) }),
        /* @__PURE__ */ jsx("span", { className: "mx-1 h-4 w-px bg-border-light dark:bg-border-dark" }),
        /* @__PURE__ */ jsx("button", { className: "btn-icon", onClick: () => {
          setViewMode("edit");
          setPreviewEditing(false);
          setPreviewInlineEditLine(null);
        }, disabled: !file, title: "\u7F16\u8F91", children: /* @__PURE__ */ jsx(Edit3, { size: 15 }) }),
        /* @__PURE__ */ jsx("button", { className: "btn-icon", onClick: enterBothMode, disabled: !file, title: "\u7F16\u8F91\u548C\u9884\u89C8", children: /* @__PURE__ */ jsx(Columns, { size: 15 }) }),
        /* @__PURE__ */ jsx("button", { className: "btn-icon", onClick: () => {
          setViewMode("preview");
          setPreviewEditing(false);
          setPreviewInlineEditLine(null);
        }, disabled: !file, title: "\u9884\u89C8", children: /* @__PURE__ */ jsx(Eye, { size: 15 }) }),
        renderMoreMenu()
      ] })
    ] });
  };
  const renderToolbar = () => {
    const tabs = [
      { key: "quick", label: "常用" },
      { key: "paragraph", label: "段落" },
      { key: "font", label: "字体" },
      { key: "color", label: "颜色" },
      { key: "insert", label: "插入" },
      { key: "emoji", label: "表情库" },
      { key: "code", label: "代码库" },
      { key: "ai", label: "AI" }
    ];
    const tabClass = (key) => `editor-toolbar-tab ${toolbarTab === key ? "is-active" : ""}`;
    const activeEmojiGroup = emojiGroups.find((group) => group.label === emojiCategory) || emojiGroups[0];
    return (
      <div className="editor-toolbar" onMouseDownCapture={(event) => { if (viewMode === "preview" && !previewFullscreen) rememberPreviewSelectionRange(true); if (event.target?.closest?.("button")) event.preventDefault(); }}>
        <div className="editor-toolbar-tabs">
          {tabs.map((tab) => (
            <button key={tab.key} type="button" className={tabClass(tab.key)} onClick={() => setToolbarTab(tab.key)}>{tab.label}</button>
          ))}
        </div>
        <div className="editor-toolbar-content">
          {toolbarTab === "quick" && (
            <>
              <button type="button" className="editor-tool-btn" onClick={() => wrapToolbarSelection("**", "**", "加粗文本")} title="加粗"><Bold size={14} /></button>
              <button type="button" className="editor-tool-btn" onClick={() => wrapToolbarSelection("*", "*", "斜体文本")} title="斜体"><Italic size={14} /></button>
              <button type="button" className="editor-tool-btn" onClick={() => applyToolbarStyle("decor", "underline", "下划线文本")} title="下划线"><Underline size={14} /></button>
              <button type="button" className="editor-tool-btn" onClick={() => wrapToolbarSelection("~~", "~~", "删除线文本")} title="删除线"><Strikethrough size={14} /></button>
              <span className="editor-toolbar-separator" />
              <button type="button" className="editor-tool-btn" onClick={() => prefixToolbarLines("# ", "一级标题")} title="一级标题"><Heading1 size={15} /></button>
              <button type="button" className="editor-tool-btn" onClick={() => prefixToolbarLines("- ", "列表项")} title="无序列表"><List size={15} /></button>
              <button type="button" className="editor-tool-btn" onClick={() => insertLink()} title="插入链接"><Link size={15} /></button>
              <button type="button" className="editor-tool-btn" onClick={() => insertBlock(makeTable(3, 3))} title="表格"><Table size={15} /></button>
              <button type="button" className="editor-tool-btn" onClick={clearToolbarFormatting} title="清除格式"><Eraser size={15} /></button>
              <button type="button" className={`editor-tool-btn ${formatPainter ? "is-active" : ""}`} onClick={handleFormatPainterClick} onDoubleClick={handleFormatPainterDoubleClick} title={formatPainter ? formatPainter.locked ? "格式刷已锁定，点击取消" : "格式刷已开启，点击取消" : "格式刷"}><PaintBucket size={15} /></button>
              <span className="editor-toolbar-separator" />
              <button type="button" className="editor-tool-btn" onClick={() => void runAiAction("proofread")} disabled={Boolean(aiBusy)} title="智能校对"><Wand2 size={15} /></button>
              <button type="button" className="editor-tool-btn" onClick={() => void runAiAction("translate")} disabled={Boolean(aiBusy)} title="智能翻译"><Languages size={15} /></button>
              <button type="button" className="editor-tool-btn" onClick={() => void runAiAction("continue")} disabled={Boolean(aiBusy)} title="智能续写"><Sparkles size={15} /></button>
              <button type="button" className="editor-tool-btn" onClick={() => void runAiAction("contract-template")} disabled={Boolean(aiBusy)} title="AI 合同模板"><Clipboard size={15} /></button>
              <button type="button" className="editor-tool-btn" onClick={() => void runAiAction("summary")} disabled={Boolean(aiBusy)} title="AI 摘要"><MessageSquare size={15} /></button>
            </>
          )}
          {toolbarTab === "paragraph" && (
            <>
              <button type="button" className="editor-tool-btn" onClick={() => prefixToolbarLines("# ", "一级标题")} title="一级标题"><Heading1 size={15} /></button>
              <button type="button" className="editor-tool-btn" onClick={() => prefixToolbarLines("## ", "二级标题")} title="二级标题"><Heading2 size={15} /></button>
              <button type="button" className="editor-tool-btn" onClick={() => prefixToolbarLines("### ", "三级标题")} title="三级标题"><Heading3 size={15} /></button>
              <button type="button" className="editor-tool-btn" onClick={() => prefixToolbarLines("> ", "引用内容")} title="引用"><Quote size={15} /></button>
              <span className="editor-toolbar-separator" />
              <button type="button" className="editor-tool-btn" onClick={() => prefixToolbarLines("- ", "列表项")} title="无序列表"><List size={15} /></button>
              <button type="button" className="editor-tool-btn" onClick={() => prefixToolbarLines("1. ", "列表项")} title="有序列表"><ListOrdered size={15} /></button>
              <button type="button" className="editor-tool-btn" onClick={() => prefixToolbarLines("- [ ] ", "待办事项")} title="待办事项"><CheckSquare size={15} /></button>
              <span className="editor-toolbar-separator" />
              <button type="button" className="editor-tool-btn" onClick={() => applyToolbarStyle("align", "left", "左对齐文本")} title="左对齐"><AlignLeft size={15} /></button>
              <button type="button" className="editor-tool-btn" onClick={() => applyToolbarStyle("align", "center", "居中文本")} title="居中"><AlignCenter size={15} /></button>
              <button type="button" className="editor-tool-btn" onClick={() => applyToolbarStyle("align", "right", "右对齐文本")} title="右对齐"><AlignRight size={15} /></button>
              <button type="button" className="editor-tool-btn" onClick={() => applyToolbarStyle("align", "justify", "两端对齐文本")} title="两端对齐"><AlignJustify size={15} /></button>
            </>
          )}
          {toolbarTab === "font" && (
            <>
              <button type="button" className="editor-tool-btn" onClick={() => wrapToolbarSelection("**", "**", "加粗文本")} title="加粗"><Bold size={14} /></button>
              <button type="button" className="editor-tool-btn" onClick={() => wrapToolbarSelection("*", "*", "斜体文本")} title="斜体"><Italic size={14} /></button>
              <button type="button" className="editor-tool-btn" onClick={() => applyToolbarStyle("decor", "underline", "下划线文本")} title="下划线"><Underline size={14} /></button>
              <button type="button" className="editor-tool-btn" onClick={() => wrapToolbarSelection("~~", "~~", "删除线文本")} title="删除线"><Strikethrough size={14} /></button>
              <button type="button" className="editor-tool-btn" onClick={() => wrapToolbarSelection("`", "`", "code")} title="行内代码"><Code2 size={14} /></button>
              <span className="editor-toolbar-separator" />
              <button type="button" className="editor-tool-chip" onClick={() => applyToolbarStyle("font", "sans", "无衬线文本")} title="无衬线字体"><Type size={13} />Sans</button>
              <button type="button" className="editor-tool-chip" onClick={() => applyToolbarStyle("font", "serif", "衬线文本")} title="衬线字体">Serif</button>
              <button type="button" className="editor-tool-chip" onClick={() => applyToolbarStyle("font", "mono", "等宽文本")} title="等宽字体">Mono</button>
              <button type="button" className="editor-tool-chip" onClick={() => applyToolbarStyle("font", "kai", "楷体文本")} title="楷体">楷体</button>
              <button type="button" className="editor-tool-chip" onClick={() => applyToolbarStyle("font", "yahei", "微软雅黑文本")} title="微软雅黑">雅黑</button>
              <button type="button" className="editor-tool-chip" onClick={() => applyToolbarStyle("font", "song", "宋体文本")} title="宋体">宋体</button>
              <button type="button" className="editor-tool-chip" onClick={() => applyToolbarStyle("font", "hei", "黑体文本")} title="黑体">黑体</button>
              <span className="editor-toolbar-separator" />
              <button type="button" className="editor-tool-chip" onClick={() => applyToolbarStyle("size", "xs", "更小文本")} title="更小字号">A--</button>
              <button type="button" className="editor-tool-chip" onClick={() => applyToolbarStyle("size", "sm", "小字文本")} title="小字号">A-</button>
              <button type="button" className="editor-tool-chip" onClick={() => applyToolbarStyle("size", "base", "正常字号")} title="正常字号">A</button>
              <button type="button" className="editor-tool-chip" onClick={() => applyToolbarStyle("size", "lg", "稍大文本")} title="稍大字号">A+</button>
              <button type="button" className="editor-tool-chip" onClick={() => applyToolbarStyle("size", "xl", "大字文本")} title="大字号">A++</button>
              <button type="button" className="editor-tool-chip" onClick={() => applyToolbarStyle("size", "2xl", "超大字文本")} title="超大字号">2XL</button>
              <button type="button" className="editor-tool-chip" onClick={() => applyToolbarStyle("size", "3xl", "醒目大字")} title="醒目大字">3XL</button>
              <button type="button" className="editor-tool-chip" onClick={() => applyToolbarStyle("size", "4xl", "标题大字")} title="标题大字">4XL</button>
            </>
          )}
          {toolbarTab === "color" && (
            <>
              <span className="editor-toolbar-label">文字</span>
              <div className="editor-tool-palette" title="文字颜色">
                {fontColorChoices.filter((color) => !color.custom).map((color) => <button key={`font-${color.token}`} type="button" className="editor-tool-color" style={{ backgroundColor: color.value }} onClick={() => applyToolbarColor("color", color)} title={`文字颜色 ${color.label}`} />)}
                <button type="button" className="editor-tool-chip" onClick={() => applyToolbarColor("color", fontColorChoices[fontColorChoices.length - 1])} title="自定义文字颜色">自定义</button>
              </div>
              <span className="editor-toolbar-separator" />
              <span className="editor-toolbar-label">背景</span>
              <div className="editor-tool-palette" title="背景颜色">
                {backgroundColorChoices.filter((color) => !color.custom).map((color) => <button key={`bg-${color.token}`} type="button" className="editor-tool-color" style={{ backgroundColor: color.value }} onClick={() => applyToolbarColor("bg", color)} title={`背景颜色 ${color.label}`} />)}
                <button type="button" className="editor-tool-btn" onClick={() => applyToolbarColor("bg", backgroundColorChoices[backgroundColorChoices.length - 1])} title="自定义背景颜色"><Highlighter size={14} /></button>
              </div>
              <button type="button" className="editor-tool-btn" onClick={clearToolbarFormatting} title="清除格式"><Eraser size={15} /></button>
            </>
          )}
          {toolbarTab === "insert" && (
            <>
              <button type="button" className="editor-tool-btn" onClick={() => insertLink()} title="插入链接"><Link size={15} /></button>
              <button type="button" className="editor-tool-btn" onClick={() => openImagePicker()} title="选择本地图片"><ImageIcon size={15} /></button>
              <button type="button" className="editor-tool-btn" onClick={() => openFilePicker()} title="选择本地文件附件"><Paperclip size={15} /></button>
              <button type="button" className="editor-tool-btn" onClick={() => insertBlock(makeTable(3, 3))} title="插入表格"><Table size={15} /></button>
              <button type="button" className="editor-tool-btn" onClick={() => insertBlock("---")} title="插入分隔线"><Minus size={15} /></button>
              <span className="editor-toolbar-separator" />
              <button type="button" className="editor-tool-chip" onClick={() => setToolbarTab("emoji")} title="打开表情库"><SmilePlus size={14} />表情库</button>
              <button type="button" className="editor-tool-chip" onClick={() => setToolbarTab("code")} title="打开代码库"><Code2 size={14} />代码库</button>
            </>
          )}
          {toolbarTab === "emoji" && (
            <>
              <SmilePlus size={15} className="text-primary-500" />
              <div className="editor-emoji-picker">
                <div className="editor-emoji-categories">
                  {emojiGroups.map((group) => <button key={group.label} type="button" className={`editor-emoji-tab ${emojiCategory === group.label ? "is-active" : ""}`} onClick={() => setEmojiCategory(group.label)}>{group.label}</button>)}
                </div>
                <div className="editor-emoji-grid">
                  {activeEmojiGroup.items.map((emoji) => <button key={emoji} type="button" className="editor-emoji-btn" onClick={() => insertToolbarText(emoji)} title={`插入 ${emoji}`}>{emoji}</button>)}
                </div>
              </div>
            </>
          )}
          {toolbarTab === "code" && (
            <>
              <Code2 size={15} className="text-primary-500" />
              <span className="editor-toolbar-label">展示颜色</span>
              {codeThemeChoices.map((choice) => <button key={choice.key} type="button" className={`editor-tool-chip ${codeTheme === choice.key ? "is-active" : ""}`} onClick={() => setCodeTheme(choice.key)}>{choice.label}</button>)}
              <span className="editor-toolbar-separator" />
              <span className="editor-toolbar-label">展示风格</span>
              {codeStyleChoices.map((choice) => <button key={choice.key} type="button" className={`editor-tool-chip ${codeStyle === choice.key ? "is-active" : ""}`} onClick={() => setCodeStyle(choice.key)}>{choice.label}</button>)}
              <span className="editor-toolbar-separator" />
              <button type="button" className="editor-tool-chip" onClick={() => insertBlock("```js\nconsole.log('Hello king-wiki')\n```")} title="插入示例代码块"><Code2 size={14} />代码块</button>
            </>
          )}
          {toolbarTab === "ai" && (
            <>
              <button type="button" className="editor-tool-chip" onClick={() => void runAiAction("proofread")} disabled={Boolean(aiBusy)} title="智能校对"><Wand2 size={15} />校对</button>
              <button type="button" className="editor-tool-chip" onClick={() => void runAiAction("translate")} disabled={Boolean(aiBusy)} title="智能翻译"><Languages size={15} />翻译</button>
              <button type="button" className="editor-tool-chip" onClick={() => void runAiAction("continue")} disabled={Boolean(aiBusy)} title="智能续写"><Sparkles size={15} />续写</button>
              <button type="button" className="editor-tool-chip" onClick={() => void runAiAction("contract-template")} disabled={Boolean(aiBusy)} title="AI 合同模板"><Clipboard size={15} />合同</button>
              <button type="button" className="editor-tool-chip" onClick={() => void runAiAction("summary")} disabled={Boolean(aiBusy)} title="AI 摘要"><MessageSquare size={15} />摘要</button>
              <button type="button" className="editor-tool-chip" onClick={() => void runAiAction("outline")} disabled={Boolean(aiBusy)} title="AI 提纲"><ListTree size={15} />提纲</button>
              <button type="button" className="editor-tool-chip" onClick={() => void runAiAction("mindmap")} disabled={Boolean(aiBusy)} title="AI 脑图"><ListTree size={15} />脑图</button>
              <button type="button" className="editor-tool-chip" onClick={() => void runAiAction("todo")} disabled={Boolean(aiBusy)} title="AI 待办"><CheckSquare size={15} />待办</button>
              <button type="button" className="editor-tool-chip" onClick={() => void runAiAction("rewrite-polish")} disabled={Boolean(aiBusy)} title="AI 润色"><Type size={15} />润色</button>
              <button type="button" className="editor-tool-chip" onClick={() => void runAiAction("explain-term")} disabled={Boolean(aiBusy)} title="AI 名词解释"><MessageSquare size={15} />名词解释</button>
              <button type="button" className="editor-tool-chip" onClick={() => void runAiAction("explain")} disabled={Boolean(aiBusy)} title="AI 解释"><MessageSquare size={15} />解释选中</button>
              <div className="ml-2 flex min-w-[260px] max-w-xl flex-1 items-center gap-2 rounded-xl border border-border-light bg-white px-2 py-1 dark:border-border-dark dark:bg-surface-dark-alt">
                <Sparkles size={15} className="shrink-0 text-primary-500" />
                <input className="min-w-0 flex-1 bg-transparent text-xs text-text-light outline-none placeholder:text-text-light-secondary dark:text-text-dark dark:placeholder:text-text-dark-secondary" value={aiQuickPrompt} onChange={(event) => setAiQuickPrompt(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); void submitAiQuickPrompt(); } }} placeholder="输入 AI 指令，按 Enter 生成" disabled={Boolean(aiBusy)} />
                <button type="button" className="editor-tool-chip" onClick={() => void submitAiQuickPrompt()} disabled={Boolean(aiBusy || !aiQuickPrompt.trim())}>生成</button>
              </div>
            </>
          )}
          <span className="ml-2 text-xs text-text-light-secondary dark:text-text-dark-secondary">{aiBusy ? "智能助手正在处理..." : editorMessage}</span>
        </div>
      </div>
    );
  };
  const renderPreviewRawEditor = () => previewRawEditor && /* @__PURE__ */ jsx("div", { className: "preview-raw-editor-backdrop", onMouseDown: (event) => event.stopPropagation(), children: /* @__PURE__ */ jsxs("div", { className: "preview-raw-editor", children: [
    /* @__PURE__ */ jsxs("div", { className: "preview-raw-editor-header", children: [
      /* @__PURE__ */ jsxs("div", { children: [
        /* @__PURE__ */ jsx("div", { className: "preview-raw-editor-title", children: previewRawEditor.type === "table" ? "编辑表格 Markdown" : "编辑代码 / 流程图" }),
        /* @__PURE__ */ jsx("div", { className: "preview-raw-editor-subtitle", children: "修改源码后点击保存，Esc 取消，Ctrl+S 保存。" })
      ] }),
      /* @__PURE__ */ jsx("button", { type: "button", className: "btn-icon", onClick: () => { previewRawDraftRef.current = null; setPreviewRawEditor(null); setPreviewRawText(""); }, title: "关闭", children: /* @__PURE__ */ jsx(X, { size: 16 }) })
    ] }),
    /* @__PURE__ */ jsx("textarea", { ref: previewRawTextareaRef, className: "preview-raw-editor-textarea", value: previewRawText, onChange: (event) => setPreviewRawText(event.target.value), onKeyDown: (event) => {
      if (event.key === "Escape") { event.preventDefault(); previewRawDraftRef.current = null; setPreviewRawEditor(null); setPreviewRawText(""); }
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "s") { event.preventDefault(); commitPreviewRawText(true); }
    }, spellCheck: false }),
    /* @__PURE__ */ jsxs("div", { className: "preview-raw-editor-footer", children: [
      /* @__PURE__ */ jsx("span", { children: "直接编辑当前块的 Markdown 源码。" }),
      /* @__PURE__ */ jsxs("div", { className: "flex items-center gap-2", children: [
        /* @__PURE__ */ jsx("button", { type: "button", className: "btn-ghost", onClick: () => { previewRawDraftRef.current = null; setPreviewRawEditor(null); setPreviewRawText(""); }, children: "取消" }),
        /* @__PURE__ */ jsx("button", { type: "button", className: "btn-primary", onClick: () => commitPreviewRawText(false), children: "保存" })
      ] })
    ] })
  ] }) });
  const commitPreviewRawText = (saveAfterCommit = false) => {
    if (!previewRawEditor?.range) return editContent;
    const scrollSnapshot = capturePreviewScrollSnapshot();
    const markdown = String(previewRawText || "").replace(/\r\n?/g, "\n");
    const next = `${editContent.slice(0, previewRawEditor.range.start)}${markdown}${editContent.slice(previewRawEditor.range.end)}`;
    if (next !== editContent) handleContentChange(next);
    previewRawDraftRef.current = null;
    setPreviewRawEditor(null);
    setPreviewRawText("");
    queuePreviewScrollRestore(scrollSnapshot);
    if (saveAfterCommit) void doSave(next);
    return next;
  };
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
        /* @__PURE__ */ jsxs("button", { type: "button", className: "editor-context-menu-chip", onPointerDown: (event) => runMenuAction(event, addWikiLink), children: [
          /* @__PURE__ */ jsx(Brackets, { size: 13 }),
          "双链"
        ] }),
        /* @__PURE__ */ jsxs("button", { type: "button", className: "editor-context-menu-chip", onPointerDown: (event) => runMenuAction(event, addQuickTag), children: [
          /* @__PURE__ */ jsx(Hash, { size: 13 }),
          "标签"
        ] }),
        /* @__PURE__ */ jsxs("button", { type: "button", className: "editor-context-menu-chip", onPointerDown: (event) => runMenuAction(event, addComment), children: [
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
        /* @__PURE__ */ jsxs("button", { type: "button", className: "editor-context-menu-ai-card", onMouseDown: (event) => runMenuAction(event, () => runContextAiAction("continue")), disabled: Boolean(aiBusy), children: [
          /* @__PURE__ */ jsx("span", { className: "editor-context-menu-primary-text", children: "\u7EED\u5199" }),
          /* @__PURE__ */ jsx("small", { children: "\u63A5\u7740\u8FD9\u6BB5\u5199" })
        ] }),
        /* @__PURE__ */ jsxs("button", { type: "button", className: "editor-context-menu-ai-card", onMouseDown: (event) => runMenuAction(event, () => runContextAiAction("translate")), disabled: !hasSelection || Boolean(aiBusy), children: [
          /* @__PURE__ */ jsx("span", { className: "editor-context-menu-primary-text", children: "\u7FFB\u8BD1\u9009\u4E2D" }),
          /* @__PURE__ */ jsx("small", { children: "\u53EA\u66FF\u6362\u9009\u4E2D\u6587\u5B57" })
        ] }),
        /* @__PURE__ */ jsxs("button", { type: "button", className: "editor-context-menu-ai-card", onMouseDown: (event) => runMenuAction(event, () => runContextAiAction("rewrite-polish")), disabled: !hasSelection || Boolean(aiBusy), children: [
          /* @__PURE__ */ jsx("span", { className: "editor-context-menu-primary-text", children: "\u6DA6\u8272\u9009\u4E2D" }),
          /* @__PURE__ */ jsx("small", { children: "\u53EA\u6539\u5199\u9009\u4E2D\u6587\u5B57" })
        ] }),
        /* @__PURE__ */ jsxs("button", { type: "button", className: "editor-context-menu-ai-card", onMouseDown: (event) => runMenuAction(event, () => runContextAiAction("explain-term")), disabled: !hasSelection || Boolean(aiBusy), children: [
          /* @__PURE__ */ jsx("span", { className: "editor-context-menu-primary-text", children: "\u89E3\u91CA\u540D\u8BCD" }),
          /* @__PURE__ */ jsx("small", { children: "\u9002\u5408\u9009\u4E2D\u4E00\u4E2A\u672F\u8BED" })
        ] }),
        /* @__PURE__ */ jsxs("button", { type: "button", className: "editor-context-menu-ai-card", onMouseDown: (event) => runMenuAction(event, () => runContextAiAction("explain")), disabled: !hasSelection || Boolean(aiBusy), children: [
          /* @__PURE__ */ jsx("span", { className: "editor-context-menu-primary-text", children: "\u89E3\u91CA\u9009\u4E2D" }),
          /* @__PURE__ */ jsx("small", { children: "\u4E0D\u5904\u7406\u5168\u6587" })
        ] }),
        /* @__PURE__ */ jsxs("button", { type: "button", className: "editor-context-menu-ai-card", onMouseDown: (event) => runMenuAction(event, () => runContextAiAction("ask")), disabled: !hasSelection || Boolean(aiBusy), children: [
          /* @__PURE__ */ jsx("span", { className: "editor-context-menu-primary-text", children: "\u63D0\u95EE" }),
          /* @__PURE__ */ jsx("small", { children: "\u5BF9\u9009\u4E2D\u5185\u5BB9\u8FFD\u95EE" })
        ] })
      ] })
    ] });
    return createPortal(menu, document.body);
  };
  const renderSlashMenu = () => createPortal(/* @__PURE__ */ jsxs(Fragment, { children: [
    slashOpen && /* @__PURE__ */ jsxs("div", { className: "slash-menu", style: slashPosition || void 0, children: [
      /* @__PURE__ */ jsxs("div", { className: "slash-menu-header", children: [
        /* @__PURE__ */ jsx("span", { children: "\u63D2\u5165\u5185\u5BB9" }),
        /* @__PURE__ */ jsx("span", { children: "\u5DE6/\u53F3\u5207\u6362\u5206\u7C7B\u548C\u547D\u4EE4 \u00B7 \u4E0A/\u4E0B\u9009\u62E9 \u00B7 Enter \u63D2\u5165 \u00B7 Esc \u5173\u95ED" })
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
      /* @__PURE__ */ jsx("div", { className: "slash-menu-footer", children: "\u76F4\u63A5\u8F93\u5165\u5173\u952E\u8BCD\u641C\u7D22\uFF1B\u5DE6/\u53F3\u5207\u6362\u533A\u57DF\uFF0C\u4E0A/\u4E0B\u5728\u5F53\u524D\u533A\u57DF\u79FB\u52A8\u3002" })
    ] }),
    tablePickerOpen && /* @__PURE__ */ jsx("div", { className: "table-picker", style: slashPosition || void 0, children: /* @__PURE__ */ jsx("div", { className: "grid grid-cols-6 gap-1", children: Array.from({ length: 36 }, (_, index) => {
      const rows = Math.floor(index / 6) + 1;
      const cols = index % 6 + 1;
      return /* @__PURE__ */ jsx("button", { className: "table-picker-cell", onMouseDown: (event) => {
        event.preventDefault();
        insertTableFromPicker(rows, cols);
      }, title: `${rows} \u884C \xD7 ${cols} \u5217` }, `${rows}-${cols}`);
    }) }) })
  ] }), document.body);
  const renderHistoryPanel = () => historyOpen && /* @__PURE__ */ jsxs("div", { className: "history-panel", children: [
    /* @__PURE__ */ jsxs("div", { className: "flex items-center justify-between border-b border-border-light dark:border-border-dark px-3 py-2", children: [
      /* @__PURE__ */ jsxs("div", { children: [
        /* @__PURE__ */ jsx("div", { className: "text-sm font-semibold", children: "历史版本" }),
        /* @__PURE__ */ jsx("div", { className: "text-[11px] text-text-light-secondary dark:text-text-dark-secondary", children: "红色为该版本中将被移除的内容，绿色为当前新增内容。" })
      ] }),
      /* @__PURE__ */ jsx("button", { className: "btn-icon", onClick: () => setHistoryOpen(false), children: /* @__PURE__ */ jsx(X, { size: 14 }) })
    ] }),
    /* @__PURE__ */ jsx("div", { className: "min-h-0 flex-1 overflow-auto p-3 text-xs", children: versions.length ? versions.map((version, index) => {
      const diffRows = buildHistoryLineDiff(version.content, editContent);
      const summary = summarizeHistoryDiff(version.content, editContent);
      const versionNumber = versions.length - index;
      const isCurrentVersion = version.content === editContent;
      const versionNote = normalizeHistoryLabel(version.label);
      return /* @__PURE__ */ jsxs("div", { className: "mb-3 overflow-hidden rounded-xl border border-border-light dark:border-border-dark bg-white dark:bg-surface-dark", children: [
        /* @__PURE__ */ jsxs("div", { className: "flex items-start justify-between gap-3 border-b border-border-light bg-surface-light-alt px-3 py-2 dark:border-border-dark dark:bg-surface-dark-alt", children: [
          /* @__PURE__ */ jsxs("div", { children: [
            /* @__PURE__ */ jsx("div", { className: "font-medium", children: formatHistoryVersionTitle(versionNumber, isCurrentVersion) }),
            /* @__PURE__ */ jsx("div", { className: "mt-0.5 text-[11px] text-text-light-secondary dark:text-text-dark-secondary", children: formatVersionTime(version.createdAt) }),
            versionNote && /* @__PURE__ */ jsx("div", { className: "mt-1 text-[11px] text-text-light-secondary dark:text-text-dark-secondary", children: versionNote })
          ] }),
          /* @__PURE__ */ jsxs("div", { className: "flex shrink-0 items-center gap-2", children: [
            /* @__PURE__ */ jsxs("span", { className: "diff-badge diff-badge-added", children: ["+", summary.added] }),
            /* @__PURE__ */ jsxs("span", { className: "diff-badge diff-badge-removed", children: ["-", summary.removed] }),
            /* @__PURE__ */ jsx("button", { className: "btn-ghost", onClick: () => void rollbackToVersion(version), children: "恢复" })
          ] })
        ] }),
        /* @__PURE__ */ jsx("div", { className: "max-h-[52vh] overflow-auto bg-white font-mono text-[11px] leading-relaxed dark:bg-gray-950", children: diffRows.map((row, index) => /* @__PURE__ */ jsxs("div", { className: `diff-line diff-line-${row.type}`, children: [
          /* @__PURE__ */ jsx("span", { className: "diff-prefix", children: row.type === "added" ? "+" : row.type === "removed" ? "-" : " " }),
          /* @__PURE__ */ jsx("code", { className: "whitespace-pre", children: row.text })
        ] }, index)) })
      ] }, version.id);
    }) : /* @__PURE__ */ jsx("div", { className: "p-6 text-center text-text-light-secondary dark:text-text-dark-secondary", children: "暂无历史版本" }) })
  ] });
  const renderLinkDialog = () => linkDialog && /* @__PURE__ */ jsx("div", { className: "ai-continue-backdrop", onMouseDown: (event) => {
    if (event.target === event.currentTarget) closeLinkDialog();
  }, children: /* @__PURE__ */ jsxs("div", { className: "ai-continue-dialog", onMouseDown: (event) => event.stopPropagation(), children: [
    /* @__PURE__ */ jsxs("div", { className: "ai-continue-header", children: [
      /* @__PURE__ */ jsxs("div", { children: [
        /* @__PURE__ */ jsx("div", { className: "text-sm font-semibold", children: "插入链接" }),
        /* @__PURE__ */ jsx("div", { className: "text-xs text-text-light-secondary dark:text-text-dark-secondary", children: "填写链接地址和显示文字，确认后插入到当前位置。" })
      ] }),
    ] }),
    /* @__PURE__ */ jsxs("label", { className: "block text-xs text-text-light-secondary dark:text-text-dark-secondary", children: ["链接地址", /* @__PURE__ */ jsx("input", { className: "input-base mt-1", value: linkDialog.href, onChange: (event) => setLinkDialog({ ...linkDialog, href: event.target.value }), onKeyDown: (event) => { if (event.key === "Enter") submitLinkDialog(); if (event.key === "Escape") closeLinkDialog(); }, autoFocus: true })] }),
    /* @__PURE__ */ jsxs("label", { className: "block text-xs text-text-light-secondary dark:text-text-dark-secondary", children: ["显示文字", /* @__PURE__ */ jsx("input", { className: "input-base mt-1", value: linkDialog.text, onChange: (event) => setLinkDialog({ ...linkDialog, text: event.target.value }), onKeyDown: (event) => { if (event.key === "Enter") submitLinkDialog(); if (event.key === "Escape") closeLinkDialog(); } })] }),
    /* @__PURE__ */ jsxs("div", { className: "ai-continue-actions", children: [
      /* @__PURE__ */ jsx("span", { children: "Enter 确认 · Esc 取消" }),
      /* @__PURE__ */ jsxs("div", { className: "flex items-center gap-2", children: [
        /* @__PURE__ */ jsx("button", { type: "button", className: "btn-ghost", onClick: closeLinkDialog, children: "取消" }),
        /* @__PURE__ */ jsx("button", { type: "button", className: "btn-primary", onClick: submitLinkDialog, children: "插入链接" })
      ] })
    ] })
  ] }) });
  const renderCommentDialog = () => commentDialog && /* @__PURE__ */ jsx("div", { className: "ai-continue-backdrop comment-dialog-backdrop", onMouseDown: (event) => {
    if (event.target === event.currentTarget) closeCommentDialog();
  }, children: /* @__PURE__ */ jsxs("div", { className: "ai-continue-dialog comment-dialog", onMouseDown: (event) => event.stopPropagation(), children: [
    /* @__PURE__ */ jsxs("div", { className: "ai-continue-header", children: [
      /* @__PURE__ */ jsxs("div", { children: [
        /* @__PURE__ */ jsx("div", { className: "text-sm font-semibold", children: "\u6dfb\u52a0\u6279\u6ce8" }),
        /* @__PURE__ */ jsx("div", { className: "text-xs text-text-light-secondary dark:text-text-dark-secondary", children: "\u586b\u5199\u6279\u6ce8\u5185\u5bb9\uff0c\u5e76\u9009\u62e9\u6279\u6ce8\u989c\u8272" })
      ] }),
      /* @__PURE__ */ jsx("button", { type: "button", className: "btn-icon", onClick: closeCommentDialog, title: "\u5173\u95ed", children: /* @__PURE__ */ jsx(X, { size: 16 }) })
    ] }),
    /* @__PURE__ */ jsxs("label", { className: "block text-xs text-text-light-secondary dark:text-text-dark-secondary", children: ["\u6279\u6ce8\u5185\u5bb9", /* @__PURE__ */ jsx("textarea", { className: "ai-continue-input mt-1 min-h-28", value: commentDialog.comment, onChange: (event) => setCommentDialog({ ...commentDialog, comment: event.target.value }), onKeyDown: (event) => { if (event.key === "Escape") closeCommentDialog(); if ((event.ctrlKey || event.metaKey) && event.key === "Enter") submitCommentDialog(); }, placeholder: "\u8f93\u5165\u6279\u6ce8\u5185\u5bb9...", autoFocus: true })] }),
    /* @__PURE__ */ jsxs("div", { className: "space-y-2", children: [
      /* @__PURE__ */ jsx("div", { className: "text-xs text-text-light-secondary dark:text-text-dark-secondary", children: "\u6279\u6ce8\u989c\u8272" }),
      /* @__PURE__ */ jsx("div", { className: "flex flex-wrap gap-2", children: commentColorChoices.map((color) => /* @__PURE__ */ jsxs("button", { type: "button", className: `comment-color-choice ${commentDialog.color === color.token ? "is-active" : ""}`, onClick: () => setCommentDialog({ ...commentDialog, color: color.token }), children: [
        /* @__PURE__ */ jsx("span", { className: "comment-color-dot", style: { backgroundColor: color.value } }),
        /* @__PURE__ */ jsx("span", { children: color.label })
      ] }, color.token)) })
    ] }),
    /* @__PURE__ */ jsxs("div", { className: "comment-selected-text", children: [
      /* @__PURE__ */ jsx("span", { className: "text-text-light-secondary dark:text-text-dark-secondary", children: "\u6279\u6ce8\u6587\u672c\uff1a" }),
      /* @__PURE__ */ jsx("span", { className: "ml-1", children: commentDialog.text })
    ] }),
    /* @__PURE__ */ jsxs("div", { className: "ai-continue-actions", children: [
      /* @__PURE__ */ jsx("span", { children: "Ctrl + Enter \u63d0\u4ea4" }),
      /* @__PURE__ */ jsxs("div", { className: "flex items-center gap-2", children: [
        /* @__PURE__ */ jsx("button", { type: "button", className: "btn-ghost", onClick: closeCommentDialog, children: "\u53d6\u6d88" }),
        /* @__PURE__ */ jsx("button", { type: "button", className: "btn-primary", onClick: submitCommentDialog, children: "\u6dfb\u52a0\u6279\u6ce8" })
      ] })
    ] })
  ] }) });
  const renderAiPromptDialog = () => aiPromptDialog && /* @__PURE__ */ jsx("div", { className: "ai-continue-backdrop", onMouseDown: (event) => {
    if (event.target === event.currentTarget) closeAiPromptDialog();
  }, children: /* @__PURE__ */ jsxs("div", { className: "ai-continue-dialog", onMouseDown: (event) => event.stopPropagation(), children: [
    /* @__PURE__ */ jsxs("div", { className: "ai-continue-header", children: [
      /* @__PURE__ */ jsxs("div", { children: [
        /* @__PURE__ */ jsx("div", { className: "text-sm font-semibold", children: aiPromptDialog.action === "ask" ? "AI 提问" : "AI 自定义生成" }),
        /* @__PURE__ */ jsx("div", { className: "text-xs text-text-light-secondary dark:text-text-dark-secondary", children: aiPromptDialog.action === "ask" ? "输入你的问题，AI 会结合当前选中的文字回答。" : "输入生成要求；如果选中了文字，AI 会把它作为参考。" })
      ] }),
      /* @__PURE__ */ jsx("button", { type: "button", className: "btn-icon", onClick: closeAiPromptDialog, disabled: Boolean(aiBusy), title: "关闭", children: /* @__PURE__ */ jsx(X, { size: 16 }) })
    ] }),
    /* @__PURE__ */ jsx("textarea", { ref: aiContinueInputRef, className: "ai-continue-input", value: aiPromptInstruction, onChange: (event) => setAiPromptInstruction(event.target.value), onKeyDown: (event) => {
      if (event.key === "Escape") { event.preventDefault(); closeAiPromptDialog(); }
      if ((event.ctrlKey || event.metaKey) && event.key === "Enter") { event.preventDefault(); void submitAiPromptDialog(); }
    }, placeholder: aiPromptDialog.action === "ask" ? "例如：这段话是什么意思？有什么要点？" : "例如：写一份通知、合同条款、总结、计划或邮件", autoFocus: true }),
    /* @__PURE__ */ jsxs("div", { className: "ai-continue-actions", children: [
      /* @__PURE__ */ jsx("span", { children: aiBusy ? "AI 正在生成..." : "Ctrl + Enter 提交" }),
      /* @__PURE__ */ jsxs("div", { className: "flex items-center gap-2", children: [
        /* @__PURE__ */ jsx("button", { type: "button", className: "btn-ghost", onClick: closeAiPromptDialog, disabled: Boolean(aiBusy), children: "取消" }),
        /* @__PURE__ */ jsx("button", { type: "button", className: "btn-primary", onClick: () => void submitAiPromptDialog(), disabled: Boolean(aiBusy), children: aiPromptDialog.action === "ask" ? "发送" : "生成" })
      ] })
    ] })
  ] }) });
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
  const renderAiReviewDialog = () => aiReview && /* @__PURE__ */ jsx("div", { className: "fixed inset-0 z-[80] flex items-center justify-center bg-black/35 p-4 backdrop-blur-sm", onMouseDown: (event) => {
    if (event.target === event.currentTarget) setAiReview(null);
  }, children: /* @__PURE__ */ jsxs("div", { className: "flex max-h-[88vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-border-light bg-white shadow-2xl dark:border-border-dark dark:bg-surface-dark", onMouseDown: (event) => event.stopPropagation(), children: [
    /* @__PURE__ */ jsxs("div", { className: "flex items-start justify-between gap-3 border-b border-border-light px-4 py-3 dark:border-border-dark", children: [
      /* @__PURE__ */ jsxs("div", { children: [
        /* @__PURE__ */ jsx("div", { className: "text-base font-semibold text-text-light dark:text-text-dark", children: aiReview.title }),
        /* @__PURE__ */ jsx("div", { className: "mt-1 text-xs text-text-light-secondary dark:text-text-dark-secondary", children: aiReview.summary })
      ] }),
      /* @__PURE__ */ jsxs("div", { className: "flex items-center gap-2", children: [
        aiReview.mode === "translate" && aiBusy === "translate" && /* @__PURE__ */ jsxs("span", { className: "inline-flex items-center gap-1 rounded-full bg-primary-50 px-2 py-1 text-xs text-primary-700 dark:bg-primary-900/30 dark:text-primary-200", children: [
          /* @__PURE__ */ jsx("span", { className: "h-3 w-3 animate-spin rounded-full border-2 border-primary-200 border-t-primary-600 dark:border-primary-800 dark:border-t-primary-200" }),
          "\u7FFB\u8BD1\u4E2D..."
        ] }),
        aiReview.mode === "translate" && /* @__PURE__ */ (() => {
          const languageDirection = parseTranslationDirection(aiReview.direction || translationDirection);
          return /* @__PURE__ */ jsxs("div", { className: "flex items-center gap-1 rounded-xl border border-border-light bg-surface-light-alt p-1 dark:border-border-dark dark:bg-surface-dark-alt", children: [
            /* @__PURE__ */ jsx("select", { className: "h-8 min-w-24 rounded-lg border border-transparent bg-white px-2 text-xs text-text-light outline-none transition hover:border-border-light dark:bg-surface-dark dark:text-text-dark dark:hover:border-border-dark", value: languageDirection.sourceLanguage, onChange: (event) => void rerunTranslationReview(createTranslationDirection(event.target.value, languageDirection.targetLanguage)), disabled: Boolean(aiBusy), title: "源语言", children: translationSourceLanguageOptions.map((option) => /* @__PURE__ */ jsx("option", { value: option, children: option }, option)) }),
            /* @__PURE__ */ jsx("span", { className: "px-1 text-xs text-text-light-secondary dark:text-text-dark-secondary", children: "→" }),
            /* @__PURE__ */ jsx("select", { className: "h-8 min-w-24 rounded-lg border border-transparent bg-white px-2 text-xs text-text-light outline-none transition hover:border-border-light dark:bg-surface-dark dark:text-text-dark dark:hover:border-border-dark", value: languageDirection.targetLanguage, onChange: (event) => void rerunTranslationReview(createTranslationDirection(languageDirection.sourceLanguage, event.target.value)), disabled: Boolean(aiBusy), title: "目标语言", children: translationTargetLanguageOptions.map((option) => /* @__PURE__ */ jsx("option", { value: option, children: option }, option)) })
          ] });
        })(),
        /* @__PURE__ */ jsx("button", { type: "button", className: "btn-icon", onClick: () => setAiReview(null), title: "关闭", children: /* @__PURE__ */ jsx(X, { size: 16 }) })
      ] })
    ] }),
    aiReview.mode === "translate" && aiBusy === "translate" && /* @__PURE__ */ jsx("div", { className: "border-b border-border-light bg-primary-50 px-4 py-2 text-xs text-primary-700 dark:border-border-dark dark:bg-primary-900/20 dark:text-primary-200", children: "\u6B63\u5728\u6309\u65B0\u8BED\u8A00\u65B9\u5411\u91CD\u65B0\u7FFB\u8BD1\uFF0C\u8BF7\u7A0D\u5019..." }),
    /* @__PURE__ */ jsx("div", { className: "min-h-0 flex-1 overflow-auto p-4", children: aiReview.items.length ? /* @__PURE__ */ jsx("div", { className: "space-y-3", children: aiReview.items.map((item, index) => /* @__PURE__ */ jsxs("div", { className: "rounded-xl border border-border-light bg-surface-light-alt p-3 text-sm dark:border-border-dark dark:bg-surface-dark-alt", children: [
      /* @__PURE__ */ jsxs("div", { className: "mb-2 flex items-center justify-between gap-2", children: [
        /* @__PURE__ */ jsxs("span", { className: "font-medium text-text-light dark:text-text-dark", children: [aiReview.mode === "translate" ? "\u6BB5\u843D " : aiReview.mode === "continue" ? "\u7EED\u5199 " : "\u95EE\u9898 ", index + 1, "\u00B7 ", item.category] }),
        item.applied && /* @__PURE__ */ jsx("span", { className: "rounded-full bg-green-100 px-2 py-0.5 text-xs text-green-700 dark:bg-green-900/30 dark:text-green-300", children: "已应用" })
      ] }),
      /* @__PURE__ */ jsxs("div", { className: "grid gap-3 lg:grid-cols-2", children: [
        /* @__PURE__ */ jsxs("div", { children: [
          /* @__PURE__ */ jsx("div", { className: "mb-1 text-xs font-medium text-text-light-secondary dark:text-text-dark-secondary", children: aiReview.mode === "translate" ? "\u539F\u6587\u6BB5\u843D" : aiReview.mode === "continue" ? "\u63D2\u5165\u4F4D\u7F6E" : "\u539F\u6587\u95EE\u9898" }),
          /* @__PURE__ */ jsx("pre", { className: "max-h-52 overflow-auto whitespace-pre-wrap rounded-lg bg-white p-3 text-xs leading-relaxed text-text-light dark:bg-surface-dark dark:text-text-dark", children: item.original })
        ] }),
        /* @__PURE__ */ jsxs("div", { children: [
          /* @__PURE__ */ jsx("div", { className: "mb-1 text-xs font-medium text-text-light-secondary dark:text-text-dark-secondary", children: aiReview.mode === "translate" ? "\u7FFB\u8BD1\u7ED3\u679C" : aiReview.mode === "continue" ? "\u751F\u6210\u7ED3\u679C" : "\u4FEE\u6539\u5EFA\u8BAE" }),
          /* @__PURE__ */ jsx("pre", { className: "max-h-52 overflow-auto whitespace-pre-wrap rounded-lg bg-white p-3 text-xs leading-relaxed text-text-light dark:bg-surface-dark dark:text-text-dark", children: item.suggestion })
        ] })
      ] }),
      /* @__PURE__ */ jsxs("div", { className: "mt-2 rounded-lg bg-white p-2 text-xs text-text-light-secondary dark:bg-surface-dark dark:text-text-dark-secondary", children: [
        /* @__PURE__ */ jsx("span", { className: "font-medium", children: aiReview.mode === "translate" || aiReview.mode === "continue" ? "\u8BF4\u660E\uFF1A" : "\u9519\u8BEF\u539F\u56E0\uFF1A" }),
        item.reason
      ] }),
      /* @__PURE__ */ jsxs("div", { className: "mt-3 flex justify-end gap-2", children: [
        /* @__PURE__ */ jsx("button", { type: "button", className: "btn-ghost", onClick: () => setAiReview({ ...aiReview, items: aiReview.items.filter((entry) => entry.id !== item.id) }), disabled: item.applied, children: "不应用" }),
        /* @__PURE__ */ jsx("button", { type: "button", className: "btn-primary", onClick: () => applyAiReviewItem(item.id), disabled: item.applied, children: item.applied ? "已应用" : "应用此条" })
      ] })
    ] }, item.id)) }) : /* @__PURE__ */ jsx("div", { className: "rounded-xl border border-border-light bg-surface-light-alt p-6 text-center text-sm text-text-light-secondary dark:border-border-dark dark:bg-surface-dark-alt dark:text-text-dark-secondary", children: aiReview.emptyMessage }) }),
    /* @__PURE__ */ jsxs("div", { className: "flex items-center justify-between gap-3 border-t border-border-light px-4 py-3 text-xs text-text-light-secondary dark:border-border-dark dark:text-text-dark-secondary", children: [
      /* @__PURE__ */ jsx("span", { children: aiReview.items.length ? aiReview.mode === "continue" ? "\u4E0D\u4F1A\u81EA\u52A8\u5199\u5165\u6587\u6863\uFF0C\u53EA\u6709\u70B9\u51FB\u5E94\u7528\u624D\u4F1A\u63D2\u5165\u3002" : "\u4E0D\u4F1A\u81EA\u52A8\u8986\u76D6\u539F\u6587\uFF0C\u53EA\u6709\u70B9\u51FB\u5E94\u7528\u624D\u4F1A\u66FF\u6362\u3002" : "\u672C\u6B21\u68C0\u67E5\u6CA1\u6709\u53EF\u5E94\u7528\u5185\u5BB9\u3002" }),
      /* @__PURE__ */ jsxs("div", { className: "flex items-center gap-2", children: [
        aiReview.items.length > 0 && /* @__PURE__ */ jsx("button", { type: "button", className: "btn-primary", onClick: applyAllAiReviewItems, children: aiReview.mode === "translate" ? "\u5E94\u7528\u5168\u90E8\u8BD1\u6587" : aiReview.mode === "continue" ? "\u5E94\u7528\u7EED\u5199" : "\u5E94\u7528\u5168\u90E8\u5EFA\u8BAE" })
      ] })
    ] })
  ] }) });
  const stopAiBusyInteraction = (event) => {
    if (event.target instanceof Element && event.target.closest('[data-ai-cancel="true"]')) return;
    event.preventDefault();
    event.stopPropagation();
  };
  const renderAiBusyOverlay = () => aiBusy && createPortal(/* @__PURE__ */ (() => {
    const copy = getAiBusyCopy(aiBusy);
    return /* @__PURE__ */ jsx("div", { className: "fixed inset-0 z-[9999] flex cursor-wait items-center justify-center overflow-hidden bg-slate-950/35 p-4 backdrop-blur-sm", onPointerDownCapture: stopAiBusyInteraction, onMouseDownCapture: stopAiBusyInteraction, onClickCapture: stopAiBusyInteraction, onContextMenuCapture: stopAiBusyInteraction, onWheelCapture: stopAiBusyInteraction, children: /* @__PURE__ */ jsxs("div", { className: "w-full max-w-sm overflow-hidden rounded-2xl border border-border-light bg-white p-6 text-center text-text-light shadow-2xl dark:border-border-dark dark:bg-surface-dark dark:text-text-dark", children: [
      /* @__PURE__ */ jsxs("div", { className: "relative mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-primary-50 text-primary-600 dark:bg-primary-900/30 dark:text-primary-200", children: [
        /* @__PURE__ */ jsx("span", { className: "absolute h-16 w-16 animate-ping rounded-2xl bg-primary-400/20" }),
        /* @__PURE__ */ jsx(Sparkles, { className: "relative", size: 26 })
      ] }),
      /* @__PURE__ */ jsx("div", { className: "mt-4 text-lg font-semibold", children: copy.title }),
      /* @__PURE__ */ jsx("div", { className: "mt-2 text-sm text-text-light-secondary dark:text-text-dark-secondary", children: copy.description }),
      /* @__PURE__ */ jsxs("div", { className: "mx-auto mt-5 flex w-32 items-center justify-center gap-1", children: [
        /* @__PURE__ */ jsx("span", { className: "h-1.5 w-6 animate-pulse rounded-full bg-primary-300" }),
        /* @__PURE__ */ jsx("span", { className: "h-1.5 w-10 animate-pulse rounded-full bg-primary-500 [animation-delay:150ms]" }),
        /* @__PURE__ */ jsx("span", { className: "h-1.5 w-6 animate-pulse rounded-full bg-primary-300 [animation-delay:300ms]" })
      ] }),
      /* @__PURE__ */ jsx("button", { type: "button", "data-ai-cancel": "true", className: "mt-6 rounded-full border border-border-light px-5 py-2 text-xs font-semibold text-text-light-secondary transition hover:border-primary-300 hover:bg-primary-50 hover:text-primary-700 dark:border-border-dark dark:text-text-dark-secondary dark:hover:border-primary-700 dark:hover:bg-primary-900/30 dark:hover:text-primary-200", onClick: cancelAiRequest, children: copy.cancel })
    ] }) });
  })(), document.body);
  const renderWordStatsOverlay = () => file && !previewFullscreen && /* @__PURE__ */ jsxs("div", { ref: wordStatsRef, className: "word-stats-anchor", children: [
    !wordStatsOpen && /* @__PURE__ */ jsxs("button", { type: "button", className: "word-stats-pill", onClick: () => setWordStatsOpen(true), title: "\u5c55\u5f00\u5b57\u6570\u7edf\u8ba1", children: [/* @__PURE__ */ jsx("span", { className: "word-stats-dot" }), /* @__PURE__ */ jsx("strong", { children: wordStats.words }), /* @__PURE__ */ jsx("span", { children: "\u5b57" })] }),
    wordStatsOpen && /* @__PURE__ */ jsxs("div", { className: "word-stats-card", children: [
      /* @__PURE__ */ jsxs("div", { className: "word-stats-card-title", children: [/* @__PURE__ */ jsx("span", { children: "\u5b57\u6570\u7edf\u8ba1" }), /* @__PURE__ */ jsx("button", { type: "button", onClick: () => setWordStatsOpen(false), title: "\u6536\u8d77", children: "\u00d7" })] }),
      /* @__PURE__ */ jsxs("div", { className: "word-stats-list", children: [
        /* @__PURE__ */ jsxs("div", { className: "word-stats-metric", children: [/* @__PURE__ */ jsx("span", { children: "\u5b57\u6570" }), /* @__PURE__ */ jsx("strong", { className: "word-stats-value", children: wordStats.words })] }),
        /* @__PURE__ */ jsxs("div", { className: "word-stats-metric", children: [/* @__PURE__ */ jsx("span", { children: "\u4e0d\u8ba1\u6807\u70b9" }), /* @__PURE__ */ jsx("strong", { className: "word-stats-value", children: wordStats.wordsNoPunctuation })] }),
        /* @__PURE__ */ jsxs("div", { className: "word-stats-metric", children: [/* @__PURE__ */ jsx("span", { children: "\u5b57\u7b26" }), /* @__PURE__ */ jsx("strong", { className: "word-stats-value", children: wordStats.characters })] }),
        /* @__PURE__ */ jsxs("div", { className: "word-stats-metric", children: [/* @__PURE__ */ jsx("span", { children: "\u53bb\u7a7a\u683c" }), /* @__PURE__ */ jsx("strong", { className: "word-stats-value", children: wordStats.charactersNoSpaces })] })
      ] })
    ] })
  ] });
  const renderEditorFindBackdrop = () => {
    if (!findOpen || !findQuery || !findMatches.length) return null;
    const parts = [];
    let cursor = 0;
    findMatches.forEach((match, index) => {
      if (match.start > cursor) parts.push(editContent.slice(cursor, match.start));
      parts.push(/* @__PURE__ */ jsx("mark", { className: `editor-find-highlight ${index === findActiveIndex ? "is-current" : ""}`, children: editContent.slice(match.start, match.end) }, `find-${match.start}-${match.end}-${index}`));
      cursor = match.end;
    });
    if (cursor < editContent.length) parts.push(editContent.slice(cursor));
    return /* @__PURE__ */ jsx("pre", { className: "editor-find-backdrop", "aria-hidden": "true", children: parts });
  };
  const renderEditableArea = (synced, compact = false) => /* @__PURE__ */ jsxs("div", { className: compact ? "relative" : "relative px-8 py-6", onMouseDown: (event) => { if (event.target?.closest?.("textarea, input, button, .slash-menu, .editor-context-menu")) return; requestAnimationFrame(() => textAreaRef.current?.focus()); }, children: [
    !compact && renderEditorFindBackdrop(),
    /* @__PURE__ */ jsx("textarea", { ref: textAreaRef, className: compact ? "preview-edit-textarea" : "relative z-10 block w-full resize-none overflow-hidden bg-transparent text-sm font-mono leading-relaxed text-text-light outline-none dark:text-text-dark", style: { minHeight: synced ? "calc(100vh - 160px)" : "calc(100vh - 160px)" }, value: editContent, onChange: (event) => handleEditorChange(event.target.value), onKeyDown: handleEditorKeyDown, onPaste: handleEditorPaste, onContextMenu: handleEditorContextMenu, onSelect: (event) => {
      rememberSelectionRange({ start: event.currentTarget.selectionStart, end: event.currentTarget.selectionEnd });
      updateSlashState(event.currentTarget.value, event.currentTarget.selectionStart);
    }, onKeyUp: (event) => {
      rememberSelectionRange({ start: event.currentTarget.selectionStart, end: event.currentTarget.selectionEnd });
      updateSlashState(event.currentTarget.value, event.currentTarget.selectionStart);
    }, onClick: (event) => {
      rememberSelectionRange({ start: event.currentTarget.selectionStart, end: event.currentTarget.selectionEnd });
      updateSlashState(editContent, event.currentTarget.selectionStart);
    }, spellCheck: false, disabled: Boolean(aiBusy) }),
    renderSlashMenu(),
    contextMenu?.source !== "preview" && renderEditorContextMenu()
  ] });
  const focusPreviewInlineBlock = useCallback((line, point) => {
    requestAnimationFrame(() => {
      const block = previewContentRef.current?.querySelector(`[data-preview-line="${line}"]`);
      if (!(block instanceof HTMLElement)) return;
      block.focus({ preventScroll: true });
      setCaretInsideElementAtPoint(block, point);
    });
  }, []);
  const snapshotPreviewInlineDraft = useCallback((target) => {
    const block = getPreviewEditableBlock(target);
    if (!block || !block.isContentEditable) return null;
    const line = Number(block.getAttribute("data-preview-line"));
    if (!Number.isFinite(line)) return null;
    const markdown = serializePreviewInlineMarkdown(block).replace(/\n{3,}/g, "\n\n").trim();
    previewInlineDraftRef.current = { line, markdown, empty: isEffectivelyEmptyPreviewMarkdown(markdown) };
    return previewInlineDraftRef.current;
  }, []);
  const commitPreviewInlineEdit = useCallback((block) => {
    if (!(block instanceof HTMLElement)) return latestEditContentRef.current ?? editContent;
    const line = Number(block.getAttribute("data-preview-line"));
    const currentContent = latestEditContentRef.current ?? editContent;
    if (!Number.isFinite(line)) {
      previewInlineDraftRef.current = null;
      setPreviewInlineEditLine(null);
      return currentContent;
    }
    const lockedDelete = previewInlineDeleteLockRef.current;
    if (lockedDelete?.line === line && Date.now() < lockedDelete.until && !block.hasAttribute("data-preview-deleting")) return currentContent;
    const draft = previewInlineDraftRef.current?.line === line ? previewInlineDraftRef.current : null;
    const markdown = draft?.empty ? "" : draft ? draft.markdown : serializePreviewInlineMarkdown(block).replace(/\n{3,}/g, "\n\n").trim();
    const deleting = isEffectivelyEmptyPreviewMarkdown(markdown);
    const next = replacePreviewLineMarkdown(currentContent, line, markdown);
    if (deleting) previewInlineDeleteLockRef.current = { line, until: Date.now() + 1200 };
    if (next !== currentContent) handleContentChange(next);
    previewInlineDraftRef.current = null;
    setPreviewInlineEditLine(null);
    return next;
  }, [editContent, handleContentChange]);
  const serializePreviewTableMarkdown = (table) => {
    const rows = Array.from(table.querySelectorAll("tr")).map((row) => Array.from(row.querySelectorAll("th,td")).map((cell) => String(cell.innerText || "").replace(/\r?\n/g, " ").replace(/\|/g, "\\|").trim()));
    if (!rows.length) return "";
    const width = Math.max(...rows.map((row) => row.length), 1);
    const normalize = (row) => Array.from({ length: width }, (_, index) => row[index] || "");
    const lines = [];
    lines.push(`| ${normalize(rows[0]).join(" | ")} |`);
    lines.push(`| ${Array.from({ length: width }, () => "---").join(" | ")} |`);
    rows.slice(1).forEach((row) => lines.push(`| ${normalize(row).join(" | ")} |`));
    return lines.join("\n");
  };
  const serializePreviewCodeMarkdown = (pre, sourceText) => {
    const sourceLines = String(sourceText || "").replace(/\r\n?/g, "\n").split("\n");
    const firstFence = /^\s*(```|~~~)/.test(sourceLines[0] || "") ? sourceLines[0] : "```";
    const lastFence = /^\s*(```|~~~)/.test(sourceLines[sourceLines.length - 1] || "") ? sourceLines[sourceLines.length - 1] : firstFence.match(/^\s*~~~/) ? "~~~" : "```";
    const code = String(pre.innerText || pre.textContent || "").replace(/\r\n?/g, "\n").replace(/\n$/g, "");
    return `${firstFence}\n${code}\n${lastFence}`;
  };
  const snapshotPreviewRawDraft = useCallback((element) => {
    const rawTarget = getPreviewRawEditableTarget(element);
    if (!rawTarget || !rawTarget.element.isContentEditable) return null;
    const editor = previewRawEditor || { type: rawTarget.type, line: rawTarget.line, range: findMarkdownPreviewBlockRange(editContent, rawTarget.line, rawTarget.type) };
    if (!editor?.range) return null;
    const markdown = rawTarget.type === "table" ? serializePreviewTableMarkdown(rawTarget.element) : serializePreviewCodeMarkdown(rawTarget.element, editor.range.text);
    previewRawDraftRef.current = { type: rawTarget.type, line: rawTarget.line, range: editor.range, markdown };
    return previewRawDraftRef.current;
  }, [editContent, previewRawEditor]);
  const commitPreviewRawEdit = useCallback((element) => {
    const rawTarget = getPreviewRawEditableTarget(element);
    const editor = previewRawEditor || (rawTarget ? { type: rawTarget.type, line: rawTarget.line, range: findMarkdownPreviewBlockRange(editContent, rawTarget.line, rawTarget.type) } : null);
    const draft = rawTarget && previewRawDraftRef.current?.type === rawTarget.type && previewRawDraftRef.current?.line === rawTarget.line ? previewRawDraftRef.current : null;
    const range = draft?.range || editor?.range;
    if (!rawTarget || !range) {
      previewRawDraftRef.current = null;
      setPreviewRawEditor(null);
      setPreviewRawText("");
      return editContent;
    }
    const markdown = draft ? draft.markdown : rawTarget.type === "table" ? serializePreviewTableMarkdown(rawTarget.element) : serializePreviewCodeMarkdown(rawTarget.element, range.text);
    const next = `${editContent.slice(0, range.start)}${markdown}${editContent.slice(range.end)}`;
    if (next !== editContent) handleContentChange(next);
    previewRawDraftRef.current = null;
    setPreviewRawEditor(null);
    setPreviewRawText("");
    return next;
  }, [editContent, handleContentChange, previewRawEditor]);
  const focusPreviewRawBlock = useCallback((type, line, point, attempt = 0) => {
    requestAnimationFrame(() => {
      const root = previewContentRef.current;
      const selector = `[data-preview-raw-type="${type}"][data-preview-line="${line}"]`;
      const block = root?.querySelector(selector) || root?.querySelector(`[data-preview-raw-type="${type}"].preview-raw-editing`) || root?.querySelector(`[data-preview-raw-type="${type}"]`);
      if (!(block instanceof HTMLElement)) {
        if (attempt < 6) focusPreviewRawBlock(type, line, point, attempt + 1);
        return;
      }
      block.focus({ preventScroll: true });
      setCaretInsideElementAtPoint(block, point);
    });
  }, []);
  const openPreviewRawEditor = useCallback((type, line, point) => {
    if (previewFullscreen || Boolean(aiBusy)) return;
    const range = findMarkdownPreviewBlockRange(editContent, line, type);
    if (!range) return;
    const scrollSnapshot = capturePreviewScrollSnapshot();
    setPreviewInlineEditLine(null);
    previewInlineDraftRef.current = null;
    previewRawDraftRef.current = null;
    setPreviewRawEditor({ type, line, range });
    setPreviewRawText(range.text);
    queuePreviewScrollRestore(scrollSnapshot);
    requestAnimationFrame(() => {
      previewRawTextareaRef.current?.focus?.({ preventScroll: true });
      restorePreviewScrollSnapshot(scrollSnapshot);
    });
    // Raw blocks are edited in a modal textarea for reliable code/diagram editing.
  }, [aiBusy, editContent, previewFullscreen]);
  const handlePreviewPointerDownForSelection = useCallback((event) => {
    previewPointerRef.current = { x: event.clientX, y: event.clientY, dragging: false };
  }, []);
  const handlePreviewPointerMoveForSelection = useCallback((event) => {
    const start = previewPointerRef.current;
    if (Math.hypot(event.clientX - start.x, event.clientY - start.y) > 8) previewPointerRef.current = { ...start, dragging: true };
  }, []);
  const isPreviewSelectingText = () => {
    if (previewPointerRef.current.dragging) return true;
    const selection = window.getSelection();
    return Boolean(selection && !selection.isCollapsed && previewContentRef.current && selection.anchorNode && selection.focusNode && previewContentRef.current.contains(selection.anchorNode) && previewContentRef.current.contains(selection.focusNode));
  };
  const handlePreviewInlineClick = useCallback((event) => {
    if (previewFullscreen || Boolean(aiBusy) || isPreviewSelectingText()) return;
    const target = event.target;
    if (target?.closest?.('a, button, input, textarea, select, [contenteditable="true"]')) return;
    const rawTarget = getPreviewRawEditableTargetNear(target, previewContentRef.current, { x: event.clientX, y: event.clientY });
    if (rawTarget) {
      event.preventDefault();
      event.stopPropagation();
      openPreviewRawEditor(rawTarget.type, rawTarget.line, { x: event.clientX, y: event.clientY });
      return;
    }
    const block = getPreviewEditableBlockNear(target, previewContentRef.current, { x: event.clientX, y: event.clientY });
    if (!block || !isPreviewEditableElement(block)) {
      if (target === event.currentTarget || target?.classList?.contains("markdown-body")) focusPreviewAppendArea();
      return;
    }
    const line = Number(block.getAttribute("data-preview-line"));
    if (!Number.isFinite(line)) return;
    event.preventDefault();
    previewInlineDraftRef.current = null;
    previewRawDraftRef.current = null;
    setPreviewInlineEditLine(line);
    focusPreviewInlineBlock(line, { x: event.clientX, y: event.clientY });
  }, [aiBusy, focusPreviewInlineBlock, openPreviewRawEditor, previewFullscreen]);
  const handlePreviewInlineInput = useCallback((event) => {
    const rawTarget = getPreviewRawEditableTarget(event.target);
    if (rawTarget && previewRawEditor) {
      snapshotPreviewRawDraft(rawTarget.element);
      return;
    }
    const draft = snapshotPreviewInlineDraft(event.target);
    if (!draft || !draft.empty) return;
    const block = getPreviewEditableBlock(event.target);
    if (!block) return;
    block.setAttribute("data-preview-deleting", "true");
    block.contentEditable = "false";
    commitPreviewInlineEdit(block);
    requestAnimationFrame(() => previewAppendRef.current?.focus?.());
  }, [commitPreviewInlineEdit, previewRawEditor, snapshotPreviewInlineDraft, snapshotPreviewRawDraft]);
  const handlePreviewInlineBlur = useCallback((event) => {
    const rawTarget = getPreviewRawEditableTarget(event.target);
    if (rawTarget && previewRawEditor) {
      if (event.relatedTarget && rawTarget.element.contains(event.relatedTarget)) return;
      if (previewRawDraftRef.current?.type !== rawTarget.type || previewRawDraftRef.current?.line !== rawTarget.line) snapshotPreviewRawDraft(rawTarget.element);
      commitPreviewRawEdit(rawTarget.element);
      return;
    }
    const block = getPreviewEditableBlock(event.target);
    if (!block) return;
    const line = Number(block.getAttribute("data-preview-line"));
    const lockedDelete = previewInlineDeleteLockRef.current;
    if (block.hasAttribute("data-preview-deleting") || lockedDelete?.line === line && Date.now() < lockedDelete.until) return;
    if (!block.isContentEditable && previewInlineDraftRef.current?.line !== line) return;
    if (previewInlineDraftRef.current?.line !== line) snapshotPreviewInlineDraft(block);
    commitPreviewInlineEdit(block);
  }, [commitPreviewInlineEdit, commitPreviewRawEdit, previewRawEditor, snapshotPreviewInlineDraft, snapshotPreviewRawDraft]);
  const handlePreviewInlineKeyDown = useCallback((event) => {
    const rawTarget = getPreviewRawEditableTarget(event.target);
    const modifier = event.ctrlKey || event.metaKey;
    if (rawTarget && previewRawEditor) {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        previewRawDraftRef.current = null;
        setPreviewRawEditor(null);
        rawTarget.element.blur();
        return;
      }
      if (modifier && (event.key === "Enter" || event.key.toLowerCase() === "s")) {
        event.preventDefault();
        event.stopPropagation();
        snapshotPreviewRawDraft(rawTarget.element);
        const next = commitPreviewRawEdit(rawTarget.element);
        if (event.key.toLowerCase() === "s") void doSave(next);
      }
      return;
    }
    const block = getPreviewEditableBlock(event.target);
    if (!block || !block.isContentEditable) return;
    const selection = window.getSelection();
    if ((event.key === "Backspace" || event.key === "Delete") && selection?.isCollapsed && selection.rangeCount > 0) {
      const range = selection.getRangeAt(0);
      if (block.contains(range.startContainer)) {
        const offset = getPlainTextOffsetInElement(block, range);
        const length = String(block.textContent || "").length;
        const atStart = offset <= 0;
        const atEnd = offset >= length;
        if (event.key === "Backspace" && atStart || event.key === "Delete" && atEnd) {
          event.preventDefault();
          event.stopPropagation();
          return;
        }
      }
    }
    const hasBlockSelection = Boolean(selection && !selection.isCollapsed && selection.rangeCount > 0 && selection.anchorNode && selection.focusNode && block.contains(selection.anchorNode) && block.contains(selection.focusNode));
    if (hasBlockSelection) {
      const replacement = event.key === "Backspace" || event.key === "Delete" ? "" : event.key === "Enter" ? "\n" : event.key.length === 1 && !modifier && !event.altKey ? event.key : null;
      if (replacement !== null && replaceCurrentPreviewSelection(replacement)) {
        event.preventDefault();
        event.stopPropagation();
        return;
      }
    }
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      previewInlineDraftRef.current = null;
      setPreviewInlineEditLine(null);
      block.blur();
      return;
    }
    if (modifier && event.key.toLowerCase() === "s") {
      event.preventDefault();
      event.stopPropagation();
      snapshotPreviewInlineDraft(block);
      const next = commitPreviewInlineEdit(block);
      void doSave(next);
      return;
    }
    if (modifier && event.key === "Enter") {
      event.preventDefault();
      event.stopPropagation();
      snapshotPreviewInlineDraft(block);
      commitPreviewInlineEdit(block);
    }
  }, [commitPreviewInlineEdit, commitPreviewRawEdit, doSave, previewRawEditor, snapshotPreviewInlineDraft, snapshotPreviewRawDraft]);
  const handlePreviewInlinePaste = useCallback((event) => {
    const imageFile = Array.from(event.clipboardData?.items || []).find((item) => item.type.startsWith("image/"))?.getAsFile();
    if (imageFile) {
      event.preventDefault();
      void saveAndInsertImage(imageFile, currentSelectionRange(), "图片已粘贴并保存。");
      return;
    }
    const block = getPreviewEditableBlock(event.target);
    if (!block || !block.isContentEditable) return;
    const text = event.clipboardData?.getData("text/plain") || "";
    if (!text) return;
    const selection = window.getSelection();
    if (selection && !selection.isCollapsed && selection.anchorNode && selection.focusNode && block.contains(selection.anchorNode) && block.contains(selection.focusNode) && replaceCurrentPreviewSelection(text)) {
      event.preventDefault();
      event.stopPropagation();
      return;
    }
    event.preventDefault();
    if (document.queryCommandSupported?.("insertText")) {
      document.execCommand("insertText", false, text);
      requestAnimationFrame(() => snapshotPreviewInlineDraft(block));
      return;
    }
    const fallbackSelection = window.getSelection();
    if (!fallbackSelection || fallbackSelection.rangeCount === 0) return;
    const range = fallbackSelection.getRangeAt(0);
    range.deleteContents();
    range.insertNode(document.createTextNode(text));
    range.collapse(false);
    fallbackSelection.removeAllRanges();
    fallbackSelection.addRange(range);
    snapshotPreviewInlineDraft(block);
  }, [currentSelectionRange, saveAndInsertImage, snapshotPreviewInlineDraft]);
  const readEditablePlainText = useCallback((element) => String(element?.textContent || ""), []);
  const isPreviewEventForCurrentFile = useCallback((element) => Boolean(file?.path && element?.dataset?.previewFilePath === file.path), [file?.path]);
  const shouldSkipPreviewCommit = (ref, text) => {
    const now = Date.now();
    if (ref.current.text === text && now - ref.current.at < 1200) return true;
    ref.current = { text, at: now };
    return false;
  };
  const clearPreviewAppendDraft = useCallback(() => {
    if (previewAppendRef.current) previewAppendRef.current.innerText = "";
  }, []);
  const appendPreviewText = useCallback((rawText) => {
    const text = String(rawText || "").replace(/\r\n?/g, "\n").trimEnd();
    if (!text.trim()) {
      clearPreviewAppendDraft();
      return;
    }
    if (shouldSkipPreviewCommit(previewAppendCommitRef, `${file?.path || ""}\n${text}`)) {
      clearPreviewAppendDraft();
      return;
    }
    const prefix = !editContent ? "" : editContent.endsWith("\n\n") ? "" : editContent.endsWith("\n") ? "\n" : "\n\n";
    handleContentChange(`${editContent}${prefix}${text}`);
    clearPreviewAppendDraft();
    flashEditorMessage("已追加到文档末尾。");
  }, [clearPreviewAppendDraft, editContent, file?.path, handleContentChange]);
  const handlePreviewAppendBlur = useCallback((event) => {
    if (!isPreviewEventForCurrentFile(event.currentTarget)) return;
    appendPreviewText(readEditablePlainText(event.currentTarget));
  }, [appendPreviewText, isPreviewEventForCurrentFile, readEditablePlainText]);
  const handlePreviewAppendKeyDown = useCallback((event) => {
    if (event.key === "Escape") {
      event.preventDefault();
      clearPreviewAppendDraft();
      event.currentTarget.blur();
      return;
    }
    if ((event.ctrlKey || event.metaKey) && event.key === "Enter") {
      event.preventDefault();
      if (!isPreviewEventForCurrentFile(event.currentTarget)) return;
      appendPreviewText(readEditablePlainText(event.currentTarget));
    }
  }, [appendPreviewText, clearPreviewAppendDraft, isPreviewEventForCurrentFile, readEditablePlainText]);
  const handlePreviewAppendPaste = useCallback((event) => {
    const imageFile = Array.from(event.clipboardData?.items || []).find((item) => item.type.startsWith("image/"))?.getAsFile();
    if (!imageFile) return;
    event.preventDefault();
    const prefix = !editContent ? "" : editContent.endsWith("\n\n") ? "" : editContent.endsWith("\n") ? "\n" : "\n\n";
    void saveAndInsertImage(imageFile, { start: editContent.length, end: editContent.length }, "图片已粘贴并保存。", prefix);
  }, [editContent, replaceRange, saveAndInsertImage]);
  const focusPreviewAppendArea = useCallback(() => {
    requestAnimationFrame(() => previewAppendRef.current?.focus?.());
  }, []);
  const handlePreviewEmptyBlur = useCallback((event) => {
    if (!isPreviewEventForCurrentFile(event.currentTarget)) return;
    const next = readEditablePlainText(event.currentTarget).replace(/\r\n?/g, "\n").trim();
    if (!next || shouldSkipPreviewCommit(previewEmptyCommitRef, `${file?.path || ""}\n${next}`)) return;
    handleContentChange(next);
  }, [file?.path, handleContentChange, isPreviewEventForCurrentFile, readEditablePlainText]);
  const stopPreviewPan = useCallback(() => {
    previewPanRef.current.active = false;
    setPreviewPanning(false);
  }, []);
  const changePreviewScale = useCallback((delta) => {
    setPreviewScale((value) => clampNumber(value + delta, 50, 300));
  }, []);
  const scrollFullscreenPreviewToHeading = useCallback((id) => {
    const viewport = fullscreenPreviewViewportRef.current;
    const target = viewport?.querySelector(`#${CSS.escape(id)}`);
    if (!viewport || !(target instanceof HTMLElement)) return;
    const viewportRect = viewport.getBoundingClientRect();
    const targetRect = target.getBoundingClientRect();
    viewport.scrollTop += targetRect.top - viewportRect.top - 18;
    target.classList.add("heading-highlight");
    window.setTimeout(() => target.classList.remove("heading-highlight"), 1500);
  }, []);
  const getFullscreenSelectionText = () => {
    const selection = window.getSelection();
    if (!selection || selection.isCollapsed) return "";
    const viewport = fullscreenPreviewViewportRef.current;
    const anchorNode = selection.anchorNode;
    if (viewport && anchorNode && !viewport.contains(anchorNode)) return "";
    return selection.toString().trim();
  };
  const rememberFullscreenSelection = () => {
    if (laserPointerEnabled) {
      window.getSelection()?.removeAllRanges();
      return;
    }
    const selectedText = getFullscreenSelectionText();
    if (selectedText) lastFullscreenSelectionRef.current = selectedText;
  };
  const findAnnotationTarget = (rawText) => {
    const selectedText = String(rawText || "").replace(/\s+/g, " ").trim();
    if (!selectedText) return null;
    let start = editContent.indexOf(selectedText);
    let matchedText = selectedText;
    if (start < 0) {
      const pattern = selectedText.split(/\s+/).filter(Boolean).map(escapeRegExp).join("\\s+");
      const match = pattern ? editContent.match(new RegExp(pattern)) : null;
      if (match && typeof match.index === "number") {
        start = match.index;
        matchedText = match[0];
      }
    }
    return start < 0 ? null : { start, matchedText };
  };
  const addFullscreenAnnotationForText = (rawText) => {
    const target = findAnnotationTarget(rawText);
    if (!target) {
      flashEditorMessage("\u6ca1\u80fd\u5728 Markdown \u6e90\u6587\u4e2d\u5b9a\u4f4d\u8fd9\u53e5\uff0c\u8bf7\u9009\u4e2d\u66f4\u7cbe\u786e\u7684\u6587\u672c\u518d\u8bd5\u3002");
      return false;
    }
    window.getSelection()?.removeAllRanges();
    lastFullscreenSelectionRef.current = "";
    setFullscreenAnnotateEnabled(false);
    openCommentDialog({ start: target.start, end: target.start + target.matchedText.length }, target.matchedText, "preview");
    return true;
  };
  const getTextNodeAtPoint = (clientX, clientY) => {
    const doc = document;
    if (doc.caretRangeFromPoint) {
      const range = doc.caretRangeFromPoint(clientX, clientY);
      return range ? { node: range.startContainer, offset: range.startOffset } : null;
    }
    if (doc.caretPositionFromPoint) {
      const position = doc.caretPositionFromPoint(clientX, clientY);
      return position ? { node: position.offsetNode, offset: position.offset } : null;
    }
    return null;
  };
  const getSentenceFromPoint = (event) => {
    const caret = getTextNodeAtPoint(event.clientX, event.clientY);
    const node = caret?.node;
    if (node?.nodeType === Node.TEXT_NODE) {
      const value = node.textContent || "";
      let start = clampNumber(caret.offset || 0, 0, value.length);
      let end = start;
      while (start > 0 && !/[\u3002\uff01\uff1f!?\uff1b;\n]/.test(value[start - 1])) start -= 1;
      while (end < value.length && !/[\u3002\uff01\uff1f!?\uff1b;\n]/.test(value[end])) end += 1;
      if (end < value.length) end += 1;
      const sentence = value.slice(start, end).trim();
      if (sentence) return sentence;
    }
    const target = event.target?.closest?.('p, li, blockquote, td, th, h1, h2, h3, h4, h5, h6');
    return target?.textContent?.trim() || "";
  };
  const addFullscreenAnnotation = () => {
    const selectedText = getFullscreenSelectionText();
    if (selectedText) {
      addFullscreenAnnotationForText(selectedText);
      return;
    }
    stopPreviewPan();
    setPreviewPanEnabled(false);
    setLaserPointerEnabled(false);
    setLaserPoint(null);
    setFullscreenAnnotateEnabled((value) => {
      const next = !value;
      flashEditorMessage(next ? "\u6279\u6ce8\u6a21\u5f0f\u5df2\u5f00\u542f\uff1a\u76f4\u63a5\u70b9\u51fb\u9884\u89c8\u4e2d\u7684\u53e5\u5b50\u3002" : "\u6279\u6ce8\u6a21\u5f0f\u5df2\u5173\u95ed\u3002");
      return next;
    });
  };
  useEffect(() => {
    if (!previewFullscreen) return;
    const handleAnnotateButtonPointerDown = (event) => {
      const target = event.target;
      if (!(target instanceof Element) || !target.closest('[data-fullscreen-annotate-button="true"]')) return;
      event.preventDefault();
      event.stopPropagation();
      addFullscreenAnnotation();
    };
    document.addEventListener("pointerdown", handleAnnotateButtonPointerDown, true);
    document.addEventListener("mousedown", handleAnnotateButtonPointerDown, true);
    return () => {
      document.removeEventListener("pointerdown", handleAnnotateButtonPointerDown, true);
      document.removeEventListener("mousedown", handleAnnotateButtonPointerDown, true);
    };
  }, [previewFullscreen, editContent]);
  const handleFullscreenAnnotationClick = useCallback((event) => {
    if (!fullscreenAnnotateEnabled) return;
    const target = event.target;
    if (target?.closest?.('a, button, input, textarea, select, [contenteditable="true"]')) return;
    event.preventDefault();
    event.stopPropagation();
    const selectedText = getFullscreenSelectionText() || getSentenceFromPoint(event);
    if (!selectedText) {
      flashEditorMessage("\u6ca1\u627e\u5230\u53ef\u6279\u6ce8\u7684\u53e5\u5b50\uff0c\u8bf7\u70b9\u6587\u5b57\u5185\u5bb9\u3002");
      return;
    }
    addFullscreenAnnotationForText(selectedText);
  }, [fullscreenAnnotateEnabled, editContent]);
  const handleFullscreenPreviewWheel = useCallback((event) => {
    if (!event.ctrlKey) return;
    event.preventDefault();
    changePreviewScale(event.deltaY < 0 ? 10 : -10);
  }, [changePreviewScale]);
  const handleFullscreenPreviewMouseMove = useCallback((event) => {
    if (!laserPointerEnabled) return;
    setLaserPoint({ x: event.clientX, y: event.clientY });
  }, [laserPointerEnabled]);
  useEffect(() => {
    if (!previewFullscreen) return;
    const handleKeyDown = (event) => {
      if (event.defaultPrevented || event.key !== "Escape") return;
      event.preventDefault();
      stopPreviewPan();
      setPreviewFullscreen(false);
      setLaserPointerEnabled(false);
      setLaserPoint(null);
      setFullscreenAnnotateEnabled(false);
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [previewFullscreen, stopPreviewPan]);
  const fullscreenPanActive = previewFullscreen && !laserPointerEnabled && !fullscreenAnnotateEnabled && (previewPanEnabled || previewScale > 100);
  const handleFullscreenPreviewPointerDown = useCallback((event) => {
    if (laserPointerEnabled) {
      event.preventDefault();
      window.getSelection()?.removeAllRanges();
      setLaserPoint({ x: event.clientX, y: event.clientY });
      return;
    }
    if (!fullscreenPanActive || event.button !== 0) return;
    const viewport = fullscreenPreviewViewportRef.current;
    if (!viewport) return;
    const target = event.target;
    if (target?.closest?.('a, button, input, textarea, select, [contenteditable="true"]')) return;
    event.preventDefault();
    previewPanRef.current = { active: true, pointerId: event.pointerId, startX: event.clientX, startY: event.clientY, scrollLeft: viewport.scrollLeft, scrollTop: viewport.scrollTop };
    viewport.setPointerCapture?.(event.pointerId);
    setPreviewPanning(true);
  }, [fullscreenPanActive, laserPointerEnabled]);
  const handleFullscreenPreviewPointerMove = useCallback((event) => {
    if (laserPointerEnabled) {
      event.preventDefault();
      window.getSelection()?.removeAllRanges();
      setLaserPoint({ x: event.clientX, y: event.clientY });
      return;
    }
    const pan = previewPanRef.current;
    if (!pan.active || pan.pointerId !== event.pointerId) return;
    const viewport = fullscreenPreviewViewportRef.current;
    if (!viewport) return;
    event.preventDefault();
    viewport.scrollLeft = pan.scrollLeft - (event.clientX - pan.startX);
    viewport.scrollTop = pan.scrollTop - (event.clientY - pan.startY);
  }, [laserPointerEnabled]);
  const handleFullscreenPreviewPointerUp = useCallback((event) => {
    if (previewPanRef.current.pointerId !== event.pointerId) return;
    stopPreviewPan();
  }, [stopPreviewPan]);
  const handleFullscreenToolsPointerDown = useCallback((event) => {
    if (event.button !== 0) return;
    const target = event.target;
    if (target?.closest?.('button, input, textarea, select, [contenteditable="true"]')) return;
    const bounds = event.currentTarget.getBoundingClientRect();
    fullscreenToolsDragRef.current = { active: true, pointerId: event.pointerId, offsetX: event.clientX - bounds.left, offsetY: event.clientY - bounds.top };
    event.currentTarget.setPointerCapture?.(event.pointerId);
    setFullscreenToolsPosition({ left: bounds.left, top: bounds.top });
    event.preventDefault();
  }, []);
  const handleFullscreenToolsPointerMove = useCallback((event) => {
    const drag = fullscreenToolsDragRef.current;
    if (!drag.active || drag.pointerId !== event.pointerId) return;
    const bounds = event.currentTarget.getBoundingClientRect();
    setFullscreenToolsPosition({
      left: clampNumber(event.clientX - drag.offsetX, 8, Math.max(8, window.innerWidth - bounds.width - 8)),
      top: clampNumber(event.clientY - drag.offsetY, 8, Math.max(8, window.innerHeight - bounds.height - 8))
    });
    event.preventDefault();
  }, []);
  const handleFullscreenToolsPointerUp = useCallback((event) => {
    if (fullscreenToolsDragRef.current.pointerId !== event.pointerId) return;
    fullscreenToolsDragRef.current.active = false;
  }, []);
  const renderLargeMarkdownPreviewNotice = () => /* @__PURE__ */ jsxs("div", { className: "mx-auto mt-16 max-w-xl rounded-2xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900 shadow-sm dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-100", children: [
    /* @__PURE__ */ jsx("div", { className: "text-base font-semibold", children: "\u6587\u4ef6\u8f83\u5927\uff0c\u5df2\u8df3\u8fc7\u5b9e\u65f6\u9884\u89c8" }),
    /* @__PURE__ */ jsxs("p", { className: "mt-2 leading-6", children: ["\u5f53\u524d\u6587\u4ef6 ", formatFileSize(currentFileSize), " \u8d85\u8fc7 ", LARGE_MARKDOWN_PREVIEW_LABEL, "\uff0c\u4e3a\u907f\u514d\u5e94\u7528\u5361\u4f4f\uff0c\u8bf7\u4f7f\u7528\u7f16\u8f91\u6a21\u5f0f\u5904\u7406\u6216\u62c6\u5206\u6587\u4ef6\u3002"] })
  ] });
  const renderPreviewAppendArea = (editable = false) => editable && !previewFullscreen ? /* @__PURE__ */ jsx("div", { key: `append-${file?.path || "none"}`, ref: previewAppendRef, className: "preview-append-area", "data-preview-file-path": file?.path || "", contentEditable: true, suppressContentEditableWarning: true, spellCheck: true, onBlur: handlePreviewAppendBlur, onKeyDown: handlePreviewAppendKeyDown, onPaste: handlePreviewAppendPaste, "data-placeholder": "点击这里继续输入新内容..." }) : null;
  const renderPreviewMarkdown = (editable = false) => /* @__PURE__ */ jsx("div", { className: "px-8 py-6 select-text", onContextMenu: handlePreviewContextMenu, onPointerDown: editable ? handlePreviewPointerDownForSelection : void 0, onPointerMove: editable ? handlePreviewPointerMoveForSelection : void 0, onMouseUp: editable ? handlePreviewSelectionChange : void 0, onKeyUp: editable ? handlePreviewSelectionChange : void 0, children: editContent ? isLargeMarkdownPreview ? renderLargeMarkdownPreviewNotice() : /* @__PURE__ */ jsxs("div", { className: `markdown-body markdown-code-theme-${codeTheme} markdown-code-style-${codeStyle} ${editable ? "editable-preview" : ""}`, onClick: editable ? handlePreviewInlineClick : void 0, onBlur: editable ? handlePreviewInlineBlur : void 0, onInput: editable ? handlePreviewInlineInput : void 0, onKeyDown: editable ? handlePreviewInlineKeyDown : void 0, onPaste: editable ? handlePreviewInlinePaste : void 0, children: [/* @__PURE__ */ jsx(ReactMarkdown, { remarkPlugins: [remarkGfm, remarkSourceLine], components: mdComponents, urlTransform: markdownUrlTransform, children: editContent }), renderPreviewAppendArea(editable)] }) : /* @__PURE__ */ jsx("div", { key: `empty-${file?.path || "none"}`, className: `preview-empty-editable text-text-light-secondary dark:text-text-dark-secondary text-sm italic ${editable ? "" : "pointer-events-none"}`, "data-preview-file-path": file?.path || "", contentEditable: editable, suppressContentEditableWarning: true, onBlur: editable ? handlePreviewEmptyBlur : void 0, onPaste: editable ? handlePreviewAppendPaste : void 0, "data-placeholder": "点击这里开始输入..." }) });
  const renderScaledPreview = (editable = false) => previewScale === 100 ? renderPreviewMarkdown(editable) : /* @__PURE__ */ jsx("div", { style: { transform: `scale(${previewScale / 100})`, transformOrigin: "top left", width: `${10000 / previewScale}%`, minHeight: `${10000 / previewScale}%` }, children: renderPreviewMarkdown(editable) });
  const renderFloatingCopyButton = (source) => file && /* @__PURE__ */ jsx("button", { type: "button", className: "pointer-events-auto absolute right-3 top-3 z-30 flex h-9 w-9 items-center justify-center rounded-xl border border-border-light bg-white/90 text-text-light-secondary opacity-0 shadow-lg backdrop-blur transition hover:border-primary-300 hover:bg-primary-50 hover:text-primary-700 group-hover:opacity-100 focus:opacity-100 dark:border-border-dark dark:bg-surface-dark/90 dark:text-text-dark-secondary dark:hover:border-primary-700 dark:hover:bg-primary-900/30 dark:hover:text-primary-200", onClick: () => copyPanelContent(source), title: source === "preview" ? "\u590D\u5236\u9884\u89C8\u5185\u5BB9" : "\u590D\u5236 Markdown", children: /* @__PURE__ */ jsx(Copy, { size: 16 }) });
  const renderTagPopover = () => !tagPopover ? null : createPortal(/* @__PURE__ */ jsxs("div", { ref: tagPopoverRef, className: "tag-popover", style: { left: tagPopover.left, top: tagPopover.top }, onPointerDown: (event) => event.stopPropagation(), children: [
    /* @__PURE__ */ jsxs("div", { className: "tag-popover-header", children: [/* @__PURE__ */ jsxs("span", { className: "tag-popover-title", children: ["#", tagPopover.tag] }), /* @__PURE__ */ jsx("button", { type: "button", onClick: () => setTagPopover(null), title: "关闭", children: "×" })] }),
    /* @__PURE__ */ jsx("div", { className: "tag-popover-list", children: (currentTagHits.get(tagPopover.tag) || []).map((hit) => /* @__PURE__ */ jsxs("button", { type: "button", className: "tag-popover-item", onClick: () => { setTagPopover(null); scrollToSourceLine(hit.lineNumber); }, children: [/* @__PURE__ */ jsxs("span", { className: "tag-popover-line", children: ["第 ", hit.lineNumber, " 行"] }), /* @__PURE__ */ jsx("span", { className: "tag-popover-text", children: hit.text })] }, hit.lineNumber)) })
  ] }), document.body);
  const renderPreviewControls = () => file && !previewFullscreen && (viewMode === "preview" || viewMode === "both") && /* @__PURE__ */ jsxs("div", { className: "pointer-events-none absolute bottom-3 right-3 z-30 flex items-center gap-2 rounded-xl border border-border-light bg-white/90 p-1.5 text-xs shadow-xl backdrop-blur dark:border-border-dark dark:bg-surface-dark/90", children: [
    /* @__PURE__ */ jsx("button", { type: "button", className: "preview-status-btn pointer-events-auto", onClick: () => changePreviewScale(-10), disabled: previewScale <= 50, title: "缩小预览", children: /* @__PURE__ */ jsx(ZoomOut, { size: 14 }) }),
    /* @__PURE__ */ jsx("button", { type: "button", className: "preview-status-scale pointer-events-auto", onClick: () => setPreviewScale(100), title: "重置缩放", children: `${previewScale}%` }),
    /* @__PURE__ */ jsx("button", { type: "button", className: "preview-status-btn pointer-events-auto", onClick: () => changePreviewScale(10), disabled: previewScale >= 300, title: "放大预览", children: /* @__PURE__ */ jsx(ZoomIn, { size: 14 }) }),
    /* @__PURE__ */ jsx("button", { type: "button", className: "preview-status-btn pointer-events-auto", onClick: () => { setViewMode("preview"); setPreviewEditing(false); setPreviewInlineEditLine(null); setPreviewFullscreen(true); }, title: "全屏预览", children: /* @__PURE__ */ jsx(Maximize2, { size: 14 }) })
  ] });
  const renderPreview = () => renderScaledPreview(true);

  if (previewFullscreen && file) return /* @__PURE__ */ jsxs("div", { className: "editor-preview-fullscreen flex flex-col overflow-hidden", children: [
    /* @__PURE__ */ jsxs("div", { className: `fullscreen-tools ${fullscreenToolsPosition ? "" : "bottom-4 right-4"}`, style: fullscreenToolsPosition || void 0, onPointerDown: handleFullscreenToolsPointerDown, onPointerMove: handleFullscreenToolsPointerMove, onPointerUp: handleFullscreenToolsPointerUp, onPointerCancel: handleFullscreenToolsPointerUp, title: "\u62d6\u52a8\u5de5\u5177\u680f", children: [
      /* @__PURE__ */ jsx("button", { type: "button", className: `preview-status-btn pointer-events-auto ${fullscreenTocOpen ? "bg-primary-50 text-primary-700 dark:bg-primary-900/30 dark:text-primary-300" : ""}`, onClick: () => setFullscreenTocOpen((value) => !value), title: fullscreenTocOpen ? "\u6536\u8d77\u76ee\u5f55" : "\u5c55\u5f00\u76ee\u5f55", children: /* @__PURE__ */ jsx(ListTree, { size: 14 }) }),
      /* @__PURE__ */ jsx("button", { type: "button", className: "preview-status-btn pointer-events-auto", onClick: () => changePreviewScale(-10), disabled: previewScale <= 50, title: "\u7f29\u5c0f\u9884\u89c8\uff08Ctrl+\u6eda\u8f6e\uff09", children: /* @__PURE__ */ jsx(ZoomOut, { size: 14 }) }),
      /* @__PURE__ */ jsx("button", { type: "button", className: "preview-status-scale pointer-events-auto", onClick: () => setPreviewScale(100), title: "\u91cd\u7f6e\u7f29\u653e", children: `${previewScale}%` }),
      /* @__PURE__ */ jsx("button", { type: "button", className: "preview-status-btn pointer-events-auto", onClick: () => changePreviewScale(10), disabled: previewScale >= 300, title: "\u653e\u5927\u9884\u89c8\uff08Ctrl+\u6eda\u8f6e\uff09", children: /* @__PURE__ */ jsx(ZoomIn, { size: 14 }) }),
      /* @__PURE__ */ jsx("button", { type: "button", className: `preview-status-btn pointer-events-auto ${previewPanEnabled && !laserPointerEnabled ? "bg-primary-50 text-primary-700 dark:bg-primary-900/30 dark:text-primary-300" : ""}`, onClick: () => { stopPreviewPan(); setLaserPointerEnabled(false); setLaserPoint(null); setFullscreenAnnotateEnabled(false); setPreviewPanEnabled((value) => !value); }, title: previewPanEnabled && !laserPointerEnabled ? "\u5173\u95ed\u62d6\u52a8\u6d4f\u89c8" : "\u62d6\u52a8\u6d4f\u89c8\u5185\u5bb9", children: /* @__PURE__ */ jsx(Hand, { size: 14 }) }),
      /* @__PURE__ */ jsx("button", { type: "button", className: `preview-status-btn pointer-events-auto ${laserPointerEnabled ? "bg-red-50 text-red-600 dark:bg-red-900/30 dark:text-red-300" : ""}`, onClick: () => { stopPreviewPan(); setPreviewPanEnabled(false); setFullscreenAnnotateEnabled(false); setLaserPointerEnabled((value) => !value); setLaserPoint(null); }, title: laserPointerEnabled ? "\u5173\u95ed\u6fc0\u5149\u7b14" : "\u5f00\u542f\u6fc0\u5149\u7b14", children: /* @__PURE__ */ jsx(MousePointer2, { size: 14 }) }),
      /* @__PURE__ */ jsx("button", { type: "button", "data-fullscreen-annotate-button": "true", className: `preview-status-btn pointer-events-auto ${fullscreenAnnotateEnabled ? "bg-amber-50 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300" : ""}`, onClick: (event) => { event.preventDefault(); event.stopPropagation(); }, title: fullscreenAnnotateEnabled ? "\u9000\u51fa\u6279\u6ce8\u6a21\u5f0f" : "\u5f00\u542f\u6279\u6ce8\u6a21\u5f0f\uff0c\u6216\u7ed9\u9009\u4e2d\u53e5\u5b50\u6279\u6ce8", children: /* @__PURE__ */ jsx(Highlighter, { size: 14 }) }),
      /* @__PURE__ */ jsx("button", { type: "button", className: "preview-status-btn pointer-events-auto", onClick: () => { stopPreviewPan(); setLaserPointerEnabled(false); setLaserPoint(null); setPreviewFullscreen(false); }, title: "\u9000\u51fa\u5168\u5c4f\u9884\u89c8\uff08Esc\uff09", children: /* @__PURE__ */ jsx(Minimize2, { size: 14 }) })
    ] }),
    fullscreenAnnotateEnabled && /* @__PURE__ */ jsx("div", { className: "fullscreen-annotation-hint", children: "\u6279\u6ce8\u6a21\u5f0f\uff1a\u70b9\u51fb\u4efb\u610f\u53e5\u5b50\u6dfb\u52a0\u6279\u6ce8\uff0c\u518d\u70b9\u753b\u7b14\u53ef\u5173\u95ed" }),
    /* @__PURE__ */ jsxs("div", { className: "min-h-0 flex-1 overflow-hidden bg-surface-light dark:bg-surface-dark", children: [
      fullscreenTocOpen && /* @__PURE__ */ jsxs("aside", { className: `fullscreen-toc-panel ${fullscreenAnnotateEnabled || commentDialog ? "is-disabled" : ""}`, children: [
        /* @__PURE__ */ jsx("div", { className: "fullscreen-toc-header", children: /* @__PURE__ */ jsx("span", { children: "\u76ee\u5f55" }) }),
        /* @__PURE__ */ jsx("div", { className: "min-h-0 flex-1 overflow-auto", children: /* @__PURE__ */ jsx(TocPanel, { content: editContent, onJumpToHeading: scrollFullscreenPreviewToHeading }) })
      ] }),
      /* @__PURE__ */ jsx("div", { ref: fullscreenPreviewViewportRef, className: `fullscreen-preview-viewport ${fullscreenTocOpen ? "with-toc" : ""} ${fullscreenAnnotateEnabled ? "is-annotating" : ""} ${laserPointerEnabled ? "is-laser-pointer cursor-none select-none touch-none" : ""} ${fullscreenPanActive ? previewPanning ? "cursor-grabbing select-none touch-none" : "cursor-grab touch-none" : ""}`, onWheel: handleFullscreenPreviewWheel, onMouseMove: handleFullscreenPreviewMouseMove, onClick: handleFullscreenAnnotationClick, onMouseUp: rememberFullscreenSelection, onKeyUp: rememberFullscreenSelection, onMouseLeave: () => setLaserPoint(null), onPointerDown: handleFullscreenPreviewPointerDown, onPointerMove: handleFullscreenPreviewPointerMove, onPointerUp: handleFullscreenPreviewPointerUp, onPointerCancel: handleFullscreenPreviewPointerUp, children: /* @__PURE__ */ jsx("div", { style: { transform: `scale(${previewScale / 100})`, transformOrigin: "top left", width: `${10000 / previewScale}%`, minHeight: `${10000 / previewScale}%` }, children: renderPreviewMarkdown(false) }) })
    ] }),
    laserPointerEnabled && laserPoint && /* @__PURE__ */ jsx("div", { className: "laser-pointer-dot", style: { left: laserPoint.x, top: laserPoint.y } }),
    renderLinkDialog(),
    renderCommentDialog(),
    renderAiContinueDialog(),
    renderAiPromptDialog(),
    renderAiReviewDialog(),
    renderAiBusyOverlay(),
    contextMenu?.source === "preview" && renderEditorContextMenu(),
    renderTagPopover(),
    imageZoom && /* @__PURE__ */ jsxs("div", { className: "image-zoom-backdrop", onClick: () => setImageZoom(null), children: [
      /* @__PURE__ */ jsx("button", { className: "image-zoom-close", onClick: () => setImageZoom(null), children: /* @__PURE__ */ jsx(X, { size: 18 }) }),
      /* @__PURE__ */ jsx("img", { src: imageZoom.src, alt: imageZoom.alt, className: "image-zoom-img", onClick: (event) => event.stopPropagation() })
    ] })
  ] });
  const mapEditorScrollToPreview = (editorScrollTop, fallbackTop) => {
    if (sharedScrollMetrics.editorScrollable <= 1 || sharedScrollMetrics.previewScrollable <= 1) return fallbackTop;
    if (editorScrollTop <= 1) return 0;
    if (editorScrollTop >= sharedScrollMetrics.editorScrollable - 1) return sharedScrollMetrics.previewScrollable;
    const textarea = textAreaRef.current;
    const previewContent = previewContentRef.current;
    if (!textarea || !previewContent) return fallbackTop;
    const editorLine = getEditorLineForScrollTop(textarea, editContent, editorScrollTop);
    const { previous, next } = getPreviewElementsForSourceLine(previewContent, editorLine);
    if (!previous) return fallbackTop;
    let targetTop = 0;
    const previousBounds = getPreviewElementBounds(previous, previewContent);
    if (previous.endLine && previous.endLine > previous.line) {
      if (editorLine < previous.endLine) {
        const contentBounds = getPreviewContentBounds(previous, previewContent);
        const progress = (editorLine - previous.line) / (previous.endLine - previous.line);
        targetTop = contentBounds.top + contentBounds.height * clampNumber(progress, 0, 1);
      } else if (next && next.line !== previous.line) {
        const progress = (editorLine - previous.endLine) / (next.line - previous.endLine);
        const previousEnd = previousBounds.top + previousBounds.height;
        const nextTop = getPreviewElementBounds(next, previewContent).top;
        targetTop = previousEnd + (nextTop - previousEnd) * clampNumber(progress, 0, 1);
      } else {
        targetTop = previousBounds.top + previousBounds.height;
      }
    } else if (next && next.line !== previous.line) {
      const progress = (editorLine - previous.line) / (next.line - previous.line);
      const previousEnd = previousBounds.top + previousBounds.height;
      const nextTop = getPreviewElementBounds(next, previewContent).top;
      targetTop = previousEnd + (nextTop - previousEnd) * clampNumber(progress, 0, 1);
    } else {
      const progress = editorLine - Math.floor(editorLine);
      targetTop = previousBounds.top + previousBounds.height * clampNumber(progress, 0, 1);
    }
    return clampNumber(targetTop, 0, sharedScrollMetrics.previewScrollable);
  };
  const syncedScrollRatio = sharedScrollMetrics.scrollable > 0 ? sharedScrollTop / sharedScrollMetrics.scrollable : 0;
  const editorSyncedScrollTop = syncedScrollRatio * sharedScrollMetrics.editorScrollable;
  const previewSyncedScrollTop = mapEditorScrollToPreview(editorSyncedScrollTop, syncedScrollRatio * sharedScrollMetrics.previewScrollable);
  if (!file) return /* @__PURE__ */ jsxs("div", { className: "relative flex-1 flex flex-col h-full overflow-hidden min-w-0", children: [
    renderEditorHeader(),
    /* @__PURE__ */ jsx("div", { className: "flex-1 flex items-center justify-center text-text-light-secondary dark:text-text-dark-secondary", children: /* @__PURE__ */ jsxs("div", { className: "text-center", children: [
      /* @__PURE__ */ jsx("img", { src: `${import.meta.env.BASE_URL}icon.png`, alt: "king wiki logo", className: "mx-auto mb-5 h-20 w-20 object-contain opacity-90" }),
      /* @__PURE__ */ jsx("h1", { className: "text-xl font-semibold text-text-light dark:text-text-dark", children: "\u6B22\u8FCE\u4F7F\u7528\uFF1Aking wiki" }),
      /* @__PURE__ */ jsx("p", { className: "mt-2 text-sm", children: "\u966A\u4F60\u4E66\u5199\u8D70\u8FC7\u7B14\u5C16\u7684\u5C81\u6708" })
    ] }) })
  ] });
  return /* @__PURE__ */ jsxs("div", { className: "relative flex-1 flex flex-col h-full overflow-hidden min-w-0", children: [
    /* @__PURE__ */ jsx("input", { ref: imageInputRef, type: "file", accept: "image/*", className: "absolute h-0 w-0 opacity-0 pointer-events-none", tabIndex: -1, onChange: handleImageInputChange }),
    /* @__PURE__ */ jsx("input", { ref: fileInputRef, type: "file", className: "absolute h-0 w-0 opacity-0 pointer-events-none", tabIndex: -1, onChange: handleFileInputChange }),
    /* @__PURE__ */ jsx("input", { ref: colorInputRef, type: "color", className: "absolute h-px w-px opacity-0 pointer-events-none", tabIndex: -1, onChange: handleColorInputChange }),
    renderEditorHeader(),
    renderToolbar(),
    renderFindBar(),
    renderHistoryPanel(),
    renderLinkDialog(),
    renderCommentDialog(),
    renderAiContinueDialog(),
    renderAiPromptDialog(),
    renderAiReviewDialog(),
    renderAiBusyOverlay(),
    viewMode === "both" ? /* @__PURE__ */ jsxs("div", { className: "flex-1 grid grid-cols-[minmax(0,1fr)_14px_minmax(0,1fr)] overflow-hidden", children: [
      /* @__PURE__ */ jsxs("div", { ref: editorViewportRef, className: "relative group overflow-hidden", onWheel: handleSyncedWheel, children: [
        renderFloatingCopyButton("editor"),
        /* @__PURE__ */ jsx("div", { ref: editorContentRef, style: { transform: `translateY(-${editorSyncedScrollTop}px)` }, children: renderEditableArea(true) })
      ] }),
      /* @__PURE__ */ jsx("div", { ref: sharedScrollRef, className: "shared-scrollbar border-x border-border-light dark:border-border-dark bg-surface-light-alt dark:bg-surface-dark-alt", onScroll: handleSharedScroll, children: /* @__PURE__ */ jsx("div", { style: { height: sharedScrollHeight } }) }),
      /* @__PURE__ */ jsxs("div", { ref: previewViewportRef, className: "relative group overflow-hidden", onWheel: handleSyncedWheel, children: [
        renderFloatingCopyButton("preview"),
        /* @__PURE__ */ jsx("div", { ref: previewContentRef, style: { transform: `translateY(-${previewSyncedScrollTop}px)` }, children: renderScaledPreview(false) }),
        renderPreviewRawEditor()
      ] })
    ] }) : viewMode === "edit" ? /* @__PURE__ */ jsxs("div", { ref: editorViewportRef, className: "relative group flex-1 overflow-auto", children: [
      renderFloatingCopyButton("editor"),
      /* @__PURE__ */ jsx("div", { ref: editorContentRef, children: renderEditableArea(false) })
    ] }) : /* @__PURE__ */ jsxs("div", { ref: previewViewportRef, className: "relative group flex-1 overflow-auto", children: [
      renderFloatingCopyButton("preview"),
      /* @__PURE__ */ jsx("div", { ref: previewContentRef, children: renderPreview() }),
      renderPreviewRawEditor()
    ] }),
    renderWordStatsOverlay(),
    renderPreviewControls(),
    contextMenu?.source === "preview" && renderEditorContextMenu(),
    renderTagPopover(),
    imageZoom && /* @__PURE__ */ jsxs("div", { className: "image-zoom-backdrop", onClick: () => setImageZoom(null), children: [
      /* @__PURE__ */ jsx("button", { className: "image-zoom-close", onClick: () => setImageZoom(null), children: /* @__PURE__ */ jsx(X, { size: 18 }) }),
      /* @__PURE__ */ jsx("img", { src: imageZoom.src, alt: imageZoom.alt, className: "image-zoom-img", onClick: (event) => event.stopPropagation() })
    ] })
  ] });
}
export {
  MarkdownEditor
};
