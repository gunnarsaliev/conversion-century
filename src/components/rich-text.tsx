import { cloneElement, isValidElement, type ComponentProps } from "react";
import {
  RichText as PayloadRichText,
  type JSXConverter,
  type JSXConvertersFunction,
} from "@payloadcms/richtext-lexical/react";
import type { DefaultNodeTypes } from "@payloadcms/richtext-lexical";

import { EXTERNAL_LINK_REL, isExternalHref } from "@/lib/external-link";

// Wraps a default link converter so links to other sites get EXTERNAL_LINK_REL
// on top of whatever Payload renders (href, newTab → target="_blank").
function withExternalRel<T extends { type: string }>(
  converter: JSXConverter<T> | undefined,
): JSXConverter<T> | undefined {
  if (typeof converter !== "function") return converter;
  return (args) => {
    const element = converter(args);
    if (
      isValidElement<{ href?: string; rel?: string }>(element) &&
      isExternalHref(element.props.href)
    ) {
      return cloneElement(element, { rel: EXTERNAL_LINK_REL });
    }
    return element;
  };
}

// Lexical text format bit for bold (renders as <strong>).
const IS_BOLD = 1;

type LexicalNode = { type?: string; format?: unknown; children?: LexicalNode[] };

// Headings are styled bold already; editors often bold them too, which renders
// <h2><strong>…</strong></h2>. Clears the bold bit on text inside headings
// so the heading holds plain text (the CMS content is left as is).
function unboldHeadings<T>(data: T): T {
  const walk = (node: LexicalNode, inHeading: boolean): LexicalNode => {
    const heading = inHeading || node.type === "heading";
    const format =
      heading && node.type === "text" && typeof node.format === "number"
        ? node.format & ~IS_BOLD
        : node.format;
    return {
      ...node,
      format,
      ...(node.children && { children: node.children.map((child) => walk(child, heading)) }),
    };
  };
  const root = (data as { root?: LexicalNode } | null)?.root;
  return root ? ({ ...data, root: walk(root, false) } as T) : data;
}

type RichTextProps = Omit<ComponentProps<typeof PayloadRichText>, "converters"> & {
  converters?: JSXConvertersFunction<DefaultNodeTypes>;
};

/**
 * Payload's RichText with external links marked nofollow. Use this instead
 * of importing RichText from @payloadcms/richtext-lexical/react directly.
 */
const RichText = ({ converters, data, ...props }: RichTextProps) => {
  const withRel: JSXConvertersFunction<DefaultNodeTypes> = (args) => {
    const base = converters ? converters(args) : args.defaultConverters;
    return {
      ...base,
      link: withExternalRel(base.link),
      autolink: withExternalRel(base.autolink),
    };
  };

  return <PayloadRichText converters={withRel} data={unboldHeadings(data)} {...props} />;
};

export { RichText };
