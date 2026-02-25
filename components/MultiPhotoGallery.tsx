import { CameraCapturedPicture } from "expo-camera";
import React from "react";
import { FlatList } from "react-native";

import PhotoThumbnail from "./PhotoThumbnail";

interface MultiPhotoGalleryProps {
  photos: CameraCapturedPicture[];
  currentPhotoIndex: number;
  onSelectPhoto: (index: number, photo: CameraCapturedPicture) => void;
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
