import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { FlatList, TouchableOpacity, useWindowDimensions } from "react-native";

import { useFocusEffect } from "expo-router";
import moment from "moment";
import { useTranslation } from "react-i18next";
import { useRecoilValue } from "recoil";

import LoadingIndicator from "@/components/LoadingIndicator";
import SelectIcon from "@/components/svg/select";
import { Box } from "@/components/ui/box";
import { HStack } from "@/components/ui/hstack";
import { Text } from "@/components/ui/text";
import { VStack } from "@/components/ui/vstack";
import { useGetAssets } from "@/hooks/react-query/useGetAssets";
import useGetCurrentUser from "@/hooks/react-query/useGetCurrentUser";
import useGetUsers, { type User } from "@/hooks/useGetUsers";
import { projectState } from "@/recoil/projectState";

import type { MediaContent } from "@/api/assets";
import CustomIcon from "@/components/CustomIcon/CustomIcon";
import { tailwindColors } from "@/constants/Colors";
import {
  MediaDateRangeFilter,
  MediaTypeFilter,
  useMediaFilter,
} from "@/context/MediaFilterContext";
import MediaFilterModal from "./components/MediaFilterModal";
import CreatorSelectBottomSheet, {
  type CreatorUser,
} from "./CreatorSelectBottomSheet";
import MediaItemThumbnail, { type MediaItem } from "./MediaItemThumbnail";
import MediaPreviewModal from "./MediaPreviewModal";

type MediaGroup = {
  date: string;
  items: MediaItem[];
};

type UserNameById = Readonly<Record<string, string>>;

// Pure functions for media type detection
const VIDEO_EXTENSIONS = ["mp4", "mov", "avi", "mkv", "webm"] as const;

const getFileExtension = (filename: string): string =>
  filename.toLowerCase().split(".").pop() || "";

const isVideoExtension = (ext: string): boolean =>
  VIDEO_EXTENSIONS.includes(ext as (typeof VIDEO_EXTENSIONS)[number]);

const getMediaType = (
  sourceType: string,
  filename: string,
): "image" | "media" =>
  sourceType === "media" || isVideoExtension(getFileExtension(filename))
    ? "media"
    : "image";

// Pure function for date formatting
const formatDateLabel = (dateString: string): string => {
  // Parse date and convert to local time to ensure consistent comparison
  const date = moment(dateString).local();
  const today = moment().startOf("day");
  const yesterday = moment().subtract(1, "day").startOf("day");

  return date.isSame(today, "day")
    ? "Today"
    : date.isSame(yesterday, "day")
      ? "Yesterday"
      : date.format("MMMM D, YYYY");
};

// Pure transformation function
// Note: thumbnail_url is guaranteed to be a non-null string by getAssets validation
const createUserNameByIdMap = (
  users: User[] | null | undefined,
): UserNameById =>
  (users ?? []).reduce<Record<string, string>>((acc, user) => {
    const name =
      user.display_name ||
      user.sendbirdUser?.nickname ||
      user.id ||
      user.user_uuid;
    if (user.user_uuid) acc[user.user_uuid] = name;
    if (user.id) acc[user.id] = name;
    return acc;
  }, {});

const resolveCreatorName = (
  createdBy: string | null | undefined,
  userNameById: UserNameById,
  currentUserUuid?: string,
): string => {
  if (!createdBy) return "Unknown";
  if (currentUserUuid && createdBy === currentUserUuid) return "Me";
  return userNameById[createdBy] ?? createdBy;
};

const transformMediaContentToMediaItem = (
  content: MediaContent,
  userNameById: UserNameById,
  currentUserUuid?: string,
): MediaItem => ({
  id: content.id.toString(),
  type: getMediaType(content.source_type, content.filename),
  // thumbnail_url is validated in getAssets to always have a fallback (content.url or empty string)
  // Using nullish coalescing as a safety net, but getAssets should have already handled this
  thumbnail_url: content.thumbnail_url || content.url || "",
  url: content.url,
  creator: resolveCreatorName(
    content.created_by,
    userNameById,
    currentUserUuid,
  ),
  pin: content.pin as MediaItem["pin"], // Pin data if available - cast to match MediaPin type
  object_key: content.object_key, // Object key for matching with pin data
  update_at: content.updated_at || content.created_at,
});

// Pure function to add metadata for grouping
const withCreatedAt = (item: MediaItem, createdAt: string) => ({
  ...item,
  _createdAt: createdAt,
});

