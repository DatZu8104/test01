import { Box } from "@/components/ui/box";
import { Image } from "expo-image";
import React from "react";
import { TouchableOpacity } from "react-native";

import CustomIcon from "./CustomIcon/CustomIcon";

interface PhotoThumbnailProps {
  uri: string;
  isSelected: boolean;
  onSelect: () => void;
  onDelete?: () => void;
  size?: number;
  showDeleteIcon?: boolean;
  dimOnSelect?: boolean; // Whether to dim the image when selected (default: true)
}

const PhotoThumbnail = ({
  uri,
  isSelected,
  onSelect,
  onDelete,
  size = 58,
  showDeleteIcon = true,
  dimOnSelect = true,
}: PhotoThumbnailProps) => {
  return (
    <TouchableOpacity onPress={onSelect}>
      <Box
        className={`rounded-xl overflow-hidden ${
          isSelected ? "border-2 border-[#FDFEFE]" : "border border-[#DDDCDB]"
        }`}
        style={{ width: size, height: size }}
      >
        <Image
          source={{ uri }}
          className="w-full h-full"
          style={{ opacity: isSelected && dimOnSelect ? 0.7 : 1 }}
        />
        {isSelected && showDeleteIcon && onDelete && (
          <TouchableOpacity
            onPress={onDelete}
            className="absolute inset-0 items-center justify-center"
          >
            <CustomIcon name="trash-2" size={22} color="#FFFFFF" />
          </TouchableOpacity>
        )}
      </Box>
    </TouchableOpacity>
  );
};

export default PhotoThumbnail;
