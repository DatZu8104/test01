import React from "react";
import { FlatList } from "react-native";

import PhotoThumbnail from "./PhotoThumbnail";

import type { SelectedMediaItem } from "@/types/media";

interface MultiPhotoGalleryProps {
  photos: SelectedMediaItem[];
  currentPhotoIndex: number;
  onSelectPhoto: (index: number, photo: SelectedMediaItem) => void;
  onDeletePhoto?: (index: number) => void;
  showDeleteIcon?: boolean;
  dimOnSelect?: boolean;
}

const MultiPhotoGallery = ({
  photos,
  currentPhotoIndex,
  onSelectPhoto,
  onDeletePhoto,
  showDeleteIcon = true,
  dimOnSelect = true,
}: MultiPhotoGalleryProps) => {
  return (
    <FlatList
      horizontal
      showsHorizontalScrollIndicator={false}
      data={photos}
      contentContainerClassName="flex-grow justify-center gap-2"
      renderItem={({ item: photo, index }) => (
        <PhotoThumbnail
          uri={photo.uri || ""}
          isVideo={photo.mediaType === "video"}
          isSelected={index === currentPhotoIndex}
          onSelect={() => onSelectPhoto(index, photo)}
          onDelete={onDeletePhoto ? () => onDeletePhoto(index) : undefined}
          showDeleteIcon={showDeleteIcon}
          dimOnSelect={dimOnSelect}
        />
      )}
      keyExtractor={(item) => item.uri || ""}
    />
  );
};

export default MultiPhotoGallery;
