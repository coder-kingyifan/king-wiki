const fs=require('fs');
const p='src/components/editor/MarkdownEditor.tsx';
let c=fs.readFileSync(p,'utf8');
c=c.replace('function createMdComponents(folderPath, onZoom, activePreviewEditLine = null, activePreviewRawEditor = null) {','function createMdComponents(folderPath, onZoom, previewInlineEditor = null, activePreviewRawEditor = null, inlineEditorHandlers 
= {}) {');
c=c.replace(/const className = \[props\.className, hasLine \? [^\n]+activePreviewEditLine === line[^\n]+\n/,'const active = hasLine && previewInlineEditor?.line === line;\n    const className = [props.className, hasLine ? "preview-editable-block" : "", a
ctive ? "preview-editing-block" : ""].filter(Boolean).join(" ");\n');
c=c.replace(/contentEditable: activePreviewEditLine === line,\r?\n        suppressContentEditableWarning: true,\r?\n        tabIndex: activePreviewEditLine === line \? 0 : void 0/,'tabIndex: 0');
const ins='  const editableBlockChildren = (line, children) => previewInlineEditor?.line === line ? jsx("textarea", { className: "preview-inline-textarea", value: previewInlineEditor.value, autoFocus: true, spellCheck: true, onChange: (event) => inlineEd
itorHandlers.onChange?.(event.target.value), onBlur: () => inlineEditorHandlers.onBlur?.(), onKeyDown: (event) => inlineEditorHandlers.onKeyDown?.(event), onClick: (event) => event.stopPropagation(), onMouseDown: (event) => event.stopPropagation() }) : c
if(!c.includes('preview-inline-textarea')) c=c.replace('  const rawEditableProps = (props, type) => {',ins+'  const rawEditableProps = (props, type) => {');
for(const tag of ['p','li','h1','h2','h3','h4','h5','h6']){
 const re=new RegExp('    '+tag+': \\(\\{ children, \\.\\.\\.props \\}\\) => /\\* @__PURE__ \\*/ jsx\\("'+tag+'"[^\\n]+');
 const extra=tag[0]==='h'?', { id: slugify(String(children)) }':'';
 const line='    '+tag+': ({ children, ...props }) => { const line = Number(props["data-source-line"] || props["data-line"]); return /* @__PURE__ */ jsx("'+tag+'", { ...editableBlockProps(props'+extra+'), children: editableBlockChildren(line, children) }
 c=c.replace(re,line);
}
fs.writeFileSync(p,c,'utf8');
