import { Button, ButtonText } from "@/components/ui/button";
import { Center } from "@/components/ui/center";
import { Link, LinkText } from "@/components/ui/link";
import { VStack } from "@/components/ui/vstack";
import { useRouter } from "expo-router";
import React from "react";
import { useTranslation } from "react-i18next";

import {
  Avatar,
  AvatarFallbackText,
  AvatarImage,
} from "@/components/ui/avatar";
import { ArrowRightIcon, Icon } from "@/components/ui/icon";
import { Text } from "@/components/ui/text";
import { Linking } from "react-native";

export default function ProjectInvitationScreen() {
  const { t } = useTranslation("onboard");
  const router = useRouter();

  return (
    <Center className="flex-1 bg-primary-0">
      <VStack className="flex-1 w-4/5 justify-between">
        <VStack />
        <VStack className="gap-y-4">
          <Center className="relative">
            <Avatar className="w-[180px] h-[180px] border border-gray-500">
              <AvatarFallbackText>Project</AvatarFallbackText>
              <AvatarImage source={require("@/assets/images/ios-dark.png")} />
            </Avatar>
            <Text className="text-[#BED0EA] text-center mt-6">
              {t("projectInvitation.welcome")}
            </Text>
            <Text className="text-white text-center text-2xl font-semibold">
              P&R Construction
            </Text>
          </Center>
        </VStack>
        <VStack className="mb-20">
          <Center>
            <Button
              className="bg-white h-[40px] rounded-lg flex items-center justify-center"
              size="lg"
              variant="solid"
              action="primary"
              onPress={() => router.push("/onboard/avatar")}
            >
              <ButtonText className="text-primary-700 flex">
                {t("projectInvitation.next")}
              </ButtonText>
              <Icon
                as={ArrowRightIcon}
                className="text-primary-700 w-[18px] h-[18px]"
              />
            </Button>
            <Text className="text-typography-400 text-center text-sm mt-2">
              {t("projectInvitation.dontRecognize")}
            </Text>
            <Link onPress={() => Linking.openURL("https://www.on-site.io/")}>
              <LinkText size="sm" className="text-typography-400 text-center">
                {t("projectInvitation.contactSupport")}
              </LinkText>
            </Link>
          </Center>
        </VStack>
      </VStack>
    </Center>
  );
}
