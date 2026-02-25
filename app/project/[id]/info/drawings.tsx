import { Keyplan } from "@/api/keyplans";
import Chips from "@/components/Chips";
import ConstructionMap from "@/components/ConstructionMap";
import Input from "@/components/Input";
import LoadingIndicator from "@/components/LoadingIndicator";
import { Box } from "@/components/ui/box";
import { Center } from "@/components/ui/center";
import { Divider } from "@/components/ui/divider";
import { Heading } from "@/components/ui/heading";
import { HStack } from "@/components/ui/hstack";
import { SearchIcon } from "@/components/ui/icon";
import { Skeleton } from "@/components/ui/skeleton";
import { Text } from "@/components/ui/text";
import { VStack } from "@/components/ui/vstack";
import useGetKeyplan from "@/hooks/react-query/useGetKeyplan";
import { projectState } from "@/recoil/projectState";
import { isFullScreenAtom } from "@/recoil/sharedState";
import { EvilIcons, Ionicons } from "@expo/vector-icons";
import moment from "moment";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import {
  FlatList,
  ImageBackground,
  InteractionManager,
  ScrollView,
  TouchableOpacity,
} from "react-native";
import { useRecoilState, useRecoilValue } from "recoil";

const DrawingScreen = () => {
  const { t } = useTranslation("project");
  const { data: keyplansData, isLoading } = useGetKeyplan();
  const project = useRecoilValue(projectState);
  const [activeChip, setActiveChip] = useState<string>("all");
  const [isFullScreen, setIsFullScreen] = useRecoilState(isFullScreenAtom);
  const [selectedKeyplan, setSelectedKeyplan] = useState<Keyplan | undefined>();
  const levels = [
    ...new Set(
      (keyplansData?.keyplans || [])
        .filter(
          ({ project_id: projectId }) => projectId == project!.jiraProjectId,
        )
        .map(({ level }) => level),
    ),
  ];
  const chips = [{ label: t("info.filters.all"), value: "all" }].concat(
    levels.map((level) => ({
      label: String(level),
      value: String(level),
    })),
  );

  let keyplans =
    activeChip === "all"
      ? keyplansData?.keyplans
      : keyplansData?.keyplans.filter(({ level }) => `${level}` === activeChip);

  keyplans = (keyplans || [])?.filter(
    ({ project_id: projectId }) => projectId == project!.jiraProjectId,
  );

  if (selectedKeyplan) {
    return (
      <Box className="flex-1">
        <Box className="flex-1 bg-white">
          <HStack className="flex-wrap py-4 gap-4 justify-between items-center border-b border-gray-300">
            <TouchableOpacity onPress={() => setSelectedKeyplan(undefined)}>
              <EvilIcons name="close" size={22} color="black" />
            </TouchableOpacity>
            <Skeleton isLoaded={!isLoading} className="flex-1">
              <Text numberOfLines={1} className="flex-1 color-typography-black">
                {selectedKeyplan?.miscellaneous?.filename}
              </Text>
            </Skeleton>
            <Box className="w-22" />
          </HStack>
          <ConstructionMap
            key={selectedKeyplan.id}
            url={selectedKeyplan?.presigned_url}
            pins={[]}
          />
        </Box>
      </Box>
    );
  }

  if (isLoading) {
    return (
      <Center className="flex-1">
        <LoadingIndicator hideOverlay />
      </Center>
    );
  }

  return (
    <>
      <ScrollView
        contentContainerClassName="bg-white"
        showsVerticalScrollIndicator={false}
        overScrollMode="never"
        bounces={false}
        onScroll={({
          nativeEvent: {
            contentOffset: { y: scrollY },
          },
        }) => {
          requestAnimationFrame(() => {
            setIsFullScreen(scrollY > 300);
          });
        }}
      >
        <VStack className="pt-5 flex-1 bg-white gap-6" key="3">
          <HStack className="w-full gap-4">
            <Input
              className="flex-1"
              placeholder={t("info.search")}
              size="lg"
              icon={SearchIcon}
            />
            <Box className="items-center justify-center">
              <TouchableOpacity
                className="bg-background-0 p-2 rounded-lg"
                onPress={() => {}}
              >
                <Ionicons name="list-outline" size={24} />
              </TouchableOpacity>
            </Box>
          </HStack>
          {!!keyplans.length && (
            <Chips
              activeValue={activeChip}
              onPress={(item) => setActiveChip(item.value)}
              items={chips}
            />
          )}
          {!!keyplans.length && (
            <VStack className="gap-4">
              <HStack className="justify-between">
                <Heading size="xl">{t("info.recentlyUpdated")}</Heading>
                <TouchableOpacity onPress={() => {}}>
                  <Ionicons
                    name="arrow-forward-outline"
                    size={24}
                    color="black"
                  />
                </TouchableOpacity>
              </HStack>
              <FlatList
                horizontal
                data={keyplans || []}
                showsHorizontalScrollIndicator={false}
                contentContainerClassName="gap-8"
                renderItem={({ item }) => (
                  <TouchableOpacity
                    onPress={() => {
                      InteractionManager.runAfterInteractions(() =>
                        setSelectedKeyplan(item),
                      );
                    }}
                  >
                    <ImageBackground
                      source={{ uri: item.thumbnail }}
                      resizeMode="cover"
                      className="rounded-xl border border-gray-200 overflow-hidden"
                    >
                      <Box className="w-[169px] h-[140px]" />
                    </ImageBackground>
                    <Text size="lg" className="mt-2 color-black">
                      {item.miscellaneous.filename}
                    </Text>
                    <Text size="md" className="color-background-50">
                      {moment(item.created_at).format("YYYY.MM.DD")}
                    </Text>
                  </TouchableOpacity>
                )}
                keyExtractor={(item) => `${item.id}`}
              />
              <Divider />
            </VStack>
          )}
          {!!keyplans.length && (
            <VStack className="gap-4">
              <HStack className="justify-between flex items-center">
                <Heading size="xl" className="flex-1" isTruncated>
                  {t("info.todaysMostImportantDrawing")}
                </Heading>
                <TouchableOpacity onPress={() => {}}>
                  <Ionicons
                    name="arrow-forward-outline"
                    size={24}
                    color="black"
                  />
                </TouchableOpacity>
              </HStack>
              <FlatList
                horizontal
                data={keyplans}
                contentContainerClassName="gap-8"
                renderItem={({ item }) => (
                  <TouchableOpacity>
                    <ImageBackground
                      source={require("@/assets/images/mock/construction-draw.png")}
                      resizeMode="cover"
                      className="rounded-xl border border-gray-200 overflow-hidden"
                    >
                      <Box className="w-[169px] h-[140px]" />
                    </ImageBackground>
                    <Text size="lg" className="color-black">
                      {item.miscellaneous.filename}
                    </Text>
                    <Text size="md" className="color-background-50">
                      {item.miscellaneous.filename}
                    </Text>
                  </TouchableOpacity>
                )}
                keyExtractor={(item) => `${item.id}`}
              />
              <Divider />
            </VStack>
          )}
        </VStack>
      </ScrollView>
    </>
  );
};

export default DrawingScreen;
