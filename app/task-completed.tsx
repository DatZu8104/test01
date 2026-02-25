import RouteGuard from "@/components/RouteGuard";
import { Center } from "@/components/ui/center";
import { Heading } from "@/components/ui/heading";
import { VStack } from "@/components/ui/vstack";
import { Colors } from "@/constants/Colors";
import { FontAwesome5 } from "@expo/vector-icons";
import { router, useFocusEffect } from "expo-router";
import { useCallback } from "react";
import { useTranslation } from "react-i18next";

function TaskCompleted() {
  const { t } = useTranslation("project");

  useFocusEffect(
    useCallback(() => {
      setTimeout(() => {
        router.back();
      }, 1000);
      return () => {};
    }, []),
  );

  return (
    <RouteGuard>
      <Center className="flex-1">
        <VStack className="gap-4 items-center">
          <FontAwesome5
            name="check-circle"
            size={100}
            color={Colors.tailwind.tertiary["0"]}
          />
          <Heading size="xl">{t("tasks.taskCompleted")}</Heading>
        </VStack>
      </Center>
    </RouteGuard>
  );
}

export default TaskCompleted;
