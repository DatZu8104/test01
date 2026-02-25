import { Avatar, AvatarImage } from "@/components/ui/avatar";
import { Pressable } from "@/components/ui/pressable";
import { FontAwesome } from "@expo/vector-icons";
import classNames from "classnames";
import React, { useState } from "react";
import { Text, View } from "react-native";

export function getColorFromName(name: string) {
  const colors = [
    { bg: "#E8C4B0", text: "#713E21" },
    { bg: "#B0DAE8", text: "#226372" },
    { bg: "#E8DAB0", text: "#725E22" },
    { bg: "#E8B0B0", text: "#722222" },
    { bg: "#B5B0E8", text: "#292272" },
    { bg: "#D3E8B0", text: "#557222" },
    { bg: "#E8B0CE", text: "#72224D" },
  ];
  const index = name.charCodeAt(0) % colors.length;
  return colors[index];
}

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
  const bgColor = getColorFromName(userName || "U").bg;
  const textColor = getColorFromName(userName || "U").text;

  return (
    <Avatar
      size={size}
      className={classNames("relative", className)}
      style={{
        backgroundColor: bgColor,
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
