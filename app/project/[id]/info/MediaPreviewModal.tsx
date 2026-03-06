import type { Pin } from "@/api/keyplans";
import CustomImagePreviewModal from "@/components/CustomImagePreviewModal";
import { Box } from "@/components/ui/box";
import { Text } from "@/components/ui/text";
import { useDeleteAsset } from "@/hooks/react-query/useDeleteAsset";
import { useVideoPlayer, VideoView } from "expo-video";
import { Pause, Play, Trash2, X } from "lucide-react-native";
import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import type { LayoutChangeEvent } from "react-native";
import {
  ActivityIndicator,
  Alert,
  Modal,
  Platform,
  StyleSheet,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from "react-native";
import type { MediaItem } from "./MediaItemThumbnail";

type MediaPreviewModalProps = {
  selectedMedia: MediaItem | null;
  onClose: () => void;
  onRefresh?: () => void; // Callback to refresh data after pin creation
};

const MediaPreviewModal = ({
  selectedMedia,
  onClose,
  onRefresh,
}: MediaPreviewModalProps) => {
  const { t } = useTranslation("project");
  const { width, height } = useWindowDimensions();
  const deleteAssetMutation = useDeleteAsset();
  const [showControls, setShowControls] = useState(true);
  const controlsTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const progressBarWidthRef = useRef<number>(width);
  // Create video player - use null source when no video is selected
  // This ensures hooks are always called unconditionally
  const videoSource =
    selectedMedia?.type === "media" ? selectedMedia.url : null;
  const player = useVideoPlayer(videoSource, (player) => {
    if (videoSource) {
      player.loop = false;
      player.play();
    }
  });

  // Listen to player events and state
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);

  // Set up event listeners for player state
  useEffect(() => {
    if (!selectedMedia || selectedMedia.type !== "media") {
      return;
    }

    const playingSubscription = player.addListener("playingChange", () => {
      setIsPlaying(player.playing);
    });

    const timeUpdateSubscription = player.addListener("timeUpdate", () => {
      setCurrentTime(player.currentTime);
    });

    const statusSubscription = player.addListener("statusChange", () => {
      if (player.status === "readyToPlay" && player.duration > 0) {
        setDuration(player.duration);
      }
    });

    // Initial state
    setIsPlaying(player.playing);
    setCurrentTime(player.currentTime);
    if (player.duration > 0) {
      setDuration(player.duration);
    }

    return () => {
      playingSubscription.remove();
      timeUpdateSubscription.remove();
      statusSubscription.remove();
    };
  }, [selectedMedia, player]);

  // Poll for updates (fallback for smooth progress bar updates)
  useEffect(() => {
    if (!selectedMedia || selectedMedia.type !== "media") {
      return;
    }

    const interval = setInterval(() => {
      setCurrentTime(player.currentTime);
      if (player.duration > 0) {
        setDuration(player.duration);
      }
    }, 250); // Update every 250ms for smooth progress bar

    return () => clearInterval(interval);
  }, [selectedMedia, player]);

  // Pause video when modal closes or when switching away from video
  useEffect(() => {
    if (!selectedMedia || selectedMedia.type !== "media") {
      player.pause();
    }
  }, [selectedMedia, player]);

  // Auto-hide controls after 3 seconds
  useEffect(() => {
    if (selectedMedia?.type === "media" && isPlaying) {
      if (controlsTimeoutRef.current) {
        clearTimeout(controlsTimeoutRef.current);
      }
      controlsTimeoutRef.current = setTimeout(() => {
        setShowControls(false);
      }, 3000);
    }

    return () => {
      if (controlsTimeoutRef.current) {
        clearTimeout(controlsTimeoutRef.current);
      }
    };
  }, [selectedMedia, isPlaying, showControls]);

  // Show controls when video is tapped
  const handleVideoTap = useCallback(() => {
    setShowControls(true);
    if (controlsTimeoutRef.current) {
      clearTimeout(controlsTimeoutRef.current);
    }
    if (isPlaying) {
      controlsTimeoutRef.current = setTimeout(() => {
        setShowControls(false);
      }, 3000);
    }
  }, [isPlaying]);

  const togglePlayPause = useCallback(() => {
    if (isPlaying) {
      player.pause();
    } else {
      player.play();
    }
    setShowControls(true);
    if (controlsTimeoutRef.current) {
      clearTimeout(controlsTimeoutRef.current);
    }
    controlsTimeoutRef.current = setTimeout(() => {
      setShowControls(false);
    }, 3000);
  }, [isPlaying, player]);

  const formatTime = useCallback((seconds: number): string => {
    if (isNaN(seconds) || !isFinite(seconds)) return "0:00";
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, "0")}`;
  }, []);

  const progress = duration > 0 ? (currentTime / duration) * 100 : 0;

  const handleProgressBarLayout = useCallback((event: LayoutChangeEvent) => {
    progressBarWidthRef.current = event.nativeEvent.layout.width;
  }, []);

  const handleSeek = useCallback(
    (event: any) => {
      const { locationX } = event.nativeEvent;
      const seekPercentage = locationX / progressBarWidthRef.current;
      const seekTime = seekPercentage * duration;

      if (seekTime >= 0 && seekTime <= duration && duration > 0) {
        player.currentTime = seekTime;
      }
      setShowControls(true);
      if (controlsTimeoutRef.current) {
        clearTimeout(controlsTimeoutRef.current);
      }
      controlsTimeoutRef.current = setTimeout(() => {
        setShowControls(false);
      }, 3000);
    },
    [duration, player],
  );

  const handleDeleteMedia = useCallback(() => {
    if (!selectedMedia) return;

    Alert.alert(
      t("imagePreview.deleteConfirmTitle"),
      t("imagePreview.deleteConfirmMessage"),
      [
        {
          text: t("imagePreview.cancel"),
          style: "cancel",
        },
        {
          text: t("imagePreview.delete"),
          style: "destructive",
          onPress: () => {
            deleteAssetMutation.mutate(
              {
                assetId: selectedMedia.id,
                mediaType: selectedMedia.type,
              },
              {
                onSuccess: () => {
                  onClose();
                },
                onError: () => {
                  Alert.alert(t("error"), t("imagePreview.deleteError"));
                },
              },
            );
          },
        },
      ],
    );
  }, [selectedMedia, deleteAssetMutation, onClose, t]);

  const handleClose = useCallback(() => {
    player.pause();
    onClose();
  }, [player, onClose]);

  if (!selectedMedia) {
    return null;
  }

  // For images, use CustomImagePreviewModal
  if (selectedMedia.type === "image") {
    const pinData = {
      id: selectedMedia.pin?.id,
      keyplan_id: selectedMedia.pin?.miscellaneous.keyplan_id,
      x: selectedMedia.pin?.miscellaneous?.x,
      y: selectedMedia.pin?.miscellaneous?.y,
    };
    return (
      <CustomImagePreviewModal
        imageUri={selectedMedia.url}
        imageObjectKey={selectedMedia.object_key}
        senderName={selectedMedia.creator}
        timestamp={selectedMedia.update_at}
        onClose={onClose}
        pin={pinData as unknown as Pin}
        onDelete={handleDeleteMedia}
        isDeleting={deleteAssetMutation.isPending}
        onMessageUpdated={() => {
          // Refresh data after pin creation
          if (onRefresh) {
            onRefresh();
          }
        }}
      />
    );
  }

  // For videos, use expo-video VideoView with Modal and custom overlay

  return (
    <Modal
      visible={!!selectedMedia}
      animationType="slide"
      transparent={true}
      onRequestClose={handleClose}
      statusBarTranslucent
      onDismiss={handleClose}
      presentationStyle={Platform.OS === "ios" ? "fullScreen" : undefined}
    >
      <Box
        className="bg-black"
        style={[
          StyleSheet.absoluteFillObject,
          {
            width,
            height,
          },
        ]}
      >
        <TouchableOpacity
          activeOpacity={1}
          style={StyleSheet.absoluteFillObject}
          onPress={handleVideoTap}
        >
          <VideoView
            player={player}
            style={StyleSheet.absoluteFillObject}
            contentFit="contain"
            nativeControls={false}
            allowsFullscreen
            allowsPictureInPicture
          />
        </TouchableOpacity>

        {/* Custom Controls Overlay */}
        {showControls && (
          <Box
            style={StyleSheet.absoluteFillObject}
            className="justify-between"
          >
            {/* Top Bar - Delete and Close Buttons */}
            <Box className="flex-row justify-end p-4 pt-12 gap-3">
              <TouchableOpacity
                onPress={handleDeleteMedia}
                disabled={deleteAssetMutation.isPending}
                className="w-10 h-10 rounded-full bg-black/50 items-center justify-center"
              >
                {deleteAssetMutation.isPending ? (
                  <ActivityIndicator size="small" color="white" />
                ) : (
                  <Trash2 size={20} color="white" />
                )}
              </TouchableOpacity>
              <TouchableOpacity
                onPress={handleClose}
                className="w-10 h-10 rounded-full bg-black/50 items-center justify-center"
              >
                <X size={24} color="white" />
              </TouchableOpacity>
            </Box>

            {/* Center - Play/Pause Button */}
            <Box className="items-center justify-center">
              <TouchableOpacity
                onPress={togglePlayPause}
                className="w-20 h-20 rounded-full bg-black/50 items-center justify-center"
              >
                {isPlaying ? (
                  <Pause size={32} color="white" fill="white" />
                ) : (
                  <Play size={32} color="white" fill="white" />
                )}
              </TouchableOpacity>
            </Box>

            {/* Bottom Bar - Progress and Time */}
            <Box className="p-4 pb-8 gap-3">
              {/* Progress Bar */}
              <TouchableOpacity
                activeOpacity={1}
                onPress={handleSeek}
                className="w-full"
              >
                <View
                  onLayout={handleProgressBarLayout}
                  className="h-1.5 bg-white/30 rounded-full overflow-hidden"
                >
                  <Box
                    className="h-full bg-white rounded-full"
                    style={{ width: `${progress}%` }}
                  />
                </View>
              </TouchableOpacity>

              {/* Time Display */}
              <Box className="flex-row justify-between items-center">
                <Text className="color-white text-sm font-medium">
                  {formatTime(currentTime)}
                </Text>
                <Text className="color-white text-sm font-medium">
                  {formatTime(duration)}
                </Text>
              </Box>
            </Box>
          </Box>
        )}
      </Box>
    </Modal>
  );
};

export default MediaPreviewModal;
