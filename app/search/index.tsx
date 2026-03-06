import type { Keyplan } from "@/api/keyplans";
import type { SearchPhoto } from "@/api/search";
import * as api from "@/api/search";
import type { Issue } from "@/api/task";
import { getUserByProjectId, type User as UserType } from "@/api/user";
import type { MediaItem } from "@/app/project/[id]/info/MediaItemThumbnail";
import MediaPreviewModal from "@/app/project/[id]/info/MediaPreviewModal";
import AsyncImage from "@/components/AsyncImage";
import Chips from "@/components/Chips";
import CustomImagePreviewModal from "@/components/CustomImagePreviewModal";
import LoadingIndicator from "@/components/LoadingIndicator";
import SearchDefaultState from "@/components/SearchDefaultState";
import SearchEmptyState from "@/components/SearchEmptyState";
import SearchMessageResult from "@/components/SearchMessageResult";
import SearchPeopleResult from "@/components/SearchPeopleResult";
import SearchPhotoResult, { isVideoFile } from "@/components/SearchPhotoResult";
import SearchSkeleton from "@/components/SearchSkeleton";
import Task from "@/components/Task";
import { Box } from "@/components/ui/box";
import { Icon } from "@/components/ui/icon";
import { Text } from "@/components/ui/text";
import { VStack } from "@/components/ui/vstack";
import useGetCurrentUser from "@/hooks/react-query/useGetCurrentUser";
import { useGetJiraCustomField } from "@/hooks/react-query/useGetJiraCustomField";
import { projectState } from "@/recoil/projectState";
import { searchState } from "@/recoil/searchState";
import {
  isAdmin,
  isObserver,
  isStandardUser,
  isSuperAdmin,
} from "@/utils/roles";
import { getAuthorizedUrl } from "@/utils/sendbirdUrl";
import {
  makeGetTaskExternalAssigneeCustomField,
  makeGetTaskExternalReporterCustomField,
} from "@/utils/tasks";
import { useQuery } from "@tanstack/react-query";
import { format } from "date-fns";
import { router } from "expo-router";
import {
  CalendarSearch,
  CheckCircle,
  Image as ImageIcon,
  MapPin,
  MessageCircle,
  User,
} from "lucide-react-native";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { InteractionManager, TouchableOpacity, View } from "react-native";
import { useAuth0 } from "react-native-auth0";
import { FlatList } from "react-native-gesture-handler";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRecoilValue } from "recoil";

const convertPhotoToMediaItem = (photo: SearchPhoto): MediaItem => ({
  id: photo.id.toString(),
  type: isVideoFile(photo) ? "media" : "image",
  thumbnail_url: photo.thumbnail_url || photo.url,
  url: photo.url,
  creator: photo.sender_nickname || photo.channel_name || "Unknown",
  update_at: photo.created_at,
});

type Category = "messages" | "medias" | "people" | "tasks";

const NUMBER_OF_COLUMNS = {
  messages: 1,
  tasks: 1,
  people: 1,
  medias: 1,
  keyplans: 2, // For ThumbnailSelector
} as const;

interface ListViewProps {
  data?: any;
  isLoading: boolean;
  className?: string;
  searchQuery?: string;
  showEmptyState?: boolean;
  selectedCategory: Category;
  onCategoryChange: (category: Category) => void;
  onImagePress?: (photo: SearchPhoto) => void;
}

