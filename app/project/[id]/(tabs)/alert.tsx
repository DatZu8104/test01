import Chips from "@/components/Chips";
import { Heading } from "@/components/ui/heading";
import { Text } from "@/components/ui/text";
import { VStack } from "@/components/ui/vstack";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { ScrollView } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

type CategoryType = "all" | "mentions" | "replies" | "tasks";

const AlertScreen = () => {
  const { t } = useTranslation("project");
  const [selectedCategory, setSelectedCategory] = useState<string>("all");

  const CHIP_ITEMS = [
    { label: t("alerts.filters.all"), value: "all" },
    { label: t("alerts.filters.mentions"), value: "mentions" },
    { label: t("alerts.filters.replies"), value: "replies" },
    { label: t("alerts.filters.tasks"), value: "tasks" },
  ];

  return (
    <ScrollView showsVerticalScrollIndicator={false}>
      <SafeAreaView className="flex-1">
        <VStack className="w-full bg-[#F6F6F6] m-6 mt-8">
          <Heading size="2xl" className="text-black">
            {t("alerts.title")}
          </Heading>
        </VStack>
        <VStack className="gap-y-4 bg-white w-full h-full flex p-6">
          <Chips
            key="list_view_chips"
            items={CHIP_ITEMS}
            className="bg-transparent"
            activeValue={selectedCategory}
            onPress={(item) => setSelectedCategory(item.value as CategoryType)}
          />
          <Text>{t("alerts.title")}</Text>
        </VStack>
      </SafeAreaView>
    </ScrollView>
  );
};

export default AlertScreen;
