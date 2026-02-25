import { Center } from "@/components/ui/center";
import { Image } from "@/components/ui/image";
import { Text } from "@/components/ui/text";
import { VStack } from "@/components/ui/vstack";
import { useRouter } from "expo-router";
import React from "react";

import { Link, LinkText } from "@/components/ui/link";
import { LinearGradient } from "expo-linear-gradient";
import { useTranslation } from "react-i18next";
import { Linking, StyleSheet, TouchableOpacity, View } from "react-native";
export default function WelcomeScreen() {
  const router = useRouter();
  const { t } = useTranslation("auth");

  return (
    <View style={styles.container}>
      <LinearGradient
        colors={["rgba(190, 202, 229, 0.25)", "rgba(44, 106, 198, 0.25)"]}
        locations={[0.0231, 0.9769]}
        start={{ x: 0, y: 0 }}
        end={{ x: 0.122, y: 0.993 }}
        style={styles.gradient}
      />
      <Center className="flex-1">
        <VStack className="flex-1 w-4/5 justify-between">
          <VStack />
          <VStack className="gap-y-4">
            <Center className="relative">
              <Image
                className="w-full absolute top-[-120%]"
                resizeMode="contain"
                source={require("@/assets/images/new-logo.png")}
              />
            </Center>
          </VStack>
          <VStack className="mb-20 text-[#A3A3A3]">
            <Center className="gap-y-4 mb-[90px]">
              <TouchableOpacity
                onPress={() => router.push("./login")}
                style={{ backgroundColor: "#1B3E72" }}
                className="w-full rounded-full p-4"
              >
                <Text className="text-center text-base color-white font-semibold">
                  {t("welcome.letsGo")}
                </Text>
              </TouchableOpacity>
            </Center>
            <Center>
              <Text className="text-[#809DC7] text-xs">
                {t("welcome.termsAgreement")}
              </Text>
              <VStack className="flex-row items-center justify-center">
                <Link
                  onPress={() =>
                    Linking.openURL("https://www.on-site.io/termsconditions")
                  }
                >
                  <LinkText className="text-[#809DC7] text-center text-xs">
                    {t("welcome.termsOfService")}
                  </LinkText>
                </Link>
                <Text className="text-[#809DC7] text-xs">
                  {" "}
                  {t("welcome.and")}{" "}
                </Text>
                <Link
                  onPress={() =>
                    Linking.openURL("https://www.on-site.io/dataprotection")
                  }
                >
                  <LinkText className="text-[#809DC7] text-center text-xs">
                    {t("welcome.privacyPolicy")}
                  </LinkText>
                </Link>
              </VStack>
            </Center>
          </VStack>
        </VStack>
      </Center>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#FFF",
  },
  gradient: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
});