const ListView = ({
  data,
  isLoading,
  searchQuery,
  showEmptyState = false,
  selectedCategory,
  onCategoryChange,
  onImagePress,
  ...props
}: ListViewProps) => {
  const project = useRecoilValue(projectState);
  const insets = useSafeAreaInsets();
  const { data: jiraCustomField } = useGetJiraCustomField(
    project!.jiraProjectId,
  );
  const getTaskExternalAssigneeCustomField =
    makeGetTaskExternalAssigneeCustomField(jiraCustomField);
  const getTaskExternalReporterCustomField =
    makeGetTaskExternalReporterCustomField(jiraCustomField);

  const { user: auth0User } = useAuth0();
  const { data: user } = useGetCurrentUser();
  const canViewTask = (issue: Issue) => {
    return (
      isAdmin(auth0User!.role) ||
      isObserver(auth0User!.role) ||
      isSuperAdmin(auth0User!.role) ||
      (isStandardUser(auth0User!.role) &&
        getTaskExternalAssigneeCustomField(issue)?.includes?.(
          user?.user_uuid,
        )) ||
      getTaskExternalReporterCustomField(issue)?.includes?.(user?.user_uuid)
    );
  };

  // Map UI category "medias" to API key "photos"
  const getCategoryDataKey = (category: Category): string => {
    return category === "medias" ? "photos" : category;
  };

  const categoryDataKey = getCategoryDataKey(selectedCategory);

  const renderResult = () => {
    return (
      <FlatList
        // key={`list_view_${selectedCategory}`}
        data={data?.[categoryDataKey] ?? []}
        columnWrapperClassName={
          NUMBER_OF_COLUMNS[selectedCategory] > 1 ? "justify-between my-2" : ""
        }
        numColumns={NUMBER_OF_COLUMNS[selectedCategory]}
        keyExtractor={(item, index) => `${item.id} + ${index}`}
        contentContainerStyle={{ paddingBottom: insets.bottom }}
        removeClippedSubviews
        initialNumToRender={10}
        maxToRenderPerBatch={10}
        windowSize={5}
        updateCellsBatchingPeriod={50}
        renderItem={(item) => {
          const dataLength = data?.[categoryDataKey]?.length ?? 0;
          const isLastItem = item.index === dataLength - 1 || dataLength === 1;

          switch (selectedCategory) {
            case "messages":
              return (
                <SearchMessageResult
                  message={item.item}
                  searchQuery={searchQuery}
                  isLastItem={isLastItem}
                  onPress={() => {
                    router.push({
                      pathname: "/channel/[id]",
                      params: {
                        id: item.item.channel_url,
                        startingPoint: item.item.created_at,
                      },
                    });
                  }}
                />
              );
            case "tasks":
              return (
                <Task
                  disabled={!canViewTask(item.item)}
                  issue={item.item}
                  searchQuery={searchQuery}
                  isLastItem={isLastItem}
                  onPress={() => {
                    router.push({
                      pathname: "/create-edit-todo",
                      params: {
                        taskId: item.item.issue_id,
                      },
                    });
                  }}
                />
              );
            case "people":
              return (
                <SearchPeopleResult
                  user={item.item}
                  searchQuery={searchQuery}
                  isLastItem={isLastItem}
                />
              );
            case "medias":
              return (
                <SearchPhotoResult
                  photo={item.item}
                  searchQuery={searchQuery}
                  isLastItem={isLastItem}
                  onPress={() => {
                    onImagePress?.(item.item);
                  }}
                />
              );
            default:
              return null;
          }
        }}
      />
    );
  };

  return (
    <VStack className={props.className}>
      {showEmptyState ? (
        <SearchDefaultState />
      ) : isLoading ? (
        <SearchSkeleton itemCount={8} />
      ) : (data?.[categoryDataKey]?.length ?? 0) === 0 ? (
        <SearchEmptyState />
      ) : (
        renderResult()
      )}
    </VStack>
  );
};

export const ThumbnailSelector = (props: {
  data: any;
  isLoading: boolean;
  className: string;
  jiraProjectId: string;
  setSelectedKeyplan?: (keyplan: Keyplan) => void;
}) => {
  const { t } = useTranslation("project");
  const keyplans =
    props.data?.["keyplans"].filter(
      (item: Keyplan) => item.project_id === props.jiraProjectId,
    ) ?? [];
  const selectedCategory = "keyplans";

  return props.isLoading ? (
    <VStack className="grow items-center justify-center">
      <LoadingIndicator hideOverlay={true} />
    </VStack>
  ) : (
    <Box className={props.className}>
      <Text className="text-typography-500 mb-2">
        {t("search.lastUpdated")}
      </Text>
      <FlatList
        key={`list_view_${selectedCategory}`}
        data={keyplans}
        columnWrapperClassName={
          NUMBER_OF_COLUMNS[selectedCategory] > 1 ? "justify-between mb-4" : ""
        }
        numColumns={NUMBER_OF_COLUMNS[selectedCategory]}
        renderItem={(item) => {
          switch (selectedCategory) {
            case "keyplans":
              return (
                <TouchableOpacity
                  onPress={() => {
                    if (props.setSelectedKeyplan) {
                      props.setSelectedKeyplan(item.item);
                    } else {
                      router.push({
                        pathname: "/search/plan-view",
                        params: {
                          keyplanUri: encodeURI(item.item.presigned_url),
                          keyplanId: item.item.id,
                        },
                      });
                    }
                  }}
                  className="flex flex-col gap-1"
                >
                  <AsyncImage
                    className="rounded-lg overflow-hidden border border-gray-300 flex-1"
                    style={{ height: 112 }}
                    widthPercentage={0.42}
                    source={{ uri: item.item.thumbnail }}
                    contentFit="fill"
                    objectKey={item.item.object_key}
                    sourceType="photo"
                  />
                  <VStack className="flex-row items-center gap-1">
                    <Icon as={MapPin} size="sm" />
                    {item.item.level && (
                      <Text className="text-typography-700">
                        Level: {item.item.level}
                      </Text>
                    )}
                  </VStack>
                  <VStack className="flex-row items-center gap-1">
                    <Icon as={CalendarSearch} size="sm" />
                    <Text className="text-typography-700">
                      {format(new Date(item.item.updated_at), "MMMM d, yyyy")}
                    </Text>
                  </VStack>
                </TouchableOpacity>
              );
            default:
              return null;
          }
        }}
      />
    </Box>
  );
};

