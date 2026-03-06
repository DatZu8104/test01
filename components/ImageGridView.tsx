import React, { useState, useCallback } from "react";
import {
  View,
  TouchableOpacity,
  StyleSheet,
  useWindowDimensions,
  type LayoutChangeEvent,
} from "react-native";
import { Image } from "expo-image";
import { Play } from "lucide-react-native";
import { Text } from "@/components/ui/text";
import LoadingIndicator from "./LoadingIndicator";

export interface GalleryMediaItem {
  url: string;
  isVideo: boolean;
  /** Actual playable video URL (may differ from thumbnail url used for grid display) */
  playbackUrl?: string;
}

interface ImageGridViewProps {
  imageUrls?: string[];
  mediaItems?: GalleryMediaItem[];
  onPressImage?: (index: number) => void;
  maxVisible?: number;
  gridWidth?: number;
  imageGap?: number;
  loading?: boolean;
}

const DEFAULT_GRID_WIDTH = 300;
const DEFAULT_IMAGE_GAP = 4;
const DEFAULT_MAX_VISIBLE = 4;
const HORIZONTAL_BORDER_PX = 6;

export const ImageGridView: React.FC<ImageGridViewProps> = ({
  imageUrls,
  mediaItems,
  onPressImage,
  maxVisible = DEFAULT_MAX_VISIBLE,
  gridWidth = DEFAULT_GRID_WIDTH,
  imageGap = DEFAULT_IMAGE_GAP,
  loading = false,
}) => {
  const { width: windowWidth } = useWindowDimensions();
  const [containerWidth, setContainerWidth] = useState<number | null>(null);

  const fallbackWidth = Math.min(
    gridWidth ?? DEFAULT_GRID_WIDTH,
    Math.max(0, windowWidth - 32),
  );
  const effectiveGridWidth = Math.max(
    1,
    Math.floor(containerWidth != null ? containerWidth : fallbackWidth),
  );

  const onLayout = useCallback((e: LayoutChangeEvent) => {
    const w = e.nativeEvent.layout.width;
    if (w > 0) setContainerWidth(w);
  }, []);

  const items: GalleryMediaItem[] =
    mediaItems ?? (imageUrls || []).map((url) => ({ url, isVideo: false }));

  const totalImages = items.length;
  const visibleItems = items.slice(0, maxVisible);
  const remainingCount = Math.max(0, totalImages - maxVisible);

  const renderVideoPlayIcon = (size: number) => (
    <View style={styles.playIconContainer}>
      <View
        style={[
          styles.playIconBg,
          { width: size, height: size, borderRadius: size / 2 },
        ]}
      >
        <Play size={size * 0.5} color="#FFFFFF" fill="#FFFFFF" />
      </View>
    </View>
  );

  const renderImage = (
    item: GalleryMediaItem,
    index: number,
    showOverlay: boolean,
    cellSize: number,
  ) => {
    return (
      <TouchableOpacity
        key={index}
        activeOpacity={0.9}
        onPress={() => onPressImage?.(index)}
        style={[
          styles.imageContainer,
          { width: cellSize, height: cellSize, flex: undefined },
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
        <Image
          source={{ uri: item.url }}
          style={[
            styles.image,
            index === 0 && { borderTopLeftRadius: 14 },
            index === 1 && { borderTopRightRadius: 14 },
            index === 2 && { borderBottomLeftRadius: 14 },
            index === 3 && { borderBottomRightRadius: 14 },
          ]}
          contentFit="cover"
        />
        {item.isVideo && !showOverlay && renderVideoPlayIcon(28)}
        {showOverlay && remainingCount > 0 && (
          <View style={styles.overlay}>
            <Text style={styles.overlayText}>+{remainingCount}</Text>
          </View>
        )}
      </TouchableOpacity>
    );
  };

  const renderLoadingOverlay = () => {
    if (!loading) return null;
    return (
      <View
        style={[styles.loadingOverlay, { width: effectiveGridWidth }]}
        pointerEvents="none"
      >
        <View
          style={{
            width: 36,
            height: 36,
            borderRadius: 1000,
            backgroundColor: "#FFFFFF",
            justifyContent: "center",
            alignItems: "center",
            elevation: 11,
          }}
        >
          <LoadingIndicator hideOverlay={true} size={30} mode="light" />
        </View>
      </View>
    );
  };

  if (totalImages === 0) return null;

  const gridContent = (() => {
    if (totalImages === 1) {
      const item = items[0]!;
      return (
        <View
          style={[
            styles.container,
            {
              width: effectiveGridWidth,
              maxWidth: effectiveGridWidth,
              borderRadius: 12,
            },
          ]}
        >
          <TouchableOpacity
            activeOpacity={0.9}
            onPress={() => onPressImage?.(0)}
            style={styles.singleImageContainer}
          >
            <Image
              source={{ uri: item.url }}
              style={[styles.singleImage]}
              contentFit="cover"
            />
            {item.isVideo && renderVideoPlayIcon(48)}
          </TouchableOpacity>
          {renderLoadingOverlay()}
        </View>
      );
    }

    if (totalImages === 2) {
      const halfWidth = Math.floor(effectiveGridWidth / 2);
      return (
        <View
          style={[
            styles.container,
            { width: effectiveGridWidth, maxWidth: effectiveGridWidth },
          ]}
        >
          <View style={[styles.row]}>
            {items.slice(0, 2).map((item, index) => (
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
                  source={{ uri: item.url }}
                  style={[
                    styles.image,
                    index === 0 && {
                      borderTopLeftRadius: 14,
                      borderBottomLeftRadius: 14,
                    },
                    index === 1 && {
                      borderTopRightRadius: 14,
                      borderBottomRightRadius: 14,
                    },
                  ]}
                  contentFit="cover"
                />
                {item.isVideo && renderVideoPlayIcon(32)}
              </TouchableOpacity>
            ))}
          </View>
          {renderLoadingOverlay()}
        </View>
      );
    }

    if (totalImages === 3) {
      const halfWidth = Math.floor(effectiveGridWidth / 2);
      const firstItem = items[0]!;
      return (
        <View
          style={[
            styles.container,
            { width: effectiveGridWidth, maxWidth: effectiveGridWidth },
          ]}
        >
          <View style={[styles.row]}>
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
                source={{ uri: firstItem.url }}
                style={[
                  styles.image,
                  { borderTopLeftRadius: 14, borderBottomLeftRadius: 14 },
                ]}
                contentFit="cover"
              />
              {firstItem.isVideo && renderVideoPlayIcon(32)}
            </TouchableOpacity>
            <View style={[styles.col, { width: halfWidth }]}>
              {items.slice(1, 3).map((item, index) => (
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
                    source={{ uri: item.url }}
                    style={[
                      styles.image,
                      index === 0 && { borderTopRightRadius: 14 },
                      index === 1 && { borderBottomRightRadius: 14 },
                    ]}
                    contentFit="cover"
                  />
                  {item.isVideo && renderVideoPlayIcon(28)}
                </TouchableOpacity>
              ))}
            </View>
          </View>
          {renderLoadingOverlay()}
        </View>
      );
    }

    // Four or more items - 2x2 grid
    const cellSize = Math.floor(effectiveGridWidth / 2);
    return (
      <View
        style={[
          styles.container,
          { width: effectiveGridWidth, maxWidth: effectiveGridWidth },
        ]}
      >
        <View style={[styles.row]}>
          {visibleItems
            .slice(0, 2)
            .map((item, index) => renderImage(item, index, false, cellSize))}
        </View>
        <View style={[styles.row]}>
          {visibleItems.slice(2, 4).map((item, index) => {
            const actualIndex = index + 2;
            const isLast = actualIndex === maxVisible - 1;
            return renderImage(item, actualIndex, isLast, cellSize);
          })}
        </View>
        {renderLoadingOverlay()}
      </View>
    );
  })();

  return (
    <View style={styles.layoutWrapper} onLayout={onLayout}>
      {gridContent}
    </View>
  );
};

const styles = StyleSheet.create({
  layoutWrapper: {
    width: "100%",
    overflow: "hidden",
  },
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
    overflow: "hidden",
  },
  singleImageContainer: {
    width: "100%",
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
    borderBottomRightRadius: 16,
  },
  overlayText: {
    color: "white",
    fontSize: 20,
    fontWeight: "700",
  },
  playIconContainer: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: "center",
    alignItems: "center",
  },
  playIconBg: {
    backgroundColor: "rgba(0, 0, 0, 0.45)",
    justifyContent: "center",
    alignItems: "center",
  },
});

export default ImageGridView;
