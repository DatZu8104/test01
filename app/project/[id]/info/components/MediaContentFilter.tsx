import { MediaTypeFilter } from "@/context/MediaFilterContext";
import { Ionicons } from "@expo/vector-icons";
import { CameraIcon, VideoIcon } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { Text, TouchableOpacity, View } from "react-native";

type MediaContentFilterProps = {
  mediaType: MediaTypeFilter;
  onTypeChange: (type: MediaTypeFilter) => void;
};

const MediaContentFilter = ({
  mediaType,
  onTypeChange,
}: MediaContentFilterProps) => {
  const { t } = useTranslation("project");
  const isPhotosSelected =
    mediaType === MediaTypeFilter.ALL || mediaType === MediaTypeFilter.PHOTOS;
  const isVideosSelected =
    mediaType === MediaTypeFilter.ALL || mediaType === MediaTypeFilter.VIDEOS;

  const resolveMediaType = (photos: boolean, videos: boolean) => {
    if (photos && videos) return MediaTypeFilter.ALL;
    if (photos) return MediaTypeFilter.PHOTOS;
    if (videos) return MediaTypeFilter.VIDEOS;
    return MediaTypeFilter.ALL;
  };

  const handlePhotosToggle = () => {
    const nextPhotos = !isPhotosSelected;
    onTypeChange(resolveMediaType(nextPhotos, isVideosSelected));
  };

  const handleVideosToggle = () => {
    const nextVideos = !isVideosSelected;
    onTypeChange(resolveMediaType(isPhotosSelected, nextVideos));
  };

  return (
    <View className="w-full mb-4">
      <View className="w-full flex-row items-center justify-between mb-3">
        <TouchableOpacity
          className="flex-1 flex-row items-center"
          onPress={handlePhotosToggle}
        >
          <CameraIcon size={20} color="black" />
          <Text className="ml-3 text-base text-black font-normal">
            {t("info.filterModal.photos")}
          </Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={handlePhotosToggle}>
          <View
            className="w-5 h-5 rounded border-2 items-center justify-center"
            style={{
              borderColor: isPhotosSelected ? "#0DA6F2" : "#A5A3A3",
              backgroundColor: isPhotosSelected ? "#0DA6F2" : "transparent",
            }}
          >
            {isPhotosSelected && (
              <Ionicons name="checkmark" size={14} color="white" />
            )}
          </View>
        </TouchableOpacity>
      </View>
      <View className="w-full flex-row items-center justify-between">
        <TouchableOpacity
          className="flex-1 flex-row items-center"
          onPress={handleVideosToggle}
        >
          <VideoIcon size={20} color="black" />
          <Text className="ml-3 text-base text-black font-normal">
            {t("info.filterModal.videos")}
          </Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={handleVideosToggle}>
          <View
            className="w-5 h-5 rounded border-2 items-center justify-center"
            style={{
              borderColor: isVideosSelected ? "#0DA6F2" : "#A5A3A3",
              backgroundColor: isVideosSelected ? "#0DA6F2" : "transparent",
            }}
          >
            {isVideosSelected && (
              <Ionicons name="checkmark" size={14} color="white" />
            )}
          </View>
        </TouchableOpacity>
      </View>
    </View>
  );
};

export default MediaContentFilter;