const SearchScreen = () => {
  const { t } = useTranslation("project");
  const project = useRecoilValue(projectState);
  const search = useRecoilValue(searchState);
  const insets = useSafeAreaInsets();

  const { user } = useAuth0();
  const { data: currentUser } = useGetCurrentUser();
  const userName = user?.userName;
  const nickname = user?.nickname;

  const [selectedCategory, setSelectedCategory] =
    useState<Category>("messages");
  const [listCategory, setListCategory] = useState<Category>("messages");
  const [selectedPhoto, setSelectedPhoto] = useState<SearchPhoto | null>(null);
  const [selectedVideo, setSelectedVideo] = useState<MediaItem | null>(null);

  const [debouncedSearchQuery, setDebouncedSearchQuery] = useState(
    search.value,
  );

  const CHIP_ITEMS = [
    {
      label: t("search.filters.chats"),
      value: "messages",
      icon: MessageCircle,
    },
    { label: t("search.filters.media"), value: "medias", icon: ImageIcon },
    { label: t("search.filters.tasks"), value: "tasks", icon: CheckCircle },
    { label: t("search.filters.people"), value: "people", icon: User },
  ];

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearchQuery(search.value);
    }, 500);

    return () => clearTimeout(timer);
  }, [search.value]);

  const {
    data: searchData,
    isLoading,
    isFetching,
  } = useQuery({
    queryKey: ["search", project?.jiraProjectId, debouncedSearchQuery],
    queryFn: async () =>
      await api.search(
        userName || nickname || "",
        project?.jiraProjectId,
        debouncedSearchQuery,
      ),
    enabled: !!user && !!project?.jiraProjectId && debouncedSearchQuery !== "",
  });

  const { data: usersData, isLoading: isLoadingUsers } = useQuery({
    queryKey: ["users", project?.jiraProjectId],
    queryFn: () => getUserByProjectId(project!.jiraProjectId),
    enabled: !!project?.jiraProjectId && debouncedSearchQuery !== "",
  });

  // Filter users by search query (phone number or display name only)
  const filteredUsers = usersData
    ? usersData.filter((user: UserType) => {
        // Never show "self" in People search results for the current project
        if (
          currentUser?.user_uuid &&
          user.user_uuid === currentUser.user_uuid
        ) {
          return false;
        }

        const searchLower = debouncedSearchQuery.toLowerCase();
        const displayName = (user.display_name || "").toLowerCase();
        const phone = (user.phone_number || "").toLowerCase();

        return displayName.includes(searchLower) || phone.includes(searchLower);
      })
    : [];

  // Merge search data with filtered users
  const data = searchData
    ? {
        ...searchData,
        people: filteredUsers,
      }
    : undefined;

  return (
    <View className="flex-1" style={{ paddingBottom: insets.bottom + 36 }}>
      <VStack className="px-3">
        <Box style={{ zIndex: 10, backgroundColor: "white" }}>
          <Chips
            key="search_chips"
            className="my-3"
            items={CHIP_ITEMS.map((item) => ({
              label: item.label,
              value: item.value,
              icon: item.icon,
            }))}
            activeValue={selectedCategory}
            onPress={(item) => {
              setSelectedCategory(item.value as Category);
              requestAnimationFrame(() => {
                InteractionManager.runAfterInteractions(() => {
                  setListCategory(item.value as Category);
                });
              });
            }}
          />
        </Box>
        <ListView
          isLoading={
            search.value !== "" && (isLoading || isFetching || isLoadingUsers)
          }
          data={data}
          searchQuery={search.value}
          showEmptyState={!data && !isLoading && !isLoadingUsers}
          selectedCategory={listCategory}
          onCategoryChange={setSelectedCategory}
          onImagePress={(photo) => {
            if (isVideoFile(photo)) {
              setSelectedVideo(convertPhotoToMediaItem(photo));
            } else {
              setSelectedPhoto(photo);
            }
          }}
        />
      </VStack>
      {selectedPhoto && (
        <CustomImagePreviewModal
          imageUri={selectedPhoto.url}
          senderName={
            selectedPhoto.channel_name || selectedPhoto.sender_nickname
          }
          timestamp={selectedPhoto.created_at}
          onClose={() => setSelectedPhoto(null)}
          showPinButton={false}
        />
      )}
      {selectedVideo && (
        <MediaPreviewModal
          selectedMedia={selectedVideo}
          onClose={() => setSelectedVideo(null)}
        />
      )}
    </View>
  );
};

export default SearchScreen;
