import Logger from "@/api/Logger";
import { Box } from "@/components/ui/box";
import { Image } from "expo-image";
import * as VideoThumbnails from "expo-video-thumbnails";
import React, { useEffect, useState } from "react";
import { TouchableOpacity } from "react-native";

import CustomIcon from "./CustomIcon/CustomIcon";

interface PhotoThumbnailProps {
  uri: string;
  isVideo?: boolean;
  isSelected: boolean;
  onSelect: () => void;
  onDelete?: () => void;
  size?: number;
  showDeleteIcon?: boolean;
  dimOnSelect?: boolean;
}

const PhotoThumbnail = ({
  uri,
  isVideo = false,
  isSelected,
  onSelect,
  onDelete,
  size = 58,
  showDeleteIcon = true,
  dimOnSelect = true,
}: PhotoThumbnailProps) => {
  const [thumbnailUri, setThumbnailUri] = useState<string | null>(uri || null);

  useEffect(() => {
    let cancelled = false;
    const loadThumbnail = async () => {
      if (!uri) {
        if (!cancelled) setThumbnailUri(null);
        return;
      }
      if (!isVideo) {
        if (!cancelled) setThumbnailUri(uri);
        return;
      }
      try {
        const { uri: thumbUri } = await VideoThumbnails.getThumbnailAsync(uri, {
          time: 0,
        });
        if (!cancelled) setThumbnailUri(thumbUri);
      } catch (error) {
        Logger.error(
          "[PhotoThumbnail] Failed to generate video thumbnail",
          error,
        );
        if (!cancelled) setThumbnailUri(null);
      }
    };
    void loadThumbnail();
    return () => {
      cancelled = true;
    };
  }, [isVideo, uri]);

  return (
    <TouchableOpacity onPress={onSelect}>
      <Box
        className={`rounded-xl overflow-hidden ${
          isSelected ? "border-2 border-[#FDFEFE]" : "border border-[#DDDCDB]"
        }`}
        style={{ width: size, height: size }}
      >
        {thumbnailUri && (
          <Image
            source={{ uri: thumbnailUri }}
            className="w-full h-full"
            style={{ opacity: isSelected && dimOnSelect ? 0.7 : 1 }}
          />
        )}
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
