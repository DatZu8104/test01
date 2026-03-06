import React, { useMemo } from "react";
import {
  ActivityIndicator,
  FlatList,
  StyleSheet,
  TouchableOpacity,
  View,
} from "react-native";
import { Image } from "expo-image";
import { ChevronRight } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { useSendbirdChat } from "@sendbird/uikit-react-native";
import { useGroupChannelList } from "@sendbird/uikit-tools";

import { Box } from "@/components/ui/box";
import { Divider } from "@/components/ui/divider";
import { HStack } from "@/components/ui/hstack";
import { Text } from "@/components/ui/text";
import { VStack } from "@/components/ui/vstack";
import { tailwindColors } from "@/constants/Colors";
import useGetProjects from "@/hooks/react-query/useGetProjects";
import type { Project } from "@/api/projects";

interface ShareProjectListProps {
  disabled?: boolean;
  searchQuery?: string;
  onProjectSelect: (project: Project) => void;
}

interface ProjectListItem {
  project: Project;
  latestActivityAt: number;
}

const getLatestChannelActivity = (
  project: Project,
  channelLatestMap: Map<string, number>,
): number => {
  let latest = 0;
  for (const channelId of project.sendbirdChannelIds || []) {
    const ts = channelLatestMap.get(channelId) || 0;
    if (ts > latest) {
      latest = ts;
    }
  }
  return latest;
};

export const ShareProjectList = ({
  disabled = false,
  searchQuery = "",
  onProjectSelect,
}: ShareProjectListProps) => {
  const { t } = useTranslation("project");
  const { sdk } = useSendbirdChat();
  const { groupChannels, initialized, loadMore } = useGroupChannelList(sdk);
  const { data: projectsData, isPending: isProjectsPending } = useGetProjects();

  const projectItems = useMemo<ProjectListItem[]>(() => {
    if (!projectsData?.projects?.length) {
      return [];
    }

    const channelLatestMap = new Map<string, number>();
    groupChannels.forEach((channel) => {
      const latest =
        channel.lastMessage?.createdAt ||
        channel.updatedAt ||
        channel.createdAt ||
        0;
      channelLatestMap.set(channel.url, latest);
    });

    return projectsData.projects
      .filter((project) =>
        (project.sendbirdChannelIds || []).some((channelId) =>
          channelLatestMap.has(channelId),
        ),
      )
      .map((project) => ({
        project,
        latestActivityAt: getLatestChannelActivity(project, channelLatestMap),
      }))
      .sort((a, b) => b.latestActivityAt - a.latestActivityAt);
  }, [groupChannels, projectsData?.projects]);

  const filteredProjectItems = useMemo(() => {
    const normalizedQuery = searchQuery.trim().toLowerCase();
    if (!normalizedQuery) {
      return projectItems;
    }

    return projectItems.filter(({ project }) => {
      const haystack =
        `${project.name || ""} ${project.address || ""}`.toLowerCase();
      return haystack.includes(normalizedQuery);
    });
  }, [projectItems, searchQuery]);

  if (!initialized || isProjectsPending) {
    return (
      <Box className="flex-1 items-center justify-center py-8">
        <ActivityIndicator size="large" />
        <Text className="text-primary-200 mt-2">
          {t("shareIntake.loadingProjects", {
            defaultValue: "Loading projects...",
          })}
        </Text>
      </Box>
    );
  }

  if (filteredProjectItems.length === 0) {
    return (
      <Box className="flex-1 items-center justify-center py-8 px-6">
        <Text className="text-primary-200 text-center">
          {searchQuery.trim()
            ? t("shareIntake.noProjectSearchResults", {
                defaultValue: "No projects match your search",
              })
            : t("shareIntake.noProjectsWithChannels", {
                defaultValue: "No projects with channels available",
              })}
        </Text>
      </Box>
    );
  }

  return (
    <FlatList
      data={filteredProjectItems}
      keyExtractor={(item) => item.project.id}
      renderItem={({ item }) => (
        <TouchableOpacity
          disabled={disabled}
          onPress={() => onProjectSelect(item.project)}
          style={[styles.row, disabled && styles.rowDisabled]}
          activeOpacity={0.7}
        >
          <HStack className="gap-3 items-center justify-between">
            <HStack className="gap-3 items-center flex-1">
              {item.project.thumbnailUrl ? (
                <Image
                  source={{ uri: item.project.thumbnailUrl }}
                  style={styles.thumbnail}
                  contentFit="cover"
                />
              ) : (
                <View style={styles.thumbnailPlaceholder}>
                  <Text className="text-primary-300 font-semibold">
                    {(item.project.name || "P").trim().charAt(0).toUpperCase()}
                  </Text>
                </View>
              )}
              <VStack className="flex-1">
                <Text
                  size="md"
                  className="text-primary-500 font-semibold"
                  numberOfLines={1}
                >
                  {item.project.name}
                </Text>
                <Text size="sm" className="text-primary-200" numberOfLines={2}>
                  {item.project.address || "-"}
                </Text>
              </VStack>
            </HStack>
            <ChevronRight size={18} color={tailwindColors.primary[300]} />
          </HStack>
          <Divider className="mt-3" />
        </TouchableOpacity>
      )}
      contentContainerStyle={styles.listContent}
      onEndReachedThreshold={0.4}
      onEndReached={() => {
        if (disabled) return;
        void loadMore();
      }}
      showsVerticalScrollIndicator={false}
    />
  );
};

const styles = StyleSheet.create({
  listContent: {
    paddingBottom: 24,
  },
  row: {
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  rowDisabled: {
    opacity: 0.5,
  },
  thumbnail: {
    width: 52,
    height: 52,
    borderRadius: 10,
    backgroundColor: tailwindColors.background[100],
  },
  thumbnailPlaceholder: {
    width: 52,
    height: 52,
    borderRadius: 10,
    backgroundColor: tailwindColors.secondary[300],
    alignItems: "center",
    justifyContent: "center",
  },
});

export default ShareProjectList;
