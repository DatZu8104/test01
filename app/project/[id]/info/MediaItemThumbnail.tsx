import AsyncImage from "@/components/AsyncImage";
import { Box } from "@/components/ui/box";
import { Text } from "@/components/ui/text";
import { Ionicons } from "@expo/vector-icons";
import { TouchableOpacity } from "react-native";

type MediaPin = {
  created_at: string;
  created_by: string | null;
  description: string | null;
  id: number;
  is_deleted: boolean | null;
  keyplan_id: number;
  miscellaneous: {
    keyplan_id: number;
    x: number;
    y: number;
  };
  task_id: string;
  updated_at: string;
};

export type MediaItem = {
  id: string;
  type: "image" | "media";
  thumbnail_url: string;
  url: string; // URL to actual image or video for preview
  creator: string;
  duration?: string; // For videos only
  pin?: MediaPin; // Pin data if image has pin
  object_key?: string; // Object key for matching with pin data
  update_at: string; // Updated at date
};

type MediaItemThumbnailProps = {
  item: MediaItem;
  index: number;
  thumbnailSize: number;
  gap: number;
  onPress?: (item: MediaItem) => void;
};

const MediaItemThumbnail = ({
  item,
  index,
  thumbnailSize,
  gap,
  onPress,
}: MediaItemThumbnailProps) => {
  const isLastInRow = (index + 1) % 3 === 0;
  return (
    <TouchableOpacity
      style={{
        width: thumbnailSize,
        marginRight: isLastInRow ? 0 : gap,
      }}
      onPress={() => {
        onPress?.(item);
      }}
    >
      <Box
        style={{ width: thumbnailSize, height: thumbnailSize }}
        className="rounded-lg overflow-hidden relative"
      >
        <AsyncImage
          source={{ uri: item.thumbnail_url }}
          style={{ width: thumbnailSize, height: thumbnailSize }}
          contentFit="cover"
          objectKey={item.object_key}
          sourceType={item.type === "image" ? "photo" : "media"}
        />

        {/* Black overlay for images */}
        {item.type === "image" && (
          <Box className="absolute inset-0 bg-black/30" />
        )}

        {/* Video play icon */}
        {item.type === "media" && (
          <Box className="absolute inset-0 items-center justify-center">
            <Box className="bg-[#FFFFFF80] rounded-full p-2">
              <Ionicons name="play" size={24} color="white" />
            </Box>
          </Box>
        )}

        {/* Creator name */}
        <Box
          className="absolute bottom-2 left-2"
          style={item.type === "media" && { maxWidth: "70%" }}
        >
          <Text size="sm" className="color-white font-medium" numberOfLines={1}>
            {item.creator}
          </Text>
        </Box>

        {/* Video duration */}
        {item.type === "media" && item.duration && (
          <Box className="absolute bottom-2 right-2">
            <Text size="xs" className="color-white font-medium">
              {item.duration}
            </Text>
          </Box>
        )}
      </Box>
    </TouchableOpacity>
  );
};

export default MediaItemThumbnail;
