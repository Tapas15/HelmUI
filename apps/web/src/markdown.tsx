// @ts-nocheck
import MarkdownIt from 'markdown-it';
import { useMemo } from 'react';

const md = new MarkdownIt({ html: false, linkify: true, breaks: true });
export function AssistantMarkdown({ text }: { text: string }) {
  const html = useMemo(() => md.render(text || ''), [text]);
  return <div className="md" dangerouslySetInnerHTML={{ __html: html }} />;
}

