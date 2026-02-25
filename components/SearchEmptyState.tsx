import { Image } from "expo-image";
import { useTranslation } from "react-i18next";
import { View } from "react-native";

import { Center } from "@/components/ui/center";
import { Text } from "@/components/ui/text";
import { VStack } from "@/components/ui/vstack";

const SearchEmptyState = () => {
  const { t } = useTranslation("project");

  return (
    <Center className="flex-1 mt-52">
      <View style={{ width: 200, height: 200 }}>
        <Image
          source={require("@/assets/images/empty-search.png")}
          style={{ width: 200, height: 200, position: "absolute" }}
          contentFit="contain"
        />
        <View
          style={{
            position: "absolute",
            left: 0,
            right: 0,
            bottom: -50,
            justifyContent: "center",
            alignItems: "center",
            width: 200,
          }}
        >
          <VStack className="items-center gap-2 px-4">
            <Text
              size="xl"
              className="color-typography-800 text-lg font-bold text-center"
            >
              {t("search.noResults")}
            </Text>
            <Text
              size="md"
              className="color-typography-600 text-sm text-center"
            >
              {t("search.noResultsMessage")}
            </Text>
          </VStack>
        </View>
      </View>
    </Center>
  );
};

export default SearchEmptyState;
