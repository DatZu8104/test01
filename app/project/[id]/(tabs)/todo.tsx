import { Issue } from "@/api/task";
import Card from "@/components/Card";
import Container from "@/components/Container";
import Input from "@/components/Input";
import Task from "@/components/Task";
import {
  Avatar,
  AvatarFallbackText,
  AvatarImage,
} from "@/components/ui/avatar";
import { Box } from "@/components/ui/box";
import { Center } from "@/components/ui/center";
import { Divider } from "@/components/ui/divider";
import { Heading } from "@/components/ui/heading";
import { HStack } from "@/components/ui/hstack";
import { SearchIcon } from "@/components/ui/icon";
import { Text } from "@/components/ui/text";
import { useGetTaskByJQL } from "@/hooks/react-query/useGetTaskByJQL";
import { projectState } from "@/recoil/projectState";
import { Ionicons } from "@expo/vector-icons";
import classNames from "classnames";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  ActivityIndicator,
  FlatList,
  TouchableOpacity,
  useWindowDimensions,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { SceneMap, TabBar, TabView } from "react-native-tab-view";
import { useRecoilState } from "recoil";

const Scene = ({
  setSelectedTask,
}: {
  setSelectedTask: (task: Issue) => void;
}) => {
  const { t } = useTranslation("project");
  const [project, setProject] = useRecoilState(projectState);

  const { data, isLoading, refetch, error } = useGetTaskByJQL(
    `project="${project!.name}"`,
  );

  useFocusEffect(
    useCallback(() => {
      refetch();
    }, []),
  );

  if (isLoading) {
    return (
      <Center className="flex-1">
        <ActivityIndicator />
      </Center>
    );
  }

  return (
    <Box className="flex-1 flex flex-col pt-4">
      <HStack className="w-full gap-4 pb-6">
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
      <Card className="bg-background-0 flex-1">
        <HStack className="justify-start flex gap-4 items-center bg-inherit">
          <TouchableOpacity
            className="bg-inherit"
            onPress={() => router.navigate("./info")}
          >
            <Avatar size="md">
              {project?.project_avatar ? (
                <AvatarImage
                  source={{
                    uri: project?.project_avatar,
                  }}
                />
              ) : (
                <AvatarFallbackText className="bg-white">
                  Onsite
                </AvatarFallbackText>
              )}
            </Avatar>
          </TouchableOpacity>
          <Heading
            isTruncated
            className="flex-1 text-left w-full"
            numberOfLines={1}
          >
            Onsite
          </Heading>
        </HStack>
        <Divider className="mt-2 mb-6" />
        <FlatList
          data={data?.issues}
          renderItem={({ item }) => (
            <Task
              onPress={() =>
                router.push({
                  pathname: "/create-edit-todo",
                  params: {
                    taskId: item.id,
                  },
                })
              }
              issue={item}
            />
          )}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{ paddingBottom: 200 }}
          showsVerticalScrollIndicator={false}
          refreshing={isLoading}
          onRefresh={() => refetch()}
          ListHeaderComponent={
            <HStack className="gap-4 mb-4">
              <Ionicons name="close-circle-outline" size={24} color="black" />
              <Heading size="lg">{t("tasks.issues")}</Heading>
            </HStack>
          }
          ItemSeparatorComponent={() => <Box className="h-4" />}
        />
      </Card>
    </Box>
  );
};

const renderScene = SceneMap({
  first: Scene,
  second: () => null,
});

const TodoScreen = () => {
  const { t } = useTranslation("project");
  const layout = useWindowDimensions();
  const [index, setIndex] = useState(0);
  const TABS = [{ key: "first", title: t("tasks.upcoming") }];

  return (
    <Container as={SafeAreaView} className="flex-1 bg-background-white">
      <Heading size="3xl" className="text-typography-0">
        To-do's
      </Heading>
      <Box className="pt-4 flex-1">
        <TabView
          navigationState={{ index, routes: TABS }}
          renderScene={renderScene}
          renderTabBar={(props: any) => (
            <TabBar
              {...props}
              indicatorStyle={{
                borderBottomColor: "black",
                borderBottomWidth: 2,
              }}
              indicatorContainerStyle={{
                borderBottomColor: "#F2F2F2",
                borderBottomWidth: 1,
              }}
              style={{ backgroundColor: "white" }}
              tabStyle={{
                color: "black",
                display: "flex",
                alignItems: "center",
                justifyContent: "left",
                flexDirection: "row",
                gap: 4,
                width: "auto",
              }}
              activeColor="black"
              inactiveColor="gray"
            />
          )}
          onIndexChange={setIndex}
          initialLayout={{ width: layout.width }}
          commonOptions={{
            label: ({ route, focused }) => (
              <Text
                className={classNames("text-lg font-bold text-[#A6A6A6]", {
                  "text-black": focused,
                })}
              >
                {route.title}
              </Text>
            ),
          }}
        />
      </Box>
    </Container>
  );
};

export default TodoScreen;
