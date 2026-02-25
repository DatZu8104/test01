import RouteGuard from "@/components/RouteGuard";
import { Box } from "@/components/ui/box";
import { Button, ButtonText } from "@/components/ui/button";
import { Heading } from "@/components/ui/heading";
import { Text } from "@/components/ui/text";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useTranslation } from "react-i18next";

const CreateTodoSuccess = () => {
  const { t } = useTranslation("project");

  return (
    <RouteGuard>
      <Box className="flex-1 justify-evenly items-center gap-4 bg-primary-0">
        <Box className="justify-center items-center">
          <Heading size="4xl" className="color-white">
            {t("tasks.success")}
          </Heading>
          <Text className="color-white">
            {t("tasks.taskUpdatedSuccessfully")}
          </Text>
        </Box>
        <Ionicons name="checkmark-circle-outline" size={100} color="white" />
        <Button
          className="mt-4"
          variant="link"
          size="xl"
          onPress={() => {
            router.back();
          }}
        >
          <ButtonText className="color-white">{t("tasks.continue")}</ButtonText>
        </Button>
      </Box>
    </RouteGuard>
  );
};

export default CreateTodoSuccess;