// Pure function to remove metadata
const withoutCreatedAt = ({
  _createdAt,
  ...item
}: MediaItem & { _createdAt: string }): MediaItem => item;

// Pure function for grouping by date
const groupByDate = (
  items: (MediaItem & { _createdAt: string })[],
): Record<string, (MediaItem & { _createdAt: string })[]> =>
  items.reduce(
    (acc, item) => {
      const dateLabel = formatDateLabel(item._createdAt);
      return {
        ...acc,
        [dateLabel]: [...(acc[dateLabel] || []), item],
      };
    },
    {} as Record<string, (MediaItem & { _createdAt: string })[]>,
  );

// Pure function to convert grouped object to array
const groupedToMediaGroups = (
  grouped: Record<string, (MediaItem & { _createdAt: string })[]>,
): MediaGroup[] =>
  Object.entries(grouped).map(([date, items]) => ({
    date,
    items: items.map(withoutCreatedAt),
  }));

// Pure function for date group sorting
const getDateSortPriority = (date: string): number => {
  if (date === "Today") return 0;
  if (date === "Yesterday") return 1;
  return 2;
};

const compareDateGroups = (a: MediaGroup, b: MediaGroup): number => {
  const priorityA = getDateSortPriority(a.date);
  const priorityB = getDateSortPriority(b.date);

  if (priorityA !== priorityB) {
    return priorityA - priorityB;
  }

  if (priorityA === 2 && priorityB === 2) {
    return moment(b.date, "MMMM D, YYYY").diff(moment(a.date, "MMMM D, YYYY"));
  }

  return 0;
};

// Pure function to transform API data to MediaGroups
const transformToMediaGroups = (
  contents: MediaContent[],
  userNameById: UserNameById,
  currentUserUuid?: string,
): MediaGroup[] => {
  if (contents.length === 0) return [];

  const itemsWithDate = contents.map((content) =>
    withCreatedAt(
      transformMediaContentToMediaItem(content, userNameById, currentUserUuid),
      content.created_at,
    ),
  );
  const grouped = groupByDate(itemsWithDate);
  const groups = groupedToMediaGroups(grouped);
  return groups.sort(compareDateGroups);
};

// Pure function to extract creator names
const extractCreatorNames = (creators: CreatorUser[]): string[] =>
  creators.map((user) => (user.isMe ? "Me" : user.name));

