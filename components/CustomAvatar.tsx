import { Avatar, AvatarImage } from "@/components/ui/avatar";
import { Pressable } from "@/components/ui/pressable";
import { FontAwesome } from "@expo/vector-icons";
import classNames from "classnames";
import React, { useState } from "react";
import { Text, View } from "react-native";

// Utility functions to generate pseudo-random colors and initials based on channel or user name
export function getColorFromName(name: string) {
  const colors = [
    { bg: "#E8C4B0", text: "#713E21", border: "#E2B69C" },
    { bg: "#B0DAE8", text: "#226372", border: "#9DD0E2" },
    { bg: "#E8DAB0", text: "#725E22", border: "#E2D09D" },
    { bg: "#E8B0B0", text: "#722222", border: "#E29D9D" },
    { bg: "#B5B0E8", text: "#292272", border: "#A39DE2" },
    { bg: "#D3E8B0", text: "#557222", border: "#C8E29D" },
    { bg: "#E8B0CE", text: "#72224D", border: "#E29DC2" },
  ];
  const index = name.charCodeAt(0) % colors.length;
  return colors[index]!;
}

// Function to generate initials for avatar fallback text
export function getAvatarInitials(name: string): string {
  if (!name || name.trim().length === 0) return "U";

  const trimmedName = name.trim();
  const words = trimmedName.split(/\s+/);

  if (words.length === 1) {
    // Single word: take first 2 characters
    return trimmedName.substring(0, 2).toUpperCase();
  } else {
    // Multiple words: take first letter of first 2 words
    return words
      .slice(0, 2)
      .map((word) => word.charAt(0))
      .join("")
      .toUpperCase();
  }
}

// Map font sizes to avatar sizes
export const fontSizeMap = {
  xs: 8,
  sm: 10,
  md: 16,
  lg: 20,
  xl: 24,
  "2xl": 28,
};

type CustomAvatarProps = {
  size?: "xs" | "sm" | "md" | "lg" | "xl" | "2xl";
  userName: string;
  profileUrl?: string;
  showEditIcon?: boolean;
  className?: string;
  onPressPencil?: () => void;
} & Omit<React.ComponentProps<typeof Avatar>, "size">;

// CustomAvatar component that handles both image and initials-based avatars, with dynamic colors and an optional edit icon
const CustomAvatar: React.FC<CustomAvatarProps> = ({
  size = "lg",
  userName,
  profileUrl,
  showEditIcon = false,
  className,
  onPressPencil,
  ...restProps
}) => {
  const [imageError, setImageError] = useState(false);
  const hasValidImage = Boolean(profileUrl) && !imageError;
  const {
    bg: bgColor,
    text: textColor,
    border: borderColor,
  } = getColorFromName(userName || "U");

  return (
    <Avatar
      size={size}
      className={classNames("relative", className)}
      style={{
        backgroundColor: bgColor,
        borderWidth: 1,
        // Colored border when showing initials; gray when showing a photo
        borderColor: hasValidImage ? "#E0E0E0" : borderColor,
      }}
      {...restProps}
    >
      {hasValidImage ? (
        <AvatarImage
          source={{ uri: profileUrl }}
          style={{ objectFit: "cover" }}
          onError={() => setImageError(true)}
        />
      ) : (
        <View
          style={{
            flex: 1,
            justifyContent: "center",
            alignItems: "center",
            width: "100%",
            height: "100%",
          }}
        >
          <Text
            style={{
              color: textColor,
              fontSize: fontSizeMap[size],
              fontFamily: "NunitoBold",
            }}
          >
            {getAvatarInitials(userName || "User")}
          </Text>
        </View>
      )}
      {showEditIcon && (
        <Pressable
          className="absolute w-[20] h-[20] bg-background-25 rounded-full bottom-0 -right-[8] flex items-center justify-center"
          onPress={onPressPencil}
        >
          <FontAwesome name="pencil" size={14} color="black" />
        </Pressable>
      )}
    </Avatar>
  );
};

export default CustomAvatar;
