import React from "react";
import {
  View,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
} from "react-native";
import { Image } from "expo-image";
import { Text } from "@/components/ui/text";

interface ImageGridViewProps {
  imageUrls: string[];
  onPressImage?: (index: number) => void;
  maxVisible?: number; // Maximum images to show before "+N", default 4
  gridWidth?: number; // Width of the entire grid
  imageGap?: number; // Gap between images
  loading?: boolean; // Show loading overlay on all images
}

const DEFAULT_GRID_WIDTH = 240;
const DEFAULT_IMAGE_GAP = 4;
const DEFAULT_MAX_VISIBLE = 4;

export const ImageGridView: React.FC<ImageGridViewProps> = ({
  imageUrls,
  onPressImage,
  maxVisible = DEFAULT_MAX_VISIBLE,
  gridWidth = DEFAULT_GRID_WIDTH,
  imageGap = DEFAULT_IMAGE_GAP,
  loading = false,
}) => {
  const totalImages = imageUrls.length;
  const visibleImages = imageUrls.slice(0, maxVisible);
  const remainingCount = Math.max(0, totalImages - maxVisible);

  const renderImage = (url: string, index: number, showOverlay: boolean) => {
    return (
      <TouchableOpacity
        key={index}
        activeOpacity={0.9}
        onPress={() => onPressImage?.(index)}
        style={[
          styles.imageContainer,
          index === 0 && {
            borderTopLeftRadius: 16,
            borderLeftWidth: 2,
            borderTopWidth: 2,
          },
          index === 1 && {
            borderTopRightRadius: 16,
            borderRightWidth: 2,
            borderTopWidth: 2,
          },
          index === 2 && {
            borderBottomLeftRadius: 16,
            borderBottomWidth: 2,
            borderLeftWidth: 2,
          },
          index === 3 && {
            borderBottomRightRadius: 16,
            borderBottomWidth: 2,
            borderRightWidth: 2,
          },
        ]}
      >
        <Image source={{ uri: url }} style={styles.image} contentFit="cover" />
        {showOverlay && remainingCount > 0 && (
          <View style={styles.overlay}>
            <Text style={styles.overlayText}>+{remainingCount}</Text>
          </View>
        )}
      </TouchableOpacity>
    );
  };

  // Content width accounts for images not using gap (halfWidth * 2 = gridWidth - imageGap)
  const contentWidth = totalImages === 1 ? gridWidth : gridWidth - imageGap;

  const renderLoadingOverlay = () => {
    if (!loading) return null;
    return (
      <View
        style={[styles.loadingOverlay, { width: contentWidth }]}
        pointerEvents="none"
      >
        <ActivityIndicator size="large" color="#ffffff" />
      </View>
    );
  };

  // Handle different image counts
  if (totalImages === 0) return null;

  if (totalImages === 1) {
    // Single image - full width
    return (
      <View style={[styles.container, { width: gridWidth }]}>
        <TouchableOpacity
          activeOpacity={0.9}
          onPress={() => onPressImage?.(0)}
          style={styles.singleImageContainer}
        >
          <Image
            source={{ uri: imageUrls[0] }}
            style={styles.singleImage}
            contentFit="cover"
          />
        </TouchableOpacity>
        {renderLoadingOverlay()}
      </View>
    );
  }

  if (totalImages === 2) {
    // Two images - side by side, tall
    const halfWidth = (gridWidth - imageGap) / 2;
    return (
      <View style={[styles.container, { width: gridWidth }]}>
        <View style={[styles.row]}>
          {imageUrls.slice(0, 2).map((url, index) => (
            <TouchableOpacity
              key={index}
              activeOpacity={0.9}
              onPress={() => onPressImage?.(index)}
              style={[
                styles.imageContainer,
                { width: halfWidth, flex: undefined, aspectRatio: 0.5 },
                index === 0 && {
                  borderTopLeftRadius: 16,
                  borderBottomLeftRadius: 16,
                  borderLeftWidth: 2,
                  borderTopWidth: 2,
                  borderBottomWidth: 2,
                },
                index === 1 && {
                  borderTopRightRadius: 16,
                  borderBottomRightRadius: 16,
                  borderRightWidth: 2,
                  borderTopWidth: 2,
                  borderBottomWidth: 2,
                },
              ]}
            >
              <Image
                source={{ uri: url }}
                style={styles.image}
                contentFit="cover"
              />
            </TouchableOpacity>
          ))}
        </View>
        {renderLoadingOverlay()}
      </View>
    );
  }

  if (totalImages === 3) {
    // Three images - 1 tall on left, 2 stacked on right
    const halfWidth = (gridWidth - imageGap) / 2;
    return (
      <View style={[styles.container, { width: gridWidth }]}>
        <View style={[styles.row]}>
          {/* Left: tall image */}
          <TouchableOpacity
            activeOpacity={0.9}
            onPress={() => onPressImage?.(0)}
            style={[
              styles.imageContainer,
              {
                aspectRatio: 0.5,
                width: halfWidth,
                flex: undefined,
                borderTopLeftRadius: 16,
                borderBottomLeftRadius: 16,
                borderLeftWidth: 2,
                borderTopWidth: 2,
                borderBottomWidth: 2,
              },
            ]}
          >
            <Image
              source={{ uri: imageUrls[0] }}
              style={styles.image}
              contentFit="cover"
            />
          </TouchableOpacity>
          {/* Right: 2 stacked images */}
          <View style={[styles.col, { width: halfWidth }]}>
            {imageUrls.slice(1, 3).map((url, index) => (
              <TouchableOpacity
                key={index + 1}
                activeOpacity={0.9}
                onPress={() => onPressImage?.(index + 1)}
                style={[
                  styles.imageContainer,
                  { aspectRatio: 1 },
                  index === 0 && {
                    borderTopRightRadius: 16,
                    borderTopWidth: 2,
                    borderRightWidth: 2,
                  },
                  index === 1 && {
                    borderBottomRightRadius: 16,
                    borderBottomWidth: 2,
                    borderRightWidth: 2,
                  },
                ]}
              >
                <Image
                  source={{ uri: url }}
                  style={styles.image}
                  contentFit="cover"
                />
              </TouchableOpacity>
            ))}
          </View>
        </View>
        {renderLoadingOverlay()}
      </View>
    );
  }

  // Four or more images - 2x2 grid
  return (
    <View style={[styles.container, { width: gridWidth }]}>
      {/* Top row */}
      <View style={[styles.row]}>
        {visibleImages
          .slice(0, 2)
          .map((url, index) => renderImage(url, index, false))}
      </View>

      {/* Bottom row */}
      <View style={[styles.row]}>
        {visibleImages.slice(2, 4).map((url, index) => {
          const actualIndex = index + 2;
          const isLast = actualIndex === maxVisible - 1;
          return renderImage(url, actualIndex, isLast);
        })}
      </View>
      {renderLoadingOverlay()}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    overflow: "hidden",
    position: "relative",
  },
  col: {
    flexDirection: "column",
  },
  row: {
    flexDirection: "row",
  },
  imageContainer: {
    flex: 1,
    aspectRatio: 1,
    overflow: "hidden",
    position: "relative",
    borderWidth: 1,
    borderColor: "#c7ebfc",
  },
  image: {
    width: "100%",
    height: "100%",
  },
  singleImageContainer: {
    width: "100%",
    borderRadius: 12,
    overflow: "hidden",
    height: 240,
  },
  singleImage: {
    width: "100%",
    height: "100%",
  },
  loadingOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(0, 0, 0, 0.3)",
    justifyContent: "center",
    alignItems: "center",
    borderRadius: 16,
  },
  overlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(0, 0, 0, 0.65)",
    justifyContent: "center",
    alignItems: "center",
    borderRadius: 8,
  },
  overlayText: {
    color: "white",
    fontSize: 20,
    fontWeight: "700",
  },
});

export default ImageGridView;
