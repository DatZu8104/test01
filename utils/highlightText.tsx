import React from "react";

import { Text as UIText } from "@/components/ui/text";

interface HighlightTextProps {
  text: string;
  searchQuery: string;
  highlightStyle?: {
    color?: string;
    fontWeight?: "normal" | "bold" | "medium" | "light";
  };
  defaultStyle?: {
    color?: string;
  };
  numberOfLines?: number;
  ellipsizeMode?: "head" | "middle" | "tail" | "clip";
  fontSize?: number;
}

/**
 * Highlights search keywords in text by making them bold and black
 * @param text - The text to highlight
 * @param searchQuery - The search query to highlight
 * @param highlightStyle - Style for highlighted text (default: black, bold)
 * @param defaultStyle - Style for non-highlighted text
 * @returns React element with highlighted keywords
 */
export const highlightSearchText = ({
  text,
  searchQuery,
  highlightStyle = { color: "#404040", fontWeight: "bold" },
  defaultStyle = { color: "#737373" },
  numberOfLines,
  ellipsizeMode,
  fontSize = 16,
}: HighlightTextProps): React.ReactElement => {
  if (!searchQuery || !text) {
    return (
      <UIText
        size="md"
        className="color-[#737373]"
        numberOfLines={numberOfLines}
        ellipsizeMode={ellipsizeMode}
        style={{ fontSize }}
      >
        {text}
      </UIText>
    );
  }

  // Escape special regex characters in search query
  const escapedQuery = searchQuery.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const regex = new RegExp(`(${escapedQuery})`, "gi");
  const parts = text.split(regex);

  return (
    <UIText
      size="md"
      className="color-[#737373] font-normal"
      numberOfLines={numberOfLines}
      ellipsizeMode={ellipsizeMode}
      style={{ fontSize }}
    >
      {parts.map((part, index) => {
        // When using split with capture group, odd indices are matches
        // Even indices (0, 2, 4...) are non-matches
        const isMatch = index % 2 === 1 && part.length > 0;

        if (isMatch) {
          return (
            <UIText
              key={index}
              size="md"
              style={{
                color: highlightStyle.color || "#404040",
                fontWeight: highlightStyle.fontWeight || "bold",
                fontSize,
              }}
            >
              {part}
            </UIText>
          );
        }
        return <React.Fragment key={index}>{part}</React.Fragment>;
      })}
    </UIText>
  );
};
