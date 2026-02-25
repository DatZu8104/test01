import { TouchableOpacity } from "react-native";

import type { SearchPhoto } from "@/api/search";
import { highlightSearchText } from "@/utils/highlightText";
import { getAuthorizedUrl } from "@/utils/sendbirdUrl";

import { Ionicons } from "@expo/vector-icons";
import { Image } from "@sendbird/uikit-react-native-foundation";
import CustomAvatar from "./CustomAvatar";
import { Box } from "./ui/box";
import { HStack } from "./ui/hstack";

const VIDEO_EXTENSIONS = ["mp4", "mov", "avi", "mkv", "webm", "m4v"] as const;

const getFileExtension = (filename: string): string =>
  filename.toLowerCase().split(".").pop() || "";

const isVideoFile = (photo: SearchPhoto): boolean => {
  if (photo.content_type) {
    const contentTypeLower = photo.content_type.toLowerCase();
    if (contentTypeLower.startsWith("video/")) {
      return true;
    }
  }
  const ext = getFileExtension(photo.filename || "");
  return VIDEO_EXTENSIONS.includes(ext as (typeof VIDEO_EXTENSIONS)[number]);
};

export { isVideoFile };

type Props = {
  onPress?: () => void;
  photo: SearchPhoto;
  searchQuery?: string;
  isLastItem?: boolean;
};

export const PhotoPreview = ({
  photo,
  searchQuery,
  isLastItem,
  onPress,
}: Props) => {
  return (
    <HStack className="gap-4 items-center overflow-hidden">
      <CustomAvatar
        size="md"
        userName={photo.sender_nickname || photo.channel_name || "User"}
        profileUrl={photo.sender_profile_url ?? undefined}
      />
      <HStack
        className="flex-1 items-center py-3"
        style={
          !isLastItem && {
            borderBottomWidth: 0.5,
            borderBottomColor: "#B3B3B3",
            paddingBottom: 12,
          }
        }
      >
        <Box className="flex-1 py-3 gap-2">
          <HStack className="justify-between items-center">
            <Box className="flex-1 pr-2">
              {highlightSearchText({
                text: photo.channel_name || photo.sender_nickname || "",
                searchQuery: searchQuery || "",
                numberOfLines: 1,
                ellipsizeMode: "tail",
                fontSize: 18,
              })}
            </Box>
          </HStack>
          <HStack className="gap-2 items-center">
            <Box className="flex-1">
              {highlightSearchText({
                text: photo.message || "",
                searchQuery: searchQuery || "",
                numberOfLines: 2,
              })}
            </Box>
          </HStack>
        </Box>
        {(photo.url || photo.presigned_url || photo.thumbnail_url) && (
          <TouchableOpacity onPress={onPress} className="flex-shrink-0">
            <Box
              className="rounded-lg overflow-hidden relative"
              style={{ width: 64, height: 64 }}
            >
              {isVideoFile(photo) ? (
                <Box
                  className="items-center justify-center bg-gray-800"
                  style={{ width: 64, height: 64 }}
                >
                  {photo.thumbnail_url && (
                    <Image
                      style={{
                        width: 64,
                        height: 64,
                        position: "absolute",
                      }}
                      source={{ uri: photo.thumbnail_url }}
                      resizeMode="cover"
                    />
                  )}
                  {/* Play icon overlay */}
                  <Box className="bg-[#00000080] rounded-full p-2">
                    <Ionicons name="play" size={20} color="white" />
                  </Box>
                </Box>
              ) : (
                <Image
                  style={{ width: 64, height: 64 }}
                  source={{
                    uri: photo.thumbnail_url
                      ? photo.thumbnail_url
                      : photo.url
                        ? getAuthorizedUrl(photo.url)
                        : photo.presigned_url,
                  }}
                  resizeMode="cover"
                />
              )}
            </Box>
          </TouchableOpacity>
        )}
      </HStack>
    </HStack>
  );
};

const SearchPhotoResult = ({
  onPress,
  photo,
  searchQuery,
  isLastItem,
}: Props) => {
  return (
    <TouchableOpacity onPress={onPress}>
      <PhotoPreview
        photo={photo}
        searchQuery={searchQuery}
        isLastItem={isLastItem}
        onPress={onPress}
      />
    </TouchableOpacity>
  );
};

export default SearchPhotoResult;
