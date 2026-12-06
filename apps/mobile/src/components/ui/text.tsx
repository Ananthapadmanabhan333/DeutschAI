import { Text as RNText, type TextProps } from "react-native";

import { cn } from "@/lib/utils";

const variants = {
  display: "font-heading text-4xl text-foreground",
  title: "font-heading text-3xl text-foreground",
  heading: "font-heading text-xl text-foreground",
  subheading: "font-semibold text-lg text-foreground",
  body: "font-sans text-base text-foreground",
  label: "font-medium text-sm text-foreground",
  muted: "font-sans text-sm text-muted-foreground",
  caption: "font-sans text-xs text-muted-foreground",
} as const;

export type TextVariant = keyof typeof variants;
const HEADINGS: TextVariant[] = ["display", "title", "heading"];

/**
 * Typography. Display, title and heading use Playfair Display and are announced as headings;
 * everything else uses Inter. Text scales with the system font size.
 */
export function Text({
  variant = "body",
  className,
  ...props
}: TextProps & { variant?: TextVariant; className?: string }) {
  return (
    <RNText
      accessibilityRole={HEADINGS.includes(variant) ? "header" : undefined}
      maxFontSizeMultiplier={1.8}
      className={cn(variants[variant], className)}
      {...props}
    />
  );
}
