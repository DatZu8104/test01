import * as api from "@/api/search";
import AsyncImage from "@/components/AsyncImage";
import BottomSheet from "@/components/BottomSheet";
import Chips from "@/components/Chips";
import ConstructionMap from "@/components/ConstructionMap";
import LoadingIndicator from "@/components/LoadingIndicator";
import Task from "@/components/Task";
import { VStack } from "@/components/ui/vstack";
import { projectState } from "@/recoil/projectState";
import { searchState } from "@/recoil/searchState";
import { useQuery } from "@tanstack/react-query";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useDeferredValue, useMemo, useState } from "react";
import { TouchableOpacity, View } from "react-native";
import { useAuth0 } from "react-native-auth0";
import { FlatList } from "react-native-gesture-handler";
import { useRecoilValue } from "recoil";
const CHIP_ITEMS = [
  { label: "Tasks", value: "tasks" },
  { label: "Photos", value: "medias" },
];

const NUMBER_OF_COLUMNS = {
  messages: 1,
  tasks: 1,
  keyplans: 2,
  medias: 2,
} as const;

type CategoryType = keyof typeof NUMBER_OF_COLUMNS;

const PlanView = (props: any) => {
  const { keyplanUri, keyplanId } = useLocalSearchParams();
  const project = useRecoilValue(projectState);
  const search = useRecoilValue(searchState);
  const [selectedCategory, setSelectedCategory] =
    useState<CategoryType>("tasks");
  const router = useRouter();

  const { user } = useAuth0();
  const userName = user?.userName;

  const deferredSearchQuery = useDeferredValue(search.value);
  const { data } = useQuery({
    queryKey: [
      "search",
      project?.jiraProjectId,
      keyplanId,
      deferredSearchQuery,
    ],
    queryFn: async () =>
      await api.search(
        userName,
        project?.jiraProjectId,
        deferredSearchQuery,
        keyplanId as string,
      ),
  });

  const pins = useMemo(() => {
    if (selectedCategory == "tasks") {
      return ((data && data[selectedCategory]) ?? []).map((task: any) => ({
        ...task.miscellaneous,
        id: task.id,
        taskId: task.issue_id,
        type: "task",
      }));
    }

    if (selectedCategory == "medias") {
      return ((data && data[selectedCategory]) ?? []).map((pin: any) => ({
        ...pin.miscellaneous,
        id: pin.id,
        presigned_url: pin.url || pin.presigned_url,
        thumbnail_url: pin.thumbnail_url,
      }));
    }

    return [];
  }, [data, selectedCategory]);

  return (
    <View className="flex-1 bg-white relative">
      <View className="absolute top-5 left-5 z-10 w-full">
        <Chips
          key="list_view_chips"
          items={CHIP_ITEMS}
          className="bg-transparent"
          activeValue={selectedCategory}
          onPress={(item) => setSelectedCategory(item.value as CategoryType)}
        />
      </View>
      {props.isLoading ? (
        <VStack className="grow items-center justify-center">
          <LoadingIndicator hideOverlay={true} />
        </VStack>
      ) : (
        <ConstructionMap
          key="plan_view_construction_map"
          pins={pins}
          onPinPress={(pin: number) => {
            if (selectedCategory == "tasks") {
              const taskId = pins.find((p: any) => p.id == pin)?.taskId;
              router.push({
                pathname: "/create-edit-todo",
                params: { taskId: taskId },
              });
            }
          }}
          pinType={selectedCategory == "tasks" ? "task" : "image"}
          url={keyplanUri as string}
        />
      )}
      {data?.[selectedCategory]?.length ? (
        <BottomSheet
          key="plan_view_bottom_sheet"
          snapPoints={["20%", "50%", "70%"]}
          index={1}
          style={{
            boxShadow: "0px 0px 40px 0px rgba(38, 38, 38, 0.4)",
            borderRadius: 12,
          }}
        >
          <FlatList
            className="px-4"
            key={`list_view_${selectedCategory}`}
            data={data?.[selectedCategory] ?? []}
            columnWrapperClassName={
              NUMBER_OF_COLUMNS[selectedCategory] > 1
                ? "justify-between mb-4"
                : ""
            }
            numColumns={NUMBER_OF_COLUMNS[selectedCategory]}
            keyExtractor={(item, index) => `${item.id} + ${index}`}
            renderItem={(item) => {
              switch (selectedCategory) {
                case "tasks":
                  return (
                    <Task
                      key={item.item.id}
                      issue={item.item}
                      onPress={() => {
                        router.push({
                          pathname: "/create-edit-todo",
                          params: { taskId: item.item.issue_id },
                        });
                      }}
                    />
                  );
                case "medias":
                  if (!item.item.url && !item.item.presigned_url) {
                    return null;
                  }
                  return (
                    <TouchableOpacity
                      onPress={() =>
                        router.push({
                          pathname: "/search/image-preview",
                          params: {
                            imageUri: encodeURI(
                              item.item.presigned_url || item.item.url,
                            ),
                          },
                        })
                      }
                    >
                      <AsyncImage
                        className="rounded-lg overflow-hidden border"
                        style={{ width: 175, height: 175 }}
                        source={{
                          uri: item.item.url || item.item.presigned_url,
                        }}
                        contentFit="cover"
                      />
                    </TouchableOpacity>
                  );
                default:
                  return null;
              }
            }}
          />
        </BottomSheet>
      ) : null}
    </View>
  );
};

export default PlanView;
