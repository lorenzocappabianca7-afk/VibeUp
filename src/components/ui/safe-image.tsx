"use client";

import Image, { type ImageProps } from "next/image";
import type { CSSProperties } from "react";
import { cn } from "@/lib/utils";

interface SafeImageProps extends Omit<ImageProps, "src"> {
  src?: string | null;
}

const noUserDragStyle = { WebkitUserDrag: "none" } as CSSProperties;

export function isDataImageUrl(src: string) {
  return src.startsWith("data:");
}

export function hasImageSrc(src: string | null | undefined): src is string {
  return typeof src === "string" && src.trim().length > 0;
}

function MissingImagePlaceholder({
  alt,
  className,
  fill,
  width,
  height,
  style,
}: {
  alt: string;
  className?: string;
  fill?: boolean;
  width?: ImageProps["width"];
  height?: ImageProps["height"];
  style?: CSSProperties;
}) {
  const labelled = alt.trim().length > 0;

  return (
    <span
      role={labelled ? "img" : undefined}
      aria-label={labelled ? alt : undefined}
      aria-hidden={labelled ? undefined : true}
      className={cn(
        "block bg-surface-2",
        fill && "absolute inset-0 h-full w-full",
        className,
      )}
      style={{
        ...noUserDragStyle,
        ...(!fill && width != null ? { width } : null),
        ...(!fill && height != null ? { height } : null),
        ...style,
      }}
    />
  );
}

export function SafeImage({
  src,
  alt,
  className,
  draggable = false,
  ...props
}: SafeImageProps) {
  if (!hasImageSrc(src)) {
    return (
      <MissingImagePlaceholder
        alt={typeof alt === "string" ? alt : ""}
        className={className}
        fill={Boolean(props.fill)}
        width={props.width}
        height={props.height}
        style={props.style}
      />
    );
  }

  const resolvedSrc = src.trim();

  if (isDataImageUrl(resolvedSrc)) {
    const { fill, sizes, priority, style, ...imgProps } = props;
    void sizes;
    void priority;

    if (fill) {
      return (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={resolvedSrc}
          alt={alt}
          className={className}
          draggable={draggable}
          style={{
            objectFit: "cover",
            width: "100%",
            height: "100%",
            ...noUserDragStyle,
            ...style,
          }}
        />
      );
    }

    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={resolvedSrc}
        alt={alt}
        className={className}
        draggable={draggable}
        style={{ ...noUserDragStyle, ...style }}
        {...imgProps}
      />
    );
  }

  return (
    <Image
      src={resolvedSrc}
      alt={alt}
      className={className}
      draggable={draggable}
      {...props}
      style={{ ...noUserDragStyle, ...(props.style ?? {}) }}
    />
  );
}
