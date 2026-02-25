import Input from "@/components/Input";
import RouteGuard from "@/components/RouteGuard";
import { HStack } from "@/components/ui/hstack";
import { CloseIcon, SearchIcon } from "@/components/ui/icon";
import { tailwindColors } from "@/constants/Colors";
import { searchState } from "@/recoil/searchState";
import Ionicons from "@expo/vector-icons/Ionicons";
import { Stack, useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import { SafeAreaView, TouchableOpacity } from "react-native";
import Animated from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRecoilState } from "recoil";

const Layout = () => {
  const { t } = useTranslation("project");
  const router = useRouter();
  const [search, setSearch] = useRecoilState(searchState);
  const safeArea = useSafeAreaInsets();

  return (
    <RouteGuard>
      <SafeAreaView
        style={{
          paddingTop: safeArea.top + 12,
          paddingBottom: safeArea.bottom,
        }}
        className="flex-1 bg-[#F6F6F6]"
      >
        <HStack className="w-full items-center justify-between content-center py-4 px-4 gap-2 border-b border-border-100">
          <TouchableOpacity onPress={() => router.back()}>
            <Ionicons
              name="chevron-back-outline"
              size={20}
              color={tailwindColors.typography[900]}
            />
          </TouchableOpacity>
          <Animated.View className="grow" sharedTransitionTag="search_bar">
            <Input
              placeholder={t("info.search")}
              size="lg"
              className="bg-[#E6E6E7] rounded-full"
              icon={SearchIcon}
              afterIcon={search.value ? CloseIcon : undefined}
              value={search.value}
              onIconPressed={() => {
                if (search.value) {
                  setSearch({ value: "" });
                  return null;
                }
                return null;
              }}
              fieldProps={{
                onChangeText: (text) => {
                  setSearch({ value: text });
                },
                autoFocus: true,
                autoCapitalize: "none",
                autoCorrect: false,
              }}
            />
          </Animated.View>
          {/* <TouchableOpacity
            onPress={() => router.back()}
          >
            <FilterSVG />
          </TouchableOpacity> */}
        </HStack>
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: "white" },
            gestureEnabled: true,
          }}
        />
      </SafeAreaView>
    </RouteGuard>
  );
};

export default Layout;