const MediaScreen = () => {
  const { t } = useTranslation("project");
  const project = useRecoilValue(projectState);
  const { width } = useWindowDimensions();
  const gap = 8;
  const padding = 24;
  const thumbnailSize = (width - padding * 2 - gap * 2) / 3;
  const [selectedMedia, setSelectedMedia] = useState<MediaItem | null>(null);
  const [isCreatorBottomSheetOpen, setIsCreatorBottomSheetOpen] =
    useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [accumulatedMediaContents, setAccumulatedMediaContents] = useState<
    MediaContent[]
  >([]);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const isLoadingMoreRef = useRef(false);
  const [showFilterModal, setShowFilterModal] = useState(false);
  const { mediaFilter, hasActiveFilters, updateMediaFilter } = useMediaFilter();
  const { users: allUsers, isLoading: isUsersLoading } = useGetUsers(
    project?.jiraProjectId || "",
  );
  const { data: currentUser } = useGetCurrentUser();

  const userNameById = useMemo<UserNameById>(
    () => createUserNameByIdMap(allUsers),
    [allUsers],
  );

  // Convert mediaFilter.creators to CreatorUser format for CreatorSelectBottomSheet
  const selectedCreators = useMemo<CreatorUser[]>(() => {
    return mediaFilter.creators.map((user) => {
      const name =
        user.display_name ||
        user.sendbirdUser?.nickname ||
        user.id ||
        user.user_uuid;
      const initials = name
        .split(" ")
        .map((n) => n[0])
        .join("")
        .toUpperCase()
        .slice(0, 2);

      return {
        id: user.user_uuid,
        name,
        initials,
        profileUrl: user.sendbirdUser?.profile_url,
        isMe: currentUser?.user_uuid === user.user_uuid,
      };
    });
  }, [mediaFilter.creators, currentUser?.user_uuid]);

  const createdByParam = useMemo(
    () =>
      mediaFilter.creators.length > 0
        ? mediaFilter.creators
            .map(
              (creator) =>
                `${creator.user_uuid},${creator.display_name || creator.id || creator.user_uuid}`,
            )
            .join(",")
        : (allUsers ?? [])
            .map((user) => `${user.user_uuid},${user.display_name}`)
            .join(","),
    [mediaFilter.creators, allUsers],
  );

  const {
    data: assetsData,
    isLoading,
    error,
    refetch,
  } = useGetAssets(
    {
      fromDate: project?.createdAt
        ? moment(project.createdAt).format("YYYY-MM-DD").toString()
        : "1970-01-01", // Fallback to far-past date to include all historical media
      toDate: moment().format("YYYY-MM-DD").toString(),
      sort: "DESC",
      size: 20,
      page: currentPage,
      projectId: project?.jiraProjectId || "",
      createdBy: createdByParam,
    },
    allUsers?.length > 0,
  );

  // Reset pagination ONLY when server-side filters change (creators/createdBy)
  useEffect(() => {
    setCurrentPage(1);
    setAccumulatedMediaContents([]);
    setHasMore(true);
  }, [createdByParam]);

  // Update accumulated data when new data arrives
  useEffect(() => {
    if (assetsData?.media_contents) {
      if (currentPage === 1) {
        // First page - replace accumulated data
        setAccumulatedMediaContents(assetsData.media_contents);
      } else {
        // Subsequent pages - append to accumulated data
        setAccumulatedMediaContents((prev) => [
          ...prev,
          ...assetsData.media_contents,
        ]);
      }

      // Check if there's more data to load
      // If returned items are less than requested size, we've reached the end
      setHasMore(assetsData.media_contents.length >= 20);
      setIsLoadingMore(false);
      isLoadingMoreRef.current = false;
    }
  }, [assetsData, currentPage]);

  useFocusEffect(
    useCallback(() => {
      // Reset and refetch on focus
      setCurrentPage(1);
      setAccumulatedMediaContents([]);
      setHasMore(true);
      refetch();
    }, [refetch]),
  );

  const loadMore = useCallback(() => {
    if (isLoadingMoreRef.current || !hasMore || isLoading || isUsersLoading) {
      return;
    }

    isLoadingMoreRef.current = true;
    setIsLoadingMore(true);
    setCurrentPage((prev) => prev + 1);
  }, [hasMore, isLoading, isUsersLoading]);

  // Filter by all criteria and transform to MediaGroup format
  const mediaData = useMemo(() => {
    if (accumulatedMediaContents.length === 0) return [];

    // Filter by all criteria
    let filteredContents = accumulatedMediaContents.filter((content) => {
      // Filter by media type
      const mediaType = getMediaType(content.source_type, content.filename);
      if (mediaFilter.type === MediaTypeFilter.PHOTOS) {
        if (mediaType !== "image") return false;
      } else if (mediaFilter.type === MediaTypeFilter.VIDEOS) {
        if (mediaType !== "media") return false;
      }

      // Filter by date range
      const createdAt = moment(content.created_at);
      if (mediaFilter.dateRange === MediaDateRangeFilter.THIS_WEEK) {
        const sevenDaysAgo = moment().subtract(7, "days").startOf("day");
        if (!createdAt.isBetween(sevenDaysAgo, moment(), "day", "[]"))
          return false;
      } else if (mediaFilter.dateRange === MediaDateRangeFilter.THIS_MONTH) {
        const thirtyDaysAgo = moment().subtract(30, "days").startOf("day");
        if (!createdAt.isBetween(thirtyDaysAgo, moment(), "day", "[]"))
          return false;
      } else if (mediaFilter.dateRange === MediaDateRangeFilter.CUSTOM) {
        if (mediaFilter.customFrom) {
          if (createdAt.isBefore(moment(mediaFilter.customFrom), "day"))
            return false;
        }
        if (mediaFilter.customTo) {
          if (createdAt.isAfter(moment(mediaFilter.customTo), "day"))
            return false;
        }
      }

      return true;
    });

    return transformToMediaGroups(
      filteredContents,
      userNameById,
      currentUser?.user_uuid,
    );
  }, [
    accumulatedMediaContents,
    mediaFilter.type,
    mediaFilter.dateRange,
    mediaFilter.customFrom,
    mediaFilter.customTo,
    currentUser?.user_uuid,
    userNameById,
  ]);

  const renderMediaGroup = ({ item: group }: { item: MediaGroup }) => {
    return (
      <VStack className="mb-2">
        <Text size="xl" className="color-typography-600 mb-3">
          {group.date}
        </Text>
        <FlatList
          data={group.items}
          renderItem={({ item, index }) => (
            <MediaItemThumbnail
              item={item}
              index={index}
              thumbnailSize={thumbnailSize}
              gap={gap}
              onPress={(item) => setSelectedMedia(item)}
            />
          )}
          keyExtractor={(item) => item.id}
          numColumns={3}
          columnWrapperStyle={{
            marginBottom: gap,
          }}
          scrollEnabled={false}
        />
      </VStack>
    );
  };

  return (
    <>
      <MediaPreviewModal
        selectedMedia={selectedMedia}
        onClose={() => setSelectedMedia(null)}
        onRefresh={() => {
          // Refresh data after pin creation
          setCurrentPage(1);
          setAccumulatedMediaContents([]);
          setHasMore(true);
          refetch();
        }}
      />
      <Box className="flex-1 bg-white">
        {/* Filter Bar */}
        <Box className="pt-5 pb-4">
          <HStack className="bg-white flex items-center">
            <TouchableOpacity
              className="flex-1 rounded-lg border border-gray-200 p-3"
              onPress={() => setIsCreatorBottomSheetOpen(true)}
            >
              <HStack className="items-center">
                <Box className="px-2 rounded ">
                  <Text size="sm" className="color-typography-900 text-base">
                    Creator:
                  </Text>
                </Box>
                <Text
                  className="color-typography-900 text-base flex-1"
                  numberOfLines={1}
                >
                  {selectedCreators.length === 0
                    ? "Any"
                    : extractCreatorNames(selectedCreators).join(", ")}
                </Text>
                <Box style={{ marginLeft: 8 }}>
                  <SelectIcon />
                </Box>
              </HStack>
            </TouchableOpacity>

            <TouchableOpacity
              className="p-2"
              onPress={() => setShowFilterModal(true)}
            >
              <CustomIcon
                name={hasActiveFilters ? "filter-active" : "filter"}
                size={20}
                color={!hasActiveFilters && tailwindColors.typography[900]}
              />
            </TouchableOpacity>
          </HStack>
        </Box>

        <Box className="flex-1 my-2">
          {error ? (
            <Box className="flex-1 items-center justify-center p-8">
              <Text size="md" className="color-typography-400 text-center">
                {t("info.errorLoadingMedia")}
              </Text>
            </Box>
          ) : mediaData.length > 0 || isLoading || isUsersLoading ? (
            <FlatList
              data={mediaData}
              renderItem={renderMediaGroup}
              keyExtractor={(item) => item.date}
              showsVerticalScrollIndicator={false}
              contentContainerStyle={{ paddingBottom: 20 }}
              onEndReached={loadMore}
              onEndReachedThreshold={0.5}
              ListFooterComponent={
                isLoading || isUsersLoading || isLoadingMore ? (
                  <Box className="py-4 items-center justify-center">
                    <LoadingIndicator hideOverlay />
                  </Box>
                ) : null
              }
            />
          ) : (
            <Box className="flex-1 items-center justify-center p-8">
              <Text size="md" className="color-typography-400 text-center">
                {mediaFilter.creators.length > 0 ||
                mediaFilter.type !== MediaTypeFilter.ALL ||
                mediaFilter.dateRange !== MediaDateRangeFilter.ANY_TIME
                  ? t("info.noMediaFoundForSelectedCreators")
                  : t("info.noMediaFound")}
              </Text>
            </Box>
          )}
        </Box>
      </Box>

      {project?.jiraProjectId && (
        <CreatorSelectBottomSheet
          isOpen={isCreatorBottomSheetOpen}
          onClose={() => setIsCreatorBottomSheetOpen(false)}
          onDone={(users) => {
            const selectedUsers = users
              .map((creatorUser) => {
                return allUsers?.find(
                  (user) =>
                    user.user_uuid === creatorUser.id ||
                    user.id === creatorUser.id,
                );
              })
              .filter((user): user is User => user !== undefined);

            updateMediaFilter({ creators: selectedUsers });
            setIsCreatorBottomSheetOpen(false);
          }}
          projectId={project.jiraProjectId}
          initialSelectedUsers={selectedCreators}
        />
      )}
      <MediaFilterModal
        visible={showFilterModal}
        onClose={() => setShowFilterModal(false)}
      />
    </>
  );
};

export default MediaScreen;
